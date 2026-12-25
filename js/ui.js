// 화면 조각들
const SAFE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => SAFE[c]);

const PATHS = {
  speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  slow: '<path d="M6 9.5v5h3.5L14 18.5v-13L9.5 9.5z"/><path d="M17.5 9a4.2 4.2 0 0 1 0 6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;
const WAVE = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

// act: 눌렀을 때 할 일 이름. 화면(screens/*.js)의 act 에 같은 이름이 있어야 함
export function button(act, label, { kind = 'plain', pic, wave = false, off = false, attrs = '' } = {}) {
  return `<button type="button" class="btn ${kind}" data-act="${act}" ${off ? 'disabled' : ''} ${attrs}>${wave ? WAVE : pic ? icon(pic) : ''}<span>${esc(label)}</span></button>`;
}

// 좁은 화면에서는 위아래, 펼친 화면에서는 왼쪽(main)과 오른쪽(side)
export const page = ({ name, head = '', main, side }) => `
  <div class="page ${name}">
    ${head ? `<header class="head">${head}</header>` : ''}
    <main class="main">${main}</main>
    <section class="side">${side}</section>
  </div>`;

export const progress = (at, all, text) => `
  <p class="count">${esc(text)}</p>
  <div class="steps" aria-hidden="true">${Array.from({ length: all }, (_, i) => `<i class="${i < at ? 'done' : i === at ? 'now' : ''}"></i>`).join('')}</div>`;

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
