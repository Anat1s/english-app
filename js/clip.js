// 미리 만들어 둔 영어 소리. 파일 이름은 글자로 정해서, 글자가 같으면 같은 소리를 씀
// 만드는 법은 tools/voice/make.py
export const slug = (text) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const clip = (text, slow = false) => `./audio/${slug(text)}${slow ? '-slow' : ''}.mp3`;

// 블록으로 나뉜 문장을 끝 부호까지 붙여 한 문장으로
export const written = (chunks, ko) => `${chunks.map(([text]) => text).join(' ').replace(/[.?]$/, '')}${ko.endsWith('?') ? '?' : '.'}`;

// 문장 틀의 빈칸을 채움
export const filled = (frame, text) => frame.replace('___', text);

// 한 단원에서 소리로 들려주는 글 전부. 파일 이름이 같으면 하나만
export function soundsOf(unit) {
  const texts = unit.days.flatMap((d) => [
    ...[d.warmup, ...(d.sentences ?? []), ...(d.swaps ?? [])].flatMap((s) => s?.en ?? []),
    ...d.talk.lines.flatMap((l) => l.app ?? []),
    ...(d.grammar ? [...d.grammar.puzzles.map((p) => written(p.en, p.ko)), written(d.grammar.compare.en, d.grammar.compare.ko.at(-1)[0])] : []),
    ...(d.words ?? []).flatMap((w) => [w.en, w.pair.en]),
    ...d.write.frames.flatMap((f) => f.ideas.map((idea) => filled(f.en, idea))),
  ]);
  const seen = new Set();
  return texts.filter((t) => !seen.has(slug(t)) && seen.add(slug(t)));
}
