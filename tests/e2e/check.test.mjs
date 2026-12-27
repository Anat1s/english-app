// 1분 실력 확인 (Playwright 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FIRST, SIZES, fresh, launch } from './world.mjs';
import { SENTENCES } from '../../js/data/check.js';

let world;
before(async () => { world = await launch(); });
after(() => world.close());

const first = () => ({ ...fresh(), level: null });
async function check(more = {}) {
  const w = await world.open({ state: first(), ...more });
  // 문장 하나에 대답함. how: O 앎, X 모름, W 틀린 뜻을 고름
  const answer = async (i, how, read = true) => {
    await w.sees(SENTENCES[i].en);
    await w.press(read ? '읽을 수 있어요' : '읽기 어려워요');
    await w.press({ O: SENTENCES[i].ko, X: '모르겠어요', W: SENTENCES[i].wrong[0] }[how]);
  };
  return { ...w, answer };
}

describe('실력 확인', { concurrency: 4 }, () => {
test('읽을 수 있는지 묻고 뜻을 고르게 한 뒤, 두 번 연달아 모르면 시작할 단원을 알려 준다', async () => {
  const { page, press, sees, answer, saved, errors } = await check();
  await sees('1분 실력 확인');
  await press('시작하기');
  await sees('이 문장을 읽을 수 있어요?');
  assert.equal(await page.getByText('모르겠어요').count(), 0, '한 번에 하나씩 물음');
  await answer(0, 'O');
  await answer(1, 'W');
  await answer(2, 'X');
  await sees('1단원부터 하면 딱 좋아요');
  const { level, prefs } = await saved();
  assert.deepEqual(level, { date: FIRST, unit: 1, hangul: false, answers: [{ id: 0, read: true, known: true }, { id: 1, read: true, known: false }, { id: 2, read: true, known: false }] });
  assert.equal(prefs.hangul, false);
  await press('첫 수업 보러 가기');
  await sees('오늘의 수업');
  await sees('1일차');
  assert.deepEqual(errors, []);
});

test('읽기가 어려우면 한글 발음을 처음부터 켜 두고, 그렇게 했다고 알려 준다', async () => {
  const { press, sees, answer, saved } = await check();
  await press('시작하기');
  await answer(0, 'X', false);
  await answer(1, 'X', false);
  await sees('한글 발음을 처음부터 보여 드릴게요');
  assert.equal((await saved()).prefs.hangul, true);
});

test('2단원 이상이 나와도 아직 1단원뿐이라고 솔직하게 말하고, 1단원을 시작할 수 있다', async () => {
  const { press, sees, answer, saved } = await check();
  await press('시작하기');
  for (let i = 0; i < 4; i++) await answer(i, 'O');
  await answer(4, 'X');
  await answer(5, 'X');
  await sees('3단원이 맞는 실력이에요');
  await sees('아직 1단원만 있어요');
  assert.equal((await saved()).level.unit, 3);
  await press('1단원부터 할게요');
  await sees('좋아하는 것 말하기');
});

test('다 알아도 열두 문장에서 끝난다', async () => {
  const { press, sees, answer, saved } = await check();
  await press('시작하기');
  for (let i = 0; i < SENTENCES.length; i++) await answer(i, 'O');
  await sees('6단원이 맞는 실력이에요');
  assert.equal((await saved()).level.answers.length, 12);
});

test('도중에 그만두어도 첫 단원부터 할 수 있고, 나중에 설정에서 다시 할 수 있다', async () => {
  const { page, press, sees, answer, saved } = await check();
  await press('시작하기');
  await answer(0, 'O');
  await press('첫 단원부터 할게요');
  await sees('오늘의 수업');
  assert.deepEqual((await saved()).level, { date: FIRST, unit: 1 });
  await press('설정');
  await press('실력 확인 다시 하기');
  await press('시작하기');
  await answer(0, 'O');
  await press('그만하기');
  await sees('오늘의 수업');
  assert.deepEqual((await saved()).level, { date: FIRST, unit: 1 }, '그만두면 앞의 결과가 그대로');
  await press('설정');
  await press('실력 확인 다시 하기');
  await press('시작하기');
  await answer(0, 'X');
  await answer(1, 'X');
  await sees('1단원부터 하면 딱 좋아요');
  await press('홈으로');
  await sees('오늘의 수업');
  assert.equal(await page.evaluate(() => history.state), null);
  await press('설정');
  await press('사용 기록 복사하기');
  await sees('복사했어요');
  assert.match(await page.evaluate(() => window.copied), /실력 확인: 1단원부터 \(뜻 XX, 읽기 OO\)/);
});

test('내가 켜 둔 한글 발음은 실력 확인이 끄지 않는다', async () => {
  const state = first();
  state.prefs.hangul = true;
  const { press, sees, answer, saved } = await check({ state });
  await press('시작하기');
  await answer(0, 'X');
  await answer(1, 'X');
  await sees('1단원부터 하면 딱 좋아요');
  assert.equal((await saved()).prefs.hangul, true);
});

for (const size of SIZES) {
  test(`어느 문장에서도 화면이 넘치지 않고 고르는 말이 모두 보인다 (${size.join('x')})`, async () => {
    const { page, press, sees, fits, inside, answer } = await check({ size });
    await fits('처음');
    await inside('시작하기');
    await press('시작하기');
    for (let i = 0; i < SENTENCES.length; i++) {
      await sees(SENTENCES[i].en);
      await fits(`${i} 읽기`);
      await inside('읽을 수 있어요');
      await inside('읽기 어려워요');
      await press('읽을 수 있어요');
      await fits(`${i} 뜻`);
      for (const text of [SENTENCES[i].ko, ...SENTENCES[i].wrong, '모르겠어요']) await inside(text);
      await press(SENTENCES[i].ko);
    }
    await sees('6단원이 맞는 실력이에요');
    await fits('결과');
    await inside('1단원부터 할게요');
    assert.equal(await page.locator('h1').count(), 1);
  });
}
});
