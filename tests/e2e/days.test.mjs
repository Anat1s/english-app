// 하루 수업을 화면에서 처음부터 끝까지 해 봄 (Playwright 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fresh, launch, learned, on, until } from './world.mjs';
import { dayOf } from '../../js/course.js';

let world;
before(async () => { world = await launch(); });
after(() => world.close());

// 지금 할 일. 수업이 끝났으면 null
const now = (page) => page.evaluate(async () => {
  const [{ load }, { current }] = await Promise.all(['js/store.js', 'js/lesson.js'].map((f) => import(new URL(f, location.href))));
  const c = current(load());
  return c && { step: c.step, title: c.title, day: c.day?.day, ...c.task, key: JSON.stringify([c.step, c.at, c.task]) };
});

// 말하는 할 일을 하는 세 가지 길
const right = async ({ press }, { kind }) => { await press('누르고 말하기'); if (kind !== 'turn') await press('다음'); };
const recorded = async ({ press }) => { await press('누르고 말하기'); await press('다 말했어요'); await press('됐어요'); };
const silent = async ({ press }, { kind }) => { await press('지금은 말 못 해요'); if (!['word', 'say'].includes(kind)) await press('다음'); };

// 수업 하나를 끝까지 함. 한 일의 목록을 돌려줌
async function play(w, speak, look = () => {}) {
  const { page, press } = w;
  const did = [];
  for (let t = await now(page); t; t = await now(page)) {
    did.push(t);
    await look(t);
    const day = dayOf(t.day);
    if (t.kind === 'explain') await press('문장 만들어 보기');
    else if (t.kind === 'blocks') {
      for (const [text] of day.grammar.puzzles[t.at].en) await press(page.locator('.tiles .btn:not(.gone)').filter({ has: page.getByText(text, { exact: true }) }).first());
      await press('다음');
    } else if (t.kind === 'write') {
      await press(day.write.frames[0].ideas[0]);
      await press('다 썼어요');
      await press('다음');
    } else if (t.kind === 'bones' || (t.kind === 'turn' && t.line === day.talk.lines.length)) await press('다음');
    else await speak(w, t);
    await until(page, async (key) => {
      const [{ load }, { current }] = await Promise.all(['js/store.js', 'js/lesson.js'].map((f) => import(new URL(f, location.href))));
      const c = current(load());
      return JSON.stringify(c && [c.step, c.at, c.task]) !== key;
    }, t.key);
  }
  return did;
}

describe('하루 수업', { concurrency: 4 }, () => {
for (const days of [[1, 2], [3, 4], [5]]) {
  test(`${days.join(', ')}일차를 날마다 하나씩, 모두 말하며 끝까지 한다`, async () => {
    const w = await world.open({ state: learned(days[0] - 1), date: on(days[0]), size: [475, 694] });
    const { press, sees, setDay, page, saved, errors } = w;
    for (const n of days) {
      await setDay(n);
      await page.reload();
      await sees(`${n}일차`);
      await press('오늘 시작');
      const did = await play(w, right);
      await sees(n === 5 ? '1단원을 모두 마쳤어요' : `${n}일차 수업을 마쳤어요`);
      await press('알맞았어요');
      await press('홈으로');
      const { days: log, lines, now: open, lessons } = await saved();
      const spoken = did.filter((t) => ['word', 'say', 'recall', 'swap', 'turn'].includes(t.kind)).length - 1; // 앱의 마지막 말은 뺌
      assert.deepEqual([log[n].said, log[n].miss, log[n].skip, log[n].feel], [spoken, 0, 0, 'fit']);
      assert.equal(lines.at(-1).day, n);
      assert.deepEqual([open, lessons], [null, {}]);
    }
    if (days.includes(5)) await sees('이제 나를 소개할 수 있어요');
    else await sees('오늘 수업을 마쳤어요');
    assert.deepEqual(errors, []);
  });
}

test('인터넷이 없어도 하루 수업을 녹음으로 끝까지 한다', async () => {
  const w = await world.open({ state: fresh(), size: [475, 694] });
  const { context, page, press, sees, saved, errors } = w;
  await until(page, async () => (await caches.keys()).some((n) => n.startsWith('english-app-')) && Boolean(navigator.serviceWorker.controller), null, 20000);
  await page.addInitScript(() => { AnalyserNode.prototype.getFloatTimeDomainData = (wave) => wave.fill(0.5); }); // 가짜 마이크는 1초에 한 번만 소리를 내므로
  await context.setOffline(true);
  await page.reload();
  await press('오늘 시작');
  await play(w, recorded);
  await sees('1일차 수업을 마쳤어요');
  const { days, log } = await saved();
  assert.ok(days[1].said > 20);
  assert.ok(log.every((l) => l.way === 'record'));
  assert.equal(await page.evaluate(() => window.kept.size), 0, '녹음을 메모리에 남기지 않음');
  assert.deepEqual(errors.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)), []);
});

test('말할 수 없는 곳에서는 모두 건너뛰어도 끝까지 가고, 다음 날 복습에 먼저 나온다', async () => {
  const w = await world.open({ state: fresh(), size: [475, 694] });
  const { page, press, sees, setDay, saved, errors } = w;
  await press('오늘 시작');
  await play(w, silent);
  await sees('오늘은 눈으로 익혔어요.');
  assert.equal((await saved()).days[1].said, 0);
  await press('홈으로');
  await setDay(2);
  await page.reload();
  await press('오늘 시작');
  assert.equal((await now(page)).step, 'review');
  await sees(/개 남았어요/);
  const { items } = await saved();
  assert.ok(dayOf(1).sentences.every((s) => items[s.id].skip));
  assert.deepEqual(errors, []);
});

for (const [size, colorScheme] of [[[344, 720], 'light'], [[475, 694], 'dark'], [[700, 900], 'light'], [[950, 694], 'dark']]) {
  test(`보통 날의 어느 화면에서도 넘치지 않고, 말하기 버튼은 늘 제자리에 있다 (${size.join('x')})`, async () => {
    const w = await world.open({ state: learned(2), date: on(3), size, colorScheme });
    const { page, press, sees, fits, inside, box, button, errors } = w;
    await press('오늘 시작');
    let place = null;
    await play(w, right, async (t) => {
      const where = `${t.title} ${t.id ?? t.at ?? t.line ?? ''}`;
      await fits(where);
      if (!['word', 'say', 'recall', 'swap', 'turn'].includes(t.kind) || !(await button('누르고 말하기').count())) return;
      await inside('누르고 말하기');
      await inside('지금은 말 못 해요');
      const { y } = await box(button('누르고 말하기'));
      place ??= y;
      assert.ok(Math.abs(y - place) < 1, `${where}: 버튼이 ${place}에서 ${y}로 움직임`);
    });
    await sees('3일차 수업을 마쳤어요');
    await fits('마침');
    assert.deepEqual(errors, []);
  });
}
});
