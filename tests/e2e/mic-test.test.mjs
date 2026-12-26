// 진짜 브라우저에서 처음부터 끝까지 눌러 봄 (Playwright 필요)
//   node --test "tests/e2e/*.test.mjs"
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { serve } from './server.mjs';

const FILES = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8').match(/^ {2}'\.\//gm).length;

const { chromium } = createRequire(import.meta.url)('playwright');
const servers = [];
const newSite = async () => { servers.push(await serve()); return servers.at(-1); };
let browser;
let site;
before(async () => {
  site = await newSite();
  browser = await chromium.launch({ channel: 'chromium', args: ['--use-fake-device-for-media-stream'] });
});
after(async () => { await browser.close(); servers.forEach((s) => s.close()); });

// 받아쓰기 흉내: window.next 에 넣어 둔 것이 있으면 그대로, 없으면 화면의 문장을 똑바로 말한 것으로 봄
function fakeEar() {
  window.next = [];
  window.players = [];
  window.kept = new Set(); // 메모리에 남아 있는 녹음
  const { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = (blob) => { const url = createObjectURL(blob); window.kept.add(url); return url; };
  URL.revokeObjectURL = (url) => { window.kept.delete(url); revokeObjectURL(url); };
  // 클립보드는 동시에 도는 시험들이 같이 쓰므로, 이 화면이 복사한 글을 따로 적어 둠
  const { writeText } = Clipboard.prototype;
  Clipboard.prototype.writeText = function (text) { return writeText.call(this, text).then(() => { window.copied = text; }); };
  const RealAudio = window.Audio;
  window.Audio = function () { const a = new RealAudio(); window.players.push(a); return a; };
  window.SpeechRecognition = undefined;
  window.webkitSpeechRecognition = class {
    start() {
      const turn = window.next.shift() ?? { alts: [document.querySelector('[lang=en]').textContent] };
      this.turn = turn;
      setTimeout(() => {
        if (turn.error) { this.onerror?.({ error: turn.error }); this.onend?.(); return; }
        this.onstart?.();
        this.onaudiostart?.();
        if (turn.hang) return;
        this.timer = setTimeout(() => {
          const alts = turn.alts.map((transcript, i) => ({ transcript, confidence: i ? 0 : 0.9 }));
          this.onaudioend?.();
          this.onresult?.({ results: [alts] });
          this.onend?.();
        }, 80);
      }, 20);
    }
    stop() { // 말이 들어오기 전에 멈추면 들은 말 없이 끝남. hang 은 멈추라고 해도 대답이 없는 폰
      if (this.turn.hang) return;
      clearTimeout(this.timer);
      setTimeout(() => this.onend?.(), 10);
    }
    abort() {}
  };
}

async function open({ size = [344, 882], mic = true, ear = true, at = site, ...more } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, locale: 'ko-KR', ...more });
  await context.grantPermissions(['clipboard-read', 'clipboard-write', ...(mic ? ['microphone'] : [])], { origin: new URL(at.url).origin });
  if (ear) await context.addInitScript(fakeEar);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(at.url);
  const button = (name) => page.getByRole('button', { name, exact: true });
  let last = 0;
  const rest = () => page.waitForTimeout(Math.max(0, last + 360 - Date.now())); // 앱은 같은 자리를 0.35초 안에 또 누르면 실수로 봄
  const press = async (name) => { await rest(); await button(name).click(); last = Date.now(); };
  const sees = (text) => page.getByText(text).first().waitFor();
  return { context, page, errors, button, press, rest, sees, next: (...turns) => page.evaluate((t) => { window.next.push(...t); }, turns) };
}
// page.waitForFunction 은 async 함수의 거짓 답을 기다려 주지 않아서 직접 되풀이함
async function until(page, check, arg) {
  for (const end = Date.now() + 5000; ;) {
    if (await page.evaluate(check, arg)) return;
    assert.ok(Date.now() < end, `기다리다 끝남: ${check}`);
    await new Promise((ok) => setTimeout(ok, 50));
  }
}
// 다른 앱에 잠깐 다녀옴
const away = (page) => page.evaluate(() => {
  for (const hidden of [true, false]) {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }
});
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('english-app.v1')));

