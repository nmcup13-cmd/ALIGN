import numpy as np
from scipy.signal import lfilter, butter, sosfilt
from scipy.io import wavfile
SR=44100; DUR=60; N=SR*DUR; BPM=120; BEAT=60/BPM
rng=np.random.default_rng(7)
L=np.zeros(N); R=np.zeros(N)
def add(buf,start,sig,gain=1.0,pan=0.0):
    i=int(start*SR)
    if i>=N: return
    s=sig[:N-i]*gain
    L[i:i+len(s)]+=s*(1-max(0,pan)); R[i:i+len(s)]+=s*(1+min(0,pan))
def t_(d): return np.arange(int(d*SR))/SR
def env(d,a=0.005,r=None):
    t=t_(d); r=r or d; e=np.minimum(t/a,1)*np.exp(-t/(r/4)); return e
def kick(g=1):
    t=t_(0.35); f=45+110*np.exp(-t*28); ph=2*np.pi*np.cumsum(f)/SR
    return np.sin(ph)*np.exp(-t*9)*g
def snare(g=1):
    t=t_(0.25); n=rng.standard_normal(len(t)); n=sosfilt(butter(2,1500,'hp',fs=SR,output='sos'),n)
    return (n*np.exp(-t*20)*0.8+np.sin(2*np.pi*190*t)*np.exp(-t*25)*0.5)*g
def hat(g=1,open_=False):
    d=0.25 if open_ else 0.06; t=t_(d); n=rng.standard_normal(len(t)); n=sosfilt(butter(2,7000,'hp',fs=SR,output='sos'),n)
    return n*np.exp(-t*(14 if open_ else 70))*g
def clap(g=1):
    t=t_(0.2); n=rng.standard_normal(len(t)); n=sosfilt(butter(2,1200,'bp',fs=SR,output='sos') if False else butter(2,[900,5000],'bp',fs=SR,output='sos'),n)
    return n*np.exp(-t*22)*g
def saw(f,d,detune=0.0):
    t=t_(d); return 2*((t*f*(1+detune))%1)-1
def lp(sig,fc):
    return sosfilt(butter(2,fc,'lp',fs=SR,output='sos'),sig)
def pluck(f,d=0.22,g=1):
    t=t_(d); s=(saw(f,d)+saw(f,d,0.004))*0.5; s=lp(s,min(6000,f*6)); return s*np.exp(-t*14)*g
def bass(f,d,g=1):
    t=t_(d); s=np.sin(2*np.pi*f*t)+0.4*saw(f,d); s=lp(s,400); return s*np.minimum(t/0.01,1)*np.minimum((d-t)/0.03,1)*g
def pad(freqs,d,g=1,bright=1200):
    t=t_(d); s=sum(saw(f,d,dt) for f in freqs for dt in (-0.004,0.004,0.0)); s=lp(s/len(freqs),bright)
    e=np.minimum(t/0.8,1)*np.minimum((d-t)/0.8,1); return s*e*g*0.35
def lead(f,d,g=1):
    t=t_(d); s=saw(f,d,0.003)+saw(f,d,-0.003)+0.5*np.sign(np.sin(2*np.pi*f*t)); s=lp(s,3500)
    e=np.minimum(t/0.01,1)*np.minimum((d-t)/0.05,1); return s*e*g*0.3
def riser(d,g=1):
    t=t_(d); n=rng.standard_normal(len(t)); n=sosfilt(butter(2,2500,'hp',fs=SR,output='sos'),n)
    ph=2*np.pi*np.cumsum(200+1800*(t/d)**2)/SR
    return (n*0.5+np.sin(ph)*0.6)*((t/d)**2.2)*g
def boom(g=1):
    t=t_(2.2); f=60*np.exp(-t*1.2)+28; s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*1.6)
    n=sosfilt(butter(2,400,'lp',fs=SR,output='sos'),rng.standard_normal(len(t)))*np.exp(-t*4)*0.6
    return (s+n)*g
