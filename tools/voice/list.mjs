// 만들 소리 목록을 JSON으로 내보냄. make.py 와 check.py 가 읽음
// text 는 화면에 나오는 글자, say 는 목소리에게 주는 글자, lead 는 앞에 붙여 읽힐 말
import { UNIT } from '../../js/data/unit1.js';
import { slug, soundsOf } from '../../js/clip.js';
import { LEAD, say } from './say.mjs';

const VOICE = 'af_heart'; // Kokoro 의 목소리 이름
const ended = (text) => (/[.?!]$/.test(text) ? text : `${text}.`); // 낱말도 말끝을 내려 읽게

console.log(JSON.stringify(soundsOf(UNIT).map((text) => ({ id: slug(text), text, say: say(ended(text)), lead: LEAD[text], voice: VOICE }))));
