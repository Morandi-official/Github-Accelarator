import {canWeave,invite,knotInput,knotBot,advanceKnot,knotView,restoreKnot} from './weave.js'
import {names as TrialNames,startTrial,trialInput,stepTrial,trialBot,trialView} from './chimes.js'
import {crossingInput,startCrossing,stepCrossing,trailBot,freezeCrossing,CROSSINGS} from './crossing.js'
// One line for each of the clock's twelve lost hours. All ledges are generated
// from this score plus a seed; no terrain needs to be sent over the wire.
const SCORE=[
  ['...B...','..G...B..','..F..G..'],
  ['.B..F...','...G..B..','F..B..G...'],
  ['.G.m..B.m.','m..B..G.m..','F.G.m.F.B.'],
  ['..mB.mG.m.','G..mm.B..m.','m.F.G.m..B.'],
  ['.p.B.pm..G.', 'm.G..p.B.m.','.F..pG.m.B.'],
  ['m.B.p.m.G.p.','p.mG..F.B.m','F.p.Bm.p.G..'],
  ['.w.wG.m.B.w.','w.Gw..F..B.','m.wB.w.mG.w.'],
  ['.f.G.m.fB..','F.f.B.wf.G.','w.f.G.m.F.B.'],
  ['m.Bf.w.G.mp.','w.F.f.p.B..wm','G.wf.B.pm.G.'],
  ['.G.m.pF.B.f.','p.mB.wf.G.m.','m.F.Gw.p.mB.'],
  ['w.pB.f.G.mp.F','F.Bpf.m.G.w..','G.f.pF.m.B.w.'],
  ['.F.Bpw.f.Gm..','G.mF.pB.f.wG.','F.B.m.Gw.F.B..']
]
export const CHAPTERS=['月潮水庭','黄铜之城','极光峭壁','永夜星台']
export const HOURS=['初醒','鲸歌','星桥','发条','逆摆','钟塔','风井','霜花','极光','暗面','日冕','归时']
export const TALE=[
  '大钟停了。两道微光在潮水里醒来。','水下传来悠长的歌声。','第一座星桥亮起，鲸群循光而来。',
  '一封信随浪漂来，只写着明天。','月亮在桥拱下碎成千片。','银色的旅人曾在这里等过谁？',
  '潮汐捎来一枚生锈的齿轮。','桥那头，远古的钟声正在回响。','钟匠的城门，终于认出了面具。',
  '满城的发条，还记得风的方向。','屋檐上的雨滴悬了整整一年。','每一道齿痕都刻着同一天。',
  '红色的脉冲，是时针的心跳。','摆锤撞开一道久违的晨光。','石墙上，两只手的影子彼此牵着。',
  '有人曾把黄昏锁进这座塔。','乘着停摆的分针越过屋顶。','钟声敲了六次，北方飘来了雪。',
  '高原的风替旅人点亮罗盘。','远山背后，藏着天空的裂痕。','两岸冰川相隔一次呼吸。',
  '薄冰之下，有万千星辰流动。','雪里留着两排并行的脚印。','北风也有想要归还的时光。',
  '曾经的潮水，已经游上了天空。','钟匠留下的钥匙只有半枚。','原来，另一半一直在同行者手里。',
  '日月相拥的地方，时间失了声。','空无一人的星台还亮着两盏灯。','沿着鲸的背脊，走到夜的尽头。',
  '每一刻都等着两个人一起转动。','沉睡的十二道刻痕依次苏醒。','小小的火种，已足够点燃黎明。',
  '最后一枚齿轮名叫重逢。','穿过碎裂的星光，钟楼就在前方。','敲响归时之钟，把明天还给世界。'
]
export const SCENES=36, MAX_TIME=14395, SPEED=459, GRAV=1610, JUMP=624, LIFT=857
export const {sin,cos,max,min,abs,round,floor,ceil,sqrt,PI,exp,hypot}=Math
export const TAU=PI*2
export const clamp=(x,a,b)=>max(a,min(b,x))
export const mix=(x,y,a)=>x+(y-x)*a
export const role=i=>i===0?-1:1
export function rand(seed,idx){
  let x=(seed+Math.imul(idx,0x9e3779b9))|0
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}
export const hour=s=>floor(s.room/3)
export const region=s=>floor(s.room/9)
export const anchor=f=>f.a==='B'||f.a==='G'||f.a==='E'||f.a==='A'
export const ready=(s,f)=>!anchor(f)||s.open>=f.n
export const raised=(s,f)=>f.a==='G'&&ready(s,f)
export const gravity=s=>region(s)===2?1500:GRAV
export const live=(f,t)=>f.a!=='p'||((t+f.ph)%3.6)>.96
export const wind=(f,t)=>f.a==='w'?cos(t*1.3+f.ph)*76:0
export const center=(f,i,t)=>f.x+(f.dual?role(i)*f.dual:0)+(f.a==='m'?sin(t*1.36+f.ph)*35:0)
export const target=(f,i,t)=>center(f,i,t)+(anchor(f)?role(i)*92:0)
export function room(s){
  const seed=(s.seed ^ Math.imul(s.room+8,513173))>>>0
  let script=SCORE[hour(s)][s.room%3]+'E'
  if(s.room%9===8)script=script.replace('G','A')
  let dir=rand(seed,0)<.5?1:-1
  const floors=[]
  function add(a,x,h,w,dual=0){
    const n=floors.length,prev=floors[n-1]
    const f={n,a,x,h,w,dual,ph:rand(seed,n+639)*3.6,crystal:-1,gemSide:0}
    if(prev&&prev.a==='B'&&a==='.')f.spectral=true
    floors.push(f)
  }
  add('S',360,0,332)
  for(let i=0;i<script.length;i++){
    const prev=floors[floors.length-1],key=script[i]
    const base=prev.h+(prev.a==='G'?192:82+floor(rand(seed,2*i+3)*19))
    if(key==='F'){
      const x=clamp(prev.x,240,480)
      add('d',x,base,132,114);add('d',360,base+91,132,220)
      add('d',360,base+180,136,113)
      dir=-dir
      continue
    }
    const sigil=key==='B'||key==='G'||key==='E'||key==='A'
    let x=360
    if(!prev.dual){
      const d=124+floor(rand(seed,2*i+19)*39)
      const bound=key==="A"?208:sigil?161:92
      if(prev.x+dir*d<bound||prev.x+dir*d>720-bound)dir=-dir
      x=clamp(prev.x+dir*d,bound,720-bound)
      if(script[i+1]==='F')x=clamp(x,251,469)
      if(rand(seed,81+i)<.34)dir=-dir
    }
    const w=sigil?(key==='E'?288:258):key==='m'?153:key==='f'?140:s.room<4?165:135+floor(rand(seed,999+i)*22)
    add(key,x,base,key==='A'?410:w)
    if(key==='A')add('R',x,base+720,362)
  }
  const pool=floors.filter(f=>!anchor(f)&&!f.dual&&f.n)
  for(let i=0;i<min(2,pool.length);i++){
    const pos=floor(pool.length*(i+.42)/2),f=pool[pos]
    f.crystal=i;f.gemSide=(rand(seed,380+i)<.5?1:-1)*36
  }
  // Horizontal units are wider than the engraved score's vertical interval.
  for(const f of floors){
    f.x=640+(f.x-360)*1.51
    f.w*=f.a==='A'||f.a==='R'?1:anchor(f)||!f.n?1.39:1.34
    f.dual*=1.51
    f.gemSide*=1.15
  }
  return floors
}
function traveler(i){
  return {x:640+role(i)*82,y:0,u:0,v:0,n:0,ground:true,face:-role(i),dir:0,run:0,tap:0,jump:0,buffer:0,
    safe:0,time:0,lit:-1,air:false,accel:0,auto:false,found:0,fall:0,last:0,grace:.13}
}
export function create(seed){
  return {seed:seed>>>0,room:0,t:0,age:0,p:[traveler(0),traveler(1)],open:0,mask:0,
    anim:0,link:0,ride:0,music:0,seq:0,fx:[],memories:0,walk:null,trial:null,chimes:0,sigils:0,flawless:0,duets:0,offer:null,knot:null,result:null}
}
function emit(s,p,kind,i){
  s.fx.push([++s.seq,kind,i,round(p.x),round(p.y),round(s.t*100)])
  if(s.fx.length>8)s.fx.shift()
}
function cast(s,p,i,f){
  if(anchor(f)&&!ready(s,f)){
    if(!p.ground||abs(p.x-target(f,i,s.age))>60||p.lit===f.n)return
    p.lit=f.n;p.x=target(f,i,s.age);p.u=p.dir=p.run=p.buffer=p.jump=0;p.auto=false
    emit(s,p,'lit',i)
    if(s.p[1-i].lit===f.n){
      s.offer=null;s.open=f.n
      // The altar remains lit indefinitely. A closely matched pair also earns
      // a flourish. Use the room clock so solving a circuit costs no time.
      const together=s.firstNote?.n===f.n&&s.age-s.firstNote.at<=1.15
      s.firstNote=null
      if(together)s.duets=(s.duets||0)+1
      emit(s,{x:f.x,y:f.h+20},together?'duet':'open',i)
      if(f.a==='A'){
        s.ride=.001;s.music=0
        for(const o of s.p){o.run=0;o.u=0;o.jump=0;o.buffer=0;o.auto=false}
      }
      if(f.a==='E'){
        if(s.room%3===1){startCrossing(s);return}
        if(s.room%3===2){startTrial(s);return}
        s.anim=s.room===SCENES-1?4.8:1.65
        for(const o of s.p){o.run=0;o.u=0;o.jump=0;o.buffer=0;o.auto=false}
      }
    }else s.firstNote={n:f.n,at:s.age}
    return
  }
  if(p.air||p.ground)return
  p.air=true
  if(i===0){
    p.accel=.18
    if(p.dir)p.face=Math.sign(p.dir)
    p.v=max(p.v,90)
  }else{p.v=max(p.v,421)}
  emit(s,p,'boost',i)
}
function land(s,f,i,p,style){
  p.n=f.n;p.y=f.h;p.v=0;p.time=0;p.ground=true;p.air=false;p.accel=0;p.grace=.13
  if(!ready(s,f)){p.jump=0;p.buffer=0;p.run=0;p.dir=0}
  if(style==='recover'||style==='join'){
    p.x=target(f,i,s.age);p.safe=1.3;p.u=0;p.dir=0;p.jump=0;p.buffer=0;p.run=0
  }
  emit(s,p,style,i)
}
export function canJoin(s){
  const leader=s.p[0].n>s.p[1].n?0:1
  return !s.ride&&!s.link&&s.p[leader].ground&&s.p[leader].n-s.p[1-leader].n>=2?leader:-1
}
function drive(p,a){
  if(a.d!==undefined){
    if(a.d===0&&p.dir&&p.tap)p.run=min(p.run,p.tap)
    else {
      if(a.d&&Math.sign(a.d)!==Math.sign(p.dir))p.tap=.058
      p.run=.72;p.dir=a.d;if(p.dir)p.face=Math.sign(p.dir)
    }
  }
  if(a.j===true){if(a.k!=='keep')p.buffer=.18;p.jump=.72}
  if(a.j===false)p.jump=0
}
export function input(s,i,a){
  if(s.result||s.anim||(i!==0&&i!==1)||!a||typeof a!=='object'||Array.isArray(a))return
  if(s.knot){knotInput(s,i,a);return}
  if(a.k==='guide'&&a.id!==undefined)return // late press from a closed circuit
  if(s.trial){trialInput(s,i,a);return}
  if(s.walk){crossingInput(s,i,a);return}
  const p=s.p[i]
  if(a.k==='weave'){
    if(canWeave(s)&&anchor(room(s)[p.n]))invite(s,i,a)
  }else if(a.k==='go'||a.k==='keep'){
    if(a.k==='keep'&&p.auto)return
    if(a.d!==undefined&&(!Number.isFinite(a.d)||abs(a.d)>1))return
    if(a.j!==undefined&&typeof a.j!=='boolean')return
    if(a.d===undefined&&a.j===undefined)return
    if(a.d||a.j)p.auto=false
    drive(p,a)
  }else if(a.k==='call'){
    const lead=canJoin(s)
    if(lead<0)return
    land(s,room(s)[s.p[lead].n],1-lead,s.p[1-lead],'join');s.link=3.2
  }else if(a.k==='cast'){
    if(s.ride)return
    p.auto=false
    cast(s,p,i,room(s)[p.n])
  }else if(a.k==='guide'){
    p.auto=!p.auto
    p.dir=0;p.jump=0;p.run=0;p.buffer=0
  }
}
function sign(x,w){return x>w?1:x< -w?-1:0}
// The same limited controls as a person. Aim for the predicted landing location,
// walk into range of the jump, and wait for the electrical pulse to pass.
function pilot(s,i,F){
  const p=s.p[i],f=F[p.n],to=F[p.n+1]
  if(s.ride){
    const n=min(4,floor(s.ride/1.6))
    return {k:'go',d:sign(songX(f,i,n)-p.x-p.u*.047,11),j:false}
  }
  if(!ready(s,f)){
    const dx=target(f,i,s.age)-p.x
    if(p.lit!==f.n&&p.ground&&abs(dx)<25&&p.time>.17)return {k:'cast'}
    return {k:'go',d:sign(dx-p.u*.047,11),j:false}
  }
  if(!to)return {k:'go',d:0,j:false}
  const g=gravity(s),v=p.ground?(raised(s,f)?LIFT:JUMP):p.v
  const flight=clamp((v+sqrt(max(0,v*v-2*g*(to.h-p.y))))/g,0,.95)
  const dest=center(to,i,s.age+flight)
  const seek=to.crystal>=0&&!(s.mask&(1<<to.crystal))?to.gemSide*.62:0
  const dx=dest+seek-p.x
  const hit=live(to,s.age+flight)
  const can=abs(dest-p.x)<max(209,flight*SPEED-12)||abs(p.x-center(f,i,s.age))>f.w*.36
  let d=sign(dx-p.u*.052,10)
  if(p.ground){
    const atEdge=p.x-center(f,i,s.age)
    if(!hit||can&&p.time<.19)d=sign(-atEdge-p.u*.05,22)
  }
  return {k:'go',d,j:!!(p.ground&&hit&&can&&p.time>.19)}
}
export function bot(s,i){
  if(s.result||s.anim||(i!==0&&i!==1))return
  if(s.knot)return knotBot(s,i)
  if(s.offer&&s.offer.by!==i)return {k:'weave',r:s.room,n:s.p[i].n}
  if(s.trial)return trialBot(s,i)
  if(s.walk)return trailBot(s,i)
  return pilot(s,i,room(s))
}
function move(s,p,i,F,dt){
  const f=F[p.n],to=F[p.n+1],g=gravity(s)
  for(const k of ['tap','accel','safe','run','jump','buffer','grace'])p[k]=max(0,p[k]-dt)
  p.time+=dt
  const locked=!ready(s,f)
  if(!p.run)p.dir=0
  if(s.ride)return
  if(locked&&p.lit===f.n){
    p.dir=0;p.x=target(f,i,s.age);p.u=0;p.jump=0;p.buffer=0;return
  }
  if(p.ground){
    if(f.a==='m')p.x+=center(f,i,s.age)-center(f,i,s.age-dt)
    p.grace=.13
  }
  const canJump=p.buffer||(p.jump&&p.ground&&p.time>.17)
  if(p.grace&&canJump&&!locked){
    p.v=raised(s,f)?LIFT:JUMP
    p.buffer=0;p.grace=0;p.ground=false;p.time=0
    emit(s,p,raised(s,f)?'lift':'jump',i)
  }
  let goal=p.accel?p.face*SPEED*1.88:p.dir*SPEED+(p.ground?0:wind(to||f,s.age))
  // Gently arrest overshoot during the descent. The player still has to steer
  // to the correct platform and must read pulse timing; a landing is never forced.
  if(!p.ground&&to&&p.v<72&&p.y>to.h&&!p.accel){
    const dx=center(to,i,s.age)-p.x
    if(dx*goal<0&&abs(dx)<.46*to.w)goal*=.20
  }
  p.u+=clamp(goal-p.u,-dt*4650,dt*4650)
  p.x=clamp(p.x+p.u*dt,34,1246)
  const floorX=center(f,i,s.age)
  if(locked||p.ground&&f.a==='E')p.x=clamp(p.x,floorX-f.w*.5+9,floorX+f.w*.5-9)
  if(p.ground&&abs(p.x-floorX)>f.w/2+3){p.ground=false;p.time=0;p.v=0}
  if(p.ground&&f.a==='f'&&p.time>2.4&&!p.safe){
    p.fall++;land(s,F[p.n-1],i,p,'recover');return
  }
  if(!p.ground){
    const before=p.y
    p.y+=p.v*dt-.5*g*dt*dt;p.v-=g*dt
    if(p.v<=0){
      if(to&&before>=to.h&&p.y<=to.h&&abs(p.x-center(to,i,s.age))<=to.w/2+6){
        if(!live(to,s.age)){
          p.fall++;land(s,f,i,p,'recover');return
        }
        land(s,to,i,p,'land')
      }else if(before>=f.h&&p.y<=f.h&&abs(p.x-floorX)<=f.w/2+6){
        land(s,f,i,p,'land')
      }else if(p.y<f.h-99){
        p.fall++;land(s,f,i,p,'recover')
      }
    }
  }
  const here=F[p.n]
  if(p.ground&&here.crystal>=0&&!(s.mask&(1<<here.crystal))&&abs(p.x-center(here,i,s.age)-here.gemSide)<32){
    s.mask|=1<<here.crystal;p.found++;emit(s,p,'gem',i)
  }
}
// Four chapter finales carry the pair up through a falling, two-voice constellation.
export const songX=(f,i,n)=>f.x+role(i)*((n+i)%2===0?151:43)
export const rise=s=>min(1,s.ride/9.6)*720
function sail(s,F,dt){
  const old=s.ride
  s.ride+=dt
  for(let i=0;i<2;i++){
    const p=s.p[i],f=F[p.n]
    if(p.auto)drive(p,pilot(s,i,F))
    p.run=max(0,p.run-dt)
    if(!p.run)p.dir=0
    p.u+=clamp(p.dir*SPEED-p.u,-dt*4450,dt*4450)
    const x=p.x+p.u*dt
    p.x=f.x+role(i)*clamp(role(i)*(x-f.x),34,165)
    p.y=f.h+rise(s)
    for(let n=0;n<5;n++){
      const t=(n+1)*1.6,k=1<<(n*2+i)
      if(old<t&&s.ride>=t&&abs(p.x-songX(f,i,n))<44&&!(s.music&k)){
        s.music|=k;p.found++;emit(s,p,'gem',i)
      }
    }
    if(s.ride>=9.6){
      land(s,F[p.n+1],i,p,'land');p.u=0;p.jump=0;p.buffer=0;p.run=0
    }
  }
  if(s.ride>=9.6)s.ride=0
}
function finish(s,success){
  s.result={winner:success?'both':'loss',score:s.p.map(p=>p.found),
    text:success?'十二刻归位，明日如约而至':'夜幕降临，共点亮 '+hour(s)+' 刻'}
}
export function step(s,dt){
  if(s.result)return
  s.t+=dt;if(!s.knot)s.age+=dt;s.link=max(0,s.link-dt)
  s.fx=s.fx.filter(e=>s.t-e[5]/100<.82)
  if(s.anim>0){
    s.anim=max(0,s.anim-dt)
    if(!s.anim){
      if(s.room===SCENES-1){finish(s,true);return}
      s.walk=null;s.room++;s.age=0;s.open=0;s.mask=0;s.link=0;s.fx=[]
      s.p=s.p.map((p,i)=>({...traveler(i),found:p.found,fall:p.fall}))
    }
    return
  }
  if(s.t>=MAX_TIME){finish(s,false);return}
  if(s.knot){advanceKnot(s);return}
  if(s.offer&&(s.t>=s.offer.until||!canWeave(s)))s.offer=null
  if(s.trial){stepTrial(s,dt);return}
  if(s.walk){stepCrossing(s,dt);return}
  const F=room(s)
  if(s.ride){sail(s,F,dt);return}
  for(let j=0;j<2;j++){
    const i=(round(s.t*30)+j)%2,p=s.p[i]
    if(p.auto){
      const a=pilot(s,i,F)
      if(a.k==='cast')cast(s,p,i,F[p.n])
      else drive(p,a)
      if(s.walk||s.trial)return
    }
    move(s,p,i,F,dt)
  }
}
const cut=v=>round(v*100)/100
export function view(s){
  return {
    seed:s.seed,room:s.room,t:cut(s.t),age:cut(s.age),open:s.open,mask:s.mask,
    sigils:s.sigils||0,flawless:s.flawless||0,duets:s.duets||0,offer:s.offer?{by:s.offer.by,until:cut(s.offer.until)}:undefined,knot:knotView(s.knot),
    link:cut(s.link),ride:cut(s.ride),trial:trialView(s.trial),chimes:s.chimes||0,walk:s.walk?{...s.walk,notice:cut(s.walk.notice)}:null,memories:s.memories||0,music:s.music,anim:cut(s.anim),result:s.result,fx:s.fx,
    p:s.p.map(p=>({x:cut(p.x),y:cut(p.y),u:cut(p.u),v:cut(p.v),face:p.face,n:p.n,ground:p.ground,
      time:cut(p.time),safe:cut(p.safe),extra:p.extra||0,lit:p.lit,air:p.air,auto:p.auto,found:p.found,fall:p.fall}))
  }
}


