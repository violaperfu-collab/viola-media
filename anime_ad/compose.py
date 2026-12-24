# sky + wall + flower -> graded frame. usage: compose.py <layersdir> <out.png>
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
d,o=sys.argv[1:];L=lambda n,m:np.asarray(Image.open(f'{d}/{n}.png').convert(m)).astype(np.float32)/255
i=L('sky','RGB')
for n in('wall','flower'):
    q=L(n,'RGBA');a=q[...,3:];rgb=q[...,:3]
    i=i*(1-a)+rgb*a
    if n=='flower':  # evening light wrapping round the silhouette
        w=np.clip(G(1-a[...,0],7)-(1-a[...,0]),0,1)*a[...,0];i+=w[...,None]*np.array([1,.76,.5])*.5
b=np.clip(i-.62,0,1);i=1-(1-np.clip(i,0,1))*(1-.42*np.dstack([G(b[...,k],26) for k in range(3)])*1.4)
g=i.mean(2,keepdims=True);i=np.clip(i,0,1)
SAT,CON=1.42,.62                                     # grade: saturation, S-curve strength
s=i*i*(3-2*i);i=i+(s-i)*CON                          # contrast around mid grey, no clipping
i=np.clip(i,0,1)**1.06;g=i@np.array([.30,.59,.11]);g=g[...,None]
c=i.max(2,keepdims=True)-i.min(2,keepdims=True);i=g+(i-g)*(1+(SAT-1)*(1-.55*c))   # vibrance: spare already vivid blues
H,W=g.shape[:2];Y,X=np.mgrid[0:H,0:W];v=np.hypot((X-W/2)/W,(Y-H/2)/H);i*=(1-.34*np.clip(v-.34,0,1)**1.2*2)[...,None]
i+=np.random.default_rng(1).normal(0,.006,g.shape)
Image.fromarray((np.clip(i,0,1)*255).astype(np.uint8)).save(o)
