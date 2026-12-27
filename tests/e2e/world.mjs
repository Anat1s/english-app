// 화면 시험에 같이 쓰는 것: 진짜 브라우저, 가짜 마이크, 정한 날짜, 미리 배워 둔 기록
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from './server.mjs';
import { begin, current, forward, goalOf, settle } from '../../js/lesson.js';
import { addDays } from '../../js/records.js';

const { chromium } = createRequire(import.meta.url)('playwright');

export const FIRST = '2026-01-05'; // 시험에서 첫 수업을 하는 날
export const on = (day, hour = 9) => new Date(`${addDays(FIRST, day - 1)}T${String(hour).padStart(2, '0')}:00:00+09:00`); // n일째 아침
// 접은 화면, 주소창이 보여 짧은 화면, 폰에서 잰 화면, 세로로 펼친 화면, 가로로 펼친 화면
export const SIZES = [[344, 882], [344, 720], [475, 694], [700, 900], [900, 980], [950, 694]];

export const fresh = (more = {}) => ({
  version: 2, ready: true, level: { date: FIRST, unit: 1, hangul: false }, prefs: { hangul: false, mode: null },
  items: {}, days: {}, lessons: {}, now: null, lines: [], log: [], ...more,
});

// 하루에 하나씩 n일차까지 마친 기록. 모두 잘 말한 것으로 침
export function learned(n, state = fresh()) {
  for (let day = 1; day <= n; day++) at(state, day, () => false);
  return state;
}
// n일차 수업을 until(지금 할 일) 이 참이 될 때까지 해 둔 기록. 그 할 일이 화면에 나옴
export function at(state, n, until, date = addDays(FIRST, n - 1)) {
  begin(state, n, date);
  for (let now = current(state); now; now = current(state)) {
    if (until(now)) return state;
    const goal = goalOf(now.task, now.day);
    if (goal) settle(state, goal, { how: 'pass', recalled: true, heard: goal.en.split(' ').map(() => true) }, date);
    forward(state, date, 20000);
  }
  return state;
}

