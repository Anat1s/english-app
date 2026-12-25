import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SENTENCES, VOICES, SAMPLE, clip } from '../js/data/mic-test.js';
import { tokens, compare } from '../js/match.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const size = (p) => statSync(root + p).size;
const ids = [...SENTENCES.map((s) => s.id), ...VOICES.map((v) => v.id)];

test('시험 문장은 10개이고 이름이 겹치지 않는다', () => {
  assert.equal(SENTENCES.length, 10);
  assert.equal(new Set(ids).size, ids.length);
});

test('문장마다 뜻과 한글 발음이 있다', () => {
  for (const s of SENTENCES) {
    assert.match(s.ko, /[가-힣].*[.?]$/, s.id);
    assert.match(s.hangul, /^[가-힣 ]+$/, s.id);
  }
});

test('핵심 말은 문장 안에 순서대로 들어 있고, 그대로 말하면 통과한다', () => {
  for (const s of SENTENCES) {
    const rest = tokens(s.core);
    for (const t of tokens(s.en)) if (t === rest[0]) rest.shift();
    assert.deepEqual(rest, [], s.en);
    const r = compare(s, [s.en]);
    assert.ok(r.ok && r.words.every((w) => w.heard), s.en);
    assert.equal(compare(s, []).ok, false);
  }
});

test('목소리 후보는 여자 셋, 남자 셋이다', () => {
  assert.deepEqual(['f', 'm'].map((x) => VOICES.filter((v) => v.sex === x).length), [3, 3]);
  assert.ok(SAMPLE.en && SAMPLE.ko);
});

test('문장과 목소리 후보마다 보통 소리와 천천히 소리가 있고, 천천히가 더 길다', () => {
  for (const id of ids) {
    for (const slow of [false, true]) assert.ok(existsSync(root + clip(id, slow)), clip(id, slow));
    assert.ok(size(clip(id, true)) > size(clip(id)) * 1.15, id); // 음질이 같으므로 크기가 곧 길이
  }
});

test('쓰지 않는 소리 파일이 섞여 있지 않다', () => {
  const used = new Set(ids.flatMap((id) => [clip(id), clip(id, true)]).map((p) => p.split('/').pop()));
  assert.deepEqual(readdirSync(`${root}audio/test`).filter((f) => !used.has(f)), []);
});
