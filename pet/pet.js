// 基米桌宠。先加载 sprites.js，再加载这个文件，然后 createJimi({ base: 'pet/' })。
//
// 行为都在这里；“待在哪、怎么挪”交给 host。网页里挪的是元素，
// 以后做 Tauri 版只要换一个 host，改成挪窗口。
(() => {
  const FOOT = 224;                 // 脚底在图里的行，贴着地面
  const CURL = 12, SLEEP = [14, 46], WAKE = 46; // 打瞌睡：从哪帧开始蜷着、呼吸循环段、惊醒段
  const LAND = 11, AIR = 6;         // 蹦跳：落地段、腾空那一帧
  const JUMP = 60, UP = 4;          // 跳多高（格）、从第几帧离地
  const HIT = [[108, 44, 106, 104, '40%'], [52, 105, 160, 119, '30% 30% 6% 6%'], [18, 30, 72, 124, '45%']]; // 头、身体、尾巴
  const SINK = 10;                  // 肚子底是圆的，蜷着睡时放低几格，趴实在任务栏上
  const HIT_CURL = [[108, 83, 118, 92, '40%'], [26, 109, 196, 114, '45%'], [0, 0, 0, 0, '0']]; // 蜷着睡的时候：头、身体

  function webHost(el, ground) {            // ground：底下留多高（比如任务栏），猫站在它上面
    el.style.position = 'fixed'; el.style.left = el.style.top = '0'; el.style.zIndex = '2147483000';
    document.body.append(el);
    return {
      size: () => ({ w: document.documentElement.clientWidth, h: innerHeight - ground }),
      place(x, y) { const d = devicePixelRatio || 1; el.style.transform = `translate(${Math.round(x * d) / d}px, ${Math.round(y * d) / d}px)`; },
      point: e => ({ x: e.clientX, y: e.clientY }),
      onResize: f => addEventListener('resize', f),
    };
  }

  window.createJimi = function ({ base = '', host: makeHost = webHost, sprites = window.JIMI_SPRITES, napAfter = 60, ground = 0, size = .6, whim, onEvent = () => {}, onMenu } = {}) {
    const { w: W, h: H, cols, anims, faces, fish, toy } = sprites, faceAt = Object.fromEntries(faces.list.map((f, i) => [f.key, i]));
    const el = document.createElement('div'), cv = document.createElement('canvas'), out = cv.getContext('2d');
    const raw = document.createElement('canvas'), cx = raw.getContext('2d'); // 先按原大小画好，再整张缩放
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', onMenu ? '基米，按一下会跳，右键或长按打开菜单' : '基米，按一下会跳');
    el.style.cssText = 'pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;outline:none;';
    // 有的动作（比如尾巴往后飘）比普通一格大，画布四周留出空，猫的位置不变
    const box = Object.values(anims).map(a => ({ x: a.x || 0, y: a.y || 0, w: a.w || W, h: a.h || H })), most = f => Math.max(0, ...box.map(f));
    const padX = most(a => Math.max(-a.x, a.x + a.w - W)), padT = most(a => -a.y), padB = most(a => a.y + a.h - H);
    raw.width = W + 2 * padX; raw.height = H + padT + Math.max(padB, SINK);
    cv.style.cssText = 'position:absolute;max-width:none;'; el.append(cv);
    // 用 Tab 键选中时，头顶出现一个小箭头；用鼠标点、拎都不出现
    const mark = document.createElement('div'); let tab = false; mark.hidden = true;
    mark.style.cssText = 'position:absolute;left:calc(50% - 8px);top:0;width:16px;height:10px;background:#17121a;clip-path:polygon(0 0,100% 0,50% 100%);'; el.append(mark);
    addEventListener('keydown', e => { tab = e.key === 'Tab'; }, true); addEventListener('pointerdown', () => { tab = false; mark.hidden = true; }, true);
    el.addEventListener('focus', () => { mark.hidden = !tab; }); el.addEventListener('blur', () => { mark.hidden = true; });
    const hits = HIT.map(([, , , , r]) => {   // 只有猫身上能点，旁边透明的地方不挡网页
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;pointer-events:auto;touch-action:none;cursor:grab;border-radius:${r};`;
      el.append(d); return d;
    });
    const host = makeHost(el, ground);

    let scale = 1, soft = false, lying = false, x = 0, y = 0, dir = 1, vy = 0;
    let act = 'idle', frame = 0, clock = 0, loops = 1, target = 0, wakeAt = 0, touched = 0, now = 0;
    let drag = null, clicks = [], drawn = '', stay = false, hold = false, called = false, up = 0;
    let show = [], showEnd = 0, food = null, play = null, laps = 0, rub = { d: 0, t: 0 };

    const floor = () => host.size().h - FOOT * scale;
    const maxX = () => Math.max(0, host.size().w - W * scale);
    const clampX = v => Math.min(maxX(), Math.max(0, v));
    const rand = (a, b) => a + Math.random() * (b - a);

    function fit() {                          // 差不多时让一格正好占整数个屏幕像素，最清楚；差太多就平滑缩放
      const d = devicePixelRatio || 1, before = maxX(), at = before ? x / before : 0;
      const want = d * size * (host.size().w < 600 ? .85 : 1), whole = Math.round(want), near = whole >= 1 && Math.abs(whole / want - 1) <= .2, cell = near ? whole : want;
      scale = cell / d; soft = !near; drawn = '';
      cv.width = Math.round(raw.width * cell); cv.height = Math.round(raw.height * cell); out.imageSmoothingEnabled = soft; out.imageSmoothingQuality = 'high';
      cv.style.left = -Math.round(padX * cell) / d + 'px'; cv.style.top = -Math.round(padT * cell) / d + 'px'; cv.style.width = cv.width / d + 'px'; cv.style.height = cv.height / d + 'px';
      el.style.width = W * scale + 'px'; el.style.height = H * scale + 'px';
      x = clampX(at * maxX()); target = clampX(target);
      if (!drag && act !== 'fall') y = floor();
      layout();
    }
    const sink = () => lying ? Math.min(SINK, Math.floor(ground / scale)) : 0; // 底下没有任务栏就不放低，免得被屏幕切掉
    function layout() {
      (lying ? HIT_CURL : HIT).forEach(([l, t, w, h], i) => {
        const s = hits[i].style; s.left = (dir > 0 ? l : W - l - w) * scale + 'px';
        s.top = (t + sink()) * scale + 'px'; s.width = w * scale + 'px'; s.height = h * scale + 'px';
      });
      host.place(x, y);
    }
    function face(d) { if (d !== dir) { dir = d; layout(); } }
    function start(name, from = 0) { act = name; frame = from; clock = 0; }
    function idle(n = 1) { start('idle'); loops = n; if (play && !drag) chase(); }

    function walk() {
      const room = maxX(); if (room < 40) return idle();
      do target = clampX(x + rand(-420, 420) * scale); while (Math.abs(target - x) < Math.min(120 * scale, room / 3));
      go('walk');
    }
    function go(how) { face(target > x ? 1 : -1); start(how); }
    function dash(n = 2 + Math.floor(Math.random() * 3)) { // 突然疯跑几个来回
      const room = maxX(); if (room < 40) return idle();
      laps = n - 1; target = x < room / 2 ? room * rand(.8, 1) : room * rand(0, .2); go('run');
    }
    function arrive() {
      if (food?.down) return goEat();
      if (called) { called = false; return emote(['meow', 700], ['happy', 1300]); }
      if (act === 'run' && laps > 0 && !play && !stay) return dash(laps);
      idle(Math.random() < .5 ? 1 : 2);
    }
    function nap() { face(1); start('doze'); wakeAt = now + rand(25, 60) * 1000; }
    function emote(...steps) {                // emote(['fish', 1200], ['chew', 2000])：依次换表情
      const from = act === 'idle' || act === 'calm' ? frame % anims.calm.n : 0;
      show = steps; showEnd = now + show[0][1]; if (/^(confused|bubble)$/.test(show[0][0])) face(1); // 带字的不能反过来
      start('calm', from);
    }
    const mouth = d => (d > 0 ? 180 : W - 180) * scale;
    function come(at) {                       // 叫它过来
      if (drag || act === 'fall' || food || play) return false;
      const to = clampX(at - W * scale / 2), far = Math.abs(to - x); touched = now; laps = 0;
      if (far < 8) emote(['happy', 1300]); else { target = to; called = true; go(far > 90 * scale ? 'run' : 'walk'); }
      return true;
    }
    function goEat() {                        // 走到鱼跟前
      const reach = d => food.x - mouth(d), ok = d => reach(d) >= 0 && reach(d) <= maxX();
      let d = food.x > x + W * scale / 2 ? 1 : -1; if (!ok(d) && ok(-d)) d = -d;
      food.dir = d; target = clampX(reach(d)); if (Math.abs(target - x) < 1) return eat();
      go(Math.abs(target - x) > 60 * scale ? 'pounce' : 'walk');
    }
    function eat() {
      face(food.dir); food.el.remove(); food = null; touched = now;
      onEvent('eat'); emote(['fish', 1400], ['chew', 2200], ['lick', 700], ['happy', 1300]);
    }
    function feed(at) {                       // 从上面掉一条小鱼干
      if (food || play) return false;
      const c = document.createElement('img'), w = fish.w * scale, all = host.size().w; c.src = img.fish.src; c.alt = '';
      c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;image-rendering:${soft ? 'auto' : 'pixelated'};pointer-events:none;z-index:2147482999;`; document.body.append(c);
      let fx = at === undefined ? 0 : Math.min(all - w, Math.max(w, at));
      const me = x + W * scale / 2, far = 700 * scale; // 随便掉的时候别太远，也别砸在头上
      if (at === undefined) do fx = rand(Math.max(w, me - far), Math.min(all - w, me + far)); while (all > 700 && Math.abs(fx - me) < 200 * scale);
      food = { el: c, x: fx, y: -40, v: 0, down: false }; touched = now; return true;
    }
    function dropFood(dt) {
      if (!food || food.down) return;
      const ground = host.size().h - (fish.h + 3) * scale; food.v += 1800 * dt / 1000; food.y += food.v * dt / 1000;
      food.y = Math.min(food.y, ground); food.down = food.y === ground;
      food.el.style.transform = `translate(${Math.round(food.x - fish.w * scale / 2)}px, ${Math.round(food.y)}px)`;
      if (food.down && /^(idle|walk|run|pounce|calm|butterfly|doze)$/.test(act)) goEat(); // 可能当场就吃掉，所以放最后
    }
    function tease(ms = 20000) {              // 蝴蝶跟着鼠标飞，它追着扑
      if (play || food) return false;
      const c = document.createElement('div'), w = toy.w * scale, h = toy.h * scale;
      c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;background:url("${img.toy.src}") 0 0/200% 100%;image-rendering:${soft ? 'auto' : 'pixelated'};pointer-events:none;z-index:2147483001;`; document.body.append(c);
      const move = e => { const p = host.point(e); play.tx = p.x; play.ty = p.y; };
      play = { el: c, x: x + W * scale / 2, y: floor(), tx: rand(.2, .8) * host.size().w, ty: floor(), end: now + ms, move };
      addEventListener('pointermove', move); addEventListener('pointerdown', move); touched = now;
      laps = 0; if (/^(idle|walk|run|pounce|calm|butterfly|doze)$/.test(act)) idle();
      return true;
    }
    function fly(dt) {
      if (!play) return;
      const k = 1 - Math.exp(-dt / 180); play.x += (play.tx - play.x) * k; play.y += (play.ty - play.y) * k; touched = now;
      const s = play.el.style; s.transform = `translate(${Math.round(play.x - toy.w * scale / 2)}px, ${Math.round(play.y - 14 * scale + 6 * Math.sin(now / 160))}px)`;
      s.backgroundPosition = Math.floor(now / 110) % 2 ? '100% 0' : '0 0';
      if (now < play.end) return;
      play.el.remove(); removeEventListener('pointermove', play.move); removeEventListener('pointerdown', play.move); play = null;
      if (/^(idle|walk|run|pounce|calm)$/.test(act)) emote(['laugh', 1500]);
    }
    const under = () => clampX(play.x - W * scale / 2);
    function chase() {
      target = under(); const d = target - x;
      if (Math.abs(d) > 30 * scale) go('pounce');
      else if (Math.random() < .7) { start('hop'); onEvent('play'); }
      else emote([Math.random() < .5 ? 'up' : 'big', 450]);
    }
    function next() {                         // 闲着的时候干点什么
      called = false;
      if (food?.down) return goEat();
      if (hold) return idle();
      const w = whim?.(x + W * scale / 2); if (w) return emote(...w);
      if (stay) return idle();
      if (now - touched > (typeof napAfter === 'function' ? napAfter() : napAfter) * 1000) { touched = now; return nap(); }
      const r = Math.random();
      if (r < .5) walk(); else if (r < .56) dash(); else if (r < .7) { face(1); start('butterfly'); } else idle();
    }

    function ended() {                        // 一个动作播完了
      if (act === 'idle') { if (--loops > 0) frame = 0; else next(); }
      else if (act === 'walk' || act === 'run' || act === 'pounce') frame = 0;
      else { if (act === 'doze') touched = now; idle(); }
    }
    function step(s) {                        // 往目标挪一步，到了返回 true
      const left = target - x;
      if (Math.abs(left) <= s) { x = target; host.place(x, y); arrive(); return true; }
      x += Math.sign(left) * s; host.place(x, y);
    }
    function advance() {
      frame++;
      if (act === 'pounce' && play) { target = under(); if (Math.abs(target - x) > 2) face(target > x ? 1 : -1); }
      if ((act === 'walk' || act === 'run' || act === 'pounce') && step(anims[act].step * scale)) return; // 一帧挪一步，脚不打滑
      if (act === 'doze' && frame === SLEEP[1] && now < wakeAt) frame = SLEEP[0];
      if (act === 'calm' && frame >= anims.calm.n) frame = 0;
      if (frame >= anims[act].n) ended();
    }

    function lift() {                         // 跳起来离地多高，抛物线
      if (act !== 'hop' || frame < UP || frame >= LAND) return 0;
      const u = (frame - UP + clock / anims.hop.ms) / (LAND - UP);
      return JUMP * scale * 4 * u * (1 - u);
    }
    function draw() {
      const held = act === 'held' || act === 'fall', name = held ? 'hop' : act, f = held ? AIR : frame, k = act === 'calm' ? show[0][0] : '', key = name + f + dir + k;
      if (key === drawn || !img[name].complete || !img.faces.complete) return;
      drawn = key; const curl = act === 'doze' && frame >= CURL && frame < WAKE; if (curl !== lying) { lying = curl; layout(); }
      const a = anims[name], w = a.w || W, h = a.h || H;
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, raw.width, raw.height); cx.setTransform(dir, 0, 0, 1, padX + (dir > 0 ? 0 : W), padT);
      cx.drawImage(img[name], f % cols * w, Math.floor(f / cols) * h, w, h, a.x || 0, (a.y || 0) + sink(), w, h);
      if (k) { const i = faceAt[dir < 0 && { left: 'right', right: 'left' }[k] || k]; // 图翻转时左右对调
        cx.drawImage(img.faces, i % cols * faces.w, Math.floor(i / cols) * faces.h, faces.w, faces.h, faces.x, faces.y + faces.dy[f], faces.w, faces.h); }
      out.clearRect(0, 0, cv.width, cv.height); out.drawImage(raw, 0, 0, cv.width, cv.height);
    }
    function tick(t) {
      const dt = Math.min(100, t - (tick.last ?? t)); tick.last = t; now += dt; dropFood(dt); fly(dt);
      if (act === 'calm' && now >= showEnd) { show = show.slice(1); if (show.length) showEnd = now + show[0][1]; else { const f = frame; idle(); if (act === 'idle') frame = f; } }
      if (act === 'fall') {
        vy += 3000 * dt / 1000; y += vy * dt / 1000;
        if (y >= floor()) { y = floor(); start('hop', LAND); }
        host.place(x, y);
      } else if (act !== 'held') {
        clock += dt;
        while (act !== 'held' && clock >= anims[act].ms) { clock -= anims[act].ms; const a = act; advance(); if (act !== a) { clock = 0; break; } }
      }
      const h = lift(); if (h !== up) { up = h; host.place(x, y - up); }
      draw(); requestAnimationFrame(tick);
    }

    function poke() {                         // 点一下：睡着就叫醒，平时蹦一下，连点五下炸毛
      touched = now; clicks = clicks.filter(t => now - t < 2500); clicks.push(now);
      if (act === 'doze') { clicks = []; if (frame < WAKE) start('doze', WAKE); }
      else if (clicks.length >= 5) { clicks = []; start('arch'); onEvent('angry'); }
      else if (act !== 'hop' && act !== 'arch' && act !== 'fall') { start('hop'); onEvent('poke'); }
    }

    function menu() {                         // 右键、长按、键盘菜单键
      if (!onMenu || drag?.moved) return;
      drag = null; onMenu();
    }
    el.addEventListener('contextmenu', e => { if (onMenu) { e.preventDefault(); menu(); } });
    el.addEventListener('pointerdown', e => {
      if (e.button || e.ctrlKey || drag) return;
      if (e.pointerType === 'touch') { const id = e.pointerId; setTimeout(() => { if (drag?.id === id && !drag.moved && drag.at === e.timeStamp) menu(); }, 500); }
      const p = host.point(e); drag = { id: e.pointerId, p, x, y, moved: false, at: e.timeStamp }; e.target.setPointerCapture(e.pointerId);
    });
    function pat() { touched = now; clicks = []; emote(...(onEvent('pat') || [['happy', 1800]])); }
    function stroke(e) {                      // 鼠标在身上来回蹭就是摸
      if (e.pointerType === 'touch' || !/^(idle|walk|run|pounce|calm|butterfly)$/.test(act) || food?.down) return;
      rub.d = now - rub.t > 400 ? 0 : rub.d + Math.hypot(e.movementX, e.movementY); rub.t = now;
      if (rub.d < 260 * scale) return;
      rub.d = 0; if (act === 'calm' && show[0][0] === 'happy') { showEnd = now + 1800; onEvent('pat'); } else pat();
    }
    el.addEventListener('pointermove', e => {
      if (!drag) return stroke(e);
      if (!drag || e.pointerId !== drag.id) return;
      const p = host.point(e), dx = p.x - drag.p.x, dy = p.y - drag.p.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) { y -= up; up = 0; Object.assign(drag, { moved: true, x, y }); start('held'); hits.forEach(h => h.style.cursor = 'grabbing'); }
      x = clampX(drag.x + dx); y = Math.min(floor(), Math.max(-40 * scale, drag.y + dy)); host.place(x, y);
    });
    const drop = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null; hits.forEach(h => h.style.cursor = 'grab');
      if (moved) { touched = now; vy = 0; start('fall'); } else if (e.type === 'pointerup') poke();
    };
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) poke(); } });
    host.onResize(fit);

    const img = {};
    for (const [k, a] of Object.entries({ ...anims, faces, fish, toy })) { img[k] = new Image(); img[k].src = /^data:/.test(a.src) ? a.src : base + a.src; }
    fit(); x = clampX(maxX() * .3); y = floor(); layout(); idle(); requestAnimationFrame(tick);

    return {
      el,
      do(name, at) {                          // walk / run / hop / butterfly / doze / arch / idle / feed / pat / tease / come
        if (drag || act === 'fall' || ((food || play) && name !== 'feed')) return false;
        if (name === 'feed') return feed(at);
        if (name === 'come') return come(at);
        if (name === 'tease') return tease();
        touched = now; if (name === 'pat') return pat();
        if (name === 'walk') walk(); else if (name === 'run') dash(); else if (name === 'doze') nap(); else if (name === 'butterfly') { face(1); start(name); }
        else if (name === 'idle') idle(); else if (anims[name]) start(name);
      },
      emote(key, ms = 3000) { if (drag || act === 'fall' || food || play || !(key in faceAt)) return false; touched = now; emote([key, ms]); return true; },
      steps(s) { if (/^(idle|walk|run|pounce)$/.test(act)) emote(...s); },
      set stay(v) { stay = v; if (v && (act === 'walk' || act === 'run' || act === 'pounce') && !food && !play) idle(); }, // 待着别动：不自己散步，点它还有反应
      set hold(v) { hold = v; if (v && (act === 'walk' || act === 'run' || act === 'pounce') && !food && !play) { laps = 0; idle(); } }, // 菜单开着时先站住
      get state() { return { act, up, show: act === 'calm' ? show[0][0] : null, food: !!food, play: !!play, frame, x, y, dir, scale, floor: floor(), maxX: maxX() }; },
    };
  };
})();
