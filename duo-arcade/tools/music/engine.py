"""Offline two-channel arrangement renderer. Instrument recordings are from VSCO 2 CE (CC0).
All generated cues are original scores in motifs.py. No samples are distributed individually.
"""
import os,math
os.environ.update(OPENBLAS_NUM_THREADS="1",MKL_NUM_THREADS="1",OMP_NUM_THREADS="1")
import numpy as np
from pathlib import Path
from functools import lru_cache
from scipy import signal
import scipy.io.wavfile as wav
import warnings
warnings.filterwarnings('ignore',category=wav.WavFileWarning)
import subprocess
ROOT=Path(__file__).resolve().parents[2]
S=44100
T=np.float32
raw=ROOT/'lab'/'orchestra'/'raw'
# Directory, release, pan, nominal correction (linear), attack ramp
sections={
 'piano':('UprightPiano',.66,-.14,1.,.003),
 'harp':('Harp',1.1,.34,1.,.003),
 'flute':('FluteSusVib',.16,-.08,.68,.067),
 'reed':('ClarinetSus',.1,.13,.72,.055),
 'oboe':('OboeSusNV',.1,-.09,.67,.065),
 'bell':('Glockenspiel',1.08,.32,.65,.002),
 'mar':('Marimba',.21,-.22,1.14,.003),
 'xylo':('Xylophone',.27,.3,.77,.002),
 'bass':('ContrabassPizz',.255,.08,1.42,.005),
 'bassbow':('ContrabassSusVB-Quiet',.385,.23,1.28,.18),
 'cello':('CelloEnsSusVib-Quiet',.36,.21,1.05,.13),
 'ca':('CelloEnsPizz',.31,.12,1.21,.004),
 'va':('ViolaEnsPizz',.19,.3,1.,.003),
 'vn':('ViolinEnsPizz',.26,-.24,1.,.003),
 'spic':('ViolinEnsSpic',.155,-.18,.93,.007),
 'viola':('ViolaEnsSusVib',.39,.22,.83,.14),
 'violins':('ViolinEnsSusVib-Quiet',.36,-.34,.88,.155),
 'fiddle':('SViolinVib-Quiet',.16,-.08,.75,.083),
 'horn':('FHornSus',.25,.15,.77,.11),
 'trumpet':('TrumpetStac',.16,-.16,.64,.023),
 'basso':('BassoonStac',.16,-.28,1.18,.01),
 'timp':('Timpani',.72,.27,1.21,.005),
 'chime':('TubularBells',1.47,-.22,.43,.003),
 'violaPluck':('ViolaEnsPizz',.16,-.17,.96,.003)
}
files={k:sorted([int(p.stem) for p in (raw/v[0]).glob('*.wav')]) for k,v in sections.items()}
def filt(x,hz,typ,N=2):
 return signal.sosfilt(signal.butter(N,hz,btype=typ,fs=S,output='sos').astype(T),x,axis=0).astype(T)
