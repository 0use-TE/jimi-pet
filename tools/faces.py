#!/usr/bin/env python3
"""生成基米的全部表情。

底图是 art/head.png（132x128，透明底，一个像素就是一格）。每个表情只重画眼睛、
嘴和小道具，脸型和毛不动，所有图尺寸相同、位置对齐，可以直接互相切换。

用法：python3 tools/faces.py        需要 numpy 和 pillow
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
HEAD = np.array(Image.open(ROOT / 'art/head.png').convert('RGBA'))
HH, WW = HEAD.shape[:2]
OX, OY = 92, 12                                   # 底图左上角在原始坐标里的位置
YY, XX = np.mgrid[OY:OY + HH, OX:OX + WW]
EL, ER, NX = (152, 84), (185, 84), 169.5          # 左眼、右眼中心，鼻子中线

C = dict(K=(15, 12, 19), K1=(8, 5, 9), K14=(33, 29, 28), IRIS_DK=(50, 59, 49), IRIS=(117, 135, 116),
         IRIS_LT=(174, 198, 168), IRIS_RIM=(191, 205, 184), SHINE=(252, 250, 249), CREAM=(252, 230, 202),
         CREAM2=(252, 233, 210), LID=(204, 178, 156), WHITE=(253, 245, 231), NOSE=(205, 125, 113),
         MOUTH=(122, 52, 56), TONGUE=(238, 146, 140), BLUSH=(244, 176, 155), BROWN=(120, 96, 83),
         RED=(226, 74, 78), PINK=(250, 160, 164), GOLD=(247, 196, 74), GOLD_LT=(255, 232, 150),
         TEAR=(150, 211, 238), TEAR_LT=(222, 244, 252), TEAR_DK=(74, 142, 186), FISH=(150, 172, 190), FISH_DK=(98, 120, 142))


class Face:
    def __init__(self):
        self.g = HEAD.copy()

    # ---- 基本画笔 ----
    def put(self, m, c):
        self.g[m] = (*C[c], 255)

    def is_(self, *names):
        return (self.g[..., 3] > 0) & np.any([(self.g[..., :3] == C[n]).all(-1) for n in names], axis=0)

    @staticmethod
    def ell(cx, cy, rx, ry):
        return ((XX - cx) / rx) ** 2 + ((YY - cy) / ry) ** 2 <= 1

    @staticmethod
    def box(x0, y0, x1, y1):
        return (XX >= x0) & (XX < x1) & (YY >= y0) & (YY < y1)

    @staticmethod
    def pen(pts, w=2):                            # 不带抗锯齿的折线
        im = Image.new('1', (WW, HH)); d = ImageDraw.Draw(im)
        q = [(round(x - OX), round(y - OY)) for x, y in pts]
        for a, b in zip(q, q[1:]):
            n = max(abs(a[0] - b[0]), abs(a[1] - b[1]), 1)
            for i in range(n + 1):
                x, y = round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n)
                d.rectangle((x, y, x + w - 1, y + w - 1), fill=1)
        return np.array(im)

    @staticmethod
    def poly(pts):
        im = Image.new('1', (WW, HH)); ImageDraw.Draw(im).polygon([(x - OX, y - OY) for x, y in pts], fill=1)
        return np.array(im)

    @staticmethod
    def grow(m, t=1):
        for _ in range(t):
            p = np.pad(m, 1); m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        return m

    def blob(self, m, fill, t=2, line='K'):       # 填色 + 描边
        self.put(self.grow(m, t), line); self.put(m, fill)

    # ---- 眼睛 ----
    def clear_eye(self, *eyes):
        old = self.is_('K', 'K1', 'K14', 'IRIS_DK')
        for (cx, cy) in eyes or (EL, ER):
            rx, ry = (9.6, 8.8) if cx == EL[0] else (9.2, 8.8)
            m = (((XX - cx) / (rx + .9)) ** 2 + ((YY - cy) / (ry + .9)) ** 2 <= 1.02) | (self.ell(cx, cy, 13, 11) & old)
            self.put(m, 'CREAM'); self.put(m & ((YY < cy - 3) | (YY > cy + 5)), 'CREAM2')

    def ball(self, eye, pupil=(5.9, 6.1), look=(0, -.6), shine=2, r=(9.2, 8.7)):
        cx, cy = eye; s = -1 if cx == EL[0] else 1; e = lambda rx, ry, ox=0, oy=0: self.ell(cx + ox, cy + oy, rx, ry)
        self.put(e(*r), 'K'); iris = e(r[0] - 1.8, r[1] - 1.7)
        self.put(iris, 'IRIS'); self.put(iris & (YY > cy - 3), 'IRIS_LT')
        self.put(e(r[0] - 2, r[1] - 1.9) & ~e(r[0] - 2.8, r[1] - 2.5, 0, -1.4), 'IRIS_RIM')
        p = e(*pupil, *look) & iris; self.put(p, 'K')
        if pupil[0] > 5: self.put(e(3, 1.6, look[0], 4) & p, 'IRIS_DK')
        lx, ly = round(look[0] * .5), round((look[1] + .6) * .5)
        x = cx + (1 if s < 0 else -4) + lx
        if shine: self.put(self.box(x, cy - 5 + ly, x + 3, cy - 2 + ly), 'SHINE')
        if shine > 1:
            x = cx + (-4 if s < 0 else 3) + lx; self.put(self.box(x, cy + 2 + ly, x + 2, cy + 4 + ly), 'SHINE')

    def lid(self, eye, h=-1, slope=.12, line=2):  # 上眼皮；slope>0 往鼻子方向压（凶），<0 往外垂（可怜）
        cx, cy = eye; s = -1 if cx == EL[0] else 1; y = cy + h - (XX - cx) * s * slope
        self.put(self.ell(cx, cy, 13, 12) & (YY < y) & self.is_('K', 'K1', 'K14', 'IRIS_DK'), 'CREAM')
        m = ((XX - cx) / 9.6) ** 2 + ((YY - cy) / 8.8) ** 2 <= 1.02
        self.put(m & (YY < y), 'LID'); self.put(m & (YY < y - 4), 'CREAM'); self.put(m & (YY >= y) & (YY < y + line), 'K')

    def arc(self, eye, w, h, up=False, th=2, dy=0):
        cx, cy = eye
        for x in range(-w, w + 1):
            y = round(cy + dy + h * (1 - (x / w) ** 2) * (-1 if up else 1)); self.put(self.box(cx + x, y, cx + x + 1, y + th), 'K')

    def joy(self, *eyes):
        eyes = eyes or (EL, ER); self.clear_eye(*eyes)
        for e in eyes: self.arc(e, 8 if e is EL else 7, 7, True, 3, 3)

    def shut(self, *eyes):
        eyes = eyes or (EL, ER); self.clear_eye(*eyes)
        for e in eyes:
            w, s = (8, -1) if e is EL else (7, 1); self.arc(e, w, 4)
            for k in (1, 2): x = e[0] + s * (w + k); self.put(self.box(x, e[1] + k, x + 1, e[1] + k + 2), 'K')

    def squeeze(self, *eyes):                     # 用力闭眼 > <
        eyes = eyes or (EL, ER); self.clear_eye(*eyes)
        for (cx, cy) in eyes:
            s = 1 if cx == EL[0] else -1; self.put(self.pen([(cx - 7 * s, cy - 5), (cx + 5 * s, cy + 1), (cx - 7 * s, cy + 7)], 3), 'K')

    # ---- 嘴 ----
    def wipe(self):
        self.put(self.box(163, 100, 177, 108) & self.is_('K', 'K1', 'K14'), 'WHITE')

    def stem(self, y1=102): self.put(self.box(169, 98, 171, y1), 'K')

    def w_mouth(self):
        self.wipe(); self.stem(103)
        for dx, dy in ((1, 6), (2, 7), (3, 7), (4, 7), (5, 6), (6, 5)):
            for x in (169 - dx, 170 + dx): self.put(self.box(x, 97 + dy, x + 1, 98 + dy), 'K')

    def line_mouth(self, pts, w=1): self.wipe(); self.stem(min(y for x, y in pts if 165 <= x <= 175) + 1); self.put(self.pen(pts, w), 'K')

    def frown(self): self.line_mouth([(161, 108), (164, 104), (169, 102), (170, 102), (175, 104), (178, 108)], 2)

    def smile_open(self):
        self.wipe(); self.stem(103); m = self.ell(NX, 102, 8.6, 10.5) & (YY >= 103)
        self.blob(m, 'MOUTH', 1); self.put(m & self.ell(NX, 113, 6, 5), 'TONGUE')

    def big_open(self, rx, ry, cy, fangs=True, low=False):
        self.wipe(); self.stem(round(cy - ry)); m = self.ell(NX, cy, rx, ry)
        self.blob(m, 'MOUTH', 2); self.put(m & self.ell(NX, cy + ry * .75, rx * .72, ry * .55), 'TONGUE')
        if fangs:
            for s in (-1, 1):
                x = NX + s * rx * .55; self.put(self.poly([(x - 2, cy - ry + 1), (x + 2, cy - ry + 1), (x, cy - ry + 6)]) & m, 'SHINE')
                if low: self.put(self.poly([(x - 1, cy + ry - 1), (x + 1, cy + ry - 1), (x, cy + ry - 5)]) & m, 'SHINE')

    def meow(self, rows=(5, 6, 6, 6, 6, 5, 5, 4, 3), fangs=True):
        self.wipe(); H = len(rows)
        for i, w in enumerate(rows):
            y = 101 + i; self.put(self.box(169 - w, y, 170 + w, y + 1), 'K')
            if 0 < i < H - 1: self.put(self.box(171 - w, y, 168 + w, y + 1), 'MOUTH' if i < H - 4 else 'TONGUE')
        self.stem()
        if fangs: self.put(self.box(166, 102, 167, 104) | self.box(173, 102, 174, 104), 'SHINE')

    def tongue(self, dx=0):
        t = self.box(167 + dx, 104, 173 + dx, 109); self.put(t, 'TONGUE'); self.put(self.box(168 + dx, 109, 172 + dx, 110), 'K')
        self.put(self.box(166 + dx, 105, 167 + dx, 109) | self.box(173 + dx, 105, 174 + dx, 109), 'K'); self.put(self.box(169 + dx, 104, 171 + dx, 107), 'NOSE')

    # ---- 小道具 ----
    def blush(self, big=False):
        for cx, cy in ((145, 97), (191, 97)):
            if big:
                self.put(self.ell(cx, cy + 1, 7, 4), 'BLUSH')
                for k in (-3, 0, 3): self.put(self.pen([(cx + k + 1, cy - 1), (cx + k - 1, cy + 3)], 1), 'RED')
            else: self.put(self.box(cx - 3, cy, cx + 4, cy + 4) | self.box(cx - 4, cy + 1, cx + 5, cy + 3), 'BLUSH')

    def drop(self, cx, cy, r=4):
        m = self.ell(cx, cy, r, r) | self.poly([(cx - r + .5, cy - 1), (cx, cy - r * 2.3), (cx + r - .5, cy - 1)])
        self.blob(m, 'TEAR', 1, 'TEAR_DK'); self.put(self.box(cx - 2, cy - 1, cx, cy + 2), 'TEAR_LT')

    def heart(self, cx, cy, r, t=1):
        m = self.ell(cx - r * .5, cy - r * .3, r * .56, r * .55) | self.ell(cx + r * .5, cy - r * .3, r * .56, r * .55) | \
            self.poly([(cx - r, cy - r * .1), (cx + r, cy - r * .1), (cx, cy + r)])
        self.blob(m, 'RED', t); self.put(self.ell(cx - r * .5, cy - r * .42, r * .22, r * .2), 'PINK')

    def star(self, cx, cy, r, t=1):
        p = [(cx + math.sin(i * math.pi / 5) * r * (1 if i % 2 == 0 else .47), cy - math.cos(i * math.pi / 5) * r * (1 if i % 2 == 0 else .47)) for i in range(10)]
        m = self.poly(p); self.blob(m, 'GOLD', t); self.put(self.ell(cx - r * .15, cy - r * .1, r * .3, r * .3), 'GOLD_LT')

    def glyph(self, rows, x, y, fill='SHINE', z=2, t=2):   # 点阵小符号
        m = np.zeros((HH, WW), bool)
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != '.': m |= self.box(x + i * z, y + j * z, x + (i + 1) * z, y + (j + 1) * z)
        self.blob(m, fill, t)

    def zzz(self):
        Z = ('######', '....#.', '...#..', '..#...', '.#....', '######'); self.glyph(Z, 170, 14, 'SHINE', 2, 1); self.glyph(Z, 158, 32, 'SHINE', 1, 1)

    def spiral(self, eye):
        cx, cy = eye; self.put(self.ell(cx, cy, 9.6, 9.2), 'K'); self.put(self.ell(cx, cy, 8, 7.6), 'SHINE')
        self.put(self.pen([(cx - .5 + math.cos(a) * a * .42, cy - .5 + math.sin(a) * a * .42) for a in np.arange(0, 16, .3)], 1) & self.ell(cx, cy, 8, 7.6), 'K')


# ---------- 表情表 ----------
BIG = dict(pupil=(5.9, 6.1)); LOOK = dict(pupil=(4.8, 5.4), shine=1); F = []
def face(key, name, group):
    def deco(fn):
        F.append((key, name, group, fn)); return fn
    return deco

@face('normal', '平静', '日常')
def _(f): pass
@face('big', '好奇', '日常')
def _(f): f.ball(EL); f.ball(ER)
@face('sulk', '不爽', '日常')
def _(f): f.lid(EL); f.lid(ER)
@face('speechless', '无语', '日常')
def _(f):
    f.clear_eye(); f.put(f.box(144, 83, 161, 86) | f.box(178, 83, 193, 86), 'K'); f.line_mouth([(164, 104), (175, 104)], 2); f.drop(203, 74, 4)
@face('sideeye', '斜眼看你', '日常')
def _(f):
    for e in (EL, ER): f.ball(e, look=(-3.4, 0), **LOOK); f.lid(e, -2, 0)
@face('drowsy', '好困', '日常')
def _(f):
    for e in (EL, ER): f.ball(e, look=(0, 2.4), **LOOK); f.lid(e, .5, -.16)

@face('happy', '舒服', '开心')
def _(f): f.joy(); f.blush(); f.w_mouth()
@face('laugh', '大笑', '开心')
def _(f): f.joy(); f.blush(); f.smile_open()
@face('excited', '惊喜', '开心')
def _(f):
    for e in (EL, ER): f.ball(e, pupil=(6.6, 6.4), look=(0, 0), r=(10, 9.4)); f.put(f.box(e[0] - 1, e[1] + 3, e[0] + 2, e[1] + 5), 'SHINE')
    f.smile_open(); f.blush()
@face('star', '星星眼', '开心')
def _(f): f.clear_eye(); f.star(*EL, 11); f.star(*ER, 11); f.smile_open()
@face('heart', '爱心眼', '开心')
def _(f): f.clear_eye(); f.heart(EL[0], EL[1] - 1, 9); f.heart(ER[0], ER[1] - 1, 9); f.w_mouth(); f.blush()
@face('wink', '眨眼', '开心')
def _(f): f.ball(EL); f.joy(ER); f.w_mouth(); f.blush()
@face('smug', '得意', '开心')
def _(f):
    for e in (EL, ER): f.ball(e, look=(2.4, 0), **LOOK); f.lid(e, -2, -.06)
    f.line_mouth([(163, 103), (165, 105), (169, 103), (171, 104), (175, 103), (178, 99)], 2)
@face('shy', '害羞', '开心')
def _(f):
    for e in (EL, ER): f.ball(e, look=(-2.6, 2.6), **LOOK); f.lid(e, -5, -.1)
    f.blush(True); f.line_mouth([(166, 104), (168, 103), (170, 104), (172, 103), (174, 104)], 1)

@face('pity', '委屈', '难过')
def _(f):
    for e in (EL, ER): f.ball(e, pupil=(6.2, 6.4)); f.lid(e, -5, -.3); f.put(f.ell(e[0], e[1] + 6.2, 5, 1.7), 'TEAR_LT')
    f.frown()
@face('teary', '泪汪汪', '难过')
def _(f):
    for e in (EL, ER): f.ball(e, pupil=(6.4, 6.4)); f.put(f.ell(e[0], e[1] + 5.4, 6, 2.6), 'TEAR'); f.put(f.ell(e[0], e[1] + 4.6, 4, 1.2), 'TEAR_LT')
    f.drop(144, 98, 3.4); f.drop(193, 98, 3.4); f.line_mouth([(163, 105), (165, 103), (167, 105), (170, 103), (172, 105), (174, 103), (176, 105)], 1)
@face('cry', '大哭', '难过')
def _(f):
    f.shut()
    for x in (148, 184):
        m = f.box(x, 90, x + 6, 122) | f.ell(x + 2.5, 122, 4.6, 3.6); f.blob(m, 'TEAR', 1, 'TEAR_DK'); f.put(f.box(x + 1, 91, x + 3, 121), 'TEAR_LT')
    f.big_open(7.5, 6.5, 109, False)
@face('awkward', '尴尬', '难过')
def _(f):
    f.clear_eye(); f.put(f.ell(*EL, 3.4, 3.8) | f.ell(*ER, 3.4, 3.8), 'K')
    f.line_mouth([(161, 105), (164, 102), (167, 105), (170, 102), (173, 105), (176, 102), (179, 105)], 2); f.drop(203, 74, 4); f.drop(135, 66, 3)

@face('angry', '生气', '炸毛')
def _(f):
    for e in (EL, ER): f.ball(e, pupil=(3.2, 4.6), look=(0, 1), shine=1); f.lid(e, -2.5, .42, 3)
    f.frown(); f.glyph(('.#..#.', '##..##', '......', '......', '##..##', '.#..#.'), 155, 21, 'RED', 3, 1)
@face('hiss', '哈气', '炸毛')
def _(f):
    for e in (EL, ER): f.ball(e, pupil=(1.8, 5), look=(0, 1), shine=1); f.lid(e, -2, .45, 3)
    f.big_open(10, 8, 110, True, True)
@face('shock', '吓到', '炸毛')
def _(f): f.ball(EL, (2.3, 3), (0, 0), 1); f.ball(ER, (2.3, 3), (0, 0), 1); f.meow((2, 3, 4, 4, 4, 3, 2), False)
@face('dizzy', '晕了', '炸毛')
def _(f): f.clear_eye(); f.spiral(EL); f.spiral(ER); f.line_mouth([(161, 105), (164, 102), (167, 105), (170, 102), (173, 105), (176, 102), (179, 105)], 2)
@face('confused', '疑惑', '炸毛')
def _(f):
    f.ball(EL, look=(1.5, -1.5), **LOOK); f.ball(ER, look=(1.5, -1.5), **LOOK); f.lid(ER, -2, 0)
    f.line_mouth([(165, 105), (169, 103), (174, 104)], 2); f.glyph(('.##.', '#..#', '...#', '..#.', '....', '..#.'), 158, 20, 'GOLD', 3, 2)

@face('meow', '喵', '吃喝玩睡')
def _(f): f.meow()
@face('lick', '馋了', '吃喝玩睡')
def _(f): f.w_mouth(); f.tongue()
@face('bleh', '略略略', '吃喝玩睡')
def _(f): f.squeeze(); f.w_mouth(); f.tongue(); f.blush()
@face('fish', '叼小鱼干', '吃喝玩睡')
def _(f):
    f.ball(EL); f.ball(ER); f.wipe(); f.stem()
    m = f.ell(166, 107, 15, 5.4) | f.poly([(178, 107), (192, 99), (189, 107), (192, 115)]); f.blob(m, 'FISH', 2)
    f.put(m & (YY < 105), 'TEAR_LT'); f.put(m & (YY > 109), 'FISH_DK'); f.put(f.box(156, 105, 158, 107), 'K')
    f.put(f.pen([(162, 103), (163, 107), (162, 111)], 1), 'FISH_DK'); f.put(f.pen([(170, 103), (170, 111)], 1) | f.pen([(175, 104), (175, 110)], 1), 'FISH_DK')
    f.put(f.pen([(163, 101), (169, 102), (176, 101)], 2), 'K')
@face('chew', '嚼嚼嚼', '吃喝玩睡')
def _(f):
    f.joy(); f.wipe(); f.stem()
    for cx in (158, 181): f.put(f.ell(cx, 104, 8, 6.4), 'WHITE'); f.put(f.ell(cx, 104, 8, 6.4) & ~f.ell(cx, 103, 8, 6.2), 'LID')
    f.put(f.pen([(166, 104), (168, 105), (171, 105), (173, 104)], 2), 'K'); f.blush()
    for x, y in ((163, 114), (177, 116), (170, 118)): f.put(f.box(x, y, x + 2, y + 2), 'BROWN')
@face('yawn', '打哈欠', '吃喝玩睡')
def _(f): f.squeeze(); f.big_open(8, 9.5, 111); f.drop(136, 88, 2.6)
@face('sleep', '睡着', '吃喝玩睡')
def _(f): f.shut()
@face('bubble', '睡出泡泡', '吃喝玩睡')
def _(f):
    f.shut(); f.zzz(); m = f.ell(182, 102, 8, 8); f.blob(m, 'TEAR_LT', 1, 'TEAR_DK'); f.put(m & ~f.ell(181, 101, 7.4, 7.4), 'TEAR'); f.put(f.ell(179, 98.5, 2, 2), 'SHINE')
@face('shades', '装酷', '吃喝玩睡')
def _(f):
    f.clear_eye(); m = f.box(128, 76, 207, 80) | f.poly([(139, 76), (166, 76), (163, 90), (158, 94), (146, 94), (141, 90)]) | f.poly([(173, 76), (199, 76), (197, 90), (192, 94), (180, 94), (175, 90)])
    f.put(m, 'K')
    for x in (146, 180): f.put((f.pen([(x + 6, 80), (x, 86)], 3) | f.pen([(x + 11, 80), (x + 5, 86)], 1)) & m, 'SHINE')
    f.line_mouth([(163, 103), (165, 105), (169, 103), (171, 104), (175, 103), (178, 99)], 2)

for _k, _n, _l in (('left', '看左边', (-3.6, 0)), ('right', '看右边', (3.6, 0)), ('up', '看上面', (0, -3)), ('down', '看下面', (0, 3))):
    face(_k, _n, '看方向')(lambda f, l=_l: (f.ball(EL, look=l, **LOOK), f.ball(ER, look=l, **LOOK)))


def build(key):
    f = Face(); next(x[3] for x in F if x[0] == key)(f); return Image.fromarray(f.g)

def caption_font(size):
    for name, index in [('NotoSansCJK-Bold.ttc', 2), ('msyhbd.ttc', 0), ('PingFang.ttc', 0)]:
        try:
            return ImageFont.truetype(name, size, index=index)
        except OSError:
            continue
    raise OSError('生成表情总览和标题需要 Noto Sans CJK、微软雅黑或苹方字体')


def text(sheet, s, cx, y, size=16, z=2, col='#17121a'):   # 1 位点阵字，放大后和像素画统一
    font = caption_font(size)
    b = font.getbbox(s); m = Image.new('1', (b[2] + 2, b[3] + 2)); d = ImageDraw.Draw(m); d.fontmode = '1'; d.text((0, 0), s, fill=1, font=font)
    m = m.crop(m.getbbox()); m = m.resize((m.width * z, m.height * z), Image.NEAREST); sheet.paste(col, (int(cx - m.width / 2), y), m)

def sheet(cols=6, z=2):
    cw, ch = WW * z + 24, HH * z + 60; rows = -(-len(F) // cols); im = Image.new('RGB', (cols * cw + 40, rows * ch + 40), '#8db3c7')
    for i, (k, n, *_r) in enumerate(F):
        x, y = 20 + i % cols * cw, 10 + i // cols * ch; p = build(k).resize((WW * z, HH * z), Image.NEAREST); im.paste(p, (x + 12, y), p); text(im, n, x + cw / 2 - 6, y + HH * z + 8)
    return im

if __name__ == '__main__':
    (ROOT / 'faces').mkdir(exist_ok=True); (ROOT / 'docs').mkdir(exist_ok=True)
    for k, *_r in F: build(k).save(ROOT / f'faces/{k}.png')
    sheet().save(ROOT / 'docs/faces.png')
    groups = {}                                       # 网页按这份清单显示表情
    for k, n, g, _f in F: groups.setdefault(g, []).append({'key': k, 'name': n})
    (ROOT / 'faces/faces.json').write_text(json.dumps([{'group': g, 'faces': v} for g, v in groups.items()], ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
    t = Image.new('RGBA', (74, 40)); text(t, '基米', 37, 2, 34, 1); t.crop(t.getbbox()).save(ROOT / 'art/title.png')
    print(len(F), '个表情')
