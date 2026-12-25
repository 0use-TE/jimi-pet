#!/usr/bin/env python3
"""基米的动画。表情用 faces.py 的画法，全身动画在站姿原图上移动尾巴、耳朵、头和腿。

用法：python3 tools/anim.py [动画名 ...]     在 gif/ 里生成透明底 GIF（不进仓库）
"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image

REPO = HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / 'tools'))
import faces as F
from faces import EL, ER, NX, BIG, LOOK

LEG = 5                                           # 桌宠的腿比原图长几格
HEADART, STAND = F.HEAD, np.array(Image.open(REPO / 'art/stand.png').convert('RGBA'))
sin, cos, pi, tau = math.sin, math.cos, math.pi, math.tau


def stage(kind):
    """把 faces.py 的画布换成四周留了空的头 / 全身，坐标不变。"""
    art, ox, oy, (l, t, r, b) = (HEADART, 92, 12, (20, 22, 20, 6)) if kind == 'head' else (STAND, 1, 5, (12, 26 + LEG, 12, 4))
    F.HEAD = np.pad(art, ((t, b), (l, r), (0, 0))); F.HH, F.WW = F.HEAD.shape[:2]
    F.OX, F.OY = ox - l, oy - t
    F.YY, F.XX = np.mgrid[F.OY:F.OY + F.HH, F.OX:F.OX + F.WW]


def taller(g, n=LEG, a=169, b=181):
    """腿拉长 n 格：a~b 行之间是小腿，均匀拉长；爪子不动，上面整体抬高。两腿之间垂下来的肚子毛不拉，整块上移。"""
    a, b = a - F.OY, b - F.OY; H = len(g); r = np.arange(H); on = g[..., 3] > 0; assert not on[:n].any(), '头顶没有地方了'
    rows = np.where(r >= b, r, np.where(r >= a - n, a + (r - (a - n)) * (b - a) / (b - a + n), r + n)).astype(int); out = g[np.clip(rows, 0, H - 1)]
    for x in np.nonzero(on[a - 1] & ~on[a:b].all(0))[0]:
        e = a + int(np.argmin(on[a:b, x])); low = a - n + math.ceil((e - a) * (b - a + n) / (b - a)); out[:e - n, x] = g[n:e, x]; out[e - n:low, x] = 0
    m = out[..., 3] > 0; fur = m & ~np.any([(out[..., :3] == F.C[c]).all(-1) for c in ('K', 'K1', 'K14')], axis=0); edge = F.Face.grow(fur, 1) & ~m; edge[:a - n - 4] = edge[b + 4:] = False
    out[edge] = (*F.C['K'], 255); neat(out, a - n - 4, b + 8); return out

def neat(g, top, end):
    """腿这一段：两条腿挨得很近时，中间的黑缝收成两格宽的一条线；掉在外面的碎点擦掉。"""
    dark = (g[..., 3] > 0) & np.any([(g[..., :3] == F.C[c]).all(-1) for c in ('K', 'K1', 'K14')], axis=0); fur = (g[..., 3] > 0) & ~dark; rim = F.Face.grow(g[..., 3] == 0, 2)      # rim：外圈描边，不动
    for y in range(top, end):
        x = 1
        while x < g.shape[1] - 1:
            if not dark[y, x]: x += 1; continue
            e = x
            while e < g.shape[1] - 1 and dark[y, e]: e += 1
            if e - x > 3 and fur[y, x - 1] and fur[y, e] and not rim[y, x:e].any(): g[y, x:e - 2] = g[y, x - 1]
            x = e
    on = g[..., 3] > 0; seen = np.zeros_like(on)
    for y, x in zip(*np.nonzero(on[top:end])):
        y += top
        if seen[y, x]: continue
        blob, todo = [], [(y, x)]; seen[y, x] = True
        while todo:
            v, u = todo.pop(); blob.append((v, u))
            for q in range(max(v - 1, 0), min(v + 2, on.shape[0])):
                for r in range(max(u - 1, 0), min(u + 2, on.shape[1])):
                    if on[q, r] and not seen[q, r]: seen[q, r] = True; todo.append((q, r))
        if len(blob) < 30: g[tuple(np.array(blob).T)] = 0

def clamp(v): return np.clip(v, 0, 1)
def rnd(v): return np.floor(np.asarray(v, float) + .5).astype(int)


class Cat(F.Face):
    # ---- 整块移动：只搬像素，不产生新颜色 ----
    def pull(self, dx=0, dy=0, g=None):
        """每个格子改取 (x-dx, y-dy) 处的像素；dx、dy 可以是整张场。"""
        g = self.g if g is None else g
        sx, sy = F.XX - F.OX - rnd(dx), F.YY - F.OY - rnd(dy)
        ok = (sx >= 0) & (sx < F.WW) & (sy >= 0) & (sy < F.HH)
        out = np.zeros_like(g); out[ok] = g[sy[ok], sx[ok]]
        return out

    def move(self, dx=0, dy=0): self.g = self.pull(dx, dy)

    def squash(self, n, bands=((53, 72), (108, 121))):
        """在眼睛和嘴以外的几条带里抽掉 n 行，上面整体往下落；n<0 是拉高。"""
        if not n: return
        tot = sum(b - a for a, b in bands); d = np.zeros((F.HH, F.WW))
        for a, b in bands: d += n * (b - a) / tot * clamp((b - F.YY) / (b - a))
        self.g = self.pull(0, d)

    def ears(self, l=(0, 0), r=(0, 0)):
        """(往外撇, 往下压)，单位是耳尖移动的像素。"""
        base, H = 50, 24; dx = np.zeros((F.HH, F.WW)); dy = dx.copy()
        for (o, d), s, w in ((l, -1, clamp((152 - F.XX) / 10) * (F.XX > 100)), (r, 1, clamp((F.XX - 180) / 8))):
            k = clamp((base + 8 - F.YY) / (H + 8 - d)) * w
            dx += s * o * k; dy += d * k
        self.g = self.pull(dx, dy)

    def tilt(self, deg, cx=169, cy=118):
        """三次错切做小角度歪头，线条不会糊。"""
        if not deg: return
        a = math.radians(deg); t = -math.tan(a / 2)
        self.move(t * (F.YY - cy)); self.move(0, sin(a) * (F.XX - cx)); self.move(t * (F.YY - cy))

    def at(self, p, deg, fn, cx=169, cy=118):
        """头歪了 deg 度以后，在 p 点对应的新位置上画 fn，线条保持完整。"""
        a = math.radians(deg); x, y = p[0] - cx, p[1] - cy
        dx, dy = int(rnd(x * cos(a) - y * sin(a) - x)), int(rnd(x * sin(a) + y * cos(a) - y))
        self.move(-dx, -dy); fn(); self.move(dx, dy)

    def tidy(self):
        """擦掉移动后孤零零的描边碎点（只有一两格、不挨着身体）。"""
        a = self.g[..., 3] > 0; p = np.pad(a, 1); n = sum(p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j].astype(int) for i in (-1, 0, 1) for j in (-1, 0, 1)) - a
        self.g[a & (n <= 1)] = 0

    # ---- 全身 ----
    def head(self, dx=0, dy=0):
        w = clamp((F.XX - 86) / 16) * clamp((146 - F.YY) / 30); self.g = self.pull(dx * w, dy * w)

    TAIL = None
    def tail(self, a, th, puff=0):
        """尾巴从根部往上逐行错开，尾尖慢半拍。"""
        m = Cat.TAIL
        if m is None or m.shape != self.g.shape[:2]:
            m = np.zeros((F.HH, F.WW), bool); m[46 - F.OY, 40 - F.OX] = True; m = Cat.TAIL = self.fillto(m, (F.HEAD[..., 3] > 0) & (F.YY < 94) & (F.XX < 84))
        t = self.g.copy(); t[~m] = 0; rest = self.g.copy(); rest[m] = 0
        s = clamp((94 - F.YY) / 86); dx = a * s ** 1.4 * np.sin(th - 1.1 * s)
        if puff: dx = dx + (F.XX - 42) * puff / (1 + puff) * clamp((94 - F.YY) / 20)
        t = self.pull(dx, 0, t); o = rest[..., 3] == 0; rest[o] = t[o]; self.g = rest

    def fillto(self, m, lim):
        while True:
            n = self.grow(m, 1) & lim
            if (n == m).all(): return m
            m = n

    LEGS = dict(HR=(171, 193), FR=(172, 196), HL=(168, 196), FL=(164, 198))

    def legmask(self, k):                         # 左右边界跟着描边走，肚子下面的毛不算腿
        y = F.YY; L = np.select([y < 174, y < 178, y < 180, y < 183], [117, 118, 120, 122], 124)
        x0, x1 = dict(HR=(90, L), FL=(L, np.where(y < 180, 154, 162)), FR=(np.where(y < 179, 164, 160), 206), HL=(40, np.where(y < 178, 74, 84)))[k]
        y0, y1 = self.LEGS[k]
        return (self.g[..., 3] > 0) & (F.XX >= x0) & (F.XX < x1) & (y >= y0) & (y < y1)

    def legs(self, **mv):
        """mv: 腿名=(前后摆, 抬起)。每条腿单独取出来，上端不动、爪子动得最多。"""
        old = self.g.copy(); near = {k: self.legmask(k) for k in self.LEGS}
        body = self.g.copy(); body[np.any(list(near.values()), axis=0)] = 0; top = np.zeros_like(self.g)
        for k in ('HR', 'FR', 'HL', 'FL'):
            y0, y1 = self.LEGS[k]; dx, up = mv.get(k, (0, 0)); g = old.copy(); g[~near[k]] = 0
            q = clamp((F.YY - y0) / (y1 - y0 - 9)); g = self.pull(dx * q, -up * q, g); o = g[..., 3] > 0; top[o] = g[o]
        o = body[..., 3] > 0; top[o] = body[o]
        a = top[..., 3] > 0; pad = np.pad(a, ((0, 0), (4, 4)))
        lf = np.any([pad[:, 4 - k:-4 - k] for k in (1, 2, 3)], axis=0); rt = np.any([pad[:, 4 + k:pad.shape[1] - 4 + k] for k in (1, 2, 3)], axis=0)
        hole = ~a & lf & rt & (old[..., 3] > 0) & (F.YY < 176); top[hole] = old[hole]
        a = top[..., 3] > 0; p = np.pad(a, 2); l1, l2, r1, r2 = p[2:-2, 1:-3], p[2:-2, :-4], p[2:-2, 3:-1], p[2:-2, 4:]; slit = ~a & (l1 & r1 | l1 & r2 | l2 & r1) & self.box(112, 172, 129, 180)
        left = set(zip(*np.nonzero(slit)))
        while left:                               # 只补 4 格以内的小缝，再大就是腿之间正常的空隙
            q = [left.pop()]; c = list(q)
            while q:
                y, x = q.pop()
                for n in [(y + i, x + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]:
                    if n in left: left.remove(n); q.append(n); c.append(n)
            if len(c) <= 4:
                for n in c: top[n] = (*F.C['K'], 255)
        self.g = top; self.tidy()

    # ---- 眼睛和嘴的中间帧 ----
    def eyes(self, x=0, y=0, big=False):
        for e in (EL, ER): self.ball(e, look=(x, y), **(BIG if big else LOOK))

    def lids(self, h=-1, slope=0, line=2):
        for e in (EL, ER): self.lid(e, h, slope, line)

    def blink(self, k):                           # k: 0 睁 1 半闭 2 闭
        if k == 1: self.lids(1, 0)
        if k == 2: self.shut()

    def tong(self, dx=0, n=5):
        x = round(NX + .5 + dx); y = 104
        self.put(self.box(x - 4, y, x + 4, y + n), 'K'); self.put(self.box(x - 2, y + n, x + 2, y + n + 1), 'K')
        self.put(self.box(x - 3, y, x + 3, y + n), 'TONGUE'); self.put(self.box(x - 1, y, x + 1, y + max(2, n - 2)), 'NOSE')

    def swirl(self, eye, ph):
        cx, cy = eye; self.put(self.ell(cx, cy, 9.6, 9.2), 'K'); inn = self.ell(cx, cy, 8, 7.6); self.put(inn, 'SHINE')
        x, y = F.XX - cx, F.YY - cy; r = np.hypot(x, y * 1.05); th = np.arctan2(y, x)
        self.put(inn & (((r / 4.2 - (th - ph) / tau) % 1) < .42), 'K')

    def lickup(self, h):                          # 舌头往上卷，舔到鼻子
        top = 105 - h; m = self.box(166, top + 3, 174, 105) | self.box(167, top + 1, 173, 106) | self.box(168, top, 172, 106)
        self.blob(m, 'TONGUE', 1); self.put(self.box(169, top + 3, 171, 104), 'NOSE')

    def behind(self, draw):
        """draw 画在头后面：只留下原来透明的地方。"""
        old = self.g.copy(); draw(); o = old[..., 3] > 0; self.g[o] = old[o]

    def puffc(self, x, y, r): self.blob(self.ell(x, y, r, r * .8) | self.ell(x + r * .7, y + r * .3, r * .7, r * .6) | self.ell(x - r * .7, y + r * .3, r * .7, r * .6), 'SHINE', 1)

    def spark(self, x, y, r, c='GOLD'):
        if r > 0: self.blob(self.box(x - r, y, x + r + 1, y + 1) | self.box(x, y - r, x + 1, y + r + 1) | self.ell(x, y, r * .55, r * .55), c, 1)

    Z = ('######', '....#.', '...#..', '..#...', '.#....', '######')

    def zz(self, t, x=156, y=36, one=False):      # t 0..1 循环，两个 Z 交替往上飘
        for p in (0,) if one else (0, .5):
            u = (t + p) % 1
            if u < .88: self.glyph(self.Z, round(x + 14 * u + 2 * sin(u * 9)), round(y - 30 * u), 'SHINE', 2 if u > .4 else 1, 1)


A = []
def anim(key, name, kind='head'):
    def deco(fn): A.append((key, name, kind, fn)); return fn
    return deco

def new(): return Cat()
def bl(i, *at):                                   # 从第 at 帧开始眨一次眼
    for a in at:
        if 0 <= i - a < 4: return (1, 2, 2, 1)[i - a]
    return 0


# ================= 表情 =================
@anim('look', '东张西望')
def _():
    P = [((0, 0), 6), ((-2, 0), 1), ((-3.6, 0), 7), ((0, 0), 1), ((3.6, 0), 7), ((2, -2), 1), ((0, -3), 6), ((0, 0), 1)]
    s = [p for p, n in P for _ in range(n)]
    for i in range(len(s) + 6):
        f = new()
        if i < len(s): f.eyes(*s[i])
        else: f.eyes(0, 0); f.blink(bl(i, len(s) + 1))
        x = s[i][0] if i < len(s) else 0
        f.ears((2 if i in (9, 11) else 0, 0), (2 if i in (17, 19) else 0, 0)); f.move(x * .5, 0); yield f, 90

@anim('meow', '喵喵叫')
def _():
    o1, o2, o3 = (2, 3, 4, 4, 3), (4, 5, 5, 5, 5, 4, 3), (5, 6, 6, 6, 6, 6, 5, 5, 4, 3)
    for k, up in [(0, 0)] * 5 + [(1, 0), (2, 1), (3, 2), (3, 2), (3, 2), (2, 1), (1, 0)] + [(0, 0)] * 2 + [(1, 0), (2, 1), (3, 2), (3, 3), (3, 3), (3, 2), (3, 2), (2, 1), (1, 0)] + [(0, 0)] * 3 + ['b1', 'b2', 'b1'] * 0:
        f = new(); f.eyes(0, -.6 if up < 2 else -1.4, True)
        if k: f.meow((o1, o2, o3)[k - 1], k > 1)
        f.squash(-up); yield f, 80

@anim('pat', '摸摸头')
def _():
    for i in range(16):
        u = (1 - cos(i / 16 * tau * 2)) / 2; s = sin(i / 16 * tau)
        f = new(); f.joy(); f.blush(); f.w_mouth(); f.ears((3 * u, 6 * u), (3 * u, 6 * u)); f.squash(rnd(5 * u)); f.move(rnd(2 * s), 0); yield f, 80

@anim('laugh', '哈哈哈')
def _():
    for i in range(8):
        u = abs(sin(i / 8 * tau)); f = new(); f.joy(); f.blush()
        if u > .3: f.smile_open()
        else: f.big_open(6.5, 4, 106, False)
        f.squash(rnd(3 * (1 - u))); f.move(0, -rnd(4 * u)); yield f, 70

@anim('wink', '眨眼放电')
def _():
    for i in range(20):
        f = new(); w = 5 <= i < 13; d = 0 if not w else 2 if i == 5 else 4
        f.ball(EL)
        if w: f.joy(ER); f.blush(); f.tilt(d); f.at((169, 104), d, f.w_mouth)
        else:
            f.ball(ER)
            if i in (4, 13): f.lid(ER, 1, 0)
        if 6 <= i < 15: k = i - 6; f.heart(210 + k * 2.6, 84 - k * 5.5, (3, 5, 6, 6, 6, 6, 5, 4, 3)[k])
        yield f, 80

@anim('heart', '爱心眼')
def _():
    for i in range(16):
        b = (0, 1, 2, 1, 0, .5, 1, 0)[i % 8]; f = new(); f.clear_eye()
        for e in (EL, ER): f.heart(e[0], e[1] - 1, 8 + b)
        f.w_mouth(); f.blush(); f.move(0, -1 if b >= 1 else 0)
        for p, x, d in ((0, 112, -1), (.35, 218, 1), (.6, 150, 1), (.8, 196, -1)):
            u = (i / 16 + p) % 1
            if u < .85: f.behind(lambda: f.heart(x + 3 * sin(u * 8) * d, 58 - 62 * u, 5 if u < .5 else 4 if u < .7 else 3))
        yield f, 80

@anim('star', '星星眼')
def _():
    for i in range(12):
        b = sin(i / 12 * tau); f = new(); f.clear_eye()
        for e in (EL, ER): f.star(*e, 10.6 + 1.2 * b)
        f.smile_open(); f.move(0, -1 if b > .3 else 0)
        for p, x, y in ((0, 106, 40), (4, 226, 52), (8, 168, 8), (6, 88, 88), (2, 214, 14)):
            f.spark(x, y, (0, 1, 2, 4, 2, 1, 0, 0, 0, 0, 0, 0)[(i + p) % 12], 'GOLD_LT')
        yield f, 80

@anim('shy', '害羞')
def _():
    for i in range(24):
        f = new(); glance = 13 <= i < 18
        if glance:
            f.eyes(0, .6)
        else: f.eyes(-2.6, 2.6)
        f.lids(-5, -.1); f.blink(bl(i, 10, 17)); f.blush(True); f.line_mouth([(166, 104), (168, 103), (170, 104), (172, 103), (174, 104)], 1)
        f.ears((2, 4), (2, 4)); f.move(0 if glance else rnd(1.4 * sin(i / 24 * tau * 4)), 1); yield f, 90

@anim('pity', '委屈掉眼泪')
def _():
    for i in range(28):
        f = new(); w = (0, 1)[i // 2 % 2]
        for e in (EL, ER):
            f.ball(e, pupil=(6.2, 6.4), look=(0, -.6)); f.lid(e, -5, -.3); f.put(f.ell(e[0] + (w * 2 - 1) * .6, e[1] + 6.2 - w * .6, 5, 1.7 + min(i, 10) * .08), 'TEAR_LT')
        if i // 2 % 2: f.frown()
        else: f.line_mouth([(161, 108), (164, 105), (169, 103), (170, 103), (175, 105), (178, 108)], 2)
        f.ears((4, 7), (4, 7))
        if i >= 8:
            k = i - 8; y = 95 + max(0, k - 3) ** 1.6
            if y < 128: f.drop(145, y, min(1.6 + k * .6, 3.4))
        if i >= 13:
            k = i - 13; y = 95 + max(0, k - 3) ** 1.6
            if y < 128: f.drop(192, y, min(1.6 + k * .6, 3.4))
        yield f, 90

@anim('cry', '哇哇大哭')
def _():
    for i in range(12):
        f = new(); f.shut()
        for j, x in enumerate((148, 184)):
            w = i // 2 % 2; m = f.box(x, 90, x + 6, 122) | f.ell(x + 2.5, 122, 4.6 + w, 3.6); f.blob(m, 'TEAR', 1, 'TEAR_DK')
            f.put(f.box(x + 1, 91, x + 3, 121) & ((F.YY - i * 4 + j * 5) % 12 < 8), 'TEAR_LT'); f.put(f.box(x + 4, 92, x + 5, 120) & ((F.YY - i * 4 - 5) % 24 < 5), 'SHINE')
        f.big_open(7.5, (6, 7, 7.6, 7)[i // 1 % 4], 109, False); f.ears((4, 7), (4, 7)); f.move((0, 1, 0, -1)[i % 4], 0)
        for p, s in ((0, -1), (6, 1), (3, -1), (9, 1)):
            k = (i + p) % 12
            if k < 8: f.drop(169 + s * (22 + p % 4 + k * 3.4), 119 - 5 * k + .85 * k * k, 2)
        yield f, 70

@anim('sideeye', '斜眼看你')
def _():
    for i in range(26):
        x = 0 if i < 5 else -3.4 * min(1, (i - 4) / 3) if i < 18 else -3.4 * max(0, 1 - (i - 17) / 3)
        f = new(); f.eyes(x, 0); h = -8 if i < 4 or i > 22 else -4 if i in (4, 22) else -2
        f.lids(h, 0) if h > -8 else None; f.blink(bl(i, 12)); f.ears((0, 0), (3 if i in (9, 11) else 0, 0)); yield f, 90

@anim('speechless', '无语')
def _():
    for i in range(24):
        f = new(); f.clear_eye(); f.put(f.box(144, 83, 161, 86) | f.box(178, 83, 193, 86), 'K')
        f.line_mouth([(164, 104), (175, 104 if i not in (15, 16, 17) else 103)], 2)
        f.drop(203, 66 + min(i, 18) * 1.1, min(4, 2.4 + i * .5)) if i < 22 else None
        for k in range(3):
            if i >= 4 + k * 4 and i < 22: f.blob(f.box(158 + k * 9, 28, 162 + k * 9, 32), 'SHINE', 1)
        yield f, 100

def cross(f, big):
    f.glyph(('.#..#.', '##..##', '......', '......', '##..##', '.#..#.'), 155 - 0, 14, 'RED', 3, 1) if not big else f.glyph(('..#..#..', '..#..#..', '###..###', '........', '........', '###..###', '..#..#..', '..#..#..'), 152, 11, 'RED', 3, 1)

@anim('angry', '气鼓鼓')
def _():
    for i in range(16):
        f = new()
        for e in (EL, ER): f.ball(e, pupil=(3.2, 4.6), look=(0, 1), shine=1); f.lid(e, -2.5, .42, 3)
        f.frown(); f.ears((6, 9), (6, 9)); f.move((0, 1)[i % 2], 0); cross(f, i % 8 in (0, 1, 2))
        k = i % 8
        if k < 6:
            for s in (-1, 1): f.puffc(169 + s * (57 + k * 1.2), 42 - k * 3, (3, 5, 6, 6, 5, 3)[k])
        yield f, 70

@anim('hiss', '哈气')
def _():
    M = [0] * 6 + [1, 2] + [3] * 12 + [2, 1] + [0] * 2
    for i, k in enumerate(M):
        f = new()
        for e in (EL, ER): f.ball(e, pupil=(1.8 if k else 3, 5), look=(0, 1), shine=1); f.lid(e, -2, .45, 3)
        if k == 0: f.frown()
        else: f.big_open((6, 8, 10)[k - 1], (4, 6, 8)[k - 1] + (i % 2) * .6 * (k == 3), (106, 108, 110)[k - 1], k > 1, k > 1)
        u = (0, .5, 1, 1)[k]; f.ears((4 + 4 * u, 6 + 6 * u), (4 + 4 * u, 6 + 6 * u)); f.squash(-rnd(2 * u))
        if k == 3:
            f.move((-1, 1)[i % 2], 0)
        yield f, 70

@anim('shock', '吓一跳')
def _():
    H = [0] * 6 + [3, -6, -12, -14, -11, -5, 2, 0] + [0] * 12
    for i, h in enumerate(H):
        f = new()
        if i < 6: f.eyes(0, 0, True); f.blink(bl(i, 1))
        elif i == 6: f.eyes(0, 0); f.squash(3)
        else:
            f.ball(EL, (2.3, 3), (0, 0), 1); f.ball(ER, (2.3, 3), (0, 0), 1); f.meow((2, 3, 4, 4, 4, 3, 2), False)
            f.squash(-4 if h < -4 else 3 if h > 0 else 0); f.move(((-1, 1)[i % 2] if i > 13 and i < 23 else 0), min(h, 0))
            if 9 <= i < 23:
                for x in (160, 172): f.glyph(('##', '##', '##', '##', '..', '##'), x, max(-6, 12 + min(h, 0)), 'RED', 2, 1)
        yield f, 70 if 5 < i < 14 else 80

@anim('dizzy', '晕头转向')
def _():
    for i in range(16):
        th = i / 16 * tau; d = 5 * sin(th); f = new(); f.clear_eye(); f.wipe(); f.tilt(d)
        for e in (EL, ER): f.at(e, d, lambda: f.swirl(e, -th * 2))
        k = i // 2 % 2; f.at((169, 104), d, lambda: f.line_mouth([(161 + j * 3, 105 if (j + k) % 2 else 102) for j in range(7)], 2))
        f.move(rnd(3 * sin(th)), 0)
        for p in range(3):
            a = th + p * tau / 3; x, y = 169 + 50 * cos(a), 34 + 11 * sin(a); d = lambda: f.star(x, y, 6 if sin(a) > 0 else 5)
            d() if sin(a) > 0 else f.behind(d)
        yield f, 80

@anim('confused', '歪头疑惑')
def _():
    T = [0] * 6 + [2, 5] + [7] * 10 + [4, 1] + [0] * 6 + [-2, -5] + [-7] * 10 + [-4, -1]
    for i, d in enumerate(T):
        f = new(); f.eyes(1.5 if d >= 0 else -1.5, -1.5); f.blink(bl(i, 1, 21)); f.wipe(); f.tilt(d); f.at((169, 104), d, lambda: f.line_mouth([(165, 105), (169, 103), (174, 104)], 2))
        if abs(d) > 5: f.glyph(('.##.', '#..#', '...#', '..#.', '....', '..#.'), 162 + (22 if d > 0 else -30), 8 + (i // 3 % 2) * 2, 'GOLD', 3, 2)
        yield f, 80

@anim('lick', '舔嘴巴')
def _():
    S = [0] * 5 + ['d3', 'd6', 'u6', 'u10', 'u13', 'u13', 'u9', 'd5', 0, 0, 'd3', 'd6', 'u6', 'u10', 'u13', 'u13', 'u9', 'd5'] + [1] * 8
    for i, s in enumerate(S):
        f = new()
        if s == 1: f.joy(); f.blush()
        elif s and s[0] == 'u' and int(s[1:]) > 8: f.eyes(0, 1.6, True)
        else: f.eyes(0, .4 if s else -.6, True)
        f.w_mouth()
        if s and s != 1: (f.tong(0, int(s[1:])) if s[0] == 'd' else f.lickup(int(s[1:])))
        yield f, 70

@anim('bleh', '略略略')
def _():
    for i in range(14):
        d = (4, 4, 4, 4, 2, 0, -2, -4, -4, -4, -4, -2, 0, 2)[i]; f = new(); f.squeeze(); f.blush(); f.tilt(d); f.at((169, 104), d, lambda: (f.w_mouth(), f.tong(0, (4, 7, 9, 9, 7, 5, 4)[i % 7]))); yield f, 70

def fish(f, k):
    f.wipe(); f.stem(); body = f.ell(166, 107, 15, 5.4); tail = f.poly([(177, 105), (184, 105 + k * .5), (192, 99 + k), (189, 107 + k), (192, 115 + k), (184, 109 + k * .5), (177, 109)])
    f.blob(body | tail, 'FISH', 2); m = body | tail
    f.put(body & (F.YY < 105), 'TEAR_LT'); f.put(body & (F.YY > 109), 'FISH_DK'); f.put(tail & ~body & (F.XX > 185) & (F.YY > 109 + k), 'FISH_DK'); f.put(f.box(156, 105, 158, 107), 'K')
    f.put(f.pen([(162, 103), (163, 107), (162, 111)], 1), 'FISH_DK'); f.put(f.pen([(170, 103), (170, 111)], 1) | f.pen([(175, 104), (175, 110)], 1), 'FISH_DK')
    f.put(f.pen([(163, 101), (169, 102), (176, 101)], 2), 'K')

@anim('fish', '叼小鱼干')
def _():
    for i in range(20):
        f = new(); f.eyes(0, -.6, True); f.blink(bl(i, 13)); fish(f, (0, 2, 3, 2, 0, -2, -3, -2)[i % 8] if i < 16 else 0); f.move(0, -1 if i % 4 < 2 else 0)
        f.ears((2 if i in (3, 5) else 0, 0), (0, 0)); yield f, 80

@anim('chew', '嚼嚼嚼')
def _():
    for i in range(12):
        s = sin(i / 12 * tau * 2); c = abs(s); f = new(); f.joy(); f.wipe(); f.stem()
        for cx, sg in ((158, -1), (181, 1)):
            r = 8 + 1.6 * max(0, sg * s); ry = 6.2 + 1.4 * max(0, sg * s); f.put(f.ell(cx, 104, r, ry), 'WHITE'); f.put(f.ell(cx, 104, r, ry) & ~f.ell(cx, 103, r, ry - .2), 'LID')
        o = rnd(s * 1.6); y = 104 + (c < .5); f.put(f.pen([(166 + o, y), (168 + o, y + 1), (171 + o, y + 1), (173 + o, y)], 2), 'K'); f.blush()
        f.squash(rnd(1.4 * (1 - c)))
        for p, x in ((0, 161), (4, 178), (8, 170)):
            k = (i + p) % 12
            if k < 8: f.put(f.box(x + (k // 3) * (1 if x > 169 else -1), 110 + rnd(.35 * k * k), x + 2 + (k // 3) * (1 if x > 169 else -1), 112 + rnd(.35 * k * k)), 'BROWN')
        yield f, 70

@anim('yawn', '打哈欠')
def _():
    S = ['d'] * 7 + [1, 2, 3, 4, 5, 6, 5, 6, 5, 6, 5, 4, 2, 1] + ['m', 'n', 'm', 'n', 'm'] + ['d'] * 3
    R = {1: (4, 3), 2: (5.5, 5), 3: (6.8, 7), 4: (7.6, 8.6), 5: (8, 9.6), 6: (8, 10.2)}
    for i, s in enumerate(S):
        f = new()
        if s == 'd': f.eyes(0, 2.4); f.lids(.5, -.16); f.blink(2 if i in (3, 4) else 0)
        elif s in ('m', 'n'):
            f.shut(); f.meow((2, 3, 3, 2), False) if s == 'n' else f.w_mouth()
        else:
            rx, ry = R[s]; f.squeeze() if s > 1 else f.shut(); f.big_open(rx, ry, 101.5 + ry, s > 2); f.ears((s * .8, s * 1.2), (s * .8, s * 1.2)); f.squash(-rnd(s * .7))
            if i > 13: f.drop(136, 86 + (i - 14), 2.6)
        yield f, 90 if s in ('d', 'm', 'n') else 100

@anim('bubble', '睡出泡泡')
def _():
    N = 28
    for i in range(N):
        u = (1 - cos(i / N * tau)) / 2; r = 4 + 6.5 * u; f = new(); f.shut(); f.squash(rnd(2 * (1 - u)))
        dy = rnd(2 * (1 - u)) * .4; cx, cy = 175 + r * .82, 97.5 + r * .55 + dy
        m = f.ell(cx, cy, r, r); f.blob(m, 'TEAR_LT', 1, 'TEAR_DK'); f.put(m & ~f.ell(cx - 1, cy - 1, r - .6, r - .6), 'TEAR'); f.put(f.ell(cx - r * .38, cy - r * .42, max(1, r * .25), max(1, r * .25)), 'SHINE')
        f.zz(i / N); yield f, 90

def shades(f, dy, g=None):
    m = f.box(128, 76, 207, 80) | f.poly([(139, 76), (166, 76), (163, 90), (158, 94), (146, 94), (141, 90)]) | f.poly([(173, 76), (199, 76), (197, 90), (192, 94), (180, 94), (175, 90)])
    lay = np.zeros((F.HH, F.WW), bool); d = rnd(dy); mm = np.roll(m, d, 0); mm[:max(d, 0)] = False
    if d < 0: mm[d:] = False
    f.put(mm, 'K')
    for x in (146, 180):
        k = np.roll((f.pen([(x + 6, 80), (x, 86)], 3) | f.pen([(x + 11, 80), (x + 5, 86)], 1)) & m, d, 0); f.put(k & mm, 'SHINE')
    if g is not None:
        b = (F.XX + F.YY - 80 - g >= 0) & (F.XX + F.YY - 80 - g < 5); f.put(mm & b & (F.YY > 79), 'TEAR_LT')

@anim('shades', '墨镜装酷')
def _():
    D = [None] * 5 + [-62, -46, -30, -14, 0, -2, 0] + [0] * 20 + [-10, -28, -48, -68]
    for i, d in enumerate(D):
        f = new(); on = d is not None and d > -8 
        if not on: f.eyes(0, -3 if d is not None else 0); f.blink(bl(i, 0) if d is None else 0)
        else: f.clear_eye(); f.line_mouth([(163, 103), (165, 105), (169, 103), (171, 104), (175, 103), (178, 99)], 2)
        if on: shades(f, d, 130 + (i - 14) * 9 if 14 <= i < 23 else None)
        f.move(0, 2 if i == 9 else 1 if i == 10 else -(1 if i in (24, 25, 28, 29) else 0))
        if d is not None and not on: shades(f, d)
        yield f, 70


# ================= 全身 =================
N = 40
@anim('idle', '站着发呆', 'body')
def _():
    for i in range(N):
        th = i / N * tau; f = new(); f.blink(bl(i, 8, 28)); f.ears((2 if i in (17, 19) else 0, 1 if i in (17, 19) else 0), (0, 0))
        br = (1 - cos(th * 2)) / 2; f.head(0, rnd(1.2 * br)); f.tail(7, th); f.squash(rnd(1.4 * br), ((122, 162),)); yield f, 90

@anim('walk', '散步', 'body')
def _():
    """左后、左前、右后、右前依次落脚。一圈走 32 格，每帧正好 2 格，脚不打滑。"""
    n = 16
    def leg(p, D=8, L=5):
        p %= 1
        if p < .5: return D * (1 - 4 * p), 0
        q = (p - .5) * 2; return -D * cos(q * pi), L * sin(q * pi)
    for i in range(n):
        p = i / n; f = new(); f.head(0, rnd(.8 * sin(p * tau * 2 + .8))); f.tail(6, p * tau)
        f.legs(HL=leg(p), FL=leg(p - .25), HR=leg(p - .5, 6, 3), FR=leg(p - .75)); f.squash(1 if sin(p * tau * 2) > .2 else 0, ((122, 160),)); yield f, 60

LIFT = 1                                          # 打包给桌宠时设为 0，腾空高度由 pet.js 控制
@anim('hop', '开心蹦跳', 'body')
def _():
    S = [(0, 0), (2, 0), (4, 0), (5, 0), (-3, 5), (-3, 13), (-2, 18), (0, 20), (0, 18), (-2, 12), (-2, 4), (5, 0), (4, 0), (2, 0), (0, 0), (0, 0)]
    for i, (s, h) in enumerate(S):
        f = new(); f.joy(); f.smile_open() if h or s > 3 else f.w_mouth()
        f.ears((2, 5) if h and i < 8 else (0, 0), (2, 5) if h and i < 8 else (0, 0)); f.tail(8, i / len(S) * tau)
        if h: u = min(1, h / 12); f.legs(FL=(4 * u, 4 * u), FR=(4 * u, 4 * u), HL=(-5 * u, 2 * u), HR=(-5 * u, 2 * u))
        f.head(0, 1 if s > 3 else 0); f.squash(s, ((122, 164),)); f.move(0, -h * LIFT); yield f, 60

def butterfly(f, x, y, op):
    w = (5, 3)[op]
    for s in (-1, 1): f.blob(f.ell(x + s * (w - 1), y - 2, w * .8, 3.4) | f.ell(x + s * (w - 2), y + 3, w * .6, 2.4), 'GOLD', 1)
    for s in (-1, 1): f.put(f.ell(x + s * (w - 1), y - 2, w * .35, 1.4), 'GOLD_LT')
    f.put(f.box(round(x) - 0, round(y) - 4, round(x) + 1, round(y) + 5), 'K')

@anim('butterfly', '看蝴蝶', 'body')
def _():
    n = 48
    for i in range(n):
        th = i / n * tau; bx, by = 160 + 58 * sin(th), -3 + 8 * sin(th * 2) + 2 * sin(th * 9)
        vx, vy = (bx - 169) / 58, (by - 84) / 84; f = new(); f.eyes(3.6 * vx, 2.6 * vy); 
        f.head(rnd(3 * vx), rnd(-1.6 + 1.2 * sin(th * 2))); f.tail(9, th * 3); butterfly(f, bx, by, i // 2 % 2); yield f, 70

@anim('doze', '站着打瞌睡', 'body')
def _():
    D = [(0, 'd')] * 4 + [(1, 'd'), (1, 's'), (2, 's'), (3, 's'), (4, 's'), (5, 's'), (6, 's'), (7, 's')] + [(8, 's'), (8, 's'), (7, 's'), (7, 's'), (8, 's'), (8, 's'), (7, 's'), (7, 's')] * 2 + [(8, 's'), (2, 'o'), (-3, 'o'), (-2, 'o')] + [(0, 'l')] * 4 + [(0, 'r')] * 4 + [(0, 'n')] * 3
    for i, (h, e) in enumerate(D):
        f = new()
        if e == 'd': f.eyes(0, 2.4); f.lids(.5, -.16)
        elif e == 's': f.shut()
        elif e == 'o': f.ball(EL, (2.3, 3), (0, 0), 1); f.ball(ER, (2.3, 3), (0, 0), 1)
        elif e == 'l': f.eyes(-3.6, 0)
        elif e == 'r': f.eyes(3.6, 0)
        f.head(0, h); f.tail(4 if e in 'ds' else 7, i / len(D) * tau * 2)
        if e == 's' and i > 9: f.zz((i - 10) / 20 % 1, 156, 38 + h, i < 20)
        yield f, 100

@anim('arch', '炸毛', 'body')
def _():
    K = [0] * 5 + [.4, .8] + [1] * 16 + [.6, .3] + [0] * 3
    for i, k in enumerate(K):
        f = new()
        for e in (EL, ER): f.ball(e, pupil=(1.8 if k > .5 else 3.4, 5), look=(0, 1), shine=1); f.lid(e, -2, .45, 3)
        f.big_open(6 + 4 * k, 3 + 5 * k, 105 + 5 * k, k > .5, k > .5) if k else f.frown()
        f.ears((4 + 4 * k, 6 + 6 * k), (4 + 4 * k, 6 + 6 * k)); f.tail(2.4 * k, i * 2.1, .22 * k)
        w = clamp((130 - F.XX) / 34) * clamp((166 - F.YY) / 34); f.move(0, -7 * k * w)
        f.head(0, 2 * k); f.move((-1, 1)[i % 2] if k == 1 else 0, 0); yield f, 70


def seal(g):
    """露在轮廓上的毛色像素改成描边色，描边不留缺口。"""
    p = np.pad(g[..., 3] > 0, 1); out = ~(p[1:-1, :-2] & p[1:-1, 2:] & p[:-2, 1:-1] & p[2:, 1:-1])
    dark = np.any([(g[..., :3] == F.C[c]).all(-1) for c in ('K', 'K1', 'K14', 'TEAR_DK')], axis=0); g[(g[..., 3] > 0) & out & ~dark] = (*F.C['K'], 255)

def pinholes(g):
    """移动像素后轮廓上可能露出 1~4 格的透明小洞，补成描边色，免得播放时闪。"""
    t = np.pad(g[..., 3] == 0, 1, constant_values=True); H, W = t.shape; done = np.zeros_like(t)
    lone = t[1:-1, 1:-1] & (sum((~t[1 + a:H - 1 + a, 1 + b:W - 1 + b]).astype(int) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0))) >= 2)
    for y, x in zip(*(np.nonzero(lone))):
        q = [(y + 1, x + 1)]
        if done[q[0]]: continue
        seen = set(q)
        while q and len(seen) <= 4:
            a, b = q.pop()
            for c in ((a, b + 1), (a + 1, b), (a, b - 1), (a - 1, b)):
                if 0 <= c[0] < H and 0 <= c[1] < W and t[c] and c not in seen: seen.add(c); q.append(c)
        if len(seen) <= 4:
            for a, b in seen: done[a, b] = True; g[a - 1, b - 1] = (*F.C['K'], 255)

def render(key):
    k, name, kind, fn = next(a for a in A if a[0] == key); stage(kind); out = []
    for f, ms in fn(): seal(f.g); pinholes(f.g); out.append((f.g.copy(), ms))
    return out

def save_gif(frames, path, z=3):
    cols = sorted({tuple(map(int, c)) for g, _ in frames for c in np.unique(g[g[..., 3] > 0][:, :3], axis=0)}); assert len(cols) < 256
    lut = {c: i + 1 for i, c in enumerate(cols)}; pal = [255, 0, 255] + [v for c in cols for v in c]; pal += [0] * (768 - len(pal)); out = []
    for g, ms in frames:
        code = (g[..., 0].astype(int) << 16) | (g[..., 1].astype(int) << 8) | g[..., 2]; idx = np.zeros(code.shape, 'uint8')
        for c, i in lut.items(): idx[code == (c[0] << 16 | c[1] << 8 | c[2])] = i
        idx[g[..., 3] == 0] = 0; im = Image.fromarray(np.kron(idx, np.ones((z, z), 'uint8')), 'P'); im.putpalette(pal); out.append(im)
    out[0].save(path, save_all=True, append_images=out[1:], duration=[ms for _, ms in frames], loop=0, transparency=0, disposal=2, optimize=False)

def job(key):
    k, n, kind, _f = next(a for a in A if a[0] == key); fr = render(k); p = HERE / f'gif/{k}.gif'; save_gif(fr, p, 3 if kind == 'head' else 2)
    return f'{k} {n} {len(fr)}帧 {sum(m for _, m in fr)}ms {p.stat().st_size // 1024}KB'

if __name__ == '__main__':
    import multiprocessing as mp
    (HERE / 'gif').mkdir(exist_ok=True); want = sys.argv[1:]; todo = [a for a in A if not want or a[0] in want]
    with mp.get_context('fork').Pool(min(8, mp.cpu_count())) as p: print(*p.map(job, [a[0] for a in todo], 1), sep='\n')
