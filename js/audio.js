// 소리 재생. 재생기를 하나만 써서 소리가 겹치지 않게 함
let player = null;
let settle = null;

const finish = (how) => { const done = settle; settle = null; done?.(how); };

// 끝까지 나오면 'end', 중간에 멈추면 'stop', 틀 수 없으면 'fail'
export function play(src) {
  stopAudio();
  player ??= new Audio();
  return new Promise((resolve) => {
    settle = resolve;
    player.onended = () => finish('end');
    player.onerror = () => finish('fail');
    player.src = src;
    player.play().catch(() => { if (settle === resolve) finish('fail'); });
  });
}

export function stopAudio() {
  player?.pause();
  finish('stop');
}
