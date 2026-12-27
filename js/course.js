// 수업 내용에서 날, 문장, 단어를 찾아 주는 곳
import { UNIT } from './data/unit1.js';
import { slug, soundsOf } from './clip.js';

export const DAYS = UNIT.days;
export const TOTAL = 30; // 1단계 전체 수업 수

const WORDS = DAYS.flatMap((d) => d.words ?? []);
const SENTENCES = DAYS.flatMap((d) => [d.warmup, ...(d.sentences ?? []), ...(d.swaps ?? [])].filter(Boolean));

export const dayOf = (n) => DAYS.find((d) => d.day === n);
export const wordOf = (id) => WORDS.find((w) => w.id === id);
export const sentenceOf = (id) => SENTENCES.find((s) => s.id === id);

const SOUNDS = new Set(soundsOf(UNIT).map(slug));
export const hasSound = (text) => SOUNDS.has(slug(text)); // 만들어 둔 소리가 있는지

const plain = (text) => text.toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z']/g, ''));

// 문장 안에 든 단어들. at 은 띄어 쓴 자리의 번호
export function wordsIn(en) {
  const text = plain(en);
  return WORDS.flatMap(({ id, en: word }) => {
    const parts = plain(word);
    const from = text.findIndex((_, i) => parts.every((p, j) => text[i + j] === p));
    return from < 0 ? [] : [{ id, at: parts.map((_, j) => from + j) }];
  });
}
