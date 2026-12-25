// 문장 하나를 듣고 따라 말하기. 소리가 들어온 말하기를 두 번까지 하고 넘어감
import { SENTENCES, clip } from '../data/mic-test.js';
import { load, update } from '../store.js';
import { compare } from '../match.js';
import { listenOnce } from '../listen.js';
import { askMic } from '../record.js';
import { createPlayer, stopAudio } from '../audio.js';
import { heardTries, result } from '../report.js';
import { button, esc, page, progress } from '../ui.js';
import { NO_SOUND, listenButtons, sentence } from '../sentence.js';
import { BLOCKED, blockedMain, blockedSide } from './blocked.js';

const MAX_TRIES = 2;
const PROBLEM = {
  'no-speech': '소리를 못 들었어요. 폰을 조금 더 가까이 두고 다시 말해 보세요.',
  'no-mic': '마이크를 쓸 수 없어요. 통화나 녹음 앱이 켜져 있으면 닫고 다시 눌러 주세요.',
  network: '인터넷 연결이 끊겨서 받아쓰지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
  offline: '지금은 인터넷이 없어요. 받아쓰기는 인터넷이 있어야 해요.',
  timeout: '폰이 대답하지 않았어요. 한 번 더 눌러 주세요.',
  unsupported: '이 브라우저에는 받아쓰기가 없어요.',
  service: '폰의 받아쓰기 기능을 쓸 수 없었어요. 한 번 더 눌러 보고, 그래도 안 되면 녹음부터 해 보세요.',
  failed: '받아쓰기를 시작하지 못했어요. 한 번 더 눌러 주세요.',
  sound: NO_SOUND,
};
const NO_EAR = ['offline', 'unsupported', 'service']; // 받아쓰기 대신 녹음을 권할 때

export default function say({ render, go, here }) {
  const at = Math.min(load().test.at, SENTENCES.length - 1);
  const s = SENTENCES[at];
  let phase = 'idle'; // idle, starting(마이크 켜는 중), live(듣는 중), writing(받아쓰는 중)
  let problem = null;
  let played = false; // 이 문장을 한 번이라도 들었는지
  const player = createPlayer(render); // 소리 이름: hear, slow
  let fresh = false; // 방금 나온 결과면 형광펜이 그어지는 움직임을 보여 줌
  let job = null;

  const tries = () => heardTries(load(), s.id);
  const last = () => tries().at(-1);
  const finished = () => tries().some((t) => t.ok) || tries().length >= MAX_TRIES;

  // 안내 글: 지금 무엇을 하면 되는지 늘 한곳에서 알려 줌
  function note() {
    if (phase === 'starting') return ['마이크를 켜는 중이에요.'];
    if (phase === 'live') return ['듣고 있어요. 지금 말해 주세요.'];
    if (phase === 'writing') return ['받아쓰는 중이에요.'];
    if (problem) return [PROBLEM[problem]];
    const t = last();
    if (!t) return [played ? '이제 말하기를 한 번 누르고 따라 말해 보세요.' : '먼저 듣기를 눌러 들어 보세요. 그다음 따라 말해요.'];
    if (t.ok) {
      const all = compare(s, t.alts).words.every((w) => w.heard);
      return [all ? '잘 들렸어요!' : '알아들었어요. 점선을 그은 말만 조금 덜 또렷했어요.'];
    }
    return ['이렇게 들렸어요.', t.heard, finished() ? '괜찮아요. 다음 문장으로 가요.' : '한 번 더 말해 볼까요?'];
  }

  function next() {
    if (load().test.endedAt) { // 결과를 본 뒤 남은 문장을 하는 중
      const rest = result(load()).left.map((id) => SENTENCES.findIndex((x) => x.id === id)).filter((i) => i > at);
      if (rest.length) go('say', rest[0]); else go('done');
    } else if (at < SENTENCES.length - 1) go('say', at + 1);
    else go('record');
  }

  async function speak() {
    stopAudio();
    problem = null;
    fresh = false;
    if (!navigator.onLine) { problem = 'offline'; render(); return; }
    phase = 'starting';
    render();
    job = listenOnce({
      onLive: () => { phase = 'live'; render(); },
      onEnd: () => { phase = 'writing'; render(); },
    });
    const heard = await job.done;
    if (heard.why === 'not-allowed' && (await askMic()) === null) heard.why = 'service'; // 마이크는 되는데 받아쓰기만 막힘
    const r = compare(s, heard.alts);
    update((st) => {
      (st.test.tries[s.id] ??= []).push({ ok: r.ok, heard: r.heard, alts: heard.alts, conf: heard.conf, ms: heard.ms, why: heard.why, code: heard.code ?? null });
    });
    if (!here()) return;
    phase = 'idle';
    problem = heard.why;
    fresh = !heard.why;
    render();
  }

  async function listen(which) {
    played = true;
    problem = null;
    fresh = false;
    const how = await player.play(which, clip(s.id, which === 'slow'));
    if (how === 'next') return;
    if (how === 'fail') problem = 'sound';
    render();
  }

  function mainButton() {
    if (phase === 'starting') return button('stop', '멈추기', { kind: 'big' });
    if (phase === 'live') return button('stop', '다 말했어요', { kind: 'big live', wave: true });
    if (phase === 'writing') return button('stop', '받아쓰는 중', { kind: 'big', off: true });
    if (finished()) return button('next', at < SENTENCES.length - 1 ? '다음 문장' : '다음으로', { kind: 'big', pic: 'next' });
    return button('speak', '말하기', { kind: 'big', pic: 'mic' });
  }

  return {
    act: {
      hear: () => listen('hear'),
      slow: () => listen('slow'),
      speak,
      retry: speak,
      stop() { if (phase === 'live') { phase = 'writing'; render(); } job?.stop(); },
      next,
      hangul() { fresh = false; update((st) => { st.prefs.hangul = !st.prefs.hangul; }); render(); },
      record: () => go('record'),
      voices: () => go('voice'),
    },
    pause: () => job?.stop(),
    say: () => (problem === 'not-allowed' ? BLOCKED : note().filter(Boolean).join(' ')),
    view() {
      const head = progress(at, SENTENCES.length, `문장 ${at + 1} / ${SENTENCES.length}`);
      if (problem === 'not-allowed') return page({ name: 'blocked', head, main: blockedMain(), side: blockedSide() });
      const [lead, heard, tail] = note();
      const words = last() && phase === 'idle' ? compare(s, last().alts).words : null;
      const idle = phase === 'idle';
      return page({
        name: 'say',
        head,
        main: sentence(s, { words, fresh, hangul: load().prefs.hangul }),
        side: `
          <div class="note"><p>${esc(lead)}</p>${heard ? `<p class="heard" lang="en">${esc(heard)}</p>` : ''}${tail ? `<p>${esc(tail)}</p>` : ''}</div>
          ${listenButtons({ off: !idle, playing: player.now })}
          ${mainButton()}
          <div class="slot">
            ${NO_EAR.includes(problem) ? button('record', '녹음부터 해 보기', { kind: 'text' }) : ''}
            ${idle && !finished() ? button('next', '건너뛰기', { kind: 'text' }) : ''}
          </div>`,
      });
    },
  };
}
