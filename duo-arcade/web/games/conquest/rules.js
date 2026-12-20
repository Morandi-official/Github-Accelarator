// The numbered land areas, node markers, road bends and troop statistics come
// from the supplied SWF. Distances use its foreshortened isometric y axis.
import {levels,stats} from './library.js';
import {valid,book,factions,missions,rank,available,profile,checked,xp,free,blank,ink,canBuy,buy,bonuses,badge,victory,unlocked,completed} from './campaign.js';
import {garrisons,rewardXP,magic} from './original.js';
export const mapBook=book;
export const roles=['步兵','弓兵','骑兵','法师','攻城'];
export const jobs=['矿井','方尖碑','农场'];
export const structure=['道路','城镇','城堡','魔法塔','宝箱','食人魔','空地'];
export const trains=[[],[0,1],[0,1,2,4],[0,3]];
export const spellNames=['领主审判','神圣战旗','英雄战旗','神明降临','召唤石虫','破土重生','嗜血战旗','天崩地裂','寒冰爆裂','寒霜附魔','解放战旗','大转化术','恐惧','亡灵复生','亵渎战旗','墓穴召唤'];
export const spellHints=['打击选中区域的敌军','治疗并复活附近的士兵','附近部队进入英雄状态','召唤领主化身参战','石虫连续袭击指定区域','召唤一队长生军','强化附近友军的攻击','陨石轰击敌军和要塞','冻结目标区域内的敌军','友军打出最高伤害并冻结敌人','保护友军免受负面法术影响','转化半数敌兵，获得金币和魔法'];
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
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
function event(s,type,x,y,i=0,v=0){
 s.ev.push([++s.id,s.t,type,Math.round(x),Math.round(y),i,v]);
 if(s.ev.length>12)s.ev.shift()
}
export function unitData(f,k,t=0){const a=stats[f][k];return a[Math.min(t,a.length-1)]}
function fort(s,j){return s.towns.find(x=>x.j===j)}
function ours(s){return s.towns.filter(f=>f.a>=0)}
function nearest(s,j,arr){
 const d=world(s.n).d[j];
 return arr.reduce((v,f)=>!v||d[f.j]<d[v.j]?f:v,null)
}

