import test from 'node:test';
import assert from 'node:assert/strict';
import { SENTENCES } from '../js/data/mic-test.js';
import { result, reportText } from '../js/report.js';

const said = (ok, heard = '...') => ({ ok, heard, alts: [heard], conf: 0.9, ms: 1800, why: null, code: null });
const failed = (why, code = why) => ({ ok: false, heard: '', alts: [], conf: null, ms: 900, why, code });
// 앞에서부터 oks 만큼 들리고 그다음 nos 만큼 안 들린 상태. 나머지는 해 보지 않음
function state(oks, nos, more = {}) {
  const tries = {};
  SENTENCES.slice(0, oks + nos).forEach((s, i) => { tries[s.id] = [said(i < oks)]; });
  return { test: { step: 'done', at: 0, tries, record: 'heard', voice: { f: 'f2', m: 'm1' }, ...more } };
}

test('열 문장 가운데 일곱 문장부터 받아쓰기를 권하고, 여섯 문장까지는 녹음을 권한다', () => {
  assert.equal(result(state(7, 3)).mode, 'listen');
  assert.equal(result(state(6, 4)).mode, 'record');
  assert.equal(result(state(7, 3)).passed, 7);
});

test('안 해 본 문장에 따라 달라질 수 있으면 아직 정하지 않는다', () => {
  assert.equal(result(state(5, 0)).mode, null);
  assert.equal(result(state(7, 0)).mode, 'listen');
  assert.equal(result(state(0, 4)).mode, 'record');
  assert.deepEqual(result(state(8, 1)).left, [SENTENCES[9].id]);
});

test('두 번째에 들린 문장은 들린 문장이지만 한 번에 들린 문장은 아니다', () => {
  const s = state(9, 0);
  s.test.tries[SENTENCES[9].id] = [said(false), said(true)];
  assert.equal(result(s).passed, 10);
  assert.equal(result(s).first, 9);
});

test('소리가 안 들어왔거나 연결이 끊긴 것은 말한 횟수로 세지 않는다', () => {
  const s = state(9, 0);
  s.test.tries[SENTENCES[9].id] = [failed('no-speech')];
  assert.deepEqual(result(s).left, [SENTENCES[9].id]);
  s.test.tries[SENTENCES[9].id].push(said(true));
  assert.equal(result(s).first, 10);
});

const env = { app: true, size: '344x882', browser: 'Chrome 143', version: 'english-app-abc' };

test('복사한 글에 문장마다 폰이 들은 말이 들어 있다', () => {
  const s = state(10, 0);
  s.test.tries.korea = [{ ...said(false, "I'm from career"), alts: ["I'm from career", 'from korea'], conf: 0.41 }, said(true, "I'm from Korea")];
  s.test.tries.water = [];
  s.test.tries.much = [failed('failed', 'language-not-supported')];
  const text = reportText(s, env);
  for (const x of SENTENCES) assert.ok(text.includes(x.en), x.en);
  assert.ok(text.includes("X I'm from career | from korea"));
  assert.ok(text.includes("O I'm from Korea"));
  assert.match(text, /Can I get some water\?\n\s+건너뜀/);
  assert.match(text, /How much is this\?\n\s+- failed \(language-not-supported\)/);
});

test('복사한 글에 고른 목소리, 녹음 결과, 화면 크기와 버전이 들어 있다', () => {
  const text = reportText(state(8, 2), env);
  assert.match(text, /8\/10/);
  assert.match(text, /여자 2.*남자 1/);
  assert.match(text, /녹음: 잘 들림/);
  assert.match(text, /앱.*344x882.*Chrome 143/);
  assert.match(text, /english-app-abc/);
});

test('목소리를 안 골랐거나 녹음을 건너뛰어도 복사할 수 있다', () => {
  const text = reportText(state(0, 0, { record: null, voice: { f: null, m: null } }), { ...env, app: false });
  assert.match(text, /0\/10/);
  assert.doesNotMatch(text, /undefined|null|NaN/);
});
