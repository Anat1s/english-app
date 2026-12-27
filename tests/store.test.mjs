import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeStorage, freshImport } from './helpers.mjs';

const KEY = 'english-app.v1';
const open = () => freshImport('../js/store.js');
const openWith = async (saved) => {
  globalThis.localStorage = fakeStorage(saved === undefined ? {} : { [KEY]: typeof saved === 'string' ? saved : JSON.stringify(saved) });
  return open();
};

test('처음 열면 배운 것이 없고 실력 확인도 하지 않은 상태다', async () => {
  const { load } = await openWith();
  const s = load();
  assert.equal(s.ready, false);
  assert.equal(s.level, null);
  assert.deepEqual([s.items, s.days, s.lessons, s.lines, s.log], [{}, {}, {}, [], []]);
  assert.deepEqual(s.prefs, { hangul: false, mode: null });
});

test('껐다 켜도 배운 기록이 남아 있다', async () => {
  const a = await openWith();
  a.update((s) => { s.items.music = { said: 3 }; s.lines.push({ text: 'I like tea.' }); s.prefs.mode = 'record'; });
  const { load } = await open();
  assert.equal(load().items.music.said, 3);
  assert.equal(load().lines[0].text, 'I like tea.');
  assert.equal(load().prefs.mode, 'record');
});

// 첫 단계(마이크 시험)에서 저장한 모양
const old = (heard, asked, more = {}) => ({
  version: 1,
  test: {
    step: 'done', at: 0, record: 'skipped', voice: { f: 'f1', m: null }, startedAt: 1, endedAt: asked === 10 ? 2 : null,
    tries: Object.fromEntries(Array.from({ length: asked }, (_, i) => [`s${i}`, [{ ok: false, why: 'no-speech' }, { ok: i < heard, why: null }]])),
    ...more,
  },
  prefs: { hangul: true },
});

test('마이크 시험을 마친 폰은 처음 화면 없이 열리고, 시험 결과대로 말하기 방식이 정해진다', async () => {
  for (const [heard, mode] of [[10, 'listen'], [7, 'listen'], [6, 'record'], [0, 'record']]) {
    const { load } = await openWith(old(heard, 10));
    assert.equal(load().ready, true);
    assert.equal(load().prefs.mode, mode, `${heard}문장`);
  }
});

test('마이크 시험을 하다 말았으면 말하기 방식은 정하지 않는다', async () => {
  const { load } = await openWith(old(3, 5));
  assert.equal(load().prefs.mode, null);
  assert.equal(load().ready, true);
});

test('시험 결과는 지우지 않고, 시험 때 켜 둔 한글 발음은 이어받지 않는다', async () => {
  const { load, update } = await openWith(old(9, 10));
  assert.equal(load().prefs.hangul, false, '이제 이 설정은 늘 보여 준다는 뜻이라 새로 정함');
  update(() => {});
  const kept = JSON.parse(localStorage.getItem(KEY));
  assert.equal(kept.version, 2);
  assert.equal(Object.keys(kept.test.tries).length, 10);
});

test('한 번 옮긴 기록은 다시 옮기지 않는다', async () => {
  const a = await openWith(old(9, 10));
  a.update((s) => { s.prefs.mode = 'record'; s.prefs.hangul = true; });
  const { load } = await open();
  assert.deepEqual(load().prefs, { hangul: true, mode: 'record' });
});

test('저장된 내용이 깨져 있어도 앱은 처음 상태로 열린다', async () => {
  for (const bad of ['{"version":1,', 'null', '"글자"', '[]', '{"test":null}', '{"version":2,"items":null,"prefs":null,"lessons":[],"lines":null,"log":{}}']) {
    const { load, isStorageOk } = await openWith(bad);
    assert.equal(load().prefs.hangul, false, bad);
    assert.deepEqual([load().items, load().lessons, load().lines, load().log], [{}, {}, [], []], bad);
    assert.equal(isStorageOk(), true, '저장은 되는 폰');
  }
});

test('저장이 막힌 브라우저에서도 켜져 있는 동안은 쓸 수 있다', async () => {
  globalThis.localStorage = { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); } };
  const { load, update, isStorageOk } = await open();
  load();
  assert.equal(isStorageOk(), false, '읽자마자 앎');
  update((s) => { s.now = 2; });
  assert.equal(load().now, 2);
  assert.equal(isStorageOk(), false);
});

test('같은 주소를 쓰는 다른 앱의 기록은 건드리지 않는다', async () => {
  globalThis.localStorage = fakeStorage({ 'gainlab.v1': '{"workouts":[1]}' });
  const { update } = await open();
  update((s) => { s.ready = true; });
  assert.equal(localStorage.getItem('gainlab.v1'), '{"workouts":[1]}');
  assert.deepEqual(localStorage.keys().sort(), [KEY, 'gainlab.v1']);
});
