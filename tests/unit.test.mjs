// 수업 내용이 지켜야 할 규칙. 문장이나 단어를 고치면 여기서 걸러짐
import test from 'node:test';
import assert from 'node:assert/strict';
import { UNIT } from '../js/data/unit1.js';
import { tokens, compare } from '../js/match.js';

const { days } = UNIT;
const lessons = days.filter((d) => d.words); // 새로 배우는 날
const talkDay = days.at(-1); // 긴 대화를 하는 날
const HANGUL = /^[가-힣]+( [가-힣]+)*$/;
const KOREAN = /[가-힣].*[.?!]$/;

const items = (d) => [...(d.warmup ? [d.warmup] : []), ...(d.sentences ?? []), ...(d.swaps ?? [])];
const all = days.flatMap(items);
const find = (id) => all.find((s) => s.id === id) ?? assert.fail(`없는 문장: ${id}`);
const mine = (d) => d.talk.lines.filter((l) => l.say);
const theirs = (d) => d.talk.lines.filter((l) => l.app);
const puzzle = (p) => p.en.map(([text]) => text).join(' ');
const KNOWN_BY_ALL = { fine: '괜찮은' }; // 가르치지 않았지만 누구나 먼저 떠올리는 대답

test('다섯 날이고, 나흘은 단어 8개와 문법 한 가지와 문장 3개를 배운다', () => {
  assert.deepEqual(days.map((d) => d.day), [1, 2, 3, 4, 5]);
  assert.equal(lessons.length, 4);
  for (const d of lessons) {
    assert.equal(d.words.length, 8, `${d.day}일차 단어`);
    assert.equal(d.sentences.length, 3, `${d.day}일차 문장`);
    assert.ok(d.grammar.title, `${d.day}일차 문법`);
    assert.ok(d.swaps.length >= 4 && d.swaps.length <= 5, `${d.day}일차 바꿔 말하기`);
  }
  assert.equal(talkDay.sentences, undefined);
  assert.equal(talkDay.grammar, undefined);
});

test('문장과 단어의 이름이 겹치지 않고, 같은 단어를 두 번 가르치지 않는다', () => {
  const ids = [...all.map((s) => s.id), ...lessons.flatMap((d) => d.words.map((w) => w.id))];
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  const texts = [...all, ...lessons.flatMap((d) => d.words)].map((s) => s.en);
  assert.deepEqual(texts.filter((t, i) => texts.indexOf(t) !== i), []);
});

test('문장마다 뜻과 한글 발음이 있고, 그대로 말하면 통과한다', () => {
  for (const s of all) {
    assert.match(s.ko, KOREAN, s.id);
    assert.match(s.hangul, HANGUL, s.id);
    assert.match(s.en, /^[A-Z].*[.?!]$/, s.id);
    assert.ok(s.en.split(' ').length <= 6, `너무 긴 문장: ${s.en}`);
    const rest = tokens(s.core);
    for (const t of tokens(s.en)) if (t === rest[0]) rest.shift();
    assert.deepEqual(rest, [], `core 가 문장과 다름: ${s.en}`);
    const said = compare(s, [s.en]);
    assert.ok(said.ok && said.words.every((w) => w.heard), s.en);
  }
});

test('내 말로 바꿔 넣는 자리는 문장 안에 있고, 다른 말을 넣어도 통과한다', () => {
  for (const s of all.filter((x) => x.open)) {
    assert.ok(s.en.includes(s.open), s.id);
    assert.equal(compare(s, [s.en.replace(s.open, 'Something')]).ok, true, s.id);
  }
});

test('단어마다 뜻과 한글 발음이 있고, 그 단어가 든 짝이 있다', () => {
  for (const w of lessons.flatMap((d) => d.words)) {
    for (const x of [w, w.pair]) {
      assert.match(x.ko, /[가-힣]/, w.id);
      assert.match(x.hangul, HANGUL, w.id);
    }
    assert.ok(` ${w.pair.en} `.includes(` ${w.en} `), `${w.pair.en} 에 ${w.en} 이 없음`);
  }
});

test('배운 단어는 그날 문장으로 소리 내어 말한다', () => {
  for (const d of lessons) {
    const said = [...d.sentences, ...d.swaps].map((s) => ` ${tokens(s.en).join(' ')} `);
    for (const w of d.words) {
      const word = ` ${tokens(w.en).join(' ')} `;
      assert.ok(said.some((s) => s.includes(word)), `${d.day}일차에 ${w.en} 을 말하는 문장이 없음`);
    }
  }
});

