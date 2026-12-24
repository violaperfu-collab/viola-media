import numpy as np,subprocess,wave
SR=44100;D=29.0;N=int(D*SR);t=np.arange(N)/SR;rng=np.random.default_rng(3)
raw=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','vo.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout,np.float32)
vo=np.zeros(N);cuts=[0,5.85,8.9,17.62,len(raw)/SR];off=[0,.5,.9,1.2]
for a,b,o in zip(cuts,cuts[1:],off):
    s=raw[int(a*SR):int(b*SR)].copy();f=200;s[:f]*=np.linspace(0,1,f);s[-f:]*=np.linspace(1,0,f);i=int((a+o)*SR);vo[i:i+len(s)]+=s
m=np.zeros(N)
def add(at,s,g=1):
    i=int(at*SR)
    if i<N:n=min(len(s),N-i);m[i:i+n]+=s[:n]*g
def lp(x,fc,hi=0):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);X*=1/(1+(f/fc)**4)
    if hi:X*=1-1/(1+(f/hi)**4)
    return np.fft.irfft(X,len(x))
def e(d,k):return np.exp(-np.arange(int(d*SR))/SR*k)
def tt(d):return np.arange(int(d*SR))/SR
dum=np.sin(2*np.pi*(72*tt(.4)+22*(1-np.exp(-tt(.4)*30))/30*2))*e(.4,11)
tak=lp(rng.normal(size=int(.15*SR)),6500,1300)*e(.15,42)*1.6
def pluck(f,d=1.2):
    q=tt(d);return sum(np.sin(2*np.pi*f*k*q)*np.exp(-q*(4+2.2*k))/k**1.2 for k in range(1,8))
def party(a,b):
    bt=60/104;mel=[0,4,7,4,5,7,9,7,12,9,7,5,4,5,2,0];k=0;T=a
    while T<b:
        s=k%8
        if s in(0,4):add(T,dum,.42)
        if s in(1,3,6):add(T,tak,.17)
        if s in(2,5,7):add(T,tak,.06)
        if k%2==0 or k%8==3:add(T,pluck(293.66*2**(mel[(k//2)%16]/12)),.11)
        if s==0:
            for z in(0,4,7):add(T,pluck(146.83*2**(z/12),1.8),.06)
        T+=bt/2;k+=1
    n=int((b-a)*SR);c=lp(rng.normal(size=n),900,250)*(1+.5*np.sin(2*np.pi*3.1*np.arange(n)/SR)*np.sin(2*np.pi*.7*np.arange(n)/SR));add(a,c,.07)
F1=5.5;F2=21.15
party(0,F1);m[int(F1*SR):]=0
m[int((F1-.01)*SR):int(F1*SR)]*=np.linspace(1,0,int(F1*SR)-int((F1-.01)*SR))
def click(at):
    c=lp(rng.normal(size=int(.05*SR)),9000,1800)*e(.05,90);add(at,c,.8);add(at+.07,c,.55)
click(F1)
for h in(6.5,7.4,8.3,9.05):add(h,dum,.35);add(h+.2,dum,.2)
def pad(a,b,ch,g):
    q=tt(b-a);en=np.minimum(1,q/.5)*np.minimum(1,(b-a-q)/.5);add(a,sum(np.sin(2*np.pi*f*q+i)+.5*np.sin(2*np.pi*f*1.004*q)+.2*np.sin(4*np.pi*f*q) for i,f in enumerate(ch))*en,g)
pad(6.2,9.6,[73.4,110,130.8],.035)
prog=[[146.8,220,293.7,370],[123.5,185,293.7,370],[98,196,246.9,370],[110,220,277.2,329.6]]
for i,T in enumerate(np.arange(9.4,18.9,2.4)):
    en=min(T+2.9,19.1);pad(T,en,prog[i%4],.016)
    for j in range(8):
        if T+j*.3<18.8:add(T+j*.3,pluck(prog[i%4][[1,2,3,2,1,3,2,3][j]]*2),.055)
def whoosh(at,d=.35,g=.14):
    n=lp(rng.normal(size=int(d*SR)),3500,500)*np.sin(np.pi*tt(d)/d)**2;add(at-d/2,n,g)
for a in(6.35,9.4,12.65,14.3,16.62,17.35,18.92,21.9):whoosh(a)
sp=lp(rng.normal(size=int(.5*SR)),12000,3500)*np.minimum(1,tt(.5)/.03)*e(.5,7)
add(13.2,sp,.5);add(15.25,sp,.5)
for a in(14.3+.8,16.7):add(a,pluck(1174.7,1.),.10)
for a in(13.65,18.0):add(a,pluck(155,.35),.18);add(a+.09,pluck(146,.35),.18)
party(18.92,F2);click(F2)
for i,(a,ch) in enumerate([(21.4,prog[0]),(24.0,prog[2]),(26.4,prog[0])]):
    pad(a,min(a+3,29),ch,.02)
    for j in range(8):
        if a+j*.3<28.2:add(a+j*.3,pluck(ch[[1,2,3,2,1,2,3,2][j]]*2,1.6),.06)
m*=np.where(t>28,np.clip(29-t,0,1),1)
env=np.abs(vo);w=int(.12*SR);env=np.convolve(env,np.ones(w)/w,'same');duck=1-.55*np.clip(env/.04,0,1)
vo*=.5/np.sqrt(np.mean(raw[np.abs(raw)>.02]**2))*.38
m[int(6.2*SR):int(9.3*SR)]*=.5;M=m*duck*1.6;o=vo+M;o=np.tanh(o/ max(1e-9,np.abs(o).max())*1.3)
w=wave.open('mix.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((o*30000).astype('<i2').tobytes())
def rms(z,a,b):return 20*np.log10(np.sqrt(np.mean(z[int(a*SR):int(b*SR)]**2))+1e-9)
for a,b in[(0,5),(7,9),(10,13),(19,21),(22,25)]:print(a,b,'vo',round(rms(vo,a,b),1),'music',round(rms(M,a,b),1))
