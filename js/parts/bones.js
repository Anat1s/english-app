// 문법 모아 보기: 이 단원에서 배운 뼈대를 한 화면에
import { DAYS } from '../course.js';
import { chunk } from '../sentence.js';
import { button, esc } from '../ui.js';

export default function bones({ next }) {
  return {
    name: 'bones',
    act: { next: () => next() },
    main: () => `
      <h1 tabindex="-1">이 단원에서 배운 문장의 뼈대예요</h1>
      ${DAYS.filter((d) => d.grammar).map(({ grammar: { title, compare } }) => `
        <section class="bone"><h2>${esc(title)}</h2><div class="chunks">${compare.en.map((c) => chunk(c, 'en')).join('')}</div></section>`).join('')}`,
    side: () => button('next', '다음', { kind: 'big', pic: 'next' }),
  };
}
