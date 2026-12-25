"""奔跑。四条腿从站姿原图整条拆下来，绕胯和肩膀转，按真猫的步态走：
后腿落地、蹬直，腾空伸展，前腿落地，再腾空收拢。头和脸用原图，一格不改。

tools/pack.py 会调用 frames()。单独运行 python3 tools/run.py 会在 gif/ 里生成预览。
"""
import math
from collections import deque
import numpy as np
import anim
from anim import F, clamp, sin, cos, pi, tau

N, MS, STEP = 12, 42, 12                             # 帧数、每帧毫秒、每帧前进几格
DOWN, GROUND = .3, 193                               # 一只脚踩地占一圈的比例、脚底在哪一行
HIP = dict(H=45, F=41)                               # 胯和肩膀离地多高
BIG, ANCHOR = 1.25, (122, 170)                       # 后半身放大多少、以哪里为准：站姿的屁股藏在尾巴后面，跑起来露出来会显得太小
HEAD = (3, 8)                                        # 头和胸毛整块往前、往下挪多少
PHASE = dict(HL=0, HR=.07, FL=.48, FR=.55)           # 每条腿什么时候落地
PAD = (110, 40, 40, 10)                              # 尾巴往后伸，画布要大一些：左上右下


def setup():
    """拆零件：身体、尾巴、近处和远处各两条腿。"""
    global X, Y, SRC, REAR, FRONT, TAIL, NEAR, FAR, BLACK
    l, t, r, b = PAD; F.HEAD = SRC = np.pad(anim.STAND, ((t, b), (l, r), (0, 0))); F.HH, F.WW = SRC.shape[:2]; F.OX, F.OY = 1 - l, 5 - t
    F.YY, F.XX = np.mgrid[F.OY:F.OY + F.HH, F.OX:F.OX + F.WW]; X, Y = F.XX, F.YY; BLACK = (*F.C['K'], 255)
    a = SRC[..., 3] > 0; dark = a & isdark(SRC)
    tail, body = flood((40, 60), a & ~dark), flood((80, 130), a & ~dark); assert not (tail & body).any()
    line = dark & (X < 84) & (Y < 140)               # 尾巴这一片的描边
    fur = a & ~(dark & grow8(~a, 2))                 # 去掉最外圈描边的毛
    trunk = a & ~tail & ~(line & ~grow8(body, 2))
    # 后半身：放大，底下剪圆
    cut = np.interp(X, [40, 46, 56, 72, 90, 112, 130, 150], [146, 153, 159, 160, 156, 155, 157, 158]) + ZIG[X % 11]
    left = np.interp(Y, [20, 84, 92, 112, 122, 134, 148, 162], [112, 105, 104, 104, 116, 132, 146, 158])   # 白毛的边
    edge = np.interp(Y, [84, 92, 112, 122, 134, 148, 162], [102, 101, 101, 113, 129, 140, 140]).astype(int); back = X > edge
    under = SRC.copy(); under[back] = SRC[(Y - F.OY)[back], (2 * edge - X - F.OX)[back]]     # 藏在头后面的那一段，用旁边的花纹镜像补上
    REAR = Part(under, (np.where(back, under[..., 3] > 0, trunk & fur)) & ~line & ~(isdark(under) & (Y < 100)) & (X < edge + 22) & (X < 140) & (Y > 84) & (Y < cut), ANCHOR)
    # 头和胸毛：原图整块搬，左边沿着白毛的边，底下剪成毛边
    left += ZIG[Y % 11] * .7
    low = np.interp(X, [140, 152, 164, 176, 186, 194, 200, 206], [146, 155, 158, 156, 150, 142, 135, 128]) + ZIG[X % 11]
    FRONT = SRC.copy(); FRONT[~trunk | (X < left) | (Y > low)] = 0
    TAIL = Part(SRC, tail | (grow8(tail, 2) & a & ~body & ~dark), (54, 118))
    hind = F.Face.poly([(50, 193), (49, 178), (51, 166), (50, 157), (54, 149), (62, 145), (70, 147), (77, 154), (79, 163), (77, 172), (72, 178), (75, 184), (76, 193)])
    fore = F.Face.poly([(130, 196), (129, 186), (125, 176), (121, 167), (119, 158), (121, 149), (127, 144), (136, 143), (145, 147), (149, 156), (149, 168), (148, 178), (153, 184), (157, 190), (156, 196)])
    NEAR = dict(H=Part(SRC, hind & fur, (64, 153), 41), F=Part(SRC, fore & fur, (136, 151), 44))
    FAR = dict(H=Part(shade(SRC), hind & fur, (64, 153), 41), F=Part(shade(SRC), fore & fur, (136, 151), 44))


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


