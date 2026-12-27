import test from 'node:test';
import assert from 'node:assert/strict';
import { SENTENCES } from '../js/data/check.js';
import { choices, judge } from '../js/level.js';

// 뜻을 안 것 O, 모른 것 X. 읽기는 다 되는 것으로
const answers = (marks, hard = 0) => [...marks].map((m, i) => ({ id: i, read: i >= hard, known: m === 'O' }));

test('두 문장을 연달아 모르면 멈추고, 그 첫 문장의 단원에서 시작한다', () => {
  assert.deepEqual(judge(answers('XX')), { over: true, unit: 1, hangul: false });
  assert.deepEqual(judge(answers('OXX')), { over: true, unit: 1, hangul: false });
  assert.deepEqual(judge(answers('OOXX')), { over: true, unit: 2, hangul: false });
  assert.deepEqual(judge(answers('OOOXX')), { over: true, unit: 2, hangul: false });
  assert.deepEqual(judge(answers('OXOXOOOXX')), { over: true, unit: 4, hangul: false });
});

test('한 문장만 모르거나 아직 덜 물었으면 계속한다', () => {
  for (const marks of ['', 'X', 'O', 'OXO', 'XOXOXOXOXOX']) assert.equal(judge(answers(marks)).over, false, marks);
});

test('끝까지 다 물으면 마지막 단원이거나, 마지막에 모른 단원이다', () => {
  assert.deepEqual(judge(answers('OOOOOOOOOOOO')), { over: true, unit: 6, hangul: false });
  assert.deepEqual(judge(answers('OOOOOOOOOOOX')), { over: true, unit: 6, hangul: false });
  assert.deepEqual(judge(answers('XOXOXOXOXOXO')), { over: true, unit: 6, hangul: false });
});

test('물어본 문장의 절반이 읽기 어려웠으면 한글 발음을 켠다', () => {
  assert.equal(judge(answers('OOXX', 2)).hangul, true);
  assert.equal(judge(answers('OOXX', 1)).hangul, false);
  assert.equal(judge(answers('XX', 1)).hangul, true);
  assert.equal(judge([]).hangul, false);
});

test('단원마다 두 문장이고, 쉬운 단원부터 나오며, 뜻 셋이 모두 다르다', () => {
  assert.deepEqual(SENTENCES.map((s) => s.unit), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  const spots = SENTENCES.map((s, i) => {
    const three = choices(i);
    assert.deepEqual([...three].sort(), [s.ko, ...s.wrong].sort());
    assert.equal(new Set(three).size, 3);
    assert.ok(s.en.split(' ').length <= 7, s.en);
    for (const mean of three) assert.equal(mean.at(-1), s.en.at(-1), `문장 부호만 보고 고를 수 있음: ${mean}`);
    return three.indexOf(s.ko);
  }).join('');
  for (const spot of '012') assert.equal(spots.split(spot).length - 1, 4, `바른 뜻이 한자리에 몰림: ${spots}`);
  assert.doesNotMatch(spots, /(.)\1/, '같은 자리가 이어짐');
});

test('마이크 시험에서 뜻을 이미 본 문장은 묻지 않는다', () => {
  const seen = ['I like coffee.', "I'm from Korea.", 'Do you like music?', "What's your name?", 'Can you help me with this?', 'Can you say that again?', "I don't understand.", 'Can I get some water?', 'How much is this?', 'Where is the bathroom?'];
  assert.deepEqual(SENTENCES.filter((s) => seen.includes(s.en)), []);
});
