// 基米桌宠。先加载 sprites.js，再加载这个文件，然后 createJimi({ base: 'pet/' })。
//
// 动作与坐标由同一个 host 处理，Windows 窗口和网页共用这一套行为。
(() => {
  const FOOT = 224;                 // 脚底在图里的行，贴着地面
  const CURL = 12, SLEEP = [14, 46], WAKE = 46; // 打瞌睡：从哪帧开始蜷着、呼吸循环段、惊醒段
  const LAND = 11, AIR = 6;         // 蹦跳：落地段、腾空那一帧
  const JUMP = 60, UP = 4;          // 跳多高（格）、从第几帧离地
  const PUSH = 2;                   // 扑跑第 1 帧两只后脚落稳，第 2 帧开始蹬地（从 0 数）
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

  window.createJimi = function ({ base = '', host: makeHost = webHost, sprites = window.JIMI_SPRITES, napAfter = 60, ground = 0, size = .6, readPixels = false, whim, onEvent = () => {}, onMenu, spot, ledges = () => [], idea, bed, napFor } = {}) {
    const { w: W, h: H, cols, anims, faces, fish, toy } = sprites, faceAt = Object.fromEntries(faces.list.map((f, i) => [f.key, i]));
    const el = document.createElement('div'), cv = document.createElement('canvas'), out = cv.getContext('2d', {willReadFrequently: readPixels});
    const raw = document.createElement('canvas'), cx = raw.getContext('2d'); // 先按原大小画好，再整张缩放
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', onMenu ? '基米，按一下会跳，右键或长按打开菜单' : '基米，按一下会跳');
    el.style.cssText = 'pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;outline:none;';
    // 有的动作（比如尾巴往后飘）比普通一格大，画布四周留出空，猫的位置不变
    const box = Object.values(anims).map(a => ({ x: a.x || 0, y: a.y || 0, w: a.w || W, h: a.h || H })), most = f => Math.max(0, ...box.map(f));
    // 拎起时绕按下的位置小幅旋转，给伸出去的爪尖和尾巴留空。
    const padX = Math.max(56, most(a => Math.max(-a.x, a.x + a.w - W))), padT = most(a => -a.y), padB = most(a => a.y + a.h - H) + 36;
    raw.width = W + 2 * padX; raw.height = H + padT + Math.max(padB, SINK);
    cx.imageSmoothingEnabled = false;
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
    let landed = null;                        // 到了地方、站稳以后要做的事
    let home = null;                          // 玩完抓老鼠要回去的地方：{ x, perch, dir }
    let hunt = null;                          // 抓老鼠小游戏：list 是掉在地上的老鼠，caught 是抓到时告诉游戏
    let gone = null, after = null;            // 出门：going 正往外跑，away 不在，back 正跑回来；after 是回来以后的表情

    let perch = Math.max(0, spot?.up || 0);   // 被放在离地多高的地方，0 就是站在最下面
    const bottom = () => host.size().h - FOOT * scale;
    const floor = () => Math.max(Math.min(bottom(), -30 * scale), bottom() - perch);
    // 每次抓起换一段循环；前四帧从站姿垂下，后四帧负责收腿落地。
    const liftSheet = anims.held, transitions = liftSheet.extra.length, enter = transitions / 2;
    const moves = liftSheet.actions.map(a => ({ ...a, duration: a.times.reduce((sum, ms) => sum + ms, 0) }));
    let lastMove = null, landing = null;
    function pickUp() {
      // 只在真正拖动时抽一次，同一次抓起不会换姿势。
      const choices = moves.filter(move => move !== lastMove);
      const move = choices[Math.floor(Math.random() * choices.length)] ?? moves[0];
      lastMove = move;
      Object.assign(drag, { moved: true, move, since: now, lastX: drag.p.x, angle: 0, spin: 0 });
      up = 0; home = landed = landing = null; called = false; laps = 0; clicks = [];
      bubble(); start('held'); onEvent('lift', move.key);
      hits.forEach(h => h.style.cursor = 'grabbing');
    }
    function heldFrame(age, move) {
      // 原版是斜着垂下来的，起落只经过半悬空的姿势。
      const intro = (move.key === 'classic' ? 2 : enter) * liftSheet.ms;
      if (age < intro) return Math.floor(age / liftSheet.ms);
      let t = (age - intro) % move.duration;
      for (let i = 0; i < move.times.length; i++) {
        if (t < move.times[i]) return move.first + i;
        t -= move.times[i];
      }
      return move.first;
    }
    const extension = () => liftSheet.extra[frame] ?? liftSheet.hang;
    function dangle(dt) {
      frame = heldFrame(now - drag.since, drag.move);
      // 保留按下时的抓点，不把胸口或尾巴吸到后颈。脚底靠近任务栏时让出垂腿的高度。
      const classic = drag.move.key === 'classic';
      const progress = Math.min(1, (now - drag.since) / ((classic ? 2 : enter) * liftSheet.ms));
      const paw = classic ? (liftSheet.x + liftSheet.w - W) * progress * scale : 0;
      const tail = classic ? -liftSheet.x * progress * scale : 0;
      const left = dir < 0 ? paw : tail, right = maxX() - (dir > 0 ? paw : tail);
      const top = -30 * scale, low = bottom() - extension() * scale;
      x = clampX(Math.max(left, Math.min(right, drag.q.x - drag.grip.x * scale)));
      y = Math.min(low, Math.max(top, drag.q.y - drag.grip.y * scale));
      host.place(x, y);
      if (!dt) return;
      // 只有水平移动才带动摆动。鼠标停住后回正，四肢和表情继续播放。
      const speed = (drag.q.x - drag.lastX) / (scale * dt);
      const tilt = Math.max(-11, Math.min(11, speed * 9));
      drag.lastX = drag.q.x;
      for (let t = dt / 1000; t > 0; t -= .012) {
        const h = Math.min(t, .012);
        drag.spin += (300 * (tilt - drag.angle) - 22 * drag.spin) * h;
        drag.angle += drag.spin * h;
      }
      // 贴边时逐渐减小角度，避免爪子或尾尖转出屏幕。
      const limit = Math.max(0, Math.min(x - left, right - x, y - top, low - y) / (5 * scale));
      drag.angle = Math.max(-limit, Math.min(limit, drag.angle));
    }
    function settle(grab) {                  // 靠近地面或窗口上边就站上去
      const feet = y + (FOOT + extension()) * scale, mid = x + W * scale / 2, near = 34 * scale, low = host.size().h;
      const edge = ledges().filter(l => mid > l.left && mid < l.right && l.y - feet > -2 * near && l.y - feet < 3 * near && l.y > (FOOT - 40) * scale).sort((a, b) => Math.abs(a.y - feet) - Math.abs(b.y - feet))[0];
      perch = low - feet < near ? 0 : low - (edge ? edge.y : feet);
      // 快速松手从相应的半空姿势收腿，不先切到完全悬空或跳跃的帧。
      const first = frame < enter ? transitions - 1 - frame : grab.move.key === 'classic' ? enter + 1 : enter;
      // 踩空气或抱爪时沿最近的半圈收腿，至多用 96 毫秒。
      const move = grab.move, phase = frame - move.first, n = move.times.length;
      const distance = phase < 0 || move.key === 'classic' ? 0 : phase < n / 2 ? -phase : n - phase;
      const count = Math.min(4, Math.abs(distance));
      const retract = Array.from({length: count}, (_, i) => frame + Math.round(distance * i / count));
      landing = { first, retract, from: y, since: now, tilt: grab.angle, angle: grab.angle, grip: grab.grip };
      start('fall', retract[0] ?? first); onEvent('put');
    }
    function land() {
      const { first, retract, since, tilt, from } = landing, age = now - since;
      const fold = Math.floor(age / 24);
      landing.angle = tilt * Math.max(0, 1 - age / (enter * liftSheet.ms));
      if (fold < retract.length) { frame = retract[fold]; return; }
      const step = (age - retract.length * 24) / liftSheet.ms;
      if (step >= transitions - first) {
        y = floor(); landing = null; idle();
      } else {
        frame = first + Math.floor(step);
        const t = step / (transitions - first);
        y = Math.min(bottom() - extension() * scale, from + (floor() - from) * t);
      }
      host.place(x, y);
    }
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
      if (!gone) { x = clampX(at * maxX()); target = clampX(target); } else if (gone === 'back') target = clampX(target);
      if (!drag && act !== 'fall') y = floor();
      layout();
    }
    let cushion = false;                      // 睡在窝里：垫高一点，不往下放
    const sink = () => lying ? cushion ? -7 : Math.min(SINK, Math.floor(ground / scale)) : 0; // 底下没有任务栏就不放低，免得被屏幕切掉
    function layout() {
      (lying ? HIT_CURL : HIT).forEach(([l, t, w, h], i) => {
        const s = hits[i].style; s.left = (dir > 0 ? l : W - l - w) * scale + 'px';
        s.top = (t + sink()) * scale + 'px'; s.width = w * scale + 'px'; s.height = h * scale + 'px';
      });
      host.place(x, y);
    }
    function face(d) { if (d !== dir) { dir = d; layout(); } }
    function start(name, from = 0) { act = name; frame = from; clock = 0; }
    function idle(n = 1) {
      start('idle'); loops = n; if (landed && !drag) { const f = landed; landed = null; if (f() !== false) return; }
      if (wild && !hold && !drag) { wild = false; if (!perch && !stay && !home) return dash(4); } if (play && !drag) chase(); else if (hunt?.list.length && !drag) pursue(); else if (home && !hunt && !hold && !drag) goHome();
    }

    function walk() {
      const room = maxX(); if (room < 40) return idle();
      do target = clampX(x + rand(-420, 420) * scale); while (Math.abs(target - x) < Math.min(120 * scale, room / 3));
      go('walk');
    }
    function go(how, from = 0) { face(target > x ? 1 : -1); start(how, from); }
    function dash(n = 2 + Math.floor(Math.random() * 3)) { // 突然疯跑几个来回
      const room = maxX(); if (room < 40) return idle();
      // 自由跑才按整圈选折返点，避免四脚腾空时突然翻面。抢鱼、追逐仍然直奔目标。
      const d = x < room / 2 ? 1 : -1, space = d > 0 ? room - x : x;
      const stride = anims.pounce.n * anims.pounce.step * scale;
      const cycles = Math.min(Math.floor(space / stride), Math.max(1, Math.round((space - rand(0, room * .2)) / stride)));
      target = clampX(x + d * (cycles ? cycles * stride : space));
      laps = n - 1; called = false; go('pounce', PUSH);
    }
    // ---- 抓老鼠 ----
    function goHome() {                       // 跑回原来的位置，原来在高处就再跳上去
      target = clampX(home.x); const far = Math.abs(target - x); if (far >= 2) return go(home.how || (far > 90 * scale ? 'run' : 'walk'));
      const h = home, up = h.perch ?? perch; home = null; x = target; landed = h.then || null; if (h.dir) face(h.dir); if (Math.abs(up - perch) < 1) return idle();
      const down = up < perch; perch = up; vy = down ? 0 : -Math.sqrt(6000 * (Math.max(0, y - floor()) + 24 * scale)); start('fall');
    }
    const FAST = 1.5;                         // 游戏里腿倒得快一些，步子不变，脚不打滑
    function pace() {
      const a = anims[act];
      if (act !== 'pounce') return a.ms;
      if (hunt) return a.ms / FAST;
      // 折返前在支撑脚上停两拍，让身子先收住。
      return laps && !play && !food && frame === PUSH - 1 && Math.abs(target - x) <= a.step * scale + .01 ? a.ms * 3 : a.ms;
    }
    function grab(m) { hunt.list.splice(hunt.list.indexOf(m), 1); hunt.caught(m); }
    function pursue() {                       // 扑向最近的一只
      const mid = x + W * scale / 2, m = hunt.list.reduce((a, b) => Math.abs(b.x - mid) < Math.abs(a.x - mid) ? b : a);
      const reach = d => m.x - mouth(d), ok = d => reach(d) >= 0 && reach(d) <= maxX(); let d = m.x > mid ? 1 : -1; if (!ok(d) && ok(-d)) d = -d;
      target = clampX(reach(d)); if (Math.abs(target - x) > 30 * scale) return go('pounce');
      face(d); grab(m); if (hunt.list.length) pursue(); else emote(['smug', 500]);
    }
    function sweep() {                        // 路过的顺嘴抓走，不停下来
      const at = x + mouth(dir); for (const m of [...hunt.list]) if (Math.abs(m.x - at) <= anims.pounce.step * scale) grab(m);
    }
    // ---- 出门 ----
    const outside = right => right ? host.size().w + 40 * scale : -(W + 40) * scale;
    function seen(v) { el.style.visibility = v ? '' : 'hidden'; hits.forEach(h => { h.style.pointerEvents = v && !gone && !hunt ? 'auto' : 'none'; }); }
    function leave() {
      if (gone || drag || act === 'fall' || food || play) return false;
      gone = 'going'; home = landed = null; laps = 0; called = false; seen(true); target = outside(x > maxX() / 2); go('pounce'); return true;
    }
    function hide() { gone = 'away'; bubble(); seen(false); start('idle'); }
    function back(steps) {
      if (gone !== 'away' && gone !== 'going') return false;
      if (gone === 'away') { const right = Math.random() < .5; x = outside(right); target = maxX() * (right ? rand(.6, .8) : rand(.2, .4)); } else target = clampX(x);
      gone = 'back'; after = steps; y = floor(); touched = now; seen(true); host.place(x, y); go('run'); return true;
    }

    // ---- 说话 ----
    const talk = document.createElement('div'); let talkEnd = 0; talk.setAttribute('role', 'status');
    talk.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;max-width:220px;padding:2px 10px;background:#fdf4e6;color:#17121a;border:3px solid #17121a;font-size:14px;line-height:1.5;pointer-events:none;z-index:2147483002;'; document.body.append(talk);
    function bubble(text, ms = 2600) {
      talk.textContent = text || ''; talk.style.visibility = text ? '' : 'hidden';
      talkEnd = text ? now + ms : 0;
      if (text) follow();
    }
    function follow() {                       // 气泡跟着头走，不出屏幕
      if (!talkEnd) return; if (now > talkEnd || lying) return bubble();
      const w = talk.offsetWidth, cx = x + (dir > 0 ? 165 : W - 165) * scale, tx = Math.min(host.size().w - w - 6, Math.max(6, cx - w / 2));
      talk.style.transform = `translate(${Math.round(tx)}px, ${Math.round(Math.max(4, y - up + 30 * scale - talk.offsetHeight))}px)`;
    }
    function arrive() {
      if (hunt) return hunt.list.length ? pursue() : emote(['smug', 500]);
      if (home && !gone && !called) return goHome();
      if (gone === 'going') { hide(); return onEvent('left'); }
      if (gone === 'back') { gone = null; seen(true); touched = now; const s = after; after = null; return s ? emote(...s) : idle(); }
      if (food?.down) return goEat();
      if (called) { called = false; return emote(['meow', 700], ['happy', 1300]); }
      if (act === 'pounce' && laps > 0 && !play && !stay) return dash(laps);
      idle(Math.random() < .5 ? 1 : 2);
    }
    function nap() { face(1); start('doze'); wakeAt = now + (napFor?.() || rand(25, 60) * 1000); }
    function emote(...steps) {                // emote(['fish', 1200], ['chew', 2000])：依次换表情
      const from = act === 'idle' || act === 'calm' ? frame % anims.calm.n : 0;
      show = steps; showEnd = now + show[0][1]; onEvent('face', show[0][0]); if (/^(confused|bubble)$/.test(show[0][0])) face(1); // 带字的不能反过来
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
      const f = food.item; face(food.dir); food.el.remove(); food = null; touched = now; wild = !!f?.wild;
      onEvent('eat', f); emote(...(f?.steps || [['fish', 1400], ['chew', 2200], ['lick', 700], ['happy', 1300]]));
    }
    let wild = false;                         // 吃了猫薄荷，等表情做完就疯跑
    function feed(at, item) {                 // 从上面掉一条小鱼干，或者 item 这样吃的：{ src, w, h, steps }，一格 2 像素
      laps = 0; called = false;
      const c = document.createElement('img'), w = item ? item.w * 2 : fish.w * scale, all = host.size().w; c.src = item ? item.src : img.fish.src; c.alt = '';
      c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;image-rendering:${soft && !item ? 'auto' : 'pixelated'};pointer-events:none;z-index:2147482999;`; document.body.append(c);
      let fx = at === undefined ? 0 : Math.min(all - w, Math.max(w, at));
      const me = x + W * scale / 2, far = 700 * scale; // 随便掉的时候别太远，也别砸在头上
      if (at === undefined) do fx = rand(Math.max(w, me - far), Math.min(all - w, me + far)); while (all > 700 && Math.abs(fx - me) < 200 * scale);
      food = { el: c, item, w, h: item ? item.h * 2 : fish.h * scale, x: fx, y: -40, v: 0, down: false }; touched = now; return true;
    }
    function dropFood(dt) {
      if (!food || food.down) return;
      const ground = floor() + (FOOT - (food.item ? 0 : 3)) * scale - food.h; food.v += 1800 * dt / 1000; food.y += food.v * dt / 1000;
      food.y = Math.min(food.y, ground); food.down = food.y === ground;
      food.el.style.transform = `translate(${Math.round(food.x - food.w / 2)}px, ${Math.round(food.y)}px)`;
      if (food.down && /^(idle|walk|run|pounce|calm|butterfly|doze)$/.test(act)) goEat(); // 可能当场就吃掉，所以放最后
    }
    function tease(ms = 20000) {              // 蝴蝶跟着鼠标飞，它追着扑
      called = false;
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
      onEvent('teased');                       // 整轮陪玩结束才结算，扑跳次数不影响奖励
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
      called = false; if (home && !hold && !hunt) return goHome();
      if (food?.down) return goEat();
      if (hold || hunt) return idle();
      if (!stay && !perch && idea?.()) return;
      const w = whim?.(x + W * scale / 2); if (w) { if (w.say) bubble(w.say); return emote(...w); }
      if (stay) return idle();
      const put = perch > 0;                  // 你把它放在上面，它就不自己走开
      if (now - touched > (typeof napAfter === 'function' ? napAfter() : napAfter) * 1000) { touched = now; if (!stay && !put && bed?.()) return; return nap(); }
      const r = Math.random();
      if (r < .5) put ? idle() : walk(); else if (r < .56) put ? idle() : dash(); else if (r < .7) { face(1); start('butterfly'); } else idle();
    }

    function ended() {                        // 一个动作播完了
      if (act === 'idle') { if (--loops > 0) frame = 0; else next(); }
      else if (act === 'walk' || act === 'run' || act === 'pounce') frame = 0;
      else { if (act === 'doze') touched = now; idle(); }
    }
    function step(s) {                        // 往目标挪一步，到了返回 true
      const left = target - x;
      if (Math.abs(left) <= s + .01) { x = target; host.place(x, y); arrive(); return true; }
      x += Math.sign(left) * s; host.place(x, y);
    }
    function advance() {
      frame++;
      if (act === 'pounce' && hunt) sweep();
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
      const suspended = act === 'held' ? drag : act === 'fall' ? landing : null;
      const airborne = act === 'fall' && !landing;
      const name = suspended ? 'held' : airborne ? 'hop' : act, f = airborne ? AIR : frame;
      const k = act === 'calm' ? show[0][0] : '', shade = perch > 0 && !suspended && !airborne && act !== 'hop';
      const angle = suspended ? Math.round(suspended.angle) : 0;
      const key = name + f + dir + k + shade + (angle ? '/' + [angle, suspended.grip.x, suspended.grip.y] : '');
      if (key === drawn || !img[name].complete || !img.faces.complete) return;
      drawn = key; const curl = act === 'doze' && frame >= CURL && frame < WAKE; if (curl !== lying) { lying = curl; layout(); }
      const a = anims[name], w = a.w || W, h = a.h || H;
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, raw.width, raw.height); cx.setTransform(dir, 0, 0, 1, padX + (dir > 0 ? 0 : W), padT);
      if (angle) {
        const pivot = suspended.grip, px = dir > 0 ? pivot.x : W - pivot.x;
        cx.translate(px, pivot.y); cx.rotate(dir * angle * Math.PI / 180); cx.translate(-px, -pivot.y);
      }
      if (shade) { cx.fillStyle = 'rgba(23,18,26,.26)'; for (const [l, t, w, h] of [[62, 221, 124, 2], [48, 223, 152, 4], [62, 227, 124, 2]]) cx.fillRect(l, t, w, h); } // 放在高处时脚下有影子
      cx.drawImage(img[name], f % cols * w, Math.floor(f / cols) * h, w, h, a.x || 0, (a.y || 0) + sink(), w, h);
      if (k) { const i = faceAt[dir < 0 && { left: 'right', right: 'left' }[k] || k]; // 图翻转时左右对调
        cx.drawImage(img.faces, i % cols * faces.w, Math.floor(i / cols) * faces.h, faces.w, faces.h, faces.x, faces.y + faces.dy[f], faces.w, faces.h); }
      out.clearRect(0, 0, cv.width, cv.height); out.drawImage(raw, 0, 0, cv.width, cv.height);
    }
    function tick(t) {
      const dt = Math.min(100, t - (tick.last ?? t)); tick.last = t; now += dt;
      if (gone === 'away') return requestAnimationFrame(tick);
      dropFood(dt); fly(dt);
      if (act === 'calm' && now >= showEnd) { show = show.slice(1); if (show.length) { showEnd = now + show[0][1]; onEvent('face', show[0][0]); } else { const f = frame; idle(); if (act === 'idle') frame = f; } }
      if (act === 'fall' && landing) land();
      else if (act === 'fall') {
        vy += 3000 * dt / 1000; y += vy * dt / 1000;
        if (vy > 0 && y >= floor()) { y = floor(); start('hop', LAND); }
        host.place(x, y);
      } else if (act === 'held') dangle(dt);
      else {
        clock += dt;
        while (act !== 'held' && clock >= pace()) { clock -= pace(); const a = act; advance(); if (act !== a) { clock = 0; break; } }
      }
      const h = lift(); if (h !== up) { up = h; host.place(x, y - up); }
      follow(); draw(); requestAnimationFrame(tick);
    }

    function poke() {                         // 点一下：睡着就叫醒，平时蹦一下，连点五下炸毛
      if (hunt || drag?.moved || act === 'fall') return;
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
      const p = host.point(e), grip = { x: (p.x - x) / scale, y: (p.y - y + up) / scale };
      drag = { id: e.pointerId, p, grip, moved: false, at: e.timeStamp };
      e.target.setPointerCapture(e.pointerId);
    });
    function pat() { touched = now; clicks = []; emote(...(onEvent('pat') || [['happy', 1800]])); }
    function stroke(e) {                      // 鼠标在身上来回蹭就是摸
      if (hunt || e.pointerType === 'touch' || !/^(idle|walk|run|pounce|calm|butterfly)$/.test(act) || food?.down) return;
      rub.d = now - rub.t > 400 ? 0 : rub.d + Math.hypot(e.movementX, e.movementY); rub.t = now;
      if (rub.d < 260 * scale) return;
      rub.d = 0; if (act === 'calm' && show[0][0] === 'happy') { showEnd = now + 1800; onEvent('pat'); } else pat();
    }
    el.addEventListener('pointermove', e => {
      if (!drag) return stroke(e);
      if (e.pointerId !== drag.id) return;
      const p = host.point(e), dx = p.x - drag.p.x, dy = p.y - drag.p.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) pickUp();
      drag.q = p;
    });
    const drop = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const grab = drag;
      if (grab.moved) {
        if (e.type === 'pointerup') grab.q = host.point(e);
        dangle(0); // 松得比动画帧快也要用最后一次指针位置
      }
      drag = null; hits.forEach(h => h.style.cursor = 'grab');
      if (grab.moved) { touched = now; vy = 0; settle(grab); } else if (e.type === 'pointerup') poke();
    };
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop); el.addEventListener('lostpointercapture', drop);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) poke(); } });
    host.onResize(fit);

    const img = {};
    for (const [k, a] of Object.entries({ ...anims, faces, fish, toy })) { img[k] = new Image(); img[k].src = /^data:/.test(a.src) ? a.src : base + a.src; }
    fit(); x = clampX(maxX() * (spot?.x ?? .3)); y = floor(); layout(); idle(); requestAnimationFrame(tick);

    return {
      el,
      do(name, at, item) {                          // walk / run / hop / butterfly / doze / arch / idle / feed / pat / tease / come
        if (name === 'held' || hunt || gone || drag || act === 'fall' || food || play) return false;
        if (/^(come|walk|run|doze|feed|tease)$/.test(name)) home = landed = null;
        if (name === 'feed') return feed(at, item);
        if (name === 'come') return come(at);
        if (name === 'tease') return tease();
        touched = now; if (name === 'pat') return pat();
        if (name === 'walk') walk(); else if (name === 'run') dash(); else if (name === 'doze') nap(); else if (name === 'butterfly') { face(1); start(name); }
        else if (name === 'idle') idle(); else if (anims[name]) start(name);
      },
      hunt: {
        start(caught) { if (hunt || gone || drag || food || play || act === 'held' || act === 'fall') return false; laps = 0; called = false; hunt = { list: [], caught }; seen(true); touched = now; landed = null; if (!home || home.then) home = { x, perch, dir }; if (perch) { perch = 0; vy = 0; start('fall'); } else idle(); return true; },
        prey(m) { if (!hunt) return; hunt.list.push(m); if (/^(idle|calm)$/.test(act)) pursue(); },
        end() { hunt = null; seen(true); touched = now; if (act === 'pounce') idle(); },
        mid: () => x + W * scale / 2,
      },
      visit(v) {                              // 去 v.x 那儿，到了做 v.then；how 是怎么去，perch 是多高
        if (hunt || gone || drag || food || play || act === 'held' || act === 'fall') return false;
        laps = 0; called = false; landed = null; home = v; touched = now; if (!hold) goHome(); return true;
      },
      retarget(to) { if (!home) return; home.x = to; target = clampX(to); if (/^(walk|run|pounce)$/.test(act) && Math.abs(target - x) > 2) face(target > x ? 1 : -1); },
      set cushion(v) { if (v !== cushion) { cushion = v; drawn = ''; layout(); } },
      after(f) { landed = f; }, nap() { nap(); return true; },
      wake() {
        // 结束专注时可能还在去窝的路上，或被菜单暂时叫停。
        if (home?.nap) { home = null; if (act === 'walk' || act === 'run') idle(); }
        if (act === 'doze' && frame < WAKE) start('doze', WAKE);
      },
      leave, back, say: bubble, away: hide,       // 跑出屏幕、跑回来、说句话、直接不在
      emote(key, ms = 3000) { if (hunt || gone || drag || act === 'fall' || food || play || !(key in faceAt)) return false; touched = now; emote([key, ms]); return true; },
      steps(s) { if (!gone && !hunt && !home && /^(idle|walk|run|pounce)$/.test(act)) emote(...s); },
      set stay(v) { stay = v; if (v && !gone && (act === 'walk' || act === 'run' || act === 'pounce') && !food && !play) idle(); }, // 待着别动：不自己散步，点它还有反应
      set hold(v) { hold = v; if (v && !gone && (act === 'walk' || act === 'run' || act === 'pounce') && !food && !play) { laps = 0; idle(); } }, // 菜单开着时先站住
      get drawKey() { return drawn; },
      get spot() { return { x: maxX() ? x / maxX() : 0, up: perch }; },
      get state() { return { act, pickup: drag?.move?.key ?? null, perch, gone, says: talkEnd ? talk.textContent : null, up, show: act === 'calm' ? show[0][0] : null, food: !!food, play: !!play, frame, x, y, dir, scale, floor: floor(), maxX: maxX() }; },
    };
  };
})();
