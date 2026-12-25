"""小跑：对角的两条腿一起迈，身体很稳。

每一帧都至少有两只脚踩在地上。踩地的爪子放平、整个不变形，身体从它上面过去；抬起来的腿才转。

身体、头和尾巴都是站姿原图，脸一格不改，没有表情；四条腿从原图上拆下来，绕胯和肩膀转。
屁股比站姿往后鼓一点，正好盖住尾巴根，尾巴只有上半截摆。

tools/pack.py 会调用 frames()。单独运行 python3 tools/run.py 会在 gif/ 里生成预览。
"""
import math
from collections import deque
import numpy as np
import anim
from anim import F, LEG, clamp, sin, cos, pi, tau

N, MS, STEP = 8, 48, 7                               # 帧数、每帧毫秒、每帧前进几格
DOWN = .5                                            # 一只脚踩地占一圈的比例
GROUND, PAW = 196, 13                                # 四只脚踩同一条线；脚踝以下这么高的一段是爪子
LEGS = dict(HL=(0, 57), HR=(.5, 99), FL=(.54, 136), FR=(.04, 179))   # 近后、远后、近前、远前：什么时候落地、胯或肩膀在哪一列
LOW = 5                                              # 跑起来身子压低几格，脚还踩在原来的线上
BIG = dict(H=1.15, F=1)                              # 后腿稍微放大，配得上屁股
PAD = (110, 40, 40, 14)                              # 画布四周留的空：左上右下


def setup():
    """拆零件：身体（带头）、尾巴、四条腿。"""
    global X, Y, SRC, TORSO, TAIL, NEAR, FAR, PARTS, BLACK
    l, t, r, b = PAD; F.HEAD = SRC = np.pad(anim.STAND, ((t, b), (l, r), (0, 0))); F.HH, F.WW = SRC.shape[:2]; F.OX, F.OY = 1 - l, 5 - t
    F.YY, F.XX = np.mgrid[F.OY:F.OY + F.HH, F.OX:F.OX + F.WW]; X, Y = F.XX, F.YY; BLACK = (*F.C['K'], 255)
    a = SRC[..., 3] > 0; dark = a & isdark(SRC); tail, body = flood((40, 60), a & ~dark), flood((80, 130), a & ~dark); assert not (tail & body).any()
    line = dark & (X < 84) & (Y < 140)               # 尾巴这一片的描边
    fur = a & ~(dark & grow8(~a, 2))                 # 去掉最外圈描边的毛
    # 身体：去掉尾巴，屁股平滑地往后鼓圆，再去掉腿，底下剪成毛边
    TORSO = SRC.copy(); TORSO[~a | tail | line & ~grow8(body, 2)] = 0
    push = np.interp(Y, [88, 94, 100, 107, 115, 124, 134, 146, 158, 170], [0, 3, 8, 13, 16, 16, 14, 11, 7, 3]) * clamp((108 - X) / 50); TORSO = anim.Cat().pull(-push, 0, TORSO)
    low = np.interp(X, [30, 36, 42, 50, 60, 72, 90, 112, 122, 138, 152, 166, 178, 188, 196, 203], [136, 146, 152, 158, 162, 165, 162, 162, 165, 169, 169, 170, 168, 163, 155, 146]) + ZIG[X % 11]; TORSO[Y > low] = 0
    TAIL = Part(SRC, tail | (grow8(tail, 2) & a & ~body & ~dark), (54, 118))
    hind = F.Face.poly([(50, 193), (49, 178), (51, 166), (50, 157), (54, 149), (62, 145), (70, 147), (77, 154), (79, 163), (77, 172), (72, 178), (75, 184), (76, 193)])
    fore = F.Face.poly([(130, 196), (129, 186), (125, 176), (121, 167), (119, 158), (121, 149), (127, 144), (136, 143), (145, 147), (149, 156), (149, 168), (148, 178), (153, 184), (157, 190), (156, 196)])
    side = F.Face.poly([(161, 150), (196, 150), (199, 176), (201, 197), (158, 197), (161, 176)])
    NEAR = dict(H=Part(SRC, hind & fur, (64, 153), 41), F=Part(SRC, fore & fur, (136, 151), 44))
    FAR = dict(H=Part(shade(SRC), hind & fur, (64, 153), 41), F=Part(SRC, flood((180, 180), side & fur), (181, 152), 44))
    PARTS = dict(HL=NEAR['H'], HR=FAR['H'], FL=NEAR['F'], FR=FAR['F'])


ZIG = np.array([0, 1, 3, 2, 0, 1, 2, 4, 2, 1, 0])     # 毛边

def isdark(g): return np.any([(g[..., :3] == F.C[c]).all(-1) for c in ('K', 'K1', 'K14')], axis=0)

