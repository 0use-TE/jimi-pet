// 玩法：肚子、心情、亲密度，和平时的作息。只存在这个浏览器里。
// 关掉网页时间也照样过，但肚子和心情最低只到 10，不会把猫饿坏；亲密度不会自己掉。
// 小鱼干有数量：每天送几条，也能让猫出门抓老鼠带回来；用完了隔一阵白送一条，不会没得喂。
window.createCare = function (onChange, clock = () => Date.now()) {
  const KEY = 'jimi-care', HOUR = 3600e3, LOSE = { full: 100 / 8, mood: 100 / 12 }; // 每小时掉多少
  const LEVELS = [[0, '刚认识'], [15, '有点熟'], [50, '很熟了'], [120, '很黏你'], [250, '最好的朋友']];
  const GAIN = {
    eat: { full: 25, mood: 6, bond: 3 }, pat: { mood: 5, bond: 1 }, play: { mood: 3, bond: .5, full: -.5 },
    poke: { mood: 1, bond: .2 }, angry: { mood: -12, bond: -2 },
  };
  const GIFT = 5, DRIP = 600e3, TRIP = { ms: 600e3, min: 3, max: 6, day: 3, need: 20, full: -10, mood: 8, bond: 3 }; // 每日几条；空了多久送一条；出门多久、带回几条、一天几次、肚子至少多少
  const PRIZE = { each: 3, most: 3, day: 6 }; // 抓老鼠小游戏：几只换一条鱼，一局最多、一天最多几条
  const FUR = { pats: 5, day: 6, swap: 2 }, STAY = { ms: 1800e3, day: 4 }, STREAK = 5; // 摸几次掉一团毛、一天最多几团、几团换一条鱼；陪多久送一条、一天最多几条；连续来最多加送几条
  const clamp = v => Math.min(100, Math.max(0, v)), pick = a => a[Math.floor(Math.random() * a.length)];
  let s = { full: 60, mood: 70, bond: 0, t: clock(), fish: GIFT, day: '', empty: 0, trip: 0, won: 0, wonDay: '', best: 0, trips: 0, tripDay: '', streak: 1, fur: 0, pats: 0, stay: 0, stayed: 0, shed: 0, petDay: '', own: {}, keep: [], full12: 0, focused: 0, gave: 0 }, patAt = 0, away = Infinity, mouse = null;
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && [o.full, o.mood, o.t].every(Number.isFinite)) { s = { ...s, ...o }; for (const k of ['bond', 'fish', 'empty', 'trip', 'won', 'best', 'trips', 'streak', 'fur', 'pats', 'stay', 'stayed', 'shed', 'full12', 'focused', 'gave']) if (!Number.isFinite(s[k])) s[k] = k === 'fish' ? GIFT : 0; if (!s.own || typeof s.own !== 'object') s.own = {}; if (!Array.isArray(s.keep)) s.keep = []; away = (clock() - s.t) / HOUR; } } catch {}
  const today = (ago = 0) => { const d = new Date(clock()); d.setDate(d.getDate() - ago); return d.toDateString(); };
  const hour = () => new Date(clock()).getHours(), night = () => hour() >= 23 || hour() < 7, meal = () => [8, 12, 18].includes(hour());
  const level = () => LEVELS.findLastIndex(l => s.bond >= l[0]);
  function add(d = {}) {
    const h = Math.max(0, clock() - s.t) / HOUR; s.stay += Math.min(90e3, Math.max(0, clock() - s.t)); s.t = clock(); // 陪伴只算开着的时间
    if (s.petDay !== today()) { s.petDay = today(); s.stayed = s.shed = s.focused = s.gave = 0; }
    for (const k in LOSE) s[k] = clamp(Math.max(Math.min(s[k], 10), s[k] - LOSE[k] * h) + (d[k] || 0));
    s.bond = Math.max(0, s.bond + (d.bond || 0));
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    const i = level(), a = LEVELS[i][0], b = LEVELS[i + 1]?.[0];
    onChange({ ...s, level: i, levelName: LEVELS[i][1], levelPart: b ? (s.bond - a) / (b - a) * 100 : 100 });
  }
  const line = (steps, p, ...a) => Math.random() < p ? Object.assign(steps, { say: pick(a) }) : steps;
  if (!s.day) s.day = today();                // 第一次来，手里的 5 条就是当天的
  add(); setInterval(add, 30000);
  addEventListener('pointermove', e => { mouse = e.clientX; });
  return {
    get now() { return { ...s, level: level() }; },
    GIFT, TRIP,
    spend(n = 1) { if (s.fish < n) return false; s.fish -= n; add(); return true; },
    tripsLeft: () => TRIP.day - (s.tripDay === today() ? s.trips : 0),
    gift() {                                  // 该送鱼了吗？返回送了几条和为什么
      if (s.day !== today()) {
        s.streak = s.day === today(1) ? s.streak + 1 : 1; const n = GIFT + Math.min(STREAK, s.streak - 1);
        s.day = today(); s.fish += n; s.empty = 0; add(); return { n, why: 'day', streak: s.streak };
      }
      if (s.stay >= STAY.ms) { s.stay = 0; if (s.stayed < STAY.day) { s.stayed++; s.fish++; s.empty = 0; add(); return { n: 1, why: 'stay' }; } }
      if (s.fish > 0) { s.empty = 0; return null; }
      if (!s.empty) { s.empty = clock(); add(); return null; }
      if (clock() - s.empty < DRIP) return null;
      s.fish = 1; s.empty = 0; add(); return { n: 1, why: 'found' };
    },
    FUR, swap() { if (s.fur < FUR.swap) return false; s.fur -= FUR.swap; s.fish++; s.empty = 0; add(); return true; }, // 毛团换鱼
    leave() {                                 // 出门；走不了就返回原因
      if (s.trip) return 'out'; add(); if (s.full < TRIP.need) return 'hungry'; if (s.tripDay !== today()) { s.tripDay = today(); s.trips = 0; } if (s.trips >= TRIP.day) return 'tired';
      s.trips++; s.trip = clock() + TRIP.ms; add({ full: TRIP.full }); return 'ok';
    },
    tripLeft: () => s.trip ? Math.max(0, s.trip - clock()) : null, // 还有多久回来；没出门是 null
    recall() { s.trip = 0; add(); },
    get(key, price = 0) { if (s.own[key]) return true; if (s.fish < price) return false; s.fish -= price; s.own[key] = 1; add(); return true; }, // 买家当
    focusDone() { add(); const n = s.focused < 3 ? 2 : 0; s.focused++; s.fish += n; add({ mood: 5, bond: 2 }); return n; }, // 陪你专注完一次
    give() { add(); if (s.gave) return false; s.gave = 1; s.fish++; add(); return true; },       // 它送你一条鱼，一天一次
    souvenir(all) {                           // 出门偶尔带回纪念品；重复的换一条鱼，集齐送 20 条
      if (Math.random() > .65) return null; const left = all.filter(k => !s.keep.includes(k)), key = left.length && Math.random() < .75 ? pick(left) : pick(all), fresh = !s.keep.includes(key);
      if (fresh) s.keep.push(key); else s.fish++; const done = !s.full12 && s.keep.length === all.length; if (done) { s.full12 = 1; s.fish += 20; } add(); return { key, fresh, done };
    },
    get mouse() { return mouse; },
    comeHome() { const n = TRIP.min + Math.floor(Math.random() * (TRIP.max - TRIP.min + 1)); s.trip = 0; s.fish += n; add({ mood: TRIP.mood, bond: TRIP.bond }); return n; },
    prize(n) {                                // 抓老鼠小游戏玩完一局，返回得了几条鱼、是不是新纪录
      if (s.wonDay !== today()) { s.wonDay = today(); s.won = 0; }
      const want = Math.min(PRIZE.most, Math.floor(n / PRIZE.each)), fish = Math.min(want, PRIZE.day - s.won), record = n > s.best;
      s.won += fish; s.fish += fish; s.best = Math.max(s.best, n); add(n ? { mood: Math.min(10, n), bond: Math.min(2, n * .2) } : {}); return { fish, record, full: fish < want };
    },
    napAfter: () => night() ? 20 : 60,        // 夜里更容易困
    greet() {                                 // 打开网页时打招呼
      if (away === Infinity) return [['big', 1200], ['meow', 600], ['big', 600]];
      if (s.full < 30) return [['meow', 600], ['pity', 1800]];
      if (away > 4) return level() > 1 ? [['excited', 1000], ['heart', 1800]] : [['excited', 1500]];
      return [['meow', 600], ['happy', 1000]];
    },
    on(e, food) {
      if (e === 'eat' && food) return add(food.gain);
      if (e === 'pat') {
        if (clock() - patAt < 1500) return; patAt = clock();
        if (level() === 0 && Math.random() < .3) return [['sideeye', 1500]]; // 还不熟，不一定给摸
        if (++s.pats >= FUR.pats && s.shed < FUR.day) { s.pats = 0; s.shed++; s.fur++; }
        add(GAIN.pat); return level() > 1 && Math.random() < .4 ? [['heart', 1800]] : undefined;
      }
      if (GAIN[e]) add(GAIN[e]);
    },
    whim(cat) {                               // 闲着的时候露个表情
      const r = Math.random();
      if (s.full < 30 && r < .5 || meal() && s.full < 70 && r < .3) return line(pick([[['pity', 2500]], [['meow', 500], ['big', 400], ['meow', 700], ['pity', 1500]], [['lick', 1800]]]), .6, '饿。', '鱼呢？', '该吃饭了。');
      if (s.mood < 30 && r < .5) return line([[pick(['sulk', 'sideeye', 'speechless']), 2500]], .5, '哼。', '不想理你。', '无聊。');
      if (night() && r < .3) return line([['yawn', 1400], ['drowsy', 1800]], .4, '困了。', '你还不睡？');
      if (mouse !== null && r < .15) return [[mouse < cat ? 'left' : 'right', 1500]]; // 看看你的鼠标在哪
      if (level() > 1 && r > .9) return line(pick([[['heart', 1500]], [['star', 1500]], [['laugh', 1500]]]), .4, '喜欢你。', '陪我玩。', '嘿嘿。');
      if (r < .3) return pick([[['up', 1200]], [['big', 1500]], [['yawn', 1400], ['drowsy', 1200]], [['wink', 900]], [['meow', 600]], [['smug', 1600]]].map(a => line(a, .2, '喵。', '在忙什么？', '有蝴蝶吗？')));
    },
  };
};
