// 인터넷이 없어도 열리게 파일을 폰에 저장해 둠
// GAIN LAB과 같은 주소를 나눠 쓰므로 english-app- 으로 시작하는 저장소만 만들고 지움
// stamp:start 아래 두 값은 node tools/stamp.mjs 가 씀
const VERSION = 'english-app-845ea41626';
const ASSETS = [
  './css/app.css',
  './fonts/atkinson-next.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './',
  './js/app.js',
  './js/match.js',
  './js/offline.js',
  './js/store.js',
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
    const res = await fetch(new Request(url, { cache: 'no-cache' }));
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
  e.respondWith(caches.open(VERSION).then((c) => c.match(key)).then((hit) => hit || fetch(request)));
});
