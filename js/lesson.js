// 하루 수업의 순서. 수업은 순서(step)의 목록, 순서는 할 일(task)의 목록이고 화면 하나가 할 일 하나를 맡음
// 하다 만 수업은 state.lessons[날 번호] 에 남아서, 껐다 켜도 같은 할 일부터 이어짐
import { DAYS, dayOf, sentenceOf, wordOf, wordsIn } from './course.js';
import { meet, miss, pass, pick, skip } from './records.js';

const LIMIT = { sentences: 8, words: 15 }; // 하루에 나오는 복습
const WIDE = { sentences: 16, words: 30 }; // 다섯째 날

const isReviewDay = (day) => Boolean(day && !day.words);
export const nextDay = (state) => DAYS.find((d) => !state.days[d.day]);

const talkTasks = (talk) => [
  ...talk.lines.flatMap((l, line) => (l.say ? [{ kind: 'turn', line }] : [])),
  { kind: 'turn', line: talk.lines.length }, // 앱의 마지막 말
];

// n 이 0 이면 복습만 하는 수업
export function stepsOf(n, { queue, stuck }) {
  const day = dayOf(n);
  const recall = (id) => ({ kind: 'recall', id });
  const review = { name: 'review', title: day?.warmup && queue[0] === day.warmup.id ? '몸풀기' : '복습', tasks: queue.map(recall) };
  if (!day) return [review];
  const write = { name: 'write', title: '한 줄 쓰기', tasks: [{ kind: 'write' }] };
  if (isReviewDay(day)) {
    return [
      review,
      { name: 'talk', title: '긴 대화', tasks: talkTasks(day.talk) },
      { name: 'again', title: '막힌 문장', tasks: stuck.map(recall) },
      write,
      { name: 'bones', title: '문법 모아 보기', tasks: [{ kind: 'bones' }] },
    ];
  }
  const sentences = day.sentences.map((s) => s.id);
  return [
    review,
    { name: 'words', title: '오늘의 단어', tasks: day.words.map((w) => ({ kind: 'word', id: w.id })) },
    { name: 'grammar', title: '오늘의 문법', tasks: [{ kind: 'explain' }, ...day.grammar.puzzles.map((_, at) => ({ kind: 'blocks', at }))] },
    { name: 'repeat', title: '따라 말하기', tasks: [...sentences.map((id) => ({ kind: 'say', id })), ...sentences.map(recall)] },
    { name: 'swap', title: '바꿔 말하기', tasks: day.swaps.map((s) => ({ kind: 'swap', id: s.id })) },
    { name: 'talk', title: '미니 대화', tasks: talkTasks(day.talk) },
    write,
  ];
}

// 복습할 것: 문장이 먼저, 그다음 단어. 복습할 문장에 든 단어는 맨 뒤에 두었다가 문장에서 말했으면 뺌
function reviewOf(state, n, date) {
  const { items } = state;
  const all = isReviewDay(dayOf(n));
  const limit = all ? WIDE : LIMIT;
  const known = Object.keys(items);
  const sentences = pick(items, known.filter(sentenceOf), date, { limit: limit.sentences, all });
  const inside = new Set(sentences.flatMap((id) => wordsIn(sentenceOf(id).en).map((w) => w.id)));
  const words = pick(items, known.filter(wordOf), date, { all }).filter((id) => items[id].seen !== date || items[id].skip);
  const later = (id) => inside.has(id) && !items[id].skip;
  const queue = [...sentences, ...[...words.filter((id) => !later(id)), ...words.filter(later)].slice(0, limit.words)];
  const { warmup } = dayOf(n) ?? {};
  return queue.length || !warmup ? queue : [warmup.id];
}

// 오늘 복습할 것의 수
export function dueOf(state, date) {
  const queue = reviewOf(state, 0, date);
  const words = queue.filter(wordOf).length;
  return { sentences: queue.length - words, words };
}

// 오늘 이미 말한 단어는 따로 묻지 않음
const fresh = (state, queue, date) => queue.filter((id) => !wordOf(id) || state.items[id]?.seen !== date || state.items[id].skip);

const firstStep = (steps, from = 0) => steps.findIndex((s, i) => i >= from && s.tasks.length);

// 수업을 열거나, 하다 만 데서 이어 감
export function begin(state, n, date) {
  const at = state.lessons[n];
  if (!at) state.lessons[n] = { date, step: 'review', at: 0, queue: reviewOf(state, n, date), asked: 0, stuck: [], mine: {}, said: 0, miss: 0, skip: 0, hint: 0, ms: 0 };
  const lesson = state.lessons[n];
  if (at && at.step === 'review' && at.date !== date) Object.assign(lesson, { queue: reviewOf(state, n, date), asked: 0 });
  lesson.date = date;
  lesson.queue = lesson.queue.filter((id) => sentenceOf(id) || wordOf(id));
  lesson.stuck = lesson.stuck.filter(sentenceOf);
  const steps = stepsOf(n, lesson);
  const step = steps.findIndex((s) => s.name === lesson.step);
  if (!steps[step]?.tasks[lesson.at]) Object.assign(lesson, { step: steps[firstStep(steps, Math.max(step, 0))]?.name, at: 0 });
  state.now = lesson.step ? n : null;
  if (!lesson.step) delete state.lessons[n]; // 복습할 것이 없음
}

