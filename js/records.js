// 단어와 문장의 복습 기록
// 하나는 { first 처음 배운 날, seen 마지막으로 본 날, due 다시 나올 날, box 몇 번째 간격, said 말한 횟수, days 뜻만 보고 말한 날, skip 건너뜀 }
export const GAPS = [1, 3, 7, 14, 30]; // 다시 나오는 간격(일)

const two = (n) => String(n).padStart(2, '0');
const DAY = 864e5;

// 하루는 새벽 4시에 바뀜. 밤늦게 이어서 해도 같은 날로 침
export function dayKey(now = new Date()) {
  const d = new Date(now.getTime() - DAY / 6);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
export const addDays = (key, n) => new Date(Date.parse(`${key}T00:00Z`) + n * DAY).toISOString().slice(0, 10);

export function meet(items, id, date) {
  items[id] ??= { first: date, seen: date, due: addDays(date, GAPS[0]), box: 0, said: 0, days: [], skip: false };
}

// recalled: 힌트 없이 한국어 뜻만 보고 말했음
export function pass(items, id, date, recalled = false) {
  const it = items[id];
  const later = date > it.first;
  if (later && it.due <= date) it.box = Math.min(it.box + 1, GAPS.length - 1);
  if (later && recalled && !it.days.includes(date) && !settled(it)) it.days.push(date);
  Object.assign(it, { seen: date, due: addDays(date, GAPS[it.box]), said: it.said + 1, skip: false });
}

// 막힘: 다음 날 다시
export function miss(items, id, date) {
  Object.assign(items[id], { seen: date, due: addDays(date, GAPS[0]), box: 0, skip: false });
}

// 지금은 말 못 해요: 다음 복습에 가장 먼저
export function skip(items, id, date) {
  Object.assign(items[id], { due: date, skip: true });
}

// 입에 붙음: 서로 다른 이틀에 뜻만 보고 말함
export function settled(it) { return it.days.length > 1; }

// 복습할 것 고르기. 건너뛴 것, 오래 못 본 것 순서. all 이면 때가 안 된 것도 뒤에 붙임
export function pick(items, ids, date, { limit, all = false }) {
  const early = (id) => items[id].due > date;
  return ids.filter((id) => items[id] && (all || !early(id)))
    .sort((a, b) => items[b].skip - items[a].skip || early(a) - early(b) || (items[a].seen < items[b].seen ? -1 : items[a].seen > items[b].seen ? 1 : 0))
    .slice(0, limit);
}