const spellKeys=[9,5,14,0,20,25,17,0,29,34,36,0,41,42,43,0];
const zero=n=>Array(n).fill(0);
const tech=b=>[b[0],b[2],b[1],b[4],b[3]];
const factionOf=u=>u.o>=0?4:u.o===-2?5:u.f;
const enemy=(a,b)=>factionOf(a)!==factionOf(b)&&!(a.o<0&&b.o<0&&(a.o===-2||b.o===-2));
const team=b=>b.a>=0?4:b.f;
const distTo=(a,b)=>dist(a.x,a.y,b.x,b.y);
const clampTier=(f,k,t)=>Math.min(t,stats[f][k].length-1);
const totalCharge=p=>Math.round(200*(100+p.b[12])/100);
export const price=(p,k)=>Math.round(unitData(p.f,k,p.tier[k])[9]*(p.f===1&&(k===0&&p.tier[k]||k===2&&p.tier[k]===2)?1+p.b[28]/100:1));
export const siteCost=(p,k)=>k===2?150:Math.round((k===0?100:150)*(1+p.b[31]/100));
export const cost=(p,k)=>Math.round(magic[4*p.f+k][1]*(1+p.b[35]/100));
export const allowed=(p,k)=>k===3?p.towers>0:p.b[spellKeys[4*p.f+k]]>0;
export const score=t=>100000*Math.floor(12000/Math.max(1,t));
function lord(f){
 return {f,lock:false,score:0,base:-1,target:-1,kind:-1,g:0,m:0,charge:0,limit:200,cap:0,used:0,
  b:zero(44),tier:zero(5),counts:zero(12),towers:0,income:0,mana:0}
}
export function create(seed,host=0){
 return {v:3,seed:seed>>>0,host:host===1?1:0,n:0,phase:0,t:0,tick:0,total:0,p:[lord(0),lord(0)],h:profile(),seen:false,
  towns:[],army:[],cache:[],sites:[],u:0,ev:[],id:0,auras:[],won:0,stars:0,result:null}
}
function metric(s,i,k,amount=1,absolute=false){
 if(i<0)return;
 const a=s.p[i].counts;
 a[k]=absolute?Math.max(a[k],amount):a[k]+amount;
 badge(s,i,k+10,a[k])
}
function pay(s,i,p,g){p.g+=g;metric(s,i,9,g)}
function leader(s,u){return u.o>=0?s.p[u.o]:s.cpu[u.f]}
function info(u){return unitData(u.f,u.k,u.tier)}
function spawn(s,o,p,k,j,to=j,special=0){
 const [x,y]=world(s.n).nodes[j],f=p.f,tier=clampTier(f,k,special===1?1:p.tier[k]),data=unitData(f,k,tier);
 const count=(f===1&&k===0&&tier? p.b[23]:0)+data[2];
 const hp=o===-2?380:special===2?720:Math.round(count*data[1]*(1+(k===0?p.b[16]:k===2?p.b[39]:0)/100));
 const a={id:++s.u,o,f,k,tier,x,y,count,max:hp,h:hp,j,to:-1,run:0,d:to,hit:0,atk:0,go:0,face:x<400?1:-1,dy:0,freeze:0,protect:0,
  morale:50+p.b[15],hero:0,rage:0,fear:0,frost:0,poison:0,poisonHit:0,travel:0,xp:0,veteran:0,special,life:special===2?300:0,repair:0};
 s.army.push(a);return a
}
function resources(s,i,p,gain=false){
 let gold=0,mana=0,cap=0,magic=0,count=0,used=0;
 const belong=b=>i>=0?b.a>=0:b.a<0&&b.f===p.f;
 const plots=[0,0,0],w=world(s.n);
 for(const b of s.towns){
  if(!belong(b)||b.rebuild)continue;
  const add=b.type===3?p.b[38]:0;
  cap+=(b.type===2?2:1)+add;
  gold+=[0,2,3,0][b.type]+add;mana+=b.type-1+add;
  if(b.type===3)magic++
 }
 if(s.tutorial&&s.n===0){
  mana=0;
  if(s.lesson===1){
   cap=i>=0?1:2;
   gold=i>=0&&p.counts[3]&&!s.army.some(u=>u.o===i)?2:0
  }
 }
 if(i>=0&&s.tutorial&&s.n===1){
  // The tutorial castle has no supply or mana until the first ogre fight.
  if(s.lesson)cap=Math.max(0,cap-2);
  if(s.lesson===2||s.lesson===3)mana=0
 }
 if(i>=0&&s.n===1&&s.tutorial)magic++;
 for(const a of s.sites){
  if(a.b<0||!belong(fort(s,w.owner[w.nodes[a.j][2]])))continue;
  plots[a.b]++
 }
 cap+=plots[2];gold+=plots[0];mana+=plots[1];
 for(const u of s.army)if(u.o===i&&(i>=0||u.f===p.f)){
  if(!u.special)used+=info(u)[10];count++
 }
 p.used=used;p.cap=cap;p.towers=magic;p.limit=totalCharge(p);
 p.income=count&&gold?Math.max(1,Math.round(gold*(.8-Math.min(count,10)/10))):gold;
 p.mana=mana;
 if(!magic)p.charge=0;
 if(gain){
  pay(s,i,p,p.income);p.m+=mana;p.charge=Math.min(p.limit,p.charge+magic)
 }
 if(i>=0){metric(s,i,0,plots[2],true);metric(s,i,1,plots[0],true);metric(s,i,2,plots[1],true);metric(s,i,10,count,true)}
}
function start(s){
 const w=world(s.n),c=book(s.n);
 Object.assign(s,{phase:1,t:0,tick:0,ev:[],army:[],auras:[],cache:w.chests.map(()=>false),tutorial:s.n<2&&!s.h.best[s.n],
  sites:w.plots.map(j=>({j,b:-1})),grade:0,seen:true,legacy:false,lesson:0,duel:0,charged:false});
 if(s.tutorial)s.lesson=s.n+1;
 for(let i=0;i<2;i++){
  const f=s.p[i].f,b=bonuses(f,ink(s,i)),p=lord(f);s.p[i]=p;
  Object.assign(p,{b,tier:tech(b),base:w.start,target:w.start,g:s.lesson===1?100:250+b[8],m:s.lesson?0:100});
 }
 s.cpu=[0,1,2,3].map(f=>{
  const b=Object.assign(zero(44),garrisons[s.n][f]||{});
  return Object.assign(lord(f),{b,tier:tech(b),g:100,m:50})
 });
 s.towns=w.forts.map(j=>{
  const [x,y,,type,f]=w.nodes[j],ally=f===c;
  const bonus=ally?Math.max(...s.p.map(p=>p.b[11])):0;
  const max=Math.round((type===2?1000:500)*(1+bonus/100));
  return {j,x,y,type,a:ally?0:-1,f:ally?s.p[0].f:f,h:max,max,basic:max,level:0,rebuild:0,fire:0}
 });
 for(const j of w.guards)spawn(s,-2,s.cpu[3],0,j);
 if(s.lesson===1){
  for(const b of s.towns)if(b.a<0){
   const enemy=spawn(s,-1,s.cpu[b.f],0,b.j);
   if(b.type===1)s.duel=enemy.id
  }
  s.cpu[3].g=s.cpu[3].m=0
 }else if(s.lesson===2){
  const lots=s.sites.filter(v=>fort(s,w.owner[w.nodes[v.j][2]]).a<0);
  lots[0].b=2;lots[1].b=0;s.cpu[1].g=0;
  for(const b of s.towns)if(b.a<0)for(const k of b.type===3?[0]:[0,0,1])spawn(s,-1,s.cpu[b.f],k,b.j)
 }
 for(let i=0;i<2;i++)resources(s,i,s.p[i])
}
function recruit(s,i,p,b,k){
 if(!b||b.rebuild||!trains[b.type].includes(k)||p.g<price(p,k)||p.used+unitData(p.f,k,p.tier[k])[10]>p.cap||s.army.length>=84)return false;
 if(i>=0&&s.tutorial&&s.n===0){
  if(k>(s.lesson===1?0:1))return false;
  if(s.lesson===1&&!s.p.some(q=>q.counts[3])){
   const enemy=s.army.find(u=>u.id===s.duel);
   if(enemy)redirect(s,enemy,3)
  }
 }
 p.g-=price(p,k);spawn(s,i,p,k,b.j);
 metric(s,i,3);resources(s,i,p);event(s,1,b.x,b.y,i,k);return true
}
function hero(s,u){
 if(!u.hero)metric(s,u.o,8);
 u.hero=100;u.fear=0
}
function spell(s,i,p,k,x,y){
 if(!allowed(p,k)||s.tutorial&&s.n===0||s.lesson===1||s.lesson===2||s.lesson===3)return false;
 if(k===3){if(p.charge<p.limit)return false;p.charge=0;metric(s,i,5)}
 else{if(p.m<cost(p,k))return false;p.m-=cost(p,k)}
 const code=p.f*4+k,[type,,radius,power,time]=magic[code],w=world(s.n);
 const all=s.army.filter(u=>u.o!==-2),side=i>=0?4:p.f;
 const target=w.nodes.reduce((j,[a,b,,t],l)=>t!==6&&w.d[w.start][l]<1e6&&dist(a,b,x,y)<dist(...w.nodes[j].slice(0,2),x,y)?l:j,w.start);
 const at=u=>dist(x,y,u.x,u.y)<=radius;
 const victims=all.filter(u=>factionOf(u)!==side&&!u.protect);
 event(s,3,x,y,i,code);
 if(type===1){
  metric(s,i,4);
  if(s.auras.length>=32)s.auras.shift();
  s.auras.push({side,code,x,y,ttl:Math.round(time*10*(1+p.b[6]/100)),radius,power})
 }
 if(code===0)for(const u of victims.filter(at))u.h-=power*u.count*(1+p.b[10]/100);
 if(code===3)spawn(s,i,p,0,target,target,2);
 if(code===4)s.auras.push({side,code,x,y,ttl:100+p.b[21]*10,radius,power});
 if(code===5||code===13)spawn(s,i,p,code===13&&rng(s)<.5?1:0,target,target,1);
 if(code===7){
  for(const u of victims)u.h-=u.count*power;
  for(const b of s.towns)if(team(b)!==side)b.h=Math.max(1,b.h-10*power)
 }
 if(code===8)for(const u of victims.filter(at))u.freeze=(time+p.b[30])*10;
 if(code===9)for(const u of all)if(factionOf(u)===side&&at(u))u.frost=time*10;
 if(code===11)for(const u of victims){
  const n=Math.floor(u.h/u.max*u.count/2);u.h-=n*u.max/u.count;
  pay(s,i,p,n*power);p.m+=n*power
 }
 if(code===12)for(const u of victims.filter(at)){u.hero=0;u.fear=100}
 if(code===15)for(const u of victims.slice(0,1+Math.floor(rng(s)*3)))u.h=0;
 return true
}
function magicTick(s){
 for(const a of s.auras){
  const {x,y,code,radius,power,side}=a;
  for(const u of s.army){
   if(u.o===-2||dist(u.x,u.y,x,y)>radius)continue;
   if(code===4&&side!==factionOf(u)&&a.ttl%10===0&&!u.protect)u.h-=power;
   if(side!==factionOf(u))continue;
   if((code===1||code===14)&&a.ttl%10===0)u.h=Math.min(u.max,u.h+power*u.count);
   if(code===2)hero(s,u);
   if(code===6)u.rage=4;
   if(code===10){u.protect=4;u.fear=u.poison=u.freeze=0}
  }
  a.ttl--
 }
 s.auras=s.auras.filter(a=>a.ttl>0)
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
 const p=leader(s,u);
 const rate=info(u)[8]*(1+(p.b[19]+(u.k===4?p.b[27]:0))/100);
 u.travel+=rate*dt;
 u.go=1;u.run+=rate*dt;
 const e=w.path[u.j][u.to],end=e[e.length-1];
 if(u.run>=end[2]){
  u.x=end[0];u.y=end[1];u.j=u.to;u.to=-1;u.run=0;return
 }
 for(let i=1;i<e.length;i++){
  const a=e[i-1],b=e[i];if(b[2]<u.run)continue;
  const f=(u.run-a[2])/Math.max(.001,b[2]-a[2]);
  const x=a[0]+f*(b[0]-a[0]);
  u.dy=Math.abs(b[1]-a[1])>Math.abs(b[0]-a[0])*.65?Math.sign(b[1]-a[1]):0;
  if(Math.abs(x-u.x)>.05)u.face=Math.sign(x-u.x);
  u.x=x;u.y=a[1]+f*(b[1]-a[1]);break
 }
}

