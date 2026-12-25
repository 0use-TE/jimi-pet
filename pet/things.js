// 小图：纪念品、毛线球、猫窝、纸箱。都是一格一格画的，一格 2 像素。
window.JIMI_THINGS = (() => {
  const INK = { K: '#17121a', W: '#fdf4e6', C: '#e1c9b3', G: '#b9b4bb', D: '#8a8490', R: '#b83e38', r: '#8c2a2c', Y: '#f2c14e', O: '#c98a2b', P: '#eaa79b', Q: '#c97f74', H: '#6d9b72', L: '#9cc19c', B: '#4c7d5e', S: '#8dc0d8', s: '#4a6f8c', T: '#a5744a', t: '#7a5233', U: '#cf9a63' };
  const KEEP = [
    ['feather', '羽毛', '.........KK.|.......KKSWK|......KSSWSK|.....KSSWSSK|....KSSWSSK.|...KSSWSSK..|...KSWSsK...|..KSWSsK....|..KWsKK.....|.KWKK.......|KWK.........|KK..........'],
    ['leaf', '红叶', '.....KK.....|....KRRK....|.KK.KRRK.KK.|KRRKRRRRKRRK|KRRRRYRRRRRK|.KRRRYRRRRK.|KRRYRYRYRRRK|KRRRYYYRRRRK|.KKRRYRRRKK.|...KKYKKK...|....KOK.....|....KKK.....'],
    ['shell', '贝壳', '....KKKK....|..KKPWPPKK..|.KPPWPPWPPK.|KPWPPWPWPPWK|KPWPPWPWPPWK|KPPWPWPWPWPK|KQPWPWPWPWQK|.KQPWWWWPQK.|..KQPWWPQK..|...KQPPQK...|..KPPPPPPK..|...KKKKKK...'],
    ['cone', '松果', '.....KK.....|...KKTTKK...|..KTUTTUTK..|.KTTUTTUTTK.|.KUTTUUTTUK.|KTUTTttTTUTK|KtTUTTTTUTtK|KTtTUTTUTtTK|.KTtTUUTtTK.|.KtTtTTtTtK.|..KKtTTtKK..|....KKKK....'],
    ['stone', '圆石头', '............|............|....KKKKK...|..KKGGGGGKK.|.KGWWGGGGGGK|.KGWGGGGGGDK|KGGGGGDGGGDK|KGGGGGGGGDDK|KDGGGGGGDDDK|.KDDDDDDDDK.|..KKKKKKKK..|............'],
    ['button', '纽扣', '....KKKK....|..KKSSSSKK..|.KSSWWSSSSK.|.KSWssssSSK.|KSSsSSSSsSSK|KSSsKSSKsSsK|KSSsSSSSsSsK|KSSsKSSKsSsK|.KSSssssSsK.|.KSSSSSSssK.|..KKssssKK..|....KKKK....'],
    ['bell', '铃铛', '.....KK.....|....KRRK....|....KKKK....|...KYYYYK...|..KYWYYYOK..|..KYWYYYOK..|.KYYYYYYOOK.|.KYYYYYYOOK.|KOOOOOOOOOOK|KKKKKKKKKKKK|....KOOK....|.....KK.....'],
    ['shroom', '蘑菇', '....KKKK....|..KKRRRRKK..|.KRRWWRRRRK.|KRRRWWRRWRRK|KRWRRRRRRRrK|KRRRRWWRRRrK|KrRRRWWRRrrK|.KKKKKKKKKK.|...KWWCCK...|...KWWCCK...|...KWCCCK...|....KKKK....'],
    ['flower', '小花', '....KKK.....|...KPPPK....|.KKKPPPKKK..|KPPPKYKPPPK.|KPPKYYYKPPK.|KPPPKYKPPPK.|.KKKPPPKKK..|...KPPPK....|....KKKKK...|.....KHKLK..|.....KHLK...|.....KKK....'],
    ['clover', '四叶草', '..KKK.KKK...|.KLHHKHHLK..|.KHHHKHHHK..|.KHHHHHHHK..|..KKHHHKK...|.KHHHHHHHK..|.KHHHKHHHK..|.KLHHKHHLK..|..KKKBKKK...|.....KBK....|......KBK...|.......KK...'],
    ['cap', '瓶盖', '............|...KKKKKK...|.KKRRRRRRKK.|KRRWWWWRRRRK|KRWWRRWWRRrK|KRWRRRRWRRrK|KRWWRRWWRRrK|KRRWWWWRRRrK|KKRRRRRRrrKK|KGKGKGKGKGKK|.KKKKKKKKKK.|............'],
    ['star', '小星星', '.....KK.....|.....KK.....|....KYYK....|....KYYK....|KKKKYWYYKKKK|KYYYWWYYYYOK|.KYYYYYYYOK.|..KYYYYYOK..|..KYYYYYOK..|.KYYYOOYYOK.|.KYOKKKKOOK.|.KKK....KKK.'],
  ];
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.className = 'px'; return c; };
  function grid(art) { const rows = art.split('|'), c = canvas(rows[0].length, rows.length), g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((p, x) => { if (INK[p]) { g.fillStyle = INK[p]; g.fillRect(x, y, 1, 1); } })); return c; }
  // 按“这一格是什么颜色”画，然后给外圈描两格黑边
  function shape(w, h, at, line = 1) {
    const c = canvas(w, h), g = c.getContext('2d'), m = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => at(x + .5, y + .5) || ''));
    const near = (x, y) => { for (let b = -line; b <= line; b++) for (let a = -line; a <= line; a++) if (Math.abs(a) + Math.abs(b) <= line && m[y + b]?.[x + a]) return true; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = m[y][x] || (near(x, y) ? 'K' : ''); if (k) { g.fillStyle = INK[k] || k; g.fillRect(x, y, 1, 1); } }
    return c;
  }
  const el = (x, y, cx, cy, a, b) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
  // 猫窝：后沿在猫后面，前沿盖住猫的肚子
  const BW = 88, BH = 36, puff = x => Math.abs(Math.sin((x - 44) / 11 * Math.PI / 1.02)) * 1.6;      // 一鼓一鼓的边
  const fold = x => Math.abs(Math.sin((x - 44) / 11 * Math.PI / 1.02)) < .16;
  const bed = {
    back: () => shape(BW, BH, (x, y) => { if (!el(x, y, 44, 19, 41, 13.5 + puff(x))) return; if (el(x, y, 44, 20, 33, 9)) return y < 15 ? '#c9ad95' : y < 18 ? 'C' : 'W'; return fold(x) && y > 9 ? '#a8625a' : y < 8 ? '#e6a99d' : '#cf8579'; }),
    front: () => shape(BW, BH, (x, y) => { if (y > 34 || !el(x, y, 44, 21, 42.5, 12.5 + puff(x)) || y < 13 || el(x, y, 44, 13, 33.5, 10.5)) return; return fold(x) && y > 20 ? '#a8625a' : y > 30 ? '#974f49' : y > 27 ? '#b56a61' : el(x, y, 44, 15, 37, 11.5) ? '#e6a99d' : '#cf8579'; }),
  };
  // 纸箱：后板和两片翻开的盖子在猫后面，前板挡住身子，只露出头和尾巴
  const XW = 88, XH = 34;
  const paw = (x, y) => el(x, y, 44, 22, 4.2, 3.2) || [[38.5, 18], [42, 15.8], [46.5, 15.8], [50, 18]].some(([a, b]) => el(x, y, a, b, 1.5, 1.8));
  const box = {
    back: () => shape(XW, XH, (x, y) => x > 12 && x < 76 && y > 4 && y < 33 ? (y < 9 ? 't' : '#5e3d25') : (x > 1 && x <= 12 && y > 5 + (12 - x) * .55 && y < 9.5 + (12 - x) * .55) || (x >= 76 && x < 87 && y > 5 + (x - 76) * .55 && y < 9.5 + (x - 76) * .55) ? 'U' : ''),
    front: () => shape(XW, XH, (x, y) => { if (x < 12 || x > 76 || y < 9 || y > 33) return; if (paw(x, y)) return 't'; return y < 11 ? '#e0b27c' : x > 72 || y > 31 ? 'T' : x < 14 ? '#e0b27c' : 'U'; }),
  };
  const ball = { back: () => shape(18, 18, (x, y) => { if (!el(x, y, 9, 9, 8, 8)) return; const a = Math.abs(Math.hypot(x - 1, y - 3) % 4.4) < 1.2, b = x > 8 && Math.abs(Math.hypot(x - 17, y - 16) % 4.2) < 1.2; return a || b ? 'r' : el(x, y, 6, 5.5, 2.4, 2) ? '#d4605a' : 'R'; }) };
  return { keep: KEEP.map(([key, name, art]) => ({ key, name, pic: () => grid(art) })), bed, box, ball };
})();
