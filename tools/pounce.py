#!/usr/bin/env python3
"""扑着跑：像抓老鼠。身子压低，后脚踩住蹬出去，前爪往前够；前脚接住，后腿再收上来。

身体、头、尾巴和四条腿都来自站姿原图（零件在 tools/run.py 里拆好），只在背中间伸缩几格。
脸一格不改，每一帧都有两只脚踩在地上。结果存成 art/pounce.png，横着 12 格。

用法：python3 tools/pounce.py        需要 numpy、pillow 和 scipy，做完再运行 tools/pack.py
"""
import math
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import anim
import run
from anim import F, LEG, REPO, sin, tau

N, STEP, G = 12, 10, 196                          # 帧数、每帧前进几格（和 pack.py 里一致）、脚底在哪一行
LONG, SHORT, LOW = 14, -4, 14                     # 最长多几格、缩起来少几格、身子压低几格
AT = (-18, 43)                                    # 图相对普通一格的偏移（和 pack.py 里一致）
run.PAD = (130, 40, 70, 20); run.setup(); X, Y, S, K = run.X, run.Y, run.SRC, run.BLACK

def leg(name,hip,foot,turn):
    """一条腿：从胯/肩膀 hip 连到脚 foot。爪子始终是原来的大小，转 turn 度；踩地时是 0，平放。上面的腿自己伸缩。"""
    part=run.PARTS[name]; w=1.18 if name[0]=='H' else 1.02; P=run.PAW; an=part.length-P
    def draw(at,deg,k,lo,hi,thin=0):                          # 只画腿上 lo~hi 这一段；thin：往脚踝收细多少
        a=math.radians(deg); u,v=X-at[0],Y-at[1]; sv=(-u*math.sin(a)+v*math.cos(a))/k; su=(u*math.cos(a)+v*math.sin(a))/w/(1-thin*np.clip(sv/an,0,1)); i,j=np.floor((sv+part.y+.5)*8).astype(int),np.floor((su+part.x+.5)*8).astype(int)
        ok=(i>=0)&(i<part.c.shape[0])&(j>=0)&(j<part.c.shape[1])&(sv>=lo)&(sv<=hi); c=np.full(X.shape,-1); c[ok]=part.c[i[ok],j[ok]]; return run.paint(c)
    r=math.radians(turn); x,y=foot
    for _ in range(4):
        ax,ay=x+P*math.sin(r),y-P*math.cos(r); q=draw((x+part.length*math.sin(r),y-part.length*math.cos(r)),turn,1,an-2,99)      # 爪子
        low=np.nonzero((q[...,3]>0).any(1))[0].max()+F.OY
        if turn==0 or low<=G-2: break
        y-=low-(G-2)
    tilt=min(1,abs(ax-hip[0])/45); ay-=3*tilt; dx,dy=ax-hip[0],ay-hip[1]; dist=math.hypot(dx,dy); deg=-math.degrees(math.atan2(dx,dy)); least=.72*an
    if dist<least: hip=(ax-dx/dist*least,ay-dy/dist*least); dist=least                                 # 收腿：上半截缩进身体里，不压扁
    o=draw(hip,deg,dist/an,-99,an+3,.34*tilt); m=q[...,3]>0
    if turn==0: o[Y>y-P+2+5*tilt-run.ZIG[X%11]]=0
    o[m]=q[m]; a=o[...,3]>0; c=nd.binary_closing(np.pad(a,6),iterations=2)[6:-6,6:-6]&~a&(Y<=G-3)      # 脚踝接缝补平
    n=nd.distance_transform_edt(~a,return_distances=False,return_indices=True); o[c]=o[n[0][c],n[1][c]]; return o

# 节奏：0 是缩着，1 是伸到最长。蹲住蓄力三帧，两帧弹出去，伸着停三帧，三帧收回来
BEAT=[0,.04,.30,.80,1,1,.97,.80,.46,.18,.04,0]
HIND=5                                                       # 后腿多长几格
PH=dict(HL=0,HR=1/12,FL=.5,FR=7/12); BASE=dict(HL=57,HR=97,FL=136,FR=179); TOUCH=dict(HL=80,HR=119,FL=190,FR=231); DOWN=.5
def beat(p,lag=0): return float(np.interp(((p-lag)%1)*12,range(13),BEAT+[BEAT[0]]))
def warp(s,arch):
    a,b=56,104; x0,x1=a-s/2,b+s/2; src=np.where(X<x0,X+s/2,np.where(X>x1,X-s/2,a+(X-x0)*(b-a)/(x1-x0))); return X-src, -arch*np.sin(np.clip((src-44)/(112-44),0,1)*math.pi)
