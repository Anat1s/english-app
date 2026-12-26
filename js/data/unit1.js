// 1단원 수업 내용. 지켜야 할 규칙은 tests/unit.test.mjs 에 있음
//
// words      그날 배우는 단어 8개. pair 는 같이 외우는 짝
// known      단어 8개 말고, 문장 틀이나 문법으로 그날 알게 되는 말
// grammar    그날의 뼈대 한 가지. 조각은 [글자, 자리, 이름표]
//            자리: who 누가, do 한다, what 무엇을, etc 그 밖 (이름표를 꼭 붙임)
// sentences  그날의 문장 3개. core 는 꼭 전해져야 하는 말, open 은 내 말로 바꿔 넣어도 되는 자리
// swaps      바꿔 말하기
// talk       대화. app 은 앱이 하는 말(gloss 는 아직 안 배운 말의 뜻), say 는 내가 할 문장의 id
// write      한 줄 쓰기

const day1 = {
  day: 1,
  title: '좋아하는 것 말하기',
  frame: 'I like ___.',
  known: { I: '저, 나', like: '좋아하다', coffee: '커피' },
  warmup: { id: 'like-coffee', en: 'I like coffee.', core: 'I like coffee', ko: '저는 커피를 좋아해요.', hangul: '아이 라익 커피' },
  words: [
    { id: 'music', en: 'music', ko: '음악', hangul: '뮤직', pair: { en: 'like music', ko: '음악을 좋아하다', hangul: '라익 뮤직' } },
    { id: 'love', en: 'love', ko: '정말 좋아하다, 사랑하다', hangul: '러브', pair: { en: 'love music', ko: '음악을 정말 좋아하다', hangul: '러브 뮤직' } },
    { id: 'movies', en: 'movies', ko: '영화', hangul: '무비즈', pair: { en: 'love movies', ko: '영화를 정말 좋아하다', hangul: '러브 무비즈' } },
    { id: 'watch', en: 'watch', ko: '(영화나 TV를) 보다', hangul: '와치', pair: { en: 'watch movies', ko: '영화를 보다', hangul: '와치 무비즈' } },
    { id: 'books', en: 'books', ko: '책', hangul: '북스', pair: { en: 'like books', ko: '책을 좋아하다', hangul: '라익 북스' } },
    { id: 'read', en: 'read', ko: '읽다', hangul: '리드', pair: { en: 'read books', ko: '책을 읽다', hangul: '리드 북스' } },
    { id: 'tea', en: 'tea', ko: '차', hangul: '티', pair: { en: 'like tea', ko: '차를 좋아하다', hangul: '라익 티' } },
    { id: 'drink', en: 'drink', ko: '마시다', hangul: '드링크', pair: { en: 'drink tea', ko: '차를 마시다', hangul: '드링크 티' } },
  ],
  grammar: {
    title: "영어는 '한다'가 가운데로 와요",
    term: '누가 = 주어, 한다 = 동사, 무엇을 = 목적어',
    lines: [
      "우리말은 '한다'가 맨 끝에 와요.",
      "영어는 '누가' 바로 뒤에 '한다'가 와요.",
      "'무엇을'은 '한다' 뒤에 놓아요.",
    ],
    compare: {
      ko: [['저는', 'who'], ['커피를', 'what'], ['좋아해요', 'do']],
      en: [['I', 'who'], ['like', 'do'], ['coffee', 'what']],
    },
    puzzles: [
      { ko: '저는 음악을 좋아해요.', en: [['I', 'who'], ['like', 'do'], ['music', 'what']] },
      { ko: '저는 영화를 봐요.', en: [['I', 'who'], ['watch', 'do'], ['movies', 'what']] },
      { ko: '저는 책을 읽어요.', en: [['I', 'who'], ['read', 'do'], ['books', 'what']] },
    ],
  },
  sentences: [
    { id: 'like-music', en: 'I like music.', core: 'I like music', ko: '저는 음악을 좋아해요.', hangul: '아이 라익 뮤직' },
    { id: 'love-movies', en: 'I love movies.', core: 'I love movies', ko: '저는 영화를 정말 좋아해요.', hangul: '아이 러브 무비즈' },
    { id: 'drink-coffee', en: 'I drink coffee.', core: 'I drink coffee', ko: '저는 커피를 마셔요.', hangul: '아이 드링크 커피' },
  ],
  swaps: [
    { id: 'watch-movies', en: 'I watch movies.', core: 'I watch movies', ko: '저는 영화를 봐요.', hangul: '아이 와치 무비즈' },
    { id: 'read-books', en: 'I read books.', core: 'I read books', ko: '저는 책을 읽어요.', hangul: '아이 리드 북스' },
    { id: 'drink-tea', en: 'I drink tea.', core: 'I drink tea', ko: '저는 차를 마셔요.', hangul: '아이 드링크 티' },
    { id: 'love-coffee', en: 'I love coffee.', core: 'I love coffee', ko: '저는 커피를 정말 좋아해요.', hangul: '아이 러브 커피' },
  ],
  talk: {
    scene: '처음 만난 사람과 좋아하는 것을 이야기해요.',
    lines: [
      { app: 'Hi! I love books. And you?', ko: '안녕하세요! 저는 책을 정말 좋아해요. 당신은요?', gloss: { Hi: '안녕하세요', 'And you': '당신은요' } },
      { say: 'like-music', cue: '음악을 좋아한다고 말해 보세요.' },
      { app: 'Nice! I like movies. And you?', ko: '좋네요! 저는 영화를 좋아해요. 당신은요?', gloss: { Nice: '좋네요', 'And you': '당신은요' } },
      { say: 'love-movies', cue: '영화를 정말 좋아한다고 말해 보세요.' },
      { app: 'Me too! I drink tea. And you?', ko: '저도요! 저는 차를 마셔요. 당신은요?', gloss: { 'Me too': '저도요', 'And you': '당신은요' } },
      { say: 'drink-coffee', cue: '커피를 마신다고 말해 보세요.' },
      { app: 'Nice! I love coffee.', ko: '좋네요! 저 커피 정말 좋아해요.', gloss: { Nice: '좋네요' } },
    ],
  },
  write: { ko: '내가 좋아하는 것을 써 보세요.', frames: [{ en: 'I like ___.', ideas: ['music', 'movies', 'books', 'tea'] }] },
};

