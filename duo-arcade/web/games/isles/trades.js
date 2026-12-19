// Twelve optional island workshops. A short invitation token separates workshop
// gestures from the campaign and rejects inputs left in flight after a restart.
import {rand,sq,has,count,stations} from './world.js';
import {TRADES,STATIONS,tradeLevel} from './districts.js';
const {abs,max,min,round,floor}=Math;
const gardens=[
 [6,4,[0,6,12,18,19,13,7,1,2,3,9,8,14,20,21,15,16,22,23,17,11,10,4,5]],
 [7,5,[0,7,14,15,8,1,2,9,16,17,10,3,4,5,12,11,18,19,26,25,24,23,22,21,28,29,30,31,32,33,34,27,20,13,6]],
 [8,5,[0,8,9,1,2,10,18,26,25,17,16,24,32,33,34,35,36,28,27,19,20,21,13,12,11,3,4,5,6,14,22,30,29,37,38,39,31,23,15,7]]
];
function garden(t,r){
 const [w,h,path]=gardens[t],flip=r()<.5,swap=r()<.5;
 const a=path.map(j=>(flip?w-1-j%w:j%w)+(swap?h-1-floor(j/w):floor(j/w))*w);
 const n=floor(w*h/2);
 const routes=[a.slice(0,n),a.slice(n).reverse()];
 if(r()<.5)routes.reverse();
 const flowers=routes.map(row=>row.filter((_,k)=>k===0||k===row.length-1||k%5===4));
 return {w,h,routes,flowers};
}
// Routes name only the reflecting cells. Rays may cross one another freely.
// Ownership alternates along both rays, so each player must help the other.
const mirrors=[
 [[[1,1],[1,4],[2,4],[2,3]],[[0,3],[0,2],[3,2],[3,4]]],
 [[[0,1],[0,0],[3,0],[3,4],[4,4],[4,2]],[[0,3],[0,4],[2,4],[2,3],[5,3],[5,1]]],
 [[[0,1],[0,2],[3,2],[3,0],[5,0],[5,4],[6,4],[6,2]],[[1,3],[1,0],[2,0],[2,1],[6,1],[6,0],[7,0],[7,1]]]
];
function optics(t,r){
 const w=t+7,h=5,ys=r()<.5?[0,1,2,3,4]:[4,3,2,1,0];
 const src=[],dst=[],ideal=[],start=[],owner=[],at=[],map={};
 const shuffle=r()<.5?1:0;
 for(let h=0;h<2;h++){
   const m=mirrors[t][h^shuffle].map(([x,y])=>[x,ys[y]]);
   src.push(m[0][1]);dst.push(m.at(-1)[1]);
   let x=-1,y=m[0][1];
   for(let j=0;j<m.length;j++){
     const [u,v]=m[j],[a,b]=m[j+1]||[w,v];
     const slope=(u-x)*(b-v)+(v-y)*(a-u);
     const id=u+v*w;
     map[id]=ideal.length;at.push(id);
     ideal.push(slope>0?1:0);
     start.push((slope>0?1:0)^(j===0||r()<.58?1:0));
     owner.push((h+j)%2);x=u;y=v;
   }
 }
 return {w,h,src,dst,ideal,start,owner,at,map};
}
export function rays(m,b){
 const lit=Array(m.at.length).fill(0),ok=[false,false];
 const paths=m.src.map((v,h)=>{
   let x=-1,y=v,u=1,d=0;
   const a=[[-1,y]];
   for(let n=0;n<m.w*m.h*4+1;n++){
     x+=u;y+=d;
     if(x<0||y<0||x>=m.w||y>=m.h){a.push([x,y]);ok[h]=x===m.w&&m.dst[h]===y;break}
     const j=m.map[x+y*m.w];
     if(j!=null){
       lit[j]|=1<<h;a.push([x,y]);
       const k=b[j]?1:-1;[u,d]=[k*d,k*u];
     }
   }
   return a;
 });
 return {lit,ok,paths,done:ok.every(Boolean)&&lit.every(Boolean)};
}
const cache=new Map();
export function workPlan(seed,i){
 const key=seed+':'+i;
 if(cache.has(key))return cache.get(key);
 const r=rand(seed^Math.imul(i+5,930313));
 const a=STATIONS[i],t=a.tier;
 const m={...a};
 if(m.type===1)Object.assign(m,garden(t,r));
 else if(m.type===3)Object.assign(m,optics(t,r));
 else if(m.type===0){
   m.total=10+t*3;
   m.tempo=26-t*3;
   m.width=10-t;
   m.notes=Array.from({length:12},(_,j)=>j===11||j%5===2?3:1+(j%2));
   if(r()<.5)m.notes=m.notes.map(n=>n===3?n:3-n);
 }else{
   m.total=9+3*t;
   m.tempo=54-6*t;
   m.stream=Array.from({length:19},(_,j)=>[0,1].map(h=>{
     const lane=(r()*3)|0;
     const crab=(t>0||j%3===1)?(lane+1+floor(r()*2))%3:-1;
     return [lane,crab];
   }));
 }
 if(cache.size>84)cache.clear();
 cache.set(key,m);return m;
}
export const newFair=()=>({won:0,built:0,gold:0,serial:0,r:null,stored:{},paused:0});
export const fairView=s=>{
 const {won,built,gold,serial,r,paused}=s.fair;
 return {won,built,gold,serial,r,paused};
};
export const joined=(s,h)=>!!(s.fair?.r?.members&(1<<h));
export const busy=s=>s.fair?.r?.ready===3&&!s.fair.r.done;
export function nearStation(s,p){
 if(p.i<0||s.dive>=0||s.active||s.run.live||s.run.ship||s.fair.r)return null;
 const o=stations[p.i];
 if(sq(p,o)>141**2)return null;
 return {o,label:has(s.fair.won,p.i)?'再战':'共建',code:6};
}
function createRun(s,i){
 const m=workPlan(s.seed,i);
 return {i,members:0,ready:0,t:0,done:0,miss:0,help:0,touches:0,bonus:0,
    load:[0,0],hit:[0,0],flash:[0,0],input:[-999,-999],
    b:m.type===1?m.routes.map(row=>[row[0]]):m.type===3?m.start.slice():[1,1]};
}
function invite(s,h){
 const p=s.p[h];p.panel=0;p.u=p.v=0;p.dodge=0;p.hold=false;
 p.inv=max(p.inv,60);s.fair.r.members|=1<<h;s.mark[h]=null;
}
export function openFair(s,h,ops){
 const p=s.p[h],i=p.i;
 if(!nearStation(s,p))return;
 if(s.p[1-h].panel||!s.p[1-h].hp)return ops.say(s,h,'等搭档准备好再开工');
 const fair=s.fair;
 fair.r=fair.stored[i]||createRun(s,i);
 delete fair.stored[i];fair.paused&=~(1<<i);
 fair.serial++;invite(s,h);
 ops.fx(s,'desk',p,h,0,18);
}
function close(s,h,ops){
 const fair=s.fair,r=fair.r;
 if(!r)return;
 if(r.done){
   r.members&=~(1<<h);
   if(!r.members)fair.r=null;
   return;
 }
 if(r.t||r.touches){
   r.members=r.ready=0;
   fair.stored[r.i]=r;fair.paused|=1<<r.i;
 }
 fair.r=null;
 ops.say(s,1-h,r.t?'稍后回到同一座工坊，可接着挑战':'等两人准备好，再到工坊会合',r.t?'共建进度已保存':'共建邀请已收起',90);
}
function reward(s,r,m,ops){
 if(r.done)return;
 const f=s.fair,bit=1<<r.i;
 const fresh=!(f.won&bit),old=f.built;
 const mastered=!r.help&&r.miss<=(m.total?3:m.type===3?3:5);
 if(fresh){
   f.won|=bit;s.renown+=9;s.coin+=7;s.berries+=2;s.ore++;
   if(tradeLevel(f,m.type)===3)f.built|=1<<m.type;
 }
 if(mastered&&!(f.gold&bit)){s.renown+=3;s.coin+=3;f.gold|=bit}
 r.done=mastered?2:1;r.fresh=fresh;r.built=f.built!==old;
 if(fresh){
   s.energy=100;
   for(let h=0;h<2;h++){ops.nourish(s,s.p[h],36);ops.fx(s,'gem',s.p[h],h,m.type,52)}
 }
}
const noteStart=67;
export const noteAt=(m,j)=>noteStart+j*m.tempo;
export const noteHead=(m,r)=>max(0,round((r.t-noteStart)/m.tempo));
export const noteSeat=(m,j,h)=>!!(m.notes[j%m.notes.length]&(1<<h));
export const streamAt=(m,j)=>89+j*m.tempo;
export const streamHead=(m,r)=>max(0,Math.ceil((r.t-89)/m.tempo));
export const catchAt=(m,j,h)=>m.stream[j%m.stream.length][h];
export function fairStep(s,ops){
 if(!busy(s))return;
 const r=s.fair.r,m=workPlan(s.seed,r.i);
 r.t++;
 if(m.type===0){
   const j=floor((r.t-noteStart-m.width-1)/m.tempo);
   if(j>=0&&r.t===noteAt(m,j)+m.width+1)for(let h=0;h<2;h++){
     if(noteSeat(m,j,h)&&r.load[h]<m.total&&r.hit[h]!==j+1){r.miss++;r.flash[h]=-r.t}
   }
 }
 if(m.type===2){
   const j=(r.t-89)/m.tempo;
   if(!Number.isInteger(j)||j<0)return;
   let pair=0;
   for(let h=0;h<2;h++){
     if(r.load[h]>=m.total)continue;
     const [position,crab]=catchAt(m,j,h);
     if(position===r.b[h]){r.load[h]++;r.flash[h]=r.t;pair++}
     else{r.flash[h]=-r.t;r.miss+=r.b[h]===crab?2:1}
   }
   if(pair===2)r.bonus++;
   if(r.load.every(v=>v>=m.total))reward(s,r,m,ops);
 }
}
function weave(m,r,h,i){
 const path=r.b[h],tail=path.at(-1);
 if(i<0||i>=m.w*m.h||i===tail)return false;
 const k=path.indexOf(i);
 if(k>=0){
   r.miss++;path.length=k+1;return true;
 }
 if(r.b[1-h].includes(i)||m.flowers[1-h].includes(i)||tail===m.flowers[h].at(-1))return false;
 if(abs(i%m.w-tail%m.w)+abs(floor(i/m.w)-floor(tail/m.w))!==1)return false;
 path.push(i);return true;
}
export function gardenDone(m,r){
 return r.b[0].length+r.b[1].length===m.w*m.h&&r.b.every((a,h)=>a.at(-1)===m.flowers[h].at(-1));
}
export function fairInput(s,h,a,ops){
 const f=s.fair,r=f.r;
 if(!r||a.w!==f.serial||typeof a.op!=='string')return;
 if(a.op==='join'&&!joined(s,h)&&!r.done){invite(s,h);return}
 if(!joined(s,h)){
   if(a.op==='decline'&&!r.done)close(s,h,ops);
   return;
 }
 if(a.op==='quit'){close(s,h,ops);return}
 if(r.done)return;
 if(a.op==='ready'){r.ready|=1<<h;return}
 if(!busy(s))return;
 const m=workPlan(s.seed,r.i),i=a.i;
 if(a.op==='help'&&(m.type===1||m.type===3)){r.help=1;return}
 if(a.op!=='tap'||!Number.isInteger(i)||r.t===r.input[h])return;
 if(m.type===0){
   if(i!==0||r.load[h]>=m.total||r.t-r.input[h]<6)return;
   const j=noteHead(m,r),gap=abs(r.t-noteAt(m,j));
   if(!noteSeat(m,j,h)||gap>m.width||r.hit[h]===j+1){
     r.flash[h]=-r.t;r.miss++;
   }else{
     if(m.notes[j%m.notes.length]===3&&r.hit[1-h]===j+1)r.bonus++;
     r.hit[h]=j+1;r.flash[h]=r.t;r.load[h]++;
   }
 }else if(m.type===1){
   if(!weave(m,r,h,i))return;
 }else if(m.type===2){
   if(i<0||i>2||i===r.b[h]||r.load[h]>=m.total)return;
   r.b[h]=i;
 }else{
   if(i<0||i>=r.b.length||m.owner[i]!==h||r.t-r.input[h]<2)return;
   r.b[i]^=1;
   if(m.ideal[i]!==r.b[i])r.miss++;
 }
 r.touches++;r.input[h]=r.t;
 if(m.type===1?gardenDone(m,r):m.type===3?rays(m,r.b).done:r.load.every(v=>v>=m.total))reward(s,r,m,ops);
}
// Undo only the first divergent section, leaving the other player's work intact.
export function suggestion(m,r,h){
 if(m.type===1){
   const path=r.b[h],ideal=m.routes[h];
   const k=path.findIndex((v,j)=>v!==ideal[j]);
   if(k>0)return path[k-1];
   const next=ideal[path.length];
   if(next==null||r.b[1-h].includes(next))return -1;
   return next;
 }
 if(m.type===3)return r.b.findIndex((v,j)=>v!==m.ideal[j]&&m.owner[j]===h);
 return -1;
}
export function fairBot(s,h){
 const {serial:w,r}=s.fair;
 if(!r||s.t%3!==h)return;
 const emit=(op,i)=>({k:'work',op,i,w});
 if(!joined(s,h))return r.done?undefined:emit('join');
 if(r.done)return emit('quit');
 if(!has(r.ready,h))return emit('ready');
 if(!busy(s))return;
 const m=workPlan(s.seed,r.i);
 if(m.type===0){
   const j=noteHead(m,r);
   if(r.load[h]<m.total&&noteSeat(m,j,h)&&r.hit[h]!==j+1&&abs(noteAt(m,j)-r.t)<=2)return emit('tap',0);
 }else if(m.type===2){
   const j=streamHead(m,r);
   if(r.load[h]<m.total&&streamAt(m,j)-r.t<26&&r.b[h]!==catchAt(m,j,h)[0])return emit('tap',catchAt(m,j,h)[0]);
 }else if(r.t-r.input[h]>12){
   const i=suggestion(m,r,h);
   if(i>=0)return emit('tap',i);
 }
}
