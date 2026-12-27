import test from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, wordOf } from '../js/course.js';
import { begin, current, dueOf, forward, goalOf, keepLine, nextDay, settle, stepsOf } from '../js/lesson.js';
import { addDays } from '../js/records.js';

const START = '2026-01-01';
const fresh = () => ({ items: {}, days: {}, lessons: {}, now: null });
const perfect = () => ({ how: 'pass', recalled: true });

// 수업 하나를 끝까지 함. answer 는 할 일마다 어떻게 되었는지. 한 일의 목록을 돌려줌
function play(state, n, date, answer = perfect, stopAfter = Infinity) {
  const did = [];
  begin(state, n, date);
  for (let i = 0; i < stopAfter; i++) {
    const now = current(state);
    assert.ok(now, `${n}일차 ${i}번째 할 일이 없음`);
    const goal = goalOf(now.task, now.day);
    did.push({ step: now.step, index: now.index, of: now.of, ...now.task, en: goal?.en });
    if (goal) {
      const a = answer(now, goal);
      settle(state, goal, { heard: a.how === 'skip' ? null : goal.en.split(' ').map(() => a.how === 'pass'), ...a }, date);
    }
    if (!forward(state, date)) return did;
    assert.ok(i < 200, '끝나지 않음');
  }
  return did;
}
const stepNames = (did) => [...new Set(did.map((d) => d.step))];
const count = (did, step) => did.filter((d) => d.step === step).length;
const asked = (did, step = 'review') => did.filter((d) => d.step === step).map((d) => d.id);

test('나흘은 일곱 순서로 하고, 배운 것을 바로 말한다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4]) {
    const did = play(s, n, addDays(START, n - 1));
    assert.deepEqual(stepNames(did), ['review', 'words', 'grammar', 'repeat', 'swap', 'talk', 'write'], `${n}일차`);
    assert.equal(did[0].of, 7);
    assert.deepEqual([count(did, 'words'), count(did, 'grammar'), count(did, 'repeat'), count(did, 'write')], [8, 4, 6, 1]);
    assert.equal(count(did, 'swap'), dayOf(n).swaps.length);
    assert.equal(count(did, 'talk'), dayOf(n).talk.lines.filter((l) => l.say).length + 1, '앱의 마지막 말까지');
  }
});

test('첫날은 이미 아는 문장으로 몸을 풀고 시작한다', () => {
  const s = fresh();
  begin(s, 1, START);
  assert.deepEqual([current(s).title, current(s).task], ['몸풀기', { kind: 'recall', id: 'like-coffee' }]);
  assert.equal(s.items['like-coffee'], undefined, '복습 목록에는 넣지 않음');
});

test('문장은 보면서 세 번, 안 보고 세 번 말한다', () => {
  const did = play(fresh(), 1, START).filter((d) => d.step === 'repeat');
  assert.deepEqual(did.map((d) => d.kind), ['say', 'say', 'say', 'recall', 'recall', 'recall']);
  assert.deepEqual(did.slice(0, 3).map((d) => d.id), did.slice(3).map((d) => d.id));
});

test('다음 날 복습은 어제 문장 셋과, 그 문장에 없던 단어만 묻는다', () => {
  const s = fresh();
  play(s, 1, START);
  const review = asked(play(s, 2, addDays(START, 1)));
  assert.deepEqual(review.slice(0, 3).sort(), ['drink-coffee', 'like-music', 'love-movies']);
  assert.deepEqual(review.slice(3).sort(), ['books', 'read', 'tea', 'watch']);

  const again = fresh();
  play(again, 1, START);
  begin(again, 2, addDays(START, 1));
  assert.deepEqual(again.lessons[2].queue.slice(3, 7).sort(), ['books', 'read', 'tea', 'watch'], '문장에 든 단어는 맨 뒤에서 기다림');
});

test('문장에서 못 들은 단어는 복습에서 따로 묻는다', () => {
  const s = fresh();
  play(s, 1, START);
  const did = play(s, 2, addDays(START, 1), (now, goal) => (goal.id === 'drink-coffee' ? { how: 'miss', heard: [true, false, true] } : perfect()));
  assert.ok(asked(did).includes('drink'));
  assert.ok(!asked(did).includes('love'));
});

