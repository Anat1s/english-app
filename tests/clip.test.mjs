import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UNIT } from '../js/data/unit1.js';
import { clip, slug, soundsOf, written } from '../js/clip.js';
import { tokens } from '../js/match.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const sounds = soundsOf(UNIT);

test('소리 파일 이름은 글자로 정하고, 문장 부호와 큰 글자는 상관없다', () => {
  assert.equal(slug("What's your name?"), 'whats-your-name');
  assert.equal(slug('a lot'), 'a-lot');
  assert.equal(slug('Hi! How are you?'), 'hi-how-are-you');
  assert.equal(clip('I like music.'), './audio/i-like-music.mp3');
  assert.equal(clip('I like music.', true), './audio/i-like-music-slow.mp3');
});

test('블록으로 나뉜 문장을 끝 부호까지 붙여 한 문장으로 만든다', () => {
  assert.equal(written([['Do', 'etc'], ['you', 'who'], ['like', 'do'], ['coffee', 'what']], '커피 좋아하세요?'), 'Do you like coffee?');
  assert.equal(written([['Do', 'etc'], ['you', 'who'], ['like', 'do'], ['coffee?', 'what']], '커피 좋아하세요?'), 'Do you like coffee?');
  assert.equal(written([['I', 'who'], ['am', 'do'], ['Korean', 'etc']], '저는 한국 사람이에요'), 'I am Korean.');
});

test('배우는 말, 앱이 하는 말, 블록 문장, 쓰기 예시마다 소리가 있다', () => {
  const have = new Set(sounds.map(slug));
  const need = UNIT.days.flatMap((d) => [
    ...(d.words ?? []).flatMap((w) => [w.en, w.pair.en]),
    ...[d.warmup, ...(d.sentences ?? []), ...(d.swaps ?? [])].filter(Boolean).map((s) => s.en),
    ...d.talk.lines.filter((l) => l.app).map((l) => l.app),
    ...(d.grammar ? d.grammar.puzzles.map((p) => written(p.en, p.ko)) : []),
    ...d.write.frames.flatMap((f) => f.ideas.map((idea) => f.en.replace('___', idea))),
  ]);
  assert.ok(need.length > 100);
  assert.deepEqual(need.filter((t) => !have.has(slug(t))), []);
  assert.ok(have.has('i-am-korean') && have.has('my-name-is-mina'), '설명에 나오는 문장도');
});

test('파일을 같이 쓰는 글은 읽는 소리가 같다', () => {
  assert.equal(new Set(sounds.map(slug)).size, sounds.length);
  const all = UNIT.days.flatMap((d) => [...(d.words ?? []).flatMap((w) => [w.en, w.pair.en]), ...(d.sentences ?? []).map((s) => s.en), ...d.talk.lines.flatMap((l) => l.app ?? [])]);
  const first = new Map();
  for (const t of all) {
    if (!first.has(slug(t))) first.set(slug(t), t);
    assert.deepEqual(tokens(t), tokens(first.get(slug(t))), `${t} / ${first.get(slug(t))}`);
  }
});

test('소리마다 보통과 천천히가 있고, 천천히는 확실히 느리다', () => {
  const spoken = (path) => statSync(root + path).size / 8000 - 0.35; // 1초에 8000바이트(64k). 앞뒤의 조용한 0.35초를 뺌
  const quick = sounds.filter((t) => {
    for (const slow of [false, true]) assert.ok(existsSync(root + clip(t, slow)), clip(t, slow));
    return spoken(clip(t, true)) < spoken(clip(t)) * 1.3;
  });
  assert.deepEqual(quick, []);
});

test('쓰지 않는 소리 파일이 섞여 있지 않다', () => {
  const used = new Set(sounds.flatMap((t) => [clip(t), clip(t, true)]).map((p) => p.split('/').pop()));
  assert.deepEqual(readdirSync(`${root}audio`).filter((f) => !used.has(f)), []);
});
