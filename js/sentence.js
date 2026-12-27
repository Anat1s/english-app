// 영어 문장을 보여 주는 조각들
import { esc, button } from './ui.js';

// 문장 틀. 빈칸은 넣을 자리로 보여 줌
export const frame = (en) => en.split('___').map(esc).join('<i class="gap" aria-label="빈칸"></i>');

// 단어마다 들린 말은 형광펜, 못 들은 말은 점선, 숨긴 말은 빈칸
// words: 글자, shown: 보이는지, heard: 들렸는지(말해 보기 전이면 null), free: 안 들려도 점선을 긋지 않을 자리(내 이름처럼 바꿔 말하는 말)
export function line(words, { shown, heard = null, free = [] }) {
  const runs = [];
  words.forEach((text, i) => {
    const look = !shown[i] ? 'blank' : heard?.[i] ? 'heard' : heard && !free[i] ? 'miss' : 'plain';
    const last = runs.at(-1);
    if (look !== 'blank' && last?.look === look) last.text += ` ${text}`; // 이어진 말은 한 줄로 이어 칠함
    else runs.push({ look, text });
  });
  return runs.map(({ look, text }) => ({
    blank: `<i class="blank" aria-label="빈칸">${'&nbsp;'.repeat(text.length * 2 + 2)}</i>`,
    heard: `<mark>${esc(text)}</mark>`,
    miss: `<span class="miss">${esc(text)}</span>`,
    plain: esc(text),
  })[look]).join(' ');
}

export const NO_SOUND = '소리를 틀지 못했어요. 인터넷이 켜져 있는지 보고 다시 눌러 주세요.';

// 소리 버튼 줄. list 는 [이름, 글자, 그림], now 는 지금 나오는 소리의 이름
export const LISTEN = [['hear', '듣기'], ['slow', '천천히', 'slow']];
export const soundButtons = (list, { now = null, off = false } = {}) => `
  <div class="pair">${list.map(([name, label, pic = 'speaker']) => button(name, label, { pic, off, kind: now === name ? 'plain playing' : 'plain' })).join('')}</div>`;

// 문장의 자리마다 색과 이름표를 붙인 조각. chunk 는 [글자, 자리, 이름표]
const NAME = { who: '누가', do: '한다', what: '무엇을' };
export const labelOf = ([, role, label]) => label ?? NAME[role];
export const chunk = (c, lang) => `<span class="chunk ${c[1]}"><small>${esc(labelOf(c))}</small><b ${lang ? `lang="${lang}"` : ''}>${esc(c[0])}</b></span>`;
export const compareRows = ({ ko, en }) => `
  <div class="compare">
    <p class="label">우리말</p><div class="chunks">${ko.map((c) => chunk(c)).join('')}</div>
    <p class="label">영어</p><div class="chunks">${en.map((c) => chunk(c, 'en')).join('')}</div>
  </div>`;
