// 만들 소리 목록을 JSON으로 내보냄. make.py 와 check.py 가 읽음
// text 는 화면에 나오는 글자, say 는 목소리에게 주는 글자
import { SENTENCES, VOICES, SAMPLE } from '../../js/data/mic-test.js';
import { say } from './say.mjs';

const main = VOICES[0].kokoro;
const job = (id, text, voice) => ({ id, text, say: say(text), voice });
console.log(JSON.stringify([
  ...SENTENCES.map((s) => job(s.id, s.en, main)),
  ...VOICES.map((v) => job(v.id, SAMPLE.en, v.kokoro)),
]));
