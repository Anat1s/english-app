// 1분 실력 확인의 규칙: 언제 멈추고, 어느 단원에서 시작하고, 한글 발음을 켤지
import { SENTENCES } from './data/check.js';

// answers: 물은 차례대로 { id, read, known }. id 는 SENTENCES 에서의 자리, read 는 읽을 수 있는지, known 은 뜻을 골랐는지
export function judge(answers) {
  const stop = answers.findIndex((a, i) => !a.known && answers[i + 1]?.known === false); // 두 번 연달아 모른 곳
  const hard = answers.filter((a) => !a.read).length;
  return {
    over: stop >= 0 || answers.length === SENTENCES.length,
    unit: SENTENCES.at(stop < 0 ? -1 : answers[stop].id).unit,
    hangul: hard > 0 && hard * 2 >= answers.length,
  };
}

const SPOT = '102021012102'; // 문장마다 바른 뜻을 놓는 자리

// 고를 뜻 셋
export function choices(id) {
  const { ko, wrong } = SENTENCES[id];
  return wrong.toSpliced(SPOT[id], 0, ko);
}
