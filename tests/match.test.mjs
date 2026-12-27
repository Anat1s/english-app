import test from 'node:test';
import assert from 'node:assert/strict';
import { tokens, compare, hears } from '../js/match.js';

const same = (a, b) => assert.deepEqual(tokens(a), tokens(b), `${a} = ${b}`);
const said = (en, core, ...alts) => compare({ en, core }, alts);
const marks = (r) => r.words.map((w) => (w.heard ? w.text : `(${w.text})`)).join(' ');

test('줄인 말과 풀어 쓴 말은 같은 말이다', () => {
  assert.deepEqual(tokens('I’m'), ['i', 'am']);
  same("I'm tired.", 'i am tired');
  same("What's your name?", 'what is your name');
  same("I don't understand.", 'I do not understand');
  same("I can't", 'I cannot');
  same("I'll take this", 'I will take this');
  same("It wasn't", 'it was not');
  same("Let's go", 'let us go');
  same('I wanna go', 'I want to go');
  same("They're here", 'they are here');
});

test('숫자, 시각, 돈은 읽는 말과 같다', () => {
  assert.deepEqual(tokens('25'), ['twenty', 'five']);
  assert.deepEqual(tokens('10:15'), ['ten', 'fifteen']);
  same('10', 'ten');
  same('at 10:00', 'at ten');
  same('at 10:05', 'at ten oh five');
  same("at 3 o'clock", 'at three');
  same('$5', 'five dollars');
  same('$1', 'one dollar');
  same('12', 'twelve');
  same('40', 'forty');
  same('120', 'one hundred twenty');
  same('twenty-five', '25');
});

test('소리가 같은 말은 어떤 철자로 적혀도 같다', () => {
  same('two', 'to');
  same('two', 'too');
  same('2', 'to');
  same('four', 'for');
  same('right', 'write');
  same('here', 'hear');
  same('okay', 'OK');
});

test('1단원 낱말을 폰이 소리만 듣고 다르게 적어도 같은 말이다', () => {
  same("I'm new here", "I'm knew hear");
  same('I drink tea', 'I drink tee');
  same('I drink tea', 'I drink T');
  same('I read books', 'I reed books');
  same('Yes, I do.', 'yeah I do');
  same("My name's Mina", 'my name is Mina');
  same("My favorite food's pizza", 'my favorite food is pizza');
  same("You're so nice.", 'your so nice');
  same('Do you travel a lot?', 'do you travel alot');
  same("What's your name?", 'whats your name');
  same("I'm good", 'Im good');
});

test('소리가 비슷해도 뜻이 달라지는 말은 다른 말이다', () => {
  assert.notDeepEqual(tokens('live'), tokens('leave'));
  assert.notDeepEqual(tokens('work'), tokens('walk'));
  assert.notDeepEqual(tokens('read'), tokens('red'));
  assert.notDeepEqual(tokens('your'), tokens('you'));
});

test('뜻이 다른 말은 같다고 하지 않는다', () => {
  assert.notDeepEqual(tokens('copy'), tokens('coffee'));
  assert.notDeepEqual(tokens('do'), tokens("don't"));
  assert.notDeepEqual(tokens('can'), tokens("can't"));
});

test('문장 틀과 핵심 단어가 들리면 알아들은 문장이다', () => {
  const r = said("What's your name?", "What's your name", 'what is your name');
  assert.equal(r.ok, true);
  assert.equal(marks(r), "What's your name?");
});

test('덜 중요한 말이 빠지면 알아들었지만 그 단어는 못 들은 걸로 표시한다', () => {
  const r = said('Can you help me with this?', 'Can you help', 'can you help me');
  assert.equal(r.ok, true);
  assert.equal(marks(r), 'Can you help me (with) (this?)');
});

test('핵심 단어가 다르게 들리면 알아들은 문장이 아니다', () => {
  const r = said('I like coffee.', 'I like coffee', 'I like copy');
  assert.equal(r.ok, false);
  assert.equal(marks(r), 'I like (coffee.)');
  assert.equal(r.heard, 'I like copy');
});

