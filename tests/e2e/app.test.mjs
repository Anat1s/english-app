// 앱의 뼈대: 처음 화면, 홈, 설정, 뒤로 가기, 설치, 오프라인, 새 버전 (Playwright 필요)
//   node --test "tests/e2e/*.test.mjs"
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIRST, SIZES, at, fresh, launch, learned, on, until } from './world.mjs';

const FILES = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8').match(/^ {2}'\.\//gm).length;
let world;
let open;
before(async () => { world = await launch(); open = world.open; });
after(() => world.close());

const step = (name, count = 0) => (now) => now.step === name && now.at === count;
// 마이크 시험만 해 본 폰
const tested = { version: 1, test: { step: 'done', at: 0, record: 'skipped', voice: { f: 'f1', m: null }, startedAt: 1, endedAt: 2, tries: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`s${i}`, [{ ok: true, why: null }]])) }, prefs: { hangul: false } };

describe('앱', { concurrency: 4 }, () => {
test('새 폰에서는 무엇을 하는 앱인지 알려 주고, 마이크를 허용하면 첫 수업까지 간다', async () => {
  const { page, press, sees, errors, saved } = await open();
  await sees('하루 15분');
  await press('시작하기');
  await sees('1분 실력 확인');
  await press('첫 단원부터 할게요');
  await sees('좋아하는 것 말하기');
  await sees('1일차');
  assert.equal((await saved()).ready, true);
  await press('오늘 시작');
  await sees('몸풀기');
  assert.equal(await page.getByText('1 / 7').count(), 1);
  assert.deepEqual(errors, []);
});

test('마이크 시험을 했던 폰은 처음 화면 없이 이어지고, 시험 기록은 그대로 남는다', async () => {
  const { press, sees, saved } = await open({ state: tested });
  await sees('1분 실력 확인');
  await press('첫 단원부터 할게요');
  await sees('오늘의 수업');
  const now = await saved();
  assert.equal(now.prefs.mode, 'listen');
  assert.equal(Object.keys(now.test.tries).length, 9);
});

test('홈에는 오늘 할 수업과 지금까지 마친 날이 보인다', async () => {
  const { page, press, sees } = await open({ state: learned(2), date: on(3) });
  await sees('3일차');
  await sees('궁금한 것 물어보기');
  await sees('30일 중 2일을 마쳤어요');
  assert.equal(await page.locator('.days .done').count(), 2);
  assert.equal(await page.locator('.days i').count(), 30);
  await press('오늘 시작');
  await sees('복습');
});

test('하다 만 수업은 멈춘 곳부터 이어진다', async () => {
  const { page, press, sees } = await open({ state: at(learned(1), 2, step('repeat', 1)), date: on(2) });
  await sees('4 / 7 따라 말하기부터');
  await press('이어서 하기');
  await sees('저는 여기 새로 왔어요.');
  await page.reload();
  await sees('저는 여기 새로 왔어요.');
});

test('오늘 수업을 마쳤으면 다음 수업은 조용한 버튼이고, 다음 날에는 다시 오늘의 수업이 된다', async () => {
  const { page, button, press, sees, setDay } = await open({ state: learned(1), date: on(1, 20) });
  await sees('오늘 수업을 마쳤어요');
  assert.equal(await button('오늘 시작').count(), 0);
  assert.equal(await page.locator('.big').count(), 0);
  await setDay(2);
  await page.reload();
  await sees('처음 인사하기');
  await setDay(1, 22);
  await page.reload();
  await press('다음 수업 하기');
  await sees('오늘의 단어');
});

test('1단원을 다 마치면 복습할 것이 있을 때만 복습을 권한다', async () => {
  const { page, press, sees, setDay } = await open({ state: learned(5), date: on(5, 20) });
  await sees('1단원을 모두 마쳤어요');
  await sees('오늘은 복습할 것이 없어요');
  await setDay(12);
  await page.reload();
  await press('복습하기');
  await sees('복습');
  await sees('1 / 1');
});

test('마친 수업은 언제든 다시 할 수 있다', async () => {
  const { button, press, sees } = await open({ state: learned(2), date: on(3) });
  assert.equal(await button(/처음 인사하기/).count(), 0);
  await press('지난 수업 다시 하기');
  await press(/1일차 좋아하는 것 말하기/);
  await sees('1 / 7');
});

test('뒤로 가기와 닫기 버튼은 홈으로 가고, 홈에서는 앱 밖으로 나간다', async () => {
  const { page, button, press, sees } = await open({ state: learned(1), date: on(2) });
  const before = await page.evaluate(() => history.length);
  await press('오늘 시작');
  await sees('1 / 7');
  await page.goBack();
  await sees('이어서 하기');
  await press('이어서 하기');
  await sees('1 / 7');
  await press('수업 닫기');
  await button('이어서 하기').waitFor();
  await press('설정');
  await sees('말하기 확인');
  await press('홈');
  await button('이어서 하기').waitFor();
  assert.ok(await page.evaluate(() => history.length) <= before + 1, '지나온 화면이 쌓이지 않음');
  assert.equal(await page.evaluate(() => history.state), null);
});

test('수업 화면에서 앞으로 여러 번 가도 뒤로 가기 한 번이면 홈이다', async () => {
  const { page, button, press, sees } = await open({ state: learned(1), date: on(1, 21) });
  await press('다음 수업 하기');
  for (let i = 0; i < 3; i++) { await press('지금은 말 못 해요'); }
  await sees('8개 중 4번째');
  await page.goBack();
  await button('이어서 하기').waitFor();
});

test('크롬 탭과 설치한 앱에 함께 열려 있어도, 한쪽이 다른 쪽에서 한 수업을 옛 기록으로 덮어쓰지 않는다', async () => {
  const { context, page, press, sees, saved, errors } = await world.open({ state: learned(1), date: on(2) });
  const tab = await context.newPage();
  await tab.clock.setFixedTime(on(2));
  await tab.goto(world.site.url);
  await tab.getByRole('button', { name: '오늘 시작' }).waitFor();
  await page.bringToFront();
  await press('오늘 시작');
  await press('누르고 말하기');
  await press('다음');
  await sees('저는 영화를 정말 좋아해요.');

  await tab.bringToFront();
  await tab.getByRole('button', { name: '이어서 하기' }).waitFor(); // 다른 창은 바뀐 기록을 다시 읽음
  await tab.getByRole('button', { name: '설정' }).click();
  await tab.getByRole('button', { name: '처음부터 보기' }).click();
  const { prefs, lessons } = await saved();
  assert.deepEqual([prefs.hangul, lessons[2].asked], [true, 1]);

  await page.bringToFront();
  await sees('저는 영화를 정말 좋아해요.'); // 앱도 하던 자리 그대로
  await press('누르고 말하기');
  await press('다음');
  await sees('저는 커피를 마셔요.');
  assert.equal((await saved()).prefs.hangul, true);
  assert.deepEqual(errors, []);
});

test('설정은 바꾸는 대로 저장되고, 사용 기록을 복사할 수 있다', async () => {
  const { page, button, press, sees, saved } = await open({ state: learned(3), date: on(4) });
  await press('설정');
  assert.equal(await button('들린 말 표시').getAttribute('aria-pressed'), 'true');
  await press('녹음해서 비교');
  await press('처음부터 보기');
  await page.reload();
  await sees('말하기 확인');
  assert.equal(await button('녹음해서 비교').getAttribute('aria-pressed'), 'true');
  assert.deepEqual((await saved()).prefs, { hangul: true, mode: 'record' });
  await press('사용 기록 복사하기');
  await sees('복사했어요');
  const text = await page.evaluate(() => window.copied);
  assert.match(text, /마친 수업: 1, 2, 3일차/);
  assert.match(text, /버전: english-app-[0-9a-f]{10}/);
});

for (const size of SIZES) {
  test(`처음 화면, 홈, 설정이 옆으로 넘치지 않는다 (${size.join('x')})`, async () => {
    const one = await open({ size });
    await one.sees('하루 15분');
    await one.fits('시작');
    await one.inside('시작하기');
    for (const [state, date, big] of [[learned(3), on(4), '오늘 시작'], [at(learned(3), 4, step('talk', 2)), on(4), '이어서 하기'], [learned(5), on(12), '복습하기']]) {
      const { press, sees, fits, inside } = await open({ size, state, date });
      await sees('일을 마쳤어요');
      await fits(big);
      await inside(big);
      await inside('설정');
      await press('지난 수업 다시 하기');
      await fits('지난 수업');
      await press('설정');
      await sees('말하기 확인');
      await fits('설정');
    }
  });
}

test('마이크를 막으면 푸는 방법을 알려 주고, 마이크 없이도 들어갈 수 있다', async () => {
  const { page, button, press, sees } = await open({ mic: false });
  await press('시작하기');
  await sees('사이트 설정');
  for (const li of await page.locator('li').all()) assert.ok((await li.boundingBox()).height < 90, await li.textContent());
  assert.equal(await button('다시 해 보기').count(), 1);
  await press('마이크 없이 들어가기');
  await sees('1분 실력 확인');
});

test('받아쓰기가 없는 브라우저에서는 크롬을 권하고, 그대로 녹음으로 할 수도 있다', async () => {
  const { page, press, sees } = await open({ ear: false });
  await sees('크롬에서 열어 주세요');
  assert.match(await page.getByRole('link', { name: '크롬에서 열기' }).getAttribute('href'), /^intent:\/\/.*\/english-app\/#Intent;scheme=http;package=com\.android\.chrome;end$/);
  await press('여기서 녹음으로 하기');
  await sees('1분 실력 확인');
});

test('설치할 수 있으면 설치 버튼을 보여 주고, 설치가 끝나면 앱을 열라고 알려 준다', async () => {
  const { page, press, sees, inside } = await open({ size: [344, 720] });
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    e.prompt = () => { window.asked = true; };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    dispatchEvent(e);
  });
  await sees('설치 없이 시작하기');
  await inside('설치하기');
  await inside('설치 없이 시작하기');
  await press('설치하기');
  assert.equal(await page.evaluate(() => window.asked), true);
  await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
  await sees('홈 화면에서 말문을 열어');
});

test('저장이 막힌 브라우저에서는 기록이 남지 않는다고 알려 준다', async () => {
  const { page, sees } = await open();
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('막힘'); }; });
  await page.reload();
  await sees('기록이 저장되지 않아요');
});

