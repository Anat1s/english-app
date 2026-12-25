// GitHub Pages처럼 /english-app/ 아래에서 파일을 내주는 작은 서버 (시험용)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const TYPE = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};
const BASE = '/english-app/';

// change: { 'sw.js': (글) => 바꾼 글 } 로 새 버전이 올라온 상황을 만듦
export async function serve(port = 0) {
  const change = {};
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (!pathname.startsWith(BASE) || pathname.includes('..')) { res.writeHead(404).end(); return; }
    const name = pathname.slice(BASE.length) || 'index.html';
    try {
      let body = await readFile(root + name);
      if (change[name]) body = Buffer.from(change[name](body.toString()));
      const head = { 'content-type': TYPE[extname(name)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'max-age=0' };
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
      if (range) {
        const from = Number(range[1]);
        const to = range[2] ? Number(range[2]) : body.length - 1;
        res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1));
      } else {
        res.writeHead(200, head).end(body);
      }
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}${BASE}`, change, close: () => { server.close(); server.closeAllConnections(); } };
}
