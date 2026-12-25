#!/usr/bin/env python3
"""把 6 个全身动画打包给桌宠用：每个动作一张 PNG（一行 8 帧），外加清单 pet/sprites.js。

用法：python3 tools/pack.py        需要 numpy 和 pillow
"""
import json
import numpy as np
from PIL import Image
import anim
from anim import EL, ER, REPO, tau

COLS = 8
anim.LIFT = 0


def doze():
    """打瞌睡拆成三段：0~19 睡着，20~39 循环着睡，40~53 惊醒。"""
    D = [(0, 'd')] * 4 + [(1, 'd')] + [(h, 's') for h in range(1, 8)] + [(h, 's') for h in (8, 8, 7, 7)] * 7
    D += [(2, 'o'), (-3, 'o'), (-2, 'o')] + [(0, 'l')] * 4 + [(0, 'r')] * 4 + [(0, 'n')] * 3
    for i, (h, e) in enumerate(D):
        f = anim.new()
        if e == 'd': f.eyes(0, 2.4); f.lids(.5, -.16)
        elif e == 's': f.shut()
        elif e == 'o': f.ball(EL, (2.3, 3), (0, 0), 1); f.ball(ER, (2.3, 3), (0, 0), 1)
        elif e in 'lr': f.eyes(-3.6 if e == 'l' else 3.6, 0)
        f.head(0, h); f.tail(4 if e in 'ds' else 7, (i / 20 if i < 40 else (i - 40) / 14) * tau)
        if e == 's' and i > 9: f.zz((i - 10) / 20 % 1, 156, 38 + h, i < 20)
        yield f, 100


def frames(key):
    if key != 'doze': return anim.render(key)
    anim.stage('body'); out = []
    for f, ms in doze(): anim.seal(f.g); anim.pinholes(f.g); out.append((f.g.copy(), ms))
    return out


def job(key):
    fr = frames(key); h, w = fr[0][0].shape[:2]; rows = -(-len(fr) // COLS); S = np.zeros((rows * h, COLS * w, 4), 'uint8')
    for i, (g, _) in enumerate(fr): S[i // COLS * h:(i // COLS + 1) * h, i % COLS * w:(i % COLS + 1) * w] = g
    S[S[..., 3] == 0] = 0; code = S[..., 0].astype(int) << 16 | S[..., 1].astype(int) << 8 | S[..., 2]; code[S[..., 3] == 0] = -1
    cols, idx = np.unique(code, return_inverse=True); assert cols[0] == -1 and len(cols) <= 256   # 0 号是透明
    im = Image.fromarray(idx.reshape(code.shape).astype('uint8'), 'P'); im.putpalette([v for c in cols for v in ((0, 0, 0) if c < 0 else (int(c) >> 16, int(c) >> 8 & 255, int(c) & 255))])
    im.save(REPO / f'pet/sprites/{key}.png', transparency=0, optimize=True)
    assert (np.array(Image.open(REPO / f'pet/sprites/{key}.png').convert('RGBA')) == S).all(), key   # 压缩后必须一格不差
    return key, dict(src=f'sprites/{key}.png', n=len(fr), ms=fr[0][1]), (w, h)


if __name__ == '__main__':
    import multiprocessing as mp
    (REPO / 'pet/sprites').mkdir(parents=True, exist_ok=True)
    with mp.get_context('fork').Pool(6) as p: R = p.map(job, ['idle', 'walk', 'hop', 'butterfly', 'doze', 'arch'], 1)
    w, h = R[0][2]; data = dict(w=w, h=h, cols=COLS, anims={k: a for k, a, _ in R})
    (REPO / 'pet/sprites.js').write_text('// tools/pack.py 生成，不要手改\nwindow.JIMI_SPRITES = ' + json.dumps(data, indent=1) + ';\n')
    print(data)
