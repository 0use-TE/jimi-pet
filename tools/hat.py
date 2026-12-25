"""圣诞帽：画帽子，再找出每个动作的每一格里头在哪，帽子就戴在哪。tools/pack.py 会调用。"""
import numpy as np
from PIL import Image, ImageDraw
from anim import REPO

BOX = (120, 0, 118, 80)                            # 帽子图在普通一格里的位置：左、上、宽、高（站着的时候）
STAND = (12, 26)                                   # 站姿原图放进一格里的偏移

def grow(m, n):
    for _ in range(n): p = np.pad(m, 1); m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m

def draw():
    x0, y0, w, h = BOX; C = dict(K=(15, 12, 19), R=(184, 62, 56), D=(140, 42, 44), L=(212, 96, 84), W=(253, 245, 231), S=(219, 194, 171))
    def mask(fn): im = Image.new('1', (w, h)); fn(ImageDraw.Draw(im)); return np.array(im)
    P = lambda pts: [(x - x0, y - y0) for x, y in pts]
    cone = mask(lambda d: d.polygon(P([(143, 62), (148, 44), (157, 28), (170, 19), (185, 18), (200, 25), (211, 38), (216, 50), (207, 52), (200, 44), (193, 41), (194, 50), (197, 62)]), 1))
    dark = cone & mask(lambda d: (d.polygon(P([(184, 34), (196, 38), (205, 48), (207, 53), (196, 46), (193, 41), (195, 64), (184, 64)]), 1)))
    lite = cone & mask(lambda d: d.polygon(P([(150, 58), (154, 44), (162, 32), (172, 25), (176, 26), (166, 36), (160, 48), (158, 60)]), 1))
    brim = mask(lambda d: [d.ellipse([a - x0 - 8, b - y0 - 7, a - x0 + 8, b - y0 + 7], 1) for a, b in ((144, 66), (153, 63), (163, 61), (173, 61), (183, 62), (192, 64), (199, 67))])
    low = brim & ~mask(lambda d: [d.ellipse([a - x0 - 8, b - y0 - 11, a - x0 + 8, b - y0 + 3], 1) for a, b in ((144, 66), (153, 63), (163, 61), (173, 61), (183, 62), (192, 64), (199, 67))])
    pom = mask(lambda d: d.ellipse([212 - x0 - 9, 58 - y0 - 9, 212 - x0 + 9, 58 - y0 + 9], 1)); plow = pom & ~mask(lambda d: d.ellipse([210 - x0 - 10, 55 - y0 - 10, 210 - x0 + 8, 55 - y0 + 8], 1))
    g = np.zeros((h, w, 4), 'uint8')
    def put(m, c): g[m] = (*C[c], 255)
    put(grow(cone, 2), 'K'); put(cone, 'R'); put(dark, 'D'); put(lite, 'L')
    for m, s in ((brim, low), (pom, plow)): put(grow(m, 2), 'K'); put(m, 'W'); put(s, 'S')
    return g

def code(g): return np.where(g[..., 3] > 0, g[..., 0].astype(int) << 16 | g[..., 1].astype(int) << 8 | g[..., 2], -1)
_st = np.array(Image.open(REPO / 'art/stand.png').convert('RGBA'))
T = code(_st)[40:62, 128:186]; TY, TX = np.nonzero(T >= 0); TV = T[TY, TX]; TY = TY + 40 + STAND[1]; TX = TX + 128 + STAND[0]      # 两耳之间的额头，用来认头的位置
pick = np.random.default_rng(1).permutation(len(TV))[:70]

last = [0, 0]
def find(g, ox, oy):
    """返回头相对站姿挪了几格 [dx, dy]；认不出来（蜷着睡）返回 0。"""
    c = np.pad(code(g), 90, constant_values=-1); best = []
    full = lambda dx, dy: (c[TY + dy - oy + 90, TX + dx - ox + 90] == TV).mean()
    for dy in range(last[1] - 4, last[1] + 5):      # 先在上一格附近找，几乎全对就不用再找
        for dx in range(last[0] - 4, last[0] + 5):
            if -40 <= dy < 80 and -50 <= dx < 70 and full(dx, dy) > .97: last[:] = dx, dy; return [int(dx), int(dy)], round(float(full(dx, dy)), 2)
    for dy in range(-40, 80):
        for dx in range(-50, 70):
            s = (c[TY[pick] + dy - oy + 90, TX[pick] + dx - ox + 90] == TV[pick]).mean()
            if s > .3: best.append((s, dx, dy))
    best = [((c[TY + dy - oy + 90, TX + dx - ox + 90] == TV).mean(), dx, dy) for _, dx, dy in sorted(best)[-12:]]
    s, dx, dy = max(best, default=(0, 0, 0)); return ([int(dx), int(dy)], round(float(s), 2)) if s > .4 else (0, round(float(s), 2))
