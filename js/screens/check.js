// 1분 실력 확인: 쉬운 문장부터 읽을 수 있는지와 뜻을 묻고, 어느 단원부터 하면 좋을지 정함
import { load, update } from '../store.js';
import { dayKey } from '../records.js';
import { SENTENCES } from '../data/check.js';
import { choices, judge } from '../level.js';
import { button, esc, page } from '../ui.js';

export default function check({ render, go }) {
  const again = Boolean(load().level); // 설정에서 다시 하는 중
  const answers = [];
  let asking = false; // 문장을 묻는 중
  let read = null; // 지금 문장을 읽을 수 있는지. null 이면 아직 안 물었음
  let result = null;

  const skip = button('skip', again ? '그만하기' : '첫 단원부터 할게요', { kind: 'text' });

  function answer(known) {
    answers.push({ id: answers.length, read, known });
    read = null;
    const found = judge(answers);
    if (found.over) {
      result = found;
      update((s) => {
        s.level = { date: dayKey(), unit: found.unit, hangul: found.hangul, answers };
        if (found.hangul) s.prefs.hangul = true;
      });
    }
    render();
  }

  const intro = () => page({
    name: 'check',
    main: `
      <h1 tabindex="-1">1분 실력 확인</h1>
      <p>쉬운 문장부터 하나씩 보여 드려요. 읽을 수 있는지, 무슨 뜻인지 눌러 주세요.</p>
      <p>모르면 찍지 말고 '모르겠어요'를 눌러 주세요. 그래야 딱 맞는 곳에서 시작해요.</p>`,
    side: `${button('begin', '시작하기', { kind: 'big' })}<div class="slot">${skip}</div>`,
  });

  const question = () => {
    const { en } = SENTENCES[answers.length];
    return page({
      name: 'lesson check',
      main: `<p class="label">${answers.length + 1}번째 문장</p><h1 class="en" lang="en" tabindex="-1">${esc(en)}</h1>`,
      side: read === null ? `
        <p>이 문장을 읽을 수 있어요?</p>
        ${button('read', '읽을 수 있어요', { attrs: 'data-id="yes"' })}
        ${button('read', '읽기 어려워요', { attrs: 'data-id="no"' })}
        <div class="slot">${skip}</div>` : `
        <p>무슨 뜻이에요?</p>
        ${choices(answers.length).map((ko) => button('mean', ko, { attrs: `data-id="${esc(ko)}"` })).join('')}
        ${button('mean', '모르겠어요', { attrs: 'data-id=""' })}
        <div class="slot">${skip}</div>`,
    });
  };

  const found = () => {
    const { unit, hangul } = result;
    const first = unit === 1;
    return page({
      name: 'check',
      main: `
        <h1 tabindex="-1">${first ? '1단원부터 하면 딱 좋아요' : `${unit}단원이 맞는 실력이에요`}</h1>
        <p>${first ? '나를 소개하는 말부터 하루에 하나씩, 소리 내어 말해요.' : '그런데 아직 1단원만 있어요. 다음 단원을 만드는 동안 1단원으로 소리 내어 말하는 연습을 해요.'}</p>
        ${hangul ? '<p>읽기 어려운 문장이 있어서 한글 발음을 처음부터 보여 드릴게요. 설정에서 바꿀 수 있어요.</p>' : ''}`,
      side: button('home', again ? '홈으로' : first ? '첫 수업 보러 가기' : '1단원부터 할게요', { kind: 'big' }),
    });
  };

  return {
    act: {
      begin() { asking = true; render(); },
      read(el) { read = el.dataset.id === 'yes'; render(); },
      mean: (el) => answer(el.dataset.id === SENTENCES[answers.length].ko),
      skip() { update((s) => { s.level ??= { date: dayKey(), unit: 1 }; }); go('home'); },
      home: () => go('home'),
    },
    view: () => (result ? found() : asking ? question() : intro()),
  };
}
