// 오늘의 문법: 설명을 읽고, 섞인 블록을 차례대로 눌러 문장을 만듦
import { clip, written } from '../clip.js';
import { createPlayer, stopAudio } from '../audio.js';
import { LISTEN, NO_SOUND, compareRows, labelOf, soundButtons } from '../sentence.js';
import { button, esc } from '../ui.js';

export default function grammar({ now, next, render }) {
  const { title, lines, term, compare, puzzles } = now.day.grammar;
  const puzzle = now.task.kind === 'blocks' ? puzzles[now.task.at] : null;
  const player = createPlayer(render);
  let quiet = false; // 소리를 못 틀었음
  let reading = !puzzle; // 설명을 보는 중
  let wrong = false;
  let filled = 0; // 앞에서부터 채운 자리의 수
  const used = new Set();
  const tiles = puzzle ? mix(puzzle.en) : [];

  async function hear(name) {
    quiet = false;
    const text = reading ? written(compare.en, compare.ko.at(-1)[0]) : written(puzzle.en, puzzle.ko);
    const how = await player.play(name, clip(text, name === 'slow'));
    if (how === 'next') return;
    quiet = how === 'fail';
    render();
  }
  function put(i) {
    wrong = puzzle.en[i][0] !== puzzle.en[filled][0];
    if (!wrong) { used.add(i); filled += 1; }
    if (filled === puzzle.en.length) hear('hear'); else render();
  }

  const explain = () => `
    <h1 tabindex="-1">${esc(title)}</h1>
    ${compareRows(compare)}
    <ul class="lines">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    <p class="small">${esc(term)}</p>`;

  function note() {
    if (quiet) return NO_SOUND;
    if (filled === puzzle.en.length) return '맞았어요! 듣고 소리 내어 따라 읽어 보세요.';
    return wrong ? `지금은 '${labelOf(puzzle.en[filled])}' 자리예요.` : '다음에 올 말을 눌러 보세요.';
  }
  const sounds = () => soundButtons(LISTEN, { now: player.now });

  return {
    name: 'grammar',
    act: {
      hear: () => hear('hear'),
      slow: () => hear('slow'),
      next: () => next(),
      tile: (el) => put(Number(el.dataset.id)),
      hint: () => put(tiles.find((i) => !used.has(i) && puzzle.en[i][0] === puzzle.en[filled][0])),
      explain() { reading = true; render(); },
      back() { stopAudio(); quiet = false; reading = false; render(); },
    },
    say: () => (reading ? '' : note()),
    main: () => (reading ? explain() : `
      <div class="row"><p class="count">${puzzles.length}개 중 ${now.task.at + 1}번째</p></div>
      <h1 tabindex="-1">${esc(puzzle.ko)}</h1>
      <div class="slots">${puzzle.en.map((c, i) => `
        <span class="chunk ${i < filled ? c[1] : 'empty'}"><small>${esc(labelOf(c))}</small><b class="word" lang="en">${i < filled ? esc(c[0]) : ''}</b></span>`).join('')}</div>`),
    side() {
      if (reading) return `${quiet ? `<p>${NO_SOUND}</p>` : ''}${sounds()}${puzzle ? button('back', '돌아가기', { kind: 'big' }) : button('next', '문장 만들어 보기', { kind: 'big', pic: 'next' })}`;
      const done = filled === puzzle.en.length;
      return `
        <div class="note"><p>${esc(note())}</p></div>
        ${done ? `${sounds()}${button('next', '다음', { kind: 'big', pic: 'next' })}` : `
        <div class="tiles" lang="en">${tiles.map((i) => button('tile', puzzle.en[i][0], { kind: used.has(i) ? 'gone' : 'plain', attrs: `data-id="${i}"` })).join('')}</div>`}
        <div class="slot">${done ? '' : `${button('hint', '힌트', { kind: 'text' })}${button('explain', '설명 다시 보기', { kind: 'text' })}`}</div>`;
    },
  };
}

// 글자 차례로 섞음. 우연히 바른 순서가 되면 거꾸로
function mix(chunks) {
  const order = chunks.map((_, i) => i).sort((a, b) => (chunks[a][0].toLowerCase() < chunks[b][0].toLowerCase() ? -1 : 1));
  return order.every((i, at) => i === at) ? order.reverse() : order;
}
