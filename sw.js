// 인터넷이 없어도 열리게 파일을 폰에 저장해 둠
// GAIN LAB과 같은 주소를 나눠 쓰므로 english-app- 으로 시작하는 저장소만 만들고 지움
// stamp:start 아래 두 값은 node tools/stamp.mjs 가 씀
const VERSION = 'english-app-1b182d244a';
const ASSETS = [
  './audio/test/again-slow.mp3',
  './audio/test/again.mp3',
  './audio/test/bathroom-slow.mp3',
  './audio/test/bathroom.mp3',
  './audio/test/coffee-slow.mp3',
  './audio/test/coffee.mp3',
  './audio/test/f1-slow.mp3',
  './audio/test/f1.mp3',
  './audio/test/f2-slow.mp3',
  './audio/test/f2.mp3',
  './audio/test/f3-slow.mp3',
  './audio/test/f3.mp3',
  './audio/test/help-slow.mp3',
  './audio/test/help.mp3',
  './audio/test/korea-slow.mp3',
  './audio/test/korea.mp3',
  './audio/test/m1-slow.mp3',
  './audio/test/m1.mp3',
  './audio/test/m2-slow.mp3',
  './audio/test/m2.mp3',
  './audio/test/m3-slow.mp3',
  './audio/test/m3.mp3',
  './audio/test/much-slow.mp3',
  './audio/test/much.mp3',
  './audio/test/music-slow.mp3',
  './audio/test/music.mp3',
  './audio/test/name-slow.mp3',
  './audio/test/name.mp3',
  './audio/test/understand-slow.mp3',
  './audio/test/understand.mp3',
  './audio/test/water-slow.mp3',
  './audio/test/water.mp3',
  './css/app.css',
  './fonts/atkinson-next.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './',
  './js/app.js',
  './js/audio.js',
  './js/data/mic-test.js',
  './js/data/unit1.js',
  './js/install.js',
  './js/listen.js',
  './js/match.js',
  './js/offline.js',
  './js/record.js',
  './js/report.js',
  './js/rescue.js',
  './js/screens/blocked.js',
  './js/screens/done.js',
  './js/screens/record.js',
  './js/screens/say.js',
  './js/screens/start.js',
  './js/screens/voice.js',
  './js/sentence.js',
  './js/shell.js',
  './js/store.js',
  './js/ui.js',
  './manifest.webmanifest',
];
// stamp:end
const PREFIX = 'english-app-';
const at = (path) => new URL(path, self.registration.scope).href;
const START = at('./');

// 빠진 파일만 받음. 다른 앱이 캐시를 통째로 지운 뒤에도 이걸로 되살아남
async function fill() {
  const cache = await caches.open(VERSION);
  const have = new Set((await cache.keys()).map((r) => r.url));
  await Promise.all(ASSETS.map(at).filter((url) => !have.has(url)).map(async (url) => {
    // 버전을 붙여 받아서, 중간 서버에 남은 옛 파일과 새 파일이 섞이지 않게 함
    const res = await fetch(new Request(`${url}?v=${VERSION}`, { cache: 'no-store' }));
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    await cache.put(url, res);
  }));
}

self.addEventListener('install', (e) => {
  e.waitUntil(fill().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== VERSION).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => {
  if (e.data === 'fill') e.waitUntil(fill().catch(() => {})); // 인터넷이 없으면 다음에 열 때 다시
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(START)) return;
  const key = request.mode === 'navigate' ? START : request.url.split(/[?#]/)[0];
  e.respondWith(caches.match(key, { cacheName: VERSION }).then((hit) => hit || fetch(request)));
});
