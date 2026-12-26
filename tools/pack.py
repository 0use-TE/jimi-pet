#!/usr/bin/env python3
"""打包桌宠用的图：每个动作一张 PNG（一行 8 帧），36 个表情一张，外加清单 pet/sprites.js。

用法：python tools/pack.py          打包全部动作，需要 numpy、pillow 和 scipy
      python tools/pack.py --runs   重画并打包两种跑法
      python tools/pack.py --held   重画并打包拎起、悬空和落地动作
"""
import argparse
import json
import math
import numpy as np
from PIL import Image
import anim
import held
import pounce
import run
from anim import EL, ER, REPO, tau

COLS = 8
MANIFEST = REPO / 'pet/sprites.js'
PREFIX = '// tools/pack.py 生成，不要手改\nwindow.JIMI_SPRITES = '
anim.LIFT = 0


def doze():
    """打瞌睡分三段：0~11 站着犯困；12~45 蜷成一团，其中 14~45 循环呼吸；46~59 惊醒站起来。"""
    curl = np.split(np.pad(np.array(Image.open(REPO / 'art/sleep.png').convert('RGBA')), ((anim.LEG, 0), (0, 0), (0, 0))), 4, 1); breath = lambda i: round(1.5 - 1.5 * math.cos(i / 32 * tau))
    D = [(0, 'd')] * 4 + [(1, 'd')] + [(h, 's') for h in range(1, 8)] + [(2, 'z'), (1, 'z')] + [(breath(i), 'z') for i in range(32)]
    D += [(2, 'o'), (-3, 'o'), (-2, 'o')] + [(0, 'l')] * 4 + [(0, 'r')] * 4 + [(0, 'n')] * 3
    for i, (h, e) in enumerate(D):
        f = anim.new()
        if e == 'z':
            f.lie = True; f.g[:] = curl[h]
            for k in (0, .5) if i >= 14 else ():      # 两个 Z 交替往上飘，猫是缩小显示的，字要大一点才看得清
                u = ((i - 14) / 32 + k) % 1
                if u < .88: f.glyph(f.Z, round(162 + 20 * u), round(68 - 46 * u), 'SHINE', 3 if u > .3 else 2, 2)
            yield f, 100; continue
        if e == 'd': f.eyes(0, 2.4); f.lids(.5, -.16)
        elif e == 's': f.shut()
        elif e == 'o': f.ball(EL, (2.3, 3), (0, 0), 1); f.ball(ER, (2.3, 3), (0, 0), 1)
        elif e in 'lr': f.eyes(-3.6 if e == 'l' else 3.6, 0)
        f.head(0, h); f.tail(4 if e in 'ds' else 7, (i / 20 if i < 12 else (i - 46) / 14) * tau)
        yield f, 100


def calm_shift(i): b = (1 - math.cos(i / 40 * tau * 2)) / 2; return int(anim.rnd(1.2 * b)) + int(anim.rnd(1.4 * b))

def calm():
    """和发呆一样呼吸、摇尾巴，但不眨眼不抖耳朵，表情贴在它上面。"""
    for i in range(40):
        b = (1 - math.cos(i / 40 * tau * 2)) / 2; f = anim.new(); f.head(0, anim.rnd(1.2 * b)); f.tail(7, i / 40 * tau)
        f.squash(anim.rnd(1.4 * b), ((122, 162),)); yield f, 90