def crash(g=1):
    t=t_(2.6); n=sosfilt(butter(2,4000,'hp',fs=SR,output='sos'),rng.standard_normal(len(t))); return n*np.exp(-t*2.2)*g
def bell(f,d=1.6,g=1):
    t=t_(d); s=np.sin(2*np.pi*f*t)+0.5*np.sin(2*np.pi*f*2.76*t)+0.3*np.sin(2*np.pi*f*5.4*t); return s*np.exp(-t*2.6)*g*0.5
CH=[ (110,[220,261.6,329.6,440]),(87.3,[174.6,220,261.6,349.2]),(130.8,[261.6,329.6,392,523.3]),(98,[196,246.9,293.7,392]) ]
def chord(bar): return CH[bar%4]
def bar_t(b): return b*4*BEAT
def kicks(b0,b1,every=1,g=1):
    for b in range(int(b0*4),int(b1*4)):
        if b%every==0: add(None,b*BEAT,kick(),g)
def hats(b0,b1,g=1,sixteenth=False):
    step=0.25 if sixteenth else 0.5
    k=int(b0*4/step)
    while k*step<b1*4:
        tt=k*step*BEAT; off=(k*step)%1
        add(None,tt,hat(g*(1.0 if off==0.5 else 0.5),open_=(off==0.5 and not sixteenth)),1,pan=0.2)
        k+=1
def backbeat(b0,b1,g=1):
    for b in range(int(b0*4),int(b1*4)):
        if b%4 in (1,3): add(None,b*BEAT,snare(),g*0.8); add(None,b*BEAT,clap(),g*0.5)
def basses(b0,b1,g=1,pump=True):
    for b in range(b0,b1):
        r=chord(b)[0]
        for k in range(8):
            add(None,bar_t(b)+k*BEAT/2,bass(r,BEAT/2*0.9),g*(1.0 if k%2==0 else 0.7))
def arps(b0,b1,g=1,fast=True):
    for b in range(b0,b1):
        notes=chord(b)[1]; pat=[0,1,2,3,2,1,2,3] if fast else [0,2,1,3]
        step=BEAT/2 if fast else BEAT
        for k in range(8 if fast else 4):
            f=notes[pat[k]]*(2 if k%4==3 else 1)
            add(None,bar_t(b)+k*step,pluck(f,0.22,g),1,pan=-0.3+0.15*(k%4))
def pads(b0,b1,g=1,bright=1200):
    for b in range(b0,b1): add(None,bar_t(b),pad(chord(b)[1],4*BEAT+0.4,g,bright),1)
def snare_roll(start,end,g=1):
    t=start; n=0
    total=end-start
    while t<end-0.02:
        rate=BEAT/2*(0.5**(int(4*(t-start)/total))) if total>0 else BEAT/2
        add(None,t,snare(),g*(0.3+0.7*(t-start)/total)); t+=max(rate,0.06)
# Bars: 1 bar = 2s. Bar index = time/2.
# 0-4s hero: pad + soft pulse
pads(0,2,0.7,700); kicks(0,2,2,0.35)
# 4-10s hook: tension (bars 2-4): dark pad, heartbeat, riser
pads(2,5,0.9,600)
for b in range(2*4,5*4):  # heartbeat double thump on beat 1 and 1.5
    if b%4==0: add(None,b*BEAT,kick(),0.7); add(None,(b+0.5)*BEAT,kick(),0.45)
