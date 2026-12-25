// 학습 기록 저장 (이 폰의 localStorage 에만)
// GAIN LAB과 같은 주소를 나눠 쓰므로 키는 반드시 english-app 으로 시작할 것
const KEY = 'english-app.v1';
const VERSION = 1;

const freshTest = () => ({
  step: 'start', // start, say, record, voice, done
  at: 0, // 몇 번째 문장인지 (0부터)
  tries: {}, // 문장 id -> [{ ok, heard, conf, ms, why, alts }]
  record: null, // 녹음 해보기 결과: heard, quiet, failed, skipped
  voice: { f: null, m: null }, // 고른 목소리 id
  startedAt: null,
  endedAt: null,
});
const fresh = () => ({ version: VERSION, test: freshTest(), prefs: { hangul: false } });

function migrate(data) {
  const base = fresh();
  if (!data || typeof data !== 'object' || Array.isArray(data)) return base;
  const test = data.test ?? {};
  return {
    ...base,
    ...data,
    version: VERSION,
    test: { ...base.test, ...test, voice: { ...base.test.voice, ...test.voice } },
    prefs: { ...base.prefs, ...data.prefs },
  };
}

let memory = null;
let storageOk = true;

export function load() {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    memory = raw ? migrate(JSON.parse(raw)) : fresh();
  } catch (e) {
    storageOk = e instanceof SyntaxError; // 내용이 깨진 것과 저장이 막힌 것을 구분
    memory = fresh();
  }
  return memory;
}

// 기록은 항상 이 함수로 바꿈 (바꾸고 바로 저장)
export function update(change) {
  change(load());
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
    storageOk = true;
  } catch {
    storageOk = false;
  }
}

// 시험만 처음부터. 보기 설정은 남겨 둠
export function reset() {
  update((s) => { s.test = freshTest(); });
}

export const isStorageOk = () => storageOk;
