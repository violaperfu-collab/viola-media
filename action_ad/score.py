# Trailer score + impacts, cut to the picture. usage: score.py <raw.wav 48k stereo> <out.wav>
import sys,numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000;D=541/24;N=int(D*SR);rng=np.random.default_rng(7)
T=lambda d:np.arange(int(d*SR))/SR
def filt(x,f,k):return sosfilt(butter(2,f,k,fs=SR,output='sos'),x)
dry=np.zeros(N+SR*4);wet=np.zeros(N+SR*4)
def add(x,t,g=1,w=.3):
    i=int(t*SR);x=x[:len(dry)-i];dry[i:i+len(x)]+=g*x;wet[i:i+len(x)]+=g*w*x
def boom(d=2.2):
    t=T(d);return np.tanh(2.2*np.sin(2*np.pi*(34*t+70*(1-np.exp(-t*14))/14))*np.exp(-t*2.3))+.7*filt(rng.normal(size=len(t)),1800,'low')*np.exp(-t*16)
def taiko(f=62):
    t=T(.6);return np.sin(2*np.pi*(f*t+60*(1-np.exp(-t*30))/30))*np.exp(-t*8)+.35*filt(rng.normal(size=len(t)),900,'low')*np.exp(-t*30)
def braam(d=2.2,notes=(36.7,73.4,110,146.8)):
    t=T(d);x=0
    for f in notes:
        for c in(-.006,0,.007):x=x+2*((f*(1+c)*t)%1)-1
    lo=filt(x,320,'low');hi=filt(x,1500,'low');e=np.minimum(t/.03,1)*np.exp(-t*1.5)
    return np.tanh((lo+.5*hi*np.exp(-t*4))*.3)*e
def riser(d):
    t=T(d);p=t/d;n=rng.normal(size=len(t));return (filt(n,[500,5000],'band')*.6+.35*np.sin(2*np.pi*(120*t+260*t*t/d)))*p**3
def pad(d,notes,cut=900):
    t=T(d);x=sum(2*((f*(1+c)*t)%1)-1 for f in notes for c in(-.004,.004));return filt(x,cut,'low')*np.minimum(t/.4,1)*np.minimum((d-t)/.8,1)*.08
b=60/132
# chase drums
for a,z in((.0,2.6),(4.35,6.6)):
    k=0;t=a
    while t<z:add(taiko(58 if k%4==0 else 80),t,.55 if k%4==0 else .28,.25);t+=b/2;k+=1
for t,g in((0,.7),(2.75,1),(4.35,1.),(9.93,1.),(11.708,1),(12.168,.8),(13.458,.7),(17.542,1.1),(18.0,.7),(18.46,.6)):add(boom(),t,g*.75)
for t,g in((2.75,.8),(11.708,.8),(12.168,.6),(17.542,.9)):add(braam(),t,g*.7,.5)
add(riser(.9),1.85,.3);add(riser(1.4),8.5,.35,.5);add(riser(1.2),16.34,.35)
# heartbeat while the bottle falls
for t in(7.0,7.25,7.9,8.15,8.7,8.92):add(taiko(48),t,.6,.1)
add(pad(3.0,(587.3,880),4000),6.9,.35,.6)
# heroic D minor -> Bb -> F -> D under the walk and end card
for t,d,n in((13.46,2.3,(73.4,146.8,220,293.7,349.2)),(15.4,2.3,(58.3,116.5,233.1,293.7,349.2)),(17.54,2.6,(87.3,174.6,220,261.6,349.2)),(19.7,2.8,(73.4,146.8,220,293.7,440))):add(pad(d,n,1500),t,.9,.5)
for k in range(8):add(taiko(58 if k%4==0 else 80),13.458+k*b,.35,.25)
t=T(2.4);ir=lambda s:np.random.default_rng(s).normal(size=len(t))*np.exp(-t*2.6)
out=np.stack([dry+.045*fftconvolve(wet,filt(ir(s),[140,4500],'band'))[:len(dry)] for s in(1,2)],1)[:N]
_,raw=wavfile.read(sys.argv[1]);raw=raw/32768
def seg(a,n,at,fi=.02,fo=.05,g=1.):
    x=raw[int(a*SR):int((a+n)*SR)].copy();m=len(x);u=np.arange(m)/SR
    x*=(np.minimum(u/fi,1)*np.clip((m/SR-u)/fo,0,1))[:,None]*g;i=int(at*SR);out[i:i+m]+=x[:N-i]
seg(0,2.75,0,g=1.3);seg(3.167,5.4,4.0,g=.9);seg(8.5417,2.6,9.375,fo=.3,g=1.1);seg(10.875,4.1,13.458,fo=.6,g=1.2)
f=int(.7*SR);out[-f:]*=np.linspace(1,0,f)[:,None]
out=np.tanh(out*.9);wavfile.write(sys.argv[2],SR,(out/np.abs(out).max()*.9*32767).astype(np.int16))