const day2 = {
  day: 2,
  title: '처음 인사하기',
  frame: "I'm ___.",
  known: {
    am: '~이다, ~한 상태다 (I와 짝)', are: '~이다, ~한 상태다 (you와 짝)', is: '~이다, ~한 상태다 (it과 짝)',
    you: '당신, 너', it: '그것', me: '저, 나', so: '정말', Korea: '한국', 'Nice to meet you': '만나서 반가워요',
  },
  words: [
    { id: 'from', en: 'from', ko: '~에서 온', hangul: '프럼', pair: { en: 'from Korea', ko: '한국에서 온', hangul: '프럼 커리아' } },
    { id: 'here', en: 'here', ko: '여기', hangul: '히어', pair: { en: "I'm here", ko: '저 여기 있어요', hangul: '아임 히어' } },
    { id: 'new', en: 'new', ko: '새로운, 처음 온', hangul: '누', pair: { en: 'new here', ko: '여기가 처음인', hangul: '누 히어' } },
    { id: 'nice', en: 'nice', ko: '좋은, 친절한', hangul: '나이스', pair: { en: 'so nice', ko: '정말 친절한', hangul: '쏘 나이스' } },
    { id: 'meet', en: 'meet', ko: '만나다', hangul: '밋', pair: { en: 'nice to meet you', ko: '만나서 반가워요', hangul: '나이스 투 밋 유' } },
    { id: 'too', en: 'too', ko: '~도', hangul: '투', pair: { en: 'me too', ko: '저도요', hangul: '미 투' } },
    { id: 'tired', en: 'tired', ko: '피곤한', hangul: '타이어드', pair: { en: 'so tired', ko: '정말 피곤한', hangul: '쏘 타이어드' } },
    { id: 'busy', en: 'busy', ko: '바쁜', hangul: '비지', pair: { en: 'so busy', ko: '정말 바쁜', hangul: '쏘 비지' } },
  ],
  grammar: {
    title: "'~이다, ~한 상태다'는 am, are, is예요",
    term: 'am, are, is = be동사',
    lines: [
      "'한다' 자리에 am, are, is를 넣어요. I am tired.",
      'I는 am, you는 are, it은 is와 짝이에요.',
      "말할 때는 I'm, you're, it's로 줄여요.",
    ],
    compare: {
      ko: [['저는', 'who'], ['여기가 처음', 'etc', '어떤지'], ['이에요', 'do', '이다']],
      en: [['I', 'who'], ['am', 'do', '이다'], ['new here', 'etc', '어떤지']],
    },
    puzzles: [
      { ko: '저는 피곤해요.', en: [['I', 'who'], ['am', 'do', '이다'], ['tired', 'etc', '어떤지']] },
      { ko: '당신은 친절해요.', en: [['You', 'who'], ['are', 'do', '이다'], ['nice', 'etc', '어떤지']] },
      { ko: '그건 새 거예요.', en: [['It', 'who'], ['is', 'do', '이다'], ['new', 'etc', '어떤지']] },
    ],
  },
  sentences: [
    { id: 'from-korea', en: "I'm from Korea.", core: "I'm from Korea", ko: '저는 한국에서 왔어요.', hangul: '아임 프럼 커리아' },
    { id: 'new-here', en: "I'm new here.", core: "I'm new here", ko: '저는 여기가 처음이에요.', hangul: '아임 누 히어' },
    { id: 'nice-to-meet', en: 'Nice to meet you.', core: 'Nice to meet you', ko: '만나서 반가워요.', hangul: '나이스 투 밋 유' },
  ],
  swaps: [
    { id: 'im-tired', en: "I'm tired.", core: "I'm tired", ko: '저는 피곤해요.', hangul: '아임 타이어드' },
    { id: 'im-busy', en: "I'm busy.", core: "I'm busy", ko: '저는 바빠요.', hangul: '아임 비지' },
    { id: 'so-nice', en: "You're so nice.", core: "You're nice", ko: '당신은 정말 친절해요.', hangul: '유어 쏘 나이스' },
    { id: 'meet-too', en: 'Nice to meet you, too.', core: 'Nice to meet you', ko: '저도 만나서 반가워요.', hangul: '나이스 투 밋 유 투' },
  ],
  talk: {
    scene: '모임에서 처음 보는 사람이 인사해요.',
    lines: [
      { app: "Hi! I'm Alex. Nice to meet you.", ko: '안녕하세요! 저는 알렉스예요. 만나서 반가워요.', gloss: { Hi: '안녕하세요', Alex: '알렉스 (이름)' } },
      { say: 'nice-to-meet', cue: '만나서 반갑다고 말해 보세요.' },
      { app: "I'm from Canada. And you?", ko: '저는 캐나다에서 왔어요. 당신은요?', gloss: { Canada: '캐나다', 'And you': '당신은요' } },
      { say: 'from-korea', cue: '한국에서 왔다고 말해 보세요.' },
      { app: 'Nice! I live here. And you?', ko: '좋네요! 저는 여기 살아요. 당신은요?', gloss: { live: '살다', 'And you': '당신은요' } },
      { say: 'new-here', cue: '여기가 처음이라고 말해 보세요.' },
      { app: 'Welcome! Nice to meet you!', ko: '환영해요! 만나서 반가워요!', gloss: { Welcome: '환영해요' } },
    ],
  },
  write: { ko: '지금 나는 어떤지, 어디에서 왔는지 써 보세요.', frames: [{ en: "I'm ___.", ideas: ['tired', 'busy', 'new here', 'from Korea'] }] },
};

