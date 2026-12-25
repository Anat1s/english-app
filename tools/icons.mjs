// tools/icon.svg 로 앱 아이콘 PNG를 만듦 (Playwright 필요)
//   node tools/icons.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const svg = readFileSync(`${root}tools/icon.svg`, 'utf8');
// 폰이 아이콘 가장자리를 둥글게 자르므로 maskable 은 그림을 가운데로 줄임
const masked = svg.replace('<g id="mark">', '<g id="mark" transform="translate(256 256) scale(.78) translate(-256 -256)">');

const browser = await chromium.launch();
for (const [name, size, art] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['icon-maskable-512', 512, masked]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art}`);
  await page.screenshot({ path: `${root}icons/${name}.png` });
  await page.close();
}
await browser.close();