# 头：单独拿出来，扑出去时往前、往下压，下巴盖住胸前的毛，不然像坐着的头直直插在身子上
def split():
    art = np.zeros(X.shape, bool); y, x = 12 - F.OY, 92 - F.OX; h, w = anim.HEADART.shape[:2]; art[y:y + h, x:x + w] = anim.HEADART[..., 3] > 0
    chin = 135 - np.abs((X - 158) / 56) ** 2.4 * 26 + run.ZIG[X % 11]; m = art & (S[..., 3] > 0) & (Y <= chin); edge = run.isdark(S) & run.grow8(S[..., 3] == 0, 2)
    head = np.zeros_like(S); head[m & ~edge] = S[m & ~edge]
    body = run.TORSO.copy(); body[art & (Y < np.interp(X, [100, 112, 125, 150, 216], [88, 92, 100, 112, 120]))] = 0
    on = body[..., 3] > 0; mane = on & art & (X < 140) & (Y < 132); mane |= on & (body[..., :3].astype(int).sum(-1) > 690) & (X > 92) & (X < 140) & (Y < 122); back = on & ~art & ~mane & ~run.isdark(body) & (X < 125) & (Y < 135)      # 原来脸颊的白毛露出来的地方，换成背上的毛
    n = nd.distance_transform_edt(~back, return_distances=False, return_indices=True); body[mane] = body[n[0][mane], n[1][mane]]; return head, body
HEAD, BODY = split(); SHADE = (225, 201, 179, 255)
def nod(st): return round(3 + 8 * st), round(7 + 8 * st)      # 头往前、往下几格
def pose(p):
    st=beat(p); s=2*round((SHORT+(LONG-SHORT)*st)/2); base=LOW-LEG
    rise=sin((p-.10)*tau)                                    # 弹出去时前身先抬起来，落地时前身沉下去、屁股抬起来
    uh=round(base+2*st+2.5*rise)-HIND; uf=round(base+2*st-5*rise)
    f=anim.Cat(); w=np.clip((X-50)/75,0,1); dx,arc=warp(s,3*(1-st)); g=f.pull(dx,anim.rnd(uh*(1-w)+uf*w+arc),BODY); a=g[...,3]>0; g[a&run.isdark(g)&(Y>148)&run.grow8(~a,2)]=0; a=g[...,3]>0
    travel=STEP*DOWN*N
    def limb(n):
        q=(p-PH[n]+1e-9)%1; hind=n[0]=='H'; px=BASE[n]+(-s/2 if hind else s/2); part=run.PARTS[n]; A=TOUCH[n]; Z=A-travel; turn=0
        if q<DOWN: x,y=A-travel*q/DOWN,G
        else:
            t=(q-DOWN)/(1-DOWN)
            if hind: x=np.interp(t,[0,.2,.5,.8,1],[Z,Z-2,(A+Z)/2-4,A-2,A]); y=G-np.interp(t,[0,.2,.5,.8,1],[3,10,13,9,3]); turn=np.interp(t,[0,.2,.5,.8,1],[24,46,30,8,1])
            else: x=np.interp(t,[0,.2,.45,.75,1],[Z,Z+4,(A+Z)/2+16,A+12,A]); y=G-np.interp(t,[0,.2,.45,.75,1],[3,10,17,19,3]); turn=np.interp(t,[0,.2,.45,.75,1],[14,20,-24,-46,-8])
            turn=float(turn) or .1
        px+=np.clip(x-px-26,0,14)-np.clip(px-x-24,0,6)          # 腿伸得远时，肩膀和胯也跟着送出去
        return leg(n,(float(px),part.pivot[1]+(uh if hind else uf)),(float(x),float(y)),turn)
    out=np.zeros_like(S)
    for n in ('HR','FR'): o=limb(n); m=o[...,3]>0; out[F.Face.grow(m,2)&~m&(out[...,3]>0)]=K; out[m]=o[m]
    far=(out[...,3]>0)&~a; out[a]=g[a]
    for n in ('HL','FL'): o=limb(n); m=o[...,3]>0; out[F.Face.grow(m,2)&~m&far]=K; out[m]=o[m]; far&=~m
    a=out[...,3]>0; lab,c=nd.label(~a); size=np.bincount(lab.ravel()); hole=(size[lab]<16)&~a                  # 腿和身体之间的小窟窿补上毛
    if hole.any(): near=nd.distance_transform_edt(~(a&~run.isdark(out)),return_distances=False,return_indices=True); out[hole]=out[near[0][hole],near[1][hole]]; a|=hole
    out[F.Face.grow(a&~run.isdark(out),2)&~a]=K
    hx,hy=nod(st); h=f.pull(round(s/2)+hx,uf+hy,HEAD); m=h[...,3]>0; under=run.grow8(m,1)|np.roll(m,3,0); light=(out[...,:3].astype(int).sum(-1)>640)&(out[...,3]>0)
    out[under&~m&light&(Y>120)]=SHADE; out=run.put(out,h,True)                                              # 下巴底下一道浅影子，头和胸口分得开
    root=118+uh; sway=(-14-13*beat(p,.08))*np.clip((14+root-Y)/100,0,1)**1.1; f.g=run.put(out,run.TAIL.draw((54-s/2,root),sway),False)
    anim.seal(f.g); anim.pinholes(f.g); f.tidy(); run.crumbs(f.g,16); return f.g


if __name__ == '__main__':
    fr = [pose(i / N) for i in range(N)]; ys, xs = np.nonzero(np.any([g[..., 3] > 0 for g in fr], 0)); a, b, c, e = ys.min() - 1, ys.max() + 2, xs.min() - 1, xs.max() + 2
    assert (c + F.OX + 11, a + F.OY + 21 + LEG) == AT, '偏移变了，AT 和 pack.py 都要改'
    g = np.concatenate([g[a:b, c:e] for g in fr], 1); g[g[..., 3] == 0] = 0; Image.fromarray(g).save(REPO / 'art/pounce.png', optimize=True); print(g.shape)
