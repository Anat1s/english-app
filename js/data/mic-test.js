// 마이크 시험에 쓰는 문장과 목소리 후보
// core 는 꼭 전해져야 하는 말(문장 틀과 핵심 단어). 여기 없는 단어는 안 들려도 통과
export const SENTENCES = [
  { id: 'coffee', en: 'I like coffee.', core: 'I like coffee', ko: '나는 커피를 좋아해요.', hangul: '아이 라익 커피' },
  { id: 'korea', en: "I'm from Korea.", core: "I'm from Korea", ko: '저는 한국에서 왔어요.', hangul: '아임 프럼 커리아' },
  { id: 'music', en: 'Do you like music?', core: 'Do you like music', ko: '음악 좋아하세요?', hangul: '두 유 라익 뮤직' },
  { id: 'name', en: "What's your name?", core: "What's your name", ko: '이름이 뭐예요?', hangul: '왓츠 유어 네임' },
  { id: 'help', en: 'Can you help me with this?', core: 'Can you help', ko: '이것 좀 도와주실래요?', hangul: '캔 유 헬프 미 위드 디스' },
  { id: 'again', en: 'Can you say that again?', core: 'Can you say again', ko: '다시 말해 주실래요?', hangul: '캔 유 세이 댓 어겐' },
  { id: 'understand', en: "I don't understand.", core: "I don't understand", ko: '이해가 안 돼요.', hangul: '아이 돈트 언더스탠드' },
  { id: 'water', en: 'Can I get some water?', core: 'Can I get water', ko: '물 좀 주시겠어요?', hangul: '캔 아이 겟 썸 워터' },
  { id: 'much', en: 'How much is this?', core: 'How much is this', ko: '이거 얼마예요?', hangul: '하우 머치 이즈 디스' },
  { id: 'bathroom', en: 'Where is the bathroom?', core: 'Where is bathroom', ko: '화장실이 어디예요?', hangul: '웨어 이즈 더 배쓰룸' },
];

// kokoro 는 목소리를 만드는 프로그램에서 쓰는 이름
export const VOICES = [
  { id: 'f1', sex: 'f', label: '여자 1', kokoro: 'af_heart' },
  { id: 'f2', sex: 'f', label: '여자 2', kokoro: 'af_bella' },
  { id: 'f3', sex: 'f', label: '여자 3', kokoro: 'af_sarah' },
  { id: 'm1', sex: 'm', label: '남자 1', kokoro: 'am_michael' },
  { id: 'm2', sex: 'm', label: '남자 2', kokoro: 'am_fenrir' },
  { id: 'm3', sex: 'm', label: '남자 3', kokoro: 'am_puck' },
];
export const SAMPLE = { en: 'Hi, nice to meet you. Can I get a coffee?', ko: '안녕하세요, 만나서 반가워요. 커피 한 잔 주시겠어요?' };

// 소리 파일 이름 = 문장이나 목소리의 id. 만드는 법은 tools/voice/make.py
export const clip = (id, slow = false) => `./audio/test/${id}${slow ? '-slow' : ''}.mp3`;
