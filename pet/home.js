// 基米的家当：猫窝、纸箱、毛线球。大小跟着猫走，都放在脚下这条线上，能左右拖；点一下就叫它去用。
window.createHome = function ({ ground, pet, onMove = () => {}, onUse = () => {} }) {
  const px = () => pet.state.scale / .3, T = window.JIMI_THINGS, Z = 2147483000;
  const KIND = { bed: { w: 88, h: 36, at: .8, mid: 124 }, box: { w: 88, h: 34, at: .55, mid: 120 }, ball: { w: 18, h: 18, at: .4 } };
  const out = {}; let inside = null, chase = null, last = 0, coolAt = 0;
  const rand = (a, b) => a + Math.random() * (b - a), wide = k => KIND[k].w * px(), clamp = (k, x) => Math.min(innerWidth - wide(k) / 2, Math.max(wide(k) / 2, x));

  function show(k, at) {
    if (out[k]) return; const K = KIND[k], layers = [T[k].back(), T[k].front?.()].filter(Boolean).map((c, i) => {
      c.style.cssText = `position:fixed;left:0;bottom:${ground}px;touch-action:none;cursor:grab;z-index:${Z - 20 + i}`; document.body.append(c); return c; });
    const o = out[k] = { k, layers, x: clamp(k, (at ?? K.at) * innerWidth), v: 0, turn: 0 }; let d = null;
    for (const c of layers) {
      c.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); d = { x: e.clientX, from: o.x, moved: false, t: e.timeStamp, px: e.clientX }; c.setPointerCapture(e.pointerId); });
      c.addEventListener('pointermove', e => { if (!d) return; if (Math.abs(e.clientX - d.x) > 4) d.moved = true; if (d.moved) { if (inside === k) leave(); o.v = k === 'ball' ? (e.clientX - d.px) / Math.max(8, e.timeStamp - d.t) * 1000 : 0; d.px = e.clientX; d.t = e.timeStamp; o.x = clamp(k, d.from + e.clientX - d.x); } });
      const up = e => { if (!d) return; const m = d.moved; d = null; o.held = false; if (e.type !== 'pointerup') return; if (m) { onMove(k, o.x / innerWidth); if (k === 'ball' && Math.abs(o.v) > 120) use(k, true); } else { if (k === 'ball') o.v = (o.x > e.clientX ? 1 : -1) * 520; use(k, true); } };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
    }
    place(o);
  }
  function hide(k) { if (!out[k]) return; if (inside === k) leave(); if (k === 'ball') chase = null; out[k].layers.forEach(c => c.remove()); delete out[k]; }
  function leave() { inside = null; if (/^(doze|calm)$/.test(pet.state.act)) pet.do('idle'); }
  function place(o) {
    const x = Math.round(o.x - wide(o.k) / 2), W = wide(o.k) + 'px', H = KIND[o.k].h * px() + 'px', turn = o.k === 'ball' ? ` rotate(${Math.round(o.x / (wide('ball') / 2) / (Math.PI / 8)) * 22.5}deg)` : '';
    o.layers.forEach((c, i) => { if (c.style.width !== W) { c.style.width = W; c.style.height = H; } c.style.transform = `translate(${x}px,0)${turn}`; c.style.zIndex = i ? (inside === o.k ? Z + 1 : Z - 19) : Z - 20; });
  }

  // 去用一样东西。asked：你点的，它在高处也会下来；不是你点的就只在顺路时去
  function use(k, asked, stillWanted) {
    const o = out[k], s = pet.state; if (!o || inside === k || (!asked && s.perch)) return false;
    if (k === 'ball') { chase = { left: 3 + Math.floor(Math.random() * 3), end: performance.now() + 15000 }; if (!run()) { chase = null; return false; } onUse(k); return true; }
    chase = null; return pet.visit({ x: o.x - KIND[k].mid * s.scale, perch: 0, dir: 1, nap: k === 'bed', then() {
      if (stillWanted && !stillWanted()) return false; // 走到窝前，专注可能已结束
      const now = pet.state; if (!out[k] || Math.abs(now.x + KIND[k].mid * now.scale - out[k].x) > 24) return false; // 半路被挪走了
      inside = k; onUse(k); if (k === 'bed') return pet.nap();
      const looks = [['left', 1100], ['right', 1100], ['up', 900], ['wink', 700], ['smug', 1300], ['bleh', 700], ['big', 900]].sort(() => Math.random() - .5).slice(0, 4); pet.steps([['happy', 1400], ...looks, ['happy', 1600]]);
    } });
  }
  function aim() { const s = pet.state, o = out.ball, mid = s.x + 121 * s.scale, d = o.x > mid ? 1 : -1; return { x: o.x - (d > 0 ? 200 : 42) * s.scale, d }; }
  function run() { return pet.visit({ x: aim().x, perch: 0, how: 'pounce', then: hit }); }
  function hit() {                            // 追到了，再拍出去
    const o = out.ball; if (!o || !chase) return false; const d = aim().d;
    if (--chase.left <= 0 || performance.now() > chase.end) { chase = null; o.v = 0; onUse('caught'); return pet.steps([['smug', 1200], ['happy', 900]]); }
    o.v = (o.x < 120 ? 1 : o.x > innerWidth - 120 ? -1 : d) * rand(420, 700); chase.wait = 260; return pet.steps([['big', 400]]); // 看它滚出去，再追
  }
  // 你把它放到窝里或箱子里
  function dropped() { const s = pet.state; if (s.perch) return; for (const k of ['bed', 'box']) if (out[k] && Math.abs(s.x + KIND[k].mid * s.scale - out[k].x) < 60) { pet.after(() => use(k, true)); return; } }

  function tick(t) {
    const dt = Math.min(50, t - (last || t)) / 1000; last = t; const o = out.ball, s = pet.state;
    if (chase && (s.food || s.play || s.gone)) chase = null; // 新动作接管移动，别再让毛线球改写目的地
    if (o) { o.x += o.v * dt; o.v *= Math.exp(-1.5 * dt); if (Math.abs(o.v) < 12) o.v = 0; const x = clamp('ball', o.x); if (x !== o.x) { o.x = x; o.v *= -.7; } if (chase?.wait > 0) { if ((chase.wait -= dt * 1000) <= 0 && !run()) chase = null; } else if (chase) pet.retarget(aim().x); }
    if (inside) { const p = out[inside]; if (!p || /^(held|fall|walk|run|pounce)$/.test(s.act) || Math.abs(s.x + KIND[inside].mid * s.scale - p.x) > 30) inside = null; }
    pet.cushion = inside === 'bed'; for (const k in out) place(out[k]); requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick); addEventListener('resize', () => { for (const k in out) out[k].x = clamp(k, out[k].x); });
  return {
    show, hide, use, dropped, get inside() { return inside; }, get chasing() { return !!chase; }, at: k => out[k]?.x, stop() { chase = null; },
    bed: () => !!out.bed && use('bed'),
    idea() { const t = performance.now(); if (t < coolAt || inside) return false; const has = ['ball', 'box'].filter(k => out[k]); if (!has.length || Math.random() > .3) return false; coolAt = t + rand(60, 150) * 1000; return use(has[Math.floor(Math.random() * has.length)]); },
  };
};
