import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');

test('오프라인 목록과 버전이 지금 파일과 같다 (다르면 node tools/stamp.mjs)', () => {
  assert.doesNotThrow(() => execFileSync('node', ['tools/stamp.mjs', '--check'], { cwd: root, stdio: 'pipe' }));
});

test('첫 화면과 설치 정보가 부르는 파일이 모두 있다', () => {
  const html = read('index.html');
  const used = [...html.matchAll(/(?:href|src)="([^":#]+)"/g)].map((m) => m[1]);
  const icons = JSON.parse(read('manifest.webmanifest')).icons.map((i) => i.src);
  const fonts = [...read('css/app.css').matchAll(/url\(["']?\.\.\/([^"')]+)/g)].map((m) => m[1]);
  assert.ok(used.length >= 4 && icons.length >= 3 && fonts.length >= 1);
  for (const p of [...used, ...icons, ...fonts]) assert.ok(existsSync(root + p), p);
});

test('바깥 주소에서 글꼴이나 코드를 불러오지 않는다', () => {
  assert.doesNotMatch(read('index.html') + read('css/app.css'), /https?:\/\//);
});
