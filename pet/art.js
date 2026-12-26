// 共用的像素图标与表情预览，主桌面和独立小铺共用。
window.createPetArt = function () {
  const S = window.JIMI_SPRITES;
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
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
  const fishIcon = () => { const i = make('img', { src: S.fish.src, alt: '小鱼干' }); i.style.width = '32px'; return i; };

  function shopArt(mouse) {
    const jobIcons = {
      pat: icon('cat'), tease: make('img', { src: S.toy.src, alt: '' }), hunt: mouse,
      fur: JIMI_FUR(), trip: icon('bag'), focus: icon('clock'),
    };
    return { make, fishIcon, facePic, jobIcons };
  }
  return { make, icon, facePic, fishIcon, shopArt };
};
