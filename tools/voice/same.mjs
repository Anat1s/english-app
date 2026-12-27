// check.py 가 받아쓴 말이 원래 글과 같은지 봄. 다른 것이 있으면 보여 주고 실패로 끝남
import { readFileSync } from 'node:fs';
import { tokens } from '../../js/match.js';

const lines = readFileSync(0, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const SAME = [[/\bsoul\b/gi, 'Seoul']]; // 소리가 같아서 다르게 적힌 것
const text = (words) => words.join(' ');
// 짧은 말은 여러 번 이어 들려주므로, 되풀이해서 받아쓴 것도 같은 것으로 봄
function same({ text: want, heard }) {
  const goal = tokens(want);
  const got = tokens(SAME.reduce((s, [from, to]) => s.replace(from, to), heard));
  return got.length > 0 && text(got) === text(Array(Math.ceil(got.length / goal.length)).fill(goal).flat());
}
const differs = lines.filter((l) => !same(l));
for (const l of differs) console.log(`${l.file.padEnd(34)} ${l.text}  ->  ${l.heard}`);
const loud = lines.map((l) => l.peak);
console.log(`소리 ${lines.length}개, 다르게 들린 것 ${differs.length}개, 길이 ${Math.min(...lines.map((l) => l.seconds))}~${Math.max(...lines.map((l) => l.seconds))}초, 가장 큰 소리 ${Math.min(...loud)}~${Math.max(...loud)}`);
process.exitCode = differs.length ? 1 : 0;
