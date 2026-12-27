import test from 'node:test';
import assert from 'node:assert/strict';
import { freshImport } from './helpers.mjs';

// 소리 재생기를 흉내 냄
function speaker({ refuse = '' } = {}) {
  const made = [];
  globalThis.Audio = class {
    paused = true;
    constructor() { made.push(this); }
    async play() { if (refuse) throw Object.assign(new Error('막힘'), { name: refuse }); this.paused = false; }
    pause() { this.paused = true; }
  };
  return made;
}
const open = () => freshImport('../js/audio.js');

test('소리가 끝까지 나오면 끝났다고 알려 준다', async () => {
  const made = speaker();
  const { play } = await open();
  const p = play('a.mp3');
  assert.equal(made[0].src, 'a.mp3');
  made[0].onended();
  assert.equal(await p, 'end');
});

test('새 소리를 틀면 앞 소리를 기다리던 쪽은 멈춘 것으로 안다', async () => {
  const made = speaker();
  const { play } = await open();
  const first = play('a.mp3');
  const second = play('b.mp3');
  assert.equal(await first, 'stop');
  assert.equal(made.length, 1, '재생기는 하나만 써서 소리가 겹치지 않음');
  made[0].onended();
  assert.equal(await second, 'end');
});

test('마이크를 켤 때처럼 멈추라고 하면 바로 멈춘다', async () => {
  const made = speaker();
  const { play, stopAudio } = await open();
  const p = play('a.mp3');
  stopAudio();
  assert.equal(await p, 'stop');
  assert.equal(made[0].paused, true);
});

test('소리를 틀 수 없으면 실패했다고 알려 준다', async () => {
  speaker({ refuse: 'NotSupportedError' });
  assert.equal(await (await open()).play('a.mp3'), 'fail');
  const made = speaker();
  const p = (await open()).play('없음.mp3');
  made[0].onerror();
  assert.equal(await p, 'fail');
});

test('누르기 전이라 폰이 저절로 트는 소리를 막은 것은 실패가 아니라 멈춘 것이다', async () => {
  speaker({ refuse: 'NotAllowedError' });
  assert.equal(await (await open()).play('a.mp3'), 'stop');
});

test('앱이 화면에 보이지 않는 동안에는 어떤 소리도 틀지 않는다', async (t) => {
  const made = speaker();
  globalThis.document = { hidden: true };
  t.after(() => { delete globalThis.document; });
  const { play } = await open();
  const how = play('a.mp3');
  assert.deepEqual(made.filter((p) => !p.paused), []);
  assert.equal(await how, 'stop');
  globalThis.document.hidden = false;
  play('a.mp3');
  assert.equal(made[0].paused, false);
});

test('화면 재생기는 지금 나오는 소리의 이름을 알려 주고, 끝나면 비운다', async () => {
  const made = speaker();
  const { createPlayer } = await open();
  const shown = [];
  const p = createPlayer(() => shown.push(p.now));
  const done = p.play('hear', 'a.mp3');
  assert.deepEqual(shown, ['hear']);
  made[0].onended();
  assert.equal(await done, 'end');
  assert.equal(p.now, null);
});

test('앱을 벗어나 소리가 멈춰도 이름을 비운다', async () => {
  speaker();
  const { createPlayer, stopAudio } = await open();
  const p = createPlayer(() => {});
  const done = p.play('hear', 'a.mp3');
  stopAudio();
  assert.equal(await done, 'stop');
  assert.equal(p.now, null);
});

test('같은 소리를 다시 틀면 앞의 것이 새 소리의 표시를 지우지 않는다', async () => {
  const made = speaker();
  const { createPlayer } = await open();
  const p = createPlayer(() => {});
  const first = p.play('hear', 'a.mp3');
  const second = p.play('hear', 'a.mp3');
  assert.equal(await first, 'next');
  assert.equal(p.now, 'hear');
  made[0].onended();
  assert.equal(await second, 'end');
});

test('소리 여러 개를 차례로 틀고, 중간에 멈추면 나머지는 틀지 않는다', async () => {
  const made = speaker();
  const { createPlayer, stopAudio } = await open();
  const p = createPlayer(() => {});
  const tick = () => new Promise((ok) => setTimeout(ok));
  const all = p.play('hear', ['a.mp3', 'b.mp3']);
  assert.equal(made[0].src, 'a.mp3');
  made[0].onended();
  await tick();
  assert.equal(made[0].src, 'b.mp3');
  assert.equal(p.now, 'hear');
  made[0].onended();
  assert.equal(await all, 'end');
  assert.equal(p.now, null);

  const cut = p.play('hear', ['a.mp3', 'b.mp3']);
  stopAudio();
  assert.equal(await cut, 'stop');
  await tick();
  assert.equal(made[0].src, 'a.mp3');
});
