// 어떤 말이 잘 들렸고 어디서 막혔는지 짧게 남기고, 복사해서 붙여 넣을 글로 만듦
// 내가 쓴 문장과 이름처럼 내 말로 바꿔 말한 것은 넣지 않음
import { DAYS, sentenceOf, wordOf } from './course.js';
import { current } from './lesson.js';
import { settled } from './records.js';

export const LOG_MAX = 90;
export const FEEL = { easy: '쉬웠어요', fit: '알맞았어요', hard: '어려웠어요' }; // 수업이 어땠는지

// tried: 말해 본 것 하나 { date, kind, id, way, ok, heard, why, code, ms, conf }
export function note(state, tried, { open }) {
  state.log.push(open ? { ...tried, heard: '' } : tried);
  state.log.splice(0, state.log.length - LOG_MAX);
}

function line({ date, kind, id, way, ok, heard, why, code, ms, conf }) {
  const what = `${date.slice(5)} ${kind} ${id}`;
  if (why) return `${what} - ${why}${code && code !== why ? ` (${code})` : ''}, ${(ms / 1000).toFixed(1)}초`;
  if (way === 'record') return `${what} 녹음 ${ok ? '됐어요' : '다시'}`;
  return `${what} ${ok ? 'O' : 'X'}${!ok && heard ? ` "${heard}"` : ''} (${conf ? `${conf.toFixed(2)}, ` : ''}${(ms / 1000).toFixed(1)}초)`;
}

const marks = (answers, what) => answers.map((a) => (a[what] ? 'O' : 'X')).join('');

export function usageText(state, env) {
  const { prefs, items, days, log, level } = state;
  const done = DAYS.filter((d) => days[d.day]);
  const now = current(state);
  const group = (find) => {
    const mine = Object.entries(items).filter(([id]) => find(id));
    return `${mine.length}개 (입에 붙음 ${mine.filter(([, it]) => settled(it)).length})`;
  };
  return [
    '말문 사용 기록',
    `말하기 방식: ${{ listen: '들린 말 표시', record: '녹음해서 비교' }[prefs.mode] ?? '폰에 맞춤'}, 한글 발음: ${prefs.hangul ? '처음부터' : '눌렀을 때만'}`,
    `실력 확인: ${level?.answers ? `${level.unit}단원부터 (뜻 ${marks(level.answers, 'known')}, 읽기 ${marks(level.answers, 'read')})` : '건너뜀'}`,
    `마친 수업: ${done.length ? `${done.map((d) => d.day).join(', ')}일차` : '아직 없음'}`,
    ...done.map(({ day }) => {
      const d = days[day];
      return `  ${day}일차 ${d.first.slice(5)}, ${Math.round(d.ms / 60000)}분, 말함 ${d.said}, 막힘 ${d.miss}, 건너뜀 ${d.skip}, 힌트 ${d.hint}${d.times > 1 ? `, ${d.times}번` : ''}${d.feel ? `, ${FEEL[d.feel]}` : ''}`;
    }),
    ...(now ? [`하던 수업: ${now.day ? `${now.day.day}일차` : '복습'} ${now.index + 1} / ${now.of} ${now.title}`] : []),
    `배운 단어 ${group(wordOf)}, 문장 ${group(sentenceOf)}`,
    `최근에 말한 것 ${log.length}번 (새것부터)`,
    ...log.map(line).reverse().map((l) => `  ${l}`),
    `폰: ${env.app ? '앱' : '브라우저'}, ${env.size}, ${env.browser}`,
    `버전: ${env.version}`,
  ].join('\n');
}
