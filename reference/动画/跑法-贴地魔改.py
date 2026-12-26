"""4 号“贴地快跑”的魔改版。头和脸一格不改，只整块平移。"""
import os; os.environ['PADL']='150'
import runs
from runs import *
R=[]; LEGC=[62,107,136,184]; KS=('HL','HR','FL','FR')
def run(key,name,ms,say):
    def deco(fn): R.append((key,name,ms,say,fn)); return fn
    return deco
def rot(f,g,deg,cx,cy,flip=False):                     # 任意角度，最近邻取色，不产生新颜色
    a=math.radians(deg); X,Y=F.XX-cx,F.YY-cy; u=X*cos(a)+Y*sin(a); v=-X*sin(a)+Y*cos(a)
    if flip: u=-u
    sx,sy=rnd(u+cx)-F.OX,rnd(v+cy)-F.OY; ok=(sx>=0)&(sx<F.WW)&(sy>=0)&(sy<F.HH); o=np.zeros_like(g); o[ok]=g[sy[ok],sx[ok]]; return o
def low(f,g,D,L,w,ph,tail,low=0,h=0,reach=(0,0),rear=(0,0),part=.45,fixed=None,flip=None,belly=True,hx=88):
    """reach：头和前腿整块往前、往下移多少，中间的身体跟着拉长。"""
    S={k:swing(g-ph[k]+1e-9,0,w,D,L) for k in KS} if fixed is None else fixed
    S={k:(math.floor(a+.5+1e-6),b) for k,(a,b) in S.items()}; ln=[S[k][0]*part for k in KS]; legs={k:(S[k][0]*(1-part),S[k][1]) for k in KS}
    def warp(x,y):
        x=np.asarray(x,float); y0=np.interp(x,[84,118],[134,152]); r=clamp((y-y0)/(174-y0)); back=clamp((116-x)/44); fw=clamp((x-70)/48)
        return np.interp(x,LEGC,ln)*r+rear[0]*back*clamp((190-y)/40)+rnd(reach[0])*fw, rear[1]*back*clamp((172-y)/36)+rnd(reach[1])*fw*clamp((174-y)/40)
    f.belly=belly; f.LX=dict(HR=hx) if belly else {}
    T=f.g.copy(); T[~TL]=0; f.g[~BODYM]=0; f.legs2(warp,legs)
    if low: t=max(122,112+low+round(max(0,reach[1]))); f.squash(low,((t,max(166,t+low+12)),))   # 从下巴以下才开始压
    body=f.g; deg,sway,th=tail; f.g=T; s=clamp((122-F.YY)/112); f.g=f.pull(sway*s**1.3*np.sin(th-1.1*s),0)
    if flip is None: f.tilt(deg,54,118)
    else: f.g=rot(f,f.g,deg,54,118,flip)
    a,b=warp(58,118); f.move(float(a),float(b)+low); T=f.g; o=body[...,3]==0; body=body.copy(); body[o]=T[o]; f.g=body
    if h: f.move(0,-round(h))
    return 2*D/w
def shape(f): return f.g[...,3]>0
DITH={2:lambda:(F.XX+F.YY)%2==0,4:lambda:((F.XX%2==0)&(F.YY%2==0))}
PAIR=dict(HL=0,HR=.07,FL=.5,FR=.58); DIAG=dict(FL=0,HR=.04,FR=.5,HL=.54)

@run('long','压低拉长',36,'头往前探，身子拉长贴着地，步子最大')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); st=low(f,p,15,7,.3,DIAG,(-70+3*sin(p*tau),4,p*tau),low=9+round(1+cos(p*tau*2)),reach=(13,3+round(cos(p*tau*2+1)))); yield f,st/n
@run('spring','一伸一缩',36,'身子像弹簧，蹬出去拉长，落地缩回来')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); e=sin((p-.17)*tau); air=max(0,sin((p-.3)/.24*pi)) if .3<p<.54 else 0
        st=low(f,p,15,7,.3,PAIR,(-66+8*sin(p*tau-.9),4,p*tau),low=6+round(2*max(0,-e)),h=5*air,reach=(round(4+11*e),3),rear=(0,-7*max(0,-e)),belly=e>-.25); yield f,st/n
