"""拎起动作的关键帧。运行 python tools/pack.py --held 更新游戏动画。

沿用小跑的四肢和扑跑的头、躯干。后胯随重量下沉，肩膀和前爪独立活动。
头部使用原来的表情画笔，各动作共用起手和落地。拖动惯性由 pet.js 处理。
"""
from functools import lru_cache
from math import cos, sin, tau
import numpy as np
from PIL import Image

import anim
import pounce
import run
from anim import F


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


class Rig:
    def __init__(self):
        run.setup((78, 35, 68, 85))
        _, body = pounce.split()
        a = body[..., 3] > 0
        self.body = run.Part(body, a & ~(run.isdark(body) & run.grow8(~a, 2)), (139, 112))
        # 转向正面时，白色胸毛从下巴一直铺到腹部。毛尖随腰和胯一起转。
        bib = anim.Cat()
        bib.g[:] = 0
        bib.put(bib.poly([(119, 103), (178, 104), (193, 120), (181, 142),
                          (186, 140), (183, 165), (178, 160), (174, 180),
                          (170, 176), (164, 198), (159, 193), (150, 207),
                          (148, 201), (137, 212), (137, 203), (126, 202),
                          (129, 198), (117, 190), (122, 188), (114, 167),
                          (120, 170), (117, 151), (122, 156)]), 'CREAM2')
        bib.put(bib.poly([(125, 113), (178, 119), (176, 155), (169, 148),
                          (170, 173), (164, 166), (158, 186), (155, 179),
                          (143, 198), (144, 188), (133, 194), (134, 183),
                          (124, 179), (128, 175), (122, 158), (130, 165)]), 'WHITE')
        bib.put(bib.poly([(139, 134), (149, 152), (150, 146), (158, 157),
                          (164, 134)]), 'CREAM2')
        self.bib = run.Part(bib.g, bib.g[..., 3] > 0, (153, 120))

    @lru_cache(maxsize=16)
    def head(self, expression):
        f = anim.Cat()
        if expression == 'look':
            f.eyes(0, -2, True)
        elif expression == 'blink':
            f.shut()
        elif expression == 'happy':
            f.joy()
            f.w_mouth()
        elif expression == 'surprise':
            f.eyes(0, -1.2, True)
            f.big_open(4, 4, 106, False)
        elif expression == 'paddle':
            f.eyes(0, .8, True)
            f.meow()
        elif expression != 'normal':
            raise ValueError(expression)
        h, _ = pounce.split(f.g)
        return run.Part(h, h[..., 3] > 0, (158, 82))

    def limb(self, name, joint, foot):
        x, y, angle = foot
        return pounce.leg(name, joint, (x, run.GROUND - y, angle))

    def pose(self, lift=1., face='look', tilt=0, nod=0, sag=0, tail=-85, curl=0,
             left=(126, 186, 26), right=(181, 181, 16),
             hind_l=(119, 245, 32), hind_r=(165, 243, 18)):
        s = lift
        body = self.body.draw(mix((139, 112), (139, 120 + sag), s), -79 * s,
                              1 + .05 * s, 1 - .12 * s)
        # 原本水平的猫背转下来后会在腋下多凸一块。把侧腹收进前臂后面，留下毛尖。
        if s > .5:
            side = np.interp(run.Y - sag,
                             [120, 141, 153, 157, 160, 170, 174, 178, 187, 192, 205],
                             [125, 119, 116, 118, 115, 117, 115, 118, 119, 122, 125])
            body[run.X < side - 95 * (1 - s)] = 0
        out = np.zeros_like(body)

        def over(g, edge=None, shade=False):
            m = g[..., 3] > 0
            if edge is not None:
                seam = F.Face.grow(m, 2) & ~m & (out[..., 3] > 0) & edge
                out[seam] = (*F.C['BROWN'], 255) if shade else run.BLACK
            out[m] = g[m]

        # 胯和脚各有自己的轨迹，脚尖比膝盖晚一点收回。
        for name, base, hip, end in [('HR', 99, 163, hind_r), ('HL', 60, 125, hind_l)]:
            joint = mix((base, 151), (hip, 196 + sag), s)
            foot = mix((base, 200, 0), end, s)
            over(self.limb(name, joint, foot), True)
        over(body)
        chest = self.bib.draw((153, 120 + s * sag), 26 * (1 - s), .42 + .58 * s, .55 + .45 * s)
        m = (chest[..., 3] > 0) & (body[..., 3] > 0) & ~run.isdark(body)
        out[m] = chest[m]
        for name, base, hip, end in [('FR', 179, 179, right), ('FL', 136, 135, left)]:
            joint = mix((base, 151), (hip, 134 + sag), s)
            if name == 'FL':
                end = (end[0] - 9 * anim.clamp((end[1] - 158) / 20), end[1], end[2] - 14)
            g = self.limb(name, joint, mix((base, 200, 0), end, s))
            if name == 'FL' and s > .5:
                # 肩膀埋在颈毛下面，不让站姿切下来的整块肩纹盖到肚皮上。
                dx = run.X - joint[0]
                dy = run.Y - joint[1]
                edge = 2 + .36 * dx + run.ZIG[run.X % 11] - 24 * (1 - s)
                g[(dy < edge) & (body[..., 3] > 0)] = 0
            over(g, run.Y > joint[1] + 15, True)
        # 外轮廓保持两格深色，胸口和腿之间用毛色阴影。
        fur = (out[..., 3] > 0) & ~run.isdark(out)
        out[F.Face.grow(fur, 2) & (out[..., 3] == 0)] = run.BLACK
        head = self.head(face).draw((158, 82 + nod), tilt)
        out = run.put(out, head, True)
        root = mix((54, 118), (116, 189 + sag), s)
        reach = anim.clamp(np.hypot(run.X - root[0], run.Y - root[1]) / 108)
        out = run.put(out, run.TAIL.draw(root, tail + curl * reach ** 2, 1 - .12 * s), False)
        f = anim.Cat()
        f.g = out
        anim.seal(out)
        anim.pinholes(out)
        f.tidy()
        run.crumbs(out, 12)
        return out