def flood(seed, lim):
    m = np.zeros_like(lim); q = deque([(seed[1] - F.OY, seed[0] - F.OX)]); m[q[0]] = True
    while q:
        y, x = q.popleft()
        for p in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= p[0] < lim.shape[0] and 0 <= p[1] < lim.shape[1] and lim[p] and not m[p]: m[p] = True; q.append(p)
    return m

def grow8(m, t):
    for _ in range(t): p = np.pad(m, 1); m = np.any([p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)], axis=0)
    return m

def shade(g, f=.76):
    """远处的腿压暗一点，只用原图里已有的颜色。"""
    pal = np.array(sorted({tuple(c) for c in g[g[..., 3] > 0][:, :3]}), int); o = g.copy(); m = g[..., 3] > 0
    o[m, :3] = pal[((g[m][:, None, :3] * f - pal[None]) ** 2).sum(-1).argmin(1)]; return o


def paint(c): m = c >= 0; g = np.zeros(c.shape + (4,), 'uint8'); g[m] = np.stack([c[m] >> 16, c[m] >> 8 & 255, c[m] & 255, np.full(m.sum(), 255)], -1); return g

class Part:
    """一个能转的零件。先用 Scale2x 放大 8 倍再转，不会糊，也不产生新颜色。"""
    def __init__(self, g, m, pivot, length=0):
        ys, xs = np.nonzero(m); y0, x0 = ys.min() - 2, xs.min() - 2; length = length and int(ys.max()) + F.OY - pivot[1]
        c = np.where(m, g[..., 0].astype(int) << 16 | g[..., 1].astype(int) << 8 | g[..., 2], -1)[y0:ys.max() + 3, x0:xs.max() + 3]
        for _ in range(3):
            p = np.pad(c, 1, mode='edge'); a, b, l, d = p[:-2, 1:-1], p[1:-1, 2:], p[1:-1, :-2], p[2:, 1:-1]; o = np.repeat(np.repeat(c, 2, 0), 2, 1)
            o[0::2, 0::2] = np.where((l == a) & (l != d) & (a != b), a, c); o[0::2, 1::2] = np.where((a == b) & (a != l) & (b != d), b, c)
            o[1::2, 0::2] = np.where((d == l) & (d != b) & (l != a), l, c); o[1::2, 1::2] = np.where((b == d) & (b != a) & (d != l), d, c); c = o
        self.c, self.x, self.y, self.pivot, self.length = c, pivot[0] - F.OX - x0, pivot[1] - F.OY - y0, pivot, length

    def draw(self, at, deg=0, k=1., wide=1.):
        """转 deg 度（正数＝脚往后），沿着腿伸缩 k 倍、横着放大 wide 倍，转轴放在 at。deg 可以是整张场。"""
        a = np.radians(deg); u, v = X - at[0], Y - at[1]
        i = np.floor(((-u * np.sin(a) + v * np.cos(a)) / k + self.y + .5) * 8).astype(int); j = np.floor(((u * np.cos(a) + v * np.sin(a)) / wide + self.x + .5) * 8).astype(int)
        ok = (i >= 0) & (i < self.c.shape[0]) & (j >= 0) & (j < self.c.shape[1]); c = np.full(X.shape, -1); c[ok] = self.c[i[ok], j[ok]]; return paint(c)


def put(body, g, front):
    """把零件放到身体前面或后面。只给露在身体外面的边描线，和身体重叠的地方不画线。"""
    a = g[..., 3] > 0; free = body[..., 3] == 0; body = body.copy(); body[F.Face.grow(a, 2) & ~a & free] = BLACK; m = a if front else a & free; body[m] = g[m]
    if front:                                        # 被腿盖住一半的描边，剩下的碎渣换成旁边的毛色
        black = isdark(body) & (body[..., 3] > 0) & ~a; junk = black & grow8(a, 8) & ~grow8(body[..., 3] == 0, 2)
        while junk.any():
            ok = (body[..., 3] > 0) & ~black; before = junk.sum()
            for dy, dx in ((-1, 0), (0, -1), (0, 1), (1, 0)):
                t = junk & np.roll(ok, (-dy, -dx), (0, 1)); body[t] = np.roll(body, (-dy, -dx), (0, 1))[t]; junk &= ~t; black &= ~t
            if junk.sum() == before: break
    return body

def step(part, x, y, foot, wide):
    """踩地的腿：爪子原样平放在地上，离胯 foot 格远；脚踝以上斜着连到胯，长短随身体起伏。"""
    H, L = GROUND - y, part.length; u, v = X - x, Y - y; d = GROUND - Y; paw = d < PAW
    sv = np.where(paw, L - d, v / (H - PAW) * (L - PAW)); su = (u - foot * np.clip(v / (H - PAW), -.4, 1)) / wide
    i, j = np.floor((sv + part.y + .5) * 8).astype(int), np.floor((su + part.x + .5) * 8).astype(int); ok = (i >= 0) & (i < part.c.shape[0]) & (j >= 0) & (j < part.c.shape[1]) & (Y <= GROUND)
    c = np.full(X.shape, -1); c[ok] = part.c[i[ok], j[ok]]; return paint(c)

