// 只搬运基米的养成、家具、位置和专注时间，不读取便签或同源的其他数据。
window.JimiSave = (() => {
  const keys = ['care', 'home', 'spot', 'focus'], furniture = ['bed', 'box', 'ball'];
  const invalid = () => { throw new Error('存档格式不正确'); };
  const number = (x, max = Number.MAX_SAFE_INTEGER, whole = false) => {
    if (!Number.isFinite(x) || x < 0 || x > max || (whole && !Number.isSafeInteger(x))) invalid();
    return x;
  };
  function check(data) {
    if (data?.format !== 'jimi-pet' || data.version !== 1 || !data.care) invalid();
    const { care: s, spot, home } = data;
    const care = {full: number(s.full, 100), mood: number(s.mood, 100), t: number(s.t),
      bond: number(s.bond), fish: number(s.fish, 1e9, true), own: {}, bonus: {}, keep: []};
    for (const k of ['empty', 'trip', 'won', 'best', 'trips', 'streak', 'fur', 'pats', 'stay',
                     'stayed', 'shed', 'full12', 'focused', 'gave', 'order']) {
      care[k] = number(s[k] ?? 0, k === 'order' ? 100 : Number.MAX_SAFE_INTEGER, true);
    }
    for (const k of ['day','wonDay','tripDay','petDay']) {
      if (typeof s[k] === 'string' && s[k].length < 40) care[k] = s[k];
    }
    for (const k of ['pat','tease','pond']) care.bonus[k] = number(s.bonus?.[k] ?? 0, 100, true);
    const known = new Set(window.JIMI_THINGS.keep.map(t => t.key));
    if (Array.isArray(s.keep)) care.keep = [...new Set(s.keep.filter(k => known.has(k)))];
    const room = {on: {}, at: {}, sound: home?.sound === true};
    for (const k of furniture) {
      if (s.own?.[k] === 1 || s.own?.[k] === true) care.own[k] = 1;
      if (care.own[k] && home?.on?.[k] === true) room.on[k] = true;
      if (home?.at?.[k] != null) room.at[k] = number(home.at[k], 1);
    }
    return {format: 'jimi-pet', version: 1, care, home: room,
      spot: spot ? { x: number(spot.x, 1), up: number(spot.up, 1e5) } : null,
      focus: number(data.focus || 0)};
  }
  function dump() {
    const data = {format: 'jimi-pet', version: 1};
    for (const k of keys) data[k] = JSON.parse(localStorage.getItem('jimi-' + k) || 'null');
    return JSON.stringify(check(data), null, 2);
  }
  function parse(text) {
    if (typeof text !== 'string' || text.length > 65536) invalid();
    return check(JSON.parse(text.replace(/^\uFEFF/, '')));
  }
  function restore(data) {
    const next = check(data), old = keys.map(k => localStorage.getItem('jimi-' + k));
    try {
      keys.forEach(k => localStorage.setItem('jimi-' + k, JSON.stringify(next[k])));
    } catch (e) {
      keys.forEach((k, i) => old[i] == null ? localStorage.removeItem('jimi-' + k)
        : localStorage.setItem('jimi-' + k, old[i]));
      throw e;
    }
  }
  function download() {
    try {
      const a = document.createElement('a');
      a.download = '基米存档.json';
      a.href = URL.createObjectURL(new Blob([dump()], {type: 'application/json'}));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch { alert('存档导出失败，请检查浏览器存储权限。'); }
  }
  function upload() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 65536) invalid();
        const data = parse(await file.text());
        if (!confirm('用这份存档（' + data.care.fish + ' 条小鱼干）覆盖本地进度？')) return;
        restore(data);
        location.reload();
      } catch { alert('无法导入，请选择有效的基米存档。'); }
    };
    input.click();
  }
  return {dump, parse, restore, download, upload};
})();