class Part:
    """一个能转的零件。先用 Scale2x 放大 8 倍再转，不会糊，也不产生新颜色。"""
    def __init__(self, g, m, pivot, length=0):
        ys, xs = np.nonzero(m); y0, x0 = ys.min() - 2, xs.min() - 2
        c = np.where(m, g[..., 0].astype(int) << 16 | g[..., 1].astype(int) << 8 | g[..., 2], -1)[y0:ys.max() + 3, x0:xs.max() + 3]
        for _ in range(3):
            p = np.pad(c, 1, mode='edge'); a, b, l, d = p[:-2, 1:-1], p[1:-1, 2:], p[1:-1, :-2], p[2:, 1:-1]; o = np.repeat(np.repeat(c, 2, 0), 2, 1)
            o[0::2, 0::2] = np.where((l == a) & (l != d) & (a != b), a, c); o[0::2, 1::2] = np.where((a == b) & (a != l) & (b != d), b, c)
            o[1::2, 0::2] = np.where((d == l) & (d != b) & (l != a), l, c); o[1::2, 1::2] = np.where((b == d) & (b != a) & (d != l), d, c); c = o
        self.c, self.x, self.y, self.pivot, self.length = c, pivot[0] - F.OX - x0, pivot[1] - F.OY - y0, pivot, length

    def draw(self, at, deg=0, k=1., wide=1., u=0, v=0):
        """转 deg 度（正数＝脚往后），沿着腿伸缩 k 倍、横着放大 wide 倍，转轴放在 at。u、v 是每格额外的位移。"""
        a = math.radians(deg); u, v = X - at[0] - u, Y - at[1] - v
        i = np.floor(((-u * sin(a) + v * cos(a)) / k + self.y + .5) * 8).astype(int); j = np.floor(((u * cos(a) + v * sin(a)) / wide + self.x + .5) * 8).astype(int)
        ok = (i >= 0) & (i < self.c.shape[0]) & (j >= 0) & (j < self.c.shape[1]); c = np.full(X.shape, -1); c[ok] = self.c[i[ok], j[ok]]
        m = c >= 0; g = np.zeros(X.shape + (4,), 'uint8'); g[m] = np.stack([c[m] >> 16, c[m] >> 8 & 255, c[m] & 255, np.full(m.sum(), 255)], -1); return g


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

def leg(q, reach, length, kind, dx):
    """q 是这条腿自己的相位。踩地：脚匀速往后、高度不变。离地：先甩到身后，收起来，再往前伸。"""
    hip = HIP[kind]
    if q < DOWN: th = math.atan2(-reach * (1 - 2 * q / DOWN) - dx, hip); return math.degrees(th), hip / cos(th) / length
    e = math.atan2(reach, hip); k = hip / cos(e) / length; e = math.degrees(e); t = (q - DOWN) / (1 - DOWN); at = (0, .16, .5, .84, 1)
    deg, size = ((e, 60, 2, -56, -e), (k, 1.04, .70, .96, k)) if kind == 'H' else ((e, 66, 20, -62, -e), (k, .86, .64, 1.06, k))
    return float(np.interp(t, at, deg)), float(np.interp(t, at, size))

