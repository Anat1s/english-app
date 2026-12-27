import test from 'node:test';
import assert from 'node:assert/strict';
import { LOG_MAX, note, usageText } from '../js/usage.js';

const env = { app: true, size: '475x694', browser: 'Chrome 159', version: 'english-app-0123456789' };
const state = (more = {}) => ({ prefs: { mode: null, hangul: false }, level: { unit: 1 }, items: {}, days: {}, lessons: {}, now: null, lines: [], log: [], ...more });
const tried = (more = {}) => ({ date: '2026-01-05', kind: 'recall', id: 'like-music', way: 'listen', ok: true, heard: 'I like music', why: null, code: null, ms: 1800, conf: 0.97, ...more });

test('사용 기록에는 마친 수업, 말하기 방식, 최근에 말한 것과 폰 정보가 있다', () => {
  const text = usageText(state({
    days: { 1: { first: '2026-01-05', last: '2026-01-05', times: 1, ms: 912000, said: 38, miss: 2, skip: 1, hint: 4, feel: 'hard' } },
    items: { music: { days: ['2026-01-06', '2026-01-09'] }, love: { days: [] }, 'like-music': { days: [] } },
    log: [tried({ ok: false, heard: 'I like museum' }), tried({ why: 'no-speech', code: 'nomatch', heard: '', ok: false, conf: null }), tried()],
  }), env);
  assert.match(text, /마친 수업: 1일차/);
  assert.match(text, /1일차 01-05, 15분, 말함 38, 막힘 2, 건너뜀 1, 힌트 4, 어려웠어요/);
  assert.match(text, /배운 단어 2개 \(입에 붙음 1\), 문장 1개 \(입에 붙음 0\)/);
  assert.match(text, /X "I like museum"/);
  assert.match(text, /no-speech \(nomatch\)/);
  assert.match(text, /O \(0\.97, 1\.8초\)/);
  assert.match(text, /폰: 앱, 475x694, Chrome 159/);
  assert.match(text, /버전: english-app-0123456789/);
});

test('실력 확인에서 어떤 문장을 알고 읽었는지 차례대로 적는다', () => {
  const answers = [[true, true], [true, false], [false, false]].map(([read, known], id) => ({ id, read, known }));
  assert.match(usageText(state({ level: { date: '2026-01-05', unit: 1, answers } }), env), /실력 확인: 1단원부터 \(뜻 OXX, 읽기 OOX\)/);
  assert.match(usageText(state(), env), /실력 확인: 건너뜀/);
});

test('하던 수업이 있으면 어디까지 했는지도 적는다', () => {
  const text = usageText(state({ now: 1, lessons: { 1: { date: '2026-01-05', step: 'swap', at: 2, queue: [], stuck: [], mine: {}, said: 3, miss: 0, skip: 0, hint: 0, ms: 0 } } }), env);
  assert.match(text, /하던 수업: 1일차 5 \/ 7 바꿔 말하기/);
});

test('아무것도 안 한 폰에서도 글이 만들어진다', () => {
  const text = usageText(state(), env);
  assert.match(text, /마친 수업: 아직 없음/);
  assert.doesNotMatch(text, /undefined|NaN|null/);
});

test('내가 쓴 문장과, 내 이름처럼 내 말로 바꿔 말한 것은 들어가지 않는다', () => {
  const s = state({ lines: [{ day: 1, date: '2026-01-05', text: 'I like secrets.' }] });
  note(s, tried({ id: 'my-name', heard: 'my name is Hong' }), { open: 'Mina' });
  note(s, tried({ id: 'my-name', heard: 'my dame is Hong', ok: false }), { open: 'Mina' });
  note(s, tried({ id: 'like-music', heard: 'I like museum', ok: false }), {});
  assert.doesNotMatch(JSON.stringify(s.log), /Hong/, '폰에도 남기지 않음');
  const text = usageText(s, env);
  assert.doesNotMatch(text, /secrets|Hong/);
  assert.match(text, /museum/);
  assert.match(text, /my-name O/);
});

test('말한 기록은 정해진 수만큼만 남고 새것이 위에 온다', () => {
  const s = state();
  for (let i = 0; i < LOG_MAX + 20; i++) note(s, tried({ heard: `n${i}`, ok: false }), {});
  assert.equal(s.log.length, LOG_MAX);
  const text = usageText(s, env);
  assert.ok(text.indexOf(`"n${LOG_MAX + 19}"`) < text.indexOf(`"n${LOG_MAX + 18}"`));
  assert.doesNotMatch(text, /"n19"/);
});
