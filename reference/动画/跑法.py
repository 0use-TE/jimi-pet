import sys, os, math, json
from pathlib import Path
REPO=Path(os.environ['REPO']); sys.path.insert(0,str(REPO/'tools')); sys.dont_write_bytecode=True
import numpy as np
from PIL import Image
import anim
from anim import F, EL, ER, NX, BIG, LOOK, clamp, rnd, sin, cos, pi, tau
PAD=(int(os.environ.get("PADL",84)),40,40,10)            # 左上右下
GROUND=197
def stage():
    l,t,r,b=PAD; F.HEAD=np.pad(anim.STAND,((t,b),(l,r),(0,0))); F.HH,F.WW=F.HEAD.shape[:2]; F.OX,F.OY=1-l,5-t
    F.YY,F.XX=np.mgrid[F.OY:F.OY+F.HH,F.OX:F.OX+F.WW]
def flood(seed,lim):
    from collections import deque
    m=np.zeros_like(lim); q=deque([(seed[1]-F.OY,seed[0]-F.OX)]); m[q[0]]=True
    while q:
        y,x=q.popleft()
        for a,b in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0<=a<lim.shape[0] and 0<=b<lim.shape[1] and lim[a,b] and not m[a,b]: m[a,b]=True; q.append((a,b))
    return m
def grow8(m,t):
    for _ in range(t):
        p=np.pad(m,1); m=np.any([p[1+i:p.shape[0]-1+i,1+j:p.shape[1]-1+j] for i in(-1,0,1) for j in(-1,0,1)],axis=0)
    return m
stage()
_a=F.HEAD[...,3]>0; _k=np.any([(F.HEAD[...,:3]==F.C[c]).all(-1) for c in('K','K1','K14')],axis=0)
TF=flood((40,60),_a&~_k); BF=flood((80,130),_a&~_k)
assert not (TF&BF).any()
_tk=_a&_k&(F.XX<84)&(F.YY<140)                          # 尾巴这一片的描边
TL=(TF|_tk&grow8(TF,4))&~BF                                 # 尾巴和它的描边
BODYM=_a&~TF&~(_tk&~grow8(BF,2))                      # 身体（含和尾巴共用的那段描边）

class Run(anim.Cat):
    LX={}
    belly=False                                         # True：远处那条后腿整块平移，肚子底边修成毛边
    post=()
    def legs2(self,warp,legs,only=None):
        """和 anim.Cat.legs 一样单独摆腿，不过身体可以按 (x,y) 弯。"""
        old=self.g.copy(); near={k:self.legmask(k) for k in self.LEGS}
        body=self.g.copy(); body[np.any(list(near.values()),axis=0)]=0; top=np.zeros_like(old)
        if legs is not None:
            for k in ('HR','FR','HL','FL'):
                y0,y1=self.LEGS[k]; dx,up=legs.get(k,(0,0)); g=old.copy()
                if k=='HR' and self.belly:
                    g[~(near[k]|self.box(94,160,120,172)&(old[...,3]>0))]=0; c=warp(self.LX.get(k,100),173); g=self.pull(dx+c[0],c[1]-up,g); o=g[...,3]>0; top[o]=g[o]; continue
                g[~near[k]]=0
                q=clamp((F.YY-y0)/(y1-y0-9)); a=warp(F.XX,F.YY); c=warp(self.LX.get(k,self.LEGX[k]),173); qw=clamp((F.YY-y0)/7)
                vx,vy=(b*(1-qw)+e*qw for b,e in zip(a,c)); g=self.pull(dx*q+vx,-up*q+vy,g); o=g[...,3]>0; top[o]=g[o]
        w=warp(F.XX,F.YY)
        if self.belly: zig=np.array([0,1,3,4,2,1,0,2,3,1])[F.XX%10]; body[self.box(86,150,123,200)&(F.YY>=166+zig)]=0
        body=self.pull(*w,body); old=self.pull(*w,old); o=body[...,3]>0; top[o]=body[o]
        if self.belly:                                # 毛边描 2 格粗的线
            bx=(F.XX>=70)&(F.XX<140)&(F.YY>150); e=self.grow(o,2)&~o&bx&(top[...,3]==0)
            fur=o&~np.any([(top[...,:3]==F.C[c]).all(-1) for c in('K','K1','K14')],axis=0); under=np.zeros_like(o); under[2:]=fur[:-2]; under[1:]|=fur[:-1]; e&=under; top[e]=(*F.C['K'],255)
        if legs is not None and not self.belly:
            a=top[...,3]>0; pad=np.pad(a,((0,0),(5,5)))
            lf=np.any([pad[:,5-k:-5-k] for k in(1,2,3,4)],axis=0); rt=np.any([pad[:,5+k:pad.shape[1]-5+k] for k in(1,2,3,4)],axis=0)
            hole=~a&lf&rt&(old[...,3]>0)&(F.YY<178); top[hole]=old[hole]
        self.g=top; self.tidy()
    def tilt(self,deg,cx=110,cy=165): super().tilt(deg,cx,cy)

