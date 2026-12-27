import test from 'node:test';
import assert from 'node:assert/strict';
import { hintsOf } from '../js/hint.js';

const show = (...args) => hintsOf(...args).map((level) => level.map(Number).join(''));

test('힌트는 첫 단어, 절반, 전체 순서로 나온다', () => {
  assert.deepEqual(show('I like music.'), ['000', '100', '110', '111']);
  assert.deepEqual(show('Do you like Korean food?'), ['00000', '10000', '11100', '11111']);
});

test('짧은 말은 같은 힌트를 두 번 보여 주지 않는다', () => {
  assert.deepEqual(show('watch movies'), ['00', '10', '11']);
  assert.deepEqual(show('music'), ['0', '1']);
});

test('바꿔 말하기는 문장 틀을 보여 주고 오늘 단어만 비워 둔다', () => {
  const keep = (w) => !['favorite', 'song'].includes(w);
  assert.deepEqual(show("What's your favorite song?", keep), ['1100', '1110', '1111']);
});

test('비울 말이 없으면 문장을 통째로 비운다', () => {
  assert.deepEqual(show('Yes, I do.', () => true), ['000', '100', '110', '111']);
});

test('떨어져 있는 빈칸도 앞에서부터 하나씩 열린다', () => {
  const keep = (w) => !['favorite', 'pizza'].includes(w);
  assert.deepEqual(show('My favorite food is pizza.', keep), ['10110', '11110', '11111']);
});
