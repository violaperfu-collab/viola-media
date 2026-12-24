# Paints the dusk sky (anime background look). usage: sky.py <outdir> base|far|mid|near   (2160 wide so clouds can travel)
import sys,numpy as np
from scipy.ndimage import gaussian_filter as G, map_coordinates, shift as nshift
from scipy.spatial import cKDTree
from PIL import Image
W,H=2160,1920;out,group=sys.argv[1:3]
Y,X=np.mgrid[0:H,0:W].astype(np.float32)
def noise(scale,seed,sx=1.,sy=1.):
    r=np.random.default_rng(seed);gh,gw=int(H/scale*sy)+5,int(W/scale*sx)+5
    return map_coordinates(r.random((gh,gw)).astype(np.float32),[Y/scale*sy+1,X/scale*sx+1],order=3,mode='reflect')*2-1
def fbm(s,seed,o=5,**k):
    return sum(noise(s/2**i,seed+i,**k)/2**i for i in range(o))/1.6
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def C(h):return np.array([int(h[i:i+2],16) for i in(0,2,4)],np.float32)/255
def mix(a,b,t):return a+(b-a)*t[...,None]
def ramp(v,stops):
    o=np.broadcast_to(C(stops[0][1]),v.shape+(3,)).copy()
    for (a,_),(b,c) in zip(stops,stops[1:]):o=mix(o,C(c),ss(a,b,v))
    return o
sun=np.array([800,1130.])
img=ramp(Y/H,[(0,'584659'),(.20,'7d5c69'),(.40,'a9786f'),(.56,'d6a07c'),(.68,'efcb95')])
col=np.zeros((H,W,3),np.float32);cov=np.zeros((H,W),np.float32)
def worley(scale,seed,x,y):
    r=np.random.default_rng(seed);nx,ny=int(W/scale)+7,int(H/scale)+7
    gx,gy=np.meshgrid(np.arange(nx)-3,np.arange(ny)-3)
    p=np.stack([(gx+r.random(gx.shape))*scale,(gy+r.random(gy.shape))*scale],-1).reshape(-1,2)
    q=cKDTree(p).query(np.stack([x.ravel(),y.ravel()],-1),workers=-1)[0].reshape(H,W)/scale
    return (1-np.clip(q/.85,0,1)**2).astype(np.float32)
def shift(a,dx,dy):return nshift(a,(dy,dx),order=1,mode='nearest')
def cloud(puffs,seed,pal,s=95,haze=0.,soft=.10,thick=1.):
    """billowy density field, lit by marching the density toward the sun, then a soft cel ramp"""
    global col,cov
    B=np.zeros((H,W),np.float32)
    for x,y,r in puffs:B=np.maximum(B,1-np.hypot(X-x,(Y-y)*1.12)/(r*1.5))
    B=G(np.clip(B,-1,1),16)
    wx=X+fbm(150,seed,5)*34;wy=Y+fbm(150,seed+9,5)*34
    o=[worley(s/2.05**i,seed+20+i,wx,wy) for i in range(5)]
    w=sum(k*a for k,a in zip((.42,.27,.16,.095,.055),o))
    D=(B-.22)*1.55+(w-.56)*1.05+fbm(300,seed+40,4)*.12
    D-=ss(0,1,(Y-max(p[1] for p in puffs))/70)*.9                       # flat-ish base
    D-=ss(.14,-.06,B)*1.6
    a=ss(0,soft+.22*ss(.1,.6,noise(210,seed+50)),D)
    L=np.array([.62,-.78]);dn=np.clip(D,0,.55);T=0
    for k,g in((7,.7),(16,.9),(32,1.),(60,1.),(105,.9)):T=T+g*shift(dn,-L[0]*k,-L[1]*k)
    lit=1.18*np.exp(-T*1.05*thick)+.24*(G(o[0],5)-.5)+.17*(G(o[1],3)-.5)+.07*(o[2]-.5)+fbm(90,seed+60,4)*.05
    c=ramp(lit,pal);rim=np.clip(a-shift(a,-L[0]*6,-L[1]*6),0,1)
    c=c+rim[...,None]*C('ffe0b0')*.34
    c=c*(1-haze)+img*haze;col=col*(1-a[...,None])+np.clip(c,0,1)*a[...,None];cov=cov*(1-a)+a
def bank(cx,cy,w,hh,seed,n=60,rmin=26,rmax=120):
    r=np.random.default_rng(seed);P=[]
    for _ in range(n):
        u=r.uniform(-1,1);v=r.random()**.7;top=(1-abs(u)**1.8)*(.68+.32*np.sin(u*4.2+seed))
        P.append((cx+u*w,cy-top*hh*v,(rmin+(rmax-rmin)*(1-v*.65))*(1-abs(u)*.45)*r.uniform(.65,1)))
    return P
far=[(.0,'9b7072'),(.22,'bb8879'),(.5,'dfaa88'),(.85,'f7d8a8')]
mid=[(-.02,'6c4f5e'),(.16,'8b646b'),(.36,'b48276'),(.62,'e0ac89'),(.95,'fbe3b8')]
near=[(-.02,'54404f'),(.16,'735461'),(.36,'9c7170'),(.62,'d2a083'),(.95,'f8dcae')]
def save(n):Image.fromarray((np.clip(np.dstack([col/np.maximum(cov,1e-3)[...,None],cov]),0,1)*255).astype(np.uint8),'RGBA').save(f'{out}/{n}.png')
if group=='base':
    st=ss(-.05,.55,fbm(330,5,6,sx=.45,sy=2.4));img=mix(img,C('c99583'),st*.5*ss(1250,250,Y));Image.fromarray((np.clip(img[:,:1080],0,1)*255).astype(np.uint8)).save(out+'/base.png');sys.exit()
if group=='far':
    cloud(bank(520,1240,760,150,3,60,14,58),11,far,48,.25)
    cloud(bank(1700,1235,620,170,5,60,14,60),12,far,48,.25)
if group=='mid':
    cloud(bank(930,1010,330,420,8,50,30,130),31,mid,95,.10)
    cloud(bank(40,1000,330,540,14,60,34,150),51,mid,105,.06)
    cloud(bank(1000,1130,330,300,18,50,30,115),36,mid,85,.02)
    cloud(bank(250,1190,360,330,15,50,30,120),56,mid,90)
    cloud(bank(20,1240,260,250,16,40,28,100),58,near,75,.05)
    cloud(bank(760,1190,230,120,19,34,16,60),38,mid,52,.10)
    cloud(bank(1420,1120,360,480,33,60,30,130),32,mid,95,.08)
    cloud(bank(1960,1060,360,560,14,60,34,150),52,mid,105,.05)
    cloud(bank(1660,1200,380,240,15,50,28,110),57,mid,82)
if group=='near':
    cloud(bank(900,380,430,250,21,50,30,120),71,near,95,.05,.18)
    cloud(bank(640,470,330,130,23,40,20,74),75,near,62,.03,.18)
    cloud(bank(130,200,400,220,27,46,26,110),91,near,85,.06,.18)
    cloud(bank(1380,260,420,230,27,50,28,115),92,near,90,.05,.18)
    cloud(bank(1900,420,430,250,21,50,30,120),72,near,95,.05,.18)
save(group)
