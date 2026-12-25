#!/usr/bin/env python3
"""被拎起来：后脖子提着，屁股往下坠，腿和尾巴垂下来，头和身子一起左右晃。

身子、头、腿和尾巴都是站姿原图，大小和毛都不变，只绕着脖子转（零件在 tools/run.py、tools/pounce.py 里拆好）。
10 格：前 5 格是吓到的脸，后 5 格是委屈的脸，各是同一个姿势的 5 个角度。桌宠刚拎起来时晃一下，然后停在中间那格。
结果存成 art/held.png，横着 10 格。

用法：python3 tools/held.py        需要 numpy、pillow 和 scipy，做完再运行 tools/pack.py
"""
import math
import numpy as np
from PIL import Image
import anim
import run
import pounce
from anim import F, REPO

N, SWING, SAG, AT = 5, 3.5, 33, (-36, 42)             # 几格、每格差几度、屁股坠下去几度、图相对普通一格的偏移（和 pack.py 里一致）
NECK, NAPE, NOD = (150, 105), (158, 45), 4         # 身子绕脖子转；头绕着被捏住的地方转，每格歪几度
run.PAD = (110, 40, 60, 110); run.setup(); pounce.X, pounce.Y, pounce.S = run.X, run.Y, run.SRC; X, Y, K = run.X, run.Y, run.BLACK
_, BODY = pounce.split(); BODY = run.Part(BODY, (BODY[..., 3] > 0) & ~(run.isdark(BODY) & run.grow8(BODY[..., 3] == 0, 2)), NECK)

def face(key):
    """带表情的头，做成能转的零件。不要腮红。"""
    blush, F.Face.blush = F.Face.blush, lambda *a, **k: None; f = anim.Cat(); next(fn for k, _, _, fn in F.F if k == key)(f); F.Face.blush = blush
    plain = pounce.S; pounce.S = f.g; h, _ = pounce.split(); pounce.S = plain; return run.Part(h, h[..., 3] > 0, NAPE)
FACES = [face('shock'), face('pity')]

def spin(x, y, deg, at=NECK, to=None):             # 身上的一点绕 at 转，再跟着 at 挪到 to
    a = math.radians(deg); u, v = x - at[0], y - at[1]; to = to or at; return to[0] + u * math.cos(a) - v * math.sin(a), to[1] + u * math.sin(a) + v * math.cos(a)

def pose(head, i):
    P = run.PARTS; out = np.zeros_like(run.SRC); t = i * SWING; a = t - SAG; leg = t * 2; neck = spin(*NECK, i * NOD, NAPE)
    def lay(name, at, deg, wide, over):            # 腿：压在别的腿上的地方描黑边，和身子连着的地方不描
        g = P[name].draw(spin(*at, a, NECK, neck), leg + deg, 1.12, wide); m = g[..., 3] > 0; out[F.Face.grow(m, 2) & ~m & over] = K; out[m] = g[m]; return m
    lay('HR', (97, 150), -20, 1.12, False); lay('FR', (176, 148), -17, 1, out[..., 3] > 0)
    b = BODY.draw(neck, a); m = b[..., 3] > 0; far = (out[..., 3] > 0) & ~m; out[m] = b[m]
    far &= ~lay('HL', (60, 149), -6, 1.15, far); lay('FL', (134, 147), -2, 1, far)
    on = out[..., 3] > 0; out[F.Face.grow(on & ~run.isdark(out), 2) & ~on] = K
    out = run.put(out, head.draw(NAPE, i * NOD), True); out = run.put(out, run.TAIL.draw(spin(56, 120, a, NECK, neck), -82 + t * 2), False)
    f = anim.Cat(); f.g = out; anim.seal(f.g); anim.pinholes(f.g); f.tidy(); run.crumbs(f.g, 16); return f.g

if __name__ == '__main__':
    fr = [pose(h, i - N // 2) for h in FACES for i in range(N)]; ys, xs = np.nonzero(np.any([g[..., 3] > 0 for g in fr], 0)); a, b, c, e = ys.min() - 1, ys.max() + 2, xs.min() - 1, xs.max() + 2
    at = (int(c + F.OX + 11), int(a + F.OY + 21)); assert at == AT, '偏移变了，AT 和 pack.py 都要改'
    g = np.concatenate([g[a:b, c:e] for g in fr], 1); g[g[..., 3] == 0] = 0; Image.fromarray(g).save(REPO / 'art/held.png', optimize=True); print(g.shape)
