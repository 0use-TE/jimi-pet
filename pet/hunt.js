// 小游戏：抓老鼠。老鼠从图标、窗口、任务栏后面探头，点中就掉到地上，基米扑过去抓。
window.createHunt = function (opt) {
  const { ground, places, onEnd, time = 10000 } = opt; let cat = null; // opt.cat 是 jimi.hunt，开局时才取
  const PX = 2, INK = { K: '#17121a', M: '#a39ba6', D: '#857d8a', L: '#d9d1d6', P: '#eaa79b', W: '#fdf4e6' };
  const ART = {
    head: '..KKK........KKK..|.KMMMK......KMMMK.|KMPPPMK....KMPPPMK|KMPPPMKKKKKKMPPPMK|KMPPPMMMMMMMMPPPMK|.KMMMMMMMMMMMMMMK.|..KMMMMMMMMMMMMK..|..KMMKKMMMMKKMMK..|..KMMKWMMMMKWMMK..|..KMMMMMMMMMMMMK..|..KMMMMMPPMMMMMK..|...KMMMMKKMMMMK...|....KLLLLLLLLK....|....KLLLLLLLLK....',
    side: '...............................|...............KKK........KKK..|..............KMMMK......KMMMK.|.............KMPPPMK....KMPPPMK|.........KKKKKMPPPMKKKKKKMPPPMK|.K......KDDDDKMPPPMMMMMMMMPPPMK|KPK....KDDDDDDKMMMMMMMMMMMMMMK.|.KPK..KMMMDDDMMKMMMMMMMMMMMMK..|..KPKKMMMMMMMMMKMMKKMMMMKKMMK..|..KPKKMMMMMMMMMKMMKWMMMMKWMMK..|.KPK.KMMMMMMMMMKMMMMMMMMMMMMK..|.KPK.KMMMMMMMMMKMMMMMPPMMMMMK..|.KPK.KMMMMMMMMMMKMMMMKKMMMMK...|..KPKKMMMMLLLLLLLKKLLLLLLKK....|...KPPKMMLLLLLLLLLKKKKKKK......|....KKKKLLLLLLLLLK.............|........KPPPKKKKKKPPPKKPPPK....|.........KKK......KKK..KKK.....',
  };
  const make = (cls, css = '') => { const e = document.createElement('div'); e.className = cls; e.style.cssText = css; return e; };
  function draw(k) {
    const rows = ART[k].split('|'), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = rows[0].length; c.height = rows.length; c.className = 'px'; c.style.width = c.width * PX + 'px'; c.style.height = c.height * PX + 'px';
    rows.forEach((r, y) => [...r].forEach((p, x) => { if (INK[p]) { g.fillStyle = INK[p]; g.fillRect(x, y, 1, 1); } })); return c;
  }
  const HW = 18 * PX, HH = 14 * PX, SW = 31 * PX, SH = 18 * PX, PAD = 10; // 头、身子的大小；点的范围往外放宽一点
  const rand = (a, b) => a + Math.random() * (b - a);
  let game = null;

  function peep() {                           // 冒出一只：优先在基米附近，不然它跑不过来
    const me = cat.mid(), bar = game.bar.getBoundingClientRect(), near = places().filter(p => !(p.x + HW > bar.left && p.x - HW < bar.right && p.y - HH < bar.bottom + PAD) && Math.abs(p.x - me) < 520 && !game.up.some(u => Math.abs(u.p.x - p.x) < 60 && Math.abs(u.p.y - p.y) < 60));
    let p = near.length && Math.random() < .5 ? near[Math.floor(Math.random() * near.length)] : null;
    for (let i = 0; !p && i < 20; i++) {      // 任务栏后面，别和基米、别的老鼠叠在一起
      const x = rand(Math.max(HW, me - 360), Math.min(innerWidth - HW, me + 360));
      if (Math.abs(x - me) > 90 && !game.up.some(u => Math.abs(u.p.x - x) < 60)) p = { x, y: innerHeight - ground, from: 'below' };
    }
    if (!p) return;
    const side = p.from === 'left', box = make('mouse', `width:${HW + 2 * PAD}px;height:${HH + 2 * PAD}px;left:${p.x - (side ? PAD : HW / 2 + PAD)}px;top:${p.y - (side ? HH / 2 + PAD : HH + PAD)}px`);
    const clip = make('', `position:absolute;inset:${PAD}px;overflow:hidden`), pic = draw('head'); clip.append(pic); box.append(clip); game.layer.append(box);
    const u = { p, box, pic, side, t: 0, stay: rand(1500, 2100) - 500 * (1 - game.left / time) }; game.up.push(u);
    pose(u); box.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); hit(u); });
  }
  function pose(u) {                          // 慢慢探出来，待一会儿，再缩回去
    const k = Math.min(1, u.t / 160, (u.stay + 320 - u.t) / 160), away = Math.round((1 - k) * (u.side ? HW : HH) / PX) * PX;
    u.pic.style.transform = u.side ? `translateX(${-away}px)` : `translateY(${away}px)`;
  }
  function hit(u) {
    if (!game || !game.up.includes(u)) return;
    const r = u.box.getBoundingClientRect(), x = Math.min(innerWidth - SW / 2, Math.max(SW / 2, r.left + r.width / 2)); u.box.remove(); game.up.splice(game.up.indexOf(u), 1);
    const el = make('mouse down', `width:${SW}px;height:${SH}px`); el.append(draw('side')); game.layer.append(el);
    game.fall.push({ el, x, y: Math.min(r.top + PAD, innerHeight - ground - SH), v: -260, flip: x < cat.mid() ? -1 : 1 }); // 背对基米
  }
  function drop(m, dt) {
    const low = innerHeight - ground - SH; m.v += 1800 * dt / 1000; m.y = Math.min(low, m.y + m.v * dt / 1000);
    m.el.style.transform = `translate(${Math.round(m.x - SW / 2)}px, ${Math.round(m.y)}px) scaleX(${m.flip})`; return m.y === low;
  }
  function caught(m) {
    m.el.remove(); if (!game) return; game.n++; head();
    const t = make('plus', `left:${m.x}px;top:${innerHeight - ground - 60}px`); t.textContent = '+1'; game.layer.append(t); game.pluses.push({ t, age: 0 });
  }
  function head() { game.text.textContent = `${game.left > time - 3000 && !game.n ? '点老鼠！' : ''}${game.left > 0 ? `剩 ${Math.ceil(game.left / 1000)} 秒` : '时间到'}　抓到 ${game.n} 只`; }
  function tick(t) {
    if (!game) return; const dt = Math.min(100, t - (game.last ?? t)), g = game; g.last = t; // 切到别的标签页时会停住
    g.left = Math.max(0, g.left - dt); g.next -= dt;
    if (g.left > 0 && g.next <= 0 && g.up.length < 2 && g.up.length + g.fall.length + g.ground.size < 3) { peep(); g.next = rand(650, 1150) - 250 * (1 - g.left / time); }
    for (const u of [...g.up]) { u.t += dt; if (g.left <= 0) u.t = Math.max(u.t, u.stay + 160); if (u.t > u.stay + 320) { u.box.remove(); g.up.splice(g.up.indexOf(u), 1); } else pose(u); }
    for (const m of [...g.fall]) if (drop(m, dt)) { g.fall.splice(g.fall.indexOf(m), 1); g.ground.add(m); cat.prey(m); }
    for (const m of g.ground) if (!m.el.isConnected) g.ground.delete(m); else drop(m, 0); // 窗口变大变小时也贴着地
    for (const p of [...g.pluses]) { p.age += dt; p.t.style.transform = `translate(-50%, ${-Math.round(p.age / 30)}px)`; if (p.age > 700) { p.t.remove(); g.pluses.splice(g.pluses.indexOf(p), 1); } }
    head();
    if (g.left <= 0 && !g.up.length && !g.fall.length && !g.ground.size && !g.pluses.length) return stop(true); // 等基米把地上的抓完
    requestAnimationFrame(tick);
  }
  function stop(done) { if (!game) return; const n = game.n; game.layer.remove(); game.bar.remove(); game = null; cat.end(); onEnd(n, done); }
  if (opt.places) addEventListener('keydown', e => { if (e.key === 'Escape' && game) stop(false); });

  return {
    get on() { return !!game; }, stop, pic: () => draw('head'),
    start() {
      cat = opt.cat; if (game || !cat.start(caught)) return false;
      const layer = make('hunt'), bar = make('huntbar'), text = document.createElement('span'), quit = document.createElement('button'); quit.textContent = '结束'; quit.onclick = () => stop(false);
      bar.append(text, quit); document.body.append(layer, bar);
      game = { layer, bar, text, left: time, next: 500, n: 0, up: [], fall: [], ground: new Set(), pluses: [] }; head(); requestAnimationFrame(tick); return true;
    },
  };
};
