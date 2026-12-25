// 基米桌宠。先加载 sprites.js，再加载这个文件，然后 createJimi({ base: 'pet/' })。
//
// 行为都在这里；“待在哪、怎么挪”交给 host。网页里挪的是元素，
// 以后做 Tauri 版只要换一个 host，改成挪窗口。
(() => {
  const FOOT = 219;                 // 脚底在图里的行，贴着地面
  const STEP = 20 / 12;             // 散步每帧走的格数，和步幅一致，脚不打滑
  const SLEEP = [20, 40], WAKE = 40; // 打瞌睡：循环段、惊醒段
  const LAND = 11, AIR = 6;         // 蹦跳：落地段、腾空那一帧
  const JUMP = 60, UP = 4;          // 跳多高（格）、从第几帧离地
  const HIT = [[108, 44, 106, 104, '40%'], [52, 105, 160, 112, '30%'], [18, 30, 72, 124, '45%']]; // 头、身体、尾巴

  function webHost(el) {
    el.style.position = 'fixed'; el.style.left = el.style.top = '0'; el.style.zIndex = '2147483000';
    document.body.append(el);
    return {
      size: () => ({ w: document.documentElement.clientWidth, h: innerHeight }),
      place(x, y) { const d = devicePixelRatio || 1; el.style.transform = `translate(${Math.round(x * d) / d}px, ${Math.round(y * d) / d}px)`; },
      point: e => ({ x: e.clientX, y: e.clientY }),
      onResize: f => addEventListener('resize', f),
    };
  }

  window.createJimi = function ({ base = '', host: makeHost = webHost, sprites = window.JIMI_SPRITES, napAfter = 60 } = {}) {
    const { w: W, h: H, cols, anims } = sprites;
    const el = document.createElement('div'), cv = document.createElement('canvas'), cx = cv.getContext('2d');
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', '基米，按一下会跳');
    el.style.cssText = 'pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;';
    cv.width = W; cv.height = H; cv.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated;';
    el.append(cv);
    const hits = HIT.map(([, , , , r]) => {   // 只有猫身上能点，旁边透明的地方不挡网页
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;pointer-events:auto;touch-action:none;cursor:grab;border-radius:${r};`;
      el.append(d); return d;
    });
    const host = makeHost(el);

    let scale = 1, x = 0, y = 0, dir = 1, vy = 0;
    let act = 'idle', frame = 0, clock = 0, loops = 1, target = 0, wakeAt = 0, touched = 0, now = 0;
    let drag = null, clicks = [], drawn = '', stay = false, up = 0;

    const floor = () => host.size().h - FOOT * scale;
    const maxX = () => Math.max(0, host.size().w - W * scale);
    const clampX = v => Math.min(maxX(), Math.max(0, v));
    const rand = (a, b) => a + Math.random() * (b - a);

    function fit() {                          // 一格正好占整数个屏幕像素，像素才不会粗细不匀
      const d = devicePixelRatio || 1, before = maxX(), at = before ? x / before : 0;
      scale = Math.max(1, Math.round(d * (host.size().w < 600 ? .6 : 1))) / d;
      el.style.width = W * scale + 'px'; el.style.height = H * scale + 'px';
      x = clampX(at * maxX()); target = clampX(target);
      if (!drag && act !== 'fall') y = floor();
      layout();
    }
    function layout() {
      HIT.forEach(([l, t, w, h], i) => {
        const s = hits[i].style; s.left = (dir > 0 ? l : W - l - w) * scale + 'px';
        s.top = t * scale + 'px'; s.width = w * scale + 'px'; s.height = h * scale + 'px';
      });
      host.place(x, y);
    }
    function face(d) { if (d !== dir) { dir = d; layout(); } }
    function start(name, from = 0) { act = name; frame = from; clock = 0; }
    function idle(n = 1) { start('idle'); loops = n; }

    function walk() {
      const room = maxX(); if (room < 40) return idle();
      do target = rand(0, room); while (Math.abs(target - x) < Math.min(160, room / 3));
      face(target > x ? 1 : -1); start('walk');
    }
    function nap() { face(1); start('doze'); wakeAt = now + rand(25, 60) * 1000; }
    function next() {                         // 闲着的时候干点什么
      if (stay) return idle();
      if (now - touched > napAfter * 1000) { touched = now; return nap(); }
      const r = Math.random();
      if (r < .55) walk(); else if (r < .7) { face(1); start('butterfly'); } else idle();
    }

    function ended() {                        // 一个动作播完了
      if (act === 'idle') { if (--loops > 0) frame = 0; else next(); }
      else if (act === 'walk') frame = 0;
      else { if (act === 'doze') touched = now; idle(); }
    }
    function advance() {
      frame++;
      if (act === 'walk') {
        const left = target - x, s = STEP * scale;
        if (Math.abs(left) <= s) { x = target; host.place(x, y); return idle(Math.random() < .5 ? 1 : 2); }
        x += Math.sign(left) * s; host.place(x, y);
      }
      if (act === 'doze' && frame === SLEEP[1] && now < wakeAt) frame = SLEEP[0];
      if (frame >= anims[act].n) ended();
    }

    function lift() {                         // 跳起来离地多高，抛物线
      if (act !== 'hop' || frame < UP || frame >= LAND) return 0;
      const u = (frame - UP + clock / anims.hop.ms) / (LAND - UP);
      return JUMP * scale * 4 * u * (1 - u);
    }
    function draw() {
      const held = act === 'held' || act === 'fall', name = held ? 'hop' : act, f = held ? AIR : frame, key = name + f + dir;
      if (key === drawn || !img[name].complete) return;
      drawn = key; cx.setTransform(dir, 0, 0, 1, dir > 0 ? 0 : W, 0); cx.clearRect(0, 0, W, H);
      cx.drawImage(img[name], f % cols * W, Math.floor(f / cols) * H, W, H, 0, 0, W, H);
    }
    function tick(t) {
      const dt = Math.min(100, t - (tick.last ?? t)); tick.last = t; now += dt;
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
      else if (clicks.length >= 5) { clicks = []; start('arch'); }
      else if (act !== 'hop' && act !== 'arch' && act !== 'fall') start('hop');
    }

    el.addEventListener('pointerdown', e => {
      if (e.button || drag) return;
      const p = host.point(e); drag = { id: e.pointerId, p, x, y, moved: false }; e.target.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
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
    for (const k in anims) { img[k] = new Image(); img[k].src = /^data:/.test(anims[k].src) ? anims[k].src : base + anims[k].src; }
    fit(); x = clampX(maxX() * .3); y = floor(); layout(); idle(); requestAnimationFrame(tick);

    return {
      el,
      do(name) {                              // walk / hop / butterfly / doze / arch / idle
        if (drag || act === 'fall') return;
        touched = now;
        if (name === 'walk') walk(); else if (name === 'doze') nap(); else if (name === 'butterfly') { face(1); start(name); }
        else if (name === 'idle') idle(); else if (anims[name]) start(name);
      },
      set stay(v) { stay = v; if (v && act === 'walk') idle(); }, // 待着别动：不自己散步，点它还有反应
      get state() { return { act, up, frame, x, y, dir, scale, floor: floor(), maxX: maxX() }; },
    };
  };
})();