@run('motor','小马达',30,'身子稳稳不动，小短腿倒腾出残影')
def _(n=8):
    def one(p):
        f=Run(); st=low(f,p,12,5,.375,DIAG,(-66+2*sin(p*tau),3,p*tau),low=10,belly=False); return f,st
    for i in range(n):
        p=i/n; f,st=one(p); G=[shape(one(p-d)[0])&(F.YY>174)&(F.YY<192)&(F.XX>34) for d in(.1,.2)]
        def ghost(G=G): f_=ghost.f; f_.put(G[1],'CREAM2'); f_.put(G[0],'LID')
        ghost.f=f; f.post=(ghost,); yield f,st/n
@run('after','残影冲刺',36,'跑得太快，身后拖着两个影子')
def _(n=10):
    def one(p):
        f=Run(); st=low(f,p,15,7,.3,DIAG,(-70+3*sin(p*tau),4,p*tau),low=8+round(1+cos(p*tau*2)),reach=(8,3)); return f,st
    for i in range(n):
        p=i/n; f,st=one(p); st=st/n; A=[one(p-k/n)[0] for k in(3,6)]
        def ghost(f=f,A=A,st=st):
            for a,k,d in((A[1],6,4),(A[0],3,2)): a.move(-st*k,0); f.put(shape(a)&DITH[d](),'SHINE')
            f.g[f.g[...,3]>0]=f.g[f.g[...,3]>0]
        f.post=(ghost,); yield f,st
@run('whirl','尾巴甩圈',36,'尾巴在后面抡圆了转，像在给自己加速')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); t=p*tau; st=low(f,p,15,7,.3,DIAG,(-62+40*sin(t),0,0),low=8+round(1+cos(p*tau*2)),reach=(8,2),flip=False); yield f,st/n
@run('slide','贴地滑行',36,'肚皮贴地，四条腿前后摊开往前滑')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); a=lambda q:2*sin((p*2+q)*tau); fx=dict(FL=(13+a(0),0),FR=(13+a(.5),0),HL=(-14+a(.3),0),HR=(-12+a(.8),0))
        low(f,p,1,0,.3,DIAG,(-72+4*sin(p*tau),4,p*tau),low=22+round(.5+.5*sin(p*tau*2)),reach=(12,2),fixed=fx); dust(f,i,n,20,3,6); yield f,8
def frames(k):
    stage(); fn=next(r for r in R if r[0]==k)[4]; out=[]
    for f,st in fn(): plug(f.g,8); anim.seal(f.g); anim.pinholes(f.g); [f.behind(d) for d in f.post]; out.append(f.g.copy())
    return out,st
def face_ok(g):
    y0,y1,x0,x1=30-F.OY,106-F.OY,132-F.OX,204-F.OX; ref=F.HEAD[y0:y1,x0:x1]; m=ref[...,3]>0          # 只比猫自己的像素，耳朵中间露出的背景不算
    return any((g[y0+d:y1+d,x0+e:x1+e]==ref)[m].all() for d in range(-10,34) for e in range(-12,20))
def job(k):
    fr,st=frames(k); h,w=fr[0].shape[:2]; Image.fromarray(np.concatenate(fr,1)).save(Path(__file__).parent/f'q_{k}.png'); ms=next(r for r in R if r[0]==k)[2]
    z=max(int((g[0,:,3]>0).sum()+(g[-1,:,3]>0).sum()+(g[:,0,3]>0).sum()+(g[:,-1,3]>0).sum()) for g in fr)
    return f'{k}: {len(fr)}帧 {w}x{h} 每帧{st:.2f}格 {st/ms*1000:.0f}格/秒 脸原样 {sum(map(face_ok,fr))}/{len(fr)} 贴边{z}'
if __name__=='__main__':
    import multiprocessing as mp
    with mp.get_context('fork').Pool(6) as p: print(*p.map(job,[r[0] for r in R],1),sep='\n')
    for part,ks in enumerate((('long','spring'),('motor','after'),('whirl','slide'))):
        W=Image.new('RGBA',(5*408,4*200),(150,190,215,255))
        for a,k in enumerate(ks):
            im=Image.open(Path(__file__).parent/f'q_{k}.png')
            for i in range(im.width//408): W.alpha_composite(im.crop((i*408,46,i*408+408,246)),(i%5*408,(a*2+i//5)*200))
        W.convert('RGB').save(Path(__file__).parent/f'qv{part}.png')
