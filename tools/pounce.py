#!/usr/bin/env python3
"""扑着跑：后脚蹬地、腾空前伸、前爪接住、拱背收腿。横着 16 格。

用法：python tools/pounce.py        需要 numpy、pillow 和 scipy，做完再运行 tools/pack.py
"""
import math
import numpy as np
from PIL import Image
import anim
import run
from anim import F, REPO, clamp, tau

MS, STEP = 30, 8
AT = (-26, 42)  # 裁掉透明边以后，相对站姿的偏移
SHADE = (225, 201, 179, 255)

# 每行一帧。背部向两端各伸几格、后胯和肩膀的高度变化、头的前移和下沉。
# 头跟随肩膀但振幅较小，着地后略晚一拍下沉。坐标向右、向下为正。
POSES = [
    (-4,  -1,   2,  1, 10),   # 后脚着地
    (-4,   3,   2,  1, 11),
    (-3,   6,   0,  2, 10),
    (-1,   6,  -4,  4,  8),
    ( 2,   3,  -8,  7,  5),
    ( 5,  -2, -10, 10,  2),   # 后腿蹬出，前爪前送
    ( 7,  -7, -10, 12,  0),
    ( 8, -10,  -7, 13,  1),
    ( 7, -11,  -2, 13,  4),   # 前爪接住
    ( 5,  -9,   4, 11,  9),
    ( 2,  -6,   8,  8, 14),
    (-1,  -5,   9,  5, 17),
    (-3,  -6,   7,  3, 17),
    (-5,  -8,   4,  1, 14),   # 收腹，后腿从身下向前送
    (-5,  -9,   1,  0, 11),
    (-5,  -6,   0,  0,  9),
]
N = len(POSES)

# 落地帧、关节横坐标、爪子落点。左右相差一帧，交接时有两帧四脚离地。
LEGS = dict(HL=(1, 57, 72), HR=(0, 97, 112), FL=(8, 136, 173), FR=(9, 179, 212))
STANCE = 5
# 离地后的每一帧（相对落点的水平位置、脚抬多高、脚尖朝下的角度）。
SWING = {
    'H': [(-40, 7, 14), (-48, 16, 30), (-53, 23, 43), (-51, 28, 50),
          (-42, 28, 47), (-28, 26, 38), (-13, 24, 27), (0, 22, 14),
          (7, 20, 6), (10, 14, 2), (6, 6, 0)],
    'F': [(-40, 7, 12), (-47, 14, 24), (-53, 20, 32), (-53, 22, 35),
          (-47, 20, 32), (-35, 18, 23), (-19, 20, 7), (-3, 23, -14),
          (9, 24, -29), (12, 18, -26), (7, 8, -14)],
}


def footfall(name, i):
    start, _, touch = LEGS[name]
    q = (i - start) % N
    if q < STANCE:
        return touch - STEP * q, 0, 0
    dx, lift, angle = SWING[name[0]][q - STANCE]
    return touch + dx, lift, angle


def leg(name, hip, foot):
    """脚掌保持原尺寸，腿接到脚踝，收腿时上半截缩进身体。"""
    from scipy import ndimage as nd
    part = run.PARTS[name]
    width = 1.18 if name[0] == 'H' else 1.02
    ankle = part.length - run.PAW
    X, Y = run.X, run.Y

    def draw(at, angle, scale, lo, hi, taper=0):
        u, v = X - at[0], Y - at[1]
        s, c = math.sin(angle), math.cos(angle)
        along = (v * c - u * s) / scale
        across = (u * c + v * s) / width / (1 - taper * clamp(along / ankle))
        g = part.sample(across, along)
        g[(along < lo) | (along > hi)] = 0
        return g

    x, lift, turn = foot
    y = run.GROUND - lift
    r = math.radians(turn)
    s, c = math.sin(r), math.cos(r)
    paw = draw((x + part.length * s, y - part.length * c), r, 1, ankle - 2, 99)
    ax, ay = x + run.PAW * s, y - run.PAW * c
    tilt = min(1, abs(ax - hip[0]) / 45)
    ay -= 3 * tilt
    dx, dy = ax - hip[0], ay - hip[1]
    angle = -math.atan2(dx, dy)
    length = max(math.hypot(dx, dy), .72 * ankle)
    start = ax + length * math.sin(angle), ay - length * math.cos(angle)
    out = draw(start, angle, length / ankle, -99, ankle + 3, .34 * tilt)
    if not lift:
        out[Y > y - run.PAW + 2 + 5 * tilt - run.ZIG[X % 11]] = 0
    m = paw[..., 3] > 0
    out[m] = paw[m]
    # 只补脚踝接缝，保留爪尖的轮廓。
    a = out[..., 3] > 0
    seam = nd.binary_closing(a, iterations=2) & ~a & (Y <= run.GROUND - 3)
    if seam.any():
        n = nd.distance_transform_edt(~a, return_distances=False, return_indices=True)
        out[seam] = out[n[0][seam], n[1][seam]]
    return out