test('통한 문장이라도 못 들은 단어는 말한 것으로 치지 않는다', () => {
  const s = fresh();
  play(s, 1, START);
  begin(s, 2, addDays(START, 1));
  const { drink, love } = structuredClone(s.items);
  settle(s, goalOf({ kind: 'recall', id: 'drink-coffee' }, dayOf(2)), { how: 'pass', heard: [true, false, true] }, addDays(START, 1));
  settle(s, goalOf({ kind: 'recall', id: 'love-movies' }, dayOf(2)), { how: 'miss', heard: [true, true, false] }, addDays(START, 1));
  assert.equal(s.items.drink.said, drink.said);
  assert.equal(s.items.love.said, love.said + 1, '막힌 문장에서도 들린 단어는 셈');
});

test('말해 보다가 건너뛴 문장의 단어는 말한 것으로 치지 않는다', () => {
  const s = fresh();
  play(s, 1, START);
  begin(s, 2, addDays(START, 1));
  const { music } = structuredClone(s.items);
  settle(s, goalOf({ kind: 'recall', id: 'like-music' }, dayOf(2)), { how: 'skip', heard: [false, false, true] }, addDays(START, 1));
  assert.deepEqual(s.items.music, music);
});

test('같은 날 수업을 하나 더 하면 복습 없이 단어부터 하고, 번호는 2 / 7 이다', () => {
  const s = fresh();
  play(s, 1, START);
  begin(s, 2, START);
  const now = current(s);
  assert.deepEqual([now.step, now.index + 1, now.of], ['words', 2, 7]);
});

test('막힌 문장은 다음 날, 건너뛴 문장은 다음 복습에 먼저 나온다', () => {
  const s = fresh();
  play(s, 1, START, (now, goal) => ({ how: goal.id === 'love-movies' ? 'miss' : goal.id === 'drink-coffee' ? 'skip' : 'pass', recalled: true }));
  assert.equal(s.items['love-movies'].due, addDays(START, 1));
  assert.equal(asked(play(s, 2, addDays(START, 1)))[0], 'drink-coffee');
});

test('몸풀기나 바꿔 말하기에서 막히거나 건너뛴 문장도, 복습에서 말하면 다음 간격으로 넘어간다', () => {
  const s = fresh();
  const stuck = { 'like-coffee': 'skip', 'watch-movies': 'miss', 'drink-tea': 'skip' };
  play(s, 1, START, (now, goal) => ({ how: stuck[goal.id] ?? 'pass', recalled: true }));
  const next = addDays(START, 1);
  const review = asked(play(s, 2, next));
  assert.deepEqual(review.slice(0, 2).sort(), ['drink-tea', 'like-coffee'], '건너뛴 문장이 먼저');
  assert.ok(review.includes('watch-movies'));
  for (const id in stuck) assert.deepEqual([s.items[id].due, s.items[id].skip], [addDays(next, 3), false], id);
});

test('중간에 닫았다 열면 같은 할 일부터 이어지고, 하던 기록이 남는다', () => {
  const s = fresh();
  play(s, 1, START, perfect, 7);
  const before = current(s);
  const reopened = JSON.parse(JSON.stringify(s));
  begin(reopened, 1, addDays(START, 1));
  assert.deepEqual(current(reopened).task, before.task);
  assert.equal(reopened.lessons[1].said, 7);
});

test('복습하다 닫고 다른 날 열면 그날 나올 것으로 다시 고른다', () => {
  const s = fresh();
  play(s, 1, START);
  play(s, 2, addDays(START, 1), perfect, 1);
  const left = current(s).count;
  begin(s, 2, addDays(START, 1));
  assert.equal(current(s).count, left, '같은 날이면 하던 데부터');
  begin(s, 2, addDays(START, 9));
  assert.ok(current(s).count > left, '여러 날 지났으면 새로 고름');
});

test('다섯째 날은 새 말 없이 배운 문장 12개를 모두 복습하고 길게 대화한다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4]) play(s, n, addDays(START, n - 1));
  const did = play(s, 5, addDays(START, 4));
  assert.deepEqual(stepNames(did), ['review', 'talk', 'write', 'bones'], '막힌 문장이 없으면 그 순서는 건너뜀');
  const review = asked(did);
  assert.equal(review.filter((id) => id.includes('-') && dayOf(1).sentences.concat(dayOf(2).sentences, dayOf(3).sentences, dayOf(4).sentences).some((x) => x.id === id)).length, 12);
  assert.equal(new Set(review).size, review.length);
  assert.ok(review.includes('books') && review.includes('best'), '문장에 없던 단어도 물음');
  assert.ok(!review.includes('music'), '문장에서 말한 단어는 다시 묻지 않음');
  assert.equal(did[0].of, 5);
});

