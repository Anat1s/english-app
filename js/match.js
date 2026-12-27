// 말하려던 문장과 폰이 받아쓴 글을 비교
// 발음 점수가 아니라, 어떤 말이 전해졌는지만 봄

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function numberWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '');
  const [unit, name] = n < 1000 ? [100, 'hundred'] : [1000, 'thousand'];
  return `${numberWords(Math.floor(n / unit))} ${name}${n % unit ? ` ${numberWords(n % unit)}` : ''}`;
}
const readNumber = (digits) => (digits.length > 6 ? digits : numberWords(Number(digits)));
const readMinutes = (m) => (m === '00' ? '' : Number(m) < 10 ? `oh ${Number(m)}` : m);

// 줄인 말을 풀어 씀. 위에서부터 차례로
const OPEN = [
  [/\bwon't\b/g, 'will not'],
  [/\bcan't\b|\bcannot\b/g, 'can not'],
  [/n't\b/g, ' not'],
  [/\blet's\b/g, 'let us'],
  [/\b(it|what)s\b/g, "$1's"],
  [/\bim\b/g, "i'm"],
  [/\b(it|he|she|that|there|here|what|where|who|how|when|name|food|friend)'s\b/g, '$1 is'],
  [/'m\b/g, ' am'],
  [/'re\b/g, ' are'],
  [/'ll\b/g, ' will'],
  [/'ve\b/g, ' have'],
  [/'d\b/g, ' would'],
  [/\bgonna\b/g, 'going to'],
  [/\bwanna\b/g, 'want to'],
  [/\byour\b/g, 'you are'], // you're 와 소리가 같음
  [/\balot\b/g, 'a lot'],
];

// 소리가 같아서 폰이 다르게 적을 수 있는 말
const SOUND = new Map(Object.entries({
  to: 'two too', for: 'four', right: 'write', here: 'hear', no: 'know', by: 'buy bye', there: 'their', see: 'sea',
  eight: 'ate', one: 'won', our: 'hour', meet: 'meat', week: 'weak', where: 'wear', ok: 'okay',
  new: 'knew', tea: 'tee t', read: 'reed', yes: 'yeah yep yup',
}).flatMap(([base, others]) => others.split(' ').map((w) => [w, base])));

// 비교하기 좋은 낱말 목록으로 바꿈: "I’m at 10:15" -> i am at ten fifteen
export function tokens(text) {
  let s = text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'");
  s = s.replace(/\bo'clock\b/g, ' ')
    .replace(/(\d{1,2}):(\d{2})/g, (_, h, m) => `${h} ${readMinutes(m)}`)
    .replace(/\$\s?(\d+)/g, (_, n) => `${n} dollar${n === '1' ? '' : 's'}`);
  for (const [short, long] of OPEN) s = s.replace(short, long);
  return s.replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b\d+\b/g, readNumber)
    .split(' ').filter(Boolean)
    .map((w) => SOUND.get(w) ?? w);
}

// 순서를 지키면서 가장 많이 겹치는 자리를 찾음 (최장 공통 부분 수열). 겹친 target 자리들을 돌려줌
function overlap(target, heard) {
  const best = Array.from({ length: target.length + 1 }, () => new Array(heard.length + 1).fill(0));
  for (let i = target.length - 1; i >= 0; i--) {
    for (let j = heard.length - 1; j >= 0; j--) {
      best[i][j] = target[i] === heard[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
    }
  }
  const hit = new Set();
  for (let i = 0, j = 0; i < target.length && j < heard.length;) {
    if (target[i] === heard[j]) { hit.add(i); i++; j++; }
    else if (best[i + 1][j] >= best[i][j + 1]) i++;
    else j++;
  }
  return hit;
}

// sentence.core 는 꼭 전해져야 하는 말(문장 틀과 핵심 단어)
// alts 는 폰이 준 받아쓰기 후보들. 가장 잘 맞는 것 하나로 판단함
export function compare({ en, core }, alts) {
  const words = en.split(/\s+/);
  const target = words.flatMap((w, at) => tokens(w).map((t) => ({ t, at })));
  const must = new Set();
  const rest = tokens(core);
  target.forEach(({ t }, i) => { if (t === rest[0]) { must.add(i); rest.shift(); } });

  let pick = { ok: false, hit: new Set(), heard: '', score: -1 };
  for (const alt of alts) {
    const heard = tokens(alt);
    if (!heard.length) continue;
    const hit = overlap(target.map((x) => x.t), heard);
    const ok = [...must].every((i) => hit.has(i));
    const score = hit.size + (ok ? 100 : 0);
    if (score > pick.score) pick = { ok, hit, heard: alt.trim(), score };
  }
  return {
    ok: pick.ok,
    heard: pick.heard,
    words: words.map((text, at) => {
      const mine = target.flatMap((x, i) => (x.at === at ? [i] : []));
      return { text, heard: mine.every((i) => pick.hit.has(i)), core: mine.some((i) => must.has(i)) };
    }),
  };
}

// 수업에서 한 말이 통했는지. goal 은 말하려던 문장
// open: 내 말로 바꿔 넣는 자리, also: 이렇게 대답해도 통한 것으로 치는 말. 그렇게 통했으면 other 가 참
export function hears({ en, core, open, also = [] }, alts) {
  const r = compare({ en, core }, alts);
  const words = r.words.map((w) => ({ ...w, open: Boolean(open) && w.text.replace(/[^\w']/g, '') === open }));
  const other = r.ok ? null : also.map((a) => compare({ en: a, core: a }, alts)).find((x) => x.ok);
  return { ok: r.ok || Boolean(other), other: Boolean(other), heard: other?.heard ?? r.heard, words };
}
