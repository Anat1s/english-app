// 1분 실력 확인에 나오는 문장. 단원마다 둘, 쉬운 것부터
// wrong: 뜻이 아닌 것 둘. 겹치는 말을 모아서 바른 뜻을 짐작할 수 없게, 셋이 한 군데만 다르게 씀
export const SENTENCES = [
  { unit: 1, en: 'Do you like dogs?', ko: '개를 좋아하세요?', wrong: ['개를 키우세요?', '개를 무서워하세요?'] },
  { unit: 1, en: "What's your favorite food?", ko: '가장 좋아하는 음식이 뭐예요?', wrong: ['여기서 유명한 음식이 뭐예요?', '이 음식 이름이 뭐예요?'] },
  { unit: 2, en: 'Can you wait a minute?', ko: '잠깐 기다려 주실래요?', wrong: ['잠깐 도와주실래요?', '잠깐 비켜 주실래요?'] },
  { unit: 2, en: 'What does this mean?', ko: '이게 무슨 뜻이에요?', wrong: ['이게 얼마예요?', '이게 누구 거예요?'] },
  { unit: 3, en: 'Can I get an iced coffee?', ko: '아이스커피 한 잔 주시겠어요?', wrong: ['아이스커피 한 잔 드실래요?', '아이스커피는 얼마예요?'] },
  { unit: 3, en: "I'll take this one.", ko: '이걸로 할게요.', wrong: ['이건 제 거예요.', '이거 하나 더 주세요.'] },
  { unit: 4, en: 'How do I get to the airport?', ko: '공항까지 어떻게 가요?', wrong: ['공항까지 얼마나 걸려요?', '공항까지 얼마예요?'] },
  { unit: 4, en: 'I need to get off here.', ko: '여기서 내려야 해요.', wrong: ['여기서 기다려야 해요.', '여기서 갈아타야 해요.'] },
  { unit: 5, en: 'I usually get up at seven.', ko: '보통 일곱 시에 일어나요.', wrong: ['보통 일곱 시에 출근해요.', '보통 일곱 시에 집에 와요.'] },
  { unit: 5, en: 'I went to the beach last weekend.', ko: '지난 주말에 바닷가에 갔어요.', wrong: ['이번 주말에 바닷가에 갈 거예요.', '주말마다 바닷가에 가요.'] },
  { unit: 6, en: 'I think this one is better.', ko: '이게 더 나은 것 같아요.', wrong: ['이게 더 비싼 것 같아요.', '이게 더 작은 것 같아요.'] },
  { unit: 6, en: 'I stayed home because it was raining.', ko: '비가 와서 집에 있었어요.', wrong: ['비가 오기 전에 집에 왔어요.', '비가 그친 뒤에 집에서 나왔어요.'] },
];