test('넷째 날과 같은 날에 다섯째 날까지 하면, 그날 말한 단어는 다시 묻지 않는다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4]) play(s, n, addDays(START, n - 1));
  begin(s, 5, addDays(START, 3));
  const words = s.lessons[5].queue.filter(wordOf);
  assert.ok(!words.includes('song') && !words.includes('best'), words.join(' '));
});

test('다섯째 날 대화에서 막힌 문장만 다시 말한다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4]) play(s, n, addDays(START, n - 1));
  const did = play(s, 5, addDays(START, 4), (now, goal) => ({ how: goal.id === 'drink-coffee' ? 'miss' : now.step === 'talk' && ['my-name', 'travel-a-lot'].includes(goal.id) ? 'miss' : now.step === 'talk' && goal.id === 'new-here' ? 'skip' : 'pass', recalled: true }));
  assert.deepEqual(asked(did, 'again'), ['my-name', 'travel-a-lot']);
  assert.deepEqual(stepNames(did), ['review', 'talk', 'again', 'write', 'bones']);
});

test('오래 쉬었다 와도 복습은 문장 8개와 단어 15개를 넘지 않는다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4]) play(s, n, addDays(START, n - 1));
  begin(s, 0, addDays(START, 60));
  const all = s.lessons[0].queue;
  assert.equal(all.filter((id) => s.items[id] && !dayOf(1).words.concat(dayOf(2).words, dayOf(3).words, dayOf(4).words).some((w) => w.id === id)).length, 8);
  assert.equal(all.length, 8 + 15);
});

test('단어가 많이 밀렸을 때는 복습할 문장에 없는 단어를 먼저 고른다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4]) play(s, n, addDays(START, n - 1));
  const did = play(s, 5, addDays(START, 4));
  for (const id of ['watch', 'books', 'read', 'tea', 'good', 'too', 'work', 'dogs', 'sports', 'play', 'phone', 'number', 'song', 'family', 'friend', 'best']) {
    assert.ok(asked(did).includes(id), id);
  }
});

test('건너뛴 단어는 복습할 문장에 들어 있고 단어가 많이 밀렸어도 빠지지 않는다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4]) play(s, n, addDays(START, n - 1));
  s.items.music.skip = true;
  begin(s, 0, addDays(START, 60));
  const { queue } = s.lessons[0];
  assert.ok(queue.includes('like-music'));
  assert.equal(queue.filter(wordOf)[0], 'music');
  assert.equal(queue.length, 8 + 15);
});

test('수업을 마치면 날짜와 한 일이 남고, 다시 해도 처음 마친 날은 그대로다', () => {
  const s = fresh();
  assert.equal(nextDay(s).day, 1);
  play(s, 1, START);
  assert.deepEqual([s.days[1].first, s.days[1].times, s.days[1].miss], [START, 1, 0]);
  assert.ok(s.days[1].said > 20);
  assert.deepEqual([s.lessons, s.now], [{}, null]);
  assert.equal(nextDay(s).day, 2);
  play(s, 1, addDays(START, 3));
  assert.deepEqual([s.days[1].first, s.days[1].last, s.days[1].times], [START, addDays(START, 3), 2]);
});

test('든 시간과, 힌트를 본 할 일의 수를 모아 남긴다', () => {
  const s = fresh();
  play(s, 1, START, (now) => ({ how: 'pass', hint: now.step === 'swap' ? 2 : 0 }));
  assert.equal(s.days[1].hint, dayOf(1).swaps.length);
  begin(s, 2, START);
  let all = 0;
  for (let more = true; more; all += 1500) more = forward(s, START, 1500);
  assert.equal(s.days[2].ms, all);
});

test('다섯 날을 마치면 다음 날이 없고, 복습만 따로 할 수 있다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4, 5]) play(s, n, addDays(START, n - 1));
  assert.equal(nextDay(s), undefined);
  const did = play(s, 0, addDays(START, 8));
  assert.deepEqual(stepNames(did), ['review']);
  assert.deepEqual(Object.keys(s.days), ['1', '2', '3', '4', '5'], '복습은 수업으로 세지 않음');
  assert.equal(s.last.n, 0);
});

