// 말하기 하나의 흐름. 누르고 말하면 들린 말을 보여 주고, 두 번 안에 안 되면 다시 들려주고 넘어감
// 방식은 둘: 받아쓰기(listen)와 녹음해서 견주어 듣기(record). 받아쓰기가 안 되면 저절로 녹음으로 함
// 화면 조각(parts)은 여기서 준 line(문장), side(안내 글과 버튼)를 자리에 놓기만 함
import { stopAudio } from './audio.js';
import { clip } from './clip.js';
import { hintsOf } from './hint.js';
import { canListen, listenOnce } from './listen.js';
import { hears } from './match.js';
import { askMic, forget, recordOnce } from './record.js';
import { dayKey } from './records.js';
import { LISTEN, NO_SOUND, line, soundButtons } from './sentence.js';
import { load, update } from './store.js';
import { button, esc } from './ui.js';
import { note as keep } from './usage.js';

const TRIES = 2;
const QUIET = 0.02; // 녹음의 가장 큰 소리가 이보다 작으면 거의 안 들어온 것
const REST = 5 * 60e3; // 받아쓰기가 안 됐으면 이만큼은 녹음으로 함

const PROBLEM = {
  'no-speech': '소리를 못 들었어요. 폰을 조금 더 가까이 두고 다시 말해 보세요.',
  'no-mic': '마이크를 쓸 수 없어요. 통화나 녹음 앱이 켜져 있으면 닫고 다시 눌러 주세요.',
  quiet: '소리가 아주 작게 들어왔어요. 폰을 조금 더 가까이 두고 다시 말해 보세요.',
  network: '인터넷이 끊겨서 녹음으로 바꿨어요. 다시 누르고 말해 주세요.',
  service: '받아쓰기가 안 돼서 녹음으로 바꿨어요. 다시 누르고 말해 주세요.',
  timeout: '폰이 대답하지 않았어요. 한 번 더 눌러 주세요.',
  failed: '마이크를 켜지 못했어요. 한 번 더 눌러 주세요.',
  sound: NO_SOUND,
};

let deafUntil = -Infinity; // 받아쓰기를 쉬는 때
let silent = 0; // 폰이 잇달아 대답하지 않은 횟수
addEventListener('online', () => { deafUntil = -Infinity; });
const canHear = () => canListen() && navigator.onLine && performance.now() > deafUntil;

