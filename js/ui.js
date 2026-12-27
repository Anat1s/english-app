// 화면 조각들
const SAFE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => SAFE[c]);

const PATHS = {
  speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  slow: '<path d="M6 9.5v5h3.5L14 18.5v-13L9.5 9.5z"/><path d="M17.5 9a4.2 4.2 0 0 1 0 6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M4 11.5L12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  settings: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;
const WAVE = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

// act: 눌렀을 때 할 일 이름. 화면(screens/*.js)의 act 에 같은 이름이 있어야 함
export function button(act, label, { kind = 'plain', pic, wave = false, off = false, attrs = '' } = {}) {
  return `<button type="button" class="btn ${kind}" data-act="${act}" ${off ? 'disabled' : ''} ${attrs}>${wave ? WAVE : pic ? icon(pic) : ''}<span>${esc(label)}</span></button>`;
}
// 그림만 있는 버튼
export const iconButton = (act, label, pic) => `<button type="button" class="btn only" data-act="${act}" aria-label="${esc(label)}">${icon(pic)}</button>`;

// 여럿 가운데 하나를 고르는 버튼. choices 는 [값, 이름]
export const choose = (act, value, choices) => `
  <div class="seg">${choices.map(([id, label]) => button(act, label, { kind: 'part', attrs: `data-id="${id}" aria-pressed="${id === value}"` })).join('')}</div>`;

// 좁은 화면에서는 위아래, 펼친 화면에서는 왼쪽(main)과 오른쪽(side)
export const page = ({ name, head = '', main, side, foot = '' }) => `
  <div class="page ${name}">
    ${head ? `<header class="head">${head}</header>` : ''}
    <main class="main">${main}</main>
    <section class="side">${side}</section>
    ${foot}
  </div>`;

// 아래쪽 메뉴
export const nav = (here) => `<nav class="nav">${[['home', '홈'], ['settings', '설정']].map(([to, label]) => button(to, label, { kind: 'tab', pic: to, attrs: to === here ? 'aria-current="page"' : '' })).join('')}</nav>`;

// 수업 위쪽: 닫기, 순서 이름, 몇 번째 순서인지. 지금 순서의 줄은 한 만큼(fill) 참
export const progress = ({ title, index, of, fill }) => `
  <div class="top">${iconButton('close', '수업 닫기', 'close')}<p class="step">${esc(title)}</p><p class="count">${index + 1} / ${of}</p></div>
  <div class="steps" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<svg viewBox="0 0 100 1" preserveAspectRatio="none"><rect width="${i < index ? 100 : i === index ? Math.round(fill * 100) : 0}" height="1"/></svg>`).join('')}</div>`;

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
