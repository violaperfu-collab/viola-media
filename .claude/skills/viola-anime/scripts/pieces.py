# Cuts the logo artwork into animatable pieces (pixels untouched). usage: pieces.py <outdir>
import sys,runpy,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
out=sys.argv[1];sys.argv=['x','flower',out+'/_tmp.png'];g=runpy.run_path('logo_layers.py')
art=np.asarray(g['art']).copy();poly,q=g['poly'],g['q'];c=(636,540)
P=dict(left=[c,(632,500),(604,435),(565,380),(505,338),(390,316),(230,380),(230,500),(340,604),(440,604),(520,590),(600,562)],
top=[c,(632,500),(604,435),(565,380),(505,338),(390,318),(340,250),(350,140),(480,50),(570,40),(700,90),(738,200),(750,260),(745,330),(715,400),(680,470)],
rup=[c,(680,470),(715,400),(745,330),(750,260),(738,200),(850,140),(1010,230),(1035,340),(950,470),(860,440),(780,455),(710,490)],
right=[c,(710,490),(780,455),(860,440),(950,470),(1050,580),(990,740),(880,775),(808,760),(780,700),(720,640)],
bottom=[c,(720,640),(780,700),(808,760),(805,860),(700,925),(610,918),(540,870),(440,825),(390,720),(402,640),(440,602),(520,590),(600,562)],
leaf=[(178,1375),(195,1290),(240,1190),(380,1070),(560,1015),(700,1020),(940,1040),(930,1070),(760,1330),(560,1460),(400,1450),(240,1400),(200,1398)])
rest=np.ones(art.shape[:2],bool)
def save(n,m):
    a=art.copy();a[...,3]=(a[...,3]*np.clip(G(m.astype(float),.7)*1.3,0,1)).astype(np.uint8);Image.fromarray(a).save(f'{out}/{n}.png')
for n,p in P.items():m=poly(q(p));save('p_'+n,m);rest&=~m
save('p_stem',rest);Image.fromarray(art).save(out+'/p_art.png');g['pet'].save(out+'/petal.png')
