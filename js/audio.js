// 소리 재생. 재생기를 하나만 써서 소리가 겹치지 않게 함
let player = null;
let settle = null;

const finish = (ok) => { const done = settle; settle = null; done?.(ok); };

// 끝까지 나오면 true, 중간에 멈추거나 틀 수 없으면 false
export function play(src) {
  stopAudio();
  player ??= new Audio();
  return new Promise((resolve) => {
    settle = resolve;
    player.onended = () => finish(true);
    player.onerror = () => finish(false);
    player.src = src;
    player.play().catch(() => { if (settle === resolve) finish(false); });
  });
}

export function stopAudio() {
  player?.pause();
  finish(false);
}
