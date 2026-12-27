// 학습 기록 저장 (이 폰의 localStorage 에만)
// GAIN LAB과 같은 주소를 나눠 쓰므로 키는 반드시 english-app 으로 시작할 것
const KEY = 'english-app.v1'; // 내용의 모양이 바뀌어도 이 이름은 그대로 둠. 모양은 version 으로 구분
const VERSION = 2;
const ENOUGH = 7; // 마이크 시험 10문장 가운데 이만큼 들렸으면 받아쓰기가 기본

const fresh = () => ({
  version: VERSION,
  ready: false, // 처음 화면(설치, 마이크 허용)을 지났는지
  level: null, // 실력 확인 결과 { date, unit, hangul, answers }
  prefs: { hangul: false, mode: null }, // 한글 발음을 처음부터 보기, 말하기 방식 listen(받아쓰기) record(녹음) null(폰이 되는 대로)
  items: {}, // 단어와 문장의 복습 기록 (records.js)
  days: {}, // 마친 수업: 날 번호 -> { first, last, times, ms, said, miss, skip, hint }
  lessons: {}, // 하다 만 수업: 날 번호 -> 어디까지 했는지 (lesson.js). 0 은 복습만 하는 수업
  now: null, // 지금 열려 있는 수업의 날 번호
  lines: [], // 한 줄 쓰기 { day, date, text }
  log: [], // 최근에 말한 것 (usage.js)
});

const isMap = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);

// 첫 단계였던 마이크 시험의 결과로 말하기 방식을 정함
function fromTest(test) {
  const tries = isMap(test?.tries) ? Object.values(test.tries) : [];
  const heard = tries.filter((list) => list.some((t) => t.ok)).length;
  return {
    ready: Boolean(test?.startedAt || tries.length),
    prefs: { mode: heard >= ENOUGH ? 'listen' : test?.endedAt ? 'record' : null },
  };
}

function migrate(data) {
  const base = fresh();
  if (!isMap(data)) return base;
  const old = data.version === VERSION ? data : { ...data, ...fromTest(data.test) };
  const state = { ...base, ...old, version: VERSION, prefs: { ...base.prefs, ...old.prefs } };
  for (const [key, empty] of Object.entries(base)) {
    if (isMap(empty) && !isMap(state[key])) state[key] = empty;
    if (Array.isArray(empty) && !Array.isArray(state[key])) state[key] = empty;
  }
  return state;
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

export const isStorageOk = () => storageOk;

// 크롬 탭과 설치한 앱처럼 두 곳에 열려 있을 때, 다른 쪽에서 기록을 바꾸면 알려 줌
export const onOtherWindow = (tell) => addEventListener('storage', (e) => { if (e.key === KEY) tell(); });