def pose(p):
    """像摇木马：后腿落地时前半身抬起来，前腿落地时屁股抬起来，身子只轻轻伸缩。"""
    e = sin((p - .17) * tau); rock = sin((p + .02) * tau)
    air = 9 * max(0, sin((p - .34) / .16 * pi)) * (.34 < p < .5) + 6 * max(0, sin((p - .84) / .18 * pi)) * (p > .84)
    ahead, head, rump = round(HEAD[0] + 3 * e), round(HEAD[1] - 4 * rock), 1 + 4 * rock
    f = anim.Cat(); w = clamp((X - 44) / 80)          # 后半身：靠头那边跟着头，屁股那边自己起伏
    rear = REAR.draw(ANCHOR, 0, BIG, BIG, ahead * w, rump * (1 - w) + (head - 6) * w); front = f.pull(ahead, head, FRONT)
    a = rear[..., 3] > 0; b = front[..., 3] > 0; body = rear.copy(); body[b] = front[b]; a |= b
    fill = a & ~(isdark(body) & b); body[F.Face.grow(fill, 2) & ~a] = BLACK
    for name in ('HL', 'FL', 'HR', 'FR'):
        kind, far = name[0], name[1] == 'R'; part = (FAR if far else NEAR)[kind]; q = (p - PHASE[name] + 1e-9) % 1; ground = GROUND - 2 * far
        px, big, vx, vy = (52, 1.24, 0, rump) if kind == 'H' else (140, 1.04, ahead - HEAD[0], head - HEAD[1])
        deg, k = leg(q, STEP * DOWN * N / 2, part.length, kind, (0 if kind == 'H' else 3) - vx)
        g = part.draw((px + 14 * far + vx, ground - HIP[kind] + (0 if q < DOWN else vy * .6)), deg, k, big)
        up = ground - F.OY - np.nonzero((g[..., 3] > 0).any(1))[0].max()
        if q < DOWN or up < 0: g = f.pull(0, up, g)   # 踩地时最低点正好落在地上，其他时候也不许扎进地里
        body = put(body, g, not far)
    f.g = put(body, TAIL.draw((40, 106 + rump), -58 - 8 * sin(p * tau - 1), 1.04, 1.04), False)
    f.move(0, round(2 - air)); return f

def crumbs(g):
    """腿附近剩下的一两格黑点，换成旁边的毛色。脸在上面，不会碰到。"""
    dark = isdark(g) & (g[..., 3] > 0); inner = dark & ~grow8(g[..., 3] == 0, 1) & (Y > 138); seen = np.zeros_like(dark)
    for y, x in zip(*np.nonzero(inner)):
        if seen[y, x]: continue
        blob, todo = {(y, x)}, [(y, x)]
        while todo:
            b, a = todo.pop()
            for q in ((b + i, a + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                if dark[q] and q not in blob: blob.add(q); todo.append(q)
        for q in blob: seen[q] = True
        if len(blob) > 4 or not all(inner[q] for q in blob): continue
        for b, a in blob: g[b, a] = next(g[q] for r in range(1, 5) for q in ((b, a - r), (b, a + r), (b - r, a), (b + r, a)) if q not in blob)

def frames():
    """返回 (每帧像素, 相对普通一格的偏移)，四周的空白已裁掉。"""
    setup(); out = []
    for i in range(N): f = pose(i / N); anim.seal(f.g); anim.pinholes(f.g); f.tidy(); crumbs(f.g); out.append(f.g)
    a = np.any([g[..., 3] > 0 for g in out], axis=0); ys, xs = np.nonzero(a); y0, y1, x0, x1 = ys.min() - 1, ys.max() + 2, xs.min() - 1, xs.max() + 2
    assert y0 >= 0 and x0 >= 0 and y1 <= a.shape[0] and x1 <= a.shape[1]
    return [g[y0:y1, x0:x1] for g in out], (int(x0 + F.OX + 11), int(y0 + F.OY + 21))


if __name__ == '__main__':
    (anim.HERE / 'gif').mkdir(exist_ok=True); anim.save_gif([(g, MS) for g in frames()[0]], anim.HERE / 'gif/run.gif', 2)
