// 홈: 오늘 할 수업 하나와 지금까지 마친 날
import { load, update, isStorageOk } from '../store.js';
import { dayKey } from '../records.js';
import { DAYS, TOTAL } from '../course.js';
import { begin, current, dueOf, nextDay } from '../lesson.js';
import { button, esc, nav, page } from '../ui.js';
import { frame } from '../sentence.js';

const what = (day) => (day.words ? `단어 ${day.words.length}, 문법 1, 문장 ${day.sentences.length}, 약 15분` : '새로 배우는 말 없이 복습하고 길게 대화해요, 약 15분');
const big = (label, n) => button('lesson', label, { kind: 'big', attrs: `data-id="${n}"` });

export default function home({ render, go }) {
  let past = false; // 지난 수업 목록을 펼쳤는지

  // 지금 하면 좋은 것 하나
  function card(state) {
    const today = dayKey();
    const next = nextDay(state);
    const other = (n) => (next && next.day !== n ? button('lesson', `${next.day}일차 수업 하기`, { kind: 'text', attrs: `data-id="${next.day}"` }) : '');
    if (state.lessons[state.now]) { // 하다 만 수업
      const n = state.now;
      const now = current(state);
      const day = now?.day;
      return { n, label: '하던 수업', title: day?.title ?? '복습', frame: day?.frame, todo: `${big('이어서 하기', n)}
        <p class="small">${now ? `${now.index + 1} / ${now.of} ${now.title}부터` : ''}</p>${other(n)}` };
    }
    if (next && !Object.values(state.days).some((d) => d.first === today)) {
      return { n: next.day, label: '오늘의 수업', title: next.title, frame: next.frame, todo: `${big('오늘 시작', next.day)}<p class="small">${what(next)}</p>` };
    }
    if (next) {
      return { n: next.day - 1, label: '오늘 수업을 마쳤어요', title: '내일 이어서 해요', todo: `
        <p>다음 수업은 '${esc(next.title)}'예요. 더 하고 싶으면 지금 해도 돼요.</p>
        ${button('lesson', '다음 수업 하기', { attrs: `data-id="${next.day}"` })}` };
    }
    const { sentences, words } = dueOf(state, today);
    const more = state.last?.n === 0 && state.last.date === today; // 오늘 복습을 한 번 했음
    const some = sentences + words;
    const todo = !some ? '<p>오늘은 복습할 것이 없어요.</p>'
      : more ? `<p>오늘 복습을 마쳤어요. 더 하고 싶으면 지금 해도 돼요.</p>${button('lesson', '더 복습하기', { attrs: 'data-id="0"' })}`
        : `${big('복습하기', 0)}<p class="small">문장 ${sentences}, 단어 ${words}</p>`;
    return { n: null, label: '1단원을 모두 마쳤어요', title: '이제 나를 소개할 수 있어요', todo: `${todo}<p class="small">다음 단원은 만들고 있어요.</p>` };
  }

  return {
    act: {
      home() {},
      settings: () => go('settings'),
      lesson(el) { update((s) => begin(s, Number(el.dataset.id), dayKey())); go('lesson'); },
      past() { past = !past; render(); },
    },
    view() {
      const state = load();
      const { n, label, title, frame: line, todo } = card(state);
      const done = DAYS.filter((d) => state.days[d.day]);
      const cells = Array.from({ length: TOTAL }, (_, i) => `<i class="${state.days[i + 1] ? 'done' : i + 1 === nextDay(state)?.day ? 'now' : ''}"></i>`).join('');
      return page({
        name: 'home',
        head: `<div class="top"><p class="brand">말문</p><p class="count">${n ? `${n}일차` : ''}</p></div>`,
        main: `
          <p class="label">${label}</p>
          <h1 tabindex="-1">${esc(title)}</h1>
          ${line ? `<p class="line" lang="en">${frame(line)}</p>` : ''}
          <div class="now-do">${todo}</div>`,
        side: `
          ${isStorageOk() ? '' : '<p class="small">이 브라우저에서는 기록이 저장되지 않아요. 닫으면 처음부터 다시 해야 해요.</p>'}
          <div class="days" aria-hidden="true">${cells}</div>
          <p>${done.length ? `${TOTAL}일 중 ${done.length}일을 마쳤어요` : `하루에 하나씩, 모두 ${TOTAL}일이에요`}</p>
          ${done.length ? button('past', past ? '지난 수업 접기' : '지난 수업 다시 하기', { kind: 'text', attrs: `aria-expanded="${past}"` }) : ''}
          ${past ? `<div class="past">${done.map((d) => button('lesson', `${d.day}일차 ${d.title}`, { attrs: `data-id="${d.day}"` })).join('')}</div>` : ''}`,
        foot: nav('home'),
      });
    },
  };
}
