import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEARNED, readLine } from '../js/write.js';
import { NEAR } from '../js/data/near.js';

const like = 'I like ___.';
const fixes = (frame, typed) => readLine(frame, typed).fixes.map(({ from, to }) => `${from} -> ${to}`);

test('빈칸에 쓴 말로 한 문장이 된다', () => {
  assert.deepEqual(readLine(like, 'music'), { why: null, text: 'I like music.', better: 'I like music.', fixes: [] });
  assert.equal(readLine("I'm ___.", 'from Korea').text, "I'm from Korea.");
  assert.equal(readLine('Do you like ___?', '  Korean   food ').text, 'Do you like Korean food?');
  assert.equal(readLine(like, 'music, movies and books.').text, 'I like music, movies and books.');
});

test('틀까지 다 써도 같은 문장이 된다', () => {
  for (const typed of ['I like music', 'i like  music.', 'like music']) assert.equal(readLine(like, typed).text, 'I like music.');
  assert.equal(readLine('Do you like ___?', 'do you like dogs?').text, 'Do you like dogs?');
  for (const typed of ['I’m Korean', "I'm Korean", 'I am Korean', 'Im Korean', 'am Korean']) assert.equal(readLine("I'm ___.", typed).text, "I'm Korean.", typed);
  assert.equal(readLine('My favorite food is ___.', 'my favorite food is pizza').text, 'My favorite food is pizza.');
});

test('배운 말의 철자가 한 글자 다르면, 쓴 대로와 고친 것을 둘 다 준다', () => {
  assert.deepEqual(readLine(like, 'musik'), { why: null, text: 'I like musik.', better: 'I like music.', fixes: [{ from: 'musik', to: 'music' }] });
  assert.deepEqual(fixes(like, 'moveis'), ['moveis -> movies']);
  assert.deepEqual(fixes('My favorite food is ___.', 'piza'), ['piza -> pizza']);
  assert.deepEqual(fixes(like, 'coffe and pood'), ['coffe -> coffee', 'pood -> food']);
  assert.equal(readLine(like, 'coffe, movis').better, 'I like coffee, movies.');
});

test('나라 이름과 그 나라 말은 큰 글자로 시작한다', () => {
  assert.deepEqual(fixes("I'm ___.", 'korean'), ['korean -> Korean']);
  assert.deepEqual(fixes("I'm ___.", 'from korea'), ['korea -> Korea']);
  assert.deepEqual(fixes("I'm ___.", 'Koren'), ['Koren -> Korean']);
});

test('개 한 마리가 아니라 개를 좋아한다고 쓸 때는 s 를 알려 준다', () => {
  assert.deepEqual(fixes(like, 'dog'), ['dog -> dogs']);
  assert.deepEqual(fixes(like, 'Korean movie'), ['movie -> movies']);
  assert.deepEqual(fixes('I love ___.', 'my dog'), []);
});

test('안 배운 말, 이름, 진짜 있는 다른 말은 그대로 둔다', () => {
  for (const typed of ['chicken', 'tteokbokki', 'cats', 'rice', 'boots', 'summer rain', 'meat', 'songs', 'favourite food', 'Busan', 'Songi', 'BTS', 'K-pop', 'the sea', 'tee']) {
    assert.deepEqual(readLine(like, typed), { why: null, text: `I like ${typed}.`, better: `I like ${typed}.`, fixes: [] });
  }
  assert.deepEqual(fixes("I'm ___.", 'Mira'), [], '사람 이름을 미나로 고치지 않음');
});

test('키보드가 큰 글자로 바꾼 것은 고칠 것으로 치지 않는다', () => {
  for (const typed of ['Music', 'MUSIC', 'Music.']) assert.deepEqual(readLine(like, typed), { why: null, text: 'I like music.', better: 'I like music.', fixes: [] });
});

test('문장이 안 되면 왜 그런지 알려 준다', () => {
  for (const typed of ['', '   ', '...', '123', 'I like', 'i like.']) assert.equal(readLine(like, typed).why, 'empty', typed);
  for (const typed of ['음악', 'music 음악', 'ㅡㅕ냧']) assert.equal(readLine(like, typed).why, 'korean', typed);
  for (const typed of ["I'm Korean", 'I love dogs', 'I drink tea']) assert.equal(readLine(like, typed).why, 'sentence', typed);
  assert.equal(readLine(like, 'ice cream').why, null);
});

test('진짜 있는 비슷한 말의 목록에는 배운 말이 없고, 모두 배운 말과 한 글자 차이다', () => {
  assert.ok(NEAR.size > 100);
  assert.deepEqual([...NEAR].filter((w) => LEARNED.includes(w)), []);
  for (const w of ['rice', 'meat', 'boots', 'line', 'game', 'sing', 'form']) assert.ok(NEAR.has(w), w);
  for (const w of ['dog', 'book', 'movie', 'sport', 'koran']) assert.ok(!NEAR.has(w), w);
});
