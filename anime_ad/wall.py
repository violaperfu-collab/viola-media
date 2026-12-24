# Paints the old stone wall (anime background look). usage: wall.py <outdir>
import sys,numpy as np
from scipy.ndimage import gaussian_filter as G, map_coordinates
from PIL import Image
W,H=1080,1920;out=sys.argv[1]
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
# ---- wall: rows of worn blocks, stepped top
rng=np.random.default_rng(4);wx=X+fbm(60,300,4)*7;wy=Y+fbm(60,320,4)*6
def top(x,row):return True
h=np.zeros((H,W),np.float32);tone=np.zeros((H,W),np.float32);mask=np.zeros((H,W),bool);dist=np.full((H,W),-1.,np.float32)
y=1330.;row=0
def steps(cx):  # wall top per column: ruined stairs falling to the middle, up again at right
    return 1330 if cx<130 else 1412 if cx<300 else 1494 if cx<800 else 1412 if cx<960 else 1330
while y<H+40:
    hh=82;x=-rng.uniform(0,120)
    while x<W+20:
        w=rng.uniform(105,205);cx=x+w/2
        if y>=steps(cx)-1:
            j=rng.uniform(-3,3);rr=14
            y0,y1=int(max(0,y-20)),int(min(H,y+hh+20));x0,x1=int(max(0,x-20)),int(min(W,x+w+20))
            if y0<y1 and x0<x1:
                qx=np.abs(wx[y0:y1,x0:x1]-cx)-(w/2-3-rr);qy=np.abs(wy[y0:y1,x0:x1]-(y+hh/2+j))-(hh/2-3-rr)
                sd=rr-(np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0))
                m=sd>dist[y0:y1,x0:x1];dist[y0:y1,x0:x1][m]=sd[m];tone[y0:y1,x0:x1][m]=rng.uniform(-1,1)
        x+=w
    y+=hh;row+=1
inside=dist>0
solid=None
from scipy.ndimage import binary_closing
solid=binary_closing(np.pad(inside,30),iterations=10)[30:-30,30:-30]|inside|(Y>1560)
rough=fbm(60,400,5)*7+fbm(11,420,3)*.9
chips=ss(.30,.40,fbm(40,440,4))*3.2
ht=np.minimum(dist,16)*1.25+rough-chips;ht=G(ht,.9)
gy,gx=np.gradient(ht);n=np.sqrt(gx**2+gy**2+1)
lit=(-gx*.45*np.sign(X-sun[0]+1e-3)*-1-gy*-1*-.85)/n
lit=(gy*.80-gx*.45)/n+tone*.17+fbm(150,460,5)*.34-ss(1450,1920,Y)*.35
c=ramp(lit,[(-.7,'4b363c'),(-.25,'705050'),(.05,'966c59'),(.36,'bf9070'),(.8,'f0cd9b')])
c=c*(1-(ss(4,-1,dist)*.62)[...,None])                         # mortar lines
crack=np.abs(fbm(260,480,4));cr=(ss(.016,.004,crack)*ss(0,.3,noise(260,490)))
c=mix(c,C('3a2528'),cr*.5*ss(3,8,dist))
c=c*(1+fbm(4,500,2)[...,None]*.06)
# moss-free warm light spilling along the upper edges
a=G(solid.astype(np.float32),.8);up=np.clip(a-np.roll(a,9,0),0,1);c+=up[...,None]*C('ffd795')*.5
ol=np.clip(a*(1-a)*4,0,1);c=mix(c,C('3b2628'),ol*.7)
c*= (1-.30*ss(300,0,np.minimum(X,W-X))*ss(1500,1900,Y))[...,None]
wall=np.dstack([np.clip(c,0,1),a]);Image.fromarray((wall*255).astype(np.uint8),'RGBA').save(out+'/wall.png')
