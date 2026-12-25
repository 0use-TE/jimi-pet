// 声音：真猫的录音，来源和作者见 README。默认关着，在右键菜单里打开。
window.createSound = function () {
  const MEOW = ['sounds/meow1.mp3', 'sounds/meow2.mp3', 'sounds/meow3.mp3', 'sounds/meow4.mp3', 'sounds/meow5.mp3', 'sounds/meow6.mp3'], PURR = 'sounds/purr.mp3';
  let on = false, meows = null, purring = null, last = -1, quiet = 0;
  const load = (src, volume) => Object.assign(new Audio(src), { volume, preload: 'auto' });
  const play = a => { a.currentTime = 0; a.play().catch(() => {}); }; // 刷新后你还没点过网页时，浏览器不让出声
  function get() { meows ||= MEOW.map(s => load(s, .55)); purring ||= load(PURR, .6); }
  return {
    meow() {                                  // 六种叫法换着来，不连着叫同一声，也不叠在一起
      if (!on || performance.now() < quiet) return; get(); let i; do i = Math.floor(Math.random() * meows.length); while (i === last); last = i; quiet = performance.now() + 1600; purring.pause(); play(meows[i]);
    },
    purr() { if (!on || performance.now() < quiet) return; get(); if (purring.paused) play(purring); },
    get on() { return on; }, set on(v) { on = v; if (v) get(); else { meows?.forEach(a => a.pause()); purring?.pause(); } },
  };
};
