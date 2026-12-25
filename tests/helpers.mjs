// 시험에서만 쓰는 가짜 저장소
export function fakeStorage(init = {}) {
  const map = new Map(Object.entries(init));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
    keys: () => [...map.keys()],
  };
}

// 앱을 껐다 켠 것처럼 모듈을 새로 읽음
let n = 0;
export const freshImport = (path) => import(`${new URL(path, import.meta.url).href}?run=${++n}`);
