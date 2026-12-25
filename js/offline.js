// 오프라인 준비와 새 버전 알림
export async function startOffline({ onUpdate } = {}) {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let updating = !!sw.controller; // 처음 설치하는 날에는 '새 버전' 알림을 띄우지 않음
  sw.addEventListener('controllerchange', () => {
    if (updating) onUpdate?.();
    updating = true;
  });
  try {
    await sw.register('./sw.js');
    (await sw.ready).active.postMessage('fill'); // 다른 앱이 지운 파일이 있으면 채움
  } catch { /* 저장이 막힌 브라우저: 인터넷이 있을 때만 열림 */ }
}
