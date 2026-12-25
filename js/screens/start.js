// 시작: 무엇을 하는 시험인지, 설치, 마이크 허용
import { button, page } from '../ui.js';
import { update, isStorageOk } from '../store.js';
import { canListen } from '../listen.js';
import { askMic } from '../record.js';
import { install, installState, onInstallChange } from '../install.js';
import { BLOCKED, blockedMain, blockedSide } from './blocked.js';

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
    <h1 tabindex="-1">마이크와 목소리 시험</h1>
    <p>폰이 내 영어를 얼마나 잘 받아쓰는지 보는 시험이에요. 영어 실력을 재는 시험이 아니에요.</p>
    <ol class="todo">
      <li>영어 문장 10개를 듣고 따라 말해요</li>
      <li>내 목소리를 한 번 녹음해서 들어요</li>
      <li>배우고 싶은 목소리를 골라요</li>
    </ol>
    <p>5분쯤 걸려요. 조용한 곳에서 폰 소리를 켜고 해 주세요. 중간에 닫아도 이어서 할 수 있어요.</p>`;
  const privacy = '<p class="small">말한 소리는 글로 바꾸려고 구글 서버로 보내져요(크롬 기준). 이 앱은 목소리를 저장하지 않아요.</p>';
  const noStore = '<p class="small">이 브라우저에서는 기록이 저장되지 않아요. 닫으면 처음부터 다시 해야 해요.</p>';

  const act = {
    install,
    async begin() {
      asking = true;
      render();
      navigator.storage?.persist?.().catch(() => {}); // 폰이 기록을 마음대로 지우지 않게 부탁
      blocked = (await askMic()) === 'not-allowed';
      asking = false;
      if (blocked) { render(); return; }
      update((s) => { s.test.startedAt ??= Date.now(); });
      go('say');
    },
    retry: () => act.begin(),
    voices: () => go('voice'),
    recordOnly: () => go('record'),
  };

  return {
    act,
    say: () => (blocked ? BLOCKED : ''),
    view() {
      if (blocked) return page({ name: 'blocked', main: blockedMain(), side: blockedSide() });
      if (!canListen()) {
        return page({ name: 'start', main, side: `
          <div class="card"><h2>크롬에서 열어 주세요</h2><p>지금 열린 곳에서는 폰이 말을 받아쓸 수 없어요.</p>
          <a class="btn big" href="${chromeLink()}">크롬에서 열기</a></div>
          ${button('recordOnly', '받아쓰기 없이 녹음과 목소리만 하기', { kind: 'text' })}` });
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
