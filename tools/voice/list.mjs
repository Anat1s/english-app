// 만들 소리 목록을 JSON으로 내보냄. make.py 와 check.py 가 읽음
import { SENTENCES, VOICES, SAMPLE } from '../../js/data/mic-test.js';

const main = VOICES[0].kokoro;
console.log(JSON.stringify([
  ...SENTENCES.map((s) => ({ id: s.id, text: s.en, voice: main })),
  ...VOICES.map((v) => ({ id: v.id, text: SAMPLE.en, voice: v.kokoro })),
]));