// 받아쓰기 흉내: window.next 에 넣어 둔 것이 있으면 그대로, 없으면 지금 할 말을 똑바로 말한 것으로 봄
function fakes({ base, state }) {
  if (state && !sessionStorage.seeded) { localStorage.setItem('english-app.v1', JSON.stringify(state)); sessionStorage.seeded = '1'; }
  window.next = [];
  window.players = [];
  window.kept = new Set(); // 메모리에 남아 있는 녹음
  const { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = (blob) => { const url = createObjectURL(blob); window.kept.add(url); return url; };
  URL.revokeObjectURL = (url) => { window.kept.delete(url); revokeObjectURL(url); };
  // 클립보드는 동시에 도는 시험들이 같이 쓰므로, 이 화면이 복사한 글을 따로 적어 둠
  const { writeText } = Clipboard.prototype;
  Clipboard.prototype.writeText = function (text) { return writeText.call(this, text).then(() => { window.copied = text; }); };
  window.sounds = []; // 튼 소리 파일 이름
  const RealAudio = window.Audio;
  window.Audio = function () {
    const a = new RealAudio();
    window.players.push(a);
    a.addEventListener('play', () => window.sounds.push(a.src.startsWith('blob:') ? '내 소리' : a.src.split('/').pop().replace('.mp3', '')));
    return a;
  };
  const answer = async () => {
    const [{ load }, { current, goalOf }] = await Promise.all([import(`${base}js/store.js`), import(`${base}js/lesson.js`)]);
    const now = current(load());
    return { alts: [goalOf(now.task, now.day).en] };
  };
  window.SpeechRecognition = undefined;
  window.webkitSpeechRecognition = class {
    async start() {
      const turn = window.next.shift() ?? await answer();
      this.turn = turn;
      setTimeout(() => {
        if (turn.error) { this.onerror?.({ error: turn.error }); this.onend?.(); return; }
        this.onstart?.();
        this.onaudiostart?.();
        if (turn.hang) return;
        this.timer = setTimeout(() => {
          if (turn.late) { this.onerror?.({ error: turn.late }); this.onend?.(); return; }
          const alts = turn.alts.map((transcript, i) => ({ transcript, confidence: i ? 0 : 0.9 }));
          this.onaudioend?.();
          this.onresult?.({ results: [alts] });
          this.onend?.();
        }, turn.after ?? 40);
      }, turn.wait ?? 10); // wait 는 마이크가 켜지는 데 걸리는 시간
    }
    stop() { // 말이 들어오기 전에 멈추면 들은 말 없이 끝남. hang 은 멈추라고 해도 대답이 없는 폰
      if (this.turn?.hang) return;
      clearTimeout(this.timer);
      setTimeout(() => this.onend?.(), 10);
    }
    abort() {}
  };
}

export async function launch() {
  const servers = [];
  const newSite = async () => { servers.push(await serve()); return servers.at(-1); };
  const site = await newSite();
  const browser = await chromium.launch({ channel: 'chromium', args: ['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });

  // state: 앱이 열리기 전에 폰에 저장되어 있던 기록, date: 앱이 보는 오늘
  async function open({ size = [344, 882], mic = true, ear = true, site: from = site, state = null, date = on(1), ...more } = {}) {
    const context = await browser.newContext({
      viewport: { width: size[0], height: size[1] }, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', ...more,
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write', ...(mic ? ['microphone'] : [])], { origin: new URL(from.url).origin });
    if (ear) await context.addInitScript(fakes, { base: from.url, state });
    else await context.addInitScript(() => { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.clock.setFixedTime(date);
    await page.goto(from.url);

    // 화면을 다시 그리는 틈에 재면 자리가 없을 수 있어서 다시 잼
    const box = async (el) => {
      for (const end = Date.now() + 5000; Date.now() < end; await page.waitForTimeout(20)) {
        const found = await el.boundingBox();
        if (found) return found;
      }
      return assert.fail(`자리를 못 찾음: ${el}`);
    };
    const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
    // 앱은 같은 자리를 0.35초 안에 또 누르면 실수로 보므로, 되도록 앞에서 누른 곳과 떨어진 곳을 누름
    let last = { x: -99, y: -99, at: 0 };
    async function press(name) {
      const el = typeof name === 'string' || name instanceof RegExp ? button(name) : name;
      await el.waitFor();
      for (const end = Date.now() + 5000; await el.isDisabled(); await page.waitForTimeout(20)) assert.ok(Date.now() < end, `눌리지 않음: ${name}`);
      const spot = await box(el);
      const y = spot.height / 2;
      const [x] = [spot.width * 0.25, spot.width * 0.75].sort((a, b) => Math.abs(spot.x + b - last.x) - Math.abs(spot.x + a - last.x));
      if (Math.hypot(spot.x + x - last.x, spot.y + y - last.y) < 40) await page.waitForTimeout(Math.max(0, last.at + 370 - Date.now()));
      await el.click({ position: { x, y } });
      last = { x: spot.x + x, y: spot.y + y, at: Date.now() };
    }
    const sees = (text) => page.getByText(text).first().waitFor();
    const fits = async (where = '') => {
      const wide = await page.evaluate(() => {
        const over = [...document.querySelectorAll('#app *')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().right > innerWidth + 0.5);
        return [document.documentElement.scrollWidth - innerWidth, over.map((el) => el.className || el.tagName).join(', ')];
      });
      assert.deepEqual(wide, [0, ''], `${where}: 옆으로 넘침`);
    };
    // 화면 안에 다 보이는지
    const inside = async (name) => {
      const { y, height } = await box(button(name));
      assert.ok(y >= 0 && y + height <= size[1], `${name}: ${y + height} / ${size[1]}`);
    };
    return {
      context, page, errors, button, box, press, sees, fits, inside,
      next: (...turns) => page.evaluate((t) => { window.next.push(...t); }, turns),
      saved: () => page.evaluate(() => JSON.parse(localStorage.getItem('english-app.v1'))),
      sounds: () => page.evaluate(() => window.sounds),
      setDay: (day, hour) => page.clock.setFixedTime(on(day, hour)),
    };
  }
  return { site, newSite, open, close: async () => { await browser.close(); servers.forEach((s) => s.close()); } };
}

// page.waitForFunction 은 async 함수의 거짓 답을 기다려 주지 않아서 직접 되풀이함
export async function until(page, check, arg, ms = 5000) {
  for (const end = Date.now() + ms; ;) {
    if (await page.evaluate(check, arg)) return;
    assert.ok(Date.now() < end, `기다리다 끝남: ${check}`);
    await new Promise((ok) => setTimeout(ok, 40));
  }
}

// 다른 앱으로 감(true), 돌아옴(false)
export const hide = (page, hidden) => page.evaluate((value) => {
  Object.defineProperty(document, 'hidden', { configurable: true, value });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
// 다른 앱에 잠깐 다녀옴
export async function away(page) { await hide(page, true); await hide(page, false); }
// 마이크에 소리가 또렷하게 들어온 것으로 함
export const loud = (page) => page.evaluate(() => { AnalyserNode.prototype.getFloatTimeDomainData = (wave) => wave.fill(0.5); });
