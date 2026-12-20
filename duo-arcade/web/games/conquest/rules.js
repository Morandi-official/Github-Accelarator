// The numbered land areas, node markers, road bends and troop statistics come
// from the supplied SWF. Distances use its foreshortened isometric y axis.
import {levels,stats} from './library.js';
export const factions=['西境公国','赤色部落','冰原教团','不朽帝国'];
export const banners=['翡翠军团','赤焰铁骑','霜蓝工坊','紫夜亡军'];
export const perks=['壁垒','战鼓','商路','秘法','疾行','攻城'];
export const perksText=['新兵生命 +15%','全军伤害 +10%','每秒额外收入 2 金','法力恢复 +40%','行军速度 +15%','对城伤害 +25%'];
export const missions='兵临城下 烽火燎原 直捣腹地 意外的对手 西港风暴 远古宿敌 纷乱之战 帝国万岁 烽烟未熄 复仇 东征 腹背受敌 各个击破 富饶的北境 黑暗秘密 浴火重生 世界尽头 胜利余晖 是敌是友 新的瘟疫 光明与魔法 致命一击 合围 最终决战'.split(' ');
export const difficulty=['初征','协战','苦战'];
export const spells=['圣光庇护','烈焰冲锋','永冻风暴','亡灵之潮'];
export const spellTips=['全队治疗 · 短暂减伤','全军加速 · 提升伤害','冻结目标周围的敌军','吸取生命 · 召唤援兵'];
export const roles=['步兵','射手','骑兵','术士','攻城'];
export const structure=['路口','城镇','城堡','法师塔','宝箱','食人魔','建筑地块'];
export const jobs=['矿场','方尖碑','村落'];
export const tileName=n=>missions[n];
export const mapBook=n=>Math.floor(n/8);
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
const valid=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const dist=(x,y,a,b)=>Math.hypot(x-a,(y-b)*1.49);
const roadCache=[];
export function world(n){
 if(roadCache[n])return roadCache[n];
 const [nodes,edges]=levels[n],N=nodes.length;
 const forts=[],chests=[],guards=[],plots=[],owner=[],path=[],tod=[],d=[];
 for(let i=0;i<N;i++){
  const [, ,area,t,f]=nodes[i];
  if(t>0&&t<4){forts.push(i);owner[area]=i}
  if(t===4)chests.push(i);
  if(t===5)guards.push(i);
  if(t===6)plots.push(i);
  d.push(Array.from({length:N},(_,j)=>i===j?0:1e7));tod.push(Array(N).fill(-1));path.push([]);
 }
 for(const [i,j,...q] of edges){
  const bends=[nodes[i].slice(0,2)];
  for(let k=0;k<q.length;k+=2)bends.push([q[k],q[k+1]]);
  bends.push(nodes[j].slice(0,2));
  for(const [a,b] of [[i,j],[j,i]]){
   let run=0;const points=[];
   for(let k=0;k<bends.length;k++){
    const p=bends[k];
    if(k)run+=dist(...bends[k-1],...p);
    points.push([p[0],p[1],run]);
   }
   path[a][b]=points;tod[a][b]=b;d[a][b]=run;
   bends.reverse()
  }
 }
 for(let k=0;k<N;k++)for(let a=0;a<N;a++)for(let b=0;b<N;b++){
  if(d[a][b]>d[a][k]+d[k][b]+.001){d[a][b]=d[a][k]+d[k][b];tod[a][b]=tod[a][k]}
 }
 const start=forts.find(j=>nodes[j][4]===mapBook(n));
 if(start==null||forts.some(j=>d[start][j]>1e6))throw Error('Unreachable province '+n);
 return roadCache[n]={nodes,edges,forts,chests,guards,plots,owner,path,d,tod,start}
}
const rng=s=>((s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296);
const newPlayer=i=>({f:i?2:0,lead:i?1:0,lock:false,perk:[0,0,0,0,0,0],tier:[0,0,0,0,0],score:0,choice:-1,g:0,m:0,cd:0,base:-1,target:-1,kind:-1});
export function create(seed,host=0){
 return {v:2,seed:seed>>>0,host:host===1?1:0,n:0,first:0,rank:1,phase:0,t:0,tick:0,total:0,p:[newPlayer(0),newPlayer(1)],towns:[],army:[],cache:[],u:0,ev:[],id:0,won:0,stars:0,result:null}
}
function event(s,type,x,y,i=0,v=0){
 s.ev.push([++s.id,s.t,type,Math.round(x),Math.round(y),i,v]);
 if(s.ev.length>12)s.ev.shift()
}
export function unitData(f,k,t=0){const a=stats[f][k];return a[Math.min(t,a.length-1)]}
const focus=s=>s.n%8;
function fort(s,j){return s.towns.find(x=>x.j===j)}
function ours(s){return s.towns.filter(f=>f.a>=0)}
function nearest(s,j,arr){
 const d=world(s.n).d[j];
 return arr.reduce((v,f)=>!v||d[f.j]<d[v.j]?f:v,null)
}
function loadout(s,u){
 const t=u.o<0?0:s.p[u.o].tier[u.k];
 return unitData(u.f,u.k,t)
}
export function techCost(p,k){
 return 135+85*p.tier[k]
}
export function price(p,k){
 return Math.round(unitData(p.f,k)[9]*(p.lead===k?.83:1))
}
export function capacity(p){return 5+p.vill}
function weight(s,i){
 return s.army.reduce((v,u)=>v+(u.o===i?loadout(s,u)[10]:0),0)
}
function emit(s,o,f,k,j,target=j,champion=false){
 const g=world(s.n),[x,y]=g.nodes[j];
 const p=o>=0?s.p[o]:null;
 const tier=p?p.tier[k]:champion?1:0;
 const info=unitData(f,k,tier);
 let max=Math.round(info[1]*info[2]*(p?(1+.15*p.perk[0])*(k===p.lead?1.12:1):[.93,1.24,1.46][s.rank]*(1+.026*focus(s))*(champion?1.12:1)));
 if(o===-2)max=280+s.rank*65;
 const a={id:++s.u,o,f,k,tier,x,y,max,h:max,j,to:-1,run:0,d:target,hit:0,atk:0,go:0,face:x<400?1:-1,freeze:0,sharp:0,guard:0};
 s.army.push(a);return a
}
function begin(s){
 const w=world(s.n);
 s.phase=1;s.t=0;s.tick=0;s.ev=[];s.sites=[];s.army=[];s.cache=w.chests.map(()=>false);
 s.combo=0;s.noLand=0;s.fury=0;s.wave=0;s.waveAt=122;s.eclipse=305;
 s.towns=w.forts.map(j=>{
  const [x,y,area,type,owner]=w.nodes[j];
  let a=owner===mapBook(s.n)?0:-1;
  const f=a===0?s.p[0].f:owner;
  const max=Math.round([0,540,805,625][type]*(a===0?1.3:[1.05,1.45,1.77][s.rank])*(1+.051*focus(s)));
  return {j,x,y,a,f,type,area,h:max,max,hit:0,fire:0,level:0,mark:[-100,-100]}
 });
 s.sites=w.plots.map(j=>({j,b:-1}));
 const home=w.start;
 for(let i=0;i<2;i++){
  const p=s.p[i];
  Object.assign(p,{priorScore:p.score,g:145+15*p.perk[2]+(s.rank===0?45:0),m:55,cd:0,base:home,target:home,kind:-1,vill:0,mines:0,ob:0,used:0,lock:false,choice:-1,buff:0,miss:0});
  emit(s,i,p.f,p.lead,home)
 }
 for(const j of w.guards)emit(s,-2,3,0,j);
 const enemies=s.towns.filter(f=>f.a<0).sort((a,b)=>w.d[home][a.j]-w.d[home][b.j]);
 enemies.forEach((b,k)=>{
  if(!k||k%2===0||s.rank>=1)emit(s,-1,b.f,k%3===0?0:k%3,b.j,b.j,s.rank===2&&k===0)
 });
 for(let i=0;i<2;i++)s.p[i].used=weight(s,i)
}
function redirect(s,u,j){
 if(u.to>=0){
  const w=world(s.n);
  const road=w.path[u.j][u.to],len=road[road.length-1][2];
  if(u.run+w.d[u.j][j]+2<len-u.run+w.d[u.to][j]){
   [u.j,u.to]=[u.to,u.j];u.run=Math.max(0,len-u.run)
  }
 }
 u.d=j
}
function move(s,u,dt){
 const w=world(s.n);
 if(u.to<0&&u.j===u.d)return;
 if(u.to<0){u.to=w.tod[u.j][u.d];u.run=0}
 if(u.to<0)return;
 let rate=u.o===-2?21:loadout(s,u)[8]*(u.k===2?.84:.82);
 if(u.o>=0){const p=s.p[u.o];rate*=1+.15*p.perk[4]+(p.buff>0&&p.f===1?.35:0)}
 u.go=1;u.run+=rate*dt;
 const e=w.path[u.j][u.to],end=e[e.length-1];
 if(u.run>=end[2]){
  u.x=end[0];u.y=end[1];u.j=u.to;u.to=-1;u.run=0;return
 }
 for(let i=1;i<e.length;i++){
  const a=e[i-1],b=e[i];if(b[2]<u.run)continue;
  const f=(u.run-a[2])/Math.max(.001,b[2]-a[2]);
  const x=a[0]+f*(b[0]-a[0]);
  if(Math.abs(x-u.x)>.05)u.face=Math.sign(x-u.x);
  u.x=x;u.y=a[1]+f*(b[1]-a[1]);break
 }
}
function ability(s,i,t){
 const p=s.p[i],w=world(s.n),[x,y]=w.nodes[t];
 if(p.cd||p.m<60)return;
 p.cd=145;p.m-=60;p.buff=70;
 event(s,3,x,y,i,p.f);
 if(p.f===3&&p.used<capacity(p))emit(s,i,p.f,0,p.base,t);
 for(const u of s.army){
  if(u.o>=0){
   if(!p.f){u.h=Math.min(u.max,u.h+u.max*.48);u.guard=62}
   if(p.f===3)u.h=Math.min(u.max,u.h+u.max*.28)
  }else if(dist(x,y,u.x,u.y)<185){
   u.h-=[58,120,92,159][p.f];
   if(p.f===2)u.freeze=69
  }
 }
 for(const b of s.towns)if(b.a<0&&dist(x,y,b.x,b.y)<136)b.h=Math.max(1,b.h-[40,126,70,102][p.f]);
}
function prepare(s,i,a){
 const p=s.p[i];
 if(a.t==='lock'){p.lock=!!a.on;if(s.p.every(q=>q.lock)){s.first=s.n;begin(s)}return}
 if(p.lock)return;
 if(a.t==='faction'&&valid(a.f,4))p.f=a.f;
 if(a.t==='lead'&&valid(a.k,5))p.lead=a.k;
 if(i===s.host&&((a.t==='map'&&valid(a.n,24))||(a.t==='rank'&&valid(a.r,3)))){
  if(a.t==='map')s.n=a.n;else s.rank=a.r;
  s.p[1-i].lock=false
 }
}
export function input(s,i,a){
 if(s.result||!valid(i,2)||!a||typeof a!=='object'||Array.isArray(a))return;
 if(s.phase===0){prepare(s,i,a);return}
 const p=s.p[i],w=world(s.n),j=a.j,k=a.k;
 if(s.phase===2){
  if(a.t==='perk'&&valid(k,3)&&p.choice===-1){
   p.choice=s.opts[i][k];
   if(s.p.every(q=>q.choice>=0)){
    for(const q of s.p)q.perk[q.choice]++;
    s.n++;begin(s)
   }
  }
  return
 }
 if(s.phase!==1||p.miss>s.t)return;
 if(a.t==='select'&&(k===-1||valid(k,5))){p.kind=k;return}
 if(a.t==='train'&&valid(k,5)){
  const cost=price(p,k),b=fort(s,p.base);
  if(!b||b.a<0||p.g<cost||weight(s,i)+unitData(p.f,k)[10]>capacity(p))return;
  p.g-=cost;emit(s,i,p.f,k,p.base,p.target);p.used=weight(s,i);event(s,1,b.x,b.y,i,k)
 }else if(a.t==='command'&&valid(j,w.nodes.length)&&w.nodes[j][3]!==6&&w.d[w.start][j]<1e6&&(k===-1||valid(k,5))){
  p.target=j;p.kind=k;
  const b=fort(s,j);
  if(b?.a>=0)p.base=j;
  for(const u of s.army)if(u.o===i&&(k<0||u.k===k))redirect(s,u,j);
  event(s,0,...w.nodes[j].slice(0,2),i)
 }else if(a.t==='upgrade'&&valid(k,5)&&p.tier[k]+1<stats[p.f][k].length&&p.g>=techCost(p,k)){
  p.g-=techCost(p,k);p.tier[k]++;
  for(const u of s.army)if(u.o===i&&u.k===k){
   const prev=unitData(p.f,k,u.tier++),curr=unitData(p.f,k,u.tier);
   const q=curr[1]*curr[2]/(prev[1]*prev[2]);u.max=Math.round(u.max*q);u.h=Math.ceil(u.h*q)
  }
  const b=fort(s,p.base);if(b)event(s,7,b.x,b.y,i,k)
 }else if(a.t==='spell'&&valid(j,w.nodes.length)&&w.nodes[j][3]!==6&&p.base>=0){
  ability(s,i,j)
 }else if(a.t==='build'&&valid(k,3)&&valid(j,w.nodes.length)){
  const site=s.sites.find(x=>x.j===j);
  if(!site||site.b!==-1||fort(s,w.owner[w.nodes[j][2]])?.a<0||p.g<90)return;
  p.g-=90;site.b=k;event(s,7,...w.nodes[j].slice(0,2),i,k)
 }else if(a.t==='rampart'&&valid(j,w.nodes.length)){
  const b=fort(s,j);
  if(b?.a>=0&&p.g>=120&&b.level<2){p.g-=120;b.level++;b.max+=200;b.h=Math.min(b.max,b.h+450);event(s,7,b.x,b.y,i,3)}
 }
}

function computer(s){
 const w=world(s.n),ally=ours(s),enemy=s.towns.filter(f=>f.a<0);
 if(!enemy.length||!ally.length)return;
 const wave=s.wave++;
 const defenders=s.army.filter(a=>a.o===-1);
 const attacked=enemy.filter(f=>s.army.some(u=>u.o>=0&&u.d===f.j));
 const fortify=attacked.length&&wave%3===1;
 const weakest=ally.slice().sort((a,b)=>a.h-b.h)[0];
 const origin=fortify?attacked[0]:nearest(s,weakest.j,enemy);
 const target=fortify?origin:wave%3===2?weakest:nearest(s,origin.j,ally);
 const limit=5+2*s.rank+Math.floor(focus(s)/2);
 const count=1+(wave%3===2&&s.rank?1:0)+(wave%4===3&&s.rank===2?1:0);
 for(let j=0;j<count&&j+defenders.length<limit;j++){
  const src=j&&enemy.length>1?enemy[(wave+j)%enemy.length]:origin;
  const dest=j&&ally.length>1?ally[(wave+j)%ally.length]:target;
  const k=[0,1,2,0,3,1,4,2][(wave+j+focus(s))%8];
  emit(s,-1,src.f,k,src.j,dest.j,(wave+s.rank+focus(s))%5===4)
 }
 for(const a of defenders){
  if(a.to<0&&a.d===a.j&&(wave%3===2||!fort(s,a.j)||fort(s,a.j)?.a>=0))redirect(s,a,target.j)
 }
 s.waveAt=s.t+Math.max(106,[268,202,175][s.rank]-6*focus(s)-Math.floor(s.t/200));
 event(s,6,origin.x,origin.y,-1,target.j)
}
function attack(s,u){
 u.go=0;u.hit=Math.max(0,u.hit-1);u.atk=Math.max(0,u.atk-1);
 u.guard=Math.max(0,u.guard-1);
 if(u.freeze>0){u.freeze--;return}
 const neutral=u.o===-2,good=u.o>=0,p=s.p[u.o],info=unitData(u.f,u.k,u.tier);
 const range=neutral?48:info[6]?Math.min(156,info[6]):u.k===2?44:37;
 let near=null,closest=Infinity;
 for(const v of s.army){
  if(v.h<=0||(v.o>=0)===good)continue;
  const r=dist(v.x,v.y,u.x,u.y);
  if(v.o===-2&&r>50&&u.d!==v.j)continue;
  if(r<=range&&r<closest){near=v;closest=r}
 }
 let wall=null;
 if(!neutral&&(!near||u.k===4)){
  for(const b of s.towns)if((b.a>=0)!==good){
   const r=dist(b.x,b.y,u.x,u.y);
   if(r<=range+13&&(u.d===b.j||r<54||u.j===b.j)){wall=b;break}
  }
 }
 const victim=wall||near;
 if(!victim){if(!neutral)move(s,u,.1);return}
 u.face=victim.x>=u.x?1:-1;
 if(u.hit)return;
 const rage=good&&p.f===1&&p.buff>0;
 const strikes=(info[3]+info[4])*.5*info[2];
 let dmg=neutral?40:strikes*(.8+.4*rng(s))*.72*(.57+.43*u.h/u.max);
 if(good)dmg*=1+.10*p.perk[1]+(u.k===p.lead?.12:0)+(rage?.55:0);
 else dmg*=[.85,1.12,1.3][s.rank]*(1+.021*focus(s));
 u.hit=neutral?13:Math.round(info[5]*.54);u.atk=5;
 if(wall){
  dmg*=u.k===4?2.15:u.k===3?.83:1;
  if(good){
   wall.mark[u.o]=s.t;
   if(s.t-wall.mark[1-u.o]<=23){
    dmg*=1.29;
    if(!s.combo)event(s,5,wall.x,wall.y,u.o);
    s.combo=28
   }
   dmg*=1+.25*p.perk[5]
  }
  if(good&&s.rank>0&&wall.a<0){
   // City ward. Both colors maintain a breach. Siege engines ignore it.
   const breach=s.t-wall.mark[1-u.o]<=23;
   if(!breach&&u.k!==4)dmg*=s.rank===2?.48:.68;
   if(!wall.rallied&&wall.h-dmg<wall.max*.55){
    wall.rallied=true;
    if(s.army.filter(a=>a.o===-1).length<11){
     emit(s,-1,wall.f,[1,0,3][wall.type-1],wall.j,wall.j,s.rank===2);
     event(s,6,wall.x,wall.y,-1,wall.j)
    }
   }
  }
  wall.h-=dmg;
  if(wall.h<=0){
   wall.a=good?u.o:-1;wall.f=u.f;wall.rallied=false;wall.h=Math.round(wall.max*.64);
   wall.mark=[-100,-100];
   event(s,2,wall.x,wall.y,u.o);
   if(good){p.score+=200;for(const a of s.p){a.g+=64;a.m=Math.min(120,a.m+14)}}
   for(const a of s.p)if(a.base===wall.j&&wall.a<0)a.base=ours(s)[0]?.j??-1;
   if(good)for(const a of s.p)if(a.base<0)a.base=wall.j;
  }
 }else{
  if(near.guard)dmg*=.58;
  if(info[6]&&closest<43)dmg*=.67;
  if(!neutral&&u.k===2&&near.k===1)dmg*=1.36;
  if(good&&u.f===2&&u.k===3&&rng(s)<.26)near.freeze=9;
  if(good&&u.f===0&&u.k===3)for(const v of s.army)if(v.o>=0&&dist(u.x,u.y,v.x,v.y)<115)v.h=Math.min(v.max,v.h+7);
  if(good&&u.f===3)u.h=Math.min(u.max,u.h+dmg*.13);
  if(u.k===4&&info[6])for(const v of s.army)if((v.o>=0)!==good&&v!==near&&dist(v.x,v.y,near.x,near.y)<56)v.h-=dmg*.45;
  near.h-=dmg;
  if(good&&near.h<=0){p.score+=30;p.g+=near.o===-2?80:22}
 }
 u.aim=[Math.round(victim.x),Math.round(victim.y)]
}
function finish(s,victory){
 s.result={winner:victory?'both':'loss',score:s.p.map(p=>p.score),text:victory?'战役凯旋 · 收复 '+s.won+' 个战区 · '+s.stars+' 星':'联军失守 · '+missions[s.n]+' · 已完成 '+s.won+' 战'}
}
function advance(s){
 const gain=s.t<900?3:s.t<1650?2:1;s.reward=gain;
 s.stars+=gain;s.won++;s.phase=2;s.breakAt=s.total;
 if(focus(s)===7){finish(s,true);return}
 s.opts=s.p.map((p,i)=>{
  const order=[0,1,2,3,4,5],a=[];
  for(let k=0;k<3;k++)a.push(order.splice(Math.floor(rng(s)*order.length),1)[0]);
  return a
 })
}
function pulse(s){
 const w=world(s.n);s.t++;s.combo=Math.max(0,s.combo-1);
 if(s.t>=s.waveAt)computer(s);
 if(s.t>=s.eclipse&&s.rank>0){
  const citadels=s.towns.filter(b=>b.a<0);
  let target=citadels.find(b=>b.h<b.max*.9);
  if(target){
   for(const u of s.army)if(u.o>=0&&dist(u.x,u.y,target.x,target.y)<135){u.h-=s.rank===2?55:32;u.freeze=8}
   event(s,3,target.x,target.y,-1,target.f)
  }
  s.eclipse=s.t+(s.rank===2?201:288)
 }
 for(const j of w.chests){
  const l=w.chests.indexOf(j);if(s.cache[l])continue;
  const [x,y]=w.nodes[j];
  if(s.army.some(u=>u.o===-2&&u.h>0&&dist(u.x,u.y,x,y)<86))continue;
  const a=s.army.find(u=>u.o>=0&&dist(u.x,u.y,x,y)<25);
  if(a){s.cache[l]=true;for(const p of s.p){p.g+=85;p.m=Math.min(120,p.m+28)}event(s,4,x,y,a.o)}
 }
 for(const b of s.towns){
  if(b.fire>0){b.fire--;continue}
  const foe=s.army.find(u=>u.h>0&&u.o!==-2&&(u.o>=0)!==(b.a>=0)&&dist(b.x,b.y,u.x,u.y)<[0,67,83,142][b.type]+9*b.level);
  if(foe){
   b.fire=12;foe.h-=([0,6,12,17][b.type]+b.level*7)*(foe.guard?.7:1);
   b.aim=[Math.round(foe.x),Math.round(foe.y)]
  }else if(s.t%10===0)b.h=Math.min(b.max,b.h+4+b.level*2)
 }
 for(const u of s.army)if(u.h>0)attack(s,u);
 for(let n=s.army.length-1;n>=0;n--){
  const a=s.army[n];if(a.h>0)continue;
  event(s,8,a.x,a.y,a.o,a.f*5+a.k);
  s.army.splice(n,1)
 }
 const home=ours(s);
 if(home.length===s.towns.length){advance(s);return}
 s.noLand=home.length?0:s.noLand+1;
 if(s.noLand>=155||s.t>4500){finish(s,false);return}
 for(let i=0;i<2;i++){
  const p=s.p[i];p.cd=Math.max(0,p.cd-1);p.buff=Math.max(0,p.buff-1);
  p.used=weight(s,i);
  if(s.t%10===0){
   const plots=[0,0,0];
   for(const q of s.sites)if(q.b>=0&&fort(s,w.owner[w.nodes[q.j][2]])?.a>=0)plots[q.b]++;
   [p.mines,p.ob,p.vill]=plots;
   p.g=Math.min(999,p.g+3+2*plots[0]+home.length+2*p.perk[2]+(s.rank===0?2:0));
   p.m=Math.min(120,p.m+2+plots[1]+Math.floor(1.5*p.perk[3])+home.filter(z=>z.type===3).length);
   for(const a of s.army)if(a.o===i&&a.j===a.d&&a.to<0&&fort(s,a.j)?.a>=0)a.h=Math.min(a.max,a.h+11)
  }
 }
}
export function step(s){
 if(s.result)return;
 s.total++;if(s.phase===1&&++s.tick%3===0)pulse(s)
}
export function bot(s,i){
 if(s.result)return null;
 const p=s.p[i];
 if(s.phase===0)return p.lock||s.total<25?null:{t:'lock',on:true};
 if(s.phase===2)return p.choice===-1&&s.total-s.breakAt>60?{t:'perk',k:0}:null;
 if(s.tick%18)return null;
 const w=world(s.n),mine=s.army.filter(u=>u.o===i);
 const enemies=s.towns.filter(b=>b.a<0);
 if(!enemies.length)return null;
 const j=p.base<0?w.start:p.base;
 const prior=fort(s,s.p[1-i].target);
 const target=prior?.a<0?prior:nearest(s,j,enemies);
 const defend=s.towns.find(b=>b.a>=0&&b.h<b.max*.41&&s.army.some(u=>u.o===-1&&dist(u.x,u.y,b.x,b.y)<78));
 const dest=defend&&i===1&&mine.length>=2?defend:target;
 if(p.target!==dest.j||mine.some(u=>u.d!==dest.j))return {t:'command',j:dest.j,k:-1};
 if(p.m>=60&&!p.cd&&mine.some(u=>u.atk||u.hit))return {t:'spell',j:dest.j};
 if(p.base>=0&&p.used<capacity(p)){
   const k=[0,1,2,4,3,0][mine.length%6];
   for(const key of [k,p.lead,1,0])if(price(p,key)<=p.g&&unitData(p.f,key)[10]<=capacity(p)-p.used)return {t:'train',k:key}
 }
 if(p.g>=150){
  for(const k of [p.lead,0,1,2,4,3])if(p.g>=techCost(p,k)&&p.tier[k]+1<stats[p.f][k].length)return {t:'upgrade',k}
  const z=s.sites.find(b=>b.b===-1&&fort(s,w.owner[w.nodes[b.j][2]])?.a>=0);
  if(z)return {t:'build',k:2,j:z.j}
 }
 return null
}
export function view(s){
 return {n:s.n,host:s.host,rank:s.rank,phase:s.phase,p:s.p.map(p=>({...p,tier:[...p.tier],perk:[...p.perk]})),won:s.won,t:s.t,combo:s.combo,noLand:s.noLand,
  waveAt:s.waveAt,stars:s.stars,reward:s.reward,opts:s.opts,
  units:s.army.map(a=>[a.id,a.o,a.f,a.k,a.tier,Math.round(a.x*2)/2,Math.round(a.y*2)/2,Math.max(0,Math.ceil(100*a.h/a.max)),a.go,a.atk,a.face,a.freeze,a.guard,a.d,a.aim?.[0]||0,a.aim?.[1]||0]),
  towns:s.towns.map(b=>({j:b.j,a:b.a,f:b.f,h:Math.ceil(b.h),max:b.max,level:b.level,breached:b.a<0&&s.rank>0&&b.mark.every(t=>s.t-t<=23),fire:b.fire,aim:b.aim})),sites:s.sites?.map(a=>({...a})),cache:s.cache.slice(),ev:s.ev.slice(),result:s.result}
}
export function save(s){
 if(s.result||s.phase===0)return null;
 // A checkpoint restores the start of this battle, not a losing siege.
 return {v:2,n:s.n,seed:s.seed,first:s.first,rank:s.rank,won:s.won-(s.phase===2?1:0),stars:s.stars-(s.phase===2?s.reward:0),
  p:s.p.map(q=>({lead:q.lead,f:q.f,perk:[...q.perk],tier:[...q.tier],score:s.phase===2?q.score:q.priorScore})),opts:s.phase===2?s.opts:null,chosen:s.phase===2?s.p.map(q=>q.choice):null,reward:s.reward||0}
}
export function restore(a){
 if(!a||a.v!==2||!valid(a.n,24)||!valid(a.rank,3)||!valid(a.first,a.n+1)||!valid(a.stars,25)||!valid(a.won,9)||!valid(a.seed,4294967296)||!Array.isArray(a.p)||a.p.length!==2)return null;
 const s=create(a.seed);s.n=a.n;s.rank=a.rank;s.first=a.first;s.stars=a.stars;s.won=a.won;
 for(let i=0;i<2;i++){
  const v=a.p[i];
  if(!v||!valid(v.f,4)||!valid(v.lead,5)||!valid(v.score,1e6)||!Array.isArray(v.tier)||v.tier.length!==5||v.tier.some((t,k)=>!valid(t,stats[v.f][k].length))||!Array.isArray(v.perk)||v.perk.length!==6||v.perk.some(t=>!valid(t,9)))return null;
  Object.assign(s.p[i],{f:v.f,lead:v.lead,score:v.score,tier:v.tier.slice(),perk:v.perk.slice()})
 }
 begin(s);
 if(a.opts){
  if(!Array.isArray(a.opts)||a.opts.length!==2||a.opts.some(x=>!Array.isArray(x)||x.length!==3||x.some(n=>!valid(n,6)))||!Array.isArray(a.chosen)||a.chosen.length!==2||a.chosen.some(n=>n!==-1&&!valid(n,6))||!valid(a.reward,4))return null;
  s.phase=2;s.won++;s.stars+=a.reward;s.reward=a.reward;s.breakAt=0;s.opts=a.opts;s.p.forEach((p,i)=>p.choice=a.chosen[i])
 }
 return s
}
export function saveLabel(s){return '战役 '+(mapBook(s.n)+1)+' · '+(s.n%8+1)+'/8 · '+missions[s.n]+(s.phase===2?' · 挑选敕令':' · 关首')}
