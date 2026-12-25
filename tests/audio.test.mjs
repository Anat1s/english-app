import test from 'node:test';
import assert from 'node:assert/strict';
import { freshImport } from './helpers.mjs';

// 소리 재생기를 흉내 냄
function speaker({ refuse = false } = {}) {
  const made = [];
  globalThis.Audio = class {
    paused = true;
    constructor() { made.push(this); }
    async play() { if (refuse) throw new Error('막힘'); this.paused = false; }
    pause() { this.paused = true; }
  };
  return made;
}
const open = () => freshImport('../js/audio.js');

test('소리가 끝까지 나오면 참을 돌려준다', async () => {
  const made = speaker();
  const { play } = await open();
  const p = play('a.mp3');
  assert.equal(made[0].src, 'a.mp3');
  made[0].onended();
  assert.equal(await p, true);
});

test('새 소리를 틀면 앞 소리를 기다리던 쪽은 끝난 것으로 안다', async () => {
  const made = speaker();
  const { play } = await open();
  const first = play('a.mp3');
  const second = play('b.mp3');
  assert.equal(await first, false);
  assert.equal(made.length, 1, '재생기는 하나만 써서 소리가 겹치지 않음');
  made[0].onended();
  assert.equal(await second, true);
});

test('마이크를 켤 때처럼 멈추라고 하면 바로 멈춘다', async () => {
  const made = speaker();
  const { play, stopAudio } = await open();
  const p = play('a.mp3');
  stopAudio();
  assert.equal(await p, false);
  assert.equal(made[0].paused, true);
});

test('소리를 틀 수 없으면 거짓을 돌려주고 멈추지 않는다', async () => {
  speaker({ refuse: true });
  assert.equal(await (await open()).play('a.mp3'), false);
  const made = speaker();
  const p = (await open()).play('없음.mp3');
  made[0].onerror();
  assert.equal(await p, false);
});