def pose(f,tail=(0,0,0),tmove=(0,0),puff=0,legs={},warp=None,squash=0,tilt=0,pivot=(110,150),h=0):
    warp=warp or (lambda x,y:(0,0)); z=lambda x,y:tuple(np.broadcast_to(np.asarray(v,float),np.broadcast(x,y).shape) for v in warp(x,y))
    T=f.g.copy(); T[~TL]=0; f.g[~BODYM]=0
    f.legs2(z,legs); body=f.g
    if squash: f.squash(squash,((108,121),(122,164))); body=f.g
    deg,sway,th=tail; f.g=T; s=clamp((122-F.YY)/112); dx=sway*s**1.3*np.sin(th-1.1*s)
    if puff: dx=dx+(F.XX-40)*puff/(1+puff)*clamp((118-F.YY)/24)
    f.g=f.pull(dx,0); f.tilt(deg,54,118); wx,wy=z(60,118); f.move(float(wx)+tmove[0],float(wy)+tmove[1]+squash*.8); T=f.g
    o=body[...,3]==0; body=body.copy(); body[o]=T[o]; f.g=body
    f.tilt(tilt,*pivot); feet=(f.g[...,3]>0)&(F.XX>30); b=F.OY+np.nonzero(feet.any(1))[0].max(); f.move(0,GROUND-b-round(h))
def plug(g,lim=22):                                     # 腿之间被围住的小洞补成阴影色
    from scipy import ndimage as nd
    L,n=nd.label(g[...,3]==0)
    for i,sl in enumerate(nd.find_objects(L),1):
        m=L[sl]==i
        if m.sum()<=lim: g[sl][m]=(*F.C['K'],255)
def par(u): return 4*u*(1-u) if 0<u<1 else 0
def lean(hind,front,y0=128,y1=174):
    return lambda x,y:((hind+(front-hind)*clamp((x-84)/34))*clamp((y-y0)/(y1-y0)),0)
def swing(p,a,b,D,L):                                  # a~b 踩地往后蹬，其余时间收起来往前摆
    p=(p-a)%1; w=b-a
    if p<w: return D*(1-2*p/w),0
    q=(p-w)/(1-w); return -D*cos(q*pi),L*sin(q*pi)
def lines(f,i,n,ys=(70,118,150,182)):                  # 身后的速度线
    def d():
        for j,y in enumerate(ys):
            k=((i/n)*2+j*.37)%1; x=2-34*k; L=int(34*(1-k)+8); f.put(f.box(x-L,y,x,y+3),'SHINE')
    f.post=(*f.post,d)
def dust(f,i,n,x0=34,k=3,r=7):
    def d():
        for j in range(k):
            t=(i/n+j/k)%1; rr=(1-t)*r*.9+1.6; f.puffc(x0-46*t,190-12*t-3*(j%2),rr)
    f.behind(d)
def smile(f): f.eyes(1.6,0,True); f.smile_open()
def angry(f):
    f.eyes(2.4,.4)
    for e in(EL,ER): f.lid(e,-2.5,.3,3)
    f.line_mouth([(162,105),(166,104),(173,104),(177,105)],2)
def scared(f):
    for e in(EL,ER): f.ball(e,(2.6,3.2),(0,0),1)
    f.big_open(6.5,7,108,False)

R=[]
def run(key,name,ms,step):
    def deco(fn): R.append((key,name,ms,step,fn)); return fn
    return deco

@run('trot','小碎步',45,5)
def _(n=8):
    for i in range(n):
        p=i/n; f=Run(); f.w_mouth(); b=abs(sin(p*tau)); f.ears((0,3*(1-b)),(0,3*(1-b)))
        A=swing(p,0,.5,9,8); B=swing(p+.5,0,.5,9,8)
        pose(f,(-10+6*sin(p*tau*2),5,p*tau),legs=dict(FL=A,HR=A,FR=B,HL=B),h=7*b,tilt=1.5*cos(p*tau*2)); yield f