// 쿠키와 저장을 모두 막아 둔 브라우저
const blockAll = () => {
  const no = () => new DOMException('막힘', 'SecurityError');
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { get() { throw no(); } });
  CacheStorage.prototype.keys = () => Promise.reject(no());
};

test('저장이 모두 막힌 브라우저에서도 설정에서 사용 기록을 복사할 수 있다', async () => {
  const { page, press, sees } = await open();
  await page.addInitScript(blockAll);
  await page.reload();
  await press('시작하기');
  await press('첫 단원부터 할게요');
  await press('설정');
  await sees('버전 저장 안 됨');
  await press('사용 기록 복사하기');
  await sees('복사했어요');
});

test('저장이 모두 막힌 브라우저에서 앱이 못 열려도 빈 화면이 되지 않는다', async () => {
  const own = await world.newSite();
  own.change['js/app.js'] = () => '망가짐(';
  const { page, press, sees } = await open({ site: own });
  await sees('앱을 여는 데 문제가 생겼어요');
  await page.addInitScript(blockAll);
  await page.reload();
  await sees('앱을 여는 데 문제가 생겼어요');
  own.change['js/app.js'] = (code) => code;
  await press('다시 열기');
  await sees('하루 15분');
});

test('저장된 내용이 이상해도 빈 화면이 되지 않는다', async () => {
  for (const [state, text] of [
    [{ version: 1, test: { step: '없는 화면', at: 99 } }, '하루 15분'],
    [{ ...fresh(), lessons: { 1: { date: FIRST, step: '없는 순서', at: 3, queue: ['없는 말'], stuck: [], mine: {}, said: 0, miss: 0, skip: 0, hint: 0, ms: 0 } }, now: 1 }, '이어서 하기'],
    [{ ...fresh(), now: 77 }, '오늘 시작'],
  ]) {
    const { press, sees, errors } = await open({ state });
    await sees(text);
    if (text !== '하루 15분') { await press(text); await sees('/ 7'); }
    assert.deepEqual(errors, []);
  }
});

