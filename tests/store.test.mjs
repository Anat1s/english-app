import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeStorage, freshImport } from './helpers.mjs';

const open = () => freshImport('../js/store.js');

test('처음 열면 시작 화면이고 말한 기록이 없다', async () => {
  globalThis.localStorage = fakeStorage();
  const { load } = await open();
  assert.equal(load().test.step, 'start');
  assert.equal(load().test.at, 0);
  assert.deepEqual(load().test.tries, {});
  assert.deepEqual(load().test.voice, { f: null, m: null });
  assert.equal(load().prefs.hangul, false);
});

test('껐다 켜도 하던 문장과 기록이 남아 있다', async () => {
  globalThis.localStorage = fakeStorage();
  const a = await open();
  a.update((s) => { s.test.step = 'say'; s.test.at = 4; s.test.tries.name = [{ ok: true, heard: 'what is your name' }]; });
  const b = await open();
  assert.equal(b.load().test.at, 4);
  assert.equal(b.load().test.tries.name[0].heard, 'what is your name');
});

test('저장된 내용이 깨져 있어도 앱은 처음 상태로 열린다', async () => {
  for (const bad of ['{"version":1,', 'null', '"글자"', '[]', '{"test":null}']) {
    globalThis.localStorage = fakeStorage({ 'english-app.v1': bad });
    const { load } = await open();
    assert.equal(load().test.step, 'start', bad);
  }
});

test('저장이 막힌 브라우저에서도 켜져 있는 동안은 쓸 수 있다', async () => {
  globalThis.localStorage = { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); } };
  const { load, update, isStorageOk } = await open();
  update((s) => { s.test.at = 2; });
  assert.equal(load().test.at, 2);
  assert.equal(isStorageOk(), false);
});

test('처음부터 다시 해도 같은 주소를 쓰는 다른 앱의 기록은 그대로다', async () => {
  globalThis.localStorage = fakeStorage({ 'gainlab.v1': '{"workouts":[1]}' });
  const { load, update, reset } = await open();
  update((s) => { s.test.at = 7; s.prefs.hangul = true; });
  reset();
  assert.equal(load().test.at, 0);
  assert.equal(load().prefs.hangul, true, '보기 설정은 시험 기록이 아니라서 남겨 둠');
  assert.equal(localStorage.getItem('gainlab.v1'), '{"workouts":[1]}');
  assert.deepEqual(localStorage.keys().sort(), ['english-app.v1', 'gainlab.v1']);
});
