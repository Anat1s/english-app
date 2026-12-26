// 결과: 몇 문장이 들렸는지, 어떤 방식이 맞는지, 결과 복사
import { SENTENCES } from '../data/mic-test.js';
import { load, reset } from '../store.js';
import { heardTries, reportText, result, voiceLabel } from '../report.js';
import { isApp } from '../install.js';
import { button, copyText, esc, page } from '../ui.js';

const ADVICE = {
  listen: '이 폰은 받아쓰기가 잘 돼요. 말하면 들린 단어가 칠해지는 방식을 기본으로 할게요.',
  record: '이 폰에서는 녹음해서 비교하는 방식이 더 잘 맞아요. 그 방식을 기본으로 할게요.',
  null: '아직 말해 보지 않은 문장이 있어서 어떤 방식이 좋을지 정하지 못했어요.',
};

// 결과 글에 넣을 폰 정보. 이름이나 주소 같은 것은 넣지 않음
async function env() {
  const names = 'caches' in globalThis ? await caches.keys() : [];
  const [, name, version] = /(SamsungBrowser|Chrome|Firefox|Version)\/(\d+)/.exec(navigator.userAgent) ?? [];
  return {
    app: isApp(),
    size: `${innerWidth}x${innerHeight}`,
    browser: name ? `${name} ${version}` : '모르는 브라우저',
    version: names.find((n) => n.startsWith('english-app-')) ?? '저장 안 됨',
  };
}

export default function done({ render, go }) {
  const r = result(load());
  let copied = null; // true, false
  let text = '';
  let sure = false; // '처음부터 다시'를 한 번 눌렀는지

  function line(s) {
    const tries = heardTries(load(), s.id);
    const ok = tries.some((t) => t.ok);
    const what = ok ? '들렸어요' : tries.length ? `이렇게 들렸어요: <span lang="en">${esc(tries.at(-1).heard)}</span>` : '안 해 봤어요';
    return `<li><span lang="en">${ok ? `<mark>${esc(s.en)}</mark>` : esc(s.en)}</span><small>${what}</small></li>`;
  }

  return {
    act: {
      async copy() {
        text = reportText(load(), await env());
        copied = await copyText(text);
        render();
      },
      left() { go('say', SENTENCES.findIndex((s) => s.id === r.left[0])); },
      voices: () => go('voice'),
      again() {
        if (!sure) { sure = true; render(); return; }
        reset();
        go('start');
      },
    },
    say: () => (copied ? '복사했어요. 클로드와 이야기하던 곳에 붙여 넣어 주세요.' : ''),
    view() {
      const { f, m } = load().test.voice;
      return page({
        name: 'result',
        main: `
          <h1 tabindex="-1">폰이 ${SENTENCES.length}문장 중 ${r.passed}문장을 알아들었어요</h1>
          <p>${ADVICE[r.mode]} 어떤 방식으로 할지는 언제든 바꿀 수 있어요.</p>
          <p>고른 목소리: ${esc([f, m].map(voiceLabel).filter(Boolean).join(', ') || '아직 없음')}</p>
          ${button('voices', f && m ? '목소리 다시 고르기' : '목소리 고르기', { kind: 'text' })}
          ${r.left.length ? button('left', `남은 문장 ${r.left.length}개 하기`) : ''}
          ${button('copy', '결과 복사하기', { kind: 'big', pic: 'copy' })}
          ${copied === true ? '<p>복사했어요. 클로드와 이야기하던 곳에 붙여 넣어 주세요.</p>' : ''}
          ${copied === false ? `<p>자동으로 복사하지 못했어요. 아래 글을 길게 눌러 모두 복사해 주세요.</p><textarea readonly rows="8">${esc(text)}</textarea>` : ''}`,
        side: `
          <ol class="list">${SENTENCES.map(line).join('')}</ol>
          ${button('again', sure ? '정말 처음부터 할까요?' : '처음부터 다시', { kind: 'text' })}`,
      });
    },
  };
}
