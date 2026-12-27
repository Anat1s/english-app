// 오늘의 문법: 설명과 블록 맞추기 (Playwright 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, at, launch, learned, on } from './world.mjs';
import { dayOf } from '../../js/course.js';
import { slug, written } from '../../js/clip.js';

let world;
before(async () => { world = await launch(); });
after(() => world.close());

const step = (count) => (now) => now.step === 'grammar' && now.at === count;
async function grammar(n, count, more = {}) {
  const w = await world.open({ state: at(learned(n - 1), n, step(count)), date: on(n), ...more });
  await w.press('이어서 하기');
  return { ...w, slots: () => w.page.locator('.slots .word').allTextContents(), tiles: () => w.page.locator('.tiles button').allTextContents() };
}
const { grammar: first } = dayOf(1);

describe('문법', { concurrency: 4 }, () => {
test('설명에는 제목과 짧은 글, 우리말과 영어를 나란히 놓은 그림, 문법 이름이 있다', async () => {
  const { page, press, sees, sounds } = await grammar(1, 0);
  await sees(first.title);
  for (const l of first.lines) await sees(l);
  assert.deepEqual(await page.locator('.compare .chunk').allTextContents(), ['누가저는', '무엇을커피를', '한다좋아해요', '누가I', '한다like', '무엇을coffee']);
  await sees('누가 = 주어');
  await press('듣기');
  assert.equal((await sounds()).at(-1), 'i-like-coffee');
  await press('문장 만들어 보기');
  await sees('3개 중 1번째');
});

test('맞는 블록은 자리에 들어가고, 틀린 블록은 어떤 자리인지 알려 줄 뿐 채우지 않는다', async () => {
  const { page, button, press, sees, slots, sounds, saved } = await grammar(1, 1);
  await sees('저는 음악을 좋아해요.');
  await sees('다음에 올 말을 눌러 보세요');
  assert.deepEqual(await slots(), ['', '', '']);
  await press('music');
  await sees("지금은 '누가' 자리예요");
  assert.deepEqual(await slots(), ['', '', '']);
  await press('I');
  assert.deepEqual(await slots(), ['I', '', '']);
  assert.equal(await button('I').count(), 0);
  await press('music');
  await sees("지금은 '한다' 자리예요");
  await press('like');
  assert.equal(await button('다음').count(), 0);
  await press('music');
  await sees('맞았어요!');
  assert.deepEqual(await slots(), ['I', 'like', 'music']);
  await page.waitForFunction(() => window.sounds.at(-1) === 'i-like-music');
  await press('다음');
  await sees('저는 영화를 봐요.');
  assert.deepEqual((await sounds()).length, 1);
  assert.equal((await saved()).lessons[1].at, 2);
});

test('힌트는 다음 블록 하나를 넣어 준다', async () => {
  const { press, sees, slots } = await grammar(3, 1);
  await press('힌트');
  assert.deepEqual(await slots(), ['Do', '', '', '']);
  for (let i = 0; i < 3; i++) await press('힌트');
  await sees('맞았어요!');
});

test('설명을 다시 보고 돌아와도 맞추던 블록이 그대로 있다', async () => {
  const { press, sees, slots } = await grammar(2, 1);
  await press('I');
  await press('설명 다시 보기');
  await sees(dayOf(2).grammar.title);
  await press('돌아가기');
  assert.deepEqual(await slots(), ['I', '', '']);
});

test('설명을 다시 볼 때는 답이 아니라 설명에 있는 문장을 들려주고, 못 틀었다는 말은 돌아가면 사라진다', async () => {
  const { page, press, sees, sounds } = await grammar(2, 1, { serviceWorkers: 'block' });
  const { compare } = dayOf(2).grammar;
  await press('설명 다시 보기');
  await press('듣기');
  await page.waitForFunction(() => window.players[0]?.ended);
  assert.deepEqual(await sounds(), [slug(written(compare.en, compare.ko.at(-1)[0]))]);
  await press('천천히');
  await press('돌아가기');
  assert.equal(await page.evaluate(() => window.players[0].paused), true, '돌아가면 소리도 멈춤');
  await press('설명 다시 보기');
  await page.route('**/*.mp3', (r) => r.abort());
  await press('천천히');
  await sees('소리를 틀지 못했어요');
  await press('돌아가기');
  await sees('다음에 올 말을 눌러 보세요.');
});

test('모든 블록 맞추기는 순서가 섞여서 나오고, 차례대로 누르면 끝까지 맞는다', async () => {
  for (const n of [1, 2, 3, 4]) {
    const { puzzles } = dayOf(n).grammar;
    const { page, press, sees, tiles, errors } = await grammar(n, 1);
    for (const p of puzzles) {
      await sees(p.ko);
      const right = p.en.map(([text]) => text);
      const shown = (await tiles()).map((t) => t.trim());
      assert.deepEqual([...shown].sort(), [...right].sort());
      assert.notDeepEqual(shown, right, `${p.ko} 처음부터 바른 순서임`);
      for (const text of right) await press(page.locator('.tiles').getByRole('button', { name: text, exact: true }));
      await sees('맞았어요!');
      await page.waitForFunction((name) => window.sounds.at(-1) === name, slug(written(p.en, p.ko)));
      await press('다음');
    }
    await sees('따라 말하기');
    assert.deepEqual(errors, []);
  }
});

for (const size of SIZES) {
  test(`설명과 블록이 화면 안에 다 들어온다 (${size.join('x')})`, async () => {
    for (const n of [1, 2, 3, 4]) {
      const { press, sees, fits, inside } = await grammar(n, 0, { size });
      await fits(`${n}일차 설명`);
      await inside('문장 만들어 보기');
      await press('문장 만들어 보기');
      await press('힌트');
      await fits(`${n}일차 블록`);
      await inside('설명 다시 보기');
      for (let i = 1; i < dayOf(n).grammar.puzzles[0].en.length; i++) await press('힌트');
      await sees('맞았어요!');
      await fits(`${n}일차 맞춘 뒤`);
      await inside('다음');
    }
  });
}
});
