# Cuts the Viola bottle (blue glass, crystal cap) from the reference photo and sets it on the wall.
# usage: bottle.py <ref/bottle_new.png> <petal layer.png, updated in place>
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
im=Image.open(sys.argv[1]).convert('RGB');W,H=im.size;k=4;m=Image.new('L',(W*k,H*k));d=ImageDraw.Draw(m)
def smooth(p,n=3):   # Chaikin corner cutting
    for _ in range(n):p=[q for a,b in zip(p,p[1:]+p[:1]) for q in((a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75))]
    return p
def poly(p):d.polygon([(x*k,y*k) for x,y in p],fill=255)
poly([(205,23),(230,20),(280,20),(314,27),(355,49),(366,64),(389,116),(391,124),(389,174),(361,219),(349,226),(170,226),(152,215),(130,176),(127,122),(130,112),(154,56),(163,47)])
poly([(172,224),(349,224),(346,240),(351,241),(351,269),(170,269),(170,241),(176,240)]);poly([(184,266),(338,266),(342,290),(180,290)])
poly(smooth([(180,277),(135,280),(95,292),(60,313),(39,336),(29,362),(28,420),(32,700),(35,862),(40,890),(56,910),(88,932),(120,944),(190,950),(270,952),(350,950),(415,945),(450,931),(478,911),(494,888),(498,860),(499,700),(500,420),(498,362),(488,335),(468,312),(432,289),(395,279),(345,276)]))
a=np.asarray(m.filter(ImageFilter.GaussianBlur(3)).resize((W,H),Image.LANCZOS))/255.;a=np.clip((a-.45)/.5,0,1)
i=np.asarray(im).astype(float)/255;Y,X=np.mgrid[0:H,0:W];L=i.mean(2,keepdims=True)
i=np.clip(i,0,1)**.93;i+=np.array([.050,.030,.030])*(1-i)                               # sit in the dusk key
hi=np.clip((L-.5)/.4,0,1);i=i*(1-hi*np.array([0,.07,.20]))                              # highlights pick up the warm sky
i+=(np.exp(-((X-487)/11.)**2)*np.clip((Y-330)/60,0,1)*np.clip((905-Y)/50,0,1))[...,None]*np.array([.40,.27,.13])
cap=np.clip((226-Y)/4,0,1);dark=np.clip(1-abs(L[...,0]-.35)/.25,0,1)*(np.hypot(X-259,Y-122)>62)   # clear crystal lets the sky through
al=a*(1-.45*cap*dark)
er=np.asarray(Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)))/255.
o=np.clip(a-er,0,1);i=i*(1-.7*o[...,None])+np.array([.12,.09,.18])*.7*o[...,None];al=np.maximum(al,o*a*.8)
r=Image.fromarray((np.clip(np.dstack([i,al]),0,1)*255).astype(np.uint8),'RGBA')
s=.90;r=r.resize((int(W*s),int(H*s)),Image.LANCZOS)
c=Image.new('RGBA',(1080,1920));sh=Image.new('RGBA',c.size);cx,by=540,1526
e=ImageDraw.Draw(sh);e.ellipse([cx-250,by-16,cx+190,by+22],fill=(34,22,44,205));e.ellipse([cx-150,by-4,cx+110,by+30],fill=(38,52,120,90))
c.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)));c.alpha_composite(r,(int(cx-264*s),int(by-952*s)))
c.alpha_composite(Image.open(sys.argv[2]).convert('RGBA'));c.save(sys.argv[2])
