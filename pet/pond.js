// 小铺里的鱼塘。鱼和金框都按画面里的像素判断，按下时用上一帧实际画出的鱼心。
window.createPond = function (canvas, catchFish, report) {
  const w = canvas.width = 128, h = canvas.height = 70, cx = canvas.getContext('2d');
  const pool = document.createElement('canvas'); pool.width = w; pool.height = h;
  const bg = pool.getContext('2d');
  function fill(c, color, x, y, width = 1, height = 1) {
    c.fillStyle = color; c.fillRect(x, y, width, height);
  }
  const block = (...args) => fill(bg, ...args);
  const ink = '#382136', white = '#fff9db', light = '#b9e5e2';
  // 远岸、浅滩和倒影
  block('#9fdcdb', 0, 0, w, h);
  for (const [i, color] of ['#95bf89', '#578e68', '#386755'].entries()) {
    for (let x = 0; x < w; x += 2) {
      const y = Math.round(4 + 4*i - 2*Math.sin(x*.22 + i*2) - 1.2*Math.cos(x*.7 + i));
      block(color, x, y, 2, 14);
    }
  }
  for (const [y, color] of [[14, '#7ebbaa'], [18, '#7ac6cf'], [24, '#56abc4'],
                             [33, '#4295b6'], [49, '#3585a8'], [60, '#2a7398']]) {
    block(color, 0, y, w, h-y);
  }
  for (let i = 0; i < 38; i++) {
    const x = (i*29) % w, y = 14 + (i*11) % 55;
    block(i%2 ? '#69bbcb' : '#4297b0', x, y, 2 + (i*3) % 10);
  }
  const green = '#204e46';
  function lily(x, y, flower) {
    block('#256677', x-7, y+2, 14, 2);
    block(green, x-7, y-1, 15, 4); block(green, x-5, y-2, 11, 6);
    block('#629b58', x-6, y, 13, 2); block('#90be60', x-4, y-1, 10, 2);
    block('#d1dd81', x-4, y-1, 5);
    block(green, x+1, y, 2, 2); block(green, x+3, y+1, 2, 2);
    if (flower) {
      block('#a34a60', x-4, y-3, 9, 3); block('#ee8b92', x-3, y-4, 7, 3);
      block('#ffd6ca', x-4, y-5, 2, 3); block('#ffd6ca', x+3, y-5, 2, 3);
      block('#fff2dc', x-1, y-6, 3, 4); block('#ffc452', x-1, y-2, 3, 2);
    }
  }
  lily(25, 18, false); lily(18, 22, true); lily(93, 19, false);
  lily(103, 57, true); lily(118, 60, false); lily(16, 61, false);
  for (const [x, y] of [[3, 28], [9, 24], [121, 25], [126, 28], [1, 70], [7, 70], [125, 69]]) {
    block(green, x-1, y-14, 2, 15); block('#663742', x-2, y-19, 4, 7);
    block('#f6aa59', x-1, y-18, 2, 5);
    for (let i = 0; i < 5; i++) {
      block(green, x-2-i, y-i*2-3, 2, 4); block('#86ae55', x+i, y-i*2-2, 2, 3);
    }
    block('#30695e', x-5, y-2, 11, 3);
  }
  // 金框与网眼
  const left = 50, right = 78;
  for (let y = 27; y <= 51; y += 2)
    for (let x = left; x < right; x += 4) block('#82c8c7', x+(y%4)-1, y);
  for (const [x, y, width, height] of [[left,26,30,2], [left,51,30,2], [left,26,2,27], [right,26,2,27]]) {
    block('#775432', x-1, y-1, width+2, height+2);
  }
  for (const [x, y, width, height] of [[left,26,30,2], [left,51,30,2], [left,26,2,27], [right,26,2,27]]) {
    block('#ffce49', x, y, width, height);
    block(white, x, y, width > 2 ? width : 1, height > 2 ? height : 1);
  }
  for (let i = 0; i < 5; i++) block(i === 0 ? '#a8622d' : '#ffcf4a', 60+i, 18+i, 10-2*i);
  // 鱼向右游，折返时左右翻转。
  const colors = {K:ink, R:'#c2443e', O:'#fa8037', Y:'#ffbe57', W:white};
  const fish = [
    '.......KKKKK........', '......KYYORKKKK.....', 'KK..KKOOOOOOWWWKK...',
    'KOKKOOWWWOOOWWWOOK..', '.KOOOWWWWOOOWWKWOOK.', '.KROOWWWOOOOOWKWOOK.',
    '.KYOOWOOOYYYYWWWWKK.', 'KYKKYYOYYRKWWWWWK...', 'KK..KKKKYYKWWKKK....',
    '........KKKKK.......'
  ];
  const slow = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let start = 0, last = -100, next = 0, id = 0, x = 12, active = false, hit = false;
  const inNet = () => x >= left && x <= right;
  function draw(t) {
    const dt = t - start, phase = dt / (slow ? 4000 : 2100) % 2;
    x = Math.round(12 + 104 * (phase < 1 ? phase : 2-phase));
    const y = 38 + Math.round(2 * Math.sin(dt / 300));
    cx.drawImage(pool, 0, 0);
    for (let i=0;i<10;i++) {
      const off = (i*37 + Math.floor(dt/380)) % w, line = 21 + i*13 % 49;
      if (off < 42 || off > 83) fill(cx, light, off, line, 3 + i%3);
    }
    if (hit && t < next) {
      for (let i = 0; i < 6; i++) {
        const d = (next-t)/950, a = i*Math.PI/3;
        fill(cx, white, Math.round(x+18*(1-d)*Math.cos(a)), Math.round(y-12*d+12*(1-d)*Math.sin(a)), 3, 3);
      }
      return;
    }
    if (inNet() && t >= next) {
      fill(cx, '#ffdc5b55', left+2, 28, right-left-2, 23);
      for (const u of [left, right+1]) for (const v of [26, 52]) {
        fill(cx, '#ffeb68', u-4, v-1, 9, 3);
        fill(cx, '#ffeb68', u-1, v-4, 3, 9);
        fill(cx, white, u-3, v, 7); fill(cx, white, u, v-3, 1, 7);
      }
    }
    fill(cx, '#276b87', x-7, y+7, 15, 1);
    cx.save(); cx.translate(x,y); if (phase > 1) cx.scale(-1,1);
    fill(cx, white, 10, -4, 2, 2); fill(cx, light, 12, -7, 1, 1);
    fish.forEach((row,v) => { for (let u=0;u<row.length;u++) {
      if (colors[row[u]]) fill(cx, colors[row[u]], u-10, v-5);
    } });
    cx.restore();
  }
  function tick(t) {
    if (!active || !canvas.isConnected || canvas.closest('[hidden]')) { id = 0; return; }
    if (t - last >= 32) { draw(t); last = t; }
    id = requestAnimationFrame(tick);
  }
  function enable(on) {
    active = on;
    if (!on) {
      cancelAnimationFrame(id); id = 0; cx.drawImage(pool, 0, 0);
    } else if (!id) {
      start = performance.now(); draw(start); id = requestAnimationFrame(tick);
    }
  }
  function net() {
    const t = performance.now();
    if (!active || t < next) return;
    hit = inNet();
    const n = hit ? catchFish() : 0;
    next = t + (hit ? 950 : 460);
    if (n === undefined) return; // 独立小铺等主窗口结算，再显示实际到账数。
    report(n ? '+' + n + ' 条' : hit ? '已完成' : '等鱼进框');
  }
  return { enable, net };
};