test('문법 설명은 세 줄 안이고, 블록 맞추기가 세 개 있다', () => {
  for (const { day, grammar: g } of lessons) {
    assert.ok(g.lines.length >= 1 && g.lines.length <= 3, `${day}일차 ${g.lines.length}줄`);
    for (const line of [g.title, ...g.lines]) assert.ok(line.length <= 44, `긴 줄: ${line}`);
    assert.ok(g.term, `${day}일차 문법 용어`);
    assert.equal(g.puzzles.length, 3, `${day}일차 블록 맞추기`);
    for (const p of [g.compare, ...g.puzzles]) {
      assert.ok(p.en.length >= 3 && p.en.length <= 5, puzzle(p));
      assert.equal(new Set(p.en.map(([text]) => text)).size, p.en.length, `같은 블록이 둘: ${puzzle(p)}`);
    }
    for (const [text, role, label] of [...g.compare.ko, ...g.compare.en, ...g.puzzles.flatMap((p) => p.en)]) {
      assert.ok(['who', 'do', 'what', 'etc'].includes(role), text);
      assert.ok(role !== 'etc' || label, `이름표가 없음: ${text}`);
    }
    for (const p of g.puzzles) assert.match(p.ko, KOREAN);
  }
});

test('영어에 나오는 말은 모두 배웠거나 바로 옆에 뜻이 있다', () => {
  const learned = new Set();
  const learn = (text) => tokens(text).forEach((t) => learned.add(t));
  const check = (text, where, gloss = {}) => {
    const here = new Set(Object.keys(gloss).flatMap(tokens));
    const unknown = tokens(text).filter((t) => !learned.has(t) && !here.has(t));
    assert.deepEqual(unknown, [], `${where}: ${text}`);
  };
  for (const d of days) {
    for (const w of Object.keys({ ...d.known, ...d.names })) learn(w);
    (d.words ?? []).forEach((w) => learn(w.en));
    for (const w of d.words ?? []) check(w.pair.en, `${d.day}일차 짝`);
    for (const s of items(d)) check(s.en, `${d.day}일차 문장`);
    for (const p of d.grammar ? [d.grammar.compare, ...d.grammar.puzzles] : []) check(puzzle(p), `${d.day}일차 블록`);
    for (const l of theirs(d)) check(l.app, `${d.day}일차 대화`, l.gloss);
    for (const l of mine(d)) for (const a of l.also ?? []) check(a, `${d.day}일차 다른 대답`, KNOWN_BY_ALL);
    const heard = Object.assign({}, ...theirs(d).map((l) => l.gloss)); // 쓰기는 대화 뒤에 하므로 대화에서 본 말도 앎
    for (const f of d.write.frames) for (const idea of f.ideas) check(f.en.replace('___', idea), `${d.day}일차 쓰기`, heard);
  }
});

test('이름과 나라 이름만 names 에 따로 둔다', () => {
  for (const n of days.flatMap((d) => Object.keys(d.names ?? {}))) assert.match(n, /^[A-Z][a-z]+$/, n);
});

test('우리말 뜻만 보고 말해야 하므로, 뜻이 똑같은 문장이나 단어가 없다', () => {
  for (const list of [all, lessons.flatMap((d) => d.words)]) {
    const kos = list.map((s) => s.ko);
    assert.deepEqual(kos.filter((k, i) => kos.indexOf(k) !== i), []);
  }
});

test("문장과 대화의 뜻에는 '당신'이라는 어색한 말을 쓰지 않는다", () => {
  const kos = [...all.map((s) => s.ko), ...days.flatMap((d) => d.talk.lines.map((l) => l.ko ?? '')),
    ...lessons.flatMap((d) => d.grammar.puzzles.map((p) => p.ko))];
  assert.deepEqual(kos.filter((k) => k.includes('당신')), []);
});

test("블록에서 my, your 는 '누구의'라고 적는다", () => {
  const blocks = lessons.flatMap((d) => [...d.grammar.compare.en, ...d.grammar.puzzles.flatMap((p) => p.en)]);
  const owners = blocks.filter(([text]) => /^(my|your)$/i.test(text));
  assert.ok(owners.length >= 3);
  for (const [text, , label] of owners) assert.equal(label, '누구의', text);
});

test('대화에서 다르게 대답해도 되는 말은 모범 답과 다르고, 그렇게 말하면 통과한다', () => {
  for (const l of days.flatMap(mine)) {
    const model = find(l.say);
    for (const a of l.also ?? []) {
      assert.equal(compare(model, [a]).ok, false, `${a} 는 이미 통과함`);
      assert.equal(compare({ en: a, core: a }, [`${a} pizza`]).ok, true, a);
    }
    if (l.ko) assert.match(l.ko, KOREAN);
    if (model.open) assert.ok(l.also?.length, `${model.en} 은 내 말로 대답하는 자리라 다른 대답도 받아야 함`);
  }
});