def split(source=None):
    """把头单独取出，伸背时脸和耳朵仍保持原来的形状。拎起动作也用这两个零件。"""
    from scipy import ndimage as nd
    X, Y = run.X, run.Y
    S = run.SRC if source is None else source
    art = np.zeros(X.shape, bool); y, x = 12 - F.OY, 92 - F.OX; h, w = anim.HEADART.shape[:2]; art[y:y + h, x:x + w] = anim.HEADART[..., 3] > 0
    chin = 135 - np.abs((X - 158) / 56) ** 2.4 * 26 + run.ZIG[X % 11]; m = art & (S[..., 3] > 0) & (Y <= chin); edge = run.isdark(S) & run.grow8(S[..., 3] == 0, 2)
    head = np.zeros_like(S); head[m & ~edge] = S[m & ~edge]
    body = run.TORSO.copy(); body[art & (Y < np.interp(X, [100, 112, 125, 150, 216], [88, 92, 100, 112, 120]))] = 0
    on = body[..., 3] > 0; mane = on & art & (X < 140) & (Y < 132); mane |= on & (body[..., :3].astype(int).sum(-1) > 690) & (X > 92) & (X < 140) & (Y < 122); back = on & ~art & ~mane & ~run.isdark(body) & (X < 125) & (Y < 135)      # 原来脸颊的白毛露出来的地方，换成背上的毛
    n = nd.distance_transform_edt(~back, return_distances=False, return_indices=True); body[mane] = body[n[0][mane], n[1][mane]]; return head, body


def pose(i, head, torso):
    from scipy import ndimage as nd
    X, Y = run.X, run.Y
    reach, rear, front, hx, hy = POSES[i]
    f = anim.Cat()

    # 只在腰背间伸缩。前肩和后胯分别带动身子，收腿时背部拱起。
    spine = clamp((X - (56 - reach)) / (48 + 2 * reach))
    dx = reach * (2 * spine - 1)
    arch = (8 - reach) * .4 * np.sin(spine * math.pi)
    body = f.pull(dx, rear + (front - rear) * spine - arch, torso)

    def limb(name):
        hind = name[0] == 'H'
        foot = footfall(name, i)
        joint = LEGS[name][1] + (-reach if hind else reach)
        # 腿伸远时肩胯跟着送出去一点。
        joint += np.clip(foot[0] - joint - 26, 0, 12) - np.clip(joint - foot[0] - 24, 0, 6)
        return leg(name, (joint, run.PARTS[name].pivot[1] + (rear if hind else front)), foot)

    out = run.assemble(body, limb)
    a = out[..., 3] > 0
    labels, _ = nd.label(~a)
    hole = (np.bincount(labels.ravel())[labels] < 16) & ~a
    if hole.any():
        near = nd.distance_transform_edt(~(a & ~run.isdark(out)), return_distances=False, return_indices=True)
        out[hole] = out[near[0][hole], near[1][hole]]
        a |= hole
    out[F.Face.grow(a & ~run.isdark(out), 2) & ~a] = run.BLACK

    h = f.pull(hx, hy, head)
    m = h[..., 3] > 0
    under = run.grow8(m, 1) | np.roll(m, 3, 0)
    light = (out[..., :3].astype(int).sum(-1) > 640) & (out[..., 3] > 0)
    out[under & ~m & light & (Y > 120)] = SHADE
    out = run.put(out, h, True)

    root = 118 + rear
    tip = clamp((14 + root - Y) / 100)
    sway = (-27 + 4 * np.cos(i * tau / N - .8 * tip)) * (.75 + .25 * tip)
    f.g = run.put(out, run.TAIL.draw((54 - reach, root), sway), False)
    anim.seal(f.g)
    anim.pinholes(f.g)
    f.tidy()
    run.crumbs(f.g, 16)
    return f.g


def frames():
    run.setup((130, 40, 70, 20))
    head, torso = split()
    return run.crop([pose(i, head, torso) for i in range(N)])


def build():
    fr, at = frames()
    assert at == AT, f'偏移变了，请把 AT 改成 {at}'
    g = np.concatenate(fr, 1)
    g[g[..., 3] == 0] = 0
    Image.fromarray(g).save(REPO / 'art/pounce.png', optimize=True)
    print(g.shape)


if __name__ == '__main__':
    build()
