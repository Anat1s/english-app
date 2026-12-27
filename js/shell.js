// 화면 바꾸기와 누르기 처리
// 화면 하나는 { view(), say(), act: { 이름: 할 일 }, shown(), pause(), leave() }
// view 는 HTML, say 는 읽어 줄 안내 글, shown 은 화면이 나타난 뒤 한 번 할 일,
// pause 는 마이크 끄기(앱을 벗어날 때도), leave 는 다른 화면으로 갈 때만 할 일
//
// 홈(처음에는 시작 화면) 위에는 한 번에 화면 하나만 열림. 그 이름을 방문 기록에 적어 두어서
// 뒤로 가기는 늘 홈이고, 폰이 앱을 새로 고쳐도 열려 있던 화면이 다시 열림
import { stopAudio } from './audio.js';
import { button } from './ui.js';

const root = document.getElementById('app');
const live = document.getElementById('live');
const CALM = ['home', 'settings']; // 새 버전 알림을 띄워도 되는 화면
let screens = {};
let first = () => 'home';
let now = null;
let updated = false;

const opened = () => history.state?.screen;

export function render() {
  const held = document.activeElement;
  const from = root.querySelector('.scroll')?.scrollTop ?? 0; // 대화 칸에서 맨 아래부터 얼마나 올려 보고 있었는지
  const bar = updated && CALM.includes(now.name);
  root.innerHTML = (bar ? `<div class="bar"><span>새 버전이 있어요.</span>${button('reload', '새로 열기', { kind: 'text' })}</div>` : '') + now.view();
  const text = now.say?.() ?? '';
  if (live.textContent !== text) live.textContent = text;
  const box = root.querySelector('.scroll');
  if (box && from) box.scrollTop = from;
  hold(held);
}

// 다시 그려도 누르고 있던 버튼을 계속 가리킴. 하는 일이 같은 버튼이 여럿이면 data-id 로 구분하고,
// 그 버튼이 없어졌으면 data-id 가 같은 다른 버튼으로 감. 큰 버튼은 이름이 바뀌어도 그 자리
function hold(held) {
  if (held?.id && root.querySelector(`#${held.id}`)) { // 글을 쓰던 칸
    const field = root.querySelector(`#${held.id}`);
    field.focus({ preventScroll: true });
    field.setSelectionRange?.(held.selectionStart, held.selectionEnd);
    return;
  }
  const { act, id } = held?.dataset ?? {};
  if (!act) return;
  const own = id ? `[data-id="${id}"]` : '';
  const near = own || (held.classList.contains('big') ? '.big' : '');
  const same = root.querySelector(`[data-act="${act}"]${own}`) ?? (near && root.querySelector(near));
  if (same) same.focus({ preventScroll: true });
}

function enter() {
  stopAudio();
  now?.pause?.();
  now?.leave?.();
  const name = screens[opened()] ? opened() : first();
  const mine = { name }; // 떠난 화면이 늦게 다시 그리려 하면 무시함
  now = mine;
  const redraw = () => { if (now === mine) render(); };
  const made = screens[name]({ render: redraw, go, here: () => now === mine });
  if (!made) { // 이미 끝난 수업처럼 열 것이 없으면 홈으로
    now = null;
    history.replaceState(null, '');
    enter();
    return;
  }
  Object.assign(mine, made);
  root.replaceChildren(); // 앞 화면에서 스크롤한 자리를 이어받지 않게
  render();
  scrollTo(0, 0);
  root.querySelector('h1')?.focus({ preventScroll: true });
  mine.shown?.();
}

export function go(name) {
  if (name !== 'home') history[opened() ? 'replaceState' : 'pushState']({ screen: name }, '');
  else if (opened()) { history.back(); return; } // popstate 에서 이어짐
  enter();
}

export function showUpdate() { updated = true; if (CALM.includes(now.name)) render(); }

// 같은 자리를 금방 또 누른 것은 실수로 봄. 버튼이 바뀐 자리를 눌러 버리는 일을 막음
let tap = { at: -Infinity, x: 0, y: 0 };
function slipped({ timeStamp: at, clientX: x, clientY: y }) {
  if (at - tap.at < 350 && Math.hypot(x - tap.x, y - tap.y) < 30) return true;
  tap = { at, x, y };
  return false;
}

// map: 화면 이름 -> 만드는 함수, pick: 방문 기록에 적힌 화면이 없을 때 열 화면
export function start(map, pick) {
  screens = map;
  first = pick;
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled || slipped(e)) return;
    if (el.dataset.act === 'reload') location.reload();
    else now.act[el.dataset.act]?.(el);
  });
  root.addEventListener('input', (e) => now.input?.(e.target));
  root.addEventListener('submit', (e) => { e.preventDefault(); now.act[e.target.dataset.submit]?.(); });
  addEventListener('popstate', enter);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopAudio(); now.pause?.(); } // 앱을 벗어나면 소리와 마이크를 끔
    else if (now.name === 'home') render(); // 날짜가 바뀌었을 수 있음
  });
  enter();
}
