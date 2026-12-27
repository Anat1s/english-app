// 수업을 마친 화면: 오늘 한 일, 오늘의 문장, 다음에 할 것
import { load, update } from '../store.js';
import { createPlayer } from '../audio.js';
import { clip } from '../clip.js';
import { DAYS, dayOf } from '../course.js';
import { nextDay } from '../lesson.js';
import { FEEL } from '../usage.js';
import { NO_SOUND } from '../sentence.js';
import { button, choose, esc, icon, page } from '../ui.js';

export default function end({ render, go }) {
  const { last, days, lines } = load();
  if (!last) return null;
  const { n, date, said, ms } = last;
  const day = dayOf(n);
  const player = createPlayer(render);
  let quiet = false; // 소리를 틀지 못했음

  async function hear(el) {
    quiet = false;
    const how = await player.play(el.dataset.id, clip(day.sentences.find((s) => s.id === el.dataset.id).en));
    if (how === 'next') return;
    quiet = how === 'fail';
    render();
  }

  const title = !day ? '복습을 마쳤어요' : day.sentences ? `${n}일차 수업을 마쳤어요` : '1단원을 모두 마쳤어요';
  const did = said ? `소리 내어 ${said}번 말했어요. ${Math.max(1, Math.round(ms / 60000))}분 걸렸어요.` : '오늘은 눈으로 익혔어요. 다음 복습 때 소리 내어 말해 봐요.';
  const mine = lines.findLast((l) => l.day === n && l.date === date);
  const count = (what) => DAYS.reduce((sum, d) => sum + (d[what]?.length ?? 0), 0);

  function today() {
    if (!day) return '';
    if (!day.sentences) return `<p class="label">이 단원에서 배운 것</p><p>단어 ${count('words')}개, 문법 ${DAYS.filter((d) => d.grammar).length}가지, 문장 ${count('sentences')}개</p>`;
    return `<p class="label">오늘의 문장</p>${day.sentences.map(({ id, en, ko }) => `
      <button type="button" class="btn hear ${player.now === id ? 'playing' : ''}" data-act="hear" data-id="${id}">${icon('speaker')}<span><b lang="en">${esc(en)}</b><small>${esc(ko)}</small></span></button>`).join('')}`;
  }
  function then() {
    const next = nextDay(load());
    if (!day) return '';
    if (!next) return '<p>다음 단원은 만들고 있어요. 그동안 홈에서 복습할 수 있어요.</p>';
    return `<p>다음 수업은 <b>${next.day}일차 ${esc(next.title)}</b></p>`;
  }

  return {
    act: {
      hear,
      feel(el) { update((s) => { s.days[n].feel = el.dataset.id; }); render(); },
      home: () => go('home'),
    },
    say: () => (quiet ? NO_SOUND : ''),
    view: () => page({
      name: 'end',
      main: `
        <h1 tabindex="-1">${title}</h1>
        <p>${did}</p>
        ${today()}
        ${quiet ? `<p>${NO_SOUND}</p>` : ''}
        ${mine ? `<p>내가 쓴 문장은 <b lang="en">${esc(mine.text)}</b></p>` : ''}
        ${then()}`,
      side: `
        ${days[n] ? `<p class="label">오늘 수업은 어땠어요?</p>${choose('feel', days[n].feel, Object.entries(FEEL))}` : ''}
        ${button('home', '홈으로', { kind: 'big' })}`,
    }),
  };
}
