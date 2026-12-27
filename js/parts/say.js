// 단어, 따라 말하기, 뜻만 보고 말하기, 바꿔 말하기: 말할 것 하나를 크게 보여 줌
import { clip } from '../clip.js';
import { createPlayer } from '../audio.js';
import { wordOf } from '../course.js';
import { createSpeak } from '../speak.js';
import { load } from '../store.js';
import { button, esc } from '../ui.js';

const LEAD = {
  word: '듣고, 버튼을 한 번 누른 다음 짝을 따라 말해 보세요.',
  say: '듣고, 버튼을 한 번 누른 다음 따라 말해 보세요.',
  recall: '뜻만 보고 영어로 말해 보세요.',
  swap: '빈칸을 채워 문장을 통째로 말해 보세요.',
};

export default function say({ now, goal, next, render, here }) {
  const { kind, id } = now.task;
  const word = kind === 'word' ? wordOf(id) : null;
  const player = createPlayer(render);
  const speak = createSpeak({ goal, kind, lead: LEAD[kind], player, render, here, onOver: (how) => { if (how === 'good' || how === 'skip') done(); } });
  const done = () => next(speak.result());
  let hangul = load().prefs.hangul;

  const count = now.step === 'review' ? `${now.left}개 남았어요` : `${now.count}개 중 ${now.at + 1}번째`;
  // 한글 발음은 영어가 다 보일 때만. 숨은 문장에서는 답이 되므로
  const top = () => `<div class="row"><p class="count">${count}</p>${speak.seen ? button('hangul', hangul ? '한글 발음 숨기기' : '한글 발음 보기', { kind: 'text' }) : ''}</div>`;
  const sound = (text) => (speak.seen && hangul ? `<p class="hangul">${esc(text)}</p>` : '');
  const big = (tag, extra = '') => `<${tag} class="en ${extra} ${speak.fresh ? 'fresh' : ''}" lang="en" tabindex="-1">${speak.line()}</${tag}>`;

  return {
    name: `say ${word ? 'word' : ''}`,
    speak,
    act: {
      ...speak.act,
      next: done,
      hangul() { hangul = !hangul; render(); },
    },
    shown() { if (!goal.hidden) speak.play(goal.sounds.map((text) => clip(text))); },
    say: speak.text,
    pause: speak.pause,
    leave: speak.leave,
    main: () => (word ? `
      ${top()}
      <h1 class="en" lang="en" tabindex="-1">${esc(word.en)}</h1>
      ${sound(word.hangul)}
      <p class="ko">${esc(word.ko)}</p>
      <div class="twin"><p class="label">짝으로 익히기</p>${big('p', 'mid')}${sound(goal.hangul)}<p class="ko">${esc(goal.ko)}</p></div>` : `
      ${top()}
      <p class="ko">${esc(goal.ko)}</p>
      ${big('h1')}
      ${sound(goal.hangul)}
      ${goal.note ? `<p class="small">${esc(goal.note)}</p>` : ''}`),
    side: speak.side,
  };
}