function prepare(s,i,a){
 const p=s.p[i],k=a.k;
 if(a.t==='lock'){
  p.lock=!!a.on;
  if(s.p.every(q=>q.lock))start(s);
  return
 }
 if(p.lock)return;
 if(a.t==='map'&&s.host===i&&unlocked(s.h,a.n)){
  s.n=a.n;s.p[1-i].lock=false
 }
 if(a.t==='faction'&&valid(a.f,3))p.f=a.f;
 if(a.t==='edict')buy(s,i,k);
 if(a.t==='reset')s.h.record[book(s.n)][i][p.f]=blank();
}
function next(s){
 const won=s.grade>0;
 s.n=s.next;s.phase=0;s.ev=[];s.auras=[];s.sites=[];s.army=[];s.towns=[];s.cache=[];s.tick=s.t=0;s.lesson=0;
 for(const p of s.p)p.lock=false;
 if(won)s.after=true
}
export function input(s,i,a){
 if(!valid(i,2)||s.result||!a||typeof a!=='object'||Array.isArray(a))return;
 if(!s.phase){prepare(s,i,a);return}
 const p=s.p[i],{j,k}=a,w=world(s.n);
 if(s.phase===2){
  if(a.t==='continue'){
   p.lock=true;
   if(s.p.every(q=>q.lock)){
    if(s.grade&&s.n%8===7)s.result={winner:'both',score:s.p.map(x=>x.score),text:'战役凯旋 · '+completed(s.h,book(s.n))+' 关 · '+s.h.best.slice(s.n-7,s.n+1).filter(t=>t&&t<2400).length+' 枚金章'};
    else next(s)
   }
  }
  return
 }
 if(a.t==='spell'&&valid(k,4)&&valid(a.x,801)&&valid(a.y,601)){spell(s,i,p,k,a.x,a.y);return}
 const mine=id=>id===-1||s.army.some(u=>u.o===i&&u.id===id);
 if(a.t==='select'&&mine(k)){p.kind=k;return}
 if(!valid(j,w.nodes.length))return;
 const b=fort(s,j);
 if(a.t==='base'&&b?.a>=0&&!b.rebuild){p.base=j;return}
 if(a.t==='train'&&valid(k,5)&&b?.a>=0){
  if(recruit(s,i,p,b,k))p.base=j
 }
 if(a.t==='command'&&w.nodes[j][3]!==6&&w.d[w.start][j]<1e6&&mine(k)){
  for(const u of s.army)if(u.o===i&&(k===-1||u.id===k))redirect(s,u,j);
  p.kind=k;p.target=j;event(s,0,...w.nodes[j].slice(0,2),i)
 }
 if(a.t==='build'&&valid(k,3)){
  const site=s.sites.find(q=>q.j===j),bill=siteCost(p,k);
  if(!site||site.b!==-1||!(fort(s,w.owner[w.nodes[j][2]])?.a>=0)||p.g<bill||s.lesson===2&&k!==2)return;
  p.g-=bill;site.b=k;if(s.lesson===2)s.lesson=3;
  for(let m=0;m<2;m++)resources(s,m,s.p[m]);
  event(s,7,...w.nodes[j].slice(0,2),i,k)
 }
 if(a.t==='rampart'&&b?.a>=0&&!b.rebuild&&b.level<2){
  const bill=1000*(b.level+1);if(p.g<bill)return;
  p.g-=bill;b.level++;b.max+=b.basic/2;b.h+=b.basic/2;event(s,7,b.x,b.y,i,3)
 }
}
function capture(s,b,u){
 const i=u.o,p=leader(s,u);
 b.a=i;b.f=u.f;b.level=0;b.rebuild=1;b.damageAt=-999;redirect(s,u,b.j);
 const health=b.type===2?1000:500;
 b.basic=b.max=Math.round(health*(1+(i<0?0:Math.max(...s.p.map(q=>q.b[11])))/100));b.h=1;
 if(i>=0){p.score+=200;metric(s,i,11);pay(s,i,p,p.b[22])}
 if(i>=0&&b.type===3&&s.tutorial&&s.n===1&&!s.charged){
  s.charged=true;for(const p of s.p)p.charge=p.limit
 }
 event(s,2,b.x,b.y,i);
 for(const a of s.p)if(a.base===b.j&&i<0)a.base=ours(s)[0]?.j??-1;
 if(i>=0)for(const a of s.p)if(a.base<0)a.base=b.j
}
function fight(s,u){
 const p=leader(s,u),data=info(u),neutral=u.o===-2;
 u.go=u.repair=u.dy=0;
 for(const key of ['hit','atk','hero','fear','frost','rage','poison','protect'])if(u[key])u[key]--;
 if(u.life&&!--u.life){u.h=0;return}
 if(s.t%10===0){
  if(u.poison)u.h-=u.poisonHit;
  if(u.f===2&&u.k===1&&u.tier===2)u.h=Math.min(u.max,u.h+u.max*p.b[40]/100);
  if(!u.hit)u.morale+=Math.sign(50-u.morale)
 }
 if(u.h<=0||u.freeze>0){if(u.freeze)u.freeze--;return}
 let near=null,gap=Infinity;
 const range=neutral?52:data[6]||38;
 for(const v of s.army){
  if(v.h<=0||!enemy(u,v))continue;
  const r=distTo(u,v);
  if(v.o===-2&&r>55&&u.d!==v.j)continue;
  if(r<=range&&r<gap){near=v;gap=r}
 }
 let wall=null;
 if(!neutral&&(!near||u.k===4))for(const b of s.towns){
  if(team(b)===factionOf(u))continue;
  const r=distTo(u,b);
  if((u.d===b.j||r<50)&&r<=range+14){wall=b;break}
 }
 const target=wall||near;
 if(!target){
  if(!neutral){
   if(u.j!==u.d||u.to>=0){move(s,u,.1);return}
   const b=fort(s,u.j);
   if(b&&team(b)===factionOf(u)&&s.t%5===0&&s.t-(b.damageAt??-90)>18){
    if(b.h<b.max){
     u.repair=1;b.h=Math.min(b.max,b.h+u.count*(Math.floor(data[1]/4)+1));
     if(b.h>=b.max&&b.rebuild){b.rebuild=0;event(s,7,b.x,b.y,b.a,4)}
    }else u.h=Math.min(u.max,u.h+u.max*.05)
   }
  }
  return
 }
 if(s.lesson===3&&near&&(neutral||near.o===-2)){
  s.lesson=4;for(const p of s.p)p.m=100
 }
 u.face=target.x>=u.x?1:-1;
 const dx=target.x-u.x,dy=target.y-u.y;u.dy=Math.abs(dy)>.65*Math.abs(dx)?Math.sign(dy):0;
 if(u.hit)return;
 u.hit=neutral?13:Math.max(5,Math.round(data[5]*.55));u.atk=5;u.aim=[Math.round(target.x),Math.round(target.y)];
 let damage=neutral?39:(data[3]+(data[4]-data[3])*(u.frost?1:rng(s)))*Math.ceil(u.count*u.h/u.max);
 if(!neutral){
  if(u.special===2)damage*=2.5;
  if(u.k===1||u.k===4)damage*=1+p.b[13]/100;
  if(u.k===2&&u.travel>=65)damage*=2*(1+p.b[7]/100);
  u.travel=0;
  if(u.f===2&&(u.k===4||u.k===1&&u.tier)&&rng(s)*100<p.b[32])damage*=2;
  damage*=(u.rage?1.4:1)*(u.hero?1.5:u.fear?.5:u.morale>70?1.12:u.morale<30?.85:1)*(1+.1*u.veteran);
  u.morale=Math.min(100,u.morale+6);
  if(u.morale>=100&&!u.hero){hero(s,u);u.morale=50}
  u.xp+=data[5]/10*(1+p.b[37]/100);
  if(u.veteran<2&&u.xp>=(u.veteran?100:25)){
   const delta=u.max/(10+u.veteran);u.max+=delta;u.h+=delta;u.veteran++;event(s,5,u.x,u.y,u.o,u.veteran)
  }
 }
 if(wall){
  wall.damageAt=s.t;wall.h-=damage*(1+p.b[18]/100)*(u.k===4?2:1);
  if(wall.h<=0)capture(s,wall,u)
 }else{
  if(data[6]&&gap<43)damage*=Math.max(0,1-data[7]/100);
  if(!near.protect&&!neutral){
   if(u.frost||u.f===2&&(u.k===3||u.k===0&&rng(s)*100<p.b[33]))near.freeze=Math.max(near.freeze,10*(1+p.b[30]));
   if(u.f===1&&(u.k===1||u.k===4&&u.tier)){near.poison=51;near.poisonHit=(1+p.b[24])*Math.min(near.count,4)}
  }
  if(!neutral&&u.f===0&&u.k===3)for(const a of s.army)if(!enemy(u,a)&&distTo(u,a)<86)a.h=Math.min(a.max,a.h+8);
  if(!neutral&&u.f===3&&u.k===3)u.h=Math.min(u.max,u.h+damage*.3);
  if(u.k===4)for(const v of s.army)if(v!==near&&enemy(u,v)&&distTo(v,near)<46)v.h-=damage*.55;
  near.h-=damage;near.morale=Math.max(0,near.morale-4);
  if(near.h<=0&&u.o>=0)p.score+=30
 }
}
function artificial(s,p){
 const w=world(s.n),home=s.towns.filter(b=>b.a<0&&b.f===p.f),foreign=s.towns.filter(b=>team(b)!==p.f);
 if(!home.length||!foreign.length)return;
 resources(s,-1,p,true);
 if(s.lesson)return;
 const units=s.army.filter(a=>a.o===-1&&a.f===p.f),danger=home.find(b=>b.h<b.max*.7&&!b.rebuild&&s.army.some(a=>a.o!==-2&&factionOf(a)!==p.f&&distTo(b,a)<120));
 const freeSites=s.sites.filter(a=>a.b<0&&home.some(b=>b.j===w.owner[w.nodes[a.j][2]]));
 if(p.used>=p.cap&&p.g>=150&&freeSites.length){freeSites[0].b=2;p.g-=150}
 else if(p.used<p.cap&&p.g>=180){
  const stationed=b=>units.filter(u=>u.j===b.j&&u.to<0&&u.d===b.j).length;
  const b=home.filter(b=>!b.rebuild).sort((x,y)=>stationed(x)-stationed(y))[0];
  if(!b)return;
  const ks=trains[b.type].filter(k=>price(p,k)<=p.g&&p.cap-p.used>=unitData(p.f,k)[10]);
  if(ks.length)recruit(s,-1,p,b,ks[Math.floor(rng(s)*ks.length)])
 }
 // LevelLogic.tryGoAttack keeps a defender in each garrison.
 for(const b of home){
  if(b.rebuild)continue;
  const hold=units.filter(a=>a.j===b.j&&a.to<0&&a.d===b.j);
  if(hold.length<=(s.n===1&&s.tutorial&&b.type===2?3:1))continue;
  const goal=danger||nearest(s,b.j,foreign);
  if(goal&&goal.j!==b.j)redirect(s,hold[0],goal.j)
 }
 for(const a of units)if(a.j===a.d&&a.to<0&&!fort(s,a.j))redirect(s,a,nearest(s,a.j,foreign).j);
 const fighter=units.find(a=>a.hit);
 if(fighter&&s.t%20===0)for(const k of [3,0,2,1])if(spell(s,-1,p,k,fighter.x,fighter.y))break
}
function pulse(s){
 const w=world(s.n);s.t++;
 if(s.t%10===0){
  for(const p of s.cpu)artificial(s,p);
  for(let i=0;i<2;i++)resources(s,i,s.p[i],true)
 }
 magicTick(s);
 for(const b of s.towns){
  if(b.fire>0){b.fire--;continue}
  if(b.rebuild||b.type===1)continue;
  const foe=s.army.find(u=>u.h>0&&u.o!==-2&&team(b)!==factionOf(u)&&distTo(u,b)<(b.type===3?120:64));
  if(foe){b.fire=15;foe.h-=b.type===3?11:6;b.aim=[Math.round(foe.x),Math.round(foe.y)]}
 }
 for(const u of s.army)if(u.h>0)fight(s,u);
 for(let k=s.army.length-1;k>=0;k--){
  const u=s.army[k];if(u.h>0)continue;
  event(s,8,u.x,u.y,u.o,u.f*5+u.k);
  s.army.splice(k,1);
  if(u.o>=0){
   const p=s.p[u.o];if(p.kind===u.id)p.kind=-1;
   if(p.towers)p.charge=Math.min(p.limit,p.charge+p.limit*p.b[26]/100)
  }else{
   if(u.o===-1)for(let m=0;m<2;m++)if(s.army.some(a=>a.o===m&&distTo(a,u)<230))metric(s,m,7);
   if(s.lesson===1&&u.id===s.duel){
    s.lesson=0;for(const p of s.p)p.g=200;
    const town=s.towns.find(b=>b.a<0&&b.type===1);if(town)spawn(s,-1,s.cpu[town.f],0,town.j)
   }
   if(s.lesson>=2&&u.o===-2){s.lesson=0;s.cpu[1].g=0}
  }
 }
 for(let l=0;l<w.chests.length;l++){
  if(s.cache[l])continue;
  const j=w.chests[l],[x,y]=w.nodes[j];
  if(s.army.some(u=>u.o===-2&&dist(x,y,u.x,u.y)<90))continue;
  const a=s.army.find(u=>u.o>=0&&dist(x,y,u.x,u.y)<24);
  if(a){
   s.cache[l]=true;
   for(let m=0;m<2;m++){pay(s,m,s.p[m],250);metric(s,m,6)}
   event(s,4,x,y,a.o)
  }
 }
 for(let i=0;i<2;i++)resources(s,i,s.p[i]);
 // If the capturing squad dies and only ruins remain, there is no recruitment point.
 const n=ours(s).length;
 if(n&&ours(s).every(b=>b.rebuild)&&!s.army.some(u=>u.o>=0))for(const b of ours(s)){b.rebuild=0;b.h=Math.ceil(b.max*.1)}
 if(n===s.towns.length||!n){
  s.phase=2;s.endTick=s.total;s.grade=s.reward=0;s.before=xp(s);s.next=s.n;
  if(n){
   victory(s);s.won++;
   for(const p of s.p)p.score+=score(s.t);
   if(s.n%8<7){s.next=s.n+1;s.h.access[book(s.n)]=Math.max(s.h.access[book(s.n)],s.next%8)}
  }
  s.p.forEach(p=>p.lock=false)
 }
}
export function step(s){if(!s.result){s.total++;if(s.phase===1&&++s.tick%3===0)pulse(s)}}