const day3 = {
  day: 3,
  title: '궁금한 것 물어보기',
  frame: 'Do you like ___?',
  known: { Do: '질문을 시작하는 말', Yes: '네', Korean: '한국의' },
  words: [
    { id: 'food', en: 'food', ko: '음식', hangul: '푸드', pair: { en: 'Korean food', ko: '한국 음식', hangul: '커리언 푸드' } },
    { id: 'live', en: 'live', ko: '살다', hangul: '리브', pair: { en: 'live here', ko: '여기 살다', hangul: '리브 히어' } },
    { id: 'work', en: 'work', ko: '일하다', hangul: '워크', pair: { en: 'work here', ko: '여기서 일하다', hangul: '워크 히어' } },
    { id: 'dogs', en: 'dogs', ko: '개, 강아지', hangul: '독즈', pair: { en: 'love dogs', ko: '강아지를 정말 좋아하다', hangul: '러브 독즈' } },
    { id: 'sports', en: 'sports', ko: '스포츠, 운동', hangul: '스포츠', pair: { en: 'like sports', ko: '스포츠를 좋아하다', hangul: '라익 스포츠' } },
    { id: 'play', en: 'play', ko: '(운동이나 게임을) 하다', hangul: '플레이', pair: { en: 'play sports', ko: '스포츠를 하다', hangul: '플레이 스포츠' } },
    { id: 'a-lot', en: 'a lot', ko: '많이', hangul: '어 랏', pair: { en: 'read a lot', ko: '많이 읽다', hangul: '리드 어 랏' } },
    { id: 'travel', en: 'travel', ko: '여행하다', hangul: '트래블', pair: { en: 'travel a lot', ko: '여행을 많이 하다', hangul: '트래블 어 랏' } },
  ],
  grammar: {
    title: 'Do를 맨 앞에 놓으면 질문이 돼요',
    term: 'Do로 시작하는 질문 = 일반동사 의문문',
    lines: [
      'like, live 같은 말이 있는 문장 앞에 Do를 놓아요.',
      '뒤의 순서는 그대로예요. Do you like coffee?',
      "'네'라고 할 때는 Yes, I do.라고 해요.",
    ],
    compare: {
      ko: [['당신은', 'who'], ['커피를', 'what'], ['좋아해요?', 'do']],
      en: [['Do', 'etc', '질문'], ['you', 'who'], ['like', 'do'], ['coffee?', 'what']],
    },
    puzzles: [
      { ko: '커피 좋아하세요?', en: [['Do', 'etc', '질문'], ['you', 'who'], ['like', 'do'], ['coffee', 'what']] },
      { ko: '여기 사세요?', en: [['Do', 'etc', '질문'], ['you', 'who'], ['live', 'do'], ['here', 'etc', '어디']] },
      { ko: '스포츠 하세요?', en: [['Do', 'etc', '질문'], ['you', 'who'], ['play', 'do'], ['sports', 'what']] },
    ],
  },
  sentences: [
    { id: 'like-korean-food', en: 'Do you like Korean food?', core: 'Do you like Korean food', ko: '한국 음식 좋아하세요?', hangul: '두 유 라익 커리언 푸드' },
    { id: 'live-here', en: 'Do you live here?', core: 'Do you live here', ko: '여기 사세요?', hangul: '두 유 리브 히어' },
    { id: 'travel-a-lot', en: 'Do you travel a lot?', core: 'Do you travel a lot', ko: '여행 많이 하세요?', hangul: '두 유 트래블 어 랏' },
  ],
  swaps: [
    { id: 'like-dogs', en: 'Do you like dogs?', core: 'Do you like dogs', ko: '강아지 좋아하세요?', hangul: '두 유 라익 독즈' },
    { id: 'play-sports', en: 'Do you play sports?', core: 'Do you play sports', ko: '스포츠 하세요?', hangul: '두 유 플레이 스포츠' },
    { id: 'work-here', en: 'Do you work here?', core: 'Do you work here', ko: '여기서 일하세요?', hangul: '두 유 워크 히어' },
    { id: 'yes-i-do', en: 'Yes, I do.', core: 'Yes I do', ko: '네, 그래요.', hangul: '예스 아이 두' },
  ],
  talk: {
    scene: '공원에서 강아지와 산책하는 사람이 말을 걸어요.',
    lines: [
      { app: 'Hi! Do you like dogs?', ko: '안녕하세요! 강아지 좋아하세요?', gloss: { Hi: '안녕하세요' } },
      { say: 'yes-i-do', cue: '그렇다고 대답해 보세요.' },
      { app: 'Me too! I love dogs.', ko: '저도요! 저는 강아지를 정말 좋아해요.' },
      { say: 'live-here', cue: '여기 사는지 물어보세요.' },
      { app: 'Yes, I do. I work here, too.', ko: '네, 그래요. 일도 여기서 해요.' },
      { say: 'like-korean-food', cue: '한국 음식을 좋아하는지 물어보세요.' },
      { app: 'Yes! I love Korean food.', ko: '네! 한국 음식 정말 좋아해요.' },
      { say: 'travel-a-lot', cue: '여행을 많이 하는지 물어보세요.' },
      { app: 'Yes, I do. I love it!', ko: '네, 많이 해요. 정말 좋아해요!' },
    ],
  },
  write: { ko: '상대방이 좋아하는지 궁금한 것을 써 보세요.', frames: [{ en: 'Do you like ___?', ideas: ['dogs', 'sports', 'Korean food', 'coffee'] }] },
};