add(None,4.0,riser(6.0),0.5)
snare_roll(8.0,10.0,0.9)
# 10s IMPACT: peak 1 (bars 5-8: 10-18s) and groove to 26 (bars 9-12)
add(None,10.0,boom(),0.9); add(None,10.0,crash(),0.5)
kicks(5,13,1,1.0); hats(5,13,0.8); backbeat(5,13,0.9); basses(5,13,0.9)
pads(5,13,0.6,1800); arps(5,9,0.5); arps(9,13,0.7)
# 26-32s DOWN (bars 13-15): strip drums, filtered pads, sparse pluck, then riser/roll into 34
pads(13,16,0.9,500); arps(13,16,0.35,fast=False)
for b in range(13,16): add(None,bar_t(b),bell(chord(b)[1][3]*2,1.6,0.35),1)
add(None,28.0,riser(6.0),0.6)
snare_roll(31.0,34.0,0.8)
# 34s PEAK 2 (bars 17-20: 34-42): drop with lead
add(None,34.0,boom(),1.0); add(None,34.0,crash(),0.6)
kicks(17,21,1,1.0); hats(17,21,0.9,sixteenth=True); backbeat(17,21,1.0); basses(17,21,1.0)
pads(17,21,0.7,2400); arps(17,21,0.75)
mel=[(0,440),(1,523.3),(2,659.3),(3,523.3),(4,587.3),(5,523.3),(6,440),(7,392)]
for b in range(17,21):
    for k in range(8):
        f=[ [440,523.3,659.3,523.3,587.3,523.3,440,392],[349.2,440,523.3,440,523.3,440,349.2,330],[523.3,659.3,784,659.3,698.5,659.3,523.3,494],[392,493.9,587.3,493.9,587.3,493.9,392,370] ][b%4][k]
        add(None,bar_t(b)+k*BEAT/2,lead(f,BEAT/2*0.85,0.8),1,pan=0.15)
# 42s: down-breath before climax (42-45): pad only + rising riser, title hold
pads(21,23,0.9,900); add(None,42.0,riser(6.0),0.7)
for b in range(21*4,23*4+2):
    if b%2==0: add(None,b*BEAT,kick(),0.4+0.03*(b-84))
snare_roll(45.0,48.0,1.0)
# 48s CLIMAX (bars 24-25 : 48-52): everything, higher octave arps, double-time hats
add(None,48.0,boom(),1.2); add(None,48.0,crash(),0.9)
kicks(24,26,1,1.1); hats(24,26,1.0,sixteenth=True); backbeat(24,26,1.1); basses(24,26,1.1)
pads(24,26,0.9,3500); arps(24,26,0.9)
for b in range(24,26):
    for k in range(8):
        f=[ [880,1046.5,1318.5,1046.5,1174.7,1046.5,880,784],[698.5,880,1046.5,880,1046.5,880,698.5,659.3] ][b-24][k]
        add(None,bar_t(b)+k*BEAT/2,lead(f,BEAT/2*0.85,0.9),1,pan=-0.15)
# 52s RESOLVE: final hit, major chord pad (C major), sparkle bells, fade
add(None,52.0,boom(),0.9); add(None,52.0,crash(),0.7)
for f in [261.6,329.6,392,523.3]: add(None,52.0,pad([f,f*2],8.0,1.0,2200),0.6)
for k,f in enumerate([523.3,659.3,784,1046.5,784,659.3,523.3,659.3,784,1046.5,1318.5]):
    add(None,52.6+k*0.5,bell(f,1.8,0.7),1,pan=(-0.4+0.08*k))
add(None,56.0,bell(1046.5,3.5,0.9),1)
# master: gentle delay, normalise, fade in/out
def delay(x,d,fb,mix):
    n=int(d*SR); y=x.copy()
    for k in range(1,4): y[n*k:]+=x[:-n*k]*(fb**k)*mix
    return y
L=delay(L,0.375,0.5,0.35); R=delay(R,0.5,0.5,0.35)
m=np.stack([L,R],1); m=np.tanh(m*0.9); m/=np.max(np.abs(m)); m*=0.88
fin=int(0.3*SR); fout=int(1.5*SR); m[:fin]*=np.linspace(0,1,fin)[:,None]; m[-fout:]*=np.linspace(1,0,fout)[:,None]
wavfile.write("/tmp/clip/music.wav",SR,(m*32767).astype(np.int16)); print("audio ok")
