// 앱 목소리가 잘못 읽는 말을 바로잡는 목록
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { LEAD, SAY, say } from '../tools/voice/say.mjs';
import { UNIT } from '../js/data/unit1.js';

test('목소리가 잘못 읽는 말에만 읽는 법을 붙인다', () => {
  assert.equal(say('I read books.'), 'I [read](/ɹˈid/) books.');
  assert.equal(say('live'), '[live](/lˈɪv/)');
  assert.equal(say('My name is Mina.'), 'My name is [Mina](/mˈinə/).');
  assert.equal(say('I like music.'), 'I like music.');
});

test('낱말 속에 든 글자는 건드리지 않는다', () => {
  assert.equal(say('already alive'), 'already alive');
});

test('읽는 법 목록에는 수업에 나오는 말만 있다', () => {
  const text = JSON.stringify(UNIT);
  for (const word of Object.keys(SAY)) assert.match(text, new RegExp(`\\b${word}\\b`), word);
});

test('앞에 붙여 읽힐 말을 따로 정한 것은 소리를 만드는 목록에 그대로 나온다', () => {
  assert.equal(LEAD.phone, 'Say it again.');
  const jobs = JSON.parse(execFileSync('node', ['tools/voice/list.mjs'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));
  assert.deepEqual(Object.fromEntries(jobs.filter((j) => j.lead).map((j) => [j.text, j.lead])), LEAD);
});

test('소리를 만드는 목록에는 화면에 나오는 글자와 읽는 법이 따로 있다', () => {
  const jobs = JSON.parse(execFileSync('node', ['tools/voice/list.mjs'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));
  assert.ok(jobs.length > 100);
  for (const j of jobs) {
    assert.ok(!j.text.includes('['), j.text);
    assert.equal(j.say, say(/[.?!]$/.test(j.text) ? j.text : `${j.text}.`), '낱말도 말끝을 내려 읽음');
  }
});
