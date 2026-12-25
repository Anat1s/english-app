import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const SCOPE = 'https://example.test/english-app/';
const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

// 브라우저의 캐시와 서비스 워커를 흉내 냄. 응답은 어디서 왔는지 알 수 있게 글자로만 둠
function world({ caches: names = {}, online = true } = {}) {
  const store = new Map(Object.entries(names).map(([k, v]) => [k, new Map(Object.entries(v))]));
  const fetched = [];
  const on = {};
  const res = (body, status = 200) => ({ body, status, ok: status >= 200 && status < 300, clone() { return this; } });
  const urlOf = (r) => (typeof r === 'string' ? r : r.url);
  const cacheOf = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      keys: async () => [...m.keys()].map((url) => ({ url })),
      match: async (r) => m.get(urlOf(r)),
      put: async (r, v) => { m.set(urlOf(r), v); },
    };
  };
  class FakeRequest { constructor(url, init) { this.url = url; Object.assign(this, init); } }
  const ctx = {
    URL, Promise, Set, Error, console, Request: FakeRequest,
    location: new URL(`${SCOPE}sw.js`),
    fetch: async (r) => {
      if (!online) throw new TypeError('인터넷 끊김');
      fetched.push(urlOf(r));
      return res(`net:${urlOf(r)}`);
    },
    caches: {
      open: async (name) => cacheOf(name),
      keys: async () => [...store.keys()],
      delete: async (name) => store.delete(name),
      match: async (r, { cacheName }) => store.get(cacheName)?.get(urlOf(r)),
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
  return { ...ctx.__v, store, fetched, fire, res };
}
const get = (url, extra = {}) => ({ request: { method: 'GET', url, mode: 'no-cors', ...extra } });

test('새 버전이 켜질 때 옛 영어 앱 파일만 지우고 GAIN LAB 파일은 두 개 다 남긴다', async () => {
  const w = world({ caches: { 'english-app-old': {}, 'gainlab-v21': {}, 'gainlab-pose-1': {} } });
  await w.fire('install');
  await w.fire('activate');
  assert.deepEqual([...w.store.keys()].sort(), [w.VERSION, 'gainlab-pose-1', 'gainlab-v21'].sort());
});

test('다른 앱이 이 앱의 파일을 지워도 다시 열 때 모두 다시 받는다', async () => {
  const w = world();
  await w.fire('install');
  w.store.delete(w.VERSION);
  await w.fire('message', { data: 'fill' });
  assert.equal(w.store.get(w.VERSION).size, w.ASSETS.length);
});

test('이미 있는 파일은 다시 받지 않는다', async () => {
  const w = world();
  await w.fire('install');
  const gone = `${SCOPE}js/store.js`;
  assert.ok(w.store.get(w.VERSION).delete(gone), 'js/store.js 는 저장 목록에 있어야 함');
  w.fetched.length = 0;
  await w.fire('message', { data: 'fill' });
  assert.deepEqual(w.fetched, [`${gone}?v=${w.VERSION}`], '버전을 붙여서 중간 서버의 옛 복사본을 받지 않게 함');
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
  w.store.set(w.VERSION, new Map([[SCOPE, w.res('첫 화면')], [`${SCOPE}js/store.js`, w.res('저장 코드')]]));
  assert.equal((await w.fire('fetch', get(`${SCOPE}?from=home`, { mode: 'navigate' }))).body, '첫 화면');
  assert.equal((await w.fire('fetch', get(`${SCOPE}index.html`, { mode: 'navigate' }))).body, '첫 화면');
  assert.equal((await w.fire('fetch', get(`${SCOPE}js/store.js`))).body, '저장 코드');
});

test('다른 주소로 가는 요청과 보내는 요청은 건드리지 않는다', async () => {
  const w = world();
  assert.equal(await w.fire('fetch', get('https://other.test/a.js')), undefined);
  assert.equal(await w.fire('fetch', { request: { method: 'POST', url: `${SCOPE}x`, mode: 'cors' } }), undefined);
});
