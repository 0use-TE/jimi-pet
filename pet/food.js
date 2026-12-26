// 能买来喂基米的吃的。用小鱼干买，点一下就喂。图是一格一格写在这里的。
window.JIMI_FOODS = (() => {
  const INK = { K: '#17121a', W: '#fdf4e6', G: '#b9b4bb', D: '#8a8490', R: '#a8453f', Y: '#f2c14e', O: '#c98a2b', P: '#eaa79b', Q: '#c97f74', H: '#6d9b72', L: '#9cc19c', B: '#4c7d5e', M: '#c7a98f', T: '#a58a74', C: '#e1c9b3' };
  const ART = {
    rice: '.......KKK.KKK......|.....KKWWWKYYKKK....|...KKWWCWWKYYOKWK...|..KYYKWWWCCKKWWWWK..|.KKYOKWCWWKHHKWWCKK.|KWWKKWWWWCWLHKCCWWWK|KCCCCCCCCCCCCCCCCCCK|.KKKKKKKKKKKKKKKKKK.|.KBBHHHHHHHHHHHLLBK.|..KBHHHWHWWHWHLLBK..|..KBHHHHHWWWHHHHBK..|...KBBHHHWWWHHHBK...|....KKBBBBBBBBKK....|......KDDDDDDK......|......KKKKKKKK......',
    cube: '......KKKKKK......|.....KPPPPPPK.....|.....KPWPPPPK.....|.....KPPPPPQK.....|.....KPPPPQQK.....|..KKKKKKKKKKKKKK..|.KPPPPPPKKPPPPPPK.|.KPWPPPPKKPWPPPPK.|.KPPPPPQKKPPPPPQK.|.KPPPPQQKKPPPPQQK.|..KKKKKK..KKKKKK..',
    strip: '...................KKK..|.KKKKKKKKKKKKKKKKKKPPK.|KWKYYYYYYYYYYYYYYYYKPPPK|KWKYYYYWWWWYWYYYYYYYKPPK|KWKYYYWKWWWWWYYYYYYYKPK.|KWKYYYYWWWWYWYYYYYYKKK..|KWKOOOOOOOOOOOOOOOOK....|.KKKKKKKKKKKKKKKKKK.....',
    can: '...KKKKKKKKKKKK...|.KKPQPPPQPPPPQPKK.|KGPPPPQPPPQPPPPPGK|KGGGGGGGGGGGGGGGGK|KKKKKKKKKKKKKKKKKK|KRRRRRRRRRRRRRRRRK|KRRRRWWWWWRRWRRRRK|KRRRWKWWWWWWWRRRRK|KRRRRWWWWWRRWRRRRK|KRRRRRRRRRRRRRRRRK|KDGGGGGGGGGGGGGGDK|.KKKKKKKKKKKKKKKK.',
    fur: '...K..KK..K...|..KMKKMMKKMK..|.KKMMCMMMMMKK.|.KMMCCMMTMMMK.|KMMCMMMTTMMMMK|.KMMMTTMMMMMK.|KMMMTMMMCCMMMK|.KKMMMMCCMMKK.|..KMMTMMMMMK..|..KMKKMMKKMK..|...K..KK..K...',
    nip: '.......KK.......|......KLHK......|.....KLLHHK.....|..KK.KLLHHK.KK..|.KLHKKLLHHKKLHK.|.KLLHHKLHKLLHHK.|..KLLHHKKLLHHK..|...KKHHBBHHKK...|.KKKKKBBBBKKKKK.|KLLLHHKBBKLLHHHK|.KKHHHKBBKHHHKK.|...KKKKBBKKKK...|......KBBK......|.......KK.......',
  };
  const pic = k => { const rows = ART[k].split('|'), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = rows[0].length; c.height = rows.length;
    rows.forEach((r, y) => [...r].forEach((p, x) => { if (INK[p]) { g.fillStyle = INK[p]; g.fillRect(x, y, 1, 1); } })); return c; };
  window.JIMI_FUR = () => pic('fur');
  // price：几条小鱼干；treat：吃饱了也肯吃；steps：吃的时候换哪些表情；wild：吃完疯跑几趟
  return [
    { key: 'cube', name: '冻干', price: 2, gain: { full: 15, mood: 15, bond: 1 }, steps: [['chew', 2600], ['lick', 700], ['happy', 1500]] },
    { key: 'strip', name: '猫条', price: 3, treat: true, gain: { full: 5, mood: 25, bond: 5 }, steps: [['lick', 900], ['bleh', 700], ['lick', 900], ['bleh', 700], ['heart', 2000]] },
    { key: 'rice', name: '鸡肉饭', price: 3, gain: { full: 60, mood: 12, bond: 4 }, steps: [['big', 700], ['chew', 2200], ['lick', 800], ['happy', 1500]] },
    { key: 'nip', name: '猫薄荷', price: 4, treat: true, wild: true, gain: { mood: 40, bond: 1 }, steps: [['big', 700], ['dizzy', 2000], ['laugh', 1200]] },
    { key: 'can', name: '罐头', price: 5, gain: { full: 100, mood: 15, bond: 3 }, steps: [['excited', 900], ['chew', 3000], ['lick', 900], ['star', 1800]] },
  ].map(f => { const c = pic(f.key); return { ...f, icon: () => pic(f.key), src: c.toDataURL(), w: c.width, h: c.height }; });
})();
