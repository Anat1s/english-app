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

// 화면 하나가 쓰는 재생기. now 는 지금 나오는 소리의 이름이고, 소리가 끝나거나 멈추면 비워짐
export function createPlayer(render) {
  let turn = 0;
  const me = {
    now: null,
    // play() 와 같은 답을 줌. 끝나기 전에 이 재생기로 다른 소리를 틀었으면 'next'
    async play(name, src) {
      const mine = ++turn;
      const sound = play(src);
      me.now = name;
      render();
      const how = await sound;
      if (mine !== turn) return 'next';
      me.now = null;
      return how;
    },
  };
  return me;
}
