// 영어로 한 말을 폰의 받아쓰기 기능으로 글로 바꿈 (Web Speech API)
// 어떤 일이 생겨도 done 은 정해진 시간 안에 꼭 한 번 끝남

const ear = () => globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canListen = () => Boolean(ear());

const WHY = {
  'not-allowed': 'not-allowed', 'service-not-allowed': 'not-allowed', 'audio-capture': 'no-mic',
  network: 'network', 'no-speech': 'no-speech', aborted: 'no-speech',
};

// 받아쓴 글의 후보들. 나눠서 온 결과는 이어 붙임
function readAlts(results) {
  const parts = [...results];
  const count = Math.max(0, ...parts.map((p) => p.length));
  const lines = Array.from({ length: count }, (_, k) => parts.map((p) => (p[k] ?? p[0]).transcript.trim()).join(' ').trim());
  return [...new Set(lines.filter(Boolean))];
}

// maxMs: 말하는 시간, graceMs: 멈춘 뒤 결과를 기다리는 시간, startMs: 마이크가 켜지기를 기다리는 시간(허용 창 포함)
// done -> { why: null, alts, conf, ms } 또는 { why: 까닭, code: 폰이 준 말, alts: [] }
export function listenOnce({ maxMs = 9000, graceMs = 4000, startMs = 45000, onLive } = {}) {
  let stop = () => {};
  const done = new Promise((resolve) => {
    let began = performance.now();
    let live = false;
    let over = false;
    let alts = [];
    let conf = null;
    let timer;
    let r;
    const wait = (ms, then) => { clearTimeout(timer); timer = setTimeout(then, ms); };
    const finish = (why, code = null) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      const ms = Math.round(performance.now() - began);
      resolve(alts.length ? { why: null, code: null, alts, conf, ms } : { why, code, alts: [], conf: null, ms });
    };
    const giveUp = () => { finish('timeout'); r.abort(); };

    if (!canListen()) { finish('unsupported'); return; }
    try {
      r = new (ear())();
      Object.assign(r, { lang: 'en-US', continuous: false, interimResults: false, maxAlternatives: 5 });
      r.onstart = () => {
        if (live || over) return;
        live = true;
        began = performance.now();
        wait(maxMs, () => stop());
        onLive?.();
      };
      r.onresult = (e) => {
        const heard = readAlts(e.results);
        if (!heard.length) return;
        alts = heard;
        conf = e.results[0][0].confidence || null;
        wait(600, () => finish()); // 끝났다는 신호를 안 주는 폰이 있음
      };
      r.onerror = (e) => finish(WHY[e.error] ?? 'failed', e.error);
      r.onend = () => finish('no-speech');
      stop = () => {
        if (over || alts.length) return;
        wait(graceMs, giveUp);
        r.stop();
      };
      wait(startMs, giveUp);
      r.start();
    } catch (e) {
      finish('failed', e.name);
      return;
    }
    // 이미 허용된 마이크라면 허용 창이 없으므로 짧게만 기다림
    globalThis.navigator?.permissions?.query({ name: 'microphone' })
      .then((p) => { if (p.state === 'granted' && !live && !over) wait(Math.min(startMs, 6000), giveUp); })
      .catch(() => {});
  });
  return { done, stop: () => stop() };
}
