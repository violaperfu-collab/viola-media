# "The flower that waited": every frame is a pure function of t. usage: film.py <layers> frame <t> <out.jpg> | film.py <layers> seg <f0> <f1> <out.mp4>
import sys,subprocess,numpy as np,cv2
cv2.setNumThreads(1);D=sys.argv[1];W,H,FPS,DUR=1080,1920,24,21.0
def load(n):
    x=cv2.imread(f'{D}/{n}.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/255
    if x.shape[2]==4:x[...,:3]*=x[...,3:]
    return x
base,far,mid,near,wall,bottle=[load(n) for n in('base','far','mid','near','wall','bottle')]
pc={k:load('p_'+k) for k in('left','top','rup','right','bottom','leaf','stem','art')};petal=load('petal')
_,lb,st,_=cv2.connectedComponentsWithStats((pc['stem'][...,3]>.3).astype(np.uint8));pc['stem']*=cv2.dilate((lb==1+st[1:,4].argmax()).astype(np.float32),np.ones((3,3)))[...,None]
for k in pc:                                                     # low sun warms the silver
    L=pc[k][...,:3].mean(2,keepdims=True);pc[k][...,:3]*=1-np.clip((L-.35)/.4,0,1)*np.array([.14,.06,.01],np.float32)
petal=cv2.resize(petal,None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA);PH,PW=petal.shape[:2]
T={k:load(k) for k in('t1','t2','t3')}
Y,X=np.mgrid[0:H,0:W].astype(np.float32);rnd=np.random.default_rng(8)
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def out(x):x=min(1,max(0,x));return 1-(1-x)**4
def keys(t,*K):
    for (a,u),(b,v) in zip(K,K[1:]):
        if t<=b:return np.array(u,float)+(np.array(v,float)-np.array(u,float))*float(ss(a,b,t))
    return np.array(K[-1][1],float)
def spring(x,z=.42,w=11.):return 0. if x<=0 else 1-np.exp(-z*w*x)*(np.cos(w*x)+z*np.sin(w*x))
# snow lying on every upward edge of the wall
wa=wall[...,3];lum=wall[...,:3].mean(2);n1=cv2.GaussianBlur(rnd.random((H,W)).astype(np.float32),(0,0),9);n1=(n1-n1.mean())/n1.std()
up=np.clip(wa-np.roll(wa,26,0),0,1);snow=cv2.GaussianBlur(np.clip(up+.25*np.clip((lum-.52)/.2,0,1)*(n1>.2),0,1),(0,0),2.2)*wa
drops=rnd.random((240,4));flakes=rnd.random((230,5));swirl=rnd.random((86,6));amb=rnd.random((26,6))
A2=lambda a,b,c,d,e,f:np.array([[a,b,c],[d,e,f],[0,0,1.]])
Tr=lambda x,y:A2(1,0,x,0,1,y);Sc=lambda x,y=None:A2(x,0,0,0,x if y is None else y,0)
def Ro(a):c,s=np.cos(a),np.sin(a);return A2(c,-s,0,s,c,0)
def warp(im,M):return cv2.warpAffine(im,M[:2],(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
def over(f,l,k=1.):f*=1-l[...,3:]*k;f+=l[...,:3]*k
def paste(f,x,y,s,ang,sq,k=1.,bl=0,tint=1.):
    r=int(max(PH,PW)*s*.75+4+bl*3);x0,y0=int(x)-r,int(y)-r
    if x0>=W or y0>=H or x0+2*r<=0 or y0+2*r<=0 or r<3:return
    M=Tr(x-x0,y-y0)@Ro(ang)@Sc(s*sq,s)@Tr(-PW/2,-PH/2);p=cv2.warpAffine(petal,M[:2],(2*r,2*r),flags=cv2.INTER_AREA if s<.5 else cv2.INTER_LINEAR)
    if bl:p=cv2.GaussianBlur(p,(0,0),bl)
    a,b,c,d=max(0,x0),max(0,y0),min(W,x0+2*r),min(H,y0+2*r);p=p[b-y0:d-y0,a-x0:c-x0]*k;q=f[b:d,a:c];q*=1-p[...,3:];q+=p[...,:3]*tint
def glow(f,x,y,r,c,k):
    a,b,cc,d=[int(v) for v in(max(0,x-4*r),max(0,y-4*r),min(W,x+4*r),min(H,y+4*r))]
    if a<cc and b<d:g=np.exp(-((X[b:d,a:cc]-x)**2+(Y[b:d,a:cc]-y)**2)/(r*r))*k;f[b:d,a:cc]+=g[...,None]*np.array(c[::-1],np.float32)
FX,FY=480,1522;C0=(858.,440.);BLOOM=10.8;WIND=13.0;REV=15.4
def plant(f,cam,t,grey):
    g=float(keys(t,(3.0,.0),(4.1,.32),(5.4,.44),(6.9,.62),(8.3,.72),(10,1.0)));fade=1-ss(REV-1.1,REV-.25,t)
    if g<=.005 or fade<=0:return
    sway=.018*np.sin(t*1.7)+.03*np.sin(t*2.9+1)*ss(5,6,t)*(1-ss(6.8,7.3,t))+.05*np.sin(t*5)*ss(WIND,WIND+.6,t)
    B=cam@Tr(FX,FY)@Ro(-np.radians(13)+sway)@Sc(.80*g**.85*(.75+.25*g),.80*g)@Tr(-553,-982)
    K=lambda n,M,k=1.:over(f,warp(pc[n],M)*np.array([*(1-grey*np.array([.0,.12,.2])),1],np.float32),k*fade)
    o=[spring(t-BLOOM-.05*i) for i in range(5)];done=t>BLOOM+2.0
    lf=float(ss(.28,.9,g));bend=(1-lf)*-.9
    if done and t<WIND+.2:K('art',B);return
    K('stem',B)
    if lf>.02:K('leaf',B@Tr(635,862)@Ro(bend)@Sc(.15+.85*lf)@Tr(-635,-862))
    bud=float(ss(.12,.5,g))
    for i,n in enumerate(('rup','top','left','right','bottom')):
        phi=np.radians({'rup':-45,'top':-103,'left':-168,'right':12,'bottom':88}[n]);u=o[i]
        dl=(np.radians(-62)-phi+np.pi)%(2*np.pi)-np.pi;dl+=(i-2)*.16
        gone=float(ss(WIND+.25+.22*i,WIND+.65+.22*i,t))
        if gone>=1 or bud<=0:continue
        sc=(.60+.40*u)*(.45+.55*bud)
        K(n,B@Tr(742+(C0[0]-742)*u,522+(C0[1]-522)*u)@Tr(gone*160,-gone*120)@Ro(dl*(1-u)+gone*1.2)@Ro(phi)@Sc(sc,sc*(.42+.58*u))@Ro(-phi)@Tr(-C0[0],-C0[1]),1-gone)
def render(t):
    # ---- camera: tilt down from the sky, sit with the sprout, breathe out, punch in on the bloom, settle
    cx,cy,z=keys(t,(0,(540,690,1.55)),(2.7,(500,1290,1.5)),(4.6,(490,1330,1.62)),(8.2,(520,1240,1.32)),(10.1,(570,1130,1.38)),(10.8,(600,1070,1.52)),(11.3,(600,1070,1.38)),(13.2,(540,960,1.0)),(30,(540,960,1.0)))
    if t>REV:z=1.0+.035*(t-REV)/(DUR-REV);cy=1000
    if BLOOM<t<BLOOM+.7:e=np.exp(-(t-BLOOM)*7)*9;cx+=e*np.sin(t*71);cy+=e*np.cos(t*63)
    def cam(d):
        zz=1+(z-1)*d;c=np.clip(540+(cx-540)*d,540/zz,W-540/zz);k=np.clip(960+(cy-960)*d,960/zz,H-960/zz);return Tr(540,960)@Sc(zz)@Tr(-c,-k)
    # ---- weather
    tint=keys(t,(4.7,(1,1,1)),(5.3,(.50,.60,.72)),(6.5,(.46,.55,.68)),(7.1,(.80,.90,1.04)),(8.1,(.86,.94,1.05)),(8.8,(1.08,1.0,.94)),(9.6,(1.05,.96,.92)),(10.25,(.34,.36,.56)),(BLOOM,(.30,.33,.54)),(BLOOM+.5,(1,1,1)))
    grey=float(keys(t,(4.7,0),(5.3,.55),(6.6,.55),(7.1,.72),(8.1,.68),(8.9,.05),(9.6,.0),(10.3,.25),(BLOOM,.25),(BLOOM+.4,0)))
    rain=float(ss(4.9,5.4,t)-ss(6.5,6.9,t));sno=float(ss(6.7,7.2,t)-ss(8.0,8.6,t));lay=float(ss(6.9,7.9,t)-ss(8.3,9.2,t))
    go=float(keys(t,(0,1.0),(4.6,.93),(5.4,.80),(9.6,.10),(10.8,.05),(DUR,0.)))              # time-lapse clouds
    f=warp(base,cam(.15)).copy()
    for l,d,sp in((far,.3,330),(mid,.45,760),(near,.6,1070)):over(f,warp(l,cam(d)@Tr(-go*sp,0)))
    c=cam(.2)@np.array([800,1130,1.]);glow(f,c[0],c[1],330,(1,.80,.50),.30*(1-grey))
    def wx(im,g=grey):
        q=im[...,:3].mean(2,keepdims=True);im[...,:3]=(q+(im[...,:3]-q)*(1-g))*tint[::-1].astype(np.float32)
    wx(f);M=cam(1.);w=wall.copy() if lay<=0 else wall*(1-snow[...,None]*lay*np.array([1,1,1,0],np.float32))+snow[...,None]*lay*np.array([1.02,.97,.93,0],np.float32)
    w=warp(w,M);wx(w)
    if rain>0:w[...,:3]*=1-.22*rain
    over(f,w)
    # ---- the falling light
    if t<4.4:
        u=ss(.25,2.75,t);p=lambda u:(790-310*u+60*np.sin(u*5),500+1022*u**1.25)
        for k in range(16):
            q=max(0,u-k*.013);x,y=p(q);v=M@np.array([x,y,1.]);glow(f,v[0],v[1],(34 if k==0 else 17*(1-k/18))*z,(.55,.75,1),(1.1 if k==0 else .42*(1-k/16))*ss(0,.3,t)*(1-ss(3.4,4.4,t))*(1 if u<1 or k==0 else 0))
        if t>2.7:v=M@np.array([FX,FY-8,1.]);h=t-2.7;glow(f,v[0],v[1],90+420*out(h/.9),(.45,.62,1),.75*np.exp(-h*2.6))
    plant(f,M,t,grey*.6)
    if 9.9<t<BLOOM+.1:                                             # light gathers in the bud
        v=M@np.array([540,1100,1.]);glow(f,v[0],v[1],70+45*ss(10,10.8,t),(.40,.60,1),.42*ss(9.9,10.8,t)*(1-ss(BLOOM,BLOOM+.1,t)))
    if t>BLOOM and t<BLOOM+1.6:                                    # bloom: ring of light over the wall
        h=t-BLOOM;e=out(h/.5);v=M@np.array([540+77*e,1100-55*e,1.]);r=np.hypot(X-v[0],(Y-v[1])*1.0);R=1500*out(h/1.5)
        f+=(np.exp(-((r-R)/(60+190*h))**2)*.42*np.exp(-h*1.7))[...,None]*np.array([1,.78,.55],np.float32);glow(f,v[0],v[1],240,(.65,.78,1),.6*np.exp(-h*4.5))
    # ---- wind, whirl, reveal
    if t>WIND:
        bs=out((t-REV+.12)/.7);sw=[]
        for i,(a,b,c1,d,e,g) in enumerate(swirl):
            t0=WIND+.2+1.3*a;h=t-t0
            if h<0:continue
            k=ss(0,1.5,h);th=b*6.28+h*(3.6+1.5*c1)+1.6*ss(REV-1,REV,t)*2;yy=1500-900*((d+h*.16)%1.);col=250-95*ss(WIND+1,REV,t)+60*(c1-.5)
            burst=max(0,t-REV);col+=burst*(420*np.exp(-burst*.4))*(.5+c1);yy-=burst*(60+90*e)
            x=(617*(1-k)+540*k)+np.cos(th)*col*k*1.25;y=1045*(1-k)+yy*k+np.sin(th)*46*k;z0=np.sin(th)
            sw.append((z0,x,y,(.20+.20*e)*(1+.32*z0),th*1.3+g*6,.45+.5*abs(np.sin(h*4+g*6)),min(1,h*5)*(1-ss(.8,2.0,burst))))
        for q in sorted(sw):
            if q[0]<0 and q[6]>0:v=M@np.array([q[1],q[2],1.]);paste(f,v[0],v[1],q[3]*z,q[4],q[5],q[6],0,.86)
        if t>REV-1.4 and t<REV+1.2:v=M@np.array([540,1110,1.]);k=ss(REV-1.4,REV,t)*(1-ss(REV,REV+1.2,t));glow(f,v[0],v[1],225,(.55,.72,1),.62*k);glow(f,v[0],v[1]+190,170,(1,.82,.62),.30*k)
        if t>REV-.12:
            s=.86+.14*bs;over(f,warp(bottle,M@Tr(540,1524)@Sc(s)@Tr(-540,-1524)),float(ss(REV-.12,REV+.16,t)))
            u=(t-REV-.9)/1.0                                        # one glint across the glass
            if 0<u<1:
                b=warp(bottle,M)[...,3];f+=(b*np.exp(-((X+.45*(Y-1100)-(200+720*u))/34)**2)*.34*(Y>930))[...,None]
        for q in sorted(sw):
            if q[0]>=0 and q[6]>0:v=M@np.array([q[1],q[2],1.]);paste(f,v[0],v[1],q[3]*z*1.1,q[4],q[5],q[6])
    k0=ss(BLOOM+.3,BLOOM+1.5,t)
    if k0>0:                                                       # petals on the breeze
        for i,(a,b,c1,d,e,g) in enumerate(amb):
            nr=i%9==0;x=(a*1300+(t-BLOOM)*(60+70*c1)*(1.8 if nr else 1))%1300-110;y=(b*1500+60*np.sin(t*.9+g*6)+(t-BLOOM)*26*d)%1560+190
            clear=1-ss(REV-.2,REV+.5,t)*(1-ss(0,70,max(abs(x-540)-250,abs(y-1100)-470,-1))) if t>REV-.2 else 1
            if t>REV+.4:clear*=ss(600,720,y)
            if clear<=0:continue
            paste(f,x,y,(.62 if nr else .17+.17*c1),t*(.7+d)+g*6,.4+.55*abs(np.sin(t*1.5+g*6)),clear*k0*(.9 if nr else 1),3 if nr else 0)
    # ---- rain / snow in front
    if rain>0:
        o=np.zeros((H,W),np.float32)
        for a,b,c1,d in drops:
            ln=60+90*c1;y=(b*2300+t*(2300+900*c1))%2300-200;x=a*1300-(y*.14)
            cv2.line(o,(int(x),int(y)),(int(x-ln*.14),int(y+ln)),float(.22+.35*d),1 if c1<.6 else 2,cv2.LINE_AA)
        f+=o[...,None]*rain*np.array([.95,.88,.80],np.float32)*.75
    if sno>0:
        o=np.zeros((H,W),np.float32)
        for a,b,c1,d,e in flakes:
            r=1.6+5.5*c1**3;cv2.circle(o,(int((a*1240+45*np.sin(t*1.6+d*9)+t*45)%1240-80)*8,int((b*2000+t*(170+330*c1))%2000-40)*8),int(r*8),float(.55+.4*e),-1,cv2.LINE_AA,3)
        o=cv2.GaussianBlur(o,(0,0),1.1);f*=1-o[...,None]*sno*.9;f+=o[...,None]*sno*.9
    # ---- finishing grade (same recipe as the approved stills)
    b=cv2.GaussianBlur(cv2.resize(np.clip(f-.62,0,1),(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),6.5);b=cv2.resize(b,(W,H))
    f=1-(1-np.clip(f,0,1))*(1-np.clip(.59*b,0,1));f=f+(f*f*(3-2*f)-f)*.62;f=np.clip(f,0,1)**1.06
    g=f@np.array([.11,.59,.30],np.float32);g=g[...,None];c=f.max(2,keepdims=True)-f.min(2,keepdims=True);f=g+(f-g)*(1+.42*(1-.55*c));f*=VIG
    # ---- titles: ink-wipe from the right
    for n,y,a,bb in(('t1',150,.35,2.55),('t2',1180 if 0 else 150,3.0,4.75),('t3',190,REV+.75,99)):
        if a<=t<bb+.3:
            u=out((t-a)/.75);k=1-ss(bb,bb+.3,t);l=T[n];m=np.clip((np.arange(W)[None,:]/W-(1-u*1.25))/.14+0,0,1).astype(np.float32)[...,None]*k
            yo=int(y+(1-u)*26);h=l.shape[0];q=f[yo:yo+h];q*=1-l[...,3:]*m;q+=l[...,:3]*m
    if t>DUR-.35:f*=1-ss(DUR-.35,DUR,t)
    if t<.35:f*=ss(-.12,.35,t)
    return (np.clip(f+GR[int(t*FPS)%4],0,1)*255).astype(np.uint8)
VIG=(1-.34*np.clip(np.hypot((X-W/2)/W,(Y-H/2)/H)-.34,0,1)**1.2*2)[...,None].astype(np.float32);GR=[rnd.normal(0,.0055,(H,W,1)).astype(np.float32) for _ in range(4)]
if __name__=='__main__':
    if sys.argv[2]=='frame':
        for t,o in zip(sys.argv[3].split(','),sys.argv[4].split(',')):cv2.imwrite(o,render(float(t)))
    else:
        a,b=int(sys.argv[3]),int(sys.argv[4]);p=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt bgr24 -s {W}x{H} -r {FPS} -i - -c:v libx264 -preset veryfast -crf 13 -pix_fmt yuv420p {sys.argv[5]}'.split(),stdin=subprocess.PIPE)
        for i in range(a,b):p.stdin.write(render(i/FPS).tobytes())
        p.stdin.close();sys.exit(p.wait())
