// 미니 대화: 앱이 말하고, 내 차례가 오면 뜻만 보고 말함. 통하면 저절로 이어짐
import { clip } from '../clip.js';
import { createPlayer } from '../audio.js';
import { sentenceOf } from '../course.js';
import { NO_SOUND } from '../sentence.js';
import { createSpeak } from '../speak.js';
import { load } from '../store.js';
import { button, esc } from '../ui.js';

const PAUSE = 900; // 통한 뒤 다음 말로 넘어가기까지 (ms)

export default function talk({ now, goal, next, render, here }) {
  const { scene, lines } = now.day.talk;
  const at = now.task.line; // 지금 할 내 말의 자리. 마지막 할 일에서는 lines.length
  const { mine = {} } = load().lessons[now.day.day];
  const player = createPlayer(render);
  const opened = new Set(); // 뜻을 펼친 말
  let quiet = false; // 앱의 마지막 말을 틀지 못했음
  let timer;

  const done = () => { if (here()) next(speak?.result()); };
  const speak = goal && createSpeak({
    goal, kind: 'turn', lead: '버튼을 한 번 누르고 말해 보세요.', echo: false, player, render, here,
    onOver(how) {
      if (how === 'good' || how === 'skip') done();
      if (how === 'pass') timer = setTimeout(done, PAUSE);
    },
  });

  async function hear() {
    const src = clip(lines[at - 1].app);
    if (speak) { speak.hear('app', src); return; }
    quiet = false;
    const how = await player.play('app', src);
    if (how === 'next') return;
    quiet = how === 'fail';
    render();
  }

  const theirs = ({ app, ko, gloss }, i) => `
    <div class="theirs"><p lang="en">${esc(app)}</p>
      ${gloss && !opened.has(i) ? `<p class="small">${Object.entries(gloss).map(([en, mean]) => `<span lang="en">${esc(en)}</span> ${esc(mean)}`).join(' · ')}</p>` : ''}
      ${opened.has(i) ? `<p class="small">${esc(ko)}</p>` : button('mean', '뜻 보기', { kind: 'text', attrs: `data-id="${i}"` })}</div>`;
  const past = ({ say }, i) => `<div class="mine"><p lang="en">${esc(mine[i] ?? sentenceOf(say).en)}</p></div>`;
  const turn = () => `
    <div class="mine now"><p class="label">내 차례</p><p>${esc(goal.cue)}</p>
      <p class="${speak.fresh ? 'fresh' : ''}" lang="en">${speak.said ?? speak.line()}</p></div>`;

  return {
    name: 'talk',
    speak,
    act: {
      ...speak?.act,
      next: done,
      again: hear,
      mean(el) { opened.add(Number(el.dataset.id)); render(); },
    },
    shown: hear,
    say: () => speak?.text() ?? '',
    pause: () => speak?.pause(),
    leave() { clearTimeout(timer); speak?.leave(); },
    main: () => `
      <div class="scroll"><div class="bubbles">
        <h1 class="small" tabindex="-1">${esc(scene)}</h1>
        ${lines.slice(0, at).map((l, i) => (l.app ? theirs(l, i) : past(l, i))).join('')}
        ${speak ? turn() : ''}
      </div></div>`,
    side() {
      const again = button('again', '다시 듣기', { kind: 'text' });
      return speak ? speak.side({ extra: again }) : `
        <div class="note"><p>${quiet ? NO_SOUND : '대화를 끝까지 했어요!'}</p></div>
        ${button('next', '다음', { kind: 'big', pic: 'next' })}
        <div class="slot">${again}</div>`;
    },
  };
}
