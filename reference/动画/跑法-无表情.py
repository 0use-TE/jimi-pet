"""无表情奔跑：头和脸一格不改，只动腿、尾巴、后半身。前进速度按步幅算，脚不打滑。"""
import runs
from runs import *
R=[]
LEGC=[62,107,136,184]
def run(key,name,ms,say):
    def deco(fn): R.append((key,name,ms,say,fn)); return fn
    return deco
def plain(f,g,D,L,w,ph,tail,low=0,h=0,rear=(0,0),part=.36):
    """g 相位；ph 每条腿错开多少；w 踩地占一圈的比例；D 脚前后各迈多少。"""
    S={k:swing(g-ph[k]+1e-9,0,w,D,L) for k in('HL','HR','FL','FR')}; S={k:(math.floor(a+.5+1e-6),b) for k,(a,b) in S.items()}
    ln=[S[k][0]*part for k in('HL','HR','FL','FR')]; legs={k:(S[k][0]*(1-part),S[k][1]) for k in S}
    def warp(x,y):
        y0=np.interp(x,[84,118],[136,154]); r=clamp((y-y0)/(174-y0)); back=clamp((116-np.asarray(x,float))/44)
        return np.interp(x,LEGC,ln)*r+rear[0]*back*clamp((190-y)/40), rear[1]*back*clamp((172-y)/36)
    T=f.g.copy(); T[~TL]=0; f.g[~BODYM]=0; f.legs2(warp,legs)
    if low: f.squash(low,((122,166),))
    body=f.g; deg,sway,th=tail; f.g=T; s=clamp((122-F.YY)/112); f.g=f.pull(sway*s**1.3*np.sin(th-1.1*s),0); f.tilt(deg,54,118)
    a,b=warp(60,118); f.move(float(a),float(b)+low); T=f.g; o=body[...,3]==0; body=body.copy(); body[o]=T[o]; f.g=body
    if h: f.move(0,-round(h))
    return 2*D/w
@run('trot','小跑',42,'对角的腿一起迈，尾巴照样竖着，最接近现在的走路')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); st=plain(f,p,12.5,7,.5,dict(FL=0,HR=0,FR=.5,HL=.5),(-6,5,p*tau),low=round(1.5+1.5*cos(p*tau*2+2.4))); yield f,st/n
@run('trail','小跑，尾巴往后',42,'腿和 1 号一样，尾巴放低，拖在身后')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); st=plain(f,p,12.5,7,.5,dict(FL=0,HR=0,FR=.5,HL=.5),(-46+3*sin(p*tau),5,p*tau),low=round(1.5+1.5*cos(p*tau*2+2.4))); yield f,st/n
@run('gallop','飞奔',42,'后腿一起蹬、前腿一起落，中间腾空一下，头保持平稳')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); air=max(0,sin((p-.36)/.2*pi)) if .36<p<.56 else 0; g2=max(0,sin((p-.88)/.16*pi)) if p>.88 else 0
        st=plain(f,p,12.6,7,.36,dict(HL=0,HR=.06,FL=.5,FR=.57),(-44+7*sin(p*tau-.8),4,p*tau),low=round(3*max(0,sin(p*tau*2-.4))),h=6*air+2*g2,rear=(3*cos(p*tau),-4*max(0,sin((p-.45)*tau)))); yield f,st/n
@run('low','贴地快跑',36,'身子放低，腿倒得快，尾巴平着往后')
def _(n=10):
    for i in range(n):
        p=i/n; f=Run(); st=plain(f,p,13.8,6,.46,dict(FL=0,HR=.04,FR=.5,HL=.54),(-66+3*sin(p*tau),4,p*tau),low=6+round(1+cos(p*tau*2+2.4))); yield f,st/n
def frames(k):
    stage(); fn=next(r for r in R if r[0]==k)[4]; out=[]
    for f,st in fn(): plug(f.g,8); anim.seal(f.g); anim.pinholes(f.g); out.append(f.g.copy())
    return out,st
def job(k):
    fr,st=frames(k); h,w=fr[0].shape[:2]; Image.fromarray(np.concatenate(fr,1)).save(Path(__file__).parent/f'p_{k}.png')
    # 脸：眼睛鼻子嘴和耳朵那一块必须和原图一模一样（允许整块上下移动）
    y0,y1,x0,x1=30-F.OY,106-F.OY,128-F.OX,206-F.OX; ref=F.HEAD[y0:y1,x0:x1]; ok=[any((g[y0+d:y1+d,x0:x1]==ref).all() for d in range(-10,14)) for g in fr]
    z=[]
    for g in fr:
        z.append(int((g[0,:,3]>0).sum()+(g[-1,:,3]>0).sum()+(g[:,0,3]>0).sum()+(g[:,-1,3]>0).sum()))
    ms=next(r for r in R if r[0]==k)[2]
    return f'{k}: {len(fr)}帧 每帧{st:.1f}格 {st/ms*1000:.0f}格/秒 脸原样 {sum(ok)}/{len(fr)} 贴边{max(z)}'
if __name__=='__main__':
    import multiprocessing as mp
    with mp.get_context('fork').Pool(4) as p: print(*p.map(job,[r[0] for r in R],1),sep='\n')
    from PIL import Image as I
    for part,ks in (('1',('trot','gallop')),('2',('trail','low'))):
        W=I.new('RGBA',(5*342,4*246),(150,190,215,255))
        for a,k in enumerate(ks):
            im=I.open(Path(__file__).parent/f'p_{k}.png')
            for i in range(10): W.alpha_composite(im.crop((i*342,0,i*342+342,246)),(i%5*342,(a*2+i//5)*246))
        W.convert('RGB').save(Path(__file__).parent/f'pv{part}.png')