const day4 = {
  day: 4,
  title: '이름과 좋아하는 것 묻기',
  frame: "What's your ___?",
  known: { What: '무엇', my: '내, 제', your: '당신의', Mina: '미나 (이름)', pizza: '피자', bulgogi: '불고기' },
  words: [
    { id: 'name', en: 'name', ko: '이름', hangul: '네임', pair: { en: 'my name', ko: '제 이름', hangul: '마이 네임' } },
    { id: 'phone', en: 'phone', ko: '전화기, 폰', hangul: '폰', pair: { en: 'my phone', ko: '제 폰', hangul: '마이 폰' } },
    { id: 'number', en: 'number', ko: '번호', hangul: '넘버', pair: { en: 'phone number', ko: '전화번호', hangul: '폰 넘버' } },
    { id: 'favorite', en: 'favorite', ko: '가장 좋아하는', hangul: '페이버릿', pair: { en: 'favorite food', ko: '가장 좋아하는 음식', hangul: '페이버릿 푸드' } },
    { id: 'song', en: 'song', ko: '노래', hangul: '송', pair: { en: 'favorite song', ko: '가장 좋아하는 노래', hangul: '페이버릿 송' } },
    { id: 'family', en: 'family', ko: '가족', hangul: '패밀리', pair: { en: 'my family', ko: '우리 가족', hangul: '마이 패밀리' } },
    { id: 'friend', en: 'friend', ko: '친구', hangul: '프렌드', pair: { en: 'my friend', ko: '제 친구', hangul: '마이 프렌드' } },
    { id: 'best', en: 'best', ko: '가장 좋은, 최고의', hangul: '베스트', pair: { en: 'best friend', ko: '가장 친한 친구', hangul: '베스트 프렌드' } },
  ],
  grammar: {
    title: '누구 것인지는 my, your로 말해요',
    term: 'my, your = 소유격',
    lines: [
      "my는 '내, 제', your는 '당신의'라는 뜻이에요.",
      'my name, your phone처럼 앞에 붙여 써요.',
      "우리말은 '우리 가족'이지만 영어는 my family예요.",
    ],
    compare: {
      ko: [['제 이름은', 'who'], ['미나', 'etc', '무엇'], ['예요', 'do', '이다']],
      en: [['My name', 'who'], ['is', 'do', '이다'], ['Mina', 'etc', '무엇']],
    },
    puzzles: [
      { ko: '제 이름은 미나예요.', en: [['My', 'who'], ['name', 'who'], ['is', 'do', '이다'], ['Mina', 'etc', '무엇']] },
      { ko: '저는 우리 가족을 사랑해요.', en: [['I', 'who'], ['love', 'do'], ['my', 'what'], ['family', 'what']] },
      { ko: '이름이 뭐예요?', en: [['What', 'etc', '무엇'], ['is', 'do', '이다'], ['your', 'who'], ['name', 'who']] },
    ],
  },
  sentences: [
    { id: 'whats-your-name', en: "What's your name?", core: "What's your name", ko: '이름이 뭐예요?', hangul: '왓츠 유어 네임' },
    { id: 'my-name', en: 'My name is Mina.', core: 'My name is', open: 'Mina', note: 'Mina 대신 내 이름을 넣어 말해 보세요.', ko: '제 이름은 미나예요.', hangul: '마이 네임 이즈 미나' },
    { id: 'favorite-food', en: "What's your favorite food?", core: "What's your favorite food", ko: '가장 좋아하는 음식이 뭐예요?', hangul: '왓츠 유어 페이버릿 푸드' },
  ],
  swaps: [
    { id: 'phone-number', en: "What's your phone number?", core: "What's your phone number", ko: '전화번호가 뭐예요?', hangul: '왓츠 유어 폰 넘버' },
    { id: 'favorite-song', en: "What's your favorite song?", core: "What's your favorite song", ko: '가장 좋아하는 노래가 뭐예요?', hangul: '왓츠 유어 페이버릿 송' },
    { id: 'favorite-pizza', en: 'My favorite food is pizza.', core: 'My favorite food is', open: 'pizza', note: 'pizza 대신 내가 좋아하는 음식을 넣어 말해 보세요.', ko: '제가 가장 좋아하는 음식은 피자예요.', hangul: '마이 페이버릿 푸드 이즈 피자' },
    { id: 'love-my-family', en: 'I love my family.', core: 'I love my family', ko: '저는 우리 가족을 사랑해요.', hangul: '아이 러브 마이 패밀리' },
    { id: 'best-friend', en: "You're my best friend.", core: "You're my best friend", ko: '너는 나의 가장 친한 친구야.', hangul: '유어 마이 베스트 프렌드' },
  ],
  talk: {
    scene: '수업에서 옆자리에 앉은 사람과 이야기해요.',
    lines: [
      { app: 'Hi! Nice to meet you.', ko: '안녕하세요! 만나서 반가워요.', gloss: { Hi: '안녕하세요' } },
      { say: 'whats-your-name', cue: '이름을 물어보세요.' },
      { app: 'My name is Sam. And you?', ko: '제 이름은 샘이에요. 당신은요?', gloss: { Sam: '샘 (이름)', 'And you': '당신은요' } },
      { say: 'my-name', cue: '내 이름을 말해 보세요.' },
      { app: 'Nice! I love Korean food.', ko: '좋네요! 저는 한국 음식을 정말 좋아해요.' },
      { say: 'favorite-food', cue: '가장 좋아하는 음식이 뭔지 물어보세요.' },
      { app: 'My favorite food is bulgogi. And you?', ko: '제가 가장 좋아하는 음식은 불고기예요. 당신은요?', gloss: { 'And you': '당신은요' } },
      { say: 'favorite-pizza', cue: '내가 가장 좋아하는 음식을 말해 보세요.' },
      { app: 'I love pizza, too!', ko: '저도 피자 정말 좋아해요!' },
    ],
  },
  write: { ko: '내가 가장 좋아하는 음식을 써 보세요.', frames: [{ en: 'My favorite food is ___.', ideas: ['pizza', 'bulgogi', 'Korean food'] }] },
};

