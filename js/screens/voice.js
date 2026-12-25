// 배울 목소리 고르기: 여자 하나, 남자 하나
import { SAMPLE, VOICES, clip } from '../data/mic-test.js';
import { load, update } from '../store.js';
import { play } from '../audio.js';
import { button, esc, page } from '../ui.js';
import { NO_SOUND } from '../sentence.js';

export default function voice({ render, go }) {
  let slow = false;
  let playing = null;
  let silent = false; // 소리를 틀지 못함

  async function hear(id) {
    silent = false;
    const sound = play(clip(id, slow));
    playing = id;
    render();
    const how = await sound;
    if (how === 'stop') return;
    playing = null;
    silent = how === 'fail';
    render();
  }

  const row = (sex, title) => `
    <div class="voices" role="radiogroup" aria-label="${title}">
      ${VOICES.filter((v) => v.sex === sex).map((v) => {
        const picked = load().test.voice[sex] === v.id;
        return button('pick', v.label, {
          kind: `pick ${playing === v.id ? 'playing' : ''}`,
          pic: picked ? 'check' : 'speaker',
          attrs: `role="radio" aria-checked="${picked}" data-id="${v.id}"`,
        });
      }).join('')}
    </div>`;

  return {
    act: {
      pick(el) {
        const v = VOICES.find((x) => x.id === el.dataset.id);
        update((s) => { s.test.voice[v.sex] = v.id; });
        hear(v.id);
      },
      speed(el) { slow = el.dataset.slow === 'true'; if (playing) hear(playing); else render(); },
      save() {
        update((s) => { s.test.endedAt ??= Date.now(); });
        go('done');
      },
    },
    say: () => (silent ? NO_SOUND : ''),
    view() {
      const { f, m } = load().test.voice;
      return page({
        name: 'voice',
        main: `
          <h1 tabindex="-1">어떤 목소리로 배울까요?</h1>
          <p>눌러서 들어 보고, 여자와 남자를 하나씩 골라 주세요. 듣기 편하고 말이 또렷한 목소리가 좋아요.</p>
          <p class="sample" lang="en">${esc(SAMPLE.en)}</p>
          <p class="ko">${esc(SAMPLE.ko)}</p>`,
        side: `
          <div class="seg" role="group" aria-label="빠르기">
            ${[['보통', false], ['천천히', true]].map(([name, v]) => button('speed', name, { kind: 'part', attrs: `aria-pressed="${slow === v}" data-slow="${v}"` })).join('')}
          </div>
          ${row('f', '여자 목소리')}
          ${row('m', '남자 목소리')}
          ${silent ? `<p>${NO_SOUND}</p>` : ''}
          ${button('save', '이 목소리로 정하기', { kind: 'big', off: !(f && m) })}`,
      });
    },
  };
}