@run('bunny','兔子跳',42,10)
def _(n=12):
    for i in range(n):
        p=i/n; f=Run(); u=(p-.2)/.62; a=par(u); air=0<u<1; f.joy() if air else f.eyes(1.6,0,True); f.smile_open() if air else f.w_mouth()
        f.ears((0,8*max(0,1-u) if air else 0),(0,8*max(0,1-u) if air else 0)); tl=(-15*(1-2*u)*(.4+.6*a) if air else (4 if p>.8 else -2))
        k=(1-2*u) if air else 0; H=-14 if air and u<.45 else 10 if air else 0; e=min(1,a*1.6)
        pose(f,(-34+26*(u if air else (.2-p if p<.2 else 1-p*.9)),4,p*tau),legs=dict(FL=(8*e,3*e),FR=(8*e,3*e),HL=(H*e*.7,2*e),HR=(H*e*.6,1*e)),warp=lean(H*.8*e,11*e),
             squash=(5 if p<.1 else 8 if p<.2 else 7 if .82<=p<.92 else 3 if p>=.92 else -2),tilt=tl,h=30*a); yield f
@run('gallop','大步飞奔',42,14)
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); f.LX=dict(HR=84); f.belly=True; smile(f); e=-cos(p*tau); f.ears((4,9),(4,9)); g=max(0,-e); x_=max(0,e)
        def warp(x,y,e=e,g=g):
            w=clamp((x-56)/66); arch=np.exp(-((x-88)/26.)**2)
            ln=(-13*e+(26*e)*clamp((x-84)/34))*clamp((y-126)/48)
            return 11*e*(w-.5)*2+ln,-9*g*arch*clamp((176-y)/50)+3*x_*arch*clamp((176-y)/50)
        pose(f,(-58-12*sin(p*tau+.6),7,p*tau),legs=dict(FL=(8*e,3*x_+3*g),FR=(9*e,3*x_+5*g),HL=(-9*e,2*x_+3*g),HR=(-7*e,1*x_+2*g)),warp=warp,tilt=-7*sin(p*tau),h=15*x_**1.5+7*g**2); yield f
@run('dash','低头猛冲',36,14)
def _(n=8):
    for i in range(n):
        p=i/n; f=Run(); angry(f); f.ears((6,11),(6,11)); s=lambda x,y:(-(y-174)*.16*clamp((174-y)/20),0)
        pose(f,(-72+5*sin(p*tau*2),6,p*tau*1),legs=dict(FL=swing(p,0,.4,11,6),FR=swing(p+.5,0,.4,11,6),HL=swing(p+.62,0,.4,11,6),HR=swing(p+.12,0,.4,9,4)),warp=s,tilt=5+1.5*sin(p*tau*2),h=3*abs(sin(p*tau))); lines(f,i,n); yield f
@run('jelly','果冻蹦',45,8)
def _(n=12):
    S=[5,10,6,-3,-7,-6,-3,-1,-3,-5,2,9]; H=[0,0,0,5,15,22,25,24,18,8,0,0]
    for i in range(n):
        p=i/n; f=Run(); air=H[i]>0; f.joy(); f.smile_open() if air else f.w_mouth(); a=H[i]/25; E=(8*(H[i]<H[i-1]) if 0 else 0)
        f.ears((0,7 if 3<=i<6 else 0),(0,7 if 3<=i<6 else 0))
        pose(f,(-16+(-14 if 3<=i<6 else 12 if 7<=i<10 else 0),5,p*tau),legs=dict(FL=(5*a,3*a),FR=(6*a,4*a),HL=(-6*a,2*a),HR=(-5*a,2*a)),warp=lambda x,y,q=S[i]:(-q*1.1*clamp((128-x)/80),0),squash=S[i],h=H[i],tilt=-4*(3<=i<6)+3*(7<=i<10)); yield f
