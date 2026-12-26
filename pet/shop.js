// 基米小铺。页面只负责挑选与展示，实际扣款和奖励走桌宠共用的养成逻辑。
window.createShop = function ({ make, fishIcon, facePic, jobIcons, care, state, serve, act }) {
  const el = make('div', { className: 'body shop' });
  el.innerHTML = `
    <div class="shop-awning" aria-hidden="true"></div>
    <div class="shop-top">
      <div class="shop-nav" role="group" aria-label="小铺分页">
        <button data-page="food">食物</button><button data-page="earn">赚鱼</button>
      </div>
      <span class="shop-status" role="status" aria-live="polite"></span>
      <span class="wallet"><b></b></span>
    </div>
    <div class="shop-pages">
      <div class="shop-food">
        <div class="shelf" role="group" aria-label="挑选食物"></div>
        <div class="receipt">
          <div class="item-head"><h3></h3></div>
          <div class="effects"></div>
          <button class="shop-action serve"></button>
        </div>
      </div>
      <div class="shop-earn" hidden>
        <div class="pond">
          <div class="pond-title"><b>小池塘</b><span></span></div>
          <canvas class="px" aria-label="鱼进金框时收网"></canvas>
          <button class="shop-action net"></button>
        </div>
        <div class="jobs" role="group" aria-label="今日任务"></div>
      </div>
    </div>`;
  const q = sel => el.querySelector(sel), status = q('.shop-status');
  for (let i = 0; i < 20; i++) q('.shop-awning').append(make('i'));
  const icon = () => { const img = fishIcon(); img.alt = ''; return img; };
  const wallet = q('.wallet');
  wallet.prepend(fishIcon());
  const foods = [
    { key: 'fish', name: '小鱼干', price: 1, gain: care.meal, icon },
    ...JIMI_FOODS,
  ];
  let selected = foods[0], earn = false, short = false, timer, activity = '';
  // 临时反馈和忙碌状态复用余额旁的空位，不改变窗口高度。
  function report(text = '') {
    clearTimeout(timer);
    label(status, text || activity);
    timer = text ? setTimeout(() => report(), 1800) : 0;
  }
  function label(node, text) { if (node.textContent !== text) node.textContent = text; }
  function price(n) { return make('span', { className: 'price' }, icon(), String(n)); }
  const cards = foods.map(f => {
    const tile = make('button', { className: 'product', onclick: () => select(f) },
      make('span', { className: 'sample' }, f.icon()), make('b', { textContent: f.name }), price(f.price));
    tile.dataset.item = f.key;
    tile.setAttribute('aria-label', `${f.name}，${f.price} 条小鱼干`);
    q('.shelf').append(tile);
    return tile;
  });
  const effects = [['full','饱腹'], ['mood','心情'], ['bond','亲密']].map(([key, name]) => {
    const preview = make('span'), plus = make('b');
    const row = make('div', {}, make('span', {textContent: name}), preview, plus);
    q('.effects').append(row);
    return { key, row, preview, plus };
  });
  function select(f) {
    selected = f; report();
    cards.forEach((c, i) => c.setAttribute('aria-pressed', f === foods[i]));
    const face = { fish: 'fish', cube: 'happy', strip: 'heart', rice: 'lick', nip: 'dizzy', can: 'star' }[f.key];
    q('.item-head').replaceChildren(make('h3', { textContent: f.name }), facePic(face));
    update();
  }
  const net = q('.net'), pay = q('.serve'), canvas = q('.pond canvas');
  const pond = createPond(canvas, () => care.netFish(), report);
  net.title = '金框亮起时收网';
  net.onclick = () => pond.net();
  net.onkeydown = e => { if (e.repeat) e.preventDefault(); };
  canvas.onclick = () => pond.net();
  const tasks = [
    ['pat', '摸头'], ['tease', '逗蝴蝶', '20秒'], ['hunt', '抓老鼠', '10秒'],
    ['fur', '毛团换鱼'], ['trip', '出门', '10分钟'], ['focus', '专注', '25分钟'],
  ].map(([key, title, time = '']) => {
    const info = make('small'), gain = make('strong');
    const btn = make('button', {className:'job'},
      make('span', {className:'job-icon'}, jobIcons[key]), make('b', {textContent: title}),
      make('span', {className:'job-time', textContent: time}), info, gain);
    btn.dataset.job = key;
    btn.onclick = () => { const msg = act(key); if (msg) report(msg); update(); };
    q('.jobs').append(btn);
    return { key, info, gain, btn, title, time };
  });
  function jobs(s, remaining) {
    const { DAILY, FUR, TRIP } = care;
    const left = remaining.pond;
    label(q('.pond-title span'), left ? `剩${left}次` : '');
    label(net, left ? `收网  +${DAILY.pond.fish}` : '已捞完');
    net.disabled = !left;
    canvas.toggleAttribute('data-empty', !left);
    pond.enable(left > 0);
    const trips = care.tripsLeft(), more = !remaining.pat && remaining.fur > 0;
    const huntMax = Math.min(remaining.hunt, care.PRIZE.most);
    const rows = {
      pat: more ? [`再摸${Math.max(1, FUR.pats-s.pats)}次`, '1团', true] : ['剩1次', DAILY.pat.fish, remaining.pat],
      tease: [`剩${remaining.tease}次`, DAILY.tease.fish, remaining.tease],
      hunt: [`剩${remaining.hunt}条`, huntMax > 1 ? '1~' + huntMax : 1, remaining.hunt],
      fur: [s.fur < FUR.swap ? `缺${FUR.swap-s.fur}团` : `有${s.fur}团`, 1, s.fur >= FUR.swap],
      trip: [`剩${trips}次`, `${TRIP.min}~${TRIP.max}`, trips],
      focus: [`剩${remaining.focus}次`, 2, remaining.focus],
    };
    const busy = s.out ? '外出中' : s.focus ? '专注中' : s.busy;
    for (const { key, info, gain, btn, title, time } of tasks) {
      const [text, n, count] = rows[key];
      const done = key !== 'fur' && !count;
      const hungry = key === 'trip' && s.full < TRIP.need;
      const blocked = key !== 'fur' && (busy || hungry);
      label(info, done ? '' : hungry ? '先喂食' : text);
      label(gain, done ? '✓' : '+' + n);
      btn.disabled = !count || !!blocked;
      const detail = key === 'fur' ? `${FUR.swap}团换1条` : key === 'pat' && more ? '获得1个毛团' : `奖励${n}条小鱼干`;
      const desc = done ? '今日已完成' : [info.textContent, blocked && busy, detail].filter(Boolean).join('，');
      btn.setAttribute('aria-label', [title, time, desc].filter(Boolean).join('，'));
      btn.title = done ? '今日已完成' : key === 'fur' ? detail : '';
    }
    return busy;
  }
  function food(s) {
    const f = selected;
    for (const { key, row, preview, plus } of effects) {
      const value = Math.round(s[key]), inc = f.gain[key] || 0;
      const after = Math.min(key === 'bond' ? Infinity : 100, value + inc);
      label(preview, after === value ? String(value) : value + ' → ' + after);
      label(plus, !inc ? '—' : after === value ? '已满' : '+' + (after - value));
      row.title = inc > after - value ? '最多增加 ' + inc + '，上限 100' : '';
    }
    short = s.fish < f.price;
    const reason = s.out ? '外出中' : s.busy || (!f.treat && s.full > 95 ? '已吃饱' : '');
    pay.disabled = !!reason;
    const caption = reason || (short ? `差 ${f.price-s.fish} 条 · 去赚鱼` : `喂食 · ${f.price} 条`);
    label(pay, caption);
    pay.classList.toggle('need', !reason && short);
  }
  pay.onclick = () => {
    if (short) return open('earn');
    const msg = serve(selected);
    if (msg) report(msg);
    update();
  };
  function update() {
    if (!el.isConnected || el.closest('[hidden]')) { pond.enable(false); return; }
    const s = state(), remaining = care.remaining();
    label(wallet.querySelector('b'), String(s.fish));
    wallet.title = `陪伴每30分钟送1条，今日剩${remaining.stay}条`;
    activity = earn ? jobs(s, remaining) : '';
    if (!earn) food(s);
    if (!timer) label(status, activity);
  }
  const tabs = [...el.querySelectorAll('[data-page]')];
  function open(view) {
    earn = view === 'earn'; report();
    q('.shop-food').hidden = earn; q('.shop-earn').hidden = !earn;
    tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.page === view));
    q('.shop-pages').scrollTop = 0;
    if (!earn) pond.enable(false);
    update();
  }
  for (const b of tabs) b.onclick = () => open(b.dataset.page);
  select(selected); open('food');
  return { el, update, open, report };
};
