# Cuts the real Viola bottle out of the hero frame and sets it on the wall. usage: bottle.py <hero.png> <out.png>
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
im=Image.open(sys.argv[1]).convert('RGB');W,H=im.size;k=4
m=Image.new('L',(W*k,H*k));d=ImageDraw.Draw(m);q=lambda *a:[v*k for v in a]
d.rounded_rectangle(q(231,100,511,346),14*k,fill=255);d.ellipse(q(231,93,511,118),fill=255)
d.rectangle(q(240,338,498,392),fill=255)
b=[(240,366),(205,371),(172,384),(150,405),(140,436),(136,700),(134,1180),(142,1200),(170,1212),(240,1220),(360,1223),(480,1220),(552,1211),(580,1199),(587,1178),(591,700),(596,436),(588,405),(566,384),(534,371),(498,366)]
d.polygon([(x*k,y*k) for x,y in b],fill=255)
m=m.filter(ImageFilter.GaussianBlur(5)).resize((W,H),Image.LANCZOS);a=np.asarray(m)/255.
a=np.clip((a-.25)/.5,0,1)
i=np.asarray(im.filter(ImageFilter.MedianFilter(3))).astype(float)/255
Y,X=np.mgrid[0:H,0:W]
i=np.clip(i,0,1)**.86*1.04;i+=np.array([.10,.055,.045])*(1-i)                      # lift blacks to the plum dusk key
i+=np.exp(-((X-584)/16.)**2)[...,None]*np.array([.42,.29,.14])*(Y>400)[...,None]    # sun rim on the right
i+=np.exp(-((X-503)/9.)**2)[...,None]*np.array([.36,.25,.13])*((Y<340)&(Y>110))[...,None]
glass=np.clip(np.maximum((Y-1062)/14.,np.maximum((162-X)/8.,(X-574)/8.)),0,1)*(Y>395);L=i.mean(2)
al=a*(1-.55*glass*np.clip(1-L*1.6,0,1))                                            # sky and stone show through clear glass
er=np.asarray(Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)))/255.
o=np.clip(a-er,0,1);i=i*(1-.8*o[...,None])+np.array([.17,.11,.17])*.8*o[...,None];al=np.maximum(al,o*a)
r=Image.fromarray((np.clip(np.dstack([i,al]),0,1)*255).astype(np.uint8),'RGBA')
s=.76;r=r.resize((int(W*s),int(H*s)),Image.LANCZOS)
c=Image.new('RGBA',(1080,1920));sh=Image.new('RGBA',c.size);cx,by=540,1524
ImageDraw.Draw(sh).ellipse([cx-215,by-14,cx+165,by+20],fill=(42,24,36,190));c.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)))
c.alpha_composite(r,(int(cx-363*s),int(by-1222*s)))
c.alpha_composite(Image.open(sys.argv[2]).convert('RGBA'));c.save(sys.argv[2])       # petals in front
