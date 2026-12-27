import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DAYS, dayOf, sentenceOf, wordOf, wordsIn } from '../js/course.js';
import { goalOf, stepsOf } from '../js/lesson.js';
import { clip } from '../js/clip.js';
import { hears } from '../js/match.js';
import { hintsOf } from '../js/hint.js';

const ids = (en) => wordsIn(en).map((w) => w.id);
const blank = { queue: [], stuck: [] };
// 말하기를 시키는 모든 자리
const goals = DAYS.flatMap((d) => {
  const review = [...(d.words ?? []), ...(d.sentences ?? [])].map((x) => ({ kind: 'recall', id: x.id }));
  const tasks = [...stepsOf(d.day, blank).flatMap((s) => s.tasks), ...review];
  return tasks.map((task) => ({ day: d.day, task, goal: goalOf(task, d) })).filter((x) => x.goal);
});

test('문장 안에 든 배운 단어를 자리와 함께 찾는다', () => {
  assert.deepEqual(wordsIn('I like music.'), [{ id: 'music', at: [2] }]);
  assert.deepEqual(wordsIn('Do you travel a lot?'), [{ id: 'a-lot', at: [3, 4] }, { id: 'travel', at: [2] }]);
  assert.deepEqual(ids("I'm from Korea."), ['from'], 'Korean 은 Korea 와 다른 말');
  assert.deepEqual(ids('I love my family.'), ['love', 'family']);
  assert.deepEqual(ids('I have a car.'), [], 'a lot 은 두 낱말이 다 있어야 함');
});

test('받아쓴 글처럼 문장 부호가 없어도 찾는다', () => {
  assert.deepEqual(ids('i love movies'), ['love', 'movies']);
  assert.deepEqual(ids(''), []);
});

test('날과 문장과 단어를 이름으로 찾고, 없는 이름은 없다고 한다', () => {
  assert.equal(dayOf(3).title, '궁금한 것 물어보기');
  assert.equal(wordOf('tea').en, 'tea');
  assert.equal(sentenceOf('like-coffee').en, 'I like coffee.', '몸풀기 문장도');
  assert.equal(sentenceOf('drink-tea').en, 'I drink tea.', '바꿔 말하기 문장도');
  assert.deepEqual([dayOf(9), wordOf('nope'), sentenceOf('nope')], [undefined, undefined, undefined]);
});

test('말하기를 시키는 자리마다 뜻과 소리가 있고, 그대로 말하면 통과한다', () => {
  assert.ok(goals.length > 100);
  for (const { day, task, goal } of goals) {
    const where = `${day}일차 ${task.kind} ${goal.en}`;
    assert.match(goal.ko, /[가-힣]/, where);
    assert.ok(goal.sounds.length, where);
    for (const s of goal.sounds) assert.ok(existsSync(new URL(clip(s).replace('./', '../'), import.meta.url)), clip(s));
    assert.equal(hears(goal, [goal.en]).ok, true, where);
  }
});

test('낱말은 짝으로 말하고, 그 낱말만 들리면 통과한다', () => {
  const watch = goalOf({ kind: 'word', id: 'watch' }, dayOf(1));
  assert.deepEqual([watch.en, watch.ko, watch.hidden, watch.sounds], ['watch movies', '영화를 보다', false, ['watch', 'watch movies']]);
  assert.equal(hears(watch, ['watch movie']).ok, true);
  assert.equal(hears(watch, ['movies']).ok, false);
  const again = goalOf({ kind: 'recall', id: 'watch' }, dayOf(2));
  assert.deepEqual([again.hidden, again.sounds], [true, ['watch movies']]);
});

test('새 단어와 따라 말하기만 영어를 보여 주고, 나머지는 뜻만 보여 준다', () => {
  const hidden = (kind) => [...new Set(goals.filter((g) => g.task.kind === kind).map((g) => g.goal.hidden))];
  assert.deepEqual(['word', 'say', 'recall', 'swap', 'turn'].map(hidden), [[false], [false], [true], [true], [true]]);
});

test('바꿔 말하기에서는 틀이 보이고 오늘 단어 자리가 비어 있다', () => {
  const shown = (day, id) => {
    const goal = goalOf({ kind: 'swap', id }, dayOf(day));
    return goal.en.split(' ').map((w, i) => (hintsOf(goal.en, goal.keep)[0][i] ? w : '_')).join(' ');
  };
  assert.equal(shown(1, 'watch-movies'), 'I _ _');
  assert.equal(shown(2, 'im-korean'), "I'm _");
  assert.equal(shown(3, 'like-dogs'), 'Do you like _');
  assert.equal(shown(3, 'yes-i-do'), '_ _ _');
  assert.equal(shown(4, 'phone-number'), "What's your _ _");
});

test('대화에서는 그 자리의 뜻과 다른 대답이 붙는다', () => {
  const line = dayOf(3).talk.lines.findIndex((l) => l.say === 'yes-i-do');
  const goal = goalOf({ kind: 'turn', line }, dayOf(3));
  assert.deepEqual([goal.ko, goal.cue, goal.also], ['네, 해요.', '그렇다고 대답해 보세요.', ['Yes']]);
  assert.equal(goalOf({ kind: 'turn', line: 99 }, dayOf(3)), null, '앱이 마지막 말을 하는 자리에는 할 말이 없음');
});
