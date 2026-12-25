import test from 'node:test';
import assert from 'node:assert/strict';
import { askMic, canRecord, recordOnce } from '../js/record.js';

// 마이크와 녹음 기능을 흉내 냄. samples 는 마이크에 들어온 소리 크기
function phone({ samples = 0.3, refuse = null, chunk = 'x'.repeat(2000) } = {}) {
  const log = [];
  const track = { stop: () => log.push('mic-off') };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    mediaDevices: { getUserMedia: async () => {
      if (refuse) throw Object.assign(new Error(refuse), { name: refuse });
      log.push('mic-on');
      return { getTracks: () => [track] };
    } },
  } });
  globalThis.MediaRecorder = class {
    state = 'inactive';
    mimeType = 'audio/webm';
    start() { this.state = 'recording'; log.push('rec'); }
    stop() {
      this.state = 'inactive';
      setTimeout(() => { if (chunk) this.ondataavailable({ data: new Blob([chunk]) }); this.onstop(); }, 0);
    }
  };
  globalThis.AudioContext = class {
    createAnalyser() { return { fftSize: 0, getFloatTimeDomainData: (a) => a.fill(samples) }; }
    createMediaStreamSource() { return { connect() {} }; }
    async resume() {}
    async close() { log.push('meter-off'); }
  };
  URL.createObjectURL = () => 'blob:mine';
  return log;
}

test('녹음 기능이 있는지 알아본다', () => {
  phone();
  assert.equal(canRecord(), true);
  delete globalThis.MediaRecorder;
  assert.equal(canRecord(), false);
});

test('멈추면 들어 볼 수 있는 소리를 주고 마이크를 끈다', async () => {
  const log = phone();
  const job = recordOnce({ maxMs: 5000 });
  setTimeout(() => job.stop(), 120);
  const r = await job.done;
  assert.equal(r.why, null);
  assert.equal(r.url, 'blob:mine');
  assert.ok(r.peak > 0.2, String(r.peak));
  assert.ok(log.includes('mic-off') && log.includes('meter-off'));
});

test('누르지 않아도 정해진 시간이 되면 스스로 끝난다', async () => {
  phone();
  const t = performance.now();
  assert.equal((await recordOnce({ maxMs: 80 }).done).why, null);
  assert.ok(performance.now() - t < 500);
});

test('소리가 거의 없으면 크기로 알 수 있다', async () => {
  phone({ samples: 0.0005 });
  const r = await recordOnce({ maxMs: 80 }).done;
  assert.ok(r.peak < 0.01);
});

test('마이크를 허용하지 않았거나 없으면 까닭을 알려 준다', async () => {
  for (const [refuse, why] of [['NotAllowedError', 'not-allowed'], ['NotFoundError', 'no-mic'], ['AbortError', 'failed']]) {
    phone({ refuse });
    assert.equal((await recordOnce({ maxMs: 80 }).done).why, why);
  }
});

test('녹음된 것이 없으면 실패로 알려 주고 마이크는 끈다', async () => {
  const log = phone({ chunk: '' });
  assert.equal((await recordOnce({ maxMs: 80 }).done).why, 'failed');
  assert.ok(log.includes('mic-off'));
});

test('마이크가 켜지기 전에 멈춤을 눌러도 마이크가 켜진 채 남지 않는다', async () => {
  const log = phone();
  const job = recordOnce({ maxMs: 5000 });
  job.stop();
  const r = await job.done;
  assert.equal(r.why, 'no-speech');
  assert.ok(!log.includes('mic-on') || log.includes('mic-off'));
});

test('시작할 때 마이크 허용만 묻고 마이크는 바로 끈다', async () => {
  const log = phone();
  assert.equal(await askMic(), null);
  assert.deepEqual(log, ['mic-on', 'mic-off']);
  phone({ refuse: 'NotAllowedError' });
  assert.equal(await askMic(), 'not-allowed');
});
