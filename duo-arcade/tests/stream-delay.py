"""Reproduce 1.4.0 versus 1.4.1 latency estimates. This is a queue model,
not an Android benchmark. The fixture contains only relative timestamps and
byte counts, no audio, images, or identities. We encoded the same sampled
550px-wide game frames at 30 Hz (VP8, refresh every 42 frames) using the
default and constant modes at 960 and 620 kbps. Both players use a replay
of the same synthetic camera / Opus trace. Simulate eight ping phases.
"""
import bisect, json, math, random
from pathlib import Path
from statistics import mean, median

trace=json.loads(Path(__file__).with_name('stream-size.json').read_text())
T=1000/30
V=trace['camera']
wifi=(25,10,50)
cell=(55,4,20)
tight=(70,2,9)

def wire(n):
 return n+36+52*math.ceil((n+36)/1400)

def quant(a,p):
 return round(sorted(a)[int(p*(len(a)-1))])

# A 30fps stream over two independently serialized WiFi/cell uplinks.
# The guest sends only the camera, microphone and events. Keep guest
# telemetry unchanged in all runs, including when the phone is the guest.
# Model the hidden TCP queue. The browser's JS backlog stays empty.
def run(d,H,Q,fast,constant,phase=120,scale=1):
 data=d
 n=len(d['vbr'])
 hr,hu,hd=H;qr,qu,qd=Q
 rng=random.Random(634)
 raw=[(i*T+5,'game',i) for i in range(n)]
 raw.extend((i*1024/44.1,'audio',1034) for i in range(math.ceil(n*T*44.1/1024)))
 raw.extend((t,k,size) for t,size,k in V if t<n*T)
 raw.extend((t,'ping',67) for t in range(phase,int(n*T),500 if fast else 2000))
 replies=[]; known=[hr]*7; base=hr
 pressure=0;recover=0;lastWeak=0;lastChange=-2000
 samples=[];weak=False; total=0
 up=down=0; available=[]
 for t,k,j in sorted(raw):
  while replies and replies[0][0]<=t:
   now,pong=replies.pop(0)
   base=min(known)
   if fast and (pong>base+85 or (pong>base+40 and lastWeak)):
    pressure=now+8000
   lastWeak=pong>base+40
   known=known[1:]+[pong]
  if median(known)>170:recover=t+4000
  if k=='game':
   want=t<max(pressure,recover)
   change=want!=weak and (t-lastChange>=2000 or (fast and want))
   if change:weak=want;lastChange=t
   slot=('w1' if constant else 'w0') if weak else ('cbr' if constant else 'vbr')
   size=data[slot][j]
   if change:size=max(size,data[slot][0])
   total+=weak
  elif k in ('C3','C4'):
   light=t<pressure or median(known)>180
   size=j*scale*(.54 if light else 1)
  else:size=j
  cost=wire(size)*.008
  up=max(up,t)+cost/hu
  if k=='ping':replies.append((up+hr+1,up-t+hr+1));continue
  down=max(up,down)+cost/qd
  if k=='game':available.append((j*T,down+(hr+qr)*.5))
 # Calculate the guest's input wait behind in-flight camera frames.
 guest=[(t,sz if k=='C5' else sz*scale) for t,sz,k in V if t<n*T]
 tx=[];first=[];second=[];a=b=0
 for t,sz in guest:
  c=wire(sz)*.008;a=max(a,t)+c/qu;b=max(b,a)+c/hd
  tx.append(t);first.append(a);second.append(b)
 for _ in range(1600):
  t=rng.uniform(150,n*T-500)
  i=bisect.bisect(tx,t)
  a=max(t,first[i-1] if i else 0)+wire(42)*.008/qu
  b=max(a,second[i-1] if i else 0)+wire(42)*.008/hd
  at=b+(qr+hr)/2+1
  ix=bisect.bisect_left(available,(at+rng.uniform(0,T),))
  if ix==len(available):continue
  samples.append(available[ix][1]-t+4+rng.uniform(0,1000/60))
 return samples,total/n

if __name__=='__main__':
 print('Game, host/guest uplink Mbps, old and new [p50,p95] ms')
 for game in ['blade','ice']:
  for h,q in [(wifi,cell),(cell,wifi),(tight,wifi),(wifi,tight)]:
   pairs=[]
   for enabled in (False,True):
    sets=[run(trace[game],h,q,enabled,enabled,p*250+40) for p in range(8)]
    a=sum((s[0] for s in sets),[])
    pairs.append([quant(a,.5),quant(a,.95)])
   print(game,h[1],q[1],*pairs)
