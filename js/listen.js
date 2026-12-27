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

// startMs: 시작되기를 기다리는 시간(허용 창 포함), leadMs: 시작된 뒤 마이크가 켜지기를 기다리는 시간
// maxMs: 말하는 시간, graceMs: 멈춘 뒤 결과를 기다리는 시간. 마이크가 켜지기 시작한 뒤로는 모두 더해 13초
// quickMs: 켜지고 이 안에 못 들었다고 하면 폰이 덜 준비된 것으로 보고, restMs 뒤에 한 번만 다시 켬
// onLive: 이제 말해도 됨, onWait: 다시 켜는 중, onEnd: 폰이 다 듣고 글로 바꾸는 중
// done -> { why: null, alts, conf, ms, again } 또는 { why: 까닭, code: 폰이 준 말, alts: [], again }. again 은 다시 켰는지
// 까닭 stopped 는 마이크가 켜지기 전에 그만둔 것
export function listenOnce({ startMs = 45000, leadMs = 1500, maxMs = 8000, graceMs = 3500, quickMs = 1200, restMs = 250, onLive, onWait, onEnd } = {}) {
  let stop = () => {};
  const done = new Promise((resolve) => {
    let began = performance.now();
    let started = false;
    let live = false;
    let over = false;
    let asked = false; // 다 말했다고 눌렀거나 시간이 다 됨
    let again = false;
    let code = null;
    let alts = [];
    let conf = null;
    let timer;
    let r = null; // 다시 켜기를 기다리는 동안은 비어 있음
    const wait = (ms, then) => { clearTimeout(timer); timer = setTimeout(then, ms); };
    const finish = (why, what = null) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      const ms = Math.round(performance.now() - began);
      resolve(alts.length ? { why: null, code: null, alts, conf, ms, again } : { why, code: what, alts: [], conf: null, ms, again });
    };
    const giveUp = () => { finish('timeout'); r?.abort(); };
    const goLive = () => { // 이때부터 말해도 첫 단어가 잘리지 않음
      if (live) return;
      live = true;
      began = performance.now();
      wait(maxMs, () => { stop(); onEnd?.(); });
      onLive?.();
    };
    const heardNothing = (what) => {
      if (alts.length || again || asked || code === 'nomatch' || performance.now() - began >= quickMs) { finish('no-speech', what); return; }
      again = true;
      started = false;
      live = false;
      r = null;
      onWait?.();
      wait(restMs, open);
    };

    function open() {
      const mine = new (ear())();
      const on = (fn) => (e) => { if (r === mine && !over) fn(e); }; // 앞에 켰던 것이 늦게 보낸 신호는 버림
      r = mine;
      began = performance.now();
      Object.assign(r, { lang: 'en-US', continuous: false, interimResults: false, maxAlternatives: 5 });
      r.onstart = on(() => {
        if (live) return;
        started = true;
        wait(leadMs, goLive);
      });
      r.onaudiostart = on(goLive);
      r.onaudioend = on(() => { if (live) onEnd?.(); });
      r.onnomatch = on(() => { code = 'nomatch'; }); // 소리는 들었는데 말로 못 알아들음
      r.onresult = on((e) => {
        const heard = readAlts(e.results);
        if (!heard.length) return;
        alts = heard;
        conf = e.results[0][0].confidence || null;
        wait(600, () => finish()); // 끝났다는 신호를 안 주는 폰이 있음
      });
      r.onerror = on((e) => { if (WHY[e.error] === 'no-speech') heardNothing(e.error); else finish(WHY[e.error] ?? 'failed', e.error); });
      r.onend = on(() => heardNothing(code));
      wait(startMs, giveUp);
      try { r.start(); } catch (e) { finish('failed', e.name); }
      // 이미 허용된 마이크라면 허용 창이 없으므로 짧게만 기다림
      globalThis.navigator?.permissions?.query({ name: 'microphone' })
        .then((p) => { if (p.state === 'granted' && r === mine && !started && !live && !over) wait(Math.min(startMs, 6000), giveUp); })
        .catch(() => {});
    }

    if (!canListen()) { finish('unsupported'); return; }
    stop = () => {
      if (over || alts.length) return;
      if (!live) { finish('stopped'); r?.abort(); return; }
      asked = true;
      wait(graceMs, giveUp);
      r.stop();
    };
    open();
  });
  return { done, stop: () => stop() };
}
