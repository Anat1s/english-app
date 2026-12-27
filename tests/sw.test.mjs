import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const SCOPE = 'https://example.test/english-app/';
const root = new URL('..', import.meta.url);
const source = readFileSync(new URL('sw.js', root), 'utf8');
// 서버에 있는 파일. ?v= 뒤는 떼고 찾음
const onServer = (url) => readFileSync(new URL(url.slice(SCOPE.length).split('?')[0] || 'index.html', root));

// 브라우저의 캐시와 서비스 워커를 흉내 냄. old: 지금 저장소에 들어 있는 것, server: 서버가 주는 내용
function world({ caches: names = {}, online = true, server = onServer } = {}) {
  const store = new Map(Object.entries(names).map(([k, v]) => [k, new Map(v)]));
  const fetched = [];
  const on = {};
  const urlOf = (r) => (typeof r === 'string' ? r : r.url);
  const cacheOf = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      keys: async () => [...m.keys()].map((url) => ({ url })),
      put: async (r, v) => { m.set(urlOf(r), v); },
    };
  };
  class FakeRequest { constructor(url, init) { this.url = url; Object.assign(this, init); } }
  const ctx = {
    URL, Promise, Set, Map, Object, Error, Uint8Array, console, crypto, Request: FakeRequest,
    location: new URL(`${SCOPE}sw.js`),
    fetch: async (r) => {
      if (!online) throw new TypeError('인터넷 끊김');
      fetched.push(urlOf(r));
      return new Response(server(urlOf(r)));
    },
    caches: {
      open: async (name) => cacheOf(name),
      keys: async () => [...store.keys()],
      delete: async (name) => store.delete(name),
      match: async (r, { cacheName } = {}) => {
        const hit = (cacheName ? [store.get(cacheName)] : [...store.values()]).find((m) => m?.has(urlOf(r)));
        return hit?.get(urlOf(r)).clone();
      },
    },
  };
  ctx.self = Object.assign(ctx, {
    registration: { scope: SCOPE },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type, fn) => { on[type] = fn; },
  });
  vm.runInNewContext(`${source}\n;self.__v = { VERSION, ASSETS };`, ctx);
  const fire = async (type, event = {}) => {
    const waits = [];
    let answer;
    on[type]({ waitUntil: (p) => waits.push(p), respondWith: (p) => { answer = p; }, ...event });
    await Promise.all(waits);
    return answer;
  };
  const { VERSION, ASSETS } = ctx.__v;
  const kept = (path) => `${SCOPE}${path}?v=${ASSETS[`./${path}`]}`; // 저장소 안에서의 이름
  return { VERSION, count: Object.keys(ASSETS).length, kept, store, fetched, fire, mine: () => store.get(VERSION) };
}
const get = (url, extra = {}) => ({ request: { method: 'GET', url, mode: 'no-cors', ...extra } });
const text = async (answer) => (await answer).text();

test('새 버전이 켜질 때 옛 영어 앱 파일만 지우고 GAIN LAB 파일은 두 개 다 남긴다', async () => {
  const w = world({ caches: { 'english-app-old': [], 'gainlab-v21': [], 'gainlab-pose-1': [] } });
  await w.fire('install');
  await w.fire('activate');
  assert.deepEqual([...w.store.keys()].sort(), [w.VERSION, 'gainlab-pose-1', 'gainlab-v21'].sort());
});

test('새 버전은 바뀐 파일만 받고, 그대로인 파일은 지난 버전에서 옮겨 온다', async () => {
  const before = world();
  await before.fire('install');
  const old = new Map(before.mine());
  old.delete(before.kept('js/store.js')); // 지난 버전에서는 내용이 달랐던 파일
  old.set(`${SCOPE}js/store.js?v=0000000000`, new Response('옛 내용'));
  const w = world({ caches: { 'english-app-old': [...old] } });
  await w.fire('install');
  await w.fire('activate');
  assert.deepEqual(w.fetched, [w.kept('js/store.js')]);
  assert.equal(w.mine().size, w.count);
  assert.deepEqual([...w.store.keys()], [w.VERSION]);
});

test('다른 앱이 이 앱의 파일을 지워도 다시 열 때 모두 다시 받는다', async () => {
  const w = world();
  await w.fire('install');
  w.store.delete(w.VERSION);
  await w.fire('message', { data: 'fill' });
  assert.equal(w.mine().size, w.count);
});

test('이미 있는 파일은 다시 받지 않는다', async () => {
  const w = world();
  await w.fire('install');
  assert.ok(w.mine().delete(w.kept('js/store.js')), 'js/store.js 는 저장 목록에 있어야 함');
  w.fetched.length = 0;
  await w.fire('message', { data: 'fill' });
  assert.deepEqual(w.fetched, [w.kept('js/store.js')], '내용마다 다른 주소로 받아서 중간 서버의 옛 복사본을 피함');
});

test('서버가 아직 옛 파일을 주면 새 버전을 켜지 않고, 다음에 빠진 것만 다시 받는다', async () => {
  let late = true;
  const server = (url) => (late && url.includes('js/store.js') ? Buffer.from('옛 내용') : onServer(url));
  const w = world({ server });
  await assert.rejects(w.fire('install'));
  await new Promise((ok) => setTimeout(ok, 50)); // 나머지 파일은 마저 저장됨
  late = false;
  w.fetched.length = 0;
  await w.fire('install');
  assert.deepEqual(w.fetched, [w.kept('js/store.js')]);
});

test('새 버전에 자리를 내준 옛 버전은 지워진 저장소를 다시 만들지 않는다', async () => {
  const w = world();
  await w.fire('install');
  w.store.delete(w.VERSION);
  assert.equal((await w.fire('fetch', get(`${SCOPE}js/store.js`))).status, 200);
  assert.deepEqual([...w.store.keys()], []);
});

test('인터넷이 없을 때 다시 받기를 시켜도 오류로 멈추지 않는다', async () => {
  const w = world({ online: false });
  await w.fire('message', { data: 'fill' });
});

test('인터넷이 없어도 저장된 첫 화면과 파일로 열린다', async () => {
  const w = world({ online: false });
  w.store.set(w.VERSION, new Map([[w.kept(''), new Response('첫 화면')], [w.kept('js/store.js'), new Response('저장 코드')]]));
  assert.equal(await text(w.fire('fetch', get(`${SCOPE}?from=home`, { mode: 'navigate' }))), '첫 화면');
  assert.equal(await text(w.fire('fetch', get(`${SCOPE}index.html`, { mode: 'navigate' }))), '첫 화면');
  assert.equal(await text(w.fire('fetch', get(`${SCOPE}js/store.js`))), '저장 코드');
});

test('저장 목록에 없는 파일은 인터넷에서 받는다', async () => {
  const w = world({ server: () => Buffer.from('인터넷') });
  assert.equal(await text(w.fire('fetch', get(`${SCOPE}README.md`))), '인터넷');
});

test('다른 주소로 가는 요청과 보내는 요청은 건드리지 않는다', async () => {
  const w = world();
  assert.equal(await w.fire('fetch', get('https://other.test/a.js')), undefined);
  assert.equal(await w.fire('fetch', { request: { method: 'POST', url: `${SCOPE}x`, mode: 'cors' } }), undefined);
});
