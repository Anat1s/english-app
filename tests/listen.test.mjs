import test from 'node:test';
import assert from 'node:assert/strict';
import { canListen, listenOnce } from '../js/listen.js';

// 폰의 받아쓰기 기능을 흉내 냄. script 가 시작한 뒤 무슨 일이 일어날지 정함
function phone(script) {
  const log = [];
  class Fake {
    start() { log.push('start'); setTimeout(() => script(this, log), 0); }
    stop() { log.push('stop'); this.onStop?.(); }
    abort() { log.push('abort'); this.onAbort?.(); }
  }
  globalThis.webkitSpeechRecognition = Fake;
  return log;
}
const words = (...alts) => {
  const result = Object.assign(alts.map(([transcript, confidence]) => ({ transcript, confidence })), { isFinal: true });
  return { resultIndex: 0, results: [result] };
};
const fast = { maxMs: 60, graceMs: 30, startMs: 60, leadMs: 5 };

test('받아쓰기가 없는 브라우저를 알아본다', async () => {
  delete globalThis.webkitSpeechRecognition;
  delete globalThis.SpeechRecognition;
  assert.equal(canListen(), false);
  assert.equal((await listenOnce().done).why, 'unsupported');
  phone(() => {});
  assert.equal(canListen(), true);
});

test('들은 말의 후보를 폰이 준 순서대로 돌려준다', async () => {
  phone((r) => { r.onstart?.(); r.onresult(words(['I like coffee', 0.9], ['I like copy', 0.4])); r.onend(); });
  const heard = await listenOnce(fast).done;
  assert.equal(heard.why, null);
  assert.deepEqual(heard.alts, ['I like coffee', 'I like copy']);
  assert.equal(heard.conf, 0.9);
  assert.ok(heard.ms >= 0);
});

test('빈 결과나 결과 없는 끝은 아무 말도 못 들은 것이다', async () => {
  phone((r) => { r.onresult(words(['', 0])); r.onend(); });
  assert.equal((await listenOnce(fast).done).why, 'no-speech');
  phone((r) => { r.onend(); });
  assert.equal((await listenOnce(fast).done).why, 'no-speech');
});

test('마이크는 켜졌는데 폰이 끝까지 대답하지 않아도 정해진 시간 안에 돌아온다', async () => {
  const log = phone((r) => { r.onstart(); });
  const t = performance.now();
  assert.equal((await listenOnce(fast).done).why, 'timeout');
  assert.ok(performance.now() - t < 400);
  assert.deepEqual(log, ['start', 'stop', 'abort']);
});

test('마이크가 아예 켜지지 않아도 정해진 시간 안에 돌아온다', async () => {
  const log = phone(() => {});
  const t = performance.now();
  assert.equal((await listenOnce(fast).done).why, 'timeout');
  assert.ok(performance.now() - t < 400);
  assert.equal(log.at(-1), 'abort');
});

test('허용 창을 읽는 동안은 말하는 시간으로 세지 않는다', async () => {
  phone((r) => { setTimeout(() => { r.onstart(); r.onresult(words(['hi', 1])); r.onend(); }, 120); });
  const heard = await listenOnce({ maxMs: 40, graceMs: 20, startMs: 1000, leadMs: 5 }).done;
  assert.deepEqual(heard.alts, ['hi']);
});

test('결과를 준 뒤 끝났다는 신호가 없어도 오래 기다리지 않는다', async () => {
  phone((r) => { r.onstart(); r.onresult(words(['where is the bathroom', 0.9])); });
  const t = performance.now();
  const heard = await listenOnce({ maxMs: 5000, graceMs: 30 }).done;
  assert.deepEqual(heard.alts, ['where is the bathroom']);
  assert.ok(performance.now() - t < 1500);
});

test('나눠서 준 결과는 이어 붙이고 같은 후보는 한 번만 남긴다', async () => {
  const seg = (...t) => t.map((transcript) => ({ transcript, confidence: 0.5 }));
  phone((r) => { r.onresult({ results: [seg('can you', 'can u'), seg(' help me')] }); r.onend(); });
  assert.deepEqual((await listenOnce(fast).done).alts, ['can you help me', 'can u help me']);
  phone((r) => { r.onresult(words(['hi', 1], ['hi', 0], ['', 0])); r.onend(); });
  assert.deepEqual((await listenOnce(fast).done).alts, ['hi']);
});