// 지금 할 일. 할 일이 없으면 null
export function current(state) {
  const lesson = state.lessons[state.now];
  if (!lesson) return null;
  const steps = stepsOf(state.now, lesson);
  const index = steps.findIndex((s) => s.name === lesson.step);
  const task = steps[index]?.tasks[lesson.at];
  if (!task) return null;
  const { name, title, tasks } = steps[index];
  const { at } = lesson;
  const done = name === 'review' ? lesson.asked ?? 0 : at; // 복습은 한 것이 목록에서 빠짐
  const left = tasks.length - at;
  return { day: dayOf(state.now), step: name, title, index, of: steps.length, at, count: tasks.length, left, fill: done / (done + left), task };
}

// 다음 할 일로. 수업이 끝났으면 false. ms 는 방금 할 일에 쓴 시간
export function forward(state, date, ms = 0) {
  const n = state.now;
  const lesson = state.lessons[n];
  lesson.ms += ms;
  if (lesson.step === 'review') Object.assign(lesson, { queue: fresh(state, lesson.queue.slice(1), date), asked: (lesson.asked ?? 0) + 1 });
  else lesson.at += 1;
  const steps = stepsOf(n, lesson);
  const step = steps.findIndex((s) => s.name === lesson.step);
  if (steps[step].tasks[lesson.at]) return true;
  const next = firstStep(steps, step + 1);
  if (next >= 0) {
    Object.assign(lesson, { step: steps[next].name, at: 0 });
    return true;
  }
  finish(state, n, date);
  return false;
}

function finish(state, n, date) {
  const { said, miss: missed, skip: skipped, hint, ms } = state.lessons[n];
  const done = { said, miss: missed, skip: skipped, hint, ms };
  const old = state.days[n];
  if (n) state.days[n] = { first: old?.first ?? date, last: date, times: (old?.times ?? 0) + 1, ...done };
  state.last = { n, date, ...done };
  delete state.lessons[n];
  state.now = null;
}

// 한 줄 쓰기로 쓴 문장
export function keepLine(state, text, date) { state.lines.push({ day: state.now, date, text }); }

const plain = (word) => word.toLowerCase().replace(/[^a-z']/g, '');

// 말할 문장. 말하는 할 일이 아니면 null
// hidden: 영어를 감추고 뜻만 보여 줌, keep: 감춰도 보여 줄 단어(문장 틀), sounds: 들려줄 소리
export function goalOf(task, day) {
  const word = ['word', 'recall'].includes(task.kind) && wordOf(task.id);
  if (word) {
    const { id, en, pair } = word;
    const isNew = task.kind === 'word';
    return { id, en: pair.en, core: en, ko: pair.ko, hangul: pair.hangul, sounds: isNew ? [en, pair.en] : [pair.en], hidden: !isNew };
  }
  const line = task.kind === 'turn' ? day.talk.lines[task.line] : null;
  const sentence = sentenceOf(line ? line.say : task.id);
  if (!sentence) return null;
  const goal = { ...sentence, sounds: [sentence.en], hidden: task.kind !== 'say' };
  if (line) return { ...goal, line: task.line, cue: line.cue, also: line.also, ko: line.ko ?? sentence.ko };
  if (task.kind !== 'swap') return goal;
  const blank = new Set([...day.words.flatMap((w) => w.en.split(' ')), sentence.open ?? ''].map(plain));
  return { ...goal, keep: (w) => !blank.has(w) };
}

// 말한 결과를 기록함
// how: pass 통함, miss 막힘(다음 날 다시), skip 지금은 말 못 함. said: 막혔어도 끝내 말했는지
// heard: 문장의 단어마다 들렸는지(모르면 null), recalled: 힌트 없이 뜻만 보고 말했는지
// other: 다르게 대답해서 통했는지, text: 실제로 한 말
export function settle(state, goal, { how, said = how === 'pass', heard = null, recalled = false, other = false, hint = 0, text = goal.en }, date) {
  const { items } = state;
  const lesson = state.lessons[state.now];
  lesson.said += said;
  lesson.miss += how === 'miss';
  lesson.skip += how === 'skip';
  lesson.hint += hint > 0;
  if (goal.line !== undefined) (lesson.mine ??= {})[goal.line] = said ? text : goal.en;
  if (goal.cue && how === 'miss' && !lesson.stuck.includes(goal.id)) lesson.stuck.push(goal.id);

  const day = dayOf(state.now);
  const learning = DAYS.some((d) => [...(d.words ?? []), ...(d.sentences ?? [])].some((x) => x.id === goal.id));
  if (!other && (learning || items[goal.id] || how !== 'pass')) { // 몸풀기와 바꿔 말하기 문장은 막혔을 때만 복습에 들어감
    meet(items, goal.id, date);
    if (how === 'pass') pass(items, goal.id, date, recalled);
    if (how === 'miss') miss(items, goal.id, date);
    if (how === 'skip') skip(items, goal.id);
  }
  if (how === 'skip') return;
  for (const { id, at } of wordsIn(other ? text : goal.en)) {
    if (id === goal.id || !items[id]) continue;
    if (other || (heard ? at.every((i) => heard[i]) : said)) pass(items, id, date, recalled);
  }
}
