// 미니 대화와 긴 대화 (Playwright 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FIRST, SIZES, at, hide, launch, learned, loud, on } from './world.mjs';
import { dayOf } from '../../js/course.js';
import { addDays } from '../../js/records.js';
import { slug } from '../../js/clip.js';

let world;
before(async () => { world = await launch(); });
after(() => world.close());

const turn = (count) => (now) => now.step === 'talk' && now.at === count;
async function talk(n, count, more = {}) {
  const w = await world.open({ state: at(learned(n - 1), n, turn(count)), date: on(n), ...more });
  await w.press('이어서 하기');
  return {
    ...w,
    theirs: () => w.page.locator('.theirs > [lang=en]').allTextContents(),
    mine: () => w.page.locator('.mine > [lang=en]').allTextContents(),
    // 가장 새 말이 화면에 다 보이는지
    newest: async () => {
      const area = await w.box(w.page.locator('.scroll'));
      const last = await w.box(w.page.locator('.scroll .mine, .scroll .theirs').last());
      assert.ok(last.y >= area.y - 1 && last.y + last.height <= area.y + area.height + 1, `새 말이 가려짐: ${JSON.stringify([area, last])}`);
    },
  };
}

describe('대화', { concurrency: 4 }, () => {
test('앱이 먼저 말하고, 뜻은 누를 때만 보이며, 안 배운 말에는 뜻이 붙어 있다', async () => {
  const { page, press, sees, theirs, sounds } = await talk(1, 0);
  await sees('카페에서 처음 만난 사람과 이야기해요.');
  assert.deepEqual(await theirs(), ['Hi! I like books. What do you like?']);
  await page.waitForFunction(() => window.players[0]?.ended);
  assert.deepEqual(await sounds(), ['hi-i-like-books-what-do-you-like']);
  await sees('뭐 ~하세요');
  assert.equal(await page.getByText('저는 책을 좋아해요').count(), 0);
  await press('뜻 보기');
  await sees('안녕하세요! 저는 책을 좋아해요. 뭐 좋아하세요?');
  await press('다시 듣기');
  await page.waitForFunction(() => window.sounds.length === 2);
  await sees('내 차례');
  await sees('음악을 좋아한다고 말해 보세요.');
});

test('내 말이 통하면 내 말풍선에 남고, 누르지 않아도 앱이 이어서 말한다', async () => {
  const { page, press, sees, theirs, mine, sounds, newest, saved } = await talk(1, 0);
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await sees('Nice! Do you like movies?');
  assert.deepEqual(await mine().then((m) => m.slice(0, 1)), ['I like music.']);
  assert.equal((await theirs()).length, 2);
  await page.waitForFunction(() => window.sounds.at(-1) === 'nice-do-you-like-movies');
  assert.ok(!(await sounds()).includes('i-like-music'), '내가 한 말을 다시 틀어 대화를 끊지 않음');
  await sees('나는 영화를 정말 좋아한다고 말해 보세요.');
  await newest();
  const { lessons, items } = await saved();
  assert.equal(lessons[1].at, 1);
  assert.equal(items['like-music'].said, 3);
});

test('다르게 대답해도 통하는 말이면 말한 그대로 남는다', async () => {
  const { press, sees, next, mine } = await talk(1, 2);
  await next({ alts: ['I love coffee'] });
  await press('누르고 말하기');
  await sees('알아들었어요!');
  assert.deepEqual((await mine()).at(-1), 'I love coffee.');
});

test('내 이름은 말한 대로 말풍선에 남지만, 복사하는 사용 기록에는 들어가지 않는다', async () => {
  const { page, press, sees, next, mine, saved } = await talk(4, 2);
  await sees('내 이름을 말해 보세요.');
  await next({ alts: ["I'm Hong"] });
  await press('누르고 말하기');
  await sees('Nice to meet you! I love Korean food.');
  assert.deepEqual((await mine()).at(-2), "I'm Hong.");
  assert.doesNotMatch(JSON.stringify((await saved()).log), /Hong/);
  await press('수업 닫기');
  await press('설정');
  await press('사용 기록 복사하기');
  await sees('복사했어요');
  assert.doesNotMatch(await page.evaluate(() => window.copied), /Hong/);
});

test('두 번 안에 안 되면 예문을 들려주고, 다음을 누르면 대화가 이어지며 내일 다시 나온다', async () => {
  const { page, press, sees, next, mine, button, saved } = await talk(1, 0);
  await next({ alts: ['a'] }, { alts: ['b'] });
  await press('누르고 말하기');
  await sees('한 번 더');
  await press('누르고 말하기');
  await page.waitForFunction(() => window.sounds.at(-1) === 'i-like-music');
  assert.deepEqual(await mine(), ['I like music.']);
  await page.waitForTimeout(1200);
  assert.equal(await button('다음').count(), 1, '저절로 넘어가지 않음');
  await press('다음');
  await sees('Nice! Do you like movies?');
  const { lessons, items } = await saved();
  assert.deepEqual(lessons[1].stuck, ['like-music']);
  assert.equal(items['like-music'].due, addDays(FIRST, 1));
});

test('힌트를 누르면 말할 문장이 차례로 나온다', async () => {
  const { page, press, sees, mine } = await talk(2, 1);
  assert.equal(await page.locator('.mine .blank').count(), 4);
  await press('힌트');
  assert.match((await mine()).at(-1), /^Nice/);
  await press('힌트');
  await press('다 보기');
  assert.equal((await mine()).at(-1), 'Nice to meet you.');
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
});

test('앱의 마지막 말 뒤에는 다음을 눌러 한 줄 쓰기로 간다', async () => {
  const { button, press, sees, theirs } = await talk(1, 3);
  assert.equal((await theirs()).at(-1), 'Nice! I love coffee.');
  assert.equal(await button('누르고 말하기').count(), 0);
  await press('다음');
  await sees('한 줄 쓰기');
});

test('대화 도중에 닫았다 열면 앞에서 나눈 말이 그대로 있다', async () => {
  const { page, press, next, sees, mine, theirs, newest } = await talk(1, 0);
  await next({ alts: ['I love music'] });
  await press('누르고 말하기');
  await sees('Nice! Do you like movies?');
  await page.reload();
  await sees('Nice! Do you like movies?');
  assert.equal((await mine())[0], 'I love music.');
  assert.equal((await theirs()).length, 2);
  await newest();
});

test('받아쓰기가 끊겨 녹음으로 마친 말에는, 앞에서 다르게 들린 말이 남지 않는다', async () => {
  const { page, press, sees, next, mine } = await talk(4, 2);
  await loud(page);
  await next({ alts: ['My dog'] }, { error: 'network' });
  await press('누르고 말하기');
  await sees('한 번 더');
  await press('누르고 말하기');
  await sees('녹음으로 바꿨어요');
  await press('누르고 말하기');
  await press('다 말했어요');
  await sees('비슷하게 들렸나요?');
  assert.equal(await page.locator('.mine mark').count(), 0);
  await press('됐어요');
  await sees('Nice to meet you! I love Korean food.');
  assert.equal((await mine()).at(-2), 'My name is Mina.');
});

test('앱의 말을 못 틀었어도, 그다음에 할 일의 안내는 가리지 않는다', async () => {
  const { page, press, next } = await talk(1, 0, { serviceWorkers: 'block' });
  await page.waitForFunction(() => window.players[0]?.ended);
  await page.route('**/*.mp3', (r) => r.abort());
  const note = (text) => page.locator('.note', { hasText: text }).waitFor();
  await press('다시 듣기');
  await note('소리를 틀지 못했어요');
  await next({ error: 'no-speech' }, { error: 'no-speech' });
  await press('누르고 말하기');
  await note('소리를 못 들었어요');
});

test('말이 통한 뒤 바로 앱을 벗어나면, 밖에서 앱이 혼자 말하지 않는다', async () => {
  const { page, press, sees, sounds } = await talk(1, 0);
  await press('누르고 말하기');
  await sees('잘 들렸어요!');
  await hide(page, true);
  await sees('Nice! Do you like movies?');
  await page.waitForTimeout(300);
  assert.ok(!(await sounds()).includes('nice-do-you-like-movies'));
  await hide(page, false);
  await press('다시 듣기');
  await page.waitForFunction(() => window.sounds.at(-1) === 'nice-do-you-like-movies');
});

test('위로 올려 앞의 말을 보는 동안에는 저절로 내려가지 않고, 새 말이 나오면 따라간다', async () => {
  const w = await talk(5, 4, { size: [475, 694] });
  const { page, press, sees, newest } = w;
  const scroll = page.locator('.scroll');
  assert.ok(await scroll.evaluate((el) => el.scrollHeight > el.clientHeight));
  await scroll.evaluate((el) => { el.scrollTop = -9999; });
  const top = async () => (await w.box(page.locator('.scroll h1'))).y;
  const before = await top();
  await press('힌트');
  assert.equal(await top(), before);
  await press('누르고 말하기');
  await sees('여행을 많이 하는지 물어보세요.');
  await newest();
});

test('폰을 접거나 펴도, 글꼴이 늦게 와도 새 말이 가려지지 않는다', async () => {
  const { page, newest } = await talk(5, 5, { size: [900, 980] });
  await newest();
  await page.setViewportSize({ width: 344, height: 720 });
  await newest();
  await page.evaluate(() => { for (const el of document.querySelectorAll('.theirs')) el.style.fontSize = '30px'; }); // 글자 폭이 달라져 줄이 늘어남
  await newest();
});

for (const size of SIZES) {
  test(`긴 대화를 끝까지 해도 화면이 넘치지 않고 새 말이 늘 보인다 (${size.join('x')})`, async () => {
    const { page, button, box, press, sees, fits, inside, newest, errors } = await talk(5, 0, { size });
    const { lines } = dayOf(5).talk;
    let place = null;
    for (const [i, l] of lines.entries()) {
      if (l.app) { await page.locator('.theirs', { hasText: l.app }).first().waitFor(); continue; }
      await sees(l.cue);
      await newest();
      await fits(l.cue);
      await inside('누르고 말하기');
      await inside('지금은 말 못 해요');
      const now = Math.round((await box(button('누르고 말하기'))).y);
      place ??= now;
      assert.equal(now, place, `${l.cue}: 큰 버튼이 움직임`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, '화면 전체는 움직이지 않음');
      await press('누르고 말하기');
      await page.waitForFunction((name) => window.sounds.at(-1) === name, slug(lines[i + 1].app));
    }
    await press('다음');
    await sees('한 줄 쓰기');
    assert.deepEqual(errors, []);
  });
}
});
