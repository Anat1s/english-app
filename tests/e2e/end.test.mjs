// 한 줄 쓰기, 문법 모아 보기, 마침 화면 (Playwright 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FIRST, SIZES, at, launch, learned, on } from './world.mjs';
import { DAYS, dayOf } from '../../js/course.js';

let world;
before(async () => { world = await launch(); });
after(() => world.close());

async function reach(n, name, more = {}) {
  const w = await world.open({ state: at(learned(n - 1), n, (now) => now.step === name), date: on(n), ...more });
  await w.press('이어서 하기');
  const blank = w.page.getByLabel('빈칸에 들어갈 말');
  return { ...w, blank, line: () => w.page.locator('h1.en').textContent() };
}
const write = (n, more) => reach(n, 'write', more);

describe('쓰기와 마침', { concurrency: 4 }, () => {
test('빈칸에 쓴 말이 한 문장이 되고, 날짜와 함께 남는다', async () => {
  const { button, blank, press, sees, line, saved, errors } = await write(1);
  await sees('내가 좋아하는 것을 써 보세요.');
  await blank.fill('chicken');
  await press('다 썼어요');
  await sees('소리 내어 한 번 읽어 보세요.');
  assert.equal(await line(), 'I like chicken.');
  assert.equal(await button('듣기').count(), 0, '내가 만든 문장에는 소리가 없음');
  await press('다음');
  await sees('1일차 수업을 마쳤어요');
  assert.deepEqual((await saved()).lines, [{ day: 1, date: FIRST, text: 'I like chicken.' }]);
  assert.deepEqual(errors, []);
});

test('예시 말을 누르면 빈칸에 들어가고, 그 문장은 들을 수도 있다', async () => {
  const { page, blank, press, sees, line, sounds } = await write(1);
  await press('movies');
  assert.equal(await blank.inputValue(), 'movies');
  await press('tea');
  assert.equal(await blank.inputValue(), 'tea');
  await press('다 썼어요');
  await page.waitForFunction(() => window.sounds.at(-1) === 'i-like-tea');
  assert.equal(await line(), 'I like tea.');
  await press('천천히');
  await sees('소리 내어 한 번 읽어 보세요.');
  assert.equal((await sounds()).at(-1), 'i-like-tea-slow');
  await press('다시 쓰기');
  assert.equal(await page.evaluate(() => window.players[0].paused), true, '다시 쓰는 동안에는 소리를 멈춤');
});

test('키보드의 완료 단추를 눌러도 다 쓴 것이 된다', async () => {
  const { blank, sees, line } = await write(2);
  await blank.fill("I'm from Seoul");
  await blank.press('Enter');
  await sees('내가 쓴 문장');
  assert.equal(await line(), "I'm from Seoul.");
});

test('비었거나, 한글이거나, 다른 문장이면 어떻게 하면 되는지 알려 주고 쓰던 말을 남겨 둔다', async () => {
  const { page, blank, press, sees } = await write(1);
  await press('다 썼어요');
  await sees('빈칸에 들어갈 말을 써 주세요.');
  await blank.fill('음악');
  await press('다 썼어요');
  await sees('영어로 써 주세요.');
  assert.equal(await blank.inputValue(), '음악');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'blank', '바로 고쳐 쓸 수 있게');
  await blank.fill('I love music');
  await press('다 썼어요');
  await sees('빈칸에 들어갈 말만 써 주세요.');
});

test('배운 말의 철자가 다르면 물어보고, 고칠지 그대로 둘지는 내가 고른다', async () => {
  const { page, blank, press, sees, line } = await write(1);
  await blank.fill('musik');
  await press('다 썼어요');
  await sees('이렇게 쓰려고 했나요?');
  assert.equal(await page.locator('.fix').textContent(), 'musik → music');
  await press('네, 고칠게요');
  await sees('내가 쓴 문장');
  assert.equal(await line(), 'I like music.');
  await press('다시 쓰기');
  assert.equal(await blank.inputValue(), 'music');
  await blank.fill('musik');
  await press('다 썼어요');
  await press('아니요, 그대로 둘게요');
  await sees('내가 쓴 문장');
  assert.equal(await line(), 'I like musik.');
});

test('쓴 문장의 소리를 못 틀었어도, 다시 쓸 때는 쓰는 법을 알려 준다', async () => {
  const { page, blank, press, sees } = await write(1, { serviceWorkers: 'block' });
  await page.route('**/*.mp3', (r) => r.abort());
  await press('tea');
  await press('다 썼어요');
  await sees('소리를 틀지 못했어요');
  await press('다시 쓰기');
  await blank.fill('');
  await press('다 썼어요');
  await sees('빈칸에 들어갈 말을 써 주세요.');
});

test('한 줄을 쓰는 동안 새 버전이 와도 쓰던 칸을 건드리지 않고, 홈에서 알려 준다', async () => {
  const { page, blank, press, sees } = await write(1);
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  await page.reload();
  const field = await blank.elementHandle();
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new Event('controllerchange')));
  assert.equal(await field.evaluate((el) => el.isConnected), true);
  await press('수업 닫기');
  await sees('새 버전이 있어요');
});

