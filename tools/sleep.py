#!/usr/bin/env python3
"""蜷成一团睡觉的图：头、背上的花纹和尾巴都取自站姿原图，摆成新的姿势。

身体是一个毛边椭圆，头歪着放在前面，尾巴沿着一条弧线绕到前面。
结果存成 art/sleep.png：横着 4 格，背和头一格比一格高，来回播放就是呼吸。

用法：python3 tools/sleep.py        需要 numpy、pillow 和 scipy，做完再运行 tools/pack.py
"""
import math
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
import anim
import run
from anim import F, REPO

BREATH = [(0, 0), (1, 0), (2, 1), (3, 1)]         # 每一格背和头各抬高多少
CELL = (12, 26, 12, 4)                            # 和 anim.stage('body') 一样大的格子
FACE = [(100, 128), (112, 140), (128, 150), (150, 156), (170, 156), (188, 146), (200, 128), (212, 104)]   # 头剪到哪里
ALONG = [(56, 130), (38, 108), (37, 86), (44, 64), (43, 42), (38, 20), (36, 8)]                            # 原图里尾巴的中线
CURL = [(23, 136), (29, 162), (56, 178), (98, 181), (138, 180), (172, 172), (192, 158)]                    # 绕到前面以后的中线
TUFT = np.concatenate([np.linspace(0, h, n, endpoint=False) for n, h in ((9, 3.4), (6, 2), (12, 4.2), (7, 2.6), (10, 3.2), (5, 1.8), (13, 4))])

def tuft(u): return TUFT[np.asarray(u).astype(int) % len(TUFT)]              # 长短不一的毛簇
def nearest(ok): return nd.distance_transform_edt(~ok, return_distances=False, return_indices=True)
def cell(x, y): return np.clip(np.floor(y + .5).astype(int) - F.OY, 0, F.HH - 1), np.clip(np.floor(x + .5).astype(int) - F.OX, 0, F.WW - 1)
def outline(g, w=2): m = g[..., 3] > 0; g = g.copy(); g[F.Face.grow(m & ~run.isdark(g), w) & ~m] = run.BLACK; return g


def body():
    X, Y, S = run.X, run.Y, run.SRC; a = S[..., 3] > 0; dark = a & run.isdark(S); r = 72
    m = np.hypot((X - 100) / 78, (Y - 152) / 66) <= 1 - tuft((np.arctan2(Y - 152, X - 100) + math.pi) * r) / r
    fur = a & ~dark & ~run.flood((40, 60), a & ~dark) & (X < np.interp(Y, [84, 92, 112, 122, 134, 148, 170], [100, 99, 99, 111, 127, 137, 140])) & (X > 42) & (Y > 88) & (Y < 168)
    near = nearest(nd.binary_erosion(fur, iterations=2)); i, j = cell((X - 112) / 1.62 + 98, (Y - 152) / 1.3 + 147); m &= Y <= 178
    g = np.zeros_like(S); g[m] = S[near[0][i[m], j[m]], near[1][i[m], j[m]]]; return outline(g, 3)

def head(dx=-8, dy=38, deg=11):
    """歪头。眼睛和嘴的细线转了会断，所以先擦掉，转好再按新位置画。"""
    X, Y = run.X, run.Y; g = run.SRC.copy(); a = g[..., 3] > 0; y0, x0 = 12 - F.OY, 92 - F.OX; sub = g[y0:y0 + 128, x0:x0 + 132]
    shut = np.array(Image.open(REPO / 'faces/sleep.png')); new = (shut != np.array(Image.open(REPO / 'art/head.png'))).any(-1); sub[new] = shut[new]
    fx, fy = np.meshgrid(np.arange(92, 224), np.arange(12, 140))
    ink = run.isdark(sub) & (sub[..., 3] > 0) & ((fy > 72) & (fy < 98) & (fx > 138) & (fx < 200) & (abs(fx - 169.5) >= 8) | (fy >= 98) & (fy < 116) & (fx > 155) & (fx < 184))
    q = nearest(~ink); sub[...] = sub[q[0], q[1]]
    z = np.array([0, 1, 3, 2, 0, 1, 2, 4, 2, 1, 0]); left = np.interp(Y, [20, 84, 92, 112, 122, 134, 148], [112, 105, 104, 104, 112, 122, 132]) + z[Y % 11] * .7
    dark = a & run.isdark(run.SRC); m = a & (X >= left) & (Y <= np.interp(X, *zip(*FACE)) + z[X % 11]) & ~(dark & (Y > 108) & run.grow8(~a, 2))
    o = run.Part(g, m, (169, 112)).draw((169 + dx, 112 + dy), deg); c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    def pen(pts, w): o[F.Face.pen([(169 + dx + (x - 169) * c - (y - 112) * s, 112 + dy + (x - 169) * s + (y - 112) * c) for x, y in pts], w)] = run.BLACK
    for x in (152, 186): pen([(x + 9 * math.cos(v), 84 + 5 * math.sin(v)) for v in np.linspace(math.pi * .96, math.pi * .04, 16)], 2)
    pen([(169, 97), (169, 103)], 2); pen([(163, 107), (166, 104), (169, 103)], 1); pen([(169, 103), (172, 104), (175, 107)], 1); return o

