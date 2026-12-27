// 힌트는 첫 단어, 절반, 전체 순서로 나옴. 앞의 힌트와 똑같은 것은 건너뜀
const plain = (word) => word.toLowerCase().replace(/[^a-z']/g, '');

// 힌트마다 어떤 단어가 보이는지. 맨 앞은 힌트를 누르기 전, 맨 뒤는 문장 전체
// keep: 처음부터 보여 줄 단어 (바꿔 말하기의 문장 틀)
export function hintsOf(en, keep = () => false) {
  const words = en.split(/\s+/);
  let first = words.map((w) => keep(plain(w)));
  if (first.every(Boolean)) first = words.map(() => false);
  const next = first.indexOf(false);
  const half = Math.ceil(words.length / 2);
  const levels = [
    first,
    first.map((on, i) => on || i === next),
    first.map((on, i) => on || i === next || i < half),
    words.map(() => true),
  ];
  return levels.filter((level, i) => !i || level.join() !== levels[i - 1].join());
}