test('잘 지내냐는 인사에는 I am fine 이나 Good 이라고만 해도 통과한다', () => {
  const asked = days.flatMap((d) => d.talk.lines.filter((l, i, lines) => lines[i - 1]?.app?.includes('How are you')));
  assert.ok(asked.length >= 1);
  for (const l of asked) {
    for (const said of ["I'm fine", 'Good', "I'm fine thank you and you"]) {
      assert.ok([find(l.say).core, ...(l.also ?? [])].some((en) => compare({ en, core: en }, [said]).ok), said);
    }
  }
});

test('And you? 는 I 로 시작한 말 바로 뒤에만 붙는다 (My name is Sam. And you? 는 어색함)', () => {
  const asks = days.flatMap(theirs).filter((l) => l.app.includes('And you?'));
  assert.ok(asks.length >= 1);
  for (const l of asks) assert.match(l.app, /(^|[.!?] )(I|I'm) [^.!?]+\. And you\?/, l.app);
});

test('내 말로 바꿔 답한 뒤에는, 무슨 말을 넣었어도 이어지는 말로 받는다', () => {
  for (const { talk: { lines } } of days) {
    lines.forEach((l, i) => {
      const model = l.say && find(l.say);
      if (!model?.open) return;
      const reply = tokens(lines[i + 1].app);
      const tied = [...tokens(model.open), 'it', 'they', 'them'].filter((t) => reply.includes(t));
      assert.deepEqual(tied, [], lines[i + 1].app);
    });
  }
});

test('묻는 문장을 만드는 설명은 상대방에게 물을 때라고 밝힌다 (he, she 는 Does 라서)', () => {
  const asks = lessons.filter((d) => /^Do /.test(d.frame));
  assert.ok(asks.length >= 1);
  for (const d of asks) assert.match(d.grammar.title, /상대방/);
});

test('대화에서 처음 보는 말은 하루에 네 개까지다', () => {
  const seen = new Set();
  for (const d of days) {
    const fresh = new Set(theirs(d).flatMap((l) => Object.keys(l.gloss ?? {})).filter((g) => !seen.has(g)));
    assert.ok(fresh.size <= 4, `${d.day}일차: ${[...fresh].join(', ')}`);
    fresh.forEach((g) => seen.add(g));
  }
});

test('뜻을 붙인 말은 그 줄에 정말로 나온다', () => {
  for (const l of days.flatMap(theirs)) {
    for (const g of Object.keys(l.gloss ?? {})) assert.ok(l.app.includes(g), `${l.app} 에 ${g} 가 없음`);
  }
});

test('대화는 앱이 시작하고 앱이 끝내며, 한 번씩 주고받는다', () => {
  for (const d of days) {
    const { lines, scene } = d.talk;
    assert.match(scene, KOREAN);
    assert.equal(lines.length % 2, 1, `${d.day}일차`);
    lines.forEach((l, i) => {
      if (i % 2 === 0) {
        assert.ok(l.app && !l.say, `${d.day}일차 ${i + 1}번째 줄`);
        assert.match(l.ko, KOREAN);
        assert.ok(l.app.split(' ').length <= 9, `너무 긴 말: ${l.app}`);
      } else {
        assert.ok(l.say && !l.app, `${d.day}일차 ${i + 1}번째 줄`);
        assert.match(l.cue, /보세요\.$/);
        find(l.say);
      }
    });
  }
});

test('대화에서 내가 할 말은 그날까지 연습한 문장이고, 그날 문장 3개를 모두 쓴다', () => {
  const practised = new Set();
  for (const d of days) {
    items(d).forEach((s) => practised.add(s.id));
    const said = mine(d).map((l) => l.say);
    assert.deepEqual(said.filter((id) => !practised.has(id)), [], `${d.day}일차`);
    for (const s of d.sentences ?? []) assert.ok(said.includes(s.id), `${d.day}일차 대화에 ${s.en} 이 없음`);
  }
});

test('다섯째 날에는 여덟 번 주고받으며 나흘 동안 배운 말을 모두 꺼내 쓴다', () => {
  const said = mine(talkDay).map((l) => l.say);
  assert.equal(said.length, 8);
  assert.equal(new Set(said).size, 8, '같은 말을 두 번 하지 않는다');
  for (const d of lessons) assert.ok(items(d).some((s) => said.includes(s.id)), `${d.day}일차에 배운 말이 없음`);
});

test('한 줄 쓰기는 그날 문장 틀의 맨 끝에 빈칸이 하나 있다', () => {
  for (const d of days) {
    assert.match(d.write.ko, KOREAN);
    for (const f of d.write.frames) {
      assert.match(f.en, /^[^_]+___[.?]$/, f.en); // js/write.js 와 js/parts/write.js 가 맨 끝으로 보고 자름
      assert.ok(f.ideas.length >= 3, `${d.day}일차 예시`);
    }
  }
});