def soften(x):return np.clip(x,0.,1.)**2*(3.-2.*np.clip(x,0.,1.))
def amp(x):
 if len(x)<48:return np.max(np.abs(x))
 w=441
 d=x[:len(x)//w*w].reshape(-1,w*(1 if x.ndim<2 else x.shape[1])).astype(T)
 return max(1e-6,np.sqrt((d*d).mean(axis=1).max()))
def fade(n):
 return soften(np.linspace(0,1,n,dtype=T))
@lru_cache(120)
def load(section,tone):
 p=raw/sections[section][0]/(str(tone)+'.wav')
 sr,x=wav.read(p);assert sr==S
 x=x[:S*7].astype(T)
 if x.ndim<2:x=np.repeat(x[:,None],2,axis=1)
 # Pre-align the playing edge, preserving the breath and bow noise before it.
 x/=np.max(np.abs(x))+1.e-10
 w=88;power=(x[:len(x)//w*w].reshape(-1,w*2)**2).mean(axis=1)
 start=np.argmax(power>power.max()*.0175)
 dry=section in ('bell','harp','piano','ca','va','vn','mar','spic','chime','trumpet','basso','bass','timp')
 x=x[w*max(0,int(start)-(2 if dry else 12)):].copy()
 x=filt(x, max(28,min(280,440*2**((tone-69)/12.)*.42)),'highpass')
 x/=amp(x)
 return x
def synth(name,note):
 rng=np.random.default_rng(note+999)
 f=440*2**((note-69)/12)
 length=4 if name not in ('snare','hat','tock','brush','kick','deep','shake','clap') else 1
 t=np.arange(S*length,dtype=T)/S
 a=t*f*math.tau
 if name=='velvet':
    x=(np.sin(a+.63*np.sin(2*a)*np.exp(-t*3.9))+.22*np.sin(a*2.006)+.123*np.sin(a*3.005)*np.exp(-t*1.8))*np.exp(-t*1.41)
 elif name=='glass':
    x=np.sin(a+.55*np.exp(-4*t)*np.sin(a*3.7))+.27*np.sin(1.997*a)+np.exp(-3*t)*.24*np.sin(4.65*a)
    x*=np.exp(-1.68*t)
 elif name=='zither':
    x=np.zeros_like(a)
    for k in range(1,10):
       x+=np.sin((k+.00047*k*k)*a+.6*k)*math.sin(2.19*k+.03)/k**.63*np.exp(-t*(2.4+.73*k))
    x+=np.sin(a+1.43)*np.exp(-1.42*t)*.42
 elif name=='pad':
    x=np.zeros_like(a)
    for j in range(6):
       r=rng.uniform(-.003,.003)
       x+=np.sin(a*(1+r)+np.sin(t*(1.+j*.22))*.14+rng.uniform(-.9,.9))
    x+=np.sin(a*2.005+t)*.72+np.sin(a*3.006)*.38
 elif name=='pulse':
    x=(np.tanh(np.sin(a)*2.5)*.97+np.sin(2*a)*.35+np.sin(1.006*a)*.45)*np.exp(-2.1*t)
 elif name=='deepbass':
    x=(np.sin(a)*1.07+.27*np.sin(2*a+.2)+.16*np.sin(3.012*a))*np.exp(-.68*t)
 elif name in ('kick','deep'):
    x=np.sin(2*np.pi*(t*([51,89][name=='deep'])+2.74*(1.-np.exp(-t*49))))*np.exp(-t*(8 if name=='kick' else 11))
    x+=rng.normal(size=t.shape).astype(T)*.21*np.exp(-t*168)
 elif name in ('hat','brush','shake','clap','snare','tock','swell'):
    noise=rng.normal(size=t.shape).astype(T)
    if name=='hat':
       x=filt(noise,7640,'highpass')*np.exp(-60*t)
    elif name=='snare':
       x=filt(noise,[620,9400],'bandpass')*.78*np.exp(-21*t)+np.sin(192*math.tau*t)*np.exp(-32*t)
    elif name=='clap':
       x=filt(noise,[1300,7200],'bandpass')*np.exp(-25*t)*(1+1.5*(np.sin(t*455)>.71))
    elif name=='tock':
       x=(np.sin(725*math.tau*t)+np.sin(1580*math.tau*t)*.38+noise*.46)*np.exp(-77*t)
    elif name=='swell':
       x=filt(noise,[1760,7800],'bandpass')*np.exp(-1.23*t)
    else:
       x=filt(noise,[4300,10300] if name=='shake' else [920,6100],'bandpass')*np.exp(-18*t)*(np.sin(t*34)**2+.17)
 else:raise KeyError(name)
 x=x.astype(T);x/=amp(x)
 return np.column_stack([x,x])
@lru_cache(185)
def voiced(name,pitch):
 if name not in files:return synth(name,pitch)
 root=min(files[name],key=lambda y:abs(y-pitch))
 x=load(name,root)
 if root==pitch:return x
 ratio=2**((pitch-root)/12)
 # Rational resampling, with a maximum of one cent error.
 from fractions import Fraction
 q=Fraction(float(1/ratio)).limit_denominator(104)
 return signal.resample_poly(x,q.numerator,q.denominator,axis=0).astype(T)
def reverb(x,depth,decay,seed):
 rng=np.random.default_rng(seed)
 wet=np.zeros_like(x)
 for j in (0,1):
   span=int(S*decay*1.26)
   t=np.arange(span,dtype=T)/S
   ir=rng.standard_normal(span,dtype=T)*np.exp(-t*6.8/decay)*soften((t-.021)/.033)
   ir=filt(ir,[158,5830],'bandpass')
   ir*=.96/(np.sqrt(np.sum(ir*ir))+.000001)
   for ms,weight in [(24,.18),(36,.15),(53,.12),(77,.08),(88,.06)]:
     ir[int(S*(ms*.001+rng.random()*.004))]+=weight
   wet[:,j]=signal.oaconvolve(x[:,j]*.74+x[:,1-j]*.26,ir)[:len(x)]
 return x+wet*depth
class Bus:
 def __init__(self,bpm,beats,seed,depth=.245,decay=1.94):
    self.units=60*S/bpm
    self.mix=np.zeros((round((beats+1)*self.units)+S*4,2),dtype=T)
    self.depth=depth;self.decay=decay;self.seed=seed;self.notes=0
    self.rng=np.random.default_rng(seed)
 def play(self,name,b,n,l,v,p=None):
    if v<=.0001 or b<-.18:return
    self.notes+=1
    x=voiced(name,n)
    _,tail,pan,gain,rise=sections.get(name,('',.16,0.,1.,.001))
    if p is None:p=pan
    if name=='pad':rise=.24;tail=.33
    if name=='velvet':tail=.46;rise=.009
    if name=='glass':tail=.93;rise=.007
    if name=='zither':tail=.42
    if name=='deepbass':rise=.011
    gentler=name in ('fiddle','oboe','flute','violins','viola','horn','reed','cello','bassbow')
    early=min(.09,rise*.47) if gentler else 0.
    at=max(0,round((b*self.units)+S*(.182-early)+self.rng.normal(0,.007)*S))
    nrel=max(40,int(tail*S))
    ndur=int(l*self.units)
    n=min(len(x),ndur+nrel,len(self.mix)-at)
    if n<50:return
    a=x[:n].copy()
    attack=min(n//2,int(S*rise),int(ndur*.42))
    a[:attack]*=fade(attack)[:,None]
    rel=min(nrel,max(n//2,int(n*.65)))
    a[-rel:]*=fade(rel)[::-1,None]
    if gentler:
       envelope=np.sin(np.linspace(0,np.pi,n,dtype=T))
       a*=((.76+.24*envelope)[:,None])
    # Slightly narrow close mics before panning, preserving their own stereo detail.
    if abs(p)>.04:
       a[:,0]*=math.sqrt(1-p);a[:,1]*=math.sqrt(1+p)
    self.mix[at:at+n]+=a*(v*gain*float(self.rng.uniform(.944,1.053)))
 def finish(self):
    x=filt(self.mix,[33,16600],'bandpass')
    x=reverb(x,self.depth,self.decay,self.seed)
    x[:900]*=fade(900)[:,None]
    x[-2*S:]*=fade(2*S)[::-1,None]
    x*=.0362/max(.0001,float(np.sqrt(np.mean(x*x))))
    # Soft knee on transient peaks. The game's mixer retains headroom for effects.
    x=.36*np.tanh(x/.36)
    return x.astype(T)
def export(x,path,title):
 out=Path(path)
 out.parent.mkdir(exist_ok=True,parents=True)
 tmp=out.with_suffix('.tmp.ogg')
 args=['ffmpeg','-loglevel','error','-y','-threads','1','-f','f32le','-ar',str(S),'-ac','2','-i','-','-map_metadata','-1','-metadata','title='+title,'-metadata','artist=双人游乐局','-metadata','album=风灯与潮汐','-c:a','libvorbis','-q:a','9.6','-f','ogg',str(tmp)]
 subprocess.run(args,input=x.tobytes(),check=True)
 tmp.replace(out)
 return len(x)/S,float(np.max(np.abs(x))),float(np.sqrt(np.mean(x*x))),out.stat().st_size/1e6