def curve(pts, n=500):
    p = np.array(pts, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; c = CubicSpline(t, p); s = np.linspace(0, t[-1], n); d = c(s, 1); return c(s), d / np.hypot(*d.T)[:, None], t[-1]

def tail():
    """每个格子先算出“离尾巴根多远、离中线多远”，再到原图的尾巴上取同一个位置的毛。"""
    X, Y, S = run.X, run.Y, run.SRC; a = S[..., 3] > 0; fur = a & ~run.isdark(S); src = run.flood((40, 60), fur); src |= F.Face.grow(src, 2) & fur & (X < 60)
    q, d, L = curve(CURL); p, e, _ = curve(ALONG); i = cKDTree(q).query(np.c_[X.ravel(), Y.ravel()])[1].reshape(X.shape)
    dx, dy = X - q[i, 0], Y - q[i, 1]; off = dy * d[i, 0] - dx * d[i, 1]; u = i / (len(q) - 1) * L + dx * d[i, 0] + dy * d[i, 1]
    half = np.interp(u / L, [0, .05, .12, .22, .45, .72], [1, 5, 11, 16, 20, 21]) * np.sqrt(np.clip(1 - (np.clip(u / L - .72, 0, None) / .3) ** 2, 0, 1))   # 根部细、中间粗、尖上收圆
    m = (abs(off) <= half - tuft(400 - u + np.where(off > 0, 17, 0)) * .95) & (u >= 0) & (half > 1)
    v = np.clip(-off / 21 * 25, -24, 24); j = (np.clip(u / L, 0, .97) * (len(p) - 1)).astype(int); r, c = cell(p[j, 0] - e[j, 1] * v, p[j, 1] + e[j, 0] * v)
    near = nearest(nd.binary_erosion(src)); g = np.zeros_like(S); g[m] = S[near[0][r[m], c[m]], near[1][r[m], c[m]]]; return g


def build():
    run.PAD = (60, 40, 60, 20); run.setup(); f = anim.Cat(); B, H, T = body(), head(), tail(); mt = T[..., 3] > 0; out = []
    for up, nod in BREATH:
        g = f.pull(0, -up, B); h = f.pull(0, -nod, H); m = h[..., 3] > 0; g[m] = h[m]; g = outline(g)
        g[F.Face.grow(mt, 2) & ~mt] = run.BLACK; g[mt] = T[mt]; g = outline(g); anim.seal(g); anim.pinholes(g); run.crumbs(g); out.append(g)
    low = 198 - F.OY - np.nonzero(out[0][..., 3])[0].max(); l, t, r, b = CELL; y, x = 5 - t - F.OY, 1 - l - F.OX; h, w = anim.STAND.shape[0] + t + b, anim.STAND.shape[1] + l + r
    out = [f.pull(0, low, g) for g in out]; cut = [g[y:y + h, x:x + w] for g in out]                    # 底边落在脚底那一行
    assert all((a[..., 3] > 0).sum() == (c[..., 3] > 0).sum() for a, c in zip(out, cut)); return np.concatenate(cut, 1)


if __name__ == '__main__':
    g = build(); g[g[..., 3] == 0] = 0; Image.fromarray(g).save(REPO / 'art/sleep.png', optimize=True); print(g.shape)
