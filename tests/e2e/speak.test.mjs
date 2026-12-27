// 말하기 화면: 단어, 따라 말하기, 뜻만 보고 말하기, 바꿔 말하기 (Playwright 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FIRST, at, away, fresh, hide, launch, learned, loud, on } from './world.mjs';
import { addDays } from '../../js/records.js';

let world;
before(async () => { world = await launch(); });
after(() => world.close());

const step = (name, count = 0) => (now) => now.step === name && now.at === count;
// n일차 수업의 정한 자리에서 이어서 하기를 누름
async function lesson(n, name, count, { state = learned(n - 1), ...more } = {}) {
  const w = await world.open({ state: at(state, n, step(name, count)), date: on(n), ...more });
  await w.press('이어서 하기');
  const line = w.page.locator('[lang=en]').last(); // 말할 문장
  return {
    ...w,
    line,
    marks: () => w.page.locator('mark').allTextContents(),
    dots: () => w.page.locator('.miss').allTextContents(),
    blanks: () => w.page.locator('.blank').count(),
    record: async () => (await w.saved()).lessons[n],
  };
}
const TOMORROW = addDays(FIRST, 1);

describe('말하기', { concurrency: 4 }, () => {
test('새 단어는 단어와 짝을 이어서 들려주고, 짝을 말하면 다음 단어로 간다', async () => {
  const { page, press, sees, sounds, saved } = await lesson(1, 'words', 0);
  await sees('8개 중 1번째');
  await sees('짝으로 익히기');
  await sees('음악을 좋아하다');
  await page.waitForFunction(() => window.sounds.length === 2 && window.players[0].ended);
  assert.deepEqual(await sounds(), ['music', 'like-music']);
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await press('다음');
  await sees('8개 중 2번째');
  await sees('love');
  const { music } = (await saved()).items;
  assert.deepEqual([music.first, music.due, music.said, music.days], [FIRST, TOMORROW, 1, []]);
});

test('다르게 들리면 들린 말을 그대로 보여 주고, 한 번 더 해 보게 한다', async () => {
  const { press, sees, next, marks, dots } = await lesson(1, 'repeat', 0);
  await next({ alts: ['I like museum'] });
  await press('누르고 말하기');
  await sees('이렇게 들렸어요');
  await sees('I like museum');
  await sees('한 번 더');
  assert.deepEqual(await marks(), ['I like']);
  assert.deepEqual(await dots(), ['music.']);
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  assert.deepEqual(await marks(), ['I like music.']);
});

test('두 번 안에 안 되면 다시 들려주고 넘어가게 하며, 내일 복습에 넣는다', async () => {
  const { page, button, press, sees, next, sounds, saved, record } = await lesson(1, 'repeat', 0);
  await page.waitForFunction(() => window.players[0]?.ended);
  await next({ alts: ['a'] }, { alts: ['b'] });
  await press('누르고 말하기');
  await sees('한 번 더');
  await press('누르고 말하기');
  await sees('내일 다시 나와요');
  assert.equal(await button('누르고 말하기').count(), 0);
  await page.waitForFunction(() => window.sounds.length === 2);
  assert.deepEqual(await sounds(), ['i-like-music', 'i-like-music']);
  await press('다음');
  await sees('저는 영화를 정말 좋아해요.');
  const item = (await saved()).items['like-music'];
  assert.deepEqual([item.due, item.said], [TOMORROW, 0]);
  assert.equal((await record()).miss, 1);
});

test('소리를 못 들은 것은 말한 횟수로 세지 않고, 바로 끊기면 저절로 한 번 다시 듣는다', async () => {
  const { press, sees, next, button } = await lesson(1, 'repeat', 0);
  await next({ error: 'no-speech' }); // 두 번째는 저절로 다시 켜져서 잘 들림
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await press('다음');
  for (let i = 0; i < 3; i++) {
    await next({ error: 'no-speech' }, { error: 'no-speech' });
    await press('누르고 말하기');
    await sees('소리를 못 들었어요');
  }
  await next({ alts: ['a'] });
  await press('누르고 말하기');
  await sees('한 번 더');
  assert.equal(await button('누르고 말하기').count(), 1);
});

test('뜻만 보고 말할 때는 영어가 빈칸이고, 알아들은 단어만 나타난다', async () => {
  const { press, sees, next, blanks, marks, page, saved, sounds } = await lesson(1, 'repeat', 3);
  await sees('저는 음악을 좋아해요.');
  assert.equal(await blanks(), 3);
  assert.equal(await page.getByText('music').count(), 0);
  assert.deepEqual(await sounds(), [], '답을 먼저 들려주지 않음');
  await next({ alts: ['I like museum'] });
  await press('누르고 말하기');
  await sees('한 번 더');
  assert.deepEqual(await marks(), ['I like']);
  assert.equal(await blanks(), 1);
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  assert.equal(await blanks(), 0);
  await page.waitForFunction(() => window.sounds.at(-1) === 'i-like-music');
  await press('다음');
  assert.equal((await saved()).items['like-music'].said, 2);
});

test('힌트는 첫 단어, 절반, 전체로 나오고, 전체를 본 문장은 말해도 내일 다시 나온다', async () => {
  const { button, press, sees, blanks, record, saved } = await lesson(4, 'repeat', 3);
  await sees('이름이 뭐예요?');
  assert.equal(await blanks(), 3);
  await press('힌트');
  await sees("What's");
  assert.equal(await blanks(), 2);
  await press('힌트');
  assert.equal(await blanks(), 1);
  await press('다 보기');
  assert.equal(await blanks(), 0);
  assert.equal(await button('천천히').count(), 1);
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await press('다음');
  const now = await record();
  assert.deepEqual([now.hint, now.miss], [1, 1]);
  assert.equal((await saved()).items['whats-your-name'].due, addDays(FIRST, 4));
});

test('바꿔 말하기는 문장 틀을 보여 주고 바뀐 자리만 비워 둔다', async () => {
  const { page, press, sees, line, blanks, saved } = await lesson(2, 'swap', 0);
  await sees('저는 잘 지내요.');
  await sees('How are you?');
  assert.match(await line.textContent(), /^\s*I'm/);
  assert.equal(await blanks(), 1);
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  assert.deepEqual(await page.locator('mark').allTextContents(), ["I'm good."]);
  await press('다음');
  assert.equal((await saved()).items['im-good'], undefined, '잘 말한 바꿔 말하기는 복습에 넣지 않음');
});

test('내 이름처럼 내 말로 바꿔 넣는 자리는 무엇이든 되고, 말한 이름은 기록에 남지 않는다', async () => {
  const { press, sees, next, dots, saved } = await lesson(4, 'repeat', 1);
  await sees('내 이름을 넣어');
  await next({ alts: ['my name is Hong'] });
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  assert.deepEqual(await dots(), []);
  await press('다음');
  assert.doesNotMatch(JSON.stringify(await saved()), /Hong/);
});

test('한글 발음은 누르기 전에는 안 보이고, 다음 화면에서는 다시 숨는다', async () => {
  const { page, press, sees } = await lesson(1, 'repeat', 0);
  assert.equal(await page.getByText('아이 라익 뮤직').count(), 0);
  await press('한글 발음 보기');
  await sees('아이 라익 뮤직');
  await press('지금은 말 못 해요');
  await sees('저는 영화를 정말 좋아해요.');
  assert.equal(await page.getByText('아이 러브 무비즈').count(), 0);
});

test('설정에서 고르면 한글 발음이 처음부터 보이지만, 뜻만 보고 말할 때는 답이라서 숨긴다', async () => {
  const state = learned(0);
  state.prefs.hangul = true;
  const one = await lesson(1, 'repeat', 0, { state });
  await one.sees('아이 라익 뮤직');
  const two = await lesson(1, 'repeat', 3, { state: fresh({ prefs: { hangul: true, mode: null } }) });
  await two.sees('저는 음악을 좋아해요.');
  assert.equal(await two.page.getByText('아이 라익 뮤직').count(), 0);
  await two.press('누르고 말하기');
  await two.sees('아이 라익 뮤직');
});

test('지금은 말 못 해요: 보이는 문장은 바로 넘어가고, 숨은 문장은 한 번 보여 준 뒤 넘어간다', async () => {
  const { press, sees, saved, record } = await lesson(1, 'repeat', 2);
  await press('지금은 말 못 해요');
  await sees('저는 음악을 좋아해요.');
  await press('지금은 말 못 해요');
  await sees('I like music.');
  await sees('다음에 다시 나와요');
  await press('다음');
  await sees('저는 영화를 정말 좋아해요.');
  const { items } = await saved();
  assert.deepEqual([items['like-music'].skip, items['drink-coffee'].skip], [true, true]);
  assert.equal((await record()).skip, 2);
});

test('인터넷이 없으면 녹음해서 원래 소리와 내 소리를 번갈아 듣고, 스스로 고른다', async () => {
  const { context, page, press, sees, sounds, saved, button } = await lesson(1, 'repeat', 0);
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  await page.waitForFunction(() => window.players[0]?.ended);
  await context.setOffline(true);
  await press('누르고 말하기');
  await sees('녹음하고 있어요');
  await page.waitForTimeout(1200); // 가짜 마이크는 1초마다 '삐' 소리를 냄
  await press('다 말했어요');
  await sees('원래 소리예요');
  await sees('내 소리예요');
  await sees('비슷하게 들렸나요?');
  assert.deepEqual((await sounds()).slice(-2), ['i-like-music', '내 소리']);
  await press('다시');
  await sees('녹음하고 있어요');
  await page.waitForTimeout(1200);
  await press('다 말했어요');
  await sees('비슷하게 들렸나요?');
  assert.equal(await page.evaluate(() => window.kept.size), 1, '앞의 녹음은 지움');
  await press('내 소리');
  await sees('내 소리예요');
  await press('됐어요');
  await sees('저는 영화를 정말 좋아해요.');
  assert.equal(await page.evaluate(() => window.kept.size), 0, '화면을 떠나면 녹음이 남지 않음');
  assert.equal((await saved()).items['like-music'].said, 1);
  assert.equal(await button('누르고 말하기').count(), 1);
});

test('숨은 문장을 녹음하면 견주어 들을 때 문장이 나타난다', async () => {
  const { page, press, sees, blanks, saved } = await lesson(1, 'repeat', 3, { state: fresh({ prefs: { hangul: false, mode: 'record' } }) });
  assert.equal(await blanks(), 3);
  await press('누르고 말하기');
  await sees('녹음하고 있어요');
  assert.equal(await blanks(), 3);
  await page.waitForTimeout(1200);
  await press('다 말했어요');
  await sees('비슷하게 들렸나요?');
  assert.equal(await blanks(), 0);
  await press('됐어요');
  await sees('저는 영화를 정말 좋아해요.');
  assert.equal((await saved()).log.at(-1).way, 'record');
});

test('소리가 거의 안 들어온 녹음은 알려 주고, 두 번째에는 그대로 견주어 듣는다', async () => {
  const { page, press, sees, sounds } = await lesson(1, 'repeat', 0, { state: fresh({ prefs: { hangul: false, mode: 'record' } }) });
  await page.waitForFunction(() => window.players[0]?.ended);
  await page.evaluate(() => { AnalyserNode.prototype.getFloatTimeDomainData = (wave) => wave.fill(0); });
  await press('누르고 말하기');
  await press('다 말했어요');
  await sees('아주 작게 들어왔어요');
  assert.equal((await sounds()).length, 1);
  await press('누르고 말하기');
  await press('다 말했어요');
  await sees('비슷하게 들렸나요?');
});

test('받아쓰다가 인터넷이 끊기거나 받아쓰기만 막혀 있으면 녹음으로 바꾼다', async () => {
  for (const error of ['network', 'not-allowed']) {
    const { press, sees, next } = await lesson(1, 'repeat', 0);
    await next({ error });
    await press('누르고 말하기');
    await sees('녹음으로 바꿨어요');
    await press('누르고 말하기');
    await sees('녹음하고 있어요');
  }
});

test('마이크가 막히면 푸는 방법을 알려 주고, 돌아가서 말 없이도 수업을 이어 갈 수 있다', async () => {
  const { context, press, next, sees, button } = await lesson(1, 'repeat', 0);
  await context.clearPermissions();
  await next({ error: 'not-allowed' });
  await press('누르고 말하기');
  await sees('마이크가 막혀 있어요');
  await context.grantPermissions(['microphone']);
  await press('다시 해 보기');
  await sees('잘 들렸어요!');
  await press('다음');
  await context.clearPermissions();
  await next({ error: 'not-allowed' });
  await press('누르고 말하기');
  await press('돌아가기');
  await press('지금은 말 못 해요');
  await sees('저는 커피를 마셔요.');
  assert.equal(await button('누르고 말하기').count(), 1);
});

test('폰이 대답하지 않아도 13초 안에 버튼이 돌아오고, 두 번 그러면 녹음으로 바꾼다', async () => {
  const { page, button, press, next, sees } = await lesson(1, 'repeat', 0);
  await next({ hang: true }, { hang: true });
  await page.clock.install();
  await page.clock.resume();
  await press('누르고 말하기');
  await sees('듣고 있어요');
  await page.clock.fastForward(8100);
  await sees('받아쓰는 중이에요');
  await page.clock.fastForward(3600);
  await sees('대답하지 않았어요');
  assert.equal(await button('누르고 말하기').count(), 1);
  await press('누르고 말하기');
  await sees('듣고 있어요');
  await page.clock.fastForward(8100);
  await page.clock.fastForward(3600);
  await sees('녹음으로 바꿨어요');
});

test('소리를 듣다가 말하기를 누르면 소리가 먼저 멈춘다', async () => {
  const { page, press, next } = await lesson(1, 'repeat', 0);
  await next({ hang: true });
  await press('천천히');
  await page.waitForFunction(() => window.players.length && !window.players[0].paused);
  await press('누르고 말하기');
  assert.equal(await page.evaluate(() => window.players.every((p) => p.paused)), true);
});

test('듣는 동안 누른 버튼이 표시되고, 소리를 못 틀면 까닭을 알려 준다', async () => {
  const { page, press, sees } = await lesson(1, 'repeat', 0, { serviceWorkers: 'block' });
  await press('천천히');
  await page.locator('.playing', { hasText: '천천히' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.playing'));
  await page.route('**/*.mp3', (r) => r.abort());
  await press('듣기');
  await sees('소리를 틀지 못했어요');
});

test('버튼을 실수로 두 번 눌러도 한 번 누른 것과 같다', async () => {
  const { page, button, sees } = await lesson(1, 'repeat', 0);
  // 안드로이드 크롬은 빨리 두 번 눌러도 몇 번째 누름인지 알려 주지 않을 수 있음
  await page.addInitScript(() => Object.defineProperty(UIEvent.prototype, 'detail', { get: () => 1 }));
  await page.reload();
  await sees('저는 음악을 좋아해요.');
  await button('누르고 말하기').dblclick();
  await sees('잘 들렸어요!');
  await page.waitForTimeout(400);
  await button('다음').dblclick();
  await sees('저는 영화를 정말 좋아해요.');
  await page.waitForTimeout(100);
  assert.equal(await button('누르고 말하기').count(), 1, '마이크가 저절로 켜지지 않음');
});

test('다른 앱에 다녀오면 소리와 마이크가 꺼지고, 하던 곳에서 이어진다', async () => {
  const { page, press, sees, next, button } = await lesson(1, 'repeat', 0);
  await press('천천히');
  await page.locator('.playing').waitFor();
  await away(page);
  assert.equal(await page.evaluate(() => window.players.every((p) => p.paused)), true);
  await page.waitForFunction(() => !document.querySelector('.playing'), null, { timeout: 500 });
  await next({ alts: ['늦게 온 말'], after: 3000 });
  await press('누르고 말하기');
  await sees('듣고 있어요');
  await away(page);
  await sees('소리를 못 들었어요');
  assert.equal(await button('누르고 말하기').count(), 1);
});

const RECORD = { state: fresh({ prefs: { hangul: false, mode: 'record' } }) };

test('녹음하다가 앱을 벗어나도 밖에서 소리가 나지 않고, 돌아와서 들어 볼 수 있다', async () => {
  const { page, press, sees, sounds } = await lesson(1, 'repeat', 3, RECORD);
  await loud(page);
  await press('누르고 말하기');
  await sees('녹음하고 있어요');
  await hide(page, true);
  await sees('비슷하게 들렸나요?');
  await page.waitForTimeout(300);
  assert.deepEqual(await sounds(), []);
  await hide(page, false);
  await press('내 소리');
  await sees('내 소리예요');
});

test('마이크가 켜지기 전에 멈추면 아무 일도 없던 것으로 하고, 늦게 켜져도 듣지 않는다', async () => {
  const { page, press, sees, next, button, saved } = await lesson(1, 'repeat', 0);
  await next({ alts: ['늦게 온 말'], wait: 1500 });
  await press('누르고 말하기');
  await sees('마이크를 켜는 중이에요');
  await press('멈추기');
  await sees('듣고, 버튼을 한 번 누른 다음 따라 말해 보세요.');
  await page.waitForTimeout(1600);
  assert.equal(await button('누르고 말하기').count(), 1);
  assert.deepEqual((await saved()).log, []);
});

test('말하다가 수업을 닫은 것은 폰이 대답하지 않은 것으로 세지 않는다', async () => {
  const { page, press, next, sees, saved } = await lesson(1, 'repeat', 0);
  await page.clock.install();
  await page.clock.resume();
  for (let i = 0; i < 2; i++) {
    await next({ hang: true });
    await press('누르고 말하기');
    await sees('듣고 있어요');
    await press('수업 닫기');
    await page.clock.fastForward(3600);
    await press('이어서 하기');
  }
  assert.deepEqual((await saved()).log, []);
  await next({ hang: true });
  await press('누르고 말하기');
  await sees('듣고 있어요');
});

test("소리를 못 들은 뒤에 '지금은 말 못 해요'를 누르면, 눈으로 읽어 보라고 알려 준다", async () => {
  const { press, sees, next } = await lesson(1, 'repeat', 3);
  await next({ error: 'no-speech' }, { error: 'no-speech' });
  await press('누르고 말하기');
  await sees('소리를 못 들었어요');
  await press('지금은 말 못 해요');
  await sees('눈으로 한 번 읽어 보세요.');
});

test('숨은 문장을 녹음해서 이미 봤으면, 지금은 말 못 해요를 눌렀을 때 바로 넘어간다', async () => {
  const { page, press, sees } = await lesson(1, 'repeat', 3, RECORD);
  await loud(page);
  await press('누르고 말하기');
  await press('다 말했어요');
  await sees('비슷하게 들렸나요?');
  await press('지금은 말 못 해요');
  await sees('저는 영화를 정말 좋아해요.');
});

test('숨은 문장도 알아들으면 형광펜이 그어지고, 바른 소리를 못 틀어도 잘 들렸다는 말이 남는다', async () => {
  const { page, press, sees } = await lesson(1, 'repeat', 3, { serviceWorkers: 'block' });
  await press('누르고 말하기');
  await page.locator('.fresh mark').waitFor();
  await page.waitForFunction(() => window.players[0]?.ended && !document.querySelector('.fresh')); // 다시 그려도 또 움직이지 않음
  await press('다음');
  await page.route('**/*.mp3', (r) => r.abort());
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await page.waitForFunction(() => window.players[0].error);
  await page.waitForTimeout(100);
  assert.equal(await page.getByText('소리를 틀지 못했어요').count(), 0);
});

test('잘 말한 뒤 다음을 누르기 전에 앱이 꺼지면 그 문장부터 다시 하고, 두 번 세지 않는다', async () => {
  const { page, press, sees, record } = await lesson(1, 'repeat', 0);
  const before = (await record()).said;
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await page.reload();
  await sees('저는 음악을 좋아해요.');
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await press('다음');
  await sees('저는 영화를 정말 좋아해요.');
  assert.equal((await record()).said, before + 1);
});

for (const size of [[344, 720], [475, 694], [700, 900], [900, 980]]) {
  test(`말하는 동안 문장과 큰 버튼의 자리가 움직이지 않는다 (${size.join('x')})`, async () => {
    for (const [name, count] of [['repeat', 0], ['repeat', 3], ['words', 1]]) {
      const { page, box, press, next, sees, inside, fits, button } = await lesson(1, name, count, { size });
      const spot = async () => {
        const [text, big] = [await box(page.locator('h1')), await box(page.locator('.big'))];
        return [Math.round(text.y), Math.round(big.y), Math.round(big.height)];
      };
      const idle = await spot();
      const where = `${name} ${count}`;
      await inside('누르고 말하기');
      await inside('지금은 말 못 해요');
      await fits(where);
      await next({ alts: ['I like copy and something very very long that I did not say'], after: 300 }, { alts: ['I like copy and something very very long that I did not say'] });
      await press('누르고 말하기');
      await button('다 말했어요').waitFor();
      assert.deepEqual(await spot(), idle, `${where}: 듣는 중`);
      await sees('이렇게 들렸어요');
      assert.deepEqual(await spot(), idle, `${where}: 다르게 들린 뒤`);
      await fits(where);
      await press('누르고 말하기');
      await button('다음').waitFor();
      assert.deepEqual(await spot(), idle, `${where}: 두 번째 뒤`);
      await inside('다음');
    }
  });
}

test('펼친 화면에서는 문장이 왼쪽, 버튼이 오른쪽에 있다', async () => {
  const { page, box, button } = await lesson(1, 'repeat', 0, { size: [900, 980] });
  const sentence = await box(page.locator('h1'));
  const mic = await box(button('누르고 말하기'));
  assert.ok(sentence.x + sentence.width <= mic.x, `${sentence.x + sentence.width} <= ${mic.x}`);
});
});