test('다섯째 날에는 세 가지 틀 가운데 하나를 골라 쓴다', async () => {
  const { page, blank, press, sees, line, saved } = await write(5);
  await sees('나를 소개하는 문장을 하나 써 보세요.');
  assert.deepEqual(await page.locator('.frames button').allTextContents(), ["I'm ___.", 'I love ___.', 'My favorite food is ___.']);
  await blank.fill('Korean');
  await press('I love ___.');
  assert.equal(await blank.inputValue(), '', '틀을 바꾸면 빈칸도 비움');
  await press('my family');
  await press('다 썼어요');
  await sees('내가 쓴 문장');
  assert.equal(await line(), 'I love my family.');
  await press('다음');
  await sees('문법 모아 보기');
  assert.equal((await saved()).lines[0].text, 'I love my family.');
});

test('다섯째 날 마지막에는 이 단원의 문법 네 가지를 한 화면에서 모아 본다', async () => {
  const { page, press, sees } = await reach(5, 'bones');
  for (const d of DAYS.filter((x) => x.grammar)) await sees(d.grammar.title);
  assert.equal(await page.locator('.bone').count(), 4);
  assert.deepEqual(await page.locator('.bone').first().locator('.chunk b').allTextContents(), ['I', 'like', 'coffee']);
  await press('다음');
  await sees('1단원을 모두 마쳤어요');
  await sees('단어 32개, 문법 4가지, 문장 12개');
  await sees('다음 단원은 만들고 있어요.');
  await press('홈으로');
  await sees('이제 나를 소개할 수 있어요');
});

test('마침 화면은 한 일과 오늘의 문장, 다음 수업을 알려 준다', async () => {
  const { page, press, sees, sounds } = await write(1);
  await press('tea');
  await press('다 썼어요');
  await press('다음');
  await sees('1일차 수업을 마쳤어요');
  await sees(/소리 내어 \d+번 말했어요/);
  for (const s of dayOf(1).sentences) await sees(s.ko);
  await sees('I like tea.');
  await sees('처음 인사하기');
  await press(/^I love movies\./);
  assert.equal((await sounds()).at(-1), 'i-love-movies');
  await page.reload();
  await sees('1일차 수업을 마쳤어요');
  await press('홈으로');
  await sees('오늘 수업을 마쳤어요');
  assert.equal(await page.evaluate(() => history.state), null);
});

test('수업이 어땠는지 누르면 사용 기록에 남는다', async () => {
  const { page, press, sees, saved } = await write(1);
  await press('tea');
  await press('다 썼어요');
  await press('다음');
  await sees('오늘 수업은 어땠어요?');
  await press('어려웠어요');
  assert.equal((await saved()).days[1].feel, 'hard');
  assert.equal(await page.getByRole('button', { name: '어려웠어요', pressed: true }).count(), 1);
  await press('알맞았어요');
  await press('홈으로');
  await press('설정');
  await press('사용 기록 복사하기');
  await sees('복사했어요');
  assert.match(await page.evaluate(() => window.copied), /1일차 .*알맞았어요/);
});

test('한마디도 못 한 날에도 탓하지 않고 다음에 할 것을 알려 준다', async () => {
  const state = at(learned(0), 1, (now) => now.step === 'write');
  state.lessons[1].said = 0;
  const { press, sees } = await write(1, { state });
  await press('tea');
  await press('다 썼어요');
  await press('다음');
  await sees('오늘은 눈으로 익혔어요. 다음 복습 때 소리 내어 말해 봐요.');
});

for (const size of [...SIZES, [344, 400], [475, 394]]) { // 뒤의 둘은 키보드가 올라온 크기
  test(`쓰는 화면이 옆으로 넘치지 않고, 빈칸과 버튼이 함께 보인다 (${size.join('x')})`, async () => {
    for (const n of [1, 4, 5]) {
      const { blank, box, press, sees, fits, inside } = await write(n, { size });
      await blank.click();
      await blank.fill('musik');
      await fits(`${n}일차 쓰기`);
      const { y, height } = await box(blank);
      const button = await box(blank.page().getByRole('button', { name: '다 썼어요' }));
      assert.ok(y >= 0 && (size[0] >= 800 || y + height <= button.y), `빈칸 ${y}~${y + height}, 버튼 ${button.y}`);
      await inside('다 썼어요');
      await press('다 썼어요');
      await sees('이렇게 쓰려고 했나요?');
      await fits(`${n}일차 물어보기`);
      await inside('네, 고칠게요');
      await press('네, 고칠게요');
      await sees('내가 쓴 문장');
      await fits(`${n}일차 다 쓴 뒤`);
      await inside('다음');
    }
  });
}

for (const size of SIZES) {
  test(`모아 보기와 마침 화면이 화면에 맞고 큰 버튼이 보인다 (${size.join('x')})`, async () => {
    const { page, box, press, sees, fits, inside } = await reach(5, 'bones', { size });
    await fits('모아 보기');
    await inside('다음');
    await press('다음');
    await sees('1단원을 모두 마쳤어요');
    await fits('5일차 마침');
    await inside('홈으로');
    for (const el of await page.locator('.part').all()) assert.ok((await box(el)).height < 50, '고르는 말이 두 줄로 꺾임');
    for (const n of [1, 4]) {
      const w = await write(n, { size });
      await w.press(dayOf(n).write.frames[0].ideas[0]);
      await w.press('다 썼어요');
      await w.press('다음');
      await w.sees(`${n}일차 수업을 마쳤어요`);
      await w.fits(`${n}일차 마침`);
      await w.inside('홈으로');
    }
  });
}
});
