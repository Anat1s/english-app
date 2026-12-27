"""배운 말과 한 글자 차이인 진짜 영어 낱말을 모음. 한 줄 쓰기에서 rice 를 nice 의 오타로 보지 않게 함.

수업에 단어를 더하면 다시 만들 것:
  pip install wordfreq
  node -e "import('./js/write.js').then((m) => console.log(m.LEARNED.join('\\n')))" | python tools/near.py > js/data/near.js
"""
import sys

from wordfreq import top_n_list, zipf_frequency

COMMON = 3.0  # 글 백만 낱말에 한 번보다 자주 나오는 말까지
SKIP = {"koran", "boobs"}  # 진짜 있는 말이지만 Korean, books 를 잘못 쓴 것일 때가 훨씬 많음


def near(a, b):
    """한 글자를 넣거나, 빼거나, 바꾸거나, 이웃한 두 글자를 맞바꾸면 같아지는지."""
    if abs(len(a) - len(b)) > 1 or a == b:
        return False
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    j = 0
    while j < min(len(a), len(b)) - i and a[-1 - j] == b[-1 - j]:
        j += 1
    x, y = a[i : len(a) - j], b[i : len(b) - j]
    return max(len(x), len(y)) == 1 or (len(x) == 2 and x == y[::-1])


learned = sys.stdin.read().lower().split()
real = [w for w in top_n_list("en", 60000) if w.isascii() and w.isalpha() and zipf_frequency(w, "en") >= COMMON]
one = {t[:-1] for t in learned if t.endswith("s")}  # dog, book 처럼 s 를 빠뜨린 것은 알려 줄 수 있게 뺌
found = sorted({w for w in real if w not in learned and any(near(w, t) for t in learned)} - one - SKIP)

print("// tools/near.py 가 만든 파일. 배운 말과 한 글자 차이지만 진짜 있는 낱말들")
print("export const NEAR = new Set(`")
line = ""
for w in found:
    if len(line) + len(w) > 110:
        print(line.strip())
        line = ""
    line += w + " "
print(line.strip())
print("`.trim().split(/\\s+/));")
