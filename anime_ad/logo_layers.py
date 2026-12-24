# Builds the flower and petal layers from the real Viola logo artwork (nothing redrawn).
# usage: logo_layers.py flower|bottle <out.png>
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import label,gaussian_filter as G
mode,out=sys.argv[1:]
im=Image.open('ref/logo_new.png');a=np.asarray(im).astype(float)
ink=(a.max(2)<95)|((a[...,2]-a[...,0])>35);lab,_=label(~ink)
keep=(lab!=lab[5,5])&(lab!=lab[550,710])                      # drop the checkerboard outside and between stems
q=lambda P:[(540+x/2,170+y/2) for x,y in P]
def poly(P):
    m=Image.new('L',im.size);ImageDraw.Draw(m).polygon(P,fill=255);return np.asarray(m)>0
cut=poly([(0,0),(1172,0),(1172,1342),(0,1342)])&~poly(q([(60,430),(240,425),(240,30),(1060,30),(1060,1640),(0,1640),(8,1590),(46,1500),(92,1395),(108,1370),(133,1285),(148,1215),(157,1150),(166,1080),(172,1010),(183,950),(150,700),(80,520)]))
A=np.clip((G((keep&~cut).astype(float),1.1)-.42)/.4,0,1)
a=np.clip(a*np.where(ink[...,None],1.35,1.)+np.where(ink[...,None],[2,6,14],0),0,255)   # lift the enamel so it reads against the sunset
art=Image.fromarray(np.dstack([a,A*255]).astype(np.uint8),'RGBA')
def warm(r,k=1.):                                             # low sun from the right on the silver
    x=np.asarray(r).astype(float);w=np.linspace(0,1,x.shape[1])[None,:,None]
    L=x[...,:3].mean(2,keepdims=True)/255;x[...,:3]*=1-np.clip((L-.35)/.4,0,1)*np.array([.02,.09,.20])*(.35+.65*w)*k
    return Image.fromarray(np.clip(x,0,255).astype(np.uint8),'RGBA')
C=Image.new('RGBA',(1080,1920))
if mode=='flower':
    s=.80;bx,by=553,982                                       # stem foot in the logo
    big=Image.new('RGBA',(1800,1800));big.alpha_composite(art.crop((0,150,1172,990)),(900-bx,900-by+150))
    r=big.rotate(13,Image.BICUBIC,center=(900,900)).resize((int(1800*s),)*2,Image.LANCZOS)
    fx,fy=480,1522
    sh=Image.new('RGBA',C.size);ImageDraw.Draw(sh).ellipse([fx-60,fy-9,fx+70,fy+13],fill=(38,24,40,200));C.alpha_composite(sh.filter(ImageFilter.GaussianBlur(7)))
    t=Image.new('RGBA',C.size);t.paste(warm(r),(fx-int(900*s),fy-int(900*s)));C=Image.alpha_composite(C,t)
# loose petals: the logo's own lower petal
pm=poly(q([(630,572),(500,592),(440,622),(405,670),(396,730),(425,800),(500,850),(560,862),(620,905),(690,915),(765,880),(812,800),(806,735),(780,700),(700,610),(655,565)]))
pet=Image.fromarray(np.dstack([a,A*np.clip((G(pm.astype(float),1.2)-.3)/.4,0,1)*255]).astype(np.uint8),'RGBA').crop((730,440,955,640))
L=[(840,990,70,62,.55,0),(905,850,140,50,.8,0),(748,765,30,40,.6,0),(978,700,100,36,.7,.6),(270,1310,-60,58,.55,0),(215,930,115,38,.7,.4),(975,1290,40,98,.6,2),(110,1545,125,118,.55,3)]
if mode=='bottle':L+=[(262,760,80,46,.7,0),(300,1130,-35,54,.6,0),(430,560,150,44,.6,0),(640,470,20,36,.7,0),(800,1260,125,58,.55,0),(330,1430,110,50,.5,0),(860,1395,50,56,.55,0),(180,560,165,32,.8,.5)]
for x,y,ang,sz,sq,b in L:
    p=pet.resize((int(sz*1.5*sq),int(sz*1.5*pet.height/pet.width)),Image.LANCZOS).rotate(ang,Image.BICUBIC,expand=True);p=warm(p)
    if b:
        t=Image.new('RGBA',(p.width+20,p.height+20));t.paste(p,(10,10));z=np.asarray(t).astype(float);z[...,:3]*=z[...,3:]/255
        z=np.dstack([G(z[...,i],b) for i in range(4)]);z[...,:3]/=np.maximum(z[...,3:]/255,1e-3);p=Image.fromarray(np.clip(z,0,255).astype(np.uint8),'RGBA')
    t=Image.new('RGBA',C.size);t.paste(p,(x-p.width//2,y-p.height//2));C=Image.alpha_composite(C,t)
C.save(out)
