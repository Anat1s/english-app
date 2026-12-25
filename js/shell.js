// 화면 바꾸기와 누르기 처리
// 화면 하나는 { view(), say(), act: { 이름: 할 일 }, leave() }. view 는 HTML, say 는 읽어 줄 안내 글
import { load, update } from './store.js';
import { stopAudio } from './audio.js';
import { button } from './ui.js';

const root = document.getElementById('app');
const live = document.getElementById('live');
let screens = {};
let now = null;
let updated = false;

export function render() {
  const held = document.activeElement;
  root.innerHTML = (updated ? `<div class="bar"><span>새 버전이 있어요.</span>${button('reload', '새로 열기', { kind: 'text' })}</div>` : '') + now.view();
  const text = now.say?.() ?? '';
  if (live.textContent !== text) live.textContent = text;
  // 다시 그려도 누르고 있던 버튼(큰 버튼은 이름이 바뀌어도 그 자리)을 계속 가리킴
  const same = held?.dataset?.act && (root.querySelector(`[data-act="${held.dataset.act}"]`) ?? (held.classList.contains('big') ? root.querySelector('.big') : null));
  same?.focus({ preventScroll: true });
}

function enter() {
  const mine = {}; // 떠난 화면이 늦게 다시 그리려 하면 무시함
  now = mine;
  const redraw = () => { if (now === mine) render(); };
  const make = screens[load().test.step] ?? screens.start;
  Object.assign(mine, make({ render: redraw, go, here: () => now === mine }));
  render();
  scrollTo(0, 0);
  root.querySelector('h1')?.focus({ preventScroll: true });
}

export function go(step, at = 0) {
  stopAudio();
  now?.leave?.();
  update((s) => { s.test.step = step; s.test.at = at; });
  enter();
}

export function showUpdate() { updated = true; render(); }

export function start(map) {
  screens = map;
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled || e.detail > 1) return; // 실수로 두 번 눌린 것은 한 번으로 봄
    if (el.dataset.act === 'reload') location.reload();
    else now.act[el.dataset.act]?.(el);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopAudio(); now.leave?.(); } // 화면을 벗어나면 소리와 마이크를 끔
  });
  enter();
}