// goal: 말할 문장(lesson.js), kind: 할 일의 종류, lead: 처음에 보여 줄 안내 글, player: 화면의 재생기
// echo: 숨은 문장을 맞게 말한 뒤 바른 소리를 들려줄지
// onOver: 결과가 났을 때. pass 통함, miss 두 번 다 안 됨, good 녹음을 듣고 됐다고 함, skip 바로 넘어감
export function createSpeak({ goal, kind, lead, echo = true, player, render, here, onOver }) {
  const words = goal.en.split(' ');
  const hints = hintsOf(goal.en, goal.keep);
  let level = goal.hidden ? 0 : hints.length - 1; // 힌트를 얼마나 봤는지. 맨 끝이면 문장이 다 보임
  const open = [...hints[level]]; // 단어마다 보이는지. 알아들은 단어도 보이게 됨
  let phase = 'idle'; // starting 마이크 켜는 중, live 듣는 중, writing 받아쓰는 중
  let problem = null;
  let tries = 0;
  let last = null; // 마지막에 들은 것 (match.js 의 hears)
  let over = null; // pass 통함, miss 두 번 다 안 됨, skip 지금은 말 못 함
  let hushed = false; // 소리가 거의 없는 녹음을 한 번 돌려보냈는지
  let take = null; // 녹음한 내 소리
  let fresh = false; // 방금 나온 결과를 그리는 중이면 형광펜이 그어지는 움직임을 보여 줌
  let job = null;

  const told = () => level === hints.length - 1; // 힌트로 문장을 다 봤는지
  const seen = () => Boolean(over || take) || open.every(Boolean);
  const way = () => (load().prefs.mode === 'record' || !canHear() ? 'record' : 'listen');
  const log = (tried) => update((s) => keep(s, { date: dayKey(), kind, id: goal.id, way: 'listen', ok: false, heard: '', why: null, code: null, ms: 0, conf: null, ...tried }, goal));

  // 눌러서 듣는 소리. 못 틀면 알려 줌
  async function hear(name, src) {
    problem = null;
    const how = await player.play(name, src);
    if (how === 'next') return;
    if (how === 'fail') problem = 'sound';
    render();
  }
  // 저절로 나오는 소리. 못 틀어도 안내 글을 가리지 않음
  async function play(src) {
    if ((await player.play('hear', src)) !== 'next') render();
  }

  function finish(how) {
    over = how;
    render();
    if (how === 'miss' || (goal.hidden && echo)) play(clip(goal.en)); // 말한 뒤에 바른 소리를 한 번 더
    onOver(how);
  }

  async function speak() {
    stopAudio();
    problem = null;
    drop();
    phase = 'starting';
    render();
    const live = () => { phase = 'live'; render(); };
    if (way() === 'record') {
      job = recordOnce({ onLive: live });
      recorded(await job.done);
    } else {
      job = listenOnce({ onLive: live, onWait: () => { phase = 'starting'; render(); }, onEnd: () => { phase = 'writing'; render(); } });
      await heard(await job.done);
    }
  }

  async function heard(got) {
    let { why } = got;
    if (why === 'not-allowed' && (await askMic()) === null) why = 'service'; // 마이크는 되는데 받아쓰기만 막힘
    if (!here()) return;
    phase = 'idle';
    if (why === 'stopped') { render(); return; }
    silent = why === 'timeout' || why === 'failed' ? silent + 1 : 0;
    if (silent >= 2) why = 'service';
    if (why === 'service' || why === 'network') { deafUntil = performance.now() + REST; silent = 0; }
    const r = why ? null : hears(goal, got.alts);
    log({ ok: Boolean(r?.ok), heard: r?.heard ?? '', why, code: got.code, ms: got.ms, conf: got.conf, ...(got.again && { again: true }) });
    problem = why;
    if (!r) { render(); return; }
    tries += 1;
    last = r;
    fresh = true;
    r.words.forEach((w, i) => { open[i] ||= w.heard; });
    if (r.ok) finish('pass');
    else if (tries >= TRIES) finish('miss');
    else render();
    fresh = false;
  }

  function recorded(got) {
    if (!here()) { if (got.url) forget(got.url); return; }
    phase = 'idle';
    if (got.why === 'stopped') { render(); return; }
    problem = got.why;
    if (got.why) log({ way: 'record', why: got.why, code: got.code });
    else if (got.peak < QUIET && !hushed) {
      hushed = true;
      forget(got.url);
      problem = 'quiet';
      log({ way: 'record', why: 'quiet', ms: got.ms });
    } else {
      take = got;
      last = null; // 앞에서 받아쓴 것은 이 녹음과 상관없음
      both();
      return;
    }
    render();
  }

  // 원래 소리와 내 소리를 이어서
  async function both() {
    for (const [name, src] of [['first', clip(goal.en)], ['mine', take.url]]) {
      const how = await player.play(name, src);
      if (how === 'next') return;
      if (how === 'stop') break;
    }
    render();
  }
  function drop() { if (take) forget(take.url); take = null; }

  const act = {
    speak,
    retry: speak,
    back() { problem = null; render(); },
    stop() { if (phase === 'live' && way() === 'listen') { phase = 'writing'; render(); } job?.stop(); },
    hear: () => hear('hear', clip(goal.en)),
    slow: () => hear('slow', clip(goal.en, true)),
    mine: () => hear('mine', take.url),
    good() { log({ way: 'record', ok: true, ms: take.ms }); over = 'pass'; onOver('good'); },
    hint() {
      problem = null;
      level += 1;
      hints[level].forEach((on, i) => { open[i] ||= on; });
      render();
    },
    skip() {
      const known = seen(); // 이미 다 본 문장이면 바로 넘어감
      problem = null;
      over = 'skip';
      if (known) onOver('skip'); else render();
    },
  };

  // 안내 글: 지금 무엇을 하면 되는지 늘 한곳에서 알려 줌. [글, 들린 말, 이어지는 글]
  function note() {
    if (phase === 'starting') return ['마이크를 켜는 중이에요.'];
    if (phase === 'live') return [way() === 'record' ? '녹음하고 있어요. 지금 말해 주세요.' : '듣고 있어요. 지금 말해 주세요.'];
    if (phase === 'writing') return ['받아쓰는 중이에요.'];
    if (player.now === 'first') return ['원래 소리예요.'];
    if (player.now === 'mine') return ['내 소리예요.'];
    if (problem) return [PROBLEM[problem] ?? PROBLEM.failed];
    if (over === 'skip') return ['눈으로 한 번 읽어 보세요. 다음에 다시 나와요.'];
    if (take) return ['비슷하게 들렸나요?'];
    if (over === 'pass') {
      if (last.other) return ['알아들었어요!'];
      return [last.words.every((w) => w.heard || w.open) ? '잘 들렸어요!' : '알아들었어요. 점선을 그은 말만 조금 덜 또렷했어요.'];
    }
    if (last) return ['이렇게 들렸어요.', last.heard, over ? '괜찮아요. 내일 다시 나와요.' : '한 번 더 말해 볼까요?'];
    if (goal.hidden && told()) return ['이제 보면서 말해 보세요. 내일 다시 나와요.'];
    return [lead];
  }

  function mainButton() {
    if (phase === 'starting') return button('stop', '멈추기', { kind: 'big' });
    if (phase === 'live') return button('stop', '다 말했어요', { kind: 'big live', wave: true });
    if (phase === 'writing') return button('stop', '받아쓰는 중', { kind: 'big', off: true });
    if (over) return button('next', '다음', { kind: 'big', pic: 'next' });
    if (take) return `<div class="pair">${button('good', '됐어요', { kind: 'big' })}${button('speak', '다시', { kind: 'big soft', pic: 'mic' })}</div>`;
    return button('speak', '누르고 말하기', { kind: 'big', pic: 'mic' });
  }

  // 듣기 버튼 줄. 숨긴 문장은 답이 들리지 않게 힌트 버튼만
  function row() {
    const look = { now: player.now, off: phase !== 'idle' };
    if (take) return soundButtons([['hear', '원래 소리'], ['mine', '내 소리']], look);
    if (seen()) return soundButtons(LISTEN, look);
    return button('hint', level === hints.length - 2 ? '다 보기' : '힌트', { off: look.off });
  }

  return {
    act,
    pause: () => job?.stop(),
    leave: drop,
    get over() { return over; },
    get fresh() { return fresh; },
    get blocked() { return problem === 'not-allowed'; },
    get seen() { return seen(); },
    // 다르게 대답해서 통했으면 말한 그대로
    get said() { return over === 'pass' && last?.other ? esc(spoken(last.heard)) : null; },
    hear,
    play,
    line: () => line(words, {
      shown: seen() ? words.map(() => true) : open,
      heard: last && phase === 'idle' && !last.other ? last.words.map((w) => w.heard) : null,
      free: last?.words.map((w) => w.open),
    }),
    text: () => note().filter(Boolean).join(' '),
    // extra: 맨 아래에 더 놓을 버튼
    side({ extra = '' } = {}) {
      const [first, said, then] = note();
      return `
        <div class="note"><p>${esc(first)}</p>${said ? `<p class="heard" lang="en">${esc(said)}</p>` : ''}${then ? `<p>${esc(then)}</p>` : ''}</div>
        ${row()}
        ${mainButton()}
        <div class="slot">${phase === 'idle' ? extra : ''}${phase === 'idle' && !over ? button('skip', '지금은 말 못 해요', { kind: 'text' }) : ''}</div>`;
    },
    // 기록할 결과 (lesson.js 의 settle)
    result() {
      const looked = goal.hidden && told();
      return {
        how: over === 'pass' && looked ? 'miss' : over,
        said: over === 'pass',
        heard: last ? last.words.map((w) => w.heard) : null,
        recalled: over === 'pass' && goal.hidden && !goal.keep && level === 0,
        other: Boolean(last?.other),
        hint: goal.hidden ? level : 0,
        text: last && over === 'pass' && (last.other || goal.open) ? spoken(last.heard) : goal.en,
      };
    },
  };
}

// 받아쓴 말을 문장처럼
const spoken = (text) => `${text[0].toUpperCase()}${text.slice(1)}${/[.?!]$/.test(text) ? '' : '.'}`;