test("don't 가 do 로 들리면 뜻이 반대라서 알아들은 문장이 아니다", () => {
  const r = said("I don't understand.", "I don't understand", 'I do understand');
  assert.equal(r.ok, false);
  assert.equal(marks(r), "I (don't) understand.");
});

test('순서가 뒤바뀌면 앞뒤가 맞는 단어만 들은 걸로 본다', () => {
  assert.equal(said('Can you help me?', 'Can you help', 'help me can you').ok, false);
});

test('앞뒤로 다른 말이 붙어도 문장이 다 들어 있으면 알아들은 것이다', () => {
  assert.equal(said('How much is this?', 'How much is this', 'um how much is this please').ok, true);
});

test('폰이 후보를 여러 개 주면 가장 잘 맞는 것을 고른다', () => {
  const r = said('I like coffee.', 'I like coffee', 'I like copy', 'alike coffee', 'I like coffee', 'like');
  assert.equal(r.ok, true);
  assert.equal(r.heard, 'I like coffee');
});

test('낱말이 더 많이 겹치는 후보보다, 꼭 전해져야 하는 말이 다 들린 후보를 고른다', () => {
  const r = said('Do you work here?', 'you work', 'do you walk here', 'you work');
  assert.deepEqual([r.ok, r.heard], [true, 'you work']);
});

test('똑같이 맞으면 폰이 먼저 준 후보를 고른다', () => {
  assert.equal(said('I like coffee.', 'I like coffee', 'I like copy', 'I like cough').heard, 'I like copy');
});

test('아무것도 못 들었으면 모든 단어가 못 들은 말이다', () => {
  for (const alts of [[], [''], ['...']]) {
    const r = compare({ en: 'I like coffee.', core: 'I like coffee' }, alts);
    assert.equal(r.ok, false);
    assert.equal(marks(r), '(I) (like) (coffee.)');
  }
});

test('같은 단어가 두 번 나오는 문장도 자리마다 따로 본다', () => {
  const r = said('Do you know what to do?', 'Do you know what', 'you know what to do');
  assert.equal(marks(r), '(Do) you know what to do?');
  assert.equal(r.ok, false);
});

test('핵심이 아닌 단어는 core 가 거짓이다', () => {
  const r = said('Can I get some water?', 'Can I get water', 'can i get water');
  assert.deepEqual(r.words.map((w) => w.core), [true, true, true, false, true]);
  assert.equal(r.ok, true);
});

const said2 = (goal, ...alts) => hears(goal, alts);

test('다르게 대답해도 뜻이 통하면 통과하고, 실제로 한 말을 돌려준다', () => {
  const goal = { en: 'I like music.', core: 'I like music', also: ['I love music'] };
  const other = said2(goal, 'I love music');
  assert.deepEqual([other.ok, other.other, other.heard], [true, true, 'I love music']);
  const usual = said2(goal, 'I like music');
  assert.deepEqual([usual.ok, usual.other], [true, false]);
  const wrong = said2(goal, 'I like movies');
  assert.deepEqual([wrong.ok, wrong.other], [false, false]);
  assert.deepEqual(wrong.words.map((w) => w.heard), [true, true, false]);
});

test('폰이 준 후보 가운데 하나라도 다른 대답과 맞으면 통과한다', () => {
  const goal = { en: "I'm good.", core: "I'm good", also: ["I'm fine", 'Good'] };
  assert.equal(said2(goal, 'I am find', "I'm fine thanks").ok, true);
  assert.equal(said2(goal, 'good').ok, true);
});

test('내 말로 바꿔 넣는 자리는 못 들은 말로 치지 않는다', () => {
  const goal = { en: 'My name is Mina.', core: 'My name is', open: 'Mina' };
  const r = said2(goal, 'my name is jisoo');
  assert.equal(r.ok, true);
  assert.deepEqual(r.words.map((w) => w.open), [false, false, false, true]);
  assert.equal(said2(goal, 'my name').ok, false);
});

test('아무것도 안 들리면 다른 대답으로도 통과하지 않는다', () => {
  assert.equal(said2({ en: 'Yes, I do.', core: 'Yes I do', also: ['Yes'] }).ok, false);
});