def cuddle(r):
    # 前爪在胸前合拢，后腿跟着缩起，眼睛慢半拍弯起来。
    amount = [0, .22, .52, .8, .97, 1, 1, .94, .91, .96, 1, 1, .86, .63, .32, .08]
    times = [80, 68, 70, 80, 95, 145, 190, 145, 130, 130, 170, 190, 110, 85, 78, 155]
    for i, (k, ms) in enumerate(zip(amount, times)):
        t = tau * i / len(amount)
        face = 'happy' if 4 <= i <= 12 else 'blink' if i in (3, 13) else 'look'
        yield r.pose(face=face, tilt=6*k, nod=4*k + 2*k*sin(2*t), sag=-2*k,
                     left=mix((126, 186, 26), (147, 157 + 3*sin(2*t), -18), k),
                     right=mix((181, 181, 16), (161, 159 - 3*sin(2*t), 34), k),
                     hind_l=mix((119, 245, 32), (119, 225, 20), k),
                     hind_r=mix((165, 243, 18), (170, 226, 5), k),
                     tail=-85 + 14*k, curl=36*k), ms


def paddle(r):
    # 伸出一侧前爪时同侧后腿屈起，左右交替。脚掌的大小不跟着变。
    for i in range(16):
        t = tau * i / 8
        k = min(1, i / 2, (16 - i) / 2)
        x, y = sin(t) * k, cos(t) * k
        face = 'surprise' if i < 3 else 'paddle' if i <= 10 else 'blink' if i == 13 else 'look'
        yield r.pose(face=face, tilt=3*x, nod=2*y, sag=-2*y,
                     left=(126 - 9*k + 9*y, 186 - 13*k + 16*x, 26 - 20*k + 12*y),
                     right=(181 + 10*k - 8*y, 181 - 11*k - 16*x, 16 - 20*k + 11*y),
                     hind_l=(119 - 7*k - 7*y, 245 - 11*k - 12*x, 32 - 10*y),
                     hind_r=(165 + 6*k + 7*y, 243 - 11*k + 12*x, 18 - 12*y),
                     tail=-85 + 12*k + 7*x, curl=10*k - 6*y), 62 if i < 15 else 180


def classic(_rig):
    """原版 5 个角度、两种表情，按原来的先惊讶后委屈播放。"""
    with Image.open(anim.REPO / 'art/held.png') as sheet:
        poses = np.split(np.array(sheet.convert('RGBA')), 10, 1)
    x, y = -36 - F.OX - 11, 42 - F.OY - 21
    for i, ms in [(2, 55), (3, 80), (4, 100), (3, 80), (2, 80), (1, 95), (2, 210),
                  (7, 120), (6, 120), (7, 180), (8, 120), (7, 1150)]:
        image = np.zeros_like(run.SRC)
        h, w = poses[i].shape[:2]
        image[y:y+h, x:x+w] = poses[i]
        yield image, ms


ACTIONS = (
    ('classic', '原版', classic),
    ('paddle', '踩空气', paddle),
    ('cuddle', '抱爪', cuddle),
)


def frames():
    rig = Rig()
    out = [rig.pose(lift=s, face='normal' if i == 0 else 'look', tail=tail)
           for i, (s, tail) in enumerate([(.12, -4), (.34, -14), (.61, -37), (.84, -66)])]
    # 松手时先张开四肢找落点，低头缓冲，恢复站姿。
    out += [rig.pose(lift=s, face='look' if i < 2 else 'blink', tail=tail, nod=2 + 2*i)
            for i, (s, tail) in enumerate([(.8, -70), (.5, -47), (.23, -21), (.03, -6)])]
    actions = []
    for key, label, fn in ACTIONS:
        times = []
        actions.append(dict(key=key, label=label, first=len(out), times=times))
        for image, ms in fn(rig):
            times.append(ms)
            out.append(image)
    frames, (x, y) = run.crop(out)
    return frames, (x, y - anim.LEG), actions
