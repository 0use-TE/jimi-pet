// 模拟的电脑桌面：壁纸、图标、窗口、任务栏，还有基米的右键菜单。平时桌面上只有猫，右键它才出菜单。
(() => {
  const BAR = 48, S = window.JIMI_SPRITES, $ = id => document.getElementById(id);
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

  // ---- 像素图标 ----
  const INK = { R: '#d76651', K: '#17121a', W: '#fdf4e6', G: '#b79f8b', Y: '#f2c14e', D: '#b9812a', L: '#fbe3a0', S: '#8dc0d8', H: '#6d9b72', P: '#eaa79b', B: '#c7a98f', E: '#7a6254', C: '#fdf4e6', N: '#a8453f' };
  const ICON = {
    bag: '................|......KKKK......|.....KBBBBK.....|...KKKKKKKKKK...|..KYYYYYYYYYYK..|..KYLLYYYYYYDK..|..KKKKKKKKKKKK..|.KKYDDDDDDDDKKK.|.KBKYYKKKKYYKBK.|.KBKRRRRRRNRKBK.|.KBKRKWWKRNKKBK.|.KBKRRRRRRNNKBK.|.KKKNNNNNNNNKKK.|..KDDDDDDDDDDK..|...KKKKKKKKKK...|................',
    clock: '................|..KKK......KKK..|.KRRRK.KK.KRRRK.|KRRKKKKKKKKKKRRK|.KKKRWWWWWWRKKK.|..KRWWWWKWWWRK..|.KRWWWWKWWWWWRK.|.KRWSWWKWWWKWRK.|.KRWWWWKKKKWWRK.|.KRWWWWWWWWWWRK.|..KRWWSWWWSSRK..|..KNRSSSSSSRNK..|...KNNRRRRNNK...|...KDKKKKKKDK...|..KKK......KKK..|................',
    shop: '................|...KKKKKKKKKK...|..KRRWWRRWWRRK..|..KRRWWRRWWRRK..|.KRRRWWRRWWRRRK.|KRRRWWWRRWWWRRRK|KNNNCCCNNCCCNNNK|.KKKKKKKKKKKKKK.|..KWWWWWWWWWWK..|..KKKKKKWKKKWK..|..KSSWSKWKTSKK..|..KSWSSKWKTTKK..|..KKKKKKWKKYKK..|..KCCCCCWKTTKK..|.KKKKKKKKKKKKKK.|................',
    help: '................|..KKKKKKKKK.....|..KWWWWWWWKK....|..KWWWWWWWKWK...|..KWWWWWWWKKKK..|..KWGGGGGWWWWK..|..KWWWWWWWWWWK..|..KWGGGGGGGGWK..|..KWWWWWWWWWWK..|..KWGGGGGGGGWK..|..KWWWWWWWWWWK..|..KWGGGGGGWWWK..|..KWWWWWWWWWWK..|..KWWWWWWWWWWK..|..KKKKKKKKKKKK..|................',
    note: '................|.KKKKKKKKKKKKKK.|.KYYYYYYYYYYYYK.|.KYDDDDDDDDDDYK.|.KYYYYYYYYYYYYK.|.KYDDDDDDDDYYYK.|.KYYYYYYYYYYYYK.|.KYDDDDDDDDDDYK.|.KYYYYYYYYYYYYK.|.KYDDDDDYYYYYYK.|.KYYYYYYYYYYYYK.|.KYYYYYYYYYKKKK.|.KYYYYYYYYYKLK..|.KYYYYYYYYYKK...|.KKKKKKKKKKK....|................',
    album: '................|.KKKKKKKKKKKKKK.|.KWWWWWWWWWWWWK.|.KWSSSSSSSSSSWK.|.KWSSSSSSSYYSWK.|.KWSSSSSSSYYSWK.|.KWSSSHSSSSSSWK.|.KWSSHHHSSHSSWK.|.KWSHHHHHHHHSWK.|.KWHHHHHHHHHHWK.|.KWHHHHHHHHHHWK.|.KWWWWWWWWWWWWK.|.KWWWWWWWWWWWWK.|.KKKKKKKKKKKKKK.|................|................',
    cat: '................|..KK........KK..|..KPK......KPK..|..KPPKKKKKKPPK..|..KBBBEBBEBBBK..|.KBBBBEBBEBBBBK.|.KBBBBBBBBBBBBK.|.KBBKKBBBBKKBBK.|.KBBKKBBBBKKBBK.|.KBCCCCNNCCCCBK.|.KCCCCCKKCCCCCK.|..KCCCKCCKCCCK..|..KCCCCCCCCCCK..|...KKCCCCCCKK...|.....KKKKKK.....|................',
  };
  function icon(k) {
    const c = make('canvas', { width: 16, height: 16, className: 'px' }), g = c.getContext('2d');
    ICON[k].split('|').forEach((r, y) => [...r].forEach((p, x) => { if (INK[p]) { g.fillStyle = INK[p]; g.fillRect(x, y, 1, 1); } }));
    return c;
  }

  // ---- 壁纸：4 像素一格的小山坡，默认跟着时间变 ----
  const WALL = {
    day: { sky: ['#6fa9cc', '#86bad4', '#a3cddb', '#c5dfdd', '#e6ebd8'], cloud: ['#fdf6e8', '#d7e5e6'], hill: ['#a9c6b4', '#86b08f', '#659672', '#4c7d5e'], lit: ['#bdd5bf', '#9cc19c', '#7cab80', '#5f9069'], orb: '#fff0bd', flower: ['#fdf6e8', '#f2c14e', '#eaa79b'], pane: '#8dc0d8' },
    dusk: { sky: ['#5a5a8c', '#8a6a98', '#bf7f93', '#e6a184', '#f6cf96'], cloud: ['#f3c6a8', '#c98f98'], hill: ['#a07692', '#7b5f80', '#5a4d6b', '#413c55'], lit: ['#c08c98', '#96708a', '#6d5b78', '#504862'], orb: '#ffe3a6', flower: ['#f3c6a8', '#e6a184', '#c98f98'], pane: '#ffd67a' },
    night: { sky: ['#131a36', '#1a2444', '#233054', '#2f3f66', '#3f5277'], cloud: ['#3d4d72', '#2e3c60'], hill: ['#2f4460', '#263852', '#1d2c43', '#152135'], lit: ['#3b5270', '#30455f', '#26374f', '#1d2b40'], orb: '#f6ecca', flower: ['#6f86a8', '#52678a', '#8ea3bd'], pane: '#ffd67a' },
  };
  const WNAME = { auto: '跟着时间', day: '白天', dusk: '傍晚', night: '夜晚' };
  let wall = store.get('jimi-wall'); if (!WNAME[wall]) wall = 'auto';
  const sky = () => { if (wall !== 'auto') return wall; const h = new Date().getHours(); return h >= 7 && h < 17 ? 'day' : h >= 17 && h < 19 || h === 6 ? 'dusk' : 'night'; };
  function paint() {
    const c = $('wall'), w = c.width = Math.ceil(innerWidth / 4), h = c.height = Math.ceil(innerHeight / 4), g = c.getContext('2d'), kind = c.dataset.kind = sky(), P = WALL[kind];
    c.style.width = w * 4 + 'px'; c.style.height = h * 4 + 'px';
    const dot = (x, y, col, a = 1, b = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), a, b); };
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], deep = h * .72;
    for (let y = 0; y < h; y++) {
      const t = Math.min(P.sky.length - 1.001, y / deep * (P.sky.length - 1)), i = Math.floor(t), f = Math.min(1, Math.max(0, (t - i - .3) / .4));
      dot(0, y, P.sky[i], w); if (f > 0) for (let x = 0; x < w; x++) if (f > (B[y % 4 * 4 + x % 4] + .5) / 16) dot(x, y, P.sky[i + 1]);
    }
    if (kind === 'night') for (let i = 0; i < w * h / 330; i++) { const x = rnd() * w, y = rnd() * h * .55; dot(x, y, rnd() < .3 ? '#f6ecca' : '#8ea3bd'); }
    const ox = Math.round(w * .8), oy = Math.round(kind === 'dusk' ? h * .44 : h * .2), r = Math.round(Math.min(w, h) * .055) + 2;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1 && !(kind === 'night' && (x + r * .5) ** 2 + (y + r * .3) ** 2 < r * r * .8)) dot(ox + x, oy + y, P.orb);
    for (const [cx, cy, z] of [[.3, .15, 1], [.55, .27, .75], [.93, .36, .9], [.1, .4, .7]]) {
      const z2 = z * Math.min(1.15, .55 + w / 480), puffs = [[-13, 0, 7], [-5, -4, 9], [6, -2, 8], [14, 1, 6], [0, 1, 6]].map(p => p.map(v => v * z2)), base = Math.round(cy * h + 4 * z2);
      for (let y = Math.round(-20 * z2); y <= 0; y++) for (let x = Math.round(-22 * z2); x <= 22 * z2; x++)
        if (puffs.some(([a, b, q]) => (x - a) ** 2 + (y + 4 * z2 - b) ** 2 <= q * q)) dot(cx * w + x, base + y, y > -3 * z2 ? P.cloud[1] : P.cloud[0]);
    }
    const ridge = (k, x) => Math.round(h * (.6 + .085 * k) - h * .05 * Math.sin(x / (46 - 5 * k) + k * 2.1) - h * .025 * Math.sin(x / (17 + 3 * k) + k * 4.4));
    for (let k = 0; k < 4; k++) {
      for (let x = 0; x < w; x++) { const y = ridge(k, x); dot(x, y, P.hill[k], 1, h - y); dot(x, y, P.lit[k], 1, 2 + (x * 7 + k) % 3); }
      if (k === 1 || k === 2) for (let i = 0; i < w / 26; i++) {   // 树
        const x = Math.round(rnd() * w), y = ridge(k, x), q = 2 + k + Math.floor(rnd() * 2); dot(x, y - q, P.hill[3], 1, q + 2);
        for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) if (a * a + b * b <= q * q) dot(x + a, y - q * 2 + b, a + b < -q * .4 ? P.lit[k] : P.hill[k + 1]);
      }
      if (k === 2) {                          // 小房子
        const x = Math.round(w * .66), y = ridge(k, x + 7) + 3; dot(x, y - 11, kind === 'day' ? '#f4e3cd' : kind === 'dusk' ? '#c79b94' : '#46536f', 15, 11);
        for (let i = 0; i < 7; i++) dot(x - 2 + i, y - 12 - i, kind === 'night' ? '#5a3a4a' : '#a8453f', 19 - 2 * i, 1);
        dot(x + 3, y - 8, P.pane, 4, 4); dot(x + 10, y - 7, kind === 'night' ? '#2b2436' : '#7a6254', 3, 7);
      }
    }
    for (let i = 0; i < w / 4; i++) { const x = rnd() * w, y = h * .87 + rnd() * h * .13; if (rnd() < .3) dot(x, y, P.flower[Math.floor(rnd() * 3)], 2, 2); else { dot(x, y, P.lit[3], 1, 3); dot(x + 1, y + 1, P.lit[3], 1, 2); } }
  }

  // ---- 表情小图：站姿的头加上表情贴片 ----
  const load = src => { const i = new Image(); i.src = src; return i; }, body = load(S.anims.calm.src), patch = load(S.faces.src), cut = { x: 34, w: S.faces.w - 34, h: 134 };
  function facePic(key) {
    const c = make('canvas', { width: cut.w, height: cut.h }), g = c.getContext('2d'), F = S.faces;
    const i = F.list.findIndex(f => f.key === key);
    Promise.all([body.decode(), patch.decode()]).then(() => {
      g.drawImage(body, F.x + cut.x, F.y, cut.w, cut.h, 0, 0, cut.w, cut.h);
      g.drawImage(patch, i % S.cols * F.w + cut.x, Math.floor(i / S.cols) * F.h, cut.w, cut.h, 0, F.dy[0], cut.w, cut.h);
    }, () => {});
    return c;
  }
  function faceGrid() {
    const box = make('div', { className: 'faces' });
    for (const f of S.faces.list) box.append(make('button', { onclick: () => jimi.emote(f.key), title: f.name }, facePic(f.key), f.name));
    return box;
  }

  // ---- 窗口 ----
  let shop;
  const APPS = {
    shop: { name: '基米小铺', w: 564, h: 358, x: .32, y: .07, body() {
      const jobIcons = {
        pat: icon('cat'), tease: make('img', { src: S.toy.src, alt: '' }), hunt: hunt.pic(),
        fur: JIMI_FUR(), trip: icon('bag'), focus: icon('clock'),
      };
      shop = createShop({ make, fishIcon, facePic, jobIcons, care, state: shopState, serve: serveFood, act: shopAction });
      return shop.el;
    } },
    note: { name: '便签', w: 340, h: 300, x: .64, y: .1, body() {
      const t = make('textarea', { value: store.get('jimi-note') || '', placeholder: '随便写点什么，会自动保存', spellcheck: false }); t.setAttribute('aria-label', '便签');
      t.oninput = () => store.set('jimi-note', t.value); return make('div', { className: 'body full' }, t);
    } },
    album: { name: '基米相册', w: 520, h: 420, x: .13, y: .06, body: () => make('div', { className: 'body album' }, faceGrid()) },
    help: { name: '怎么玩.txt', w: 430, h: 440, x: .4, y: .14, body: () => make('div', { className: 'body', innerHTML: `
      <h3>直接上手</h3><ul><li>点它会跳，连点五下会炸毛。</li><li>按住能拎起来，松手放在哪，它就待在哪，也能站到窗口上面。想让它下来，拖到最下面就行。</li><li>鼠标在它身上来回蹭，就是在摸它。</li>
      <li>右键基米打开菜单，手机上是长按。</li><li>右键桌面空白的地方，可以叫它过来，或者把小鱼干放在那儿。</li></ul>
      <h3>基米小铺</h3><ul><li>右键基米或点任务栏小店。选中食物预览效果，点“喂食”才扣鱼。</li>
      <li>小鱼干、冻干、鸡肉饭、罐头都能填肚子。基米吃饱了也愿意舔猫条、闻猫薄荷。</li></ul>
      <h3>赚鱼</h3><ul><li>金框亮起时点“收网”或池塘。每次 2 条，每天 3 次，捞空不扣次数。</li>
      <li>每天第一次摸摸头送 1 条。陪它逗蝴蝶满 20 秒送 2 条，每天可领 2 次。</li>
      <li>每摸 5 次掉 1 团毛，每天最多 6 团。小铺里攒 2 团就能换 1 条鱼。</li>
      <li>每天来送 5 条，连续来每天多送 1 条，最多多送 5 条。开着陪它每半小时再送 1 条，每天最多 4 条。</li>
      <li>出门抓老鼠，10 分钟带回 3～6 条，每天能去 3 次。太饿了跑不动。关掉网页也照算。</li><li>鱼干用光后，等 10 分钟会找到 1 条。</li></ul>
      <h3>抓老鼠小游戏</h3><ul><li>右键基米，游戏里选“抓老鼠”，一局 10 秒。</li><li>老鼠会从图标、窗口、任务栏后面探头，点中它，基米就扑过去抓。玩完它会回到原来的位置。</li><li>每抓 3 只换 1 条小鱼干。只抓到 1～2 只也有 1 条，一局最多 3 条，一天最多 6 条。</li></ul>
      <h3>东西</h3><ul><li>右键基米，“东西”里能用小鱼干买猫窝、纸箱、毛线球，再点一下可以收起来。</li><li>摆出来的能左右拖，点一下就叫它去用，把它放进去也行。</li><li>它出门偶尔会捡回纪念品，一共 12 样，集齐送 20 条小鱼干。</li></ul>
      <h3>陪你做事</h3><ul><li>“动作”里有“陪我专注”，25 分钟里它安静睡觉，到点叫你，送 2 条小鱼干，一天最多送 3 次。</li><li>声音是真猫的录音，默认关着，“动作”里点“出声”打开。</li></ul>
      <h3>怎么养</h3><ul><li>肚子大约 8 小时会空，喂小鱼干能填饱。太饱了它不吃，早中晚饭点会来讨。</li>
      <li>心情靠喂、摸、陪玩变好，惹它炸毛会变差。饿了或不高兴会摆脸色。</li>
      <li>到了“很黏你”，它会自己跑到你鼠标旁边。</li><li>亲密度越高越黏人，刚认识时不一定给摸。离开再久也不会掉。</li></ul>
      <h3>它的脾气</h3><ul><li>平时偶尔会突然疯跑几个来回。</li><li>没人理它就打瞌睡，晚上十一点到早上七点更容易睡着。</li></ul>` }) },
  };
  const wins = {}; let top = 10;
  function mark() {
    const front = Object.values(wins).filter(w => !w.el.hidden).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
    for (const k in APPS) { const w = wins[k]; w?.el.classList.toggle('front', w === front); APPS[k].btn.className = (w ? 'open' : '') + (w && w === front ? ' front' : ''); }
    shop?.update();
    return front;
  }
  function keep(w) {                          // 窗口不能拖到找不回来
    const W = innerWidth, H = innerHeight - BAR, store = w.k === 'shop';
    const h = Math.min(store && W < 640 ? 508 : APPS[w.k].h, H - 16);
    w.el.style.width = Math.min(APPS[w.k].w, W - 16) + 'px'; w.el.style.height = h + 'px';
    if (store) {
      w.x = Math.max(8, Math.min(w.x, W - Math.min(APPS[w.k].w, W - 16) - 8));
      w.y = Math.max(8, Math.min(w.y, H - h - 8));
    }
    w.x = Math.min(W - 80, Math.max(80 - w.el.offsetWidth, w.x)); w.y = Math.min(H - 40, Math.max(0, w.y)); w.el.style.left = w.x + 'px'; w.el.style.top = w.y + 'px';
  }
  function show(k) {
    let w = wins[k];
    if (!w) {
      const a = APPS[k], el = make('section', { className: 'win' }), head = make('header'), n = Object.keys(wins).length; el.setAttribute('aria-label', a.name);
      el.dataset.app = k;
      const hide = make('button', { className: 'min', title: '最小化', onclick: () => { el.hidden = true; mark(); } }, make('i')), close = make('button', { className: 'close', title: '关闭', onclick: () => { el.remove(); delete wins[k]; mark(); if (k === 'shop') shop = null; } }, make('i'));
      hide.setAttribute('aria-label', '最小化'); close.setAttribute('aria-label', '关闭');
      head.append(make('span', { textContent: a.name }), hide, close); el.append(head, a.body()); $('wins').append(el);
      w = wins[k] = { k, el, x: innerWidth < 640 ? 8 : Math.min(innerWidth * a.x, innerWidth - a.w - 12), y: innerWidth < 640 ? 24 + n * 40 : innerHeight * a.y };
      if (k === 'shop') {
        w.x = Math.max(8, (innerWidth - a.w) / 2);
        w.y = Math.max(8, Math.min(w.y, innerHeight - BAR - a.h - 132));
      }
      el.addEventListener('pointerdown', () => raise(k)); el.addEventListener('focusin', () => raise(k));
      let d = null; head.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button')) return; d = { x: e.clientX - w.x, y: e.clientY - w.y }; head.setPointerCapture(e.pointerId); });
      head.addEventListener('pointermove', e => { if (d) { w.x = e.clientX - d.x; w.y = e.clientY - d.y; keep(w); } }); head.addEventListener('pointerup', () => { d = null; }); head.addEventListener('pointercancel', () => { d = null; });
    }
    w.el.hidden = false; keep(w); raise(k);
    if (k === 'shop') shop.update();
  }
  function raise(k) { const w = wins[k]; if (w && !w.el.classList.contains('front')) { w.el.style.zIndex = ++top; mark(); } }

  for (const k of ['note', 'album', 'shop', 'help']) {
    const a = APPS[k], b = make('button', {}, icon(k), make('span', { textContent: a.name }));
    b.onclick = e => {                        // 鼠标双击打开；触屏和键盘一下就开
      for (const o of $('icons').children) o.classList.toggle('on', o === b);
      if (e.detail !== 1 || matchMedia('(hover: none)').matches) show(k);
    };
    $('icons').append(b);
    a.btn = make('button', { title: a.name, onclick: () => { const w = wins[k]; if (w && w.el.classList.contains('front')) { w.el.hidden = true; mark(); } else show(k); } }, icon(k)); a.btn.setAttribute('aria-label', a.name); $('apps').append(a.btn);
  }
  addEventListener('pointerdown', e => { if (!e.target.closest?.('#icons button')) for (const o of $('icons').children) o.classList.remove('on'); });

  // ---- 菜单 ----
  let root = null, sub = null, timer = 0;
  function build(items, cls = '') {
    const m = make('div', { className: 'menu ' + cls, tabIndex: -1 }); m.setAttribute('role', 'menu');
    for (const it of items) {
      if (it === '-') { m.append(make('hr')); continue; }
      if (it instanceof Node) { m.append(it); continue; }
      const b = make('button', { textContent: it.name }); if (it.icon) { const i = make('span', { className: 'ico' }, it.icon); b.prepend(i); } if (it.dim) b.classList.add('dim'); b.setAttribute('role', it.check === undefined ? 'menuitem' : 'menuitemcheckbox');
      if (it.check !== undefined) { b.setAttribute('aria-checked', it.check); if (it.check) b.append(make('em', { textContent: '✓' })); }
      if (it.note) b.append(make('em', { textContent: it.note }));
      if (it.sub) {
        b.append(make('em', { textContent: '›' })); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', false);
        b.onclick = () => openSub(b, it); b.onpointerenter = e => { clearTimeout(timer); if (e.pointerType === 'mouse') timer = setTimeout(() => { if (root?.el === m && roomFor(it)) openSub(b, it, true); }, 160); };
      } else {
        b.onclick = () => { if (!it.keep) closeMenu(); it.run(); };
        b.onpointerenter = () => { clearTimeout(timer); if (root?.el === m && sub) timer = setTimeout(closeSub, 260); };
      }
      m.append(b);
    }
    m.oncontextmenu = e => e.preventDefault(); m.onpointerenter = () => { if (sub?.el === m) clearTimeout(timer); };
    document.body.append(m); return m;
  }
  const fitY = (y, m) => Math.max(8, Math.min(y, innerHeight - BAR - 8 - m.offsetHeight)), fitX = (x, m) => Math.max(8, Math.min(x, innerWidth - 8 - m.offsetWidth));
  const at = (m, x, y) => { m.style.left = fitX(x, m) + 'px'; m.style.top = fitY(y, m) + 'px'; };
  function closeSub() { if (!sub) return; sub.el.remove(); sub.from.setAttribute('aria-expanded', false); if (root) root.el.hidden = false; sub = null; }
  function closeMenu(back) {
    clearTimeout(timer); closeSub(); if (!root) return;
    root.el.remove(); root = null; jimi.hold = false; if (back) jimi.el.focus({ preventScroll: true });
  }
  function openMenu(items, place) { closeMenu(); root = { el: build(items), place }; place(root.el); root.el.focus({ preventScroll: true }); }
  function roomFor(it) { const r = root.el.getBoundingClientRect(), w = it.wide ? 346 : 232, right = innerWidth - 8 - r.right >= w; return right && !root.left ? 1 : r.left - 8 >= w && root.left !== false ? -1 : 0; }
  function openSub(b, it, hover) {            // 旁边放得下就开在旁边，放不下就换掉原来那页
    if (sub?.from === b) return; closeSub();
    const side = roomFor(it), r = root.el.getBoundingClientRect(), q = b.getBoundingClientRect();
    const el = build(side ? it.sub() : [{ name: '‹ 返回', keep: true, run: () => { closeSub(); b.focus(); } }, '-', ...it.sub()], it.wide ? 'wide' : '');
    sub = { el, from: b }; b.setAttribute('aria-expanded', true);
    if (side) at(el, side > 0 ? r.right - 3 : r.left - el.offsetWidth + 3, q.top - 9); else { root.el.hidden = true; root.place(el); }
    if (!hover) el.querySelector('button')?.focus({ preventScroll: true });
  }
  addEventListener('pointerdown', e => { if (root && !e.target.closest?.('.menu, #tray')) closeMenu(); }, true);
  addEventListener('blur', () => { if (document.activeElement?.tagName === 'IFRAME') closeMenu(); });
  addEventListener('keydown', e => {
    if (!root) return; const m = (sub || root).el, list = [...m.querySelectorAll('button')], i = list.indexOf(document.activeElement);
    if (e.key === 'Escape') { if (sub) { const b = sub.from; closeSub(); b.focus(); } else closeMenu(true); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') list[(i < 0 ? (e.key === 'ArrowDown' ? 0 : list.length - 1) : i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus();
    else if (e.key === 'ArrowRight' && sub && it(list[i])) list[(i + 1) % list.length].focus();
    else if (e.key === 'ArrowRight' && list[i]?.getAttribute('aria-haspopup')) list[i].click();
    else if (e.key === 'ArrowLeft' && sub) { const b = sub.from; if (it(list[i]) && i > 0) list[i - 1].focus(); else { closeSub(); b.focus(); } }
    else return;
    e.preventDefault();
  });
  const it = b => !!b?.closest('.faces');     // 表情格子里左右键是挪一格

  // ---- 基米 ----
  let now = null, stay = false; const say = (v, a) => a[v < 30 ? 0 : v < 65 ? 1 : 2], stats = make('div', { className: 'stats' });
  const care = createCare(s => {
    now = s; const row = (n, v, c, t) => { const u = make('u'), i = make('i'); i.style.cssText = `width:${v}%;background:${c}`; u.append(i); return make('div', {}, n, u, make('span', { textContent: t })); };
    stats.replaceChildren(make('strong', {}, '基米'), row('肚子', s.full, 'var(--fish)', say(s.full, ['饿了', '还行', '饱饱的'])), row('心情', s.mood, 'var(--nose)', say(s.mood, ['不高兴', '还行', '开心'])), row('亲密', s.levelPart, 'var(--gold)', ''));
    stats.firstChild.append(make('span', { textContent: s.levelName })); stats.lastChild.lastChild.remove(); stats.lastChild.querySelector('u').style.gridColumn = '2 / 4';
    shop?.update();
  });
  // 基米只会喵；要告诉你的数字用小图标飘在它头上：pop([图标, '+3'], [图标, '×5'], 毫秒)
  const CRY = { happy: ['喵！', '喵～', '喵喵！'], ask: ['喵？', '喵呜？', '喵～？'], sad: ['喵呜……', '呜喵……', '喵……'], mad: ['哈！', '喵嗷！'], love: ['咕噜咕噜', '喵～', '咕噜……'], call: ['喵！喵！', '喵喵喵！'], sleepy: ['喵……', '呼……'], no: ['喵。', '喵……'] };
  const cry = (mood, ms = 2600) => { jimi.say(CRY[mood][Math.floor(Math.random() * CRY[mood].length)], ms); if (mood === 'love') sound.purr(); else if (/^(happy|ask|sad|call)$/.test(mood)) sound.meow(); };
  const fishIcon = () => { const i = make('img', { src: S.fish.src, alt: '小鱼干' }); i.style.width = '32px'; return i; };
  let popped = null;
  function pop(...parts) {
    const ms = typeof parts.at(-1) === 'number' ? parts.pop() : 3200; popped?.remove();
    const p = popped = make('div', { className: 'pop' }, ...parts.filter(Boolean).map(([i, t]) => make('span', {}, ...(i ? [i] : []), t))), end = Date.now() + ms; p.setAttribute('role', 'status'); document.body.append(p);
    (function follow() {                      // 跟着它走，在气泡上面；顶上放不下就放到脚下
      if (popped !== p) return; const s = jimi.state; if (Date.now() > end || s.gone === 'away') { p.remove(); popped = null; return; }
      const top = s.y - s.up - 24 - p.offsetHeight, x = Math.min(innerWidth - p.offsetWidth - 6, Math.max(6, s.x + 121 * s.scale - p.offsetWidth / 2)); p.style.transform = `translate(${Math.round(x)}px, ${Math.round(top > 4 ? top : s.y + 236 * s.scale)}px)`; requestAnimationFrame(follow);
    })();
  }
  function shopState() {
    const s = jimi.state;
    const busy = s.food ? '进食中' : s.play || hunt.on ? '玩耍中' :
      s.act === 'held' || s.act === 'fall' ? '先放下' : '';
    return { ...now, busy, out: !!s.gone || isOut(), focus: focusing() };
  }
  function openShop(page) { show('shop'); shop.open(page); }
  function tuckShop() { if (wins.shop) { wins.shop.el.hidden = true; mark(); } }
  function feed(x, f) {
    const price = f?.price ?? 1;
    if (now.full > 95 && !f?.treat) { if (jimi.emote('sideeye', 2000)) cry('no'); return false; }
    if (now.fish < price) {
      if (jimi.emote('pity', 2400)) { cry('sad'); pop([fishIcon(), `${now.fish}/${price}`]); }
      openShop('earn'); return false;
    }
    if (now.order || !jimi.do('feed', x, f)) return false;
    return care.order(price);
  }
  function serveFood(f) {
    if (!feed(undefined, f.key === 'fish' ? undefined : f)) return '稍后再试';
    if (innerWidth < 640 || innerHeight < APPS.shop.h + BAR + 140) tuckShop();
    return `−${f.price} 条`;
  }
  function shopAction(key) {
    if (key === 'fur') {
      if (!care.swap()) return '毛团不足';
      if (jimi.emote('star', 1600)) { cry('happy'); pop([fishIcon(), '+1']); }
      return '+1 条';
    }
    const s = shopState();
    if (s.busy || s.out || s.focus) return '稍后再试';
    if (key === 'pat') {
      jimi.do('pat');
      const n = now.fish - s.fish;
      if (n) return `+${n} 条`;
      if (s.fur < now.fur) return '毛团 +1';
      return s.bond < now.bond ? '' : '歇一歇';
    }
    if (key === 'tease' && !jimi.do('tease')) return '稍后再试';
    if (key === 'hunt' && !startHunt()) return '稍后再试';
    if (key === 'trip') { goOut(); if (!isOut()) return '先喂食'; }
    if (key === 'focus') startFocus();
    tuckShop();
  }
  // 家当：买了摆在脚下这条线上
  const GOODS = [['bed', '猫窝', 20], ['box', '纸箱', 12], ['ball', '毛线球', 8]], KEEP = JIMI_THINGS.keep;
  let put = { on: {}, at: {}, sound: false }; try { const o = JSON.parse(store.get('jimi-home')); if (o?.on && o.at) put = o; } catch {}
  const savePut = () => store.set('jimi-home', JSON.stringify(put));
  function placeThing(k, on) { put.on[k] = on; savePut(); on ? home.show(k, put.at[k]) : home.hide(k); }
  function thing([k, , price]) {
    if (now.own[k]) return placeThing(k, !put.on[k]);
    if (!care.get(k, price)) { if (jimi.emote('pity', 2400)) { cry('sad'); pop([fishIcon(), `${now.fish}/${price}`]); } return; }
    placeThing(k, true); home.use(k, true); cry('happy');
  }
  function goodsMenu() {
    const pic = k => { const c = make('canvas');
      const a = JIMI_THINGS[k].back(), b = JIMI_THINGS[k].front?.(); c.width = a.width; c.height = a.height; const g = c.getContext('2d'); g.drawImage(a, 0, 0); if (b) g.drawImage(b, 0, 0); c.style.cssText = `zoom:1;image-rendering:auto;width:${k === 'ball' ? 26 : 46}px`; return c; };
    const grid = make('div', { className: 'keeps' }, ...KEEP.map(t => { const has = now.keep.includes(t.key), c = t.pic(); if (!has) c.className += ' none'; return make('span', { title: has ? t.name : '还没找到' }, c); }));
    return [...GOODS.map(g => ({ name: g[1], icon: pic(g[0]), ...(now.own[g[0]] ? { check: !!put.on[g[0]] } : { note: `${g[2]} 条鱼`, dim: now.fish < g[2] }), run: () => thing(g) })), '-',
      make('div', { className: 'stats' }, make('strong', {}, '纪念品', make('span', { textContent: `${now.keep.length}/${KEEP.length}` })), grid)];
  }

  // 陪你专注：它在旁边睡，到点叫你
  const FOCUS = 25; let focus = +store.get('jimi-focus') || 0; const focusing = () => focus > Date.now();
  function restForFocus() {                    // 开始和刷新后都要入睡，沿用原来的截止时间
    home.stop();
    jimi.stay = true;
    if (!home.use('bed', true, focusing)) jimi.do('doze');
  }
  function startFocus() {
    if (jimi.state.gone) return; focus = Date.now() + FOCUS * 60000; store.set('jimi-focus', focus); cry('love');
    restForFocus();
  }
  function endFocus(done) {
    focus = 0; store.set('jimi-focus', ''); jimi.stay = stay; jimi.wake(); if (!done) return cry('ask');
    const n = care.focusDone(); setTimeout(() => { jimi.steps([['excited', 1500], ['happy', 1500]]); cry('call', 8000); pop([null, `${FOCUS}:00`], n && [fishIcon(), `+${n}`], 12000); sound.meow(); }, 1700);
  }

  // 很黏你以后，隔一阵会跑到鼠标旁边
  let clingAt = Date.now() + 60000;
  function clingy() {
    if (now.level < 3 || care.mouse === null || Date.now() < clingAt || Math.random() > .3) return false; clingAt = Date.now() + (now.level > 3 ? 150 : 300) * 1000; home.stop();
    return jimi.visit({ x: care.mouse - S.w / 2 * jimi.state.scale, then() {
      if (now.level > 3 && care.give()) { cry('love'); pop([fishIcon(), '+1']); return jimi.steps([['fish', 2200], ['happy', 1600], ['heart', 1800]]); }
      cry('ask'); return jimi.steps([['big', 900], ['happy', 1600], ['heart', 1800]]);
    } });
  }
  const isOut = () => care.tripLeft() !== null, minutes = () => Math.max(1, Math.ceil(care.tripLeft() / 60000));
  function trayState() { const out = isOut(); $('tray').style.opacity = out ? .45 : ''; $('tray').title = out ? '基米出门抓老鼠了' : '基米'; }
  function goOut() {                          // 出门抓老鼠：关掉网页时间也照算
    const s = jimi.state; if (s.gone || s.food || s.play || s.act === 'held' || s.act === 'fall') return;
    if (focusing()) return cry('no'); const why = care.leave(); if (why !== 'ok') { if (jimi.emote(why === 'tired' ? 'yawn' : 'pity', 2400)) { cry(why === 'tired' ? 'sleepy' : 'sad'); pop(why === 'tired' ? [hunt.pic(), '0'] : [JIMI_FOODS.at(-1).icon(), '?']); } return; }
    jimi.leave(); cry('call'); trayState();
  }
  function comeBack() {
    const n = care.comeHome(), t = care.souvenir(KEEP.map(k => k.key)), item = t && KEEP.find(k => k.key === t.key); trayState();
    jimi.back([['fish', 1800], ['smug', 1500], ['happy', 1300]]); cry('happy', 4000); pop([fishIcon(), `+${n + (!t ? 0 : t.done ? 20 : t.fresh ? 0 : 1)}`], t && [item.pic(), t.fresh ? '+1' : ''], 8000);
  }
  // 抓老鼠小游戏：老鼠能躲在图标右边、最前面那个窗口的上边
  const hunt = createHunt({ ground: BAR, get cat() { return jimi.hunt; }, places: () => {
    const f = Object.values(wins).filter(w => !w.el.hidden).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]?.el.getBoundingClientRect(), under = (x, y) => f && x > f.left - 40 && x < f.right + 10 && y > f.top - 20 && y < f.bottom + 20;
    const list = [...$('icons').querySelectorAll('canvas')].map(c => c.getBoundingClientRect()).map(r => ({ x: r.right - 3, y: r.top + r.height / 2, from: 'left' })).filter(p => !under(p.x, p.y));
    if (f && f.top > 40) for (const k of [.25, .5, .75]) { const x = f.left + f.width * k; if (x > 20 && x < innerWidth - 20) list.push({ x, y: f.top, from: 'below' }); }
    return list;
  }, onEnd(n) {
    const r = care.prize(n);
    jimi.emote(n ? 'star' : 'speechless', 2600); cry(n ? 'happy' : 'sad'); pop([hunt.pic(), `×${n}`], r.record && [JIMI_THINGS.keep.at(-1).pic(), ''], r.fish && [fishIcon(), `+${r.fish}`], 6000);
  } });
  function check() {                          // 每秒看一眼：该回来了吗，该送鱼了吗
    if (wins.shop && !wins.shop.el.hidden) shop.update();
    if (care.tripLeft() === 0) { if (jimi.state.gone === 'away') comeBack(); return; }
    if (isOut() || jimi.state.gone || hunt.on) return;
    if (focus) {
      if (!focusing()) endFocus(true);
      else if (isIdle()) restForFocus();       // 吃完、玩完后继续睡
      return;
    }
    const g = care.gift(); if (g) { cry('happy'); pop([fishIcon(), `+${g.n}`], 5000); }
  }
  const act = (name, k) => ({ name, run: () => jimi.do(k) });
  function startHunt() {
    home.stop(); if (!hunt.start()) return false; cry('call'); return true;
  }
  function petMenu() {
    if (hunt.on) return;
    if (isOut()) return openMenu([make('div', { className: 'stats' }, make('strong', {}, '基米出门抓老鼠了'), `大约 ${minutes()} 分钟后回来`), '-',
      { name: '叫它回来', note: '没有收获', run: () => { care.recall(); trayState(); jimi.back([['speechless', 1500]]); } }], m => at(m, innerWidth, innerHeight));
    jimi.hold = true;
    openMenu([stats, '-',
      { name: '喂小鱼干', icon: fishIcon(), note: `剩 ${now.fish} 条`, run: () => feed() },
      { name: '基米小铺', icon: icon('shop'), note: '吃的 · 赚鱼', run: () => openShop('food') },
      { name: '动作', sub: () => [
        { name: '摸摸头', keep: true, run: () => jimi.do('pat') }, '-',
        act('跳一下', 'hop'), act('散步', 'walk'), act('跑一跑', 'run'), act('看蝴蝶', 'butterfly'), { name: '打瞌睡', run: () => { if (!home.use('bed', true)) jimi.do('doze'); } }, act('炸毛', 'arch'), '-',
        { name: focusing() ? '结束专注' : '陪我专注', note: focusing() ? `剩 ${Math.ceil((focus - Date.now()) / 60000)} 分钟` : `${FOCUS} 分钟`, run: () => focusing() ? endFocus(false) : startFocus() },
        { name: '出声', check: put.sound, run: () => { put.sound = sound.on = !put.sound; savePut(); if (put.sound) { jimi.emote('meow', 700); setTimeout(() => sound.meow(), 60); } } },
        { name: '待着别动', check: stay, run: () => { stay = !stay; jimi.stay = stay || focusing(); } }] },
      { name: '表情', wide: true, sub: () => [faceGrid()] },
      { name: '东西', sub: goodsMenu },
      { name: '游戏', sub: () => [{ name: '抓老鼠', note: '10 秒', run: startHunt }, { name: '逗蝴蝶', note: '20 秒', run: () => jimi.do('tease') }, { name: '池塘捞鱼', note: `剩 ${care.remaining().pond} 次`, run: () => openShop('earn') }, { name: '出门抓老鼠', note: `还能去 ${care.tripsLeft()} 次`, run: goOut }] },
    ], m => {                                 // 开在猫旁边，别挡住它；屏幕窄就开在头顶上
      const r = jimi.el.getBoundingClientRect(), gap = 6;
      if (innerWidth < 640) return at(m, r.left + r.width / 2 - m.offsetWidth / 2, r.top - m.offsetHeight + gap < 8 ? r.bottom : Math.min(r.top, innerHeight - BAR - r.height) - m.offsetHeight + gap);
      const right = r.right - gap + m.offsetWidth <= innerWidth - 8; if (root) root.left = !right; at(m, right ? r.right - gap : r.left + gap - m.offsetWidth, r.top);
    });
    root.left = innerWidth < 640 ? undefined : root.el.getBoundingClientRect().left < jimi.el.getBoundingClientRect().left;
  }
  let spot; try { spot = JSON.parse(store.get('jimi-spot')) || undefined; } catch {}
  const jimi = window.jimi = createJimi({ ground: BAR, spot, ledges: () => Object.values(wins).filter(w => !w.el.hidden).map(w => w.el.getBoundingClientRect()).map(r => ({ left: r.left, right: r.right, y: r.top })), onEvent: (e, food) => {
    if (e === 'lift') { if (Math.random() < .5) cry('sad', 1800); return; }
    if (e === 'put') { home.dropped(); return store.set('jimi-spot', JSON.stringify(jimi.spot)); }
    if (e === 'face') { if (food === 'meow') sound.meow(); return; }
    if (e === 'pat') sound.purr();
    const fur = now.fur, fish = now.fish, r = care.on(e, food);
    if (e === 'angry') cry('mad');
    else if (now.fur > fur || now.fish > fish) {
      cry('love');
      pop(now.fur > fur && [JIMI_FUR(), '+1'], now.fish > fish && [fishIcon(), `+${now.fish - fish}`]);
    } else if (e === 'pat' && !r && Math.random() < .25) cry('love');
    return r;
  }, whim: x => focusing() ? undefined : care.whim(x), napAfter: care.napAfter,
    napFor: () => Math.max(0, focus - Date.now()), idea: () => !focusing() && (home.idea() || clingy()),
    bed: () => home.bed(), onMenu: petMenu });
  const sound = createSound(); sound.on = put.sound;
  const home = window.jimiHome = createHome({ ground: BAR, pet: jimi, onMove(k, at) { put.at[k] = at; savePut(); }, onUse(k) { if (k === 'caught') cry('happy'); } });
  for (const [k] of GOODS) if (now.own[k] && put.on[k]) home.show(k, put.at[k]);
  function isIdle() {
    const s = jimi.state;
    return !root && s.act === 'idle' && !s.food && !s.play;
  }
  if (isOut()) jimi.away();
  else if (focusing()) restForFocus();
  else setTimeout(() => {                    // 已经开始跑、吃或玩时，打招呼不打断动作
    if (!focus && isIdle()) jimi.steps(care.greet());
  }, 700);
  trayState(); setTimeout(() => { check(); setInterval(check, 1000); }, 1500);
  $('tray').append(icon('cat')); $('tray').onclick = () => root ? closeMenu() : petMenu();

  addEventListener('contextmenu', e => {
    if (e.defaultPrevented || e.target.closest?.('textarea')) return; e.preventDefault();
    if (hunt.on || e.target.closest?.('.win, #bar')) return; const x = e.clientX, y = e.clientY;
    openMenu([...(isOut() ? [] : [{ name: '叫基米过来', run: () => jimi.do('come', x) }, { name: '在这儿放小鱼干', note: `剩 ${now.fish} 条`, run: () => feed(x) }, '-']),
      { name: '换壁纸', note: WNAME[wall], keep: true, run() { const k = Object.keys(WNAME); wall = k[(k.indexOf(wall) + 1) % k.length]; store.set('jimi-wall', wall); paint(); root.el.lastChild.lastChild.textContent = WNAME[wall]; } },
    ], m => at(m, x, y));
  });

  // ---- 时钟和尺寸 ----
  function tick() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    $('clock').replaceChildren(make('b', { textContent: `${p(d.getHours())}:${p(d.getMinutes())}` }), `${d.getMonth() + 1}月${d.getDate()}日 周${'日一二三四五六'[d.getDay()]}`);
    if ($('wall').dataset.kind !== sky()) paint();
    setTimeout(tick, 60000 - d % 60000 + 50);
  }
  paint(); tick(); addEventListener('resize', () => { closeMenu(); paint(); Object.values(wins).forEach(keep); });
})();
