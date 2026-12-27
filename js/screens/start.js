// 처음 한 번: 무엇을 하는 앱인지, 설치, 마이크 허용
import { button, page } from '../ui.js';
import { update, isStorageOk } from '../store.js';
import { canListen } from '../listen.js';
import { askMic } from '../record.js';
import { install, installState, onInstallChange } from '../install.js';
import { BLOCKED, blockedMain } from './blocked.js';

const chromeLink = () => `intent://${location.host}${location.pathname}#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;end`;

const INSTALL = {
  app: () => '',
  installed: () => '<div class="card"><h2>설치됐어요</h2><p>이제 홈 화면에서 말문을 열어 이어서 해 주세요.</p></div>',
  ready: () => `<div class="card"><h2>먼저 홈 화면에 설치해 주세요</h2><p>설치한 다음 홈 화면에서 말문을 열어 주세요.</p>${button('install', '설치하기', { kind: 'big' })}</div>`,
  menu: () => '<div class="card"><h2>먼저 홈 화면에 설치해 주세요</h2><p>크롬 오른쪽 위 <b>⋮</b> → <b>홈 화면에 추가</b> → <b>설치</b>를 누르고, 홈 화면에서 말문을 열어 주세요.</p></div>',
};
// 설치 버튼이 있을 때는 그쪽이 큰 버튼
const BEGIN = { app: ['시작하기', 'big'], menu: ['시작하기', 'big'], ready: ['설치 없이 시작하기', 'plain'], installed: ['여기서 시작하기', 'plain'] };

export default function start({ render, go }) {
  let asking = false;
  let blocked = false;
  onInstallChange(render);

  const main = `
    <h1 tabindex="-1">하루 15분, 소리 내어 말하는 영어</h1>
    <ol class="todo">
      <li>전에 배운 말을 한국어 뜻만 보고 다시 말해요</li>
      <li>새 단어와 문법 한 가지를 배우고 바로 말해요</li>
      <li>앱과 짧게 대화하고 영어 한 줄을 써요</li>
    </ol>`;
  const privacy = '<p class="small">크롬은 말한 소리를 구글로 보내 글로 바꿔요. 이 앱은 목소리를 저장하지 않아요.</p>';
  const noStore = '<p class="small">이 브라우저에서는 기록이 저장되지 않아요. 닫으면 처음부터 다시 해야 해요.</p>';

  const enter = () => { update((s) => { s.ready = true; }); go('home'); };
  const act = {
    install,
    async begin() {
      asking = true;
      render();
      navigator.storage?.persist?.().catch(() => {}); // 폰이 기록을 마음대로 지우지 않게 부탁
      blocked = (await askMic()) === 'not-allowed';
      asking = false;
      if (blocked) render(); else enter();
    },
    retry: () => act.begin(),
    enter,
  };

  return {
    act,
    say: () => (blocked ? BLOCKED : ''),
    view() {
      if (blocked) return page({ name: 'blocked', main: blockedMain(), side: `${button('retry', '다시 해 보기', { kind: 'big' })}${button('enter', '마이크 없이 들어가기')}` });
      if (!canListen()) {
        return page({ name: 'start', main, side: `
          <div class="card"><h2>크롬에서 열어 주세요</h2><p>지금 열린 곳에서는 폰이 말을 받아쓸 수 없어요.</p>
          <a class="btn big" href="${chromeLink()}">크롬에서 열기</a></div>
          ${isStorageOk() ? '' : noStore}
          ${button('begin', '여기서 녹음으로 하기', { kind: 'text', off: asking })}` });
      }
      const [label, kind] = BEGIN[installState()];
      return page({ name: 'start', main, side: `
        ${INSTALL[installState()]()}
        ${isStorageOk() ? '' : noStore}
        ${privacy}
        <p class="small">마이크를 쓸지 물으면 <b>허용</b>을 눌러 주세요.</p>
        ${button('begin', label, { kind, off: asking })}` });
    },
  };
}
