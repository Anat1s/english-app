// 홈 화면에 설치하기
let offer = null;
let installed = false;
let changed = () => {};

addEventListener('beforeinstallprompt', (e) => { e.preventDefault?.(); offer = e; changed(); });
addEventListener('appinstalled', () => { installed = true; offer = null; changed(); });

export const isApp = () => matchMedia('(display-mode: standalone)').matches;
export const onInstallChange = (fn) => { changed = fn; };

// app: 이미 앱으로 열림, installed: 방금 설치함, ready: 버튼으로 설치할 수 있음, menu: 브라우저 메뉴로 설치
export const installState = () => (isApp() ? 'app' : installed ? 'installed' : offer ? 'ready' : 'menu');

export async function install() {
  const ask = offer;
  offer = null;
  ask?.prompt();
  await ask?.userChoice;
  changed();
}
