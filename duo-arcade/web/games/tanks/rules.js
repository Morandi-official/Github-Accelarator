// Toy tank cup. The server and client-side movement predictor share these
// board coordinates. Geometry, pickup schedules and hazards are seed-driven.
const {PI,sin,cos,atan2,abs,min,max,floor,round,hypot,exp}=Math
export const TAU=2*PI,X=27,Y=96,G=74,W=G*9,B=31,R=23,HP=6,SPEED=157
export const ROUND=54,SHIELD=8.6,MINE=11,ARM=.87,HOLD=.82
export const clamp=(v,a,b)=>max(a,min(b,v)),mix=(a,b,f)=>a+f*(b-a)
export const cx=n=>X+(n%9+.5)*G,cy=n=>Y+(floor(n/9)+.5)*G
export const cell=p=>clamp(floor((p.y-Y)/G),0,8)*9+clamp(floor((p.x-X)/G),0,8)
export const dist=(p,o)=>hypot(p.x-o.x,p.y-o.y),range=(p,n)=>hypot(p.x-cx(n),p.y-cy(n))
export const angle=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t
export function rand(seed,n){
 let x=(seed^Math.imul(n+193,0x9e3779b9))|0
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b)
 return ((x^(x>>>16))>>>0)/4294967296
}
export const ammo=[
 {name:'标准弹',tip:'碰壁反弹',color:'#f8e0a2',cd:1.17,v:313,b:1,life:2.82},
 {name:'三联弹',tip:'扇形齐射',color:'#ffbb48',cd:1.38,v:315,b:1,life:2.27},
 {name:'穿甲弹',tip:'穿箱双伤',color:'#66e8ff',cd:1.43,v:448,b:0,life:2.31},
 {name:'回旋弹',tip:'反弹四次',color:'#ceabff',cd:1.02,v:342,b:4,life:4.23},
 {name:'爆裂弹',tip:'范围爆炸',color:'#ff835e',cd:1.41,v:296,b:0,life:2.72}
]
// Each listed tile is repeated after a half turn. Open spawns (16,64),
// charging docks (20,60) and the repair pad (40) are common to all arenas.
export const arenas=[
 {name:'风车花田',tag:'疾速踏板',tip:'碾过金色箭头，短时提速',color:'#b7f984',
  steel:[10,13,24,28,32],wood:[2,5,12,18,29,35,38],tile:[15,30,37],load:1},
 {name:'赤沙前哨',tag:'油桶连爆',tip:'击中红桶，引爆周围油桶和木箱',color:'#ffc77e',
  steel:[11,14,19,26,31,36],wood:[3,6,10,21,23,33],tile:[12,13,27,28],load:4},
 {name:'极光冰湖',tag:'冰面滑行',tip:'蓝冰上惯性更大，提前转向',color:'#a0f1ff',
  steel:[9,13,18,24,31,35],wood:[1,6,12,22,27,29,32,37],tile:[3,4,5,10,11,19,21,25,30,33,34,39],load:3},
 {name:'月港工坊',tag:'折跃通道',tip:'坦克和炮弹都能穿过紫色传送门',color:'#eaacff',
  steel:[4,11,14,18,22,28,33],wood:[0,10,12,24,26,31],tile:[8],load:2},
 {name:'熔心矿场',tag:'岩浆喷口',tip:'地面闪红时，快驶离喷口',color:'#ff957e',
  steel:[10,19,23,28,32,36],wood:[1,5,25,30,35,38],tile:[12,22,26,29,33,39],load:4},
 {name:'潮汐船坞',tag:'双向传送带',tip:'沿箭头搭传送带，逆向行驶会变慢',color:'#76ffd3',
  steel:[11,13,18,24,35,38],wood:[3,7,10,14,22,26,36],tile:[27,28,29,30,31,32,33,34],load:2}
]
export const tiles=arenas.map(a=>a.tile.flatMap(n=>[n,80-n]))
export const gate=n=>n===8||n===72
export const vent=(n,clock)=>(clock+floor(min(n,80-n)/3)%3*1.78)%6.5
export function arena(id){
 const board=Array(81).fill(0),a=arenas[id]
 for(const n of a.steel)board[n]=board[80-n]=3
 for(const n of a.wood)board[n]=board[80-n]=2
 if(id===1)for(const n of tiles[id])board[n]=4
 return board
}
export function near(map,x,y,r){
 const top=clamp(floor((y-r-Y)/G),0,8),bottom=clamp(floor((y+r-Y)/G),0,8)
 const left=clamp(floor((x-r-X)/G),0,8),right=clamp(floor((x+r-X)/G),0,8)
 for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const n=j*9+i
   if(!map[n])continue
   const u=max(0,abs(x-cx(n))-B),v=max(0,abs(y-cy(n))-B)
   if(u*u+v*v<r*r)return n
 }
 return -1
}
function tank(i,prev){
 const n=i?16:64,a=i?.75*PI:-.25*PI
 return {x:cx(n),y:cy(n),vx:0,vy:0,a,b:a,hp:HP,k:prev?.k||0,dmg:prev?.dmg||0,
   move:0,mx:0,my:0,heat:0,aim:null,fire:0,queue:false,delay:0,cd:0,reload:ammo[0].cd,
   shield:0,skill:0,gadget:0,ghost:0,hit:0,warp:0,dash:0,
   weapon:0,stock:0,last:0,shots:0,loot:0,birth:0}
}
export function create(seed){
 return {seed:seed>>>0,t:0,phase:'pick',wait:13,vote:[-1,-1],series:[],stage:0,
   id:-1,clock:0,p:[tank(0),tank(1)],map:Array(81).fill(0),q:[],fx:[],seq:0,
   mines:[],drops:[],result:null}
}
function enter(s){
 s.id=s.series[s.stage]
 s.phase='ready';s.wait=s.stage?4.2:2.95;s.clock=0
 s.map=arena(s.id);s.q=[];s.fx=[];s.mines=[]
 s.last=s.p.map((p,i)=>p.k-(s.start?.[i]||0));s.start=s.p.map(p=>p.k)
 s.p=[tank(0,s.p[0]),tank(1,s.p[1])]
 s.drops=[[20,arenas[s.id].load,0],[60,arenas[s.id].load,0],[40,0,7]]
}
function begin(s){
 const [a,b]=s.vote
 s.series=[...new Set((rand(s.seed,223)>.5?[a,b]:[b,a]).filter(id=>id>=0))]
 const rest=arenas.map((_,n)=>n).filter(n=>!s.series.includes(n))
 while(s.series.length<3)s.series.push(rest.splice(floor(rand(s.seed,s.series.length+121)*rest.length),1)[0])
 enter(s)
}
function ping(s,x,y,type,i=-1,v=0){
 s.fx.push([++s.seq,round(x),round(y),type,round(s.t*100),i,v])
 if(s.fx.length>8)s.fx.shift()
}
const finite=x=>Number.isFinite(x)&&abs(x)<=1
export function input(s,i,a){
 if(s.result||(i!==0&&i!==1)||!a||typeof a!=='object'||Array.isArray(a))return
 if(s.phase==='pick'){
   if(a.k==='vote'&&Number.isInteger(a.v)&&a.v>=0&&a.v<arenas.length){
     s.vote[i]=a.v
     if(s.vote[1-i]>=0)s.wait=min(s.wait,1.55)
   }
   return
 }
 if(s.phase!=='fight'||a.stage!==s.stage)return
 const p=s.p[i]
 if(a.k==='shield'){
   if(p.skill<=0&&p.ghost<=0){
     p.skill=SHIELD;p.shield=1.68
     ping(s,p.x,p.y,'shield',i)
   }
 }else if(a.k==='mine'){
   if(p.gadget>0||p.ghost>0)return
   p.gadget=MINE
   s.mines=s.mines.filter(m=>m.i!==i)
   s.mines.push({i,x:p.x,y:p.y,age:0})
   ping(s,p.x,p.y,'plant',i)
 }else if(a.k==='stop'){
   if(a.x!==undefined||a.y!==undefined){
     if(!finite(a.x)||!finite(a.y))return
     if(p.queue)p.aim=hypot(a.x,a.y)<.15?null:atan2(a.y,a.x)
   }
   p.fire=0;p.delay=0
 }else if(a.k==='fire'&&finite(a.x)&&finite(a.y)){
   const d=hypot(a.x,a.y)
   p.aim=d<.15?null:atan2(a.y,a.x)
   // A brief grace period lets the first shot follow a drag. A tap commits
   // immediately on release, including both events within a single tick.
   if(p.fire<=0&&p.cd<.1){p.queue=true;p.delay=d<.15?.103:0}
   if(p.aim!==null)p.delay=0
   p.fire=HOLD
 }else if(a.k==='move'&&finite(a.x)&&finite(a.y)){
   const norm=max(1,hypot(a.x,a.y))
   p.mx=a.x/norm;p.my=a.y/norm;p.move=HOLD
 }
}
// The predictor uses exactly this solver, including ice, belt motion,
// cylindrical hull collision and the opposite gate's occupancy check.
export function travel(s,p,o,mx,my,dt){
 const n=cell(p),pad=tiles[s.id].includes(n)
 const rate=s.id===2&&pad?3.13:19
 const speed=SPEED*(p.dash>0?1.43:1)
 if(mx||my)p.b=angle(p.b,atan2(my,mx),1-exp(-24*dt))
 const t=1-exp(-rate*dt)
 p.vx=mix(p.vx,mx*speed,t);p.vy=mix(p.vy,my*speed,t)
 const belt=s.id===5&&pad?(n<40?86:-86):0
 const x=clamp(p.x+(p.vx+belt)*dt,X+R,X+W-R),y=clamp(p.y+p.vy*dt,Y+R,Y+W-R)
 const allowed=(a,b)=>near(s.map,a,b,R)===-1&&(hypot(o.x-a,o.y-b)>=2*R||hypot(o.x-a,o.y-b)>dist(p,o))
 if(allowed(x,p.y))p.x=x
 else p.vx=0
 if(allowed(p.x,y))p.y=y
 else p.vy=0
 const landed=cell(p)
 if(s.id===0&&tiles[0].includes(landed)&&range(p,landed)<32)p.dash=1.65
 // Remain locked on the destination pad until the chassis drives away.
 if(s.id===3&&gate(landed)&&p.warp>0)p.warp=max(.15,p.warp)
 if(s.id===3&&gate(landed)&&range(p,landed)<26&&p.warp<=0){
   const x=cx(80-landed),y=cy(80-landed)
   if(allowed(x,y)){p.x=x;p.y=y;p.warp=1.65;return true}
 }
 return false
}
function respawn(s,i){
 const p=s.p[i],o=s.p[1-i]
 let n=i?16:64
 const safe=tile=>!s.map[tile]&&!tiles[s.id].includes(tile)&&!s.mines.some(m=>range(m,tile)<90)
 if(range(o,n)<220||!safe(n)){
   let d=0
   for(let j=0;j<81;j++)if(safe(j)&&range(o,j)>d){n=j;d=range(o,j)}
 }
 const a=atan2(o.y-cy(n),o.x-cx(n))
 Object.assign(p,{x:cx(n),y:cy(n),vx:0,vy:0,hp:HP,move:0,ghost:1.95,shield:0,
   skill:1.95,gadget:max(1.95,p.gadget),cd:.94,a,b:a,fire:0,queue:false,hit:0,
   stock:0,weapon:0,warp:0,dash:0,birth:p.birth+1})
}
function hit(s,i,source,amount,x,y){
 const p=s.p[i]
 if(p.shield>0||p.ghost>0||p.hit>.18)return
 const dealt=min(amount,p.hp)
 p.hp-=dealt;p.hit=.32
 if(source===1-i)s.p[source].dmg+=dealt
 ping(s,x,y,'hit',i,dealt)
 if(p.hp<=0){
   s.p[1-i].k++;ping(s,p.x,p.y,'boom',i);respawn(s,i)
 }
}
function barrel(s,n,source){
 if(s.map[n]!==4)return
 s.map[n]=0
 blast(s,cx(n),cy(n),source,105,true)
}
function blast(s,x,y,source,r,friendly){
 ping(s,x,y,'blast',source,r)
 for(let i=0;i<2;i++){
   const p=s.p[i],d=hypot(x-p.x,y-p.y)
   if(d<r&&(friendly||i!==source))hit(s,i,source,d<r*.62?2:1,p.x,p.y)
 }
 for(let n=0;n<81;n++){
   const hp=s.map[n]
   if(!hp||hp===3||hypot(cx(n)-x,cy(n)-y)>r)continue
   if(hp===4)barrel(s,n,source)
   else{s.map[n]=0;ping(s,cx(n),cy(n),'crate')}
 }
}
function fire(s,p,i){
 const type=p.weapon||0,info=ammo[type]
 p.queue=false;p.cd=p.reload=info.cd;p.shots++;p.last=type
 if(p.stock&&--p.stock===0)p.weapon=0
 if(p.ghost>0)p.ghost=0
 for(const offset of type===1?[-.225,0,.225]:[0]){
   const u=cos(p.a+offset),v=sin(p.a+offset)
   s.q.push({id:++s.seq,x:p.x+u*12,y:p.y+v*12,u,v,i,b:info.b,life:info.life,type,warp:0})
 }
}
export function bounce(s,q,x,y){
 const hitX=x<X+6||x>X+W-6,hitY=y<Y+6||y>Y+W-6,n=near(s.map,x,y,6)
 if(!hitX&&!hitY&&n<0)return -1
 if(n>=0&&s.map[n]!==3)return n
 if(hitX||n>=0&&abs(q.x-cx(n))>abs(q.y-cy(n)))q.u=-q.u
 else q.v=-q.v
 return 81
}
export function transport(q){
 const n=cell(q)
 if(q.warp<=0&&gate(n)&&range(q,n)<26){
   q.x=cx(80-n);q.y=cy(80-n);q.warp=.24
   return true
 }
 return false
}
function popMine(s,m){
 if(m.age<ARM)return
 m.age=-1
 blast(s,m.x,m.y,m.i,86,false)
}
function shot(s,q,dt){
 q.life-=dt;q.warp-=dt
 if(q.life<=0)return false
 const d=dt*ammo[q.type].v,count=Math.ceil(d/5)
 for(let j=0;j<count;j++){
   const x=q.x+q.u*d/count,y=q.y+q.v*d/count
   const n=bounce(s,q,x,y)
   if(n>=0){
     if(q.type===4){blast(s,x,y,q.i,91,false);return false}
     if(n===81){
       ping(s,x,y,'spark')
       if(q.b<=0)return false
       q.b--;continue
     }
     if(s.map[n]===4)barrel(s,n,q.i)
     else{
       s.map[n]=q.type===2?0:s.map[n]-1
       ping(s,x,y,s.map[n]?'chip':'crate')
     }
     if(q.type!==2)return false
   }
   q.x=x;q.y=y
   if(s.id===3&&transport(q)){ping(s,q.x,q.y,'portal',q.i);continue}
   for(const m of s.mines)if(m.age>=ARM&&dist(q,m)<17&&(m.i!==q.i||q.life<ammo[q.type].life-.12)){
     popMine(s,m)
     if(q.type!==2)return false
   }
   const opp=s.p[1-q.i],r=dist(opp,q)
   if(opp.shield>0&&r<48){
     q.i=1-q.i;q.u=-q.u;q.v=-q.v;q.b=0
     ping(s,q.x,q.y,'reflect',q.i)
     if(s.p[1-q.i].shield>0&&dist(s.p[1-q.i],q)<50)return false
     continue
   }
   if(r<R+6){
     if(q.type===4)blast(s,q.x,q.y,q.i,91,false)
     else hit(s,1-q.i,q.i,q.type===2||q.type===1&&q.life>1.91?2:1,q.x,q.y)
     return false
   }
 }
 return true
}
function move(s,i,dt){
 const p=s.p[i],o=s.p[1-i]
 for(const key of ['move','cd','ghost','shield','skill','gadget','hit','warp','dash','delay','heat'])p[key]=max(0,p[key]-dt)
 const x=p.x,y=p.y,dash=p.dash
 if(travel(s,p,o,p.move?p.mx:0,p.move?p.my:0,dt)){
   ping(s,x,y,'portal',i);ping(s,p.x,p.y,'portal',i)
 }
 if(!dash&&p.dash)ping(s,p.x,p.y,'rush',i)
 const n=cell(p)
 if(s.id===4&&!p.heat&&tiles[4].includes(n)&&range(p,n)<38&&vent(n,s.clock)>=5.7){
   p.heat=.92;hit(s,i,-1,1,p.x,p.y)
 }
 for(const slot of s.drops){
   const [tile,type,time]=slot
   if(time>0||range(p,tile)>37)continue
   if(!type){
     if(p.hp===HP)continue
     p.hp=min(HP,p.hp+2);slot[2]=17;ping(s,p.x,p.y,'heal',i)
   }else{
     if(p.stock>=2&&p.weapon===type)continue
     p.weapon=type;p.stock=3;p.loot++
     slot[1]=1+(type+2)%4;slot[2]=11
     ping(s,p.x,p.y,'loot',i,type)
   }
 }
}
function final(s){
 const [a,b]=s.p,diff=a.k-b.k||a.dmg-b.dmg
 s.result={winner:!diff?'draw':diff>0?0:1,score:[a.k,b.k],text:!diff?'击破与伤害持平':
   a.k===b.k?'同分，伤害 '+a.dmg+' 比 '+b.dmg:'三场累计击破更多者获胜'}
}
export function step(s,dt){
 if(s.result)return
 s.t+=dt
 if(s.phase!=='fight'){
   s.wait=max(0,s.wait-dt)
   if(!s.wait){
     if(s.phase==='pick')begin(s)
     else s.phase='fight'
   }
   return
 }
 s.clock+=dt
 s.fx=s.fx.filter(e=>s.t-e[4]/100<.62)
 for(const slot of s.drops)slot[2]=max(0,slot[2]-dt)
 const first=round(s.t*30)&1
 move(s,first,dt);move(s,1-first,dt)
 for(const m of s.mines){
   m.age+=dt
   if(m.age>=ARM&&dist(s.p[1-m.i],m)<50)popMine(s,m)
 }
 for(let i=0;i<2;i++){
   const p=s.p[i],o=s.p[1-i]
   p.a=(p.fire>0||p.queue)&&p.aim!==null?p.aim:atan2(o.y-p.y,o.x-p.x)
   if((p.fire>0||p.queue)&&p.cd<=0&&p.delay<=0)fire(s,p,i)
   p.fire=max(0,p.fire-dt)
 }
 s.q=s.q.filter(q=>shot(s,q,dt))
 s.mines=s.mines.filter(m=>m.age>=0&&m.age<16)
 if(s.clock>=ROUND){
   if(s.stage===2)final(s)
   else{s.stage++;enter(s)}
 }
}
const cut=x=>round(x*100)/100
export function view(s){
 return {t:cut(s.t),phase:s.phase,wait:cut(s.wait),clock:cut(s.clock),id:s.id,stage:s.stage,series:s.series,
   seed:s.seed,vote:s.vote,result:s.result,map:s.map,fx:s.fx,last:s.last,
   drops:s.drops.map(([n,type,time])=>[n,type,cut(time)]),
   mines:s.mines.map(m=>[m.i,round(m.x),round(m.y),cut(m.age)]),
   p:s.p.map(p=>({x:cut(p.x),y:cut(p.y),vx:cut(p.vx),vy:cut(p.vy),a:cut(p.a),b:cut(p.b),
     hp:p.hp,k:p.k,dmg:p.dmg,shots:p.shots,cd:cut(p.cd),reload:p.reload,
     shield:cut(p.shield),skill:cut(p.skill),gadget:cut(p.gadget),hit:cut(p.hit),ghost:cut(p.ghost),
     warp:cut(p.warp),dash:cut(p.dash),weapon:p.weapon,stock:p.stock,last:p.last,birth:p.birth})),
   q:s.q.map(q=>[q.id,round(q.x),round(q.y),cut(q.u),cut(q.v),q.i,q.b,q.type])}
}
