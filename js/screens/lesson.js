// 수업 화면: 지금 할 일에 맞는 조각(parts)을 띄우고, 끝나면 기록하고 다음 할 일로
import { load, update } from '../store.js';
import { dayKey } from '../records.js';
import { current, forward, goalOf, keepLine, settle } from '../lesson.js';
import { button, page, progress } from '../ui.js';
import { BLOCKED, blockedMain } from './blocked.js';
import say from '../parts/say.js';
import grammar from '../parts/grammar.js';
import talk from '../parts/talk.js';
import write from '../parts/write.js';
import bones from '../parts/bones.js';

const PARTS = { word: say, say, recall: say, swap: say, explain: grammar, blocks: grammar, turn: talk, write, bones };
const LONGEST = 120000; // 할 일 하나에 쓴 시간으로 치는 최대. 켜 둔 채 자리를 비운 시간은 세지 않음

export default function lesson({ render, go, here }) {
  const now = current(load());
  if (!now) return null; // 이미 끝난 수업
  const goal = goalOf(now.task, now.day);
  const began = performance.now();

  // 말한 결과나 쓴 문장(result)과 다음 할 일을 한 번에 저장함. 도중에 앱이 꺼져도 두 번 세지 않게
  function next(result) {
    let more;
    update((s) => {
      const date = dayKey();
      if (goal) settle(s, goal, result, date);
      if (result?.line) keepLine(s, result.line, date);
      more = forward(s, date, Math.min(performance.now() - began, LONGEST));
    });
    go(more ? 'lesson' : 'end');
  }

  const part = PARTS[now.task.kind]({ now, goal, next, render, here });
  const blocked = () => part.speak?.blocked; // 마이크가 막혀 있음
  return {
    ...part,
    act: { ...part.act, close: () => go('home') },
    say: () => (blocked() ? BLOCKED : part.say?.()),
    view() {
      const head = progress(now);
      if (blocked()) return page({ name: 'blocked', head, main: blockedMain(), side: `${button('retry', '다시 해 보기', { kind: 'big' })}${button('back', '돌아가기')}` });
      return page({ name: `lesson ${part.name}`, head, main: part.main(), side: part.side() });
    },
  };
}
