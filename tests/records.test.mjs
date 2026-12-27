import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayKey, meet, miss, pass, pick, settled, skip } from '../js/records.js';

const at = (text) => new Date(text); // 시간대 없이 쓰면 이 컴퓨터의 시각

test('하루는 새벽 4시에 바뀐다', () => {
  assert.equal(dayKey(at('2026-12-28T03:59:00')), '2026-12-27');
  assert.equal(dayKey(at('2026-12-28T04:00:00')), '2026-12-28');
  assert.equal(dayKey(at('2027-01-01T01:00:00')), '2026-12-31');
  assert.equal(dayKey(at('2026-03-05T12:00:00')), '2026-03-05');
});

test('날짜를 더하면 달과 해가 넘어간다', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-07', 30), '2026-04-06');
});

test('말할 때마다 1, 3, 7, 14, 30일 뒤에 다시 나오고, 그 뒤로는 30일마다 나온다', () => {
  const items = {};
  let date = '2026-01-01';
  meet(items, 'a', date);
  pass(items, 'a', date);
  const gaps = [];
  for (let i = 0; i < 6; i++) {
    const { due } = items.a;
    gaps.push((Date.parse(due) - Date.parse(date)) / 864e5);
    date = due;
    pass(items, 'a', date, true);
  }
  assert.deepEqual(gaps, [1, 3, 7, 14, 30, 30]);
});

test('배운 날 여러 번 말해도 다음 날 다시 나온다', () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  for (let i = 0; i < 4; i++) pass(items, 'a', '2026-01-01', true);
  assert.equal(items.a.due, '2026-01-02');
  assert.equal(items.a.said, 4);
});

test('배운 날 건너뛰었다가 바로 말해도 다음 날 다시 나온다', () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  skip(items, 'a');
  pass(items, 'a', '2026-01-01', true);
  assert.equal(items.a.due, '2026-01-02');
});

test('이미 배운 것을 다시 만나도 처음 배운 날과 기록은 그대로다', () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  pass(items, 'a', '2026-01-02', true);
  const before = structuredClone(items.a);
  meet(items, 'a', '2026-01-09');
  assert.deepEqual(items.a, before);
});

test('때가 되기 전에 말하면 간격은 그대로 두고 오늘부터 다시 센다', () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  pass(items, 'a', '2026-01-02', true); // 다음은 3일 뒤인 5일
  pass(items, 'a', '2026-01-03', true);
  assert.equal(items.a.due, '2026-01-06');
  pass(items, 'a', '2026-01-06', true);
  assert.equal(items.a.due, '2026-01-13');
});

test('같은 날 두 번 말해도 간격이 두 번 늘지 않는다', () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  pass(items, 'a', '2026-01-02', true);
  pass(items, 'a', '2026-01-02', true);
  assert.equal(items.a.due, '2026-01-05');
});

test('막히면 다음 날 다시 나오고 간격은 처음부터 는다', () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  pass(items, 'a', '2026-01-02', true);
  pass(items, 'a', '2026-01-05', true);
  miss(items, 'a', '2026-01-12');
  assert.equal(items.a.due, '2026-01-13');
  pass(items, 'a', '2026-01-13', true);
  assert.equal(items.a.due, '2026-01-16');
});

test('건너뛴 말은 다음 복습에 가장 먼저 나오고, 말하고 나면 표시가 사라진다', () => {
  const items = {};
  for (const id of ['a', 'b', 'c']) { meet(items, id, '2026-01-01'); }
  skip(items, 'c');
  assert.deepEqual(pick(items, ['a', 'b', 'c'], '2026-01-01', { limit: 9 }), ['c'], '같은 날 수업을 하나 더 해도 나옴');
  assert.deepEqual(pick(items, ['a', 'b', 'c'], '2026-01-02', { limit: 9 }), ['c', 'a', 'b']);
  pass(items, 'c', '2026-01-02', true);
  assert.equal(items.c.skip, false);
  assert.deepEqual(pick(items, ['a', 'b', 'c'], '2026-01-02', { limit: 9 }), ['a', 'b']);
});

test('때가 안 된 말을 건너뛰면 먼저 나오기만 하고, 간격이 앞당겨 늘지는 않는다', () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  pass(items, 'a', '2026-01-02', true); // 다음은 3일 뒤인 5일
  skip(items, 'a');
  assert.deepEqual(pick(items, ['a'], '2026-01-03', { limit: 9 }), ['a']);
  pass(items, 'a', '2026-01-03', true);
  assert.equal(items.a.due, '2026-01-06');
});

test('오래 못 본 것부터 정해진 개수만 고르고, 아직 때가 안 된 것은 빼놓는다', () => {
  const items = {};
  meet(items, 'new', '2026-01-08');
  meet(items, 'old', '2026-01-01');
  meet(items, 'mid', '2026-01-05');
  meet(items, 'far', '2026-01-02');
  pass(items, 'far', '2026-01-08', true); // 11일에 나옴
  const ids = ['new', 'far', 'mid', 'old', '배우지 않은 말'];
  assert.deepEqual(pick(items, ids, '2026-01-09', { limit: 9 }), ['old', 'mid', 'new']);
  assert.deepEqual(pick(items, ids, '2026-01-09', { limit: 2 }), ['old', 'mid']);
  assert.deepEqual(pick(items, ids, '2026-01-09', { limit: 9, all: true }), ['old', 'mid', 'new', 'far'], '넓게 복습할 때는 때가 안 된 것도 뒤에 붙음');
  Object.assign(items.far, { seen: '2026-01-02' });
  assert.equal(pick(items, ids, '2026-01-09', { limit: 9, all: true }).at(-1), 'far', '오래 못 봤어도 때가 안 됐으면 맨 뒤');
});

test("서로 다른 이틀에 뜻만 보고 말하면 '입에 붙음'이고, 배운 날은 치지 않는다", () => {
  const items = {};
  meet(items, 'a', '2026-01-01');
  pass(items, 'a', '2026-01-01', true);
  pass(items, 'a', '2026-01-02', true);
  pass(items, 'a', '2026-01-02', true);
  assert.equal(settled(items.a), false, '배운 날과 같은 날은 세지 않음');
  pass(items, 'a', '2026-01-03', false);
  assert.equal(settled(items.a), false, '힌트를 보고 말한 날은 세지 않음');
  pass(items, 'a', '2026-01-05', true);
  assert.equal(settled(items.a), true);
  miss(items, 'a', '2026-01-08');
  assert.equal(settled(items.a), true, '한 번 막혀도 표시를 빼앗지 않음');
});