describe('화면', { concurrency: 4 }, () => {
for (const size of [[344, 882], [900, 980]]) {
  test(`처음부터 끝까지 할 수 있고 옆으로 넘치는 화면이 없다 (${size.join('x')})`, async () => {
    const { page, errors, button, press, sees, next } = await open({ size });
    const fits = async (where) => {
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(wide <= 0, `${where}: ${wide}px 넘침`);
    };
    await sees('마이크와 목소리 시험');
    await fits('시작');
    await press('시작하기');

    for (let i = 1; i <= 10; i++) {
      await sees(`문장 ${i} / 10`);
      if (i === 2) await next({ alts: ["I'm from career"] }, { alts: ["I'm from career", "I'm from Korea"] });
      if (i === 5) await next({ alts: ['can you help me'] });
      await press('말하기');
      if (i === 2) {
        await sees('이렇게 들렸어요');
        await sees("I'm from career");
        await fits('다르게 들림');
        await press('말하기');
      }
      await button(i < 10 ? '다음 문장' : '다음으로').waitFor();
      await fits(`문장 ${i}`);
      await press(i < 10 ? '다음 문장' : '다음으로');
    }

    await sees('내 목소리 들어 보기');
    await fits('녹음 전');
    await press('녹음하기');
    await sees('녹음하고 있어요');
    await page.waitForTimeout(1200); // 가짜 마이크는 1초마다 '삐' 소리를 냄
    await press('다 말했어요');
    await press('이어서 듣기');
    await sees('내 소리예요');
    await sees('내 목소리가 잘 들렸나요?');
    await fits('녹음 뒤');
    await press('잘 들렸어요');

    await sees('어떤 목소리로 배울까요?');
    assert.equal(await page.evaluate(() => window.kept.size), 0, '화면을 떠나면 녹음이 남지 않음');
    assert.equal(await button('이 목소리로 정하기').count(), 0);
    await page.getByRole('radio', { name: '여자 2' }).click();
    await press('천천히');
    await page.getByRole('radio', { name: '남자 3' }).click();
    assert.equal(await page.getByRole('radio', { name: '여자 2' }).getAttribute('aria-checked'), 'true');
    await fits('목소리');
    await press('이 목소리로 정하기');

    await sees('10문장 중 10문장');
    await fits('결과');
    await press('결과 복사하기');
    await sees('복사했어요');
    const text = await page.evaluate(() => window.copied);
    assert.match(text, /들린 문장 10\/10, 한 번에 9/);
    assert.match(text, /X I'm from career/);
    assert.match(text, /목소리: 여자 2, 남자 3/);
    assert.match(text, /녹음: 잘 들림/);
    assert.match(text, new RegExp(size.join('x')));
    assert.match(text, /버전: english-app-[0-9a-f]{10}/);
    assert.deepEqual(errors, []);
  });
}

test('주소창이 보여서 화면이 짧아도 시작하기와 말하기 버튼이 바로 보인다', async () => {
  const { page, button, press } = await open({ size: [344, 720] });
  const inside = async (name) => {
    const box = await button(name).boundingBox();
    assert.ok(box.y + box.height <= 720, `${name}: ${box.y + box.height}`);
  };
  await inside('시작하기');
  await page.evaluate(() => { // 폰이 설치 창을 띄울 수 있다고 알려 준 상황 (글이 가장 많은 첫 화면)
    const e = new Event('beforeinstallprompt');
    e.prompt = () => {};
    e.userChoice = Promise.resolve({ outcome: 'dismissed' });
    dispatchEvent(e);
  });
  await inside('설치하기');
  await inside('설치 없이 시작하기');
  await press('설치 없이 시작하기');
  await press('한글 발음 보기');
  for (let i = 0; i < 4; i++) await press('건너뛰기'); // 두 줄짜리 가장 긴 문장
  await inside('말하기');
  await inside('건너뛰기');
});

test('펼친 화면에서는 문장이 왼쪽, 버튼이 오른쪽에 있다', async () => {
  const { page, button, press } = await open({ size: [900, 980] });
  await press('시작하기');
  const sentence = await page.locator('[lang=en]').boundingBox();
  const mic = await button('말하기').boundingBox();
  assert.ok(sentence.x + sentence.width <= mic.x, `${sentence.x + sentence.width} <= ${mic.x}`);
});

for (const size of [[344, 882], [900, 980]]) {
  test(`말하는 동안 문장과 큰 버튼의 자리가 움직이지 않는다 (${size.join('x')})`, async () => {
    const { page, button, press, next } = await open({ size });
    await press('시작하기');
    const spot = async (name) => {
      const box = await button(name).boundingBox();
      return [Math.round((await page.locator('[lang=en]').first().boundingBox()).y), Math.round(box.y), Math.round(box.height)];
    };
    const idle = await spot('말하기');
    await next({ hang: true }, { alts: ['I like copy'] });
    await press('말하기');
    await button('다 말했어요').waitFor();
    assert.deepEqual(await spot('다 말했어요'), idle, '듣는 중');
    await page.reload();
    await next({ alts: ['I like copy'] });
    await press('말하기');
    await page.getByText('이렇게 들렸어요').first().waitFor();
    assert.deepEqual(await spot('말하기'), idle, '다르게 들린 뒤');
    await press('말하기');
    await button('다음 문장').waitFor();
    assert.deepEqual(await spot('다음 문장'), idle, '잘 들린 뒤');
  });
}

test('들은 단어는 칠하고 못 들은 단어는 점선을 긋는다', async () => {
  const { page, press, next, sees } = await open();
  await press('시작하기');
  await next({ alts: ['I like copy'] });
  await press('말하기');
  await sees('이렇게 들렸어요');
  assert.deepEqual(await page.locator('[lang=en] mark').allTextContents(), ['I like']);
  assert.deepEqual(await page.locator('[lang=en] .miss').allTextContents(), ['coffee.']);
});

test('두 번 말해도 안 들리면 더 시키지 않고 다음 문장으로 가게 한다', async () => {
  const { button, press, next, sees } = await open();
  await press('시작하기');
  await next({ alts: ['a'] }, { alts: ['b'] });
  await press('말하기');
  await sees('한 번 더');
  await press('말하기');
  await button('다음 문장').waitFor();
  assert.equal(await button('말하기').count(), 0);
});

test('소리를 못 들은 것은 말한 횟수로 세지 않는다', async () => {
  const { page, button, press, next, sees } = await open();
  await press('시작하기');
  await next({ error: 'no-speech' }, { error: 'no-speech' }, { error: 'network' });
  for (const text of ['소리를 못 들었어요', '소리를 못 들었어요', '인터넷 연결']) { await press('말하기'); await sees(text); }
  assert.equal(await button('말하기').count(), 1);
  assert.equal((await saved(page)).test.tries.coffee.length, 3);
});

test('폰이 대답하지 않아도 13초 안에 버튼이 돌아온다', async () => {
  const { page, button, press, next, sees } = await open();
  await press('시작하기');
  await next({ hang: true });
  await page.clock.install();
  await press('말하기');
  await page.clock.runFor(100);
  await sees('듣고 있어요');
  await page.clock.runFor(13500);
  await sees('대답하지 않았어요');
  assert.equal(await button('말하기').count(), 1);
});

test('소리를 듣다가 말하기를 누르면 소리가 먼저 멈춘다', async () => {
  const { page, press, next } = await open();
  await press('시작하기');
  await next({ hang: true });
  await press('천천히');
  await page.waitForFunction(() => window.players.length && !window.players[0].paused);
  await press('말하기');
  assert.equal(await page.evaluate(() => window.players.every((p) => p.paused)), true);
});

test('버튼을 실수로 두 번 눌러도 한 번 누른 것과 같다', async () => {
  const { page, button, press, rest, sees } = await open();
  // 안드로이드 크롬은 빨리 두 번 눌러도 몇 번째 누름인지 알려 주지 않을 수 있음
  await page.addInitScript(() => Object.defineProperty(UIEvent.prototype, 'detail', { get: () => 1 }));
  await page.reload();
  await press('시작하기');
  await rest();
  await button('말하기').dblclick();
  await sees('잘 들렸어요!');
  await page.waitForTimeout(360);
  await button('다음 문장').dblclick();
  await sees('문장 2 / 10');
  await page.waitForTimeout(100);
  assert.equal(await button('말하기').count(), 1, '마이크가 저절로 켜지지 않음');
});

test('소리를 듣다가 다른 앱에 다녀오면 소리도 표시도 꺼져 있다', async () => {
  const { page, press } = await open();
  await press('시작하기');
  await press('천천히');
  await page.locator('.playing').waitFor();
  await away(page);
  assert.equal(await page.evaluate(() => window.players.every((p) => p.paused)), true);
  await page.waitForFunction(() => !document.querySelector('.playing'), null, { timeout: 500 });
});

test('녹음하거나 이어서 듣다가 다른 앱에 다녀와도 하던 곳에서 이어진다', async () => {
  const { page, button, press, sees } = await open();
  await page.evaluate(() => localStorage.setItem('english-app.v1', '{"test":{"step":"record"}}'));
  await page.reload();
  await press('녹음하기');
  await sees('녹음하고 있어요');
  await away(page);
  await button('이어서 듣기').waitFor();
  await press('이어서 듣기');
  await sees('원래 소리예요');
  await away(page);
  await sees('내 목소리가 잘 들렸나요?');
});

test('마이크는 되는데 폰의 받아쓰기 기능이 막혀 있으면 녹음으로 해 볼 수 있다', async () => {
  const { button, press, next, sees } = await open();
  await press('시작하기');
  await next({ error: 'not-allowed' });
  await press('말하기');
  await sees('받아쓰기 기능을 쓸 수 없었어요');
  assert.equal(await button('말하기').count(), 1);
  await press('녹음부터 해 보기');
  await sees('내 목소리 들어 보기');
});

test('하는 중에 마이크가 막히면 푸는 방법을 알려 준다', async () => {
  const { context, press, next, sees } = await open();
  await press('시작하기');
  await sees('문장 1 / 10');
  await context.clearPermissions();
  await next({ error: 'not-allowed' });
  await press('말하기');
  await sees('마이크가 막혀 있어요');
});

test('듣는 동안 누른 버튼이 표시되고, 소리를 못 틀면 까닭을 알려 준다', async () => {
  const { page, press, sees } = await open({ serviceWorkers: 'block' });
  await press('시작하기');
  await press('천천히');
  await page.locator('.playing', { hasText: '천천히' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.playing'));
  await page.route('**/*.mp3', (r) => r.abort());
  await press('듣기');
  await sees('소리를 틀지 못했어요');
});

test('저장된 화면 이름이 이상해도 시작 화면으로 열린다', async () => {
  const { page, sees } = await open();
  await page.evaluate(() => localStorage.setItem('english-app.v1', '{"test":{"step":"없는 화면","at":99}}'));
  await page.reload();
  await sees('마이크와 목소리 시험');
});

test('앱이 빈 화면으로 열리면 파일을 한 번 새로 받아 스스로 고치고, 기록은 그대로 둔다', async () => {
  const own = await newSite();
  const { page, press, sees } = await open({ at: own });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await press('시작하기');
  await press('건너뛰기');
  await page.evaluate(async () => { // 저장된 파일 하나가 망가진 상황
    const name = (await caches.keys()).find((n) => n.startsWith('english-app-'));
    await (await caches.open(name)).put(new URL('js/app.js', location.href).href, new Response('망가짐(', { headers: { 'content-type': 'text/javascript' } }));
  });
  await page.reload();
  await sees('문장 2 / 10');
  own.change['js/app.js'] = () => '망가짐('; // 새로 받아도 안 되는 상황
  await page.evaluate(async () => { for (const n of await caches.keys()) await caches.delete(n); });
  await page.reload();
  await sees('앱을 여는 데 문제가 생겼어요');
});

test('한글 발음은 누르기 전에는 보이지 않고, 다음 문장에서도 고른 대로 있다', async () => {
  const { page, press, sees } = await open();
  await press('시작하기');
  assert.equal(await page.getByText('아이 라익 커피').count(), 0);
  await press('한글 발음 보기');
  await sees('아이 라익 커피');
  await press('건너뛰기');
  await sees('아임 프럼 커리아');
});

test('중간에 닫았다 열면 하던 문장에서 이어지고 앞의 결과가 남아 있다', async () => {
  const { page, press, sees } = await open();
  await press('시작하기');
  await press('말하기');
  await press('다음 문장');
  await sees('문장 2 / 10');
  await page.reload();
  await sees('문장 2 / 10');
  assert.equal((await saved(page)).test.tries.coffee[0].ok, true);
});

test('마이크를 막으면 푸는 방법을 알려 주고, 마이크 없이도 목소리를 고를 수 있다', async () => {
  const { page, button, press, sees } = await open({ mic: false });
  await press('시작하기');
  await sees('사이트 설정');
  for (const li of await page.locator('li').all()) assert.ok((await li.boundingBox()).height < 90, await li.textContent());
  assert.equal(await button('다시 해 보기').count(), 1);
  await press('마이크 없이 목소리만 고르기');
  await sees('어떤 목소리로 배울까요?');
});

// 목소리 화면으로 바로 감
async function openVoices(more) {
  const at = await open({ mic: false, ...more });
  await at.press('시작하기');
  await at.press('마이크 없이 목소리만 고르기');
  await at.sees('어떤 목소리로 배울까요?');
  return { ...at, voice: (name) => at.page.getByRole('radio', { name, exact: true }), picks: async () => (await saved(at.page)).test.voice };
}

test('고른 목소리를 취소할 수 있고, 취소하면 나오던 소리도 멈춘다', async () => {
  const { page, button, press, voice, picks } = await openVoices();
  await voice('여자 2').click();
  await voice('남자 1').click();
  await page.locator('.playing').waitFor();
  assert.deepEqual(await picks(), { f: 'f2', m: 'm1' });

  await press('남자 1 취소');
  assert.deepEqual(await picks(), { f: 'f2', m: null });
  assert.equal(await voice('남자 1').getAttribute('aria-checked'), 'false');
  assert.equal(await button('남자 1 취소').count(), 0);
  assert.equal(await page.locator('.playing').count(), 0);
  assert.equal(await page.evaluate(() => window.players.at(-1).paused), true);

  await page.reload();
  assert.equal(await voice('여자 2').getAttribute('aria-checked'), 'true');
  assert.equal(await voice('남자 1').getAttribute('aria-checked'), 'false');
});

test('고른 목소리를 다시 누르면 취소되지 않고 다시 들려준다', async () => {
  const { page, voice, picks, rest } = await openVoices();
  await voice('여자 2').click();
  await page.waitForFunction(() => window.players.at(-1).ended);
  await rest();
  await voice('여자 2').click();
  await page.locator('.playing').waitFor();
  assert.deepEqual(await picks(), { f: 'f2', m: null });
});

test('하나만 고르거나 모두 취소해도 결과로 넘어가고, 거기서 다시 고를 수 있다', async () => {
  const { press, voice, sees, picks } = await openVoices();
  await voice('여자 2').click();
  await press('여자 2만 쓰기');
  await sees('고른 목소리: 여자 2');
  await press('목소리 고르기');
  await press('여자 2 취소');
  await press('나중에 고르기');
  await sees('고른 목소리: 아직 없음');
  assert.deepEqual(await picks(), { f: null, m: null });
});

for (const size of [[344, 720], [344, 882], [900, 980]]) {
  test(`목소리를 고르고 취소해도 버튼이 움직이지 않고, 다시 고르기가 바로 보인다 (${size.join('x')})`, async () => {
    const { page, button, press, voice, sees } = await openVoices({ size });
    const places = () => page.locator('[role=radio], .side > .btn').evaluateAll((all) => all.map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height].map(Math.round).join();
    }));
    const seen = async (name) => { const { y, height } = await button(name).boundingBox(); return y >= 0 && y + height <= size[1]; };
    const still = await places();
    assert.equal(still.length, 7);
    assert.ok(await page.evaluate(() => document.querySelector('.page').offsetHeight >= innerHeight), '화면을 꽉 채움');
    await voice('여자 2').click();
    assert.deepEqual(await places(), still);
    await voice('남자 3').click();
    assert.deepEqual(await places(), still);
    assert.ok(await seen('이 목소리로 정하기'));
    assert.ok((await button('여자 2 취소').boundingBox()).height >= 40);
    await press('여자 2 취소');
    assert.deepEqual(await places(), still);
    await voice('여자 1').click();
    await press('이 목소리로 정하기');
    await sees('고른 목소리: 여자 1, 남자 3');
    assert.ok(await seen('목소리 다시 고르기'));
    assert.ok(await seen('결과 복사하기'));
  });
}

test('테두리만 있는 큰 버튼도 누르고 있는 동안 글자가 보인다', async () => {
  const { page, button } = await openVoices();
  await button('나중에 고르기').hover();
  await page.mouse.down();
  const [text, back] = await button('나중에 고르기').evaluate((el) => { const s = getComputedStyle(el); return [s.color, s.backgroundColor]; });
  assert.notEqual(text, back);
});

test('버튼을 누른 뒤에도 키보드와 화면 읽기가 그 목소리에 머문다', async () => {
  const { page, button, voice, picks } = await openVoices();
  const enter = async (el) => { await page.waitForTimeout(360); await el.focus(); await page.keyboard.press('Enter'); };
  const at = () => page.evaluate(() => document.activeElement.textContent.trim());
  await enter(voice('여자 1'));
  await enter(voice('남자 2'));
  assert.equal(await at(), '남자 2');
  await enter(button('남자 2 취소'));
  assert.deepEqual(await picks(), { f: 'f1', m: null });
  assert.equal(await at(), '남자 2');
  await enter(button('천천히'));
  assert.equal(await at(), '천천히');
});

test('받아쓰기가 없는 브라우저에서는 크롬으로 열라고 알려 준다', async () => {
  const { page, sees } = await open({ ear: false });
  await page.addInitScript(() => { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; });
  await page.reload();
  await sees('크롬에서 열어 주세요');
  assert.match(await page.getByRole('link', { name: '크롬에서 열기' }).getAttribute('href'), /^intent:\/\/.*\/english-app\/#Intent;scheme=http;package=com\.android\.chrome;end$/);
});

test('다른 앱이 저장 파일을 모두 지운 뒤에도 한 번 열면 되살아나서, 인터넷 없이 열리고 소리가 난다', async () => {
  const { context, page, press, sees } = await open();
  const ready = () => until(page, async (files) => {
    const names = (await caches.keys()).filter((n) => n.startsWith('english-app-'));
    return names.length === 1 && (await (await caches.open(names[0])).keys()).length === files;
  }, FILES);
  await ready();
  await page.evaluate(async () => { for (const n of await caches.keys()) await caches.delete(n); });
  await page.reload();
  await ready();

  await context.setOffline(true);
  await page.reload();
  await sees('마이크와 목소리 시험');
  await press('시작하기');
  await press('듣기');
  await page.waitForFunction(() => window.players[0]?.ended);
  await press('말하기');
  await sees('인터넷이 없어요');
  await press('녹음부터 해 보기');
  await sees('내 목소리 들어 보기');
});

test('새 버전이 올라오면 알려 주고, 처음 여는 날에는 알리지 않는다', async () => {
  const own = await newSite(); // 다른 시험이 쓰는 서버는 건드리지 않음
  const { page, sees, button } = await open({ at: own });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  assert.equal(await button('새로 열기').count(), 0);
  own.change['sw.js'] = (code) => code.replace(/english-app-[0-9a-f]{10}/, 'english-app-ffffffffff');
  await page.reload();
  await sees('새 버전이 있어요');
  await until(page, async () => (await caches.keys()).join() === 'english-app-ffffffffff');
});

test('설치할 수 있으면 설치 버튼을 보여 주고, 설치가 끝나면 앱을 열라고 알려 준다', async () => {
  const { page, press, sees } = await open();
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    e.prompt = () => { window.asked = true; };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    dispatchEvent(e);
  });
  await sees('설치 없이 시작하기');
  await press('설치하기');
  assert.equal(await page.evaluate(() => window.asked), true);
  await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
  await sees('홈 화면에서 말문을 열어');
});

test('건너뛴 문장이 있으면 결과 화면에서 이어서 할 수 있다', async () => {
  const { page, press, sees } = await open();
  await press('시작하기');
  await press('말하기');
  await press('다음 문장');
  for (let i = 2; i <= 10; i++) { await sees(`문장 ${i} / 10`); await press('건너뛰기'); }
  await press('건너뛰기');
  await page.getByRole('radio', { name: '여자 1' }).click();
  await page.getByRole('radio', { name: '남자 1' }).click();
  await press('이 목소리로 정하기');
  await press('남은 문장 9개 하기');
  await sees('문장 2 / 10');
});
});
