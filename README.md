# 말문

영어 말하기를 연습하는 폰 앱이에요. 설치 파일 없이 크롬에서 열어 홈 화면에 추가해서 써요.

지금은 첫 단계인 **마이크와 목소리 시험**이 들어 있어요. 폰이 영어를 얼마나 잘 받아쓰는지 문장 10개로 확인하고, 앞으로 들을 목소리를 골라요.

## 폰에 설치하기

1. 폰의 크롬에서 https://anat1s.github.io/english-app/ 를 열어요.
2. **설치하기**를 눌러요. 버튼이 없으면 크롬 오른쪽 위 ⋮ → **홈 화면에 추가** → **설치**를 눌러요.
3. 홈 화면에서 말문을 열고, 마이크를 쓸지 물으면 **허용**을 눌러요.

## 목소리와 기록

- 받아쓰기는 크롬이 해요. 말한 소리를 구글로 보내 글로 바꿔요.
- 앱은 목소리를 저장하지 않아요. 녹음해서 비교하는 화면의 녹음도 화면을 떠나면 사라져요.
- 학습 기록은 폰의 크롬 안에만 남아요. 크롬에서 이 사이트의 데이터를 지우면 기록도 지워져요. 주소 앞부분(`anat1s.github.io`)이 같은 다른 앱의 기록까지 함께 지워지니 조심하세요.
- 받아쓰기 말고는 인터넷이 없어도 돼요.

## 고칠 때

빌드 없이 파일을 그대로 올려요. Node 22 이상이 필요해요.

```sh
node --test "tests/*.test.mjs"       # 빠른 시험
node --test "tests/e2e/*.test.mjs"   # 진짜 브라우저로 눌러 보는 시험 (Playwright 필요)
node tools/stamp.mjs                 # 앱 파일을 고친 뒤 꼭 실행. 폰이 새 버전을 알아채게 함
```

영어 소리는 `tools/voice/make.py`로 만들고 `tools/voice/check.py`로 잘 들리는지 확인해요.

## 가져다 쓴 것

| 이름 | 쓰는 곳 | 라이선스 |
| --- | --- | --- |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | 영어 소리를 미리 만들 때 | Apache-2.0 |
| [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) | 위 모델을 돌리는 도구 | MIT |
| [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) | 영어 글꼴 (`fonts/OFL.txt`) | OFL-1.1 |
