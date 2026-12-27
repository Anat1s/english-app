// 앱 목소리(misaki)가 잘못 읽는 말과 바른 소리. 소리 파일을 만들 때만 씀
export const SAY = {
  read: 'ɹˈid', // 그냥 두면 '읽었다'의 '뤠드'로 읽음
  live: 'lˈɪv', // 혼자 있으면 '라이브'로 읽음
  Mina: 'mˈinə', // 모르는 이름이라 건너뜀
};

const WORDS = new RegExp(`\\b(${Object.keys(SAY).join('|')})\\b`, 'g');
export const say = (text) => text.replace(WORDS, (word) => `[${word}](/${SAY[word]}/)`);

// 앞에 붙여 읽힐 말을 따로 정한 것 (make.py 의 LEADS). phone 은 Okay 뒤에 읽히면 첫소리가 s 처럼 들림
export const LEAD = { phone: 'Say it again.' };