test('다른 앱이 저장 파일을 모두 지운 뒤에도 한 번 열면 되살아나서, 인터넷 없이 열리고 소리가 난다', async () => {
  const { context, page, press, sees } = await open({ state: learned(1), date: on(1, 21) });
  const ready = () => until(page, async (files) => {
    const names = (await caches.keys()).filter((n) => n.startsWith('english-app-'));
    return names.length === 1 && (await (await caches.open(names[0])).keys()).length === files;
  }, FILES, 30000);
  await ready();
  await page.evaluate(async () => { for (const n of await caches.keys()) await caches.delete(n); });
  await page.reload();
  await ready();
  await context.setOffline(true);
  await page.reload();
  await sees('오늘 수업을 마쳤어요');
  await press('다음 수업 하기');
  await press('듣기');
  await page.waitForFunction(() => window.players.some((p) => p.ended));
});

test('새 버전은 홈에서만 알려 주고, 처음 여는 날에는 알리지 않는다', async () => {
  const own = await world.newSite(); // 다른 시험이 쓰는 서버는 건드리지 않음
  const { page, press, sees, button } = await open({ site: own, state: learned(1), date: on(2) });
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  assert.equal(await button('새로 열기').count(), 0);
  own.change['sw.js'] = (code) => code.replace(/english-app-[0-9a-f]{10}/, 'english-app-ffffffffff');
  await press('오늘 시작');
  await page.reload();
  await until(page, async () => (await caches.keys()).join() === 'english-app-ffffffffff', null, 30000);
  await page.waitForTimeout(100);
  await press('힌트'); // 수업 중에 화면이 다시 그려져도
  assert.equal(await button('새로 열기').count(), 0, '수업 중에는 방해하지 않음');
  await press('수업 닫기');
  await sees('새 버전이 있어요');
  await press('새로 열기');
  await button('이어서 하기').waitFor();
});

