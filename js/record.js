// 내 목소리를 잠깐 녹음해서 다시 들려줌. 어디에도 저장하거나 보내지 않음
export const canRecord = () => Boolean(globalThis.MediaRecorder && globalThis.navigator?.mediaDevices?.getUserMedia);

const WHY = { NotAllowedError: 'not-allowed', SecurityError: 'not-allowed', NotFoundError: 'no-mic', NotReadableError: 'no-mic' };

// 마이크 허용만 미리 물어봄. 괜찮으면 null, 아니면 까닭
export async function askMic() {
  try {
    (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop());
    return null;
  } catch (e) {
    return WHY[e?.name] ?? 'failed';
  }
}

// 가장 큰 소리를 재 둠 (0~1). 너무 작으면 '소리가 거의 안 들어왔다'고 알려 주려고
function startMeter(stream) {
  const ctx = new AudioContext();
  ctx.resume();
  const node = ctx.createAnalyser();
  node.fftSize = 2048;
  ctx.createMediaStreamSource(stream).connect(node);
  const wave = new Float32Array(node.fftSize);
  let peak = 0;
  const timer = setInterval(() => {
    node.getFloatTimeDomainData(wave);
    for (const v of wave) peak = Math.max(peak, Math.abs(v));
  }, 40);
  return () => { clearInterval(timer); ctx.close(); return peak; };
}

// done -> { why: null, url, peak, ms } 또는 { why: 까닭, code }. 까닭 stopped 는 마이크가 켜지기 전에 그만둔 것
export function recordOnce({ maxMs = 8000, onLive } = {}) {
  let stopped = false;
  let stop = () => { stopped = true; };
  const run = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    let endMeter = () => 0;
    let timer;
    try {
      if (stopped) return { why: 'stopped', code: null };
      endMeter = startMeter(stream);
      const rec = new MediaRecorder(stream);
      const parts = [];
      const began = performance.now();
      await new Promise((ok, no) => {
        rec.ondataavailable = (e) => parts.push(e.data);
        rec.onstop = ok;
        rec.onerror = no;
        stop = () => { if (rec.state !== 'inactive') rec.stop(); };
        rec.start();
        timer = setTimeout(() => stop(), maxMs);
        onLive?.();
      });
      const blob = new Blob(parts, { type: rec.mimeType });
      const peak = endMeter();
      endMeter = () => 0;
      if (!blob.size) return { why: 'failed', code: 'empty' };
      return { why: null, url: URL.createObjectURL(blob), peak, ms: Math.round(performance.now() - began) };
    } finally {
      clearTimeout(timer);
      endMeter();
      stream.getTracks().forEach((t) => t.stop()); // 마이크를 꺼야 소리가 크게 나옴
    }
  };
  return {
    done: run().catch((e) => ({ why: WHY[e?.name] ?? 'failed', code: e?.name ?? null })),
    stop: () => stop(),
  };
}

export const forget = (url) => URL.revokeObjectURL(url);
