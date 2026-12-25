// 시험 결과 정리와, 복사해서 붙여 넣을 글
import { SENTENCES, VOICES } from './data/mic-test.js';

const NEED = 7; // 이만큼 들리면 받아쓰기를 기본으로

export const heardTries = (state, id) => (state.test.tries[id] ?? []).filter((t) => !t.why);

// passed: 들린 문장 수, first: 한 번에 들린 문장 수, left: 아직 말해 보지 않은 문장
// mode: 권하는 방식. 남은 문장에 따라 달라질 수 있으면 null
export function result(state) {
  const all = SENTENCES.map((s) => ({ id: s.id, tries: heardTries(state, s.id) }));
  const passed = all.filter((s) => s.tries.some((t) => t.ok)).length;
  const first = all.filter((s) => s.tries[0]?.ok).length;
  const left = all.filter((s) => !s.tries.length).map((s) => s.id);
  const mode = passed >= NEED ? 'listen' : passed + left.length < NEED ? 'record' : null;
  return { passed, first, left, mode };
}

export const RECORD = { heard: '잘 들림', quiet: '작거나 안 들림', failed: '녹음 안 됨', skipped: '건너뜀' };
export const voiceLabel = (id) => VOICES.find((v) => v.id === id)?.label;

function tryLine(t) {
  if (t.why) return `- ${t.why}${t.code && t.code !== t.why ? ` (${t.code})` : ''}`;
  const sure = t.conf ? `${t.conf.toFixed(2)}, ` : '';
  return `${t.ok ? 'O' : 'X'} ${(t.ok ? [t.heard] : t.alts).join(' | ')} (${sure}${(t.ms / 1000).toFixed(1)}초)`;
}

export function reportText(state, env) {
  const { passed, first, left, mode } = result(state);
  const { record, voice } = state.test;
  const way = { listen: '받아쓰기', record: '녹음' }[mode] ?? '아직 모름';
  const picked = [voice.f, voice.m].map(voiceLabel).filter(Boolean).join(', ') || '안 고름';
  return [
    '말문 마이크 시험 결과',
    `들린 문장 ${passed}/${SENTENCES.length}, 한 번에 ${first}, 안 해 본 문장 ${left.length}, 권하는 방식: ${way}`,
    `목소리: ${picked}`,
    `녹음: ${RECORD[record] ?? '안 해 봄'}`,
    ...SENTENCES.flatMap((s, i) => {
      const tries = state.test.tries[s.id] ?? [];
      return [`${i + 1}. ${s.en}`, ...(tries.length ? tries.map(tryLine) : ['건너뜀']).map((l) => `   ${l}`)];
    }),
    `폰: ${env.app ? '앱' : '브라우저'}, ${env.size}, ${env.browser}`,
    `버전: ${env.version}`,
  ].join('\n');
}
