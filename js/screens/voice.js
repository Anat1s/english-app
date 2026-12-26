// 배울 목소리 고르기: 여자 하나, 남자 하나
import { SAMPLE, VOICES, clip } from '../data/mic-test.js';
import { load, update } from '../store.js';
import { createPlayer, stopAudio } from '../audio.js';
import { voiceLabel } from '../report.js';
import { button, esc, page } from '../ui.js';
import { NO_SOUND } from '../sentence.js';

export default function voice({ render, go }) {
  let slow = false;
  const player = createPlayer(render); // 소리 이름: 목소리 id
  let silent = false; // 소리를 틀지 못함

  async function hear(id) {
    silent = false;
    const how = await player.play(id, clip(id, slow));
    if (how === 'next') return;
    silent = how === 'fail';
    render();
  }

  const row = (sex, title) => `
    <div class="voices" role="radiogroup" aria-label="${title}">
      ${VOICES.filter((v) => v.sex === sex).map((v) => {
        const picked = load().test.voice[sex] === v.id;
        return `<div class="choice">
          ${button('pick', v.label, {
            kind: `pick ${player.now === v.id ? 'playing' : ''}`,
            pic: picked ? 'check' : 'speaker',
            attrs: `role="radio" aria-checked="${picked}" data-id="${v.id}"`,
          })}
          ${picked ? button('drop', '취소', { kind: 'text', attrs: `aria-label="${v.label} 취소" data-id="${v.id}"` }) : ''}
        </div>`;
      }).join('')}
    </div>`;

  return {
    act: {
      pick(el) {
        const { id, sex } = VOICES.find((v) => v.id === el.dataset.id);
        update((s) => { s.test.voice[sex] = id; });
        hear(id);
      },
      drop(el) {
        const { id, sex } = VOICES.find((v) => v.id === el.dataset.id);
        update((s) => { s.test.voice[sex] = null; });
        if (player.now === id) stopAudio();
        render();
      },
      speed(el) { slow = el.dataset.id === 'slow'; if (player.now) hear(player.now); else render(); },
      save() {
        update((s) => { s.test.endedAt ??= Date.now(); });
        go('done');
      },
    },
    say: () => (silent ? NO_SOUND : ''),
    view() {
      const { f, m } = load().test.voice;
      // 하나만 고르거나 안 골라도 넘어갈 수 있음. 누르면 어떻게 되는지 버튼 이름으로 알려 줌
      const [label, kind] = f && m ? ['이 목소리로 정하기', 'big']
        : f || m ? [`${voiceLabel(f ?? m)}만 쓰기`, 'big soft']
          : ['나중에 고르기', 'big soft'];
      return page({
        name: 'voice',
        main: `
          <h1 tabindex="-1">어떤 목소리로 배울까요?</h1>
          <p>눌러서 들어 보고, 여자와 남자를 하나씩 골라 주세요.</p>
          <p class="sample" lang="en">${esc(SAMPLE.en)}</p>
          <p class="ko">${esc(SAMPLE.ko)}</p>`,
        side: `
          <div class="seg" role="group" aria-label="빠르기">
            ${[['보통', 'normal'], ['천천히', 'slow']].map(([name, id]) => button('speed', name, { kind: 'part', attrs: `aria-pressed="${slow === (id === 'slow')}" data-id="${id}"` })).join('')}
          </div>
          ${row('f', '여자 목소리')}
          ${row('m', '남자 목소리')}
          ${silent ? `<p>${NO_SOUND}</p>` : ''}
          ${button('save', label, { kind })}`,
      });
    },
  };
}
