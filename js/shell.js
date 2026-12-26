// 화면 바꾸기와 누르기 처리
// 화면 하나는 { view(), say(), act: { 이름: 할 일 }, pause(), leave() }
// view 는 HTML, say 는 읽어 줄 안내 글, pause 는 마이크 끄기(앱을 벗어날 때도), leave 는 다른 화면으로 갈 때만 할 일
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
  // 다시 그려도 누르고 있던 버튼을 계속 가리킴. 하는 일이 같은 버튼이 여럿이면 data-id 로 구분하고,
  // 그 버튼이 없어졌으면 data-id 가 같은 다른 버튼으로 감. 큰 버튼은 이름이 바뀌어도 그 자리
  const { act, id } = held?.dataset ?? {};
  if (!act) return;
  const own = id ? `[data-id="${id}"]` : '';
  const near = own || (held.classList.contains('big') ? '.big' : '');
  const same = root.querySelector(`[data-act="${act}"]${own}`) ?? (near && root.querySelector(near));
  if (same) same.focus({ preventScroll: true });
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
  now?.pause?.();
  now?.leave?.();
  update((s) => { s.test.step = step; s.test.at = at; });
  enter();
}

export function showUpdate() { updated = true; render(); }

// 같은 자리를 금방 또 누른 것은 실수로 봄. 버튼이 바뀐 자리를 눌러 버리는 일을 막음
let tap = { at: -Infinity, x: 0, y: 0 };
function slipped({ timeStamp: at, clientX: x, clientY: y }) {
  if (at - tap.at < 350 && Math.hypot(x - tap.x, y - tap.y) < 30) return true;
  tap = { at, x, y };
  return false;
}

export function start(map) {
  screens = map;
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled || slipped(e)) return;
    if (el.dataset.act === 'reload') location.reload();
    else now.act[el.dataset.act]?.(el);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopAudio(); now.pause?.(); } // 앱을 벗어나면 소리와 마이크를 끔
  });
  enter();
}
