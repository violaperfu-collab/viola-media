# One graded still in the Viola anime look.
# usage: still.py <out.png> [--subject flower|bottle|<rgba.png>|none] [--x 540] [--base 1524] [--scale 1] [--clouds 0..1] [--time dusk|night|winter] [--petals 14] [--title t3] [--wall 1]
import argparse,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import gaussian_filter as G
p=argparse.ArgumentParser();p.add_argument('out')
for k,v in dict(subject='bottle',x=540.,base=1524.,scale=1.,clouds=0.,time='dusk',petals=14,title='',wall=1,seed=8,layers='layers').items():p.add_argument('--'+k,type=type(v),default=v)
a=p.parse_args();W,H=1080,1920;D=a.layers;o=lambda n:Image.open(f'{D}/{n}.png').convert('RGBA');rng=np.random.default_rng(a.seed)
c=o('base')
for n in('far','mid','near'):x=int(a.clouds*1080);c.alpha_composite(o(n).crop((x,0,x+W,H)))
TINT=dict(dusk=((1,1,1),0),night=((.34,.36,.58),.25),winter=((.86,.94,1.05),.7))[a.time]
def wx(im):
    f=np.asarray(im).astype(np.float32)/255;q=f[...,:3].mean(2,keepdims=True);f[...,:3]=(q+(f[...,:3]-q)*(1-TINT[1]))*np.array(TINT[0]);return Image.fromarray((np.clip(f,0,1)*255).astype(np.uint8),'RGBA')
if a.wall:c.alpha_composite(o('wall'))
c=wx(c);s=Image.new('RGBA',(W,H))
if a.subject!='none':
    im=o('p_art') if a.subject=='flower' else o('bottle') if a.subject=='bottle' else Image.open(a.subject).convert('RGBA')
    if a.subject=='flower':im=im.crop((520,0,1172,1100)).rotate(13,Image.BICUBIC,expand=True)
    im=im.crop(im.getchannel('A').point(lambda v:255*(v>40)).getbbox());k=a.scale*(.8 if a.subject=='flower' else 1);im=im.resize((int(im.width*k),int(im.height*k)),Image.LANCZOS)
    sh=Image.new('RGBA',(W,H));r=im.width*(.12 if a.subject=='flower' else .5);x=int(a.x-im.width/2);fx=x+im.width*.22 if a.subject=='flower' else a.x
    if a.wall and a.subject!='bottle':ImageDraw.Draw(sh).ellipse([fx-r,a.base-12,fx+r*.85,a.base+16],fill=(36,22,42,205));s.alpha_composite(sh.filter(ImageFilter.GaussianBlur(8)))
    t=Image.new('RGBA',(W,H));t.paste(im,(x,int(a.base-im.height+(24 if a.subject=='bottle' else 0))));s=Image.alpha_composite(s,t)
pet=o('petal')
for i in range(a.petals):
    near=i%7==0;z=rng.uniform(.5,.62) if near else rng.uniform(.14,.30);q=pet.resize((int(pet.width*z*rng.uniform(.55,1)),int(pet.height*z)),Image.LANCZOS).rotate(rng.uniform(0,360),Image.BICUBIC,expand=True)
    side=rng.random()<.5;x=int(rng.uniform(0,250) if side else rng.uniform(820,1040));t=Image.new('RGBA',(W,H));t.paste(q,(x,int(rng.uniform(560,1650))));s=Image.alpha_composite(s,t.filter(ImageFilter.GaussianBlur(3)) if near else t)
q=np.asarray(s).astype(np.float32)/255;al=q[...,3:];i=np.asarray(c.convert('RGB')).astype(np.float32)/255;i=i*(1-al)+q[...,:3]*al
i+=(np.clip(G(1-al[...,0],7)-(1-al[...,0]),0,1)*al[...,0])[...,None]*np.array([1,.76,.5])*.4*(a.time=='dusk')
b=np.clip(i-.62,0,1);i=1-(1-np.clip(i,0,1))*(1-.59*np.dstack([G(b[...,k],26) for k in range(3)]))
SAT,CON=1.42,.62;i=i+(i*i*(3-2*i)-i)*CON;i=np.clip(i,0,1)**1.06;g=(i@np.array([.30,.59,.11]))[...,None];ch=i.max(2,keepdims=True)-i.min(2,keepdims=True);i=g+(i-g)*(1+(SAT-1)*(1-.55*ch))
Y,X=np.mgrid[0:H,0:W];i*=(1-.34*np.clip(np.hypot((X-W/2)/W,(Y-H/2)/H)-.34,0,1)**1.2*2)[...,None];i+=rng.normal(0,.006,g.shape)
r=Image.fromarray((np.clip(i,0,1)*255).astype(np.uint8)).convert('RGBA')
if a.title:r.alpha_composite(o(a.title),(0,190))
r.convert('RGB').save(a.out)
