"""Arrangement for the lobby and six flight stages; each movement has its own rhythm, form, register,
melodic development, harmony, instrumentation and spatial mix."""
from engine import Bus,S,ROOT,export
from motifs import scores,voices,titles
import math,json,sys,time,random
rooms=json.loads((ROOT/'web'/'score-rooms.json').read_text())
# Original positions are seeds and select the flight instruments.
order=[0,24,25,26,27,28,29]
titles=[titles[i] for i in order]
def folder(i):
 r=rooms[i];return r['id']+'-'+str(r['zone'])
def getscore(i,v):
 r=rooms[i]
 return (r['title']+' · '+titles[i].split()[v],ROOT/'web'/'score'/(folder(i)+'-'+str(v)+'.ogg'))
def manifest():
 # Static names only. Never build a URL using a multiplayer field.
 m={}
 for i,t in enumerate(titles):
   m[folder(i)]=[x for x in t.split()]
 (ROOT/'web'/'score-index.js').write_text('export const suites='+json.dumps(m,ensure_ascii=False,indent=1)+';\n')
def movement(i,v):
    r=rooms[i];i=order[i];instrument=scores[i];theme,A,B,C,colours=instrument
    base=r['root'];scale=r['scale'];bpm=r['bpm']
    key=([0,2,4,5,7,9,10]==scale)
    voices0=colours.split()
    seed=4561+i*179+v*665
    rng=random.Random(seed)
    def P(d):return int(base+12*(d//7)+scale[d%7])
    def fit(n,low,high):
        while n<low:n+=12
        while n>high:n-=12
        return n
    calm=i in [9,11,12,15,17,19,21,22,23,5]
    air=i>=24;shop=1<=i<=8
    variant=(v+i)%len(voices)
    _,B2,C2,A2=voices[variant]
    if v==0:B2,C2=voices[0][1:3]
    # Arrangements. Per-form countermelodies answer on alternating pairs of bars.
    modes={
     'cafe':('piano','ca','harp','brush','reed','va','viola'),
     'rain':('harp','cello','zither','soft','flute','piano','violins'),
     'step':('mar','bass','spic','tick','reed','basso','viola'),
     'moon':('piano','bassbow','glass','soft','flute','harp','pad'),
     'voyage':('harp','ca','piano','rowing','horn','flute','violins'),
     'hill':('zither','cello','harp','taiko','oboe','flute','viola'),
     'wind':('harp','bassbow','piano','tide','fiddle','harp','cello'),
     'sky':('pulse','deepbass','mar','motor','horn','trumpet','violins'),
     'city':('velvet','bass','mar','neon','piano','reed','pad'),
     'stars':('glass','deepbass','velvet','spark','piano','bell','pad'),
     'forge':('spic','ca','harp','march','trumpet','horn','viola'),
     'spring':('vn','bass','mar','shuffle','flute','reed','cello'),
     'waves':('velvet','cello','piano','soft','harp','glass','violins')
    }
    main=['city','cafe','step','spring','spring','rain','hill','step','forge','moon','step','stars','waves','voyage','rain','moon','hill','rain','voyage','wind','forge','moon','stars','hill','sky','voyage','forge','stars','sky','sky'][i]
    others=(
      ['spring','step','city','rain','forge','voyage','waves','cafe','sky'] if shop or i==0 else
      ['voyage','sky','stars','forge','city','step','moon','wind','hill'] if air else
      ['rain','moon','hill','wind','stars','waves','cafe','voyage','spring'] if calm else
      ['cafe','rain','voyage','spring','hill','wind','waves','moon','stars'])
    orders=[main]+[x for x in others[i%4:]+others[:i%4] if x!=main]
    mode=orders[v]
    harp,bass,pick,pattern,lead,reply,pad=modes[mode]
    if v==0:lead,reply=voices0[:2]
    elif v%2:reply=voices0[(v+1)%3]
    else:lead=voices0[(v+i)%3]
    if reply==lead:reply='piano' if lead!='piano' else 'flute'
    if lead in ('pulse','deepbass'):lead='horn'
    if v==0 and i==0:reply='glass'
    bpm=round(bpm*[1.,.923,1.084,.966,1.015,.91,1.12,.948,1.04][v])
    # Give the lyrical chapters more room for their individual phrases.
    bars=32 if bpm>89 else 28 if bpm>=75 else 24
    if shop and bpm>102:bars=36
    if air:bars=28 if v else 32
    if v in [4,6,7] and bpm>80:bars+=4
    if i==0 and v==0:bars=32
    if v==1 and i==0:bars=28
    beats=bars*4
    room=.37 if calm or mode in ('wind','moon') else .25 if air else .218
    decay=3.20 if room>.31 else 2.04 if air else 1.54
    bus=Bus(bpm,beats,seed,room,decay)
    small=('tock','brush','shake','kick','clap','deep','snare','hat','swell')
    lengthen=('piano','bell','harp','zither','chime','velvet','glass','mar')
    pulse_style=mode in ('sky','city','forge','step','spring')
    stretch=.085 if mode in ('step','cafe','spring','city') and not air else 0.
    def hit(name,at,d,l,v,p=None,lo=48,hi=80):
       if name in small:n=43+((int(at*4)+i)%10)
       elif name=='timp':n=fit(P(d),40,53)
       else:
          if name=='bell':lo,hi=72,94
          if name=='basso':lo,hi=38,68
          if name=='flute':lo,hi=61,87
          if name=='horn':lo,hi=48,73
          if name=='spic':lo,hi=55,82
          if name=='fiddle':lo,hi=55,85
          n=fit(P(d),lo,hi)
       if abs(at%1-.5)<.01:at+=stretch
       bus.play(name,at,n,l,v,p)
    def band(ch):
       return [int(c)-1 if int(c)<=5 else int(c)-8 for c in ch]
    roots=[]
    for b in range(bars):
        if v==0:
            move=A if b<12 or b>=bars-8 else A2
        elif v%3==1:
            move=A2 if b<12 or b>=bars-8 else A[4:]+A[:4]
        elif v%3==2:
            move=A[:4]+A2[4:] if b<12 or b>=bars-8 else A2[4:]+A[:4]
        else:move=A2[:4]+A[4:] if b%16<8 else A[2:6]+A2[:4]
        roots.append(band(move)[b%8])
    roots[-4:]=[3,4 if not calm else -1,0,0]
    eighths=[
     [0,4,7,9,7,4,9,4],
     [0,7,2,4,7,9,7,2],
     [0,4,9,7,11,9,4,2],
     [0,2,4,7,2,4,7,9],
     [0,7,4,2,9,4,7,4],
     [0,4,2,7,9,11,7,4],
     [0,2,7,4,7,9,7,6],
     [0,4,7,9,11,7,4,9],
     [0,2,7,11,4,9,7,2]]
    pattern0=eighths[(v+2*i)%len(eighths)]
    # Bar-to-bar accompaniment uses inversions that minimize inner voice movement.
    targets=[-3,0,3];harmony=[]
    for rt in roots:
       chord=[rt,rt+2,rt+4]
       choices=[]
       for j in range(3):
          for a in range(-1,2):
             o=[c+7*a for c in chord[j:]]+[c+7*(a+1) for c in chord[:j]]
             cost=sum((q-p)**2 for q,p in zip(o,targets))+.43*sum((q-p)**2 for q,p in zip(o,[-3,0,3]))
             choices.append((cost,o))
       targets=min(choices)[1];harmony.append(targets)
    for b in range(bars):
       at=b*4;rt=roots[b];ch=harmony[b];closing=b>=bars-2
       strong=5<=b<bars-3 and b not in [12,13,20 if bars>28 else -1]
       lit=(.6 if b<2 else .86 if b<5 else .98 if strong else .8)*(.91+.11*math.sin(.5*b))+(.08 if b>bars*.64 else 0)
       if b==bars-1:continue
       if closing:
          for k,d in enumerate(ch):
             hit('piano',at+k*.05,d,4.57,.195+k*.028,-.23)
          hit('harp',at+.34,7,4,.28,.31)
          hit('cello',at,rt-7,4,.126,.14,38,57)
          hit('bell' if v%2==0 else 'glass',at+.51,7,2.45,.094)
          continue
       if b==0 or b==8 or b==bars-8:
          hit('bell' if mode in ('stars','moon','rain','spring') else voices0[2],at,rt+7,1.47,.168,.39,63,83)
       if b%8==7 and (strong or b>bars*.6):
          hit('swell',at+3,0,1.75,.021 if not air else .059,.33)
       # Bass. Short détaché on fast numbers, long breaths on nocturnes.
       bow=bass in ('cello','bassbow')
       if b!=0 or v%2==0:
          hit(bass,at,rt-14 if bass!='cello' else rt-7,3.62 if bow else (1.39 if strong else 2.63),lit*(.169 if bow else .35),None,32,50)
          if not bow and (strong or b%4==3):
             second=rt+4 if b%2==0 or v%2 else rt+2
             hit(bass,at+2,second-14,.81,.244*lit,None,35,52)
             if b%4==3 or mode in ('sky','city'):
                hit(bass,at+3.5,roots[b+1]-13,.32,.156,None,37,52)
       if mode in ('cafe','spring','city'):
          # Offbeats, ever so slightly behind the bass
          for j,s in enumerate([.76,2.51,3.51] if mode=='city' else [1.,3.]):
             if j==2 and not strong:continue
             for k,d in enumerate(ch[0 if b%2 else 1:]):
               hit('piano' if mode=='cafe' else 'va' if mode=='spring' else 'velvet',at+s+k*.028,d,.37,.129*lit,-.37)
          if b%2==0:
             hit(harp,at+.05,rt,.77,.26,-.14)
          if strong and b%4==2:
             for k in range(3):hit('mar',at+2.5+k*.5,rt+[7,4,2][k],.37,.118,.32)
       else:
          if pulse_style:mask={0,1,2,3,4,5,6,7} if strong else {0,2,4,6}
          elif mode=='wind':mask={0,3,6} if b%2 else {0,1,3,5,7}
          elif mode=='rain':mask={0,2,3,5,6,7} if strong else {0,3,5}
          elif mode=='waves':mask={0,3,4,6}
          else:mask={0,1,2,3,4,5,6,7} if strong and b%2==0 else {0,1,3,4,6}
          for k in sorted(mask):
             if b==bars-3 and k>=4:continue
             d=pattern0[k]+rt-7
             if mode in ('step','forge','sky'):d+=7
             vel=(.24 if not k else .141 if k%2 else .169)*lit
             hit(harp,at+k*.5,d,1.14 if harp in lengthen else .321,vel,-.29,48,77)
             if k in (2,5) and strong and b%2==0:hit(pick,at+k*.5+.041,d+7,.47,vel*.71,.35,57,85)
       if b>=2 and (b<bars-3) and not (b%8==7 or b==11):
          for j,d in enumerate(ch):
            if j==1 and not strong or b%4==0 and j==0:continue
            if pad=='cello' and j>0:continue
            hit(pad,at+.14+j*.021,d,3.45,.056*lit if pad!='pad' else .078*lit,[-.39,.13,.46][j],44,76)
       if not strong:continue
       accent=.94+.12*(b%2)
       def drum(inst,spots,vol,pan=.0):
          for k,x in enumerate(spots):
             hit(inst,at+x,0,.52,lit*accent*vol*(1. if k==0 else rng.uniform(.61,.95)),pan)
       if pattern in ('motor','neon','march'):
          drum('kick',[0,1.5,2,3.5] if pattern=='motor' else [0,2.5],.29)
          drum('snare',[1,3],.133 if air else .073,-.07)
          drum('hat',[j*.5 for j in range(8)],.041,.31)
          if b%4==3:
             drum('clap',[3,3.25,3.5],.065,-.33)
             hit('timp',at+3.52,rt-7,1.4,.138)
       elif pattern in ('rowing','taiko'):
          drum('deep',[0,1.5,3] if b%2==0 else [0,2.5],.149)
          drum('tock',[1.5,2.5,3.5] if b%4==3 else [1.,3.],.046,-.32)
          if b%4==0:hit('timp',at,rt-7,1.3,.116)
       elif pattern in ('tick','brush','shuffle','spark'):
          drum('brush',[1,3],.048,.43);drum('tock',[1 if b%2 else 3],.048,-.27)
          drum('shake',[.5,2.5,3.5],.042,.27)
          if b%2==0:drum('deep',[0,2],.115)
       elif b%4==0:
          hit('swell',at,0,2.5,.022,.44)
    # Two-bar calls and answers. Retain thematic anchor tones while the
    # responses change in each movement. Long phrases have room to breathe.
    trans=[0,0,2,0,-2,0,1,0,-1]
    phr=[[B,C,B2,C2],[B2,C2,C,B],[C,B2,C2,B],[C2,B2,B,C]][v%4]
    for j,bar in enumerate(range(2,bars-2,2)):
       order=[0,1,0,2,3,1,2,3,0,1,3,2,0,1,1,2,0,1]
       end=bar==bars-4
       mid=j%8 in (3,4,5) and not end
       pat=phr[order[j%len(order)]]
       if j==4 and (calm or v==1):continue
       chosen=lead if j%4 in (0,1) else reply
       if mid and v in [2,3,6,8]:chosen=voices0[1]
       if end:pat=C[:-4]+'21--'
       if j==2 and v%2:pat=phr[0][:8]+phr[3][8:]
       if v>=4 and j%3==2:pat=pat[8:]+pat[:8]
       shift=trans[v]+[-2,0,2,1][(v+i)%4] if mid else (trans[v] if j%4<2 else 0)
       density=(.94 if not calm else .81)*(.85 if mid else 1.)
       level=.425*density
       prev=None
       for k,sign in enumerate(pat):
          if sign in '.-':continue
          dur=.5
          while k+int(dur*2)<len(pat) and pat[k+int(dur*2)]=='-':dur+=.5
          chord=roots[bar+k//8]
          d=int(sign,16)-1+shift
          if k%8==0 or dur>=1.5:
             d=min([chord+w for w in (-7,-5,-3,0,2,4,7,9,11,14)],key=lambda x:abs(d-x))
          if end and k>=12:d=1 if k==12 else 0
          if prev is not None and abs(prev-d)>6:
             if d>prev:d-=7
             elif d<prev:d+=7
          prev=d
          tick=bar*4+k*.5
          if v%3==2 and k%4==0 and k and pat[k-1]=='.':tick-=.222
          name=chosen
          if chosen in ('trumpet','horn','fiddle') and dur<1 and k%2:name=reply if reply!=chosen else 'piano'
          if name in ('trumpet','basso','spic') and dur>=1.5:name='reed' if not air else 'horn'
          if name in ('harp','glass','piano','zither','mar','bell'):l=dur+.12
          else:l=dur*(.92 if not air else .83)
          vel=level*(.96 if k%2==0 else .77)*(1.+min(.25,dur*.12))
          if dur>=1.5 and mode in ('rain','hill','voyage') and j%2:
             hit('zither',tick-.156,d+1,.12,.105,.37,56,80)
          hit(name,tick,d,l,vel,None,55 if name!='flute' else 60,80)
          if bar>=bars-10 and bar<bars-4 and k%4==0:
             hit('piano' if name!='piano' else 'harp',tick+.015,d-7,min(dur,1.1),vel*.34,.32,48,70)
          if dur>=1.5 and j%3==1 and not end:
             hit('bell' if mode in ('moon','stars') else 'harp',tick+dur-.48,d+4,.71,.126,.32,54,85)
    return bus,mode,bpm
def write(i,v):
 t=time.perf_counter()
 name,path=getscore(i,v)
 bus,mode,bpm=movement(i,v)
 props=export(bus.finish(),path,name)
 print(name,mode,bpm,bus.notes,*[round(n,4) for n in props],round(time.perf_counter()-t,3),flush=True)
if __name__=='__main__':
 manifest()
 if len(sys.argv)>1:
   if sys.argv[1]=='all':
      for v in range(9):
        for i in range(len(rooms)):
           if v<len(titles[i].split()) and not getscore(i,v)[1].exists():write(i,v)
   else:
     for q in sys.argv[1:]:
        i,v=map(int,q.split('/'));write(i,v)

