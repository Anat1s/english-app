// 앱이 빈 화면으로 열릴 때의 안전장치 (index.html 에서 가장 먼저 읽힘. 다른 파일이 망가져도 돌아야 해서 따로 둠)
// 저장해 둔 앱 파일만 지우고 한 번 새로 받음. 학습 기록은 건드리지 않음
(() => {
  const MARK = 'english-app.rescued';
  const seen = [];
  addEventListener('error', (e) => { if (e.message) seen.push(e.message); });
  addEventListener('unhandledrejection', (e) => seen.push(String(e.reason)));

  const unmark = () => { try { sessionStorage.removeItem(MARK); } catch { /* 저장이 막힌 브라우저 */ } };
  // 이미 해 봤거나 할 수 없으면 false
  async function retry() {
    if (!navigator.onLine) return false;
    try {
      if (sessionStorage.getItem(MARK)) return false;
      sessionStorage.setItem(MARK, '1');
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('english-app-')).map((n) => caches.delete(n)));
    } catch { return false; } // 저장이 막힌 브라우저
    location.reload();
    return true;
  }

  addEventListener('load', async () => {
    const app = document.getElementById('app');
    if (app.childElementCount) { unmark(); return; } // 잘 열림
    if (await retry()) return;
    app.innerHTML = `<div class="page"><main class="main"><h1>앱을 여는 데 문제가 생겼어요</h1>
      <p>인터넷을 켜고 다시 열어 주세요. 계속 이러면 이 화면을 찍어서 알려 주세요. 기록은 그대로 있어요.</p>
      <p class="small"></p></main><section class="side"><button type="button" class="btn big">다시 열기</button></section></div>`;
    app.querySelector('.small').textContent = seen.join(' / ');
    app.querySelector('button').onclick = () => { unmark(); location.reload(); };
  });
})();
