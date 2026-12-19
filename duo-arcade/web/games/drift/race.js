// Horizon rally. Metres, seconds and lane coordinates in road half-widths.
const {PI,sin,cos,min,max,abs,round,floor,exp}=Math
export const TAU=PI*2,LIMIT=126,INTERVAL=76,BOOST=2.55,READY=.48
export const clamp=(v,a=-1,b=1)=>max(a,min(v,b)),mix=(a,b,t)=>a+(b-a)*t
export function rand(seed,n){
 let x=(seed+Math.imul(n,0x9e3779b9))|0
 x=Math.imul(x^(x>>>16),0x7feb352d)
 x=Math.imul(x^(x>>>15),0x846ca68b)
 return ((x^(x>>>16))>>>0)/4294967296
}
export const tracks=[
 {name:'落日环湾',tag:'跨海大桥',note:'瞄准金色加速带',length:3420,level:1,color:'#ff9973',curve:.87,pace:51},
 {name:'晴空花岭',tag:'飞跃山樱',note:'冲过蓝色跳台起飞',length:3610,level:1,color:'#ffbad5',curve:.93,pace:50},
 {name:'流光雨都',tag:'雨夜隧道',note:'雨中提早回正方向',length:4070,level:3,color:'#e89bff',curve:1.09,pace:53},
 {name:'赤砂峡谷',tag:'横风峡口',note:'逆着风向稳住车身',length:3790,level:2,color:'#ffc372',curve:1,pace:52},
 {name:'极光雪线',tag:'冰面连弯',note:'冰面按漂移稳过弯',length:3890,level:3,color:'#69f5de',curve:1.05,pace:51},
 {name:'深蓝海隧',tag:'水下长廊',note:'穿过光环连续加速',length:3940,level:2,color:'#7ad9ff',curve:1.02,pace:54}
]
// Long and short spatial frequencies vary independently between courses.
// A straight launch zone blends into the first crest at a continuous heading.
export function route(seed,id){
 const tr=tracks[id],k=seed+id*731
 const a=TAU/(332+rand(k,1)*66),b=TAU/(197+rand(k,2)*46),c=TAU/(143+rand(k,3)*35)
 const u=rand(k,4)*TAU,v=rand(k,5)*TAU,w=rand(k,6)*TAU
 const A=19*tr.curve,B=7*tr.curve,C=2.65*tr.curve
 const base=78,offset=A*sin(u)+B*sin(v)+C*sin(w),slope=A*a*cos(u)+B*b*cos(v)+C*c*cos(w)
 return {
  x(d){const t=d-base;return t<0?offset+t*slope:A*sin(t*a+u)+B*sin(t*b+v)+C*sin(t*c+w)},
  dx(d){const t=d-base;return t<0?slope:A*a*cos(t*a+u)+B*b*cos(t*b+v)+C*c*cos(t*c+w)},
  bend(d){const t=d-base;return t<0?0:clamp(-84*(A*a*a*sin(t*a+u)+B*b*b*sin(t*b+v)+C*c*c*sin(t*c+w)))*min(t/31,1)}
 }
}
const spans=(d,l,r,e=18)=>clamp(min(d-l,r-d)/e,0,1)
export function bridge(id,d){
 if(id===0)return spans(d,370,1260)+spans(d,2080,3020)
 if(id===3)return spans(d,607,995)+spans(d,1990,2600)+spans(d,3180,3490)
 if(id===1)return spans(d,1720,2270)
 return 0
}
export function tunnel(id,d){
 if(id===2)return spans(d,696,1218)+spans(d,2520,3210)
 if(id===4)return spans(d,1220,1720)+spans(d,2670,3060)
 if(id===5)return spans(d,436,1630)+spans(d,2102,3490)
 return 0
}
export function conditions(id,d){
 const cover=tunnel(id,d),cross=bridge(id,d)
 const rain=id===2?(1-cover)*(.63+.34*sin(d*.007)):0
 const ice=id===4?spans(d,323,1070,115)+spans(d,1790,2540,110)+spans(d,3110,3620,125):0
 const wind=id===3?cross*.59*cos(d*.014):0
 return {rain,ice,wind,cover,cross}
}
export function marker(seed,id,n){
 const k=seed+id*318,d=INTERVAL*n+24+18*rand(k,4*n+77)
 const x=(floor(rand(k,4*n+78)*3)-1)*.63
 const special=n%4===1
 const kind=special?(id===1?'ramp':id===5?'loop':'pad'):(n%4===2||n%8===7?'cone':'bolt')
 return {d,x,kind}
}
// Parts are installed for the rest of this cup, never imported from another duel.
// The labels double as a short explanation in the pit lane and on the next grid.
export const parts=[
 {name:'双腔气罐',a:'每次氮气喷射',b:'延长 0.45 秒',color:'#5ae7fa'},
 {name:'竞技手刹',a:'漂移蓄力快 50%',b:'漂移加速多 0.4 秒',color:'#ffc877'},
 {name:'缓冲悬架',a:'撞锥减速减半',b:'保留喷射与加速',color:'#97efb0'},
 {name:'脉冲电池',a:'起步满氮气',b:'闪电额外充能 12',color:'#95f5ff'},
 {name:'导流尾翼',a:'尾流延长到 60 米',b:'跟车额外快 11 km/h',color:'#ffabcd'},
 {name:'轻量车身',a:'全程基础速度',b:'提升 5 km/h',color:'#b7afff'}
]
export const has=(p,part)=>!!(p.kit&(1<<part))
export const duration=p=>BOOST+(has(p,0)?.45:0)
export const credits=p=>floor(p.d/600)+p.items+p.pads+p.perfect*2
export const level=p=>1+min(3,floor(credits(p)/6))
function car(i,kit=0){
 return {kit,d:0,v:0,x:i? .39:-.39,dx:0,energy:kit&8?100:46,turn:0,hold:0,tap:0,slide:false,bank:0,
   boost:0,dash:0,air:0,impact:0,rough:0,slip:false,next:1,items:0,hits:0,bursts:0,perfect:0,pads:0,last:''}
}
export function create(seed){
 return {seed:seed>>>0,t:0,phase:'pick',wait:20,vote:[-1,-1],cup:[false,false],pit:[-1,-1],series:[],
   stage:0,id:-1,clock:0,grace:0,p:[car(0),car(1)],total:[0,0],result:null}
}
function begin(s){
 const [x,y]=s.vote
 const first=x<0?(y<0?floor(rand(s.seed,992)*tracks.length):y):y<0||x===y||rand(s.seed,980)>.5?x:y
 s.series=[first]
 if(s.cup.every(Boolean)){
   if(x>=0&&y>=0&&x!==y)s.series.push(first===x?y:x)
   const spare=tracks.map((t,i)=>i).filter(i=>!s.series.includes(i))
   while(s.series.length<3)s.series.push(spare.splice(floor(rand(s.seed,155+s.series.length)*spare.length),1)[0])
 }
 s.id=first;s.phase='grid';s.wait=3.05
}
export function input(s,i,a){
 if(s.result||(i!==0&&i!==1)||!a||typeof a!=='object'||Array.isArray(a))return
 if(s.phase==='pick'){
   if(a.k==='vote'&&Number.isInteger(a.v)&&a.v>=0&&a.v<tracks.length){
     s.vote[i]=a.v
     if(!s.grace&&s.vote[0]>=0&&s.vote[1]>=0)s.grace=s.cup[0]===s.cup[1]?1.35:4.1
   }
   if(a.k==='cup'&&typeof a.v==='boolean'&&s.cup[i]!==a.v){
     s.cup[i]=a.v
     if(s.grace)s.grace=s.cup[0]===s.cup[1]?1.35:4.1
   }
   return
 }
 if(s.phase==='break'){
   const offset=3*s.stage
   if(a.k==='pit'&&a.stage===s.stage&&Number.isInteger(a.v)&&a.v>=offset&&a.v<offset+3){
     s.pit[i]=a.v
     if(s.pit.every(n=>n>=0))s.wait=min(s.wait,1.85)
   }
   return
 }
 if(s.phase!=='race'&&s.phase!=='grid'||a.stage!=null&&a.stage!==s.stage)return
 const p=s.p[i]
 if(a.k==='turn'&&Number.isFinite(a.v)&&abs(a.v)<=1&&(a.slide===undefined||typeof a.slide==='boolean')){
   const v=round(a.v*20)/20
   p.slide=a.slide===true
   if(!v){
     // A compressed down/up pair still gets a short pulse on the server.
     p.hold=p.slide?.65:min(p.hold,p.tap)
     if(p.slide||!p.hold)p.turn=0
   }else{
     if(p.turn*v<=0)p.tap=.096
     p.turn=v;p.hold=.65
   }
 }else if(s.phase==='race'&&a.k==='boost'&&p.energy>=100&&!p.boost){
   p.energy=0;p.boost=duration(p);p.bursts++
 }
}
// Shared between server physics and local short-horizon steering prediction.
export function steering(p,bend,w){
 const slide=p.slide&&abs(p.turn)>.12
 const friction=1-.46*w.ice-.22*w.rain
 const rate=slide?5.96:(p.turn?5.55:5.08)*friction
 const drift=bend*1.17*(p.v/51)**1.48*(slide?.87:1)
 const inward=abs(p.x)>.95?p.x*1.09:p.x*.111
 const turn=p.turn*(slide?2.16:1.97)*(1+w.cross*.046)
 return {v:(turn-drift-inward+w.wind)*(p.air?.56:1),rate}
}
function drive(p,other,road,s,dt){
 const tr=tracks[s.id],env=conditions(s.id,p.d),rank=level(p)
 p.hold=max(0,p.hold-dt);p.tap=max(0,p.tap-dt)
 if(!p.hold){p.turn=0;p.slide=false}
 for(const key of ['boost','dash','impact','air'])p[key]=max(0,p[key]-dt)
 const bend=road.bend(p.d),off=abs(p.x)>.944
 const drifting=p.turn*bend>.205&&!off&&!p.air
 const slip=other.d-p.d
 p.slip=slip>3&&slip<(has(p,4)?60:36)&&abs(p.x-other.x)<.39&&!off
 p.rough=off?min(.8,p.rough+dt):max(0,p.rough-2.9*dt)
 // Steering into a bend automatically charges. The handbrake trades a little
 // speed now for a slingshot on release. A straight cannot be farmed for boosts.
 if(p.slide&&drifting){
   p.bank=min(1.3,p.bank+dt*(1.13+.72*abs(bend))*(has(p,1)?1.5:1))
 }else if(!p.slide||off){
   if(!off&&p.bank>=READY){
     p.dash=max(p.dash,.65+p.bank*.5+(has(p,1)?.4:0));p.perfect++
     p.energy=min(100,p.energy+9+6*p.bank)
   }
   p.bank=0
 }else p.bank=max(0,p.bank-.38*dt)
 const base=tr.pace+((rank-1)*3+(has(p,5)?5:0))/3.6+(p.slip?6+(has(p,4)?11/3.6:0):0)+(drifting?2:0)
 const pace=off?27:base+(p.boost?24:0)+(p.dash?13:0)-(p.slide&&!p.air?(drifting?3:9):0)
 p.v+=(pace-p.v)*(1-exp(-dt*(off?2.93:p.boost||p.dash?3.53:p.v<32?3.02:1.32)))
 const {v,rate}=steering(p,bend,env)
 p.dx+=(v-p.dx)*(1-exp(-dt*rate))
 p.x=clamp(p.x+p.dx*dt,-1.18,1.18)
 if(abs(p.x)>=1.18&&p.x*p.dx>0)p.dx=0
 p.d+=p.v*dt
 if(!off&&!p.boost)p.energy=min(100,p.energy+dt*(2.73+(drifting?p.slide?21:14:0)+(p.slip?6:0)))
 if(INTERVAL*p.next+24<=p.d){
   const m=marker(s.seed,s.id,p.next)
   if(m.d<=p.d){
     if(m.d<tr.length-34&&abs(p.x-m.x)<(m.kind==='cone'?.226:.33)){
       if(m.kind==='cone'){
         if(!p.air){
           p.v*=has(p,2)?.82:.64;p.impact=has(p,2)?.32:.57;p.hits++
           if(!has(p,2))p.boost=p.dash=p.bank=0
         }
       }else if(m.kind==='bolt'){
         p.energy=min(100,p.energy+(has(p,3)?36:24));p.items++
       }else{
         p.pads++;p.last=m.kind;p.dash=m.kind==='loop'?1.47:1.19
         if(m.kind==='ramp')p.air=1.45
         if(m.kind==='loop')p.energy=min(100,p.energy+17)
       }
     }
     p.next++
   }
 }
}
function finish(s){
 const length=tracks[s.id].length,[a,b]=s.p
 // Stop both cars at the interpolated crossing rather than rounding to the
 // next network tick. In the cup every metre of a lead carries forward.
 const over=max(0,(a.d-length)/max(.01,a.v),(b.d-length)/max(.01,b.v))
 for(const [i,p] of s.p.entries()){
   p.d=min(length,max(0,p.d-p.v*over));s.total[i]+=p.d
 }
 if(s.stage+1<s.series.length){
   s.phase='break';s.wait=12;s.pit=[-1,-1]
   return
 }
 const gap=abs(s.total[0]-s.total[1]),draw=gap<.2
 s.result={winner:draw?'draw':s.total[0]>s.total[1]?0:1,score:s.total.map(round),
   text:draw?'并驾齐驱，平分秋色':(s.series.length>1?'三站累计':s.clock>=LIMIT?'时间到，':'冲线')+(gap<1?'领先不到 1 米':'领先 '+round(gap)+' 米')}
}
export function step(s,dt){
 if(s.result)return
 s.t+=dt
 if(s.phase!=='race'){
   s.wait=max(0,s.wait-dt)
   if(s.phase==='pick'){
     if(s.grace)s.grace=max(0,s.grace-dt)
     if(!s.wait||s.vote.every(v=>v>=0)&&!s.grace)begin(s)
   }else if(!s.wait){
     if(s.phase==='break'){
       s.p=s.p.map((v,i)=>car(i,v.kit|1<<(s.pit[i]<0?s.stage*3:s.pit[i])))
       s.id=s.series[++s.stage];s.clock=0;s.wait=2.96;s.phase='grid'
     }else s.phase='race'
   }
   return
 }
 s.clock+=dt
 const road=route(s.seed,s.id),[a,b]=s.p,old={x:a.x,d:a.d}
 drive(a,b,road,s,dt);drive(b,old,road,s,dt)
 if(s.clock>=LIMIT||max(a.d,b.d)>=tracks[s.id].length)finish(s)
}
export function bot(s,i){
 if(s.result)return
 if(s.phase==='pick'){
   if(s.cup[i]!==s.cup[1-i])return {k:'cup',v:s.cup[1-i]}
   if(s.vote[1-i]>=0&&s.vote[i]!==s.vote[1-i]&&s.t>.63)return {k:'vote',v:s.vote[1-i]}
   if(s.t>3.5+i*.32&&s.vote[i]<0)return {k:'vote',v:floor(rand(s.seed,230+i)*tracks.length)}
   return
 }
 if(s.phase==='break'&&s.pit[i]<0&&s.wait<10){
   const p=s.p[i],behind=s.total[1-i]-s.total[i]
   const v=!s.stage?(p.hits>=4?2:p.perfect>=4?1:0):behind>5&&behind<85?4:p.items>=10?3:5
   return {k:'pit',v,stage:s.stage}
 }
 if(s.phase!=='race')return
 const p=s.p[i],road=route(s.seed,s.id)
 // The practice rival reacts at human intervals, and takes fewer risks
 // with a clear lead. Rewards and steering limits are the same for both cars.
 const safety=clamp((p.d-s.p[1-i].d-17)/80,0,1),cadence=4.36
 const lag=floor(s.clock*cadence)
 if(lag===floor((s.clock-1/30)*cadence))return
 if(p.energy>=100&&!p.boost&&abs(road.bend(p.d+41))<.53-.42*safety&&abs(p.x)<.53-.33*safety)return {k:'boost'}
 const m=marker(s.seed,s.id,p.next)
 let aim=(rand(s.seed,lag+1000+i*1500)-.5)*.61
 if(m.d-p.d<42&&rand(s.seed,p.next+203+i*100)>.57+.32*safety){
   if(m.kind!=='cone')aim+=m.x*.87
   else if(abs(m.x)<.35)aim+=p.x<0?-.52:.52
 }
 const w=conditions(s.id,p.d+11)
 const e=aim-p.x-p.dx*(.189+.071*w.ice)+road.bend(p.d+12)*.231*(p.v/51)-w.wind*.19
 const v=abs(e)<.215?0:e>0?1:-1
 const slide=v*road.bend(p.d)>.42&&rand(s.seed,3111+i+floor(s.clock*.87))>.68+.23*safety&&p.bank<.83
 if(v!==0||p.turn||p.slide)return {k:'turn',v,slide}
}
export function view(s){
 return {...s,p:s.p.map(p=>{
   const r={...p}
   for(const k of ['v','x','dx','energy','d','bank','boost','air','dash','rough','impact'])
     r[k]=round(1000*r[k])/1000
   delete r.tap;delete r.hold
   return r
 })}
}