test('앱이 빈 화면으로 열리면 파일을 한 번 새로 받아 스스로 고치고, 기록은 그대로 둔다', async () => {
  const own = await world.newSite();
  const { page, sees } = await open({ site: own, state: learned(2), date: on(3) });
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  await page.evaluate(async () => { // 저장된 파일 하나가 망가진 상황
    const cache = await caches.open((await caches.keys()).find((n) => n.startsWith('english-app-')));
    const { url } = (await cache.keys()).find((r) => r.url.includes('js/app.js'));
    await cache.put(url, new Response('망가짐(', { headers: { 'content-type': 'text/javascript' } }));
  });
  await page.reload();
  await sees('30일 중 2일을 마쳤어요');
  own.change['js/app.js'] = () => '망가짐('; // 새로 받아도 안 되는 상황
  await page.evaluate(async () => { for (const n of await caches.keys()) await caches.delete(n); });
  await page.reload();
  await sees('앱을 여는 데 문제가 생겼어요');
});

test('어두운 화면과 밝은 화면에서 글자가 배경과 또렷이 구분된다', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const { page, press, sees } = await open({ state: learned(2), date: on(3), colorScheme });
    const weak = () => page.evaluate(() => {
      const rgb = (c) => (c.match(/[\d.]+/g) ?? []).map(Number);
      const light = ([r, g, b]) => [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const back = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0) return c; } return [255, 255, 255]; };
      return [...document.querySelectorAll('#app *')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && el.getClientRects().length && !el.closest(':disabled'))
        .map((el) => { const [a, b] = [light(rgb(getComputedStyle(el).color)), light(back(el))]; return [(Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), el.textContent.trim()]; })
        .filter(([ratio]) => ratio < 4.5).map(([ratio, text]) => `${ratio.toFixed(1)} ${text}`);
    });
    assert.deepEqual(await weak(), [], `홈 ${colorScheme}`);
    await press('설정');
    await sees('말하기 확인');
    assert.deepEqual(await weak(), [], `설정 ${colorScheme}`);
  }
});
});
