// sw.js 의 저장 목록(ASSETS)과 버전(VERSION)을 지금 파일에 맞춰 씀
//   node tools/stamp.mjs          다시 쓰기
//   node tools/stamp.mjs --check  맞는지만 확인 (다르면 1로 끝남)
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const FOLDERS = ['css', 'js', 'fonts', 'icons', 'audio'];
const files = [
  'index.html', 'manifest.webmanifest',
  ...FOLDERS.flatMap((dir) => readdirSync(root + dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.endsWith('.txt'))
    .map((f) => `${f.parentPath.slice(root.length)}/${f.name}`)),
].sort();

const sw = readFileSync(`${root}sw.js`, 'utf8');
const BLOCK = /(\/\/ stamp:start[^\n]*\n)[\s\S]*?(\/\/ stamp:end)/;
const code = sw.replace(BLOCK, '$1$2'); // 버전 계산에 버전 자신은 넣지 않음

const digest = (...parts) => parts.reduce((h, part) => h.update(part), createHash('sha256')).digest('hex').slice(0, 10);
const list = files.map((f) => `  './${f === 'index.html' ? '' : f}': '${digest(readFileSync(root + f))}',`).join('\n');
const version = `english-app-${digest(code, list)}`;
const next = sw.replace(BLOCK, `$1const VERSION = '${version}';\nconst ASSETS = {\n${list}\n};\n$2`);

if (process.argv.includes('--check')) {
  if (next !== sw) { console.error('sw.js 가 지금 파일과 달라요. node tools/stamp.mjs 를 실행해 주세요.'); process.exit(1); }
} else {
  writeFileSync(`${root}sw.js`, next);
  console.log(`${version}, 파일 ${files.length}개`);
}
