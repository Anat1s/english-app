// 한 줄 쓰기: 문장 틀의 빈칸에 쓴 말을 한 문장으로 다듬음
// 틀을 썼는지와 배운 말의 철자만 봄. 철자는 이렇게 쓰려고 했는지 물어보기만 하고, 저절로 고치지 않음
import { DAYS } from './course.js';
import { NEAR } from './data/near.js';
import { filled } from './clip.js';
import { tokens } from './match.js';

// 배운 말의 바른 철자. 작은 글자로 쓴 것 -> 문장 가운데에 쓸 때의 모양. 사람 이름은 넣지 않음
const RIGHT = new Map(DAYS.flatMap((d) => [
  ...(d.words ?? []).flatMap((w) => [w.en, w.pair.en]),
  ...Object.keys(d.known ?? {}).map((w) => (/^I\b/.test(w) ? w : w.toLowerCase())),
  ...d.write.frames.flatMap((f) => f.ideas),
]).flatMap((text) => text.split(' ')).map((w) => [w.toLowerCase(), w]));
export const LEARNED = [...RIGHT.keys()].filter((w) => /^[a-z]{4,}$/.test(w));

// 한 글자를 넣거나, 빼거나, 바꾸거나, 이웃한 두 글자를 맞바꾸면 같아지는지
function near(a, b) {
  const short = Math.min(a.length, b.length);
  let i = 0;
  while (i < short && a[i] === b[i]) i++;
  let j = 0;
  while (j < short - i && a.at(-1 - j) === b.at(-1 - j)) j++;
  const [x, y] = [a.slice(i, a.length - j), b.slice(i, b.length - j)];
  return Math.max(x.length, y.length) === 1 || (x.length === 2 && x === y[1] + y[0]);
}

// 우리말로는 소리가 비슷해서 헷갈리는 글자를 하나로 봄. pood 는 good 보다 food 에 가까움
const SOFT = { f: 'p', v: 'b', r: 'l', z: 'j', k: 'c' };
const soft = (w) => w.replace(/[fvrzk]/g, (c) => SOFT[c]);

// 배운 말을 한 글자 잘못 쓴 것 같으면 바른 말. 진짜 있는 다른 말이거나 이름 같으면 null
function guess(word, before, frame) {
  const w = word.toLowerCase();
  if (w.length < 3 || NEAR.has(w)) return null;
  const name = word !== w; // 큰 글자로 시작함. 나라 이름만 알려 줌
  const many = /(like|love) ___/.test(frame) && !/\b(my|your|an?|the|this|that)\s+$/i.test(before); // I like dogs 처럼 여럿을 말하는 자리
  const found = LEARNED.filter((t) => near(w, t) && (!name || RIGHT.get(t) !== t) && (t !== `${w}s` || many));
  const alike = (t) => (soft(t) === soft(w)) + (t[0] === w[0]) + (t.at(-1) === w.at(-1));
  return RIGHT.get(found.sort((a, b) => alike(b) - alike(a))[0]) ?? null;
}

// why: 아직 문장이 안 되는 까닭. empty 비었음, korean 한글이 있음, sentence 다른 문장을 통째로 씀
// text: 쓴 대로 만든 문장, better: 철자까지 고친 문장, fixes: 고친 말 { from, to }
export function readLine(frame, typed) {
  const not = (why) => ({ why, text: '', better: '', fixes: [] });
  if (/[ㄱ-ㆎ가-힣]/.test(typed)) return not('korean');
  const words = typed.replace(/[’‘`´]/g, "'").replace(/[^\p{Script=Latin}\d',&-]+/gu, ' ').split(' ').filter(Boolean);

  // 틀까지 썼으면 빈칸에 들어갈 말만 남김
  const own = tokens(frame.split('___')[0]);
  for (let from = 0; from < own.length; from++) {
    const end = words.findIndex((_, i) => tokens(words.slice(0, i + 1).join(' ')).join(' ') === own.slice(from).join(' '));
    if (end >= 0) { words.splice(0, end + 1); break; }
  }
  const rest = words.join(' ').replace(/^[ ,&-]+|[ ,&-]+$/g, '');
  if (!/\p{Script=Latin}/u.test(rest)) return not('empty');
  if (/^i(m?\s|')/i.test(rest)) return not('sentence');

  const fixes = [];
  const parts = rest.split(/([^\p{Script=Latin}']+)/u); // 말, 사이, 말, 사이 ...
  const both = parts.map((w, i) => {
    const small = w.toLowerCase();
    const right = RIGHT.get(small);
    if (i % 2 || !w) return [w, w];
    if (right === small) return [right, right]; // 키보드가 첫 글자를 크게 바꾼 것은 말없이 되돌림
    const to = right ?? guess(w, parts.slice(0, i).join(''), frame) ?? w;
    if (to !== w) fixes.push({ from: w, to });
    return [w, to];
  });
  const [text, better] = [0, 1].map((k) => filled(frame, both.map((b) => b[k]).join('')));
  return { why: null, text, better, fixes };
}