@run('wheel','风火轮',34,13)
def _(n=6):
    base=Run(); pw={k:base.legmask(k)&base.ell(*((63,187,16,9.5) if k=='HL' else (138,190,16,9.5))) for k in('HL','FL')}
    for i in range(n):
        p=i/n; f=Run(); smile(f); f.ears((4,9),(4,9)); src=F.HEAD.copy(); up=dict(FL=(0,13),FR=(0,13),HL=(0,13),HR=(0,11))
        s=lambda x,y:(-(y-170)*.12*clamp((170-y)/20),0)
        pose(f,(-50+8*sin(p*tau),6,p*tau),legs=up,warp=s,tilt=3,h=9+1.5*sin(p*tau)); keep=f.g.copy(); f.g[:]=0; W=[]
        for k,cx in(('HL',70),('FL',150)):
            ys,xs=np.nonzero(pw[k]); mx,my=xs.mean()+F.OX,ys.mean()+F.OY
            for j in range(4):
                th=tau*(p/2+j/4); W.append((sin(th),cx+15*cos(th)-mx,180+8*sin(th)-my,k))
        back=[w for w in W if w[0]<=0]; front=[w for w in W if w[0]>0]
        def paste(L):
            for _s,dx,dy,k in sorted(L):
                g=src.copy(); g[~pw[k]]=0; g=f.pull(dx,dy,g); anim.seal(g); o=g[...,3]>0; f.g[o]=g[o]
        paste(back); o=keep[...,3]>0; f.g[o]=keep[o]; paste(front); dust(f,i,n,26,3,8)
        def arcs(p=p):
            for cx in(70,150):
                for r in(0,.5):
                    for t in np.linspace(p*tau+r*tau,p*tau+r*tau+1.7,40): f.put(f.box(round(cx+27*cos(t)),round(181+15*sin(t)),round(cx+27*cos(t))+2,round(181+15*sin(t))+2)&(F.YY<198),'SHINE')
        f.post=(arcs,); yield f
@run('scared','炸毛逃跑',34,13)
def _(n=8):
    for i in range(n):
        p=i/n; f=Run(); scared(f); f.ears((9,14),(9,14)); arch=lambda x,y:(0,-9*np.exp(-((x-84)/30.)**2)*clamp((170-y)/40))
        pose(f,(-22,2.4,i*2.4),puff=.22,legs=dict(FL=swing(p,0,.4,11,6),FR=swing(p+.5,0,.4,11,6),HL=swing(p+.55,0,.4,11,6),HR=swing(p+.05,0,.4,9,4)),warp=arch,tilt=-3+2*sin(p*tau*2),h=4*abs(sin(p*tau)))
        f.behind(lambda: (f.drop(112-10*p,48-10*p,3),f.drop(104-10*((p+.5)%1),70-12*((p+.5)%1),3))); dust(f,i,n,30,2,6); yield f
@run('toy','玩偶晃',45,6)
def _(n=12):
    for i in range(n):
        p=i/n; f=Run(); f.eyes(1.2,0,True); f.w_mouth(); s=sin(p*tau); h=11*abs(s)
        pose(f,(-8-10*sin(p*tau-.7),4,p*tau),legs=dict(FL=(3*s,0),FR=(3*s,0),HL=(3*s,0),HR=(3*s,0)),tilt=7*cos(p*tau),h=h,pivot=(110,190)); yield f

def frames(k):
    stage(); _,name,ms,step,fn=next(r for r in R if r[0]==k); out=[]
    for f in fn(): plug(f.g); anim.seal(f.g); anim.pinholes(f.g); [f.behind(d) for d in f.post]; out.append(f.g.copy())
    return out
def job(k):
    fr=frames(k); h,w=fr[0].shape[:2]; S=np.concatenate(fr,1); Image.fromarray(S).save(Path(__file__).parent/f'{k}.png')
    z=1; cols=6; rows=-(-len(fr)//cols); W=Image.new('RGBA',(cols*w,rows*h),(150,190,215,255))
    for i,g in enumerate(fr): W.alpha_composite(Image.fromarray(g),(i%cols*w,i//cols*h))
    W.convert('RGB').save(Path(__file__).parent/f's_{k}.png')
    e=[int((g[0,:,3]>0).sum()+(g[-1,:,3]>0).sum()+(g[:,0,3]>0).sum()+(g[:,-1,3]>0).sum()) for g in fr]
    return f'{k} {len(fr)}帧 {w}x{h} 贴边{max(e)}'
if __name__=='__main__':
    import multiprocessing as mp
    with mp.get_context('fork').Pool(8) as p: print(*p.map(job,sys.argv[1:] or [r[0] for r in R],1),sep='\n')
