// 在 16×16 的网格画托盘图标，沿用小铺的调色板。
const palette = {
  K:'#2b2025', B:'#835338', W:'#fffcf2', C:'#f0cc99', Y:'#ffce59', O:'#dc853d',
  R:'#d85546', D:'#9e3e34', P:'#f1968b', S:'#87c6db', A:'#4a7797', G:'#72aa78', L:'#396751',
};
const art = {
  recall: [
    '.....KK..KK.....','....KPPKKPPK....','....KPPKKPPK....','..KKKPRKKRPKKK..',
    '.KPPKKK..KKKPPK.','.KPPK......KPPK.','.KPRK.KKKK.KRPK.','..KK.KPPPPK.KK..',
    '....KPPPPPPK....','...KPPWWPPPPK...','..KPPWPPPPPPPK..','..KPPPPPPPPPRK..',
    '..KRPPRKKRPPRK..','...KRRK..KRRK...','....KK....KK....','................',
  ],
  toggle: [
    '................','................','................','.....KKKKKK.....',
    '...KKWWWWWWKK...','..KWWWAAAAWWWK..','.KWWWAWWKKAWWWK.',
    'KWWWWAWKKKAWWWWK','KWWWWAKKKKAWWWWK','.KWWWAKKKKAWWWK.',
    '..KWWWAAAAWWWK..','...KKWWWWWWKK...','.....KKKKKK.....',
  ],
  hide: [
    '................','................','................','................',
    '................','.KK..........KK.','..KK........KK..','...KK......KK...',
    '....KKKKKKKK....','...KK.KKKK.KK...','..KK..K..K..KK..','......K..K......',
  ],
  screen: [
    '................','.KKKKKKKKKKKKKK.','KWWWWWWWWWWWWWWK','KWAAAAAAAAAAAAWK',
    'KWASSSSSSWSSSAWK','KWASSSSSSSWSSAWK','KWASSSSSSSSSSAWK','KWASSSSSSSSSSAWK',
    'KWAAAAAAAAAAAAWK','KWWWWWWWWWWWYGWK','.KKKKKKKKKKKKKK.','......KCCK......',
    '......KCCK......','....KKKWWKKK....','....KKKKKKKK....',
  ],
  top: [
    '................','.....KKKKKK.....','....KPPPRRRK....','....KPRRRRRK....',
    '.....KRRRDK.....','.....KRRRDK.....','....KRRRRRDK....','...KPRRRRRRDK...',
    '..KPRRRRRRRRDK..','..KDDDDDDDDDDK..','...KKKKKKKKKK...','.......KK.......',
    '.......KK.......','.......KK.......','.......K........',
  ],
  pass: [
    '.K..............','.KK....OO.......','.KWK...OO..OO...','.KWWK......OO...',
    '.KWWWK..........','.KWWWWK.....OOO.','.KWWWWWK........','.KWWWWWWK.......',
    '.KWWWWWWWK......','.KWWWWKKKKK.....','.KWWKWWK........','.KWKKWWK........',
    '.KK..KWWK.......','.K...KWWK.......','......KK........',
  ],
  auto: [
    '.......OO.......','.......OO.......','..OO........OO..','...O..BBBB..O...',
    '....BBYYYYBB....','...BYYWWYYYYB...','...BYWYYYYYYB...','OOBYYWYYYYYYYBOO',
    '..BYYYYYYYYYYB..','...BYYYYYYYYB...','LLLLLLLLLLLLLLLL','LGGGGGGGGGGGGGGL',
    'LLLLLLLLLLLLLLLL','................',
  ],
  import: [
    '......KKKK......','......KSSK......','......KSSK......','......KSSK......',
    '...KKKKSSKKKK...','....KSSSSSSK....','.....KSSSSK.....','......KAAK......',
    '.KK....KK....KK.','.KYK........KYK.','.KYKKKKKKKKKKYK.','.KYYYYYYYYYYYYK.',
    '.KOOOOOOOOOOOOK.','..KKKKKKKKKKKK..',
  ],
  export: [
    '.......KK.......','......KYYK......','.....KYYYYK.....','....KYYYYYYK....',
    '...KKKKYYKKKK...','......KYYK......','......KYYK......','......KOOK......',
    '.KK...KKKK...KK.','.KSK........KSK.','.KSKKKKKKKKKKSK.','.KSSSSSSSSSSSSK.',
    '.KAAAAAAAAAAAAK.','..KKKKKKKKKKKK..',
  ],
  quit: [
    '................','.......DD.......','.......DD.......','...DD..DD..DD...',
    '..DR...DD...RD..','.DRR...DD...RRD.','.DR....DD....RD.','.DR....DD....RD.',
    '.DR..........RD.','.DR..........RD.','.DRR........RRD.','..DRR......RRD..',
    '...DRRRRRRRRD...','....DDDDDDDD....',
  ],
};

export function trayIcon(key) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d');
  art[key].forEach((row,y) => [...row].forEach((p,x) => {
    if (!palette[p]) return;
    g.fillStyle = palette[p];
    g.fillRect(x,y,1,1);
  }));
  return canvas;
}
