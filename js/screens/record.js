// 녹음해서 비교하기. 받아쓰기가 안 되는 곳에서 쓸 방법을 한 번 해 봄
import { SENTENCES, clip } from '../data/mic-test.js';
import { load, update } from '../store.js';
import { canRecord, recordOnce, forget } from '../record.js';
import { play, stopAudio } from '../audio.js';
import { button, esc, page } from '../ui.js';
import { NO_SOUND, listenButtons, sentence } from '../sentence.js';
import { BLOCKED, blockedMain, blockedSide } from './blocked.js';

const QUIET = 0.02; // 이보다 작으면 거의 안 들어온 소리
const s = SENTENCES[0];

export default function record({ render, go, here }) {
  let phase = 'idle'; // idle, starting, live
  let playing = null; // 지금 나오는 소리: hear, slow, first(이어 듣기의 원래 소리), mine(내 소리)
  let compared = false;
  let problem = canRecord() ? null : 'failed';
  let mine = null;
  let job = null;

  function note() {
    if (phase === 'starting') return '마이크를 켜는 중이에요.';
    if (phase === 'live') return '녹음하고 있어요. 지금 말해 주세요.';
    if (playing === 'first') return '원래 소리예요.';
    if (playing === 'mine') return '내 소리예요.';
    if (problem === 'sound') return NO_SOUND;
    if (problem) return '녹음하지 못했어요. 한 번 더 누르거나, 건너뛰어도 돼요.';
    if (compared) return '내 목소리가 잘 들렸나요?';
    if (mine && mine.peak < QUIET) return '소리가 아주 작게 들어왔어요. 폰을 가까이 두고 다시 녹음하거나, 그대로 들어 보세요.';
    if (mine) return '녹음했어요. 원래 소리와 내 소리를 이어서 들어 보세요.';
    return '문장을 듣고, 녹음하기를 한 번 누르고 따라 말해 보세요.';
  }

  const drop = () => { if (mine) forget(mine.url); mine = null; };

  async function listen(which) {
    problem = null;
    const sound = play(clip(s.id, which === 'slow'));
    playing = which;
    render();
    const how = await sound;
    if (how === 'stop') return;
    playing = null;
    if (how === 'fail') problem = 'sound';
    render();
  }

  async function rec() {
    stopAudio();
    playing = null;
    drop();
    problem = null;
    compared = false;
    phase = 'starting';
    render();
    job = recordOnce({ onLive: () => { phase = 'live'; render(); } });
    const got = await job.done;
    if (!here()) { if (got.url) forget(got.url); return; }
    phase = 'idle';
    if (got.why) {
      problem = got.why;
      update((st) => { st.test.record = 'failed'; });
    } else mine = got;
    render();
  }

  async function both() {
    compared = true;
    problem = null;
    for (const [name, src] of [['first', clip(s.id)], ['mine', mine.url]]) {
      const sound = play(src);
      playing = name;
      render();
      if (await sound === 'stop') return; // 다른 소리나 마이크로 넘어감
    }
    playing = null;
    render();
  }

  const done = (word) => {
    update((st) => { if (word) st.test.record = word; else st.test.record ??= 'skipped'; });
    const { test } = load();
    go(test.voice.f && test.voice.m && test.endedAt ? 'done' : 'voice');
  };

  function mainButton() {
    if (phase === 'starting') return button('stop', '마이크 켜는 중', { kind: 'big', off: true });
    if (phase === 'live') return button('stop', '다 말했어요', { kind: 'big live', wave: true });
    if (!mine) return button('rec', '녹음하기', { kind: 'big', pic: 'mic' });
    if (!compared) return button('both', '이어서 듣기', { kind: 'big', pic: 'speaker' });
    return `<div class="pair">${button('good', '잘 들렸어요', { kind: 'big' })}${button('bad', '잘 안 들렸어요', { kind: 'big soft' })}</div>`;
  }

  function smallButtons() {
    if (phase !== 'idle') return '';
    if (!mine) return button('skip', '건너뛰기', { kind: 'text' });
    return (compared ? button('both', '이어서 듣기', { kind: 'text' }) : '') + button('rec', '다시 녹음하기', { kind: 'text' });
  }

  return {
    act: {
      hear: () => listen('hear'),
      slow: () => listen('slow'),
      hangul() { update((st) => { st.prefs.hangul = !st.prefs.hangul; }); render(); },
      rec,
      retry: rec,
      stop: () => job?.stop(),
      both,
      good: () => done('heard'),
      bad: () => done('quiet'),
      skip: () => done(null),
      voices: () => go('voice'),
    },
    leave() { job?.stop(); },
    say: () => (problem === 'not-allowed' ? BLOCKED : note()),
    view() {
      if (problem === 'not-allowed') return page({ name: 'blocked', main: blockedMain(), side: blockedSide() });
      return page({
        name: 'record',
        main: `
          <p class="lead"><b>내 목소리 들어 보기</b><br>받아쓰기가 안 되는 곳에서는 이렇게 연습해요.</p>
          ${sentence(s, { hangul: load().prefs.hangul })}`,
        side: `
          <div class="note"><p>${esc(note())}</p></div>
          ${listenButtons({ off: phase !== 'idle', playing })}
          ${mainButton()}
          <div class="slot">${smallButtons()}</div>`,
      });
    },
  };
}
