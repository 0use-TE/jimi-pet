// 声音：都是现算出来的，不用声音文件。默认关着，在右键菜单里打开。
window.createSound = function () {
  let ctx = null, on = false, purrEnd = 0;
  const wake = () => { if (!on) return null; ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  addEventListener('pointerdown', () => { if (on) wake(); }); // 浏览器要你先点一下才肯出声
  function meow(high = 1) {                   // 带嗡声的音，音调先升后降，嘴巴一张一合
    const c = wake(); if (!c || c.state !== 'running') return; const t = c.currentTime + .02, len = .55, o = c.createOscillator(), out = c.createGain(), p = high * (.95 + Math.random() * .12);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(480 * p, t); o.frequency.linearRampToValueAtTime(760 * p, t + .16); o.frequency.linearRampToValueAtTime(700 * p, t + .32); o.frequency.exponentialRampToValueAtTime(430 * p, t + len);
    for (const [q, g, a, b, d] of [[5, .8, 700, 1500, 800], [8, .4, 1900, 2700, 1700], [9, .12, 3600, 4100, 3500]]) {
      const f = c.createBiquadFilter(), v = c.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + .2); f.frequency.linearRampToValueAtTime(d, t + len); v.gain.value = g; o.connect(f).connect(v).connect(out);
    }
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.7, t + .06); out.gain.setValueAtTime(.7, t + .3); out.gain.exponentialRampToValueAtTime(.001, t + len); out.connect(c.destination); o.start(t); o.stop(t + len + .05);
  }
  function purr(sec = 1.8) {                  // 低低的噪声，一秒抖二十多下
    const c = wake(); if (!c || c.state !== 'running' || c.currentTime < purrEnd) return; const t = c.currentTime, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); purrEnd = t + sec;
    for (let i = 0; i < n; i++) { const u = i / c.sampleRate, beat = Math.max(0, Math.sin(2 * Math.PI * 25 * u)) ** 2, breath = .7 + .3 * Math.sin(2 * Math.PI * .8 * u); d[i] = (Math.random() * 2 - 1) * beat * breath * Math.min(1, u * 5, (sec - u) * 4); }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 1.3; s.connect(f).connect(g).connect(c.destination); s.start(t);
  }
  return { meow, purr, get on() { return on; }, set on(v) { on = v; } };
};
