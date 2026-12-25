// 玩法：肚子、心情、亲密度，和平时的作息。只存在这个浏览器里。
// 关掉网页时间也照样过，但肚子和心情最低只到 10，不会把猫饿坏；亲密度不会自己掉。
window.createCare = function (onChange, clock = () => Date.now()) {
  const KEY = 'jimi-care', HOUR = 3600e3, LOSE = { full: 100 / 8, mood: 100 / 12 }; // 每小时掉多少
  const LEVELS = [[0, '刚认识'], [15, '有点熟'], [50, '很熟了'], [120, '很黏你'], [250, '最好的朋友']];
  const GAIN = {
    eat: { full: 25, mood: 6, bond: 3 }, pat: { mood: 5, bond: 1 }, play: { mood: 3, bond: .5, full: -.5 },
    poke: { mood: 1, bond: .2 }, angry: { mood: -12, bond: -2 },
  };
  const clamp = v => Math.min(100, Math.max(0, v)), pick = a => a[Math.floor(Math.random() * a.length)];
  let s = { full: 60, mood: 70, bond: 0, t: clock() }, patAt = 0, away = Infinity, mouse = null;
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && [o.full, o.mood, o.t].every(Number.isFinite)) { s = { bond: 0, ...o }; away = (clock() - s.t) / HOUR; } } catch {}
  const hour = () => new Date(clock()).getHours(), night = () => hour() >= 23 || hour() < 7, meal = () => [8, 12, 18].includes(hour());
  const level = () => LEVELS.findLastIndex(l => s.bond >= l[0]);
  function add(d = {}) {
    const h = Math.max(0, clock() - s.t) / HOUR; s.t = clock();
    for (const k in LOSE) s[k] = clamp(Math.max(Math.min(s[k], 10), s[k] - LOSE[k] * h) + (d[k] || 0));
    s.bond = Math.max(0, s.bond + (d.bond || 0));
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    const i = level(), a = LEVELS[i][0], b = LEVELS[i + 1]?.[0];
    onChange({ ...s, level: i, levelName: LEVELS[i][1], levelPart: b ? (s.bond - a) / (b - a) * 100 : 100 });
  }
  add(); setInterval(add, 30000);
  addEventListener('pointermove', e => { mouse = e.clientX; });
  return {
    get now() { return { ...s, level: level() }; },
    napAfter: () => night() ? 20 : 60,        // 夜里更容易困
    greet() {                                 // 打开网页时打招呼
      if (away === Infinity) return [['big', 1200], ['meow', 600], ['big', 600]];
      if (s.full < 30) return [['meow', 600], ['pity', 1800]];
      if (away > 4) return level() > 1 ? [['excited', 1000], ['heart', 1800]] : [['excited', 1500]];
      return [['meow', 600], ['happy', 1000]];
    },
    on(e) {
      if (e === 'pat') {
        if (clock() - patAt < 1500) return; patAt = clock();
        if (level() === 0 && Math.random() < .3) return [['sideeye', 1500]]; // 还不熟，不一定给摸
        add(GAIN.pat); return level() > 1 && Math.random() < .4 ? [['heart', 1800]] : undefined;
      }
      if (GAIN[e]) add(GAIN[e]);
    },
    whim(cat) {                               // 闲着的时候露个表情
      const r = Math.random();
      if (s.full < 30 && r < .5 || meal() && s.full < 70 && r < .3) return pick([[['pity', 2500]], [['meow', 500], ['big', 400], ['meow', 700], ['pity', 1500]], [['lick', 1800]]]);
      if (s.mood < 30 && r < .5) return [[pick(['sulk', 'sideeye', 'speechless']), 2500]];
      if (night() && r < .3) return [['yawn', 1400], ['drowsy', 1800]];
      if (mouse !== null && r < .15) return [[mouse < cat ? 'left' : 'right', 1500]]; // 看看你的鼠标在哪
      if (level() > 1 && r > .9) return pick([[['heart', 1500]], [['star', 1500]], [['laugh', 1500]]]);
      if (r < .3) return pick([[['up', 1200]], [['big', 1500]], [['yawn', 1400], ['drowsy', 1200]], [['wink', 900]], [['meow', 600]], [['smug', 1600]]]);
    },
  };
};