def limb(name, p, up):
    start, x = LEGS[name]; k = name[0]; part = PARTS[name]; q = (p - start + 1e-9) % 1; reach = STEP * DOWN * N / 2; y = part.pivot[1] + up[k]
    if q < DOWN: return step(part, x, y, reach * (1 - 2 * q / DOWN), BIG[k])
    e = math.degrees(math.atan2(reach, GROUND - y)); t = (q - DOWN) / (1 - DOWN); at = (0, .25, .55, .85, 1)       # 离地：脚跟先抬，收起来，往前伸，再放下
    deg = float(np.interp(t, at, (e, e + 14, 4, -e - 8, -e))); k2 = float(np.interp(t, at, (1.02, .92, .8, .9, 1))) * (1 + (LEG - LOW) / part.length)
    for _ in range(4):                               # 抬着的脚离地至少 3 格：不够就把腿再收短一点，肩膀和胯不动
        o = part.draw((x, y), deg, k2, BIG[k]); low = np.nonzero((o[..., 3] > 0).any(1))[0].max() + F.OY
        if low <= GROUND - 3: break
        k2 *= (GROUND - 3.5 - y) / (low - y)
    return o

def pose(p):
    bob = round(1.5 * cos((p - .06) * tau * 2)); up = dict(H=bob - LEG + LOW, F=bob - LEG + LOW)      # 每迈一步，身子轻轻起伏一下
    g = anim.Cat().pull(0, up['H'], TORSO); a = g[..., 3] > 0; g[a & isdark(g) & (Y > 150) & grow8(~a, 2)] = 0; a = g[..., 3] > 0   # 身体底边先不描，等腿都摆好再统一描
    out = np.zeros_like(SRC)
    for name in ('HR', 'FR'): o = limb(name, p, up); m = o[..., 3] > 0; out[F.Face.grow(m, 2) & ~m & (out[..., 3] > 0)] = BLACK; out[m] = o[m]
    far = (out[..., 3] > 0) & ~a; out[a] = g[a]
    for name in ('HL', 'FL'): o = limb(name, p, up); m = o[..., 3] > 0; out[F.Face.grow(m, 2) & ~m & far] = BLACK; out[m] = o[m]; far &= ~m
    a = out[..., 3] > 0; out[F.Face.grow(a & ~isdark(out), 2) & ~a & (Y > 126)] = BLACK
    root = 118 + up['H']; sway = (-5 + 6 * sin(p * tau - 1.4)) * np.clip((14 + root - Y) / 100, 0, 1) ** 1.3        # 尾巴根不动，越往上摆得越多
    f = anim.Cat(); f.g = put(out, TAIL.draw((54, root), sway), False); return f

def crumbs(g, most=4):
    """腿附近剩下的零星黑点，换成旁边的毛色。脸在上面，不会碰到。"""
    dark = isdark(g) & (g[..., 3] > 0); inner = dark & ~grow8(g[..., 3] == 0, 1) & (Y > 138); seen = np.zeros_like(dark)
    for y, x in zip(*np.nonzero(inner)):
        if seen[y, x]: continue
        blob, todo = {(y, x)}, [(y, x)]
        while todo:
            b, a = todo.pop()
            for q in ((b + i, a + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                if dark[q] and q not in blob: blob.add(q); todo.append(q)
        for q in blob: seen[q] = True
        if len(blob) > most or not all(inner[q] for q in blob): continue
        for b, a in blob: g[b, a] = next(g[q] for r in range(1, 9) for q in ((b, a - r), (b, a + r), (b - r, a), (b + r, a)) if q not in blob)

def frames():
    """返回 (每帧像素, 相对普通一格的偏移)，四周的空白已裁掉。"""
    setup(); out = []
    for i in range(N): f = pose(i / N); anim.seal(f.g); anim.pinholes(f.g); f.tidy(); crumbs(f.g, 9); out.append(f.g)
    a = np.any([g[..., 3] > 0 for g in out], axis=0); ys, xs = np.nonzero(a); y0, y1, x0, x1 = ys.min() - 1, ys.max() + 2, xs.min() - 1, xs.max() + 2
    assert y0 >= 0 and x0 >= 0 and y1 <= a.shape[0] and x1 <= a.shape[1]
    return [g[y0:y1, x0:x1] for g in out], (int(x0 + F.OX + 11), int(y0 + F.OY + 21 + LEG))


if __name__ == '__main__':
    (anim.HERE / 'gif').mkdir(exist_ok=True); anim.save_gif([(g, MS) for g in frames()[0]], anim.HERE / 'gif/run.gif', 2)
