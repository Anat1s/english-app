// 마이크가 막혔을 때 푸는 방법. 막혀도 할 수 있는 일을 남겨 둠
import { esc, button } from '../ui.js';

export const BLOCKED = '마이크가 막혀 있어서 말하기를 들을 수 없어요.';
export const blockedMain = () => `
  <h1 tabindex="-1">마이크가 막혀 있어요</h1>
  <p>먼저 <b>다시 해 보기</b>를 눌러 마이크를 허용해 주세요. 묻는 창이 안 나오면 이렇게 풀어요.</p>
  <ol class="todo">
    <li>크롬을 열고 오른쪽 위 <b>⋮</b> 를 눌러요</li>
    <li><b>설정</b> → <b>사이트 설정</b> → <b>마이크</b>로 들어가요</li>
    <li>차단된 곳에서 <b>${esc(location.host)}</b> 를 눌러 <b>허용</b>으로 바꿔요</li>
    <li>여기로 돌아와서 <b>다시 해 보기</b>를 눌러요</li>
  </ol>
  <p class="small">그래도 안 되면 폰 설정 → 애플리케이션 → Chrome → 권한 → 마이크에서 허용해 주세요.</p>`;
export const blockedSide = () => `
  ${button('retry', '다시 해 보기', { kind: 'big' })}
  ${button('voices', '마이크 없이 목소리만 고르기')}`;