// Save a quiet checkpoint even when the network drops halfway through a jump.
// Inputs, effects and assistance timers are ephemeral; already collected shards stay collected.
export const saveLabel=s=>'第 '+(region(s)+1)+' 章 · '+(s.knot?'缀星 · '+HOURS[hour(s)]:s.trial?TrialNames[hour(s)]:s.walk?CROSSINGS[hour(s)][0]:CHAPTERS[region(s)]+' '+(s.room%9+1)+'/9')
export function save(s){
  if(!s||s.result)return null
  const c=JSON.parse(JSON.stringify(s)), F=room(c)
  c.offer=null
  if(c.knot)c.knot.auto=0
  if(c.walk){freezeCrossing(c);c.fx=[];delete c.result;return c}
  for(let i=0;i<2;i++){
    const p=c.p[i],f=F[p.n]
    p.u=p.v=p.run=p.jump=p.buffer=p.dir=p.accel=p.tap=p.time=0
    p.auto=p.air=false;p.ground=true;p.grace=.13;p.safe=1.3
    if(!s.ride){p.x=target(f,i,s.age);p.y=f.h}
  }
  if(c.trial){c.trial.v=[0,0];c.trial.hold=[0,0]}
  c.fx=[]
  delete c.result
  return c
}
export function restore(c){
  if(!c||!Number.isInteger(c.room)||c.room<0||c.room>=SCENES||!Array.isArray(c.p)||c.p.length!==2)throw Error('镜界进度不完整')
  restoreKnot(c)
  return {...c,result:null}
}
