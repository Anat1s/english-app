// 설정: 말하기 확인 방식, 한글 발음, 사용 기록 복사
import { load, update } from '../store.js';
import { usageText } from '../usage.js';
import { canListen } from '../listen.js';
import { isApp } from '../install.js';
import { button, choose, copyText, esc, nav, page } from '../ui.js';

const WAY = {
  listen: '말하면 들린 단어를 노랗게 칠해 줘요. 인터넷이 없을 때는 저절로 녹음으로 바뀌어요.',
  record: '내 목소리를 녹음해서 원래 소리와 번갈아 들어요. 인터넷이 없어도 돼요.',
};
const HANGUL = { off: '한글 발음은 숨겨 두고, 눌렀을 때만 보여 줘요.', on: '한글 발음을 처음부터 보여 줘요.' };

// 붙여 넣을 글에 넣을 폰 정보. 이름이나 주소 같은 것은 넣지 않음
async function phone() {
  const names = 'caches' in globalThis ? await caches.keys().catch(() => []) : []; // 저장이 막힌 브라우저에서는 실패함
  const [, name, version] = /(SamsungBrowser|Chrome|Firefox|Version)\/(\d+)/.exec(navigator.userAgent) ?? [];
  return {
    app: isApp(),
    size: `${innerWidth}x${innerHeight}`,
    browser: name ? `${name} ${version}` : '모르는 브라우저',
    version: names.find((n) => n.startsWith('english-app-')) ?? '저장 안 됨',
  };
}

export default function settings({ render, go }) {
  let info = null;
  let copied = null; // true, false
  let text = '';
  phone().then((p) => { info = p; render(); });

  return {
    act: {
      home: () => go('home'),
      settings() {},
      way(el) { update((s) => { s.prefs.mode = el.dataset.id; }); render(); },
      hangul(el) { update((s) => { s.prefs.hangul = el.dataset.id === 'on'; }); render(); },
      check: () => go('check'),
      async copy() {
        text = usageText(load(), await phone());
        copied = await copyText(text);
        render();
      },
    },
    say: () => (copied ? '복사했어요. 클로드와 이야기하던 곳에 붙여 넣어 주세요.' : ''),
    view() {
      const { prefs } = load();
      const way = prefs.mode ?? (canListen() ? 'listen' : 'record');
      const hangul = prefs.hangul ? 'on' : 'off';
      return page({
        name: 'settings',
        main: `
          <h1 tabindex="-1">설정</h1>
          <section class="set"><h2>말하기 확인</h2>
            ${choose('way', way, [['listen', '들린 말 표시'], ['record', '녹음해서 비교']])}
            <p class="small">${WAY[way]}${way === 'listen' && !canListen() ? ' 이 브라우저에는 받아쓰기가 없어서 녹음으로 해요.' : ''}</p></section>
          <section class="set"><h2>한글 발음</h2>
            ${choose('hangul', hangul, [['off', '눌렀을 때만'], ['on', '처음부터 보기']])}
            <p class="small">${HANGUL[hangul]}</p></section>`,
        side: `
          <section class="set"><h2>실력 확인</h2>
            <p class="small">어느 단원부터 하면 좋을지 1분 동안 다시 봐요.</p>
            ${button('check', '실력 확인 다시 하기')}</section>
          <section class="set"><h2>사용 기록</h2>
            <p class="small">어떤 말이 잘 들렸고 어디서 막혔는지 복사해서, 클로드와 이야기하던 곳에 붙여 넣을 수 있어요. 내가 쓴 문장은 들어가지 않아요.</p>
            ${button('copy', '사용 기록 복사하기', { pic: 'copy' })}
            ${copied === true ? '<p>복사했어요. 클로드와 이야기하던 곳에 붙여 넣어 주세요.</p>' : ''}
            ${copied === false ? `<p>자동으로 복사하지 못했어요. 아래 글을 길게 눌러 모두 복사해 주세요.</p><textarea readonly rows="6">${esc(text)}</textarea>` : ''}</section>
          <p class="small">크롬은 말한 소리를 구글로 보내 글로 바꿔요. 이 앱은 목소리를 저장하지 않아요. 배운 기록은 이 폰에만 있어요.</p>
          <p class="small">${info ? `버전 ${esc(info.version.replace('english-app-', ''))}` : '&nbsp;'}</p>`,
        foot: nav('settings'),
      });
    },
  };
}
