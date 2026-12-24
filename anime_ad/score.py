# Scene sound (rain, thunder, wind, whooshes), synthesized and cut to the film. usage: score.py <out.wav> [music]
# The score is off unless 'music' is passed.
import sys,numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000;DUR=21.;N=int(DUR*SR);rng=np.random.default_rng(3);L=np.zeros((N+SR*5,2));V=np.zeros_like(L)
T=lambda d:np.arange(int(d*SR))/SR
F=lambda x,f,k,o=2:sosfilt(butter(o,f,k,fs=SR,output='sos'),x)
m=lambda n:440*2**((n-69)/12)
def add(x,t,g=1,p=0.,w=.4):
    i=int(t*SR);x=x[:len(L)-i];st=np.stack([x*np.cos((p+1)*np.pi/4),x*np.sin((p+1)*np.pi/4)],1)*1.4*g;L[i:i+len(x)]+=st;V[i:i+len(x)]+=st*w
def piano(n,v=1,d=3.2):
    t=T(d);f=m(n);x=sum(np.sin(2*np.pi*f*k*np.sqrt(1+.0004*k*k)*t+k)*np.exp(-t*(1.1+.55*k)*(f/260)**.35)/k**(1.7-.5*v) for k in range(1,9));return x*np.minimum(t/.004,1)*np.minimum((d-t)/.2,1)*v*.22
def harp(n,v=1):t=T(2);f=m(n);return (np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)*np.exp(-t*5))*np.exp(-t*3.2)*np.minimum(t/.003,1)*v*.16
def strings(ns,d,a=.8,r=.9,cut=1600,v=1):
    t=T(d);x=0
    for n in ns:
        for c in(-.005,-.002,.002,.0055):ph=np.cumsum(m(n)*(1+c)*(1+.0032*np.sin(2*np.pi*5.1*t+c*900)))/SR;x=x+2*(ph%1)-1
    return F(x,cut,'low')*np.minimum(t/a,1)*np.minimum((d-t)/r,1)*.028*v
def noise(d,lo,hi):return F(rng.normal(size=int(d*SR)),[lo,hi],'band')
def boom(v=1):t=T(3);return (np.tanh(1.8*np.sin(2*np.pi*(38*t+60*(1-np.exp(-t*12))/12))*np.exp(-t*1.7))+.35*F(rng.normal(size=len(t)),700,'low')*np.exp(-t*9))*v
MUSIC='music' in sys.argv[2:]
if not MUSIC:
    piano=harp=strings=lambda *a,**k:np.zeros(SR)
    _b=boom;boom=lambda v=1:F(_b(v),90,'low')*.6
env=lambda t,*k:np.interp(t,[a for a,_ in k],[b for _,b in k])
# B minor -> D major. quiet piano line over the waiting, full strings when it opens
for t,ns in((0,(35,54,62)),(2.7,(43,59,62)),(5.3,(40,55,59)),(7.9,(42,57,61))):add(strings([n+12 if n<48 else n for n in ns],3.3,1.0,1.1,900,1.1),t,.9)
mel=[(.3,78),(.95,76),(1.6,74),(2.7,71),(3.35,74),(4.0,76),(4.65,78),(5.3,79),(6.1,78),(6.9,76),(7.9,73),(8.55,76),(9.2,78),(9.75,81)]
for t,n in mel:add(piano(n,.95),t,1,rng.uniform(-.3,.3),.6)
for t,n in((0.3,47),(2.7,43),(5.3,40),(7.9,42)):add(piano(n,.8,4),t,.9,-.2);add(piano(n+12,.5,4),t+.33,.8,-.1)
for i in range(9):add(harp((71,74,78,83,86)[i%5],.5),.5+i*.24,.55,.5*np.sin(i),.8)       # falling light
add(boom(.35),2.72,.7);[add(harp(n,.8),2.72+.05*i,.8,(-1)**i*.4,.9) for i,n in enumerate((59,66,71,74,78))]
# hush, reversed swell, bloom
t=T(1.0);add(F(rng.normal(size=len(t)),[600,6000],'band')*(t/1.0)**3*.11,9.82,1,0,.6)
t=T(.9);add(strings((74,78,81),.9,.85,.03,3500,1.2)[:len(t)]*(t/.9)**1.5,9.9)
B=10.8;add(boom(),B,.62);[add(harp(n,1),B+.045*i,1,.6*np.sin(i*2),.9) for i,n in enumerate((62,66,69,74,78,81,86,90,93))]
CH=((B,2.35,(43,55,62,66,71,74,79)),(B+2.2,1.35,(45,57,61,64,69,73,76)),(B+3.4,1.35,(47,59,62,66,71,74,78)),(15.4,2.7,(38,50,57,62,66,69,74,78)),(17.9,1.6,(43,55,59,62,67,71,74)),(19.3,1.7,(38,50,57,62,66,69,74)))
for t,d,ns in CH:add(strings(ns,d,.12 if t in(B,15.4) else .3,.5,2600,1.25),t,.85,0,.45);add(piano(ns[0],1,3),t,1,-.2)
for t,n in((10.8,86),(11.45,85),(12.1,83),(12.75,81),(13.0,85),(13.6,83),(14.2,83),(14.8,86),(15.4,90),(16.05,88),(16.7,86),(17.3,81),(17.9,83),(18.5,86),(19.3,86)):add(piano(n,1),t,1.05,.15,.6);add(piano(n-12,.7),t,.8,-.15,.5)
for i in range(22):add(harp((62,66,69,74,78,81,85,86)[i%8]+(12 if i>12 else 0),.6),13.05+i*.105,.5,np.sin(i*.8),.8)   # whirl
t=T(1.5);add(noise(1.5,300,5000)*(t/1.5)**3*.14,13.9,1,0,.5);add(boom(),15.4,.7);[add(harp(n,1),15.4+.04*i,.9,.6*np.sin(i*2),.9) for i,n in enumerate((62,69,74,78,81,86,90))]
t=T(1.2);add(sum(np.sin(2*np.pi*f*t)*np.exp(-t*(5+i)) for i,f in enumerate((2793,3520,5274)))*.05*MUSIC,16.3,1,.2,1)  # glint
ti=np.arange(len(L))/SR
def bed(lo,hi,g,*k):L[:]+=np.stack([noise(len(L)/SR,lo,hi) for _ in(0,1)],1)*(env(ti,*k)*g)[:,None]
bed(180,900,.030,(0,.6),(2.5,.35),(5,.8),(7,1.),(9,.4),(10.6,0),(12.8,.2),(14.6,1.4),(15.6,.4),(21,.3))
bed(1200,9000,.030,(0,0),(4.85,0),(5.4,1),(6.5,1),(7,0),(26,0))
x=F(rng.normal(size=SR*3),130,'low')*np.exp(-T(3)*1.6);add(x/np.abs(x).max()*.30,5.45,1,-.3,.5)        # distant thunder
t=T(3.2);ir=np.stack([F(np.random.default_rng(s).normal(size=len(t)),[180,6500],'band')*np.exp(-t*1.9) for s in(1,2)],1)
o=L+np.stack([fftconvolve(V[:,i],ir[:,i])[:len(L)] for i in(0,1)],1)*.030;o=o[:N];q=int(.6*SR);o[-q:]*=np.linspace(1,0,q)[:,None]**1.3
o=np.tanh(o/np.abs(o).max()*1.5);wavfile.write(sys.argv[1],SR,(o/np.abs(o).max()*.9*32767).astype(np.int16))