test('다르게 대답했으면 그 문장의 복습은 그대로 두고, 말한 단어만 센다', () => {
  const s = fresh();
  play(s, 1, START);
  const before = structuredClone(s.items);
  s.now = 1;
  s.lessons[1] = { step: 'talk', at: 0, queue: [], stuck: [], said: 0, miss: 0, skip: 0 };
  const goal = goalOf({ kind: 'recall', id: 'like-music' }, dayOf(1));
  settle(s, goal, { how: 'pass', text: 'I love music', heard: [true, true, true], recalled: true, other: true }, addDays(START, 1));
  assert.deepEqual(s.items['like-music'], before['like-music']);
  assert.equal(s.items.love.said, before.love.said + 1);
  assert.equal(s.items.music.said, before.music.said + 1);
});

test('내용이 바뀌어 없어진 말이나 순서가 남아 있어도 멈추지 않는다', () => {
  const s = fresh();
  play(s, 1, START);
  begin(s, 2, addDays(START, 1));
  s.lessons[2].queue.unshift('없어진-말');
  begin(s, 2, addDays(START, 1));
  assert.notEqual(current(s).task.id, '없어진-말');
  for (const broken of [{ step: '없는 순서', at: 0 }, { step: 'words', at: 99 }]) {
    Object.assign(s.lessons[2], broken);
    begin(s, 2, addDays(START, 1));
    assert.ok(current(s), JSON.stringify(broken));
  }
});

test('순서마다 화면에 보여 줄 이름이 있다', () => {
  assert.deepEqual(stepsOf(2, { queue: [], stuck: [] }).map((x) => x.title), ['복습', '오늘의 단어', '오늘의 문법', '따라 말하기', '바꿔 말하기', '미니 대화', '한 줄 쓰기']);
  assert.deepEqual(stepsOf(5, { queue: [], stuck: [] }).map((x) => x.title), ['복습', '긴 대화', '막힌 문장', '한 줄 쓰기', '문법 모아 보기']);
});

test('오늘 복습할 것이 몇 개인지 알 수 있고, 다 하면 없어진다', () => {
  const s = fresh();
  assert.deepEqual(dueOf(s, START), { sentences: 0, words: 0 });
  for (const n of [1, 2, 3, 4, 5]) play(s, n, addDays(START, n - 1));
  assert.deepEqual(dueOf(s, addDays(START, 4)), { sentences: 0, words: 0 });
  const later = addDays(START, 40);
  assert.deepEqual(dueOf(s, later), { sentences: 8, words: 15 });
  play(s, 0, later);
  play(s, 0, later);
  assert.deepEqual(dueOf(s, later), { sentences: 0, words: 0 });
});

test('복습할 것이 없는데 복습을 열면 하던 수업으로 남지 않는다', () => {
  const s = fresh();
  for (const n of [1, 2, 3, 4, 5]) play(s, n, addDays(START, n - 1));
  begin(s, 0, addDays(START, 4));
  assert.deepEqual([current(s), s.lessons, s.now], [null, {}, null]);
  const left = play(s, 0, addDays(START, 9), perfect, 1);
  assert.equal(left.length, 1);
  for (const id in s.items) s.items[id].due = addDays(START, 99); // 그사이 다른 수업에서 모두 말한 상황
  begin(s, 0, addDays(START, 10));
  assert.deepEqual([current(s), s.lessons, s.now], [null, {}, null]);
});

test('지금 순서를 얼마나 했는지가 0 에서 1 까지 늘어난다', () => {
  const s = fresh();
  play(s, 1, START);
  const date = addDays(START, 1);
  begin(s, 2, date);
  const seen = [];
  for (let now = current(s); now.step === 'review'; now = current(s)) {
    seen.push(now.fill);
    settle(s, goalOf(now.task, now.day), { how: 'pass', recalled: true }, date);
    forward(s, date);
  }
  assert.equal(seen[0], 0);
  assert.ok(seen.length > 3 && seen.every((x, i) => i === 0 || (x > seen[i - 1] && x < 1)), seen.join(' '));
  assert.equal(current(s).fill, 0);
  forward(s, date);
  assert.equal(current(s).fill, 1 / 8);
});

test('쓴 문장은 날 번호와 날짜와 함께 남고, 다시 하면 하나 더 쌓인다', () => {
  const s = { ...fresh(), lines: [], now: 1 };
  keepLine(s, 'I like tea.', START);
  keepLine(s, 'I like dogs.', addDays(START, 8));
  assert.deepEqual(s.lines, [{ day: 1, date: START, text: 'I like tea.' }, { day: 1, date: addDays(START, 8), text: 'I like dogs.' }]);
});