const day5 = {
  day: 5,
  title: '처음 만난 사람과 이야기하기',
  talk: {
    scene: '모임에서 처음 만난 사람과 길게 이야기해요.',
    lines: [
      { app: "Hi! I'm Alex. Nice to meet you.", ko: '안녕하세요! 저는 알렉스예요. 만나서 반가워요.', gloss: { Hi: '안녕하세요', Alex: '알렉스 (이름)' } },
      { say: 'meet-too', cue: '나도 만나서 반갑다고 말해 보세요.' },
      { app: "What's your name?", ko: '이름이 뭐예요?' },
      { say: 'my-name', cue: '내 이름을 말해 보세요.' },
      { app: "I'm from Canada. And you?", ko: '저는 캐나다에서 왔어요. 당신은요?', gloss: { Canada: '캐나다', 'And you': '당신은요' } },
      { say: 'from-korea', cue: '한국에서 왔다고 말해 보세요.' },
      { app: 'Nice! I love Korean food.', ko: '좋네요! 저는 한국 음식을 정말 좋아해요.' },
      { say: 'favorite-food', cue: '가장 좋아하는 음식이 뭔지 물어보세요.' },
      { app: 'I love bulgogi. Do you live here?', ko: '불고기를 정말 좋아해요. 여기 사세요?' },
      { say: 'new-here', cue: '여기가 처음이라고 말해 보세요.' },
      { app: "I'm new here, too!", ko: '저도 여기가 처음이에요!' },
      { say: 'travel-a-lot', cue: '여행을 많이 하는지 물어보세요.' },
      { app: 'Yes, I do. I like movies, too. And you?', ko: '네, 많이 해요. 영화도 좋아해요. 당신은요?', gloss: { 'And you': '당신은요' } },
      { say: 'love-movies', cue: '영화를 정말 좋아한다고 말해 보세요.' },
      { app: 'Me too! Do you drink coffee?', ko: '저도요! 커피 마셔요?' },
      { say: 'yes-i-do', cue: '그렇다고 대답해 보세요.' },
      { app: "Great! Let's get coffee!", ko: '좋아요! 커피 마시러 가요!', gloss: { Great: '좋아요', "Let's get coffee": '커피 마시러 가요' } },
    ],
  },
  write: {
    ko: '나를 소개하는 문장을 하나 써 보세요.',
    frames: [
      { en: "I'm ___.", ideas: ['from Korea', 'new here', 'busy'] },
      { en: 'I love ___.', ideas: ['music', 'movies', 'my family'] },
      { en: 'My favorite food is ___.', ideas: ['pizza', 'bulgogi', 'Korean food'] },
    ],
  },
};

export const UNIT = { id: 1, title: '나를 소개하기', days: [day1, day2, day3, day4, day5] };
