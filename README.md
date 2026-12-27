# 말문

하루 15분, 소리 내어 말하며 영어를 배우는 폰 앱이에요. 설치 파일 없이 크롬에서 열어 홈 화면에 추가해서 써요.

지금은 30일 수업 가운데 **1단원 '나를 소개하기'(닷새)** 가 들어 있어요. 단어 32개, 문법 4가지, 문장 12개를 배워요.

## 폰에 설치하기

1. 폰의 크롬에서 https://anat1s.github.io/english-app/ 를 열어요.
2. **설치하기**를 눌러요. 버튼이 없으면 크롬 오른쪽 위 ⋮ → **홈 화면에 추가** → **설치**를 눌러요.
3. 홈 화면에서 말문을 열고, 마이크를 쓸지 물으면 **허용**을 눌러요.

새 버전이 나오면 홈 화면 위쪽에 **새로 열기**가 떠요. 누르면 바뀌고, 기록은 그대로예요.

## 하루 수업

복습 → 오늘의 단어 → 오늘의 문법 → 따라 말하기 → 바꿔 말하기 → 미니 대화 → 한 줄 쓰기

- 버튼을 한 번 누르고 말하면 폰이 알아들은 말을 노랗게 칠해 줘요. 두 번 안에 안 되면 다시 들려주고, 다음 날 복습에 넣어요.
- 인터넷이 없으면 저절로 녹음으로 바뀌어요. 원래 소리와 내 소리를 번갈아 듣고 스스로 골라요.
- 말할 수 없는 곳에서는 **지금은 말 못 해요**를 누르고 이어 가요.
- 배운 말은 1, 3, 7, 14, 30일 간격으로 다시 나와요.
- 다섯째 날에는 새로 배우는 말 없이 모두 복습하고 길게 대화해요.
- 중간에 꺼도 그 자리에서 이어서 해요.

## 목소리와 기록

- 받아쓰기는 크롬이 해요. 말한 소리를 구글로 보내 글로 바꿔요.
- 앱은 목소리를 저장하지 않아요. 녹음도 다음으로 넘어가면 사라져요.
- 배운 기록은 폰의 크롬 안에만 남아요. 크롬에서 이 사이트의 데이터를 지우면 기록도 지워져요. 주소 앞부분(`anat1s.github.io`)이 같은 다른 앱의 기록까지 함께 지워지니 조심하세요.

## 고칠 때

빌드 없이 파일을 그대로 올려요. Node 22 이상이 필요해요.

```sh
node --test "tests/*.test.mjs"       # 빠른 시험: 수업 내용과 규칙
node --test "tests/e2e/*.test.mjs"   # 진짜 브라우저로 눌러 보는 시험 (Playwright 필요)
node tools/stamp.mjs                 # 앱 파일을 고친 뒤 꼭 실행. 폰이 새 버전을 알아채게 함
```

| 곳 | 하는 일 |
| --- | --- |
| `js/data/` | 수업 내용(`unit1.js`)과 실력 확인 문장. 내용이 지킬 규칙은 `tests/unit.test.mjs` |
| `js/lesson.js`, `records.js`, `level.js` | 하루 수업의 순서, 복습 간격, 시작할 단원 |
| `js/match.js`, `hint.js`, `write.js` | 들린 말 비교, 힌트, 한 줄 쓰기 확인 |
| `js/listen.js`, `record.js`, `audio.js` | 받아쓰기, 녹음, 소리 재생 |
| `js/screens/`, `js/parts/` | 화면과, 수업 화면에 들어가는 할 일별 조각 |
| `tools/voice/` | 영어 소리 만들기(`make.py`)와 바르게 들리는지 확인하기(`check.py`, `same.mjs`) |
| `tools/near.py` | 배운 말과 철자가 비슷한 다른 낱말 목록 만들기 |

## 가져다 쓴 것

| 이름 | 쓰는 곳 | 라이선스 |
| --- | --- | --- |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | 영어 소리를 미리 만들 때 | Apache-2.0 |
| [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) | 위 모델을 돌리는 도구 | MIT |
| [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) | 영어 글꼴 (`fonts/OFL.txt`) | OFL-1.1 |
| [wordfreq](https://github.com/rspeer/wordfreq) | `js/data/near.js`의 낱말을 고를 때 | 코드 Apache-2.0, 자료 CC BY-SA 4.0 |
