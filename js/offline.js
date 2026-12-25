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
    const reg = await sw.register('./sw.js');
    await sw.ready;
    await reg.update(); // 새 버전이 있으면 그쪽이 파일을 모두 새로 받으므로 채우지 않음
    if (!reg.installing && !reg.waiting) reg.active.postMessage('fill'); // 다른 앱이 지운 파일이 있으면 채움
  } catch { /* 인터넷이 없거나 저장이 막힌 브라우저. 다음에 열 때 다시 함 */ }
}