test('시간이 다 됐을 때 멈추라고 하면 그때까지 들은 말을 돌려준다', async () => {
  phone((r) => { r.onStop = () => { r.onresult(words(['do you like music', 0.8])); r.onend(); }; r.onstart(); });
  const heard = await listenOnce(fast).done;
  assert.deepEqual(heard.alts, ['do you like music']);
});

test('말을 마쳤다고 누르면 바로 멈추고 결과를 받는다', async () => {
  phone((r) => { r.onStop = () => { r.onresult(words(['how much is this', 0.8])); r.onend(); }; r.onstart(); });
  const job = listenOnce({ maxMs: 5000, graceMs: 30 });
  await new Promise((ok) => setTimeout(ok, 5));
  job.stop();
  assert.deepEqual((await job.done).alts, ['how much is this']);
});

test('마이크가 막혀 있거나 인터넷이 없으면 까닭을 알려 준다', async () => {
  const cases = {
    'not-allowed': 'not-allowed', 'service-not-allowed': 'not-allowed', 'audio-capture': 'no-mic',
    network: 'network', 'no-speech': 'no-speech', aborted: 'no-speech', 'language-not-supported': 'failed',
  };
  for (const [error, why] of Object.entries(cases)) {
    phone((r) => { r.onerror({ error }); r.onend(); });
    const heard = await listenOnce(fast).done;
    assert.equal(heard.why, why, error);
    assert.equal(heard.code, error);
    assert.deepEqual(heard.alts, []);
  }
});

test('시작부터 실패해도 멈추지 않고 까닭을 돌려준다', async () => {
  globalThis.webkitSpeechRecognition = class { start() { throw new Error('이미 켜짐'); } abort() {} stop() {} };
  assert.equal((await listenOnce(fast).done).why, 'failed');
});

test('준비만 됐을 때가 아니라 마이크에 소리가 들어오기 시작할 때 말하라고 알린다', async () => {
  const log = [];
  phone((r) => {
    r.onstart();
    setTimeout(() => { log.push('마이크 켜짐'); r.onaudiostart(); r.onsoundstart?.(); }, 60);
    setTimeout(() => { r.onresult(words(['hi', 1])); r.onend(); }, 90);
  });
  await listenOnce({ onLive: () => log.push('말하세요') }).done;
  assert.deepEqual(log, ['마이크 켜짐', '말하세요']);
});

test('마이크가 켜졌다는 신호를 안 주는 폰에서도 잠시 뒤 말하라고 알린다', async () => {
  let live = 0;
  phone((r) => { r.onstart(); setTimeout(() => { r.onresult(words(['hi', 1])); r.onend(); }, 60); });
  await listenOnce({ leadMs: 20, onLive: () => { live++; } }).done;
  assert.equal(live, 1);
});

test('폰이 듣기를 끝내면, 글이 오기 전에 다 들었다고 알린다', async () => {
  const log = [];
  phone((r) => {
    r.onstart(); r.onaudiostart(); r.onaudioend();
    setTimeout(() => { r.onresult(words(['hi', 1])); r.onend(); }, 20);
  });
  await listenOnce({ onLive: () => log.push('말하세요'), onEnd: () => log.push('다 들었어요') }).done;
  assert.deepEqual(log, ['말하세요', '다 들었어요']);
});

test('시작했다는 말만 하고 조용한 폰에서도 13초 안에 끝난다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  phone((r) => { r.onstart(); });
  let why = null;
  let live = 0;
  listenOnce({ onLive: () => { live++; } }).done.then((heard) => { why = heard.why; });
  const pass = (ms) => { for (let i = 0; i < ms; i += 10) t.mock.timers.tick(10); };
  pass(1000);
  assert.equal(live, 0, '마이크가 켜지는 데 1초 넘게 걸리는 폰도 있어서 바로 말하라고 하지 않음');
  pass(11000);
  await Promise.resolve();
  assert.equal(why, null, '늦게 오는 답을 기다려 줌');
  pass(1100);
  await Promise.resolve();
  assert.equal(live, 1);
  assert.equal(why, 'timeout');
});
