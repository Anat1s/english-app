// 소리 재생. 재생기를 하나만 써서 소리가 겹치지 않게 함
let player = null;
let settle = null;

const finish = (how) => { const done = settle; settle = null; done?.(how); };

// 끝까지 나오면 'end', 중간에 멈추면 'stop', 틀 수 없으면 'fail'
// 아직 아무 데도 누르지 않아서 폰이 저절로 트는 소리를 막은 것은 'stop'. 듣기를 누르면 나옴
// 앱을 벗어난 동안에도 'stop'. 다른 앱을 쓰는데 이 앱이 혼자 말하지 않게
export function play(src) {
  stopAudio();
  if (globalThis.document?.hidden) return Promise.resolve('stop');
  player ??= new Audio();
  return new Promise((resolve) => {
    settle = resolve;
    player.onended = () => finish('end');
    player.onerror = () => finish('fail');
    player.src = src;
    player.play().catch((e) => { if (settle === resolve) finish(e.name === 'NotAllowedError' ? 'stop' : 'fail'); });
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
    // src 가 여러 개면 차례로 틈. play() 와 같은 답을 주고, 끝나기 전에 이 재생기로 다른 소리를 틀었으면 'next'
    async play(name, src) {
      const mine = ++turn;
      const [one, ...rest] = [src].flat();
      let sound = play(one);
      me.now = name;
      render();
      let how = await sound;
      while (how === 'end' && mine === turn && rest.length) {
        sound = play(rest.shift());
        how = await sound;
      }
      if (mine !== turn) return 'next';
      me.now = null;
      return how;
    },
  };
  return me;
}