BOX = (76, -10, 231, 134)                         # 表情贴片在全身坐标里的范围
def faces():
    """每个表情只留下和原图不同的像素。桌宠身上不要腮红。"""
    anim.stage('body'); F = anim.F; blush = F.Face.blush; F.Face.blush = lambda *a, **k: None
    x0, y0, x1, y1 = BOX; w, h = x1 - x0, y1 - y0; S = np.zeros((-(-len(F.F) // COLS) * h, COLS * w, 4), 'uint8'); base = F.HEAD
    for i, (_k, _n, _g, fn) in enumerate(F.F):
        f = anim.new(); fn(f); g = f.g.copy(); d = (g != base).any(-1); g[~d] = 0
        cut = g[y0 - F.OY:y1 - F.OY, x0 - F.OX:x1 - F.OX]; assert (cut[..., 3] > 0).sum() == d.sum(), _k
        S[i // COLS * h:(i // COLS + 1) * h, i % COLS * w:(i % COLS + 1) * w] = cut
    F.Face.blush = blush; save(S, 'faces')
    f = anim.new(); f.g[:] = 0; m = f.ell(166, 107, 15, 5.4); t = f.poly([(177, 105), (184, 105), (192, 99), (189, 107), (192, 115), (184, 109), (177, 109)])
    f.blob(m | t, 'FISH', 2); f.put(m & (F.YY < 105), 'TEAR_LT'); f.put(m & (F.YY > 109), 'FISH_DK'); f.put(t & ~m & (F.XX > 185) & (F.YY > 109), 'FISH_DK'); f.put(f.box(156, 105, 158, 107), 'K')
    f.put(f.pen([(162, 103), (163, 107), (162, 111)], 1) | f.pen([(170, 103), (170, 111)], 1) | f.pen([(175, 104), (175, 110)], 1), 'FISH_DK')
    ys, xs = np.nonzero(f.g[..., 3]); c = f.g[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; save(c, 'fish')
    toy = []
    for op in (0, 1): f = anim.new(); f.g[:] = 0; anim.butterfly(f, 160, 40, op); toy.append(f.g[32 - F.OY:48 - F.OY, 148 - F.OX:173 - F.OX])
    save(np.concatenate(toy, 1), 'toy')
    return dict(src='sprites/faces.png', w=w, h=h, x=x0 - F.OX, y=y0 - F.OY - anim.LEG, dy=[calm_shift(i) for i in range(40)],
                list=[dict(key=k, name=n, group=g) for k, n, g, _ in F.F]), dict(src='sprites/fish.png', w=c.shape[1], h=c.shape[0]), dict(src='sprites/toy.png', w=25, h=16)


def frames(key):
    if key == 'calm':
        anim.stage('body'); out = []
        for f, ms in calm(): anim.seal(f.g); anim.pinholes(f.g); out.append((anim.taller(f.g), ms))
        return out
    if key != 'doze': return [(anim.taller(g), ms) for g, ms in anim.render(key)]
    anim.stage('body'); out = []
    for f, ms in doze(): anim.seal(f.g); anim.pinholes(f.g); out.append((f.g.copy() if getattr(f, 'lie', 0) else anim.taller(f.g), ms))
    return out


def save(S, key):
    S[S[..., 3] == 0] = 0; code = S[..., 0].astype(int) << 16 | S[..., 1].astype(int) << 8 | S[..., 2]; code[S[..., 3] == 0] = -1
    cols, idx = np.unique(code, return_inverse=True); assert cols[0] == -1 and len(cols) <= 256   # 0 号是透明
    im = Image.fromarray(idx.reshape(code.shape).astype('uint8'), 'P'); im.putpalette([v for c in cols for v in ((0, 0, 0) if c < 0 else (int(c) >> 16, int(c) >> 8 & 255, int(c) & 255))])
    im.save(REPO / f'pet/sprites/{key}.png', transparency=0, optimize=True)
    assert (np.array(Image.open(REPO / f'pet/sprites/{key}.png').convert('RGBA')) == S).all(), key   # 压缩后必须一格不差


def job(key):
    at = (0, 0)
    if key == 'run':
        g, at = run.frames()
        fr = [(f, run.MS) for f in g]
    elif key == 'pounce':
        g = np.split(np.array(Image.open(REPO / 'art/pounce.png').convert('RGBA')), pounce.N, 1)
        at = pounce.AT
        fr = [(f, pounce.MS) for f in g]
    elif key == 'held':
        g, at, actions = held.frames()
        fr = [(f, 40) for f in g]
    else: fr = frames(key)
    h, w = fr[0][0].shape[:2]; rows = -(-len(fr) // COLS); S = np.zeros((rows * h, COLS * w, 4), 'uint8')
    for i, (g, _) in enumerate(fr): S[i // COLS * h:(i // COLS + 1) * h, i % COLS * w:(i % COLS + 1) * w] = g
    save(S, key)
    big = dict(w=w, h=h, x=at[0], y=at[1]) if key in ('run', 'pounce', 'held') else {}
    if key == 'held':
        # 起落时脚底逐帧贴地，悬空循环用统一下沿，避免蹬腿时带动整只猫。
        extra = [max(0, int(np.nonzero(f[..., 3])[0].max()) + at[1] + 1 - 224) for f, _ in fr]
        n = actions[0]['first']
        big.update(actions=actions, extra=extra[:n], hang=max(extra[n:]))
    if key in ('run', 'pounce'):
        big['step'] = run.STEP if key == 'run' else pounce.STEP
    return key, dict(src=f'sprites/{key}.png', n=len(fr), ms=fr[0][1], **big), (w, h)


def pack_all():
    import multiprocessing as mp
    (REPO / 'pet/sprites').mkdir(parents=True, exist_ok=True)
    with mp.Pool(min(6, mp.cpu_count())) as p:
        R = p.map(job, ['idle', 'walk', 'run', 'pounce', 'hop', 'butterfly', 'doze', 'arch', 'calm', 'held'], 1)
    w, h = R[0][2]; data = dict(w=w, h=h, cols=COLS, anims={k: a for k, a, _ in R})
    data['anims']['walk']['step'] = 2                 # 每帧前进几格
    data['faces'], data['fish'], data['toy'] = faces()
    return data


def pack_selected(keys):
    """只更新选定的动作。"""
    data = json.loads(MANIFEST.read_text(encoding='utf-8').removeprefix(PREFIX).rstrip().removesuffix(';'))
    if data['cols'] != COLS:
        raise ValueError('精灵图列数已变化，请先完整打包')
    if 'pounce' in keys:
        pounce.build()
    for key in keys:
        _, data['anims'][key], _ = job(key)
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runs', action='store_true', help='只重画和打包小跑、扑跑')
    parser.add_argument('--held', action='store_true', help='只重画和打包拎起动作')
    args = parser.parse_args()
    keys = (['run', 'pounce'] if args.runs else []) + (['held'] if args.held else [])
    data = pack_selected(keys) if keys else pack_all()
    MANIFEST.write_text(PREFIX + json.dumps(data, ensure_ascii=False) + ';\n', encoding='utf-8', newline='\n')
    print(len(data['anims']), '个动作', len(data['faces']['list']), '个表情')
