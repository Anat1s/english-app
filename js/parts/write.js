// 한 줄 쓰기: 문장 틀의 빈칸을 영어로 채워 내 문장을 하나 만듦
import { clip } from '../clip.js';
import { createPlayer, stopAudio } from '../audio.js';
import { hasSound } from '../course.js';
import { readLine } from '../write.js';
import { LISTEN, NO_SOUND, soundButtons } from '../sentence.js';
import { button, esc } from '../ui.js';

const WHY = {
  empty: '빈칸에 들어갈 말을 써 주세요. 위에 있는 말을 눌러도 돼요.',
  korean: '영어로 써 주세요. 키보드에서 한글을 영어로 바꾸면 돼요.',
  sentence: '빈칸에 들어갈 말만 써 주세요.',
};

export default function write({ now, next, render }) {
  const { ko, frames } = now.day.write;
  const player = createPlayer(render);
  let pick = 0; // 고른 틀
  let typed = '';
  let why = null; // 아직 문장이 안 되는 까닭
  let asked = null; // 철자를 물어보는 중 (write.js 의 readLine)
  let line = null; // 다 쓴 문장
  let quiet = false; // 소리를 틀지 못했음

  async function hear(name) {
    quiet = false;
    const how = await player.play(name, clip(line, name === 'slow'));
    if (how === 'next') return;
    quiet = how === 'fail';
    render();
  }
  function finish(text) {
    asked = null;
    line = text;
    typed = text.slice(frames[pick].en.indexOf('___')).replace(/[.?]$/, ''); // 다시 쓸 때는 고친 말에서 시작
    render();
    if (hasSound(line)) hear('hear');
  }

  function note() {
    if (quiet) return NO_SOUND;
    if (line) return '소리 내어 한 번 읽어 보세요.';
    return asked ? '이렇게 쓰려고 했나요?' : WHY[why] ?? '';
  }

  const blank = () => {
    const [front, end] = frames[pick].en.split('___');
    return `
      <form class="fill" data-submit="done" lang="en"><span>${esc(front.trim())}</span>
        <span class="field"><input id="blank" type="text" inputmode="email" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false"
          enterkeyhint="done" maxlength="60" aria-label="빈칸에 들어갈 말" value="${esc(typed)}">${esc(end)}</span></form>`;
  };
  const chips = (act, list, on) => `<div class="chips ${act}s">${list.map((text, i) => button(act, text, { kind: 'chip', attrs: `lang="en" data-id="${i}" ${on === undefined ? '' : `aria-pressed="${i === on}"`}` })).join('')}</div>`;

  return {
    name: 'write',
    act: {
      frame(el) { pick = Number(el.dataset.id); typed = ''; why = null; render(); },
      idea(el) { typed = frames[pick].ideas[el.dataset.id]; why = null; render(); },
      done() {
        const got = readLine(frames[pick].en, typed);
        why = got.why;
        if (!why && !got.fixes.length) { finish(got.text); return; }
        if (!why) asked = got;
        render();
        if (why) document.getElementById('blank').focus();
      },
      fix: () => finish(asked.better),
      leave: () => finish(asked.text),
      again() { stopAudio(); quiet = false; line = null; render(); },
      hear: () => hear('hear'),
      slow: () => hear('slow'),
      next: () => next({ line }),
    },
    input(el) { typed = el.value; },
    say: note,
    main() {
      if (line) return `<p class="label">내가 쓴 문장</p><h1 class="en" lang="en" tabindex="-1">${esc(line)}</h1>`;
      if (asked) return `<p class="label">내가 쓴 문장</p><p class="en" lang="en">${esc(asked.text)}</p>`;
      return `
        <h1 tabindex="-1">${esc(ko)}</h1>
        ${frames.length > 1 ? chips('frame', frames.map((f) => f.en), pick) : ''}
        ${blank()}
        <p class="label">이런 말을 넣어도 돼요</p>
        ${chips('idea', frames[pick].ideas)}`;
    },
    side() {
      const text = `<div class="note"><p>${esc(note())}</p>${asked ? asked.fixes.map(({ from, to }) => `<p class="fix" lang="en">${esc(from)} → <b>${esc(to)}</b></p>`).join('') : ''}</div>`;
      if (line) return `${text}${hasSound(line) ? soundButtons(LISTEN, { now: player.now }) : ''}${button('next', '다음', { kind: 'big', pic: 'next' })}<div class="slot">${button('again', '다시 쓰기', { kind: 'text' })}</div>`;
      if (asked) return `${text}${button('fix', '네, 고칠게요', { kind: 'big' })}${button('leave', '아니요, 그대로 둘게요')}`;
      return `${text}${button('done', '다 썼어요', { kind: 'big' })}`;
    },
  };
}
