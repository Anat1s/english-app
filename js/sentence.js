// 영어 문장 하나를 보여 주는 조각. 들은 말은 형광펜, 못 들은 말은 점선
import { esc, button } from './ui.js';

// 이어서 들린 단어는 형광펜 한 줄로 이어 칠함
function paint(words) {
  const runs = [];
  for (const { text, heard } of words) {
    const last = runs.at(-1);
    if (last?.heard && heard) last.text += ` ${text}`;
    else runs.push({ text, heard });
  }
  return runs.map(({ text, heard }) => (heard ? `<mark>${esc(text)}</mark>` : `<span class="miss">${esc(text)}</span>`)).join(' ');
}

// words: match.js 의 compare() 가 준 결과. 없으면 칠하지 않음
export const sentence = (s, { words, fresh = false, hangul = false }) => `
  <p class="ko">${esc(s.ko)}</p>
  <h1 class="en ${fresh ? 'fresh' : ''}" lang="en" tabindex="-1">${words ? paint(words) : esc(s.en)}</h1>
  ${hangul ? `<p class="hangul">${esc(s.hangul)}</p>` : ''}
  ${button('hangul', hangul ? '한글 발음 숨기기' : '한글 발음 보기', { kind: 'text' })}`;

// 말하는 중에는 누르지 못하게만 하고 자리는 그대로 둠 (버튼이 움직이지 않게)
// playing: 지금 나오는 소리의 버튼 이름 (hear, slow)
export const listenButtons = ({ off = false, playing = null } = {}) => {
  const one = (act, label, pic) => button(act, label, { pic, off, kind: playing === act ? 'plain playing' : 'plain' });
  return `<div class="pair">${one('hear', '듣기', 'speaker')}${one('slow', '천천히', 'slow')}</div>`;
};
export const NO_SOUND = '소리를 틀지 못했어요. 인터넷이 켜져 있는지 보고 다시 눌러 주세요.';