export function bot(s,i){
 const p=s.p[i];if(s.result)return;
 if(!s.phase){
  if(p.lock||s.total<18||s.total%5)return;
  const k=[2,3,5,4,7,6,8,1,0].find(j=>canBuy(s,i,j));
  return k!=null?{t:'edict',k}:{t:'lock',on:true}
 }
 if(s.phase===2)return !p.lock&&s.total-s.endTick>40?{t:'continue'}:null;
 if(s.tick%15)return;
 const w=world(s.n),home=ours(s).filter(b=>!b.rebuild),mine=s.army.filter(u=>u.o===i),foes=s.towns.filter(b=>b.a<0);
 if(!foes.length)return;
 const leader=s.p[1-i],follow=fort(s,leader.target);
 const ruins=ours(s).filter(b=>b.rebuild);
 const restore=ruins.length&&nearest(s,p.base>=0?p.base:w.start,ruins);
 const target=restore|| (s.lesson===1?foes.find(b=>b.type===1):s.lesson>=2?w.guards.map(j=>({j})).find(a=>s.army.some(u=>u.o===-2&&u.j===a.j)):null);
 const j=(target||(follow?.a<0&&leader.target!==p.target?follow:nearest(s,p.base>=0?p.base:w.start,foes)))?.j??foes[0].j;
 const plot=s.sites.find(a=>a.b<0&&home.some(b=>b.j===w.owner[w.nodes[a.j][2]]));
 if(plot&&p.used>=p.cap&&p.g>=150)return {t:'build',k:2,j:plot.j};
 if(p.used<p.cap)for(const b of home.sort((a,b)=>w.d[a.j][j]-w.d[b.j][j]))for(const k of mine.length? [1,2,0,3,4]:[0]){
  if(trains[b.type].includes(k)&&price(p,k)<=p.g&&p.used+unitData(p.f,k)[10]<=p.cap)return {t:'train',j:b.j,k}
 }
 const u=mine.find(a=>a.hit);
 if(u&&!s.lesson)for(const k of [3,0,1,2]){
  if(!allowed(p,k)||!(k===3?p.charge>=p.limit:p.m>=cost(p,k)))continue;
  const use=(magic[4*p.f+k][0]===1||k===1&&p.f===2)||!u.aim;
  if(s.auras.some(a=>a.code===4*p.f+k&&distTo(u,a)<75))continue;
  return {t:'spell',x:use?Math.round(u.x):u.aim[0],y:use?Math.round(u.y):u.aim[1],k}
 }
 if(mine.some(a=>a.d!==j)&&!mine.some(u=>fort(s,u.j)?.a>=0&&fort(s,u.j)?.rebuild&&u.j===u.d&&u.to<0))return {t:'command',j,k:-1}
}
export function view(s){
 return {n:s.n,host:s.host,phase:s.phase,t:s.t,lesson:s.lesson,tutorial:s.tutorial,charged:s.charged,seen:s.seen,legacy:s.legacy,
  p:s.p.map(p=>({...p,counts:p.counts.slice()})),h:s.phase===1?undefined:s.h,
  before:s.before,reward:s.reward,grade:s.grade,next:s.next,
  units:s.army.map(a=>[a.id,a.o,a.f,a.k,a.tier,Math.round(a.x*2)/2,Math.round(a.y*2)/2,Math.max(0,Math.ceil(100*a.h/a.max)),a.go,a.atk,a.face,a.freeze,a.protect,a.d,a.aim?.[0]||0,a.aim?.[1]||0,a.dy,a.veteran,a.hero,a.fear,a.special,a.repair,Math.ceil(a.count*a.h/a.max),a.morale,a.frost,a.poison]),
  towns:s.towns.map(b=>({j:b.j,a:b.a,f:b.f,h:Math.ceil(b.h),max:b.max,level:b.level,fire:b.fire,aim:b.aim,rebuild:b.rebuild})),
  sites:s.sites.map(a=>({...a})),cache:s.cache.slice(),auras:s.auras.map(a=>({...a})),ev:s.ev.slice(),result:s.result}
}
export function save(s){
 if(!s.seen&&!s.legacy&&!s.h.xp.some(Boolean))return null;
 return {v:3,n:s.phase===2?s.next:s.n,host:s.host,seed:s.seed,f:s.p.map(p=>p.f),h:JSON.parse(JSON.stringify(s.h))}
}
function migrate(a){
 if(!valid(a.n,24)||!valid(a.seed,4294967296)||!valid(a.first,a.n+1)||!Array.isArray(a.p)||a.p.length!==2||!a.p.every(p=>p&&valid(p.f,4)))return null;
 const s=create(a.seed),b=book(a.n);
 s.n=a.opts&&a.n%8<7?a.n+1:a.n;s.legacy=true;s.seen=true;
 // Preserve access to a selected level without claiming an unseen perfect run.
 if(b>0)s.h.access[0]=2;
 s.h.access[b]=s.n%8;
 for(let j=8*b;j<s.n;j++){
  if(j>=a.first)s.h.xp[b]+=rewardXP[j%8]
 }
 for(let i=0;i<2;i++)s.p[i].f=a.p[i].f===3?b:a.p[i].f;
 return s
}
export function restore(a){
 if(a?.v===2)return migrate(a);
 if(a?.v!==3||!valid(a.seed,4294967296)||!checked(a.h)||!unlocked(a.h,a.n)||!Array.isArray(a.f)||a.f.length!==2||a.f.some(f=>!valid(f,3)))return null;
 const s=create(a.seed,a.host);s.n=a.n;s.seen=true;
 s.h=JSON.parse(JSON.stringify(a.h));s.p.forEach((p,i)=>p.f=a.f[i]);
 return s
}
export function saveLabel(s){
 const n=s.phase===2?s.next:s.n;
 return factions[book(n)]+' · '+(n%8+1)+'/8 '+missions[n]+' · '+rank(xp(s))+' 级'
}
