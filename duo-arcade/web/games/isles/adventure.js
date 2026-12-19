import {TAU,sq,point,len,count,has,clamp,land,islands,NAMES,BOSSES,CHARM} from './world.js';
import {BOOKS,CHAPTERS,SEALS,mainTask,pageFor,SPEAKERS,ENTRIES,routeName} from './story.js';
import {VAULTS,activeVault,trapBeat} from './vaults.js';
import {built} from './districts.js';
import {newLock,lockMeta,tryLock,iceCost} from './locks.js';
import {stage,goal,near,sealSpot,seaHazards,canChoose,finished,isLock,veilCount,resuming} from './navigation.js';
const {cos,sin,round,max,min}=Math;
const blank=()=>({a:[0,0],sync:0,live:0,phase:0,round:0,guard:0,veil:0,flags:0});
export function newStory(){
 return {route:0,log:[0,0,0,0,0],run:blank(),rev:1,dive:-1,pausedBooks:{},medals:[0,0,0,0,0],echoes:0,
  serial:120,renown:0,rest:'S',over:false};
}
export const medallions=s=>s.medals.reduce((n,b)=>n+count(b),0);
export const recognition=o=>({sail:'首标后乘风疾行，最多触礁两次',board:'解谜不用提示，尽量少走弯路',boss:'两人均不倒下',raid:'两人均不倒下',escort:'护送结束时耐久至少 78'})[o.type]||'';
function earned(s,o,r){
 if(!recognition(o))return false;
 if(o.type==='escort')return r.ship?.hp>=78;
 if(o.type==='sail')return r.flags<=2&&s.t-r.start<r.par;
 if(o.type==='board'){
   const l=r.lock;
   return !l.helper&&!r.flags&&l.moves<=r.par;
 }
 return !r.flags;
}
function clean(s){
 s.f=s.f.filter(f=>!f.quest);
 s.strikes=s.strikes.filter(b=>b.id>=0&&b.id<120);
}
function clearPlayers(s){
 for(const p of s.p){
   p.panel=0;p.hold=false;p.botTarget=0;p.botAtDoor=0;p.revive=0;
   p.u=p.v=0;p.dodge=0;p.act=0;
 }
}
function prepare(s){
 const o=mainTask(s),r=s.run;
 if(o.type==='board'&&!r.lock){
   const m=lockMeta(o.code,s.seed);
   r.lock=newLock(o.code,s.seed);
   r.par=m.kind==='pipe'?m.a.length*2.7|0:m.kind==='gear'?m.a.length*3:
     m.kind==='ice'?iceCost(m,m.start)+7:m.kind==='cargo'?12:m.kind==='song'?m.a.length:2;
 }
 if(o.type==='sail'&&!r.par){
   let d=0;for(let i=1;i<o.path.length;i++)d+=len(o.path[i-1],o.path[i]);
   r.par=round((d/280+o.path.length*.98)*30);
 }
}
function update(s){
 clearPlayers(s);s.rev++;s.run.began=s.t;s.mark=[null,null];s.gates.fill(0);
 prepare(s);
}
function complete(s,ops){
 const o=mainTask(s),r=s.run;
 const medal=earned(s,o,r);
 if(medal){s.medals[s.route]|=1<<o.page;s.renown+=3;s.coin+=2}
 if(o.dive>=0&&o.type!=='exit'){
   const b=activeVault(s);
   s.rest=Object.keys(b.sites).find(k=>sq(b.sites[k],o.place)<40**2)||s.rest;
 }
 // A completed land errand always leaves a return route, even for a party
 // that ran straight past the camp. Lighting a camp sooner still gives loot.
 const island=o.place.i;
 if(island>=0&&s.dive<0&&!has(s.camps,island)){
   s.seen|=1<<island;s.camps|=1<<island;s.coin+=2;
 }
 s.renown+=o.type==='read'?3:o.type==='boss'?14:o.type==='raid'||o.type==='escort'?8:6;
 s.energy=min(100,s.energy+7);
 if((o.page+1)%4===0){s.berries++;s.ore++}
 for(const [h,p] of s.p.entries()){
   if(p.hp){ops.nourish(s,p,o.type==='read'?7:22);p.inv=max(p.inv,63)}
   ops.fx(s,'stamp',p,h,medal?1:0,38);
 }
 clean(s);
 s.log[s.route]++;
 const fresh=!pageFor(s);
 if(fresh){
   const next=[1,2,3].find(k=>pageFor(s,k));s.route=next||4;
 }
 s.run=s.pausedBooks[s.route]||blank();delete s.pausedBooks[s.route];
 update(s);
 const next=mainTask(s);
 const title=fresh?'新篇 · '+routeName(s):o.name+' · '+(medal?'金色邮戳':'已完成');
 const detail=o.type==='boss'&&o.n<3?'获得「'+CHARM[o.n]+'」 · '+next.name:
   fresh&&s.route<4?'点开航行手记，可切换未完成的航路':'接下来 · '+next.name;
 ops.say(s,-1,detail,title,86);
}
function placeHeroes(s,dest,ops){
 for(let h=0;h<2;h++){
   const p=s.p[h];
   p.x=dest.x+(h*2-1)*58;p.y=dest.y+64;p.i=dest.i;
   p.inv=90;p.skill=p.atk=p.dash=0;p.hurt=0;p.travel=0;
   ops.nourish(s,p,ops.maxHp(s));ops.fx(s,'portal',p,h,0,39);
 }
 s.strikes=[];
}
function switchBook(s,k,ops){
 if(!canChoose(s,k))return;
 if(s.swapAt>s.t)return;
 s.swapAt=s.t+60;
 if(s.run.start)s.run.flags=99;
 s.pausedBooks[s.route]=s.run;
 s.route=k;s.run=s.pausedBooks[k]||blank();delete s.pausedBooks[k];update(s);
 ops.say(s,-1,mainTask(s).name,'切换航路 · '+routeName(s),100);
}
function spawn(s,ops,p,code,radius=246){
 const f=s.f.filter(f=>!f.quest||f.hp>0);s.f=f;
 for(let j=0;j<code.length;j++){
   const t=TAU*j/code.length+s.rev*.92+s.run.round*1.2;
   const pos=point(p,radius*cos(t),radius*.75*sin(t));
   const c=code[j].toLowerCase();
   const kind=({b:'bud',g:'beetle',c:'crab',w:'wolf',f:'wisp'})[c];
   ops.enemy(s,pos,kind,code[j]!==c);
   ops.fx(s,'appear',pos,-1,0,20);
 }
}
function openBoard(s,h,o,ops){
 const p=s.p[h];
 p.panel=s.rev;p.lastTile=-1;p.u=p.v=0;p.hold=false;p.dodge=0;
 p.inv=max(p.inv,38);
 if(o.id===0&&!has(s.jobs,0)){s.jobs|=1;s.berries+=2}
 ops.fx(s,'desk',p,h,0,18);
}
const roleName=h=>h?'星弓':'岚刃';
export function interactStory(s,h,ops){
 const p=s.p[h],r=s.run,o=stage(s);
 p.hold=false;
 if(isLock(o)){openBoard(s,h,o,ops);return}
 if(o.type==='trail'){
   const a=r.a[h],pos=o.legs[h][a];
   ops.fx(s,'pick',pos,h,1,28);r.a[h]++;s.coin++;
   const name=o.items?.[a+(h?o.legs[0].length:0)]||'失落的信物';
   if(finished(s,h,o)&&finished(s,1-h,o))complete(s,ops);
   else ops.say(s,h,'找到了「'+name+'」',roleName(h)+' · '+r.a[h]+'/'+o.legs[h].length,72);
   return;
 }
 if(o.type==='raid'){
   r.live=1;
   spawn(s,ops,o.place,o.waves[0]);ops.say(s,-1,'长按普攻，注意躲开红色区域',o.name,80);
   return;
 }
 if(o.type==='escort'){
   if(r.ship){
     r.ship.hp=78;r.ship.broken=true;
     ops.say(s,-1,'修复完成，继续护送');ops.fx(s,'gem',r.ship,h,0,27);
   }else{
     r.ship={x:o.place.x,y:o.place.y,i:o.place.i,j:0,hp:100};r.live=1;
     ops.say(s,-1,'留在护送圈内，击退沿路的袭击者',o.name,79);
   }
   return;
 }
 if(o.type==='boss'&&r.veil&&o.n===0){
   ops.fx(s,'spin',goal(s,h,true),h,160,23);r.a[h]++;return;
 }
 if(o.type==='exit'){
   s.dive=-1;placeHeroes(s,ENTRIES[o.n],ops);complete(s,ops);
 }
}
export function adventureInput(s,h,a,ops){
 const p=s.p[h],r=s.run,o=stage(s);
 if(a.rev!==s.rev)return;
 if(a.k==='book'){switchBook(s,a.i,ops);return}
 if(a.k==='leaveVault'&&s.dive>=0&&!s.run.live){
   const n=s.dive;s.dive=-1;placeHeroes(s,ENTRIES[n],ops);update(s);
   ops.say(s,-1,'保留遗迹进度，再次站上光阵即可返回');return;
 }
 if(a.k==='shut'){p.panel=0;return}
 if(!isLock(o)||p.panel!==s.rev||!near(p,o.place,177))return;
 if(a.k==='read'&&o.type==='read'){
   s.letter=[o.book,o.page,s.t,h];
   complete(s,ops);
 }else if(a.k==='seal'&&o.type==='vow'&&(a.i===0||a.i===1)&&!p.seals[o.n]){
   p.seals[o.n]=1+a.i;p.panel=0;ops.fx(s,'star',p,h,a.i,34);
   if(s.p[1-h].seals[o.n])complete(s,ops);
   else ops.say(s,h,'等搭档选好护符即可出发','获得「'+SEALS[o.n][a.i][0]+'」');
 }else if(o.type==='board'){
   const l=r.lock,m=lockMeta(o.code,s.seed);
   if(a.k==='help'){l.helper=1;return}
   if(s.t-p.lastTile<2)return;
   if(a.k==='tile'&&(a.moves===l.moves||m.kind==='pipe'||m.kind==='letter'||m.kind==='cargo')){
     const v=tryLock(m,l,h,a.i,a.d);
     if(v){
       if(v===2)r.flags++;
       p.lastTile=s.t;
       if(v===3)complete(s,ops);
     }
   }
 }
}
function join(s,o,ops){
 const r=s.run;
 if(o.type==='end'){
   s.completed=true;s.over=true;
   const pts=ops.score(s);
   s.result={winner:'both',text:'白翎收到了信 · 星灯 '+count(s.stars)+'/12',score:[pts,pts]};return;
 }
 if(o.type==='enter'){
   const resume=resuming(s);
   s.dive=o.n;
   if(!resume)s.rest='S';
   const m=activeVault(s);
   placeHeroes(s,m.sites[s.rest]||m.sites.S,ops);
   if(resume){r.sync=0;update(s)}
   else complete(s,ops);
   ops.say(s,-1,'沿金色光点前进，留意地面上的'+m.hazard,m.name,117);
   return;
 }
 if(o.type==='boss'){
   s.active=1<<o.n;r.live=1;r.sync=0;
   const start=point(o.place,0,-127);
   ops.enemy(s,start,'boss',false,o.n);
   r.anchor=start;
   for(const p of s.p){p.inv=47;p.skill=0;p.revive=0}
   ops.say(s,-1,'交替攻击能击破护盾，留意脚下的红圈',NAMES[BOSSES[o.n]]+' · 苏醒',115);
   ops.fx(s,'summon',start,-1,o.n,42);
   return;
 }
 complete(s,ops);
}
export function bossHit(s,f,damage,ops){
 const r=s.run;
 if(r.veil)return 0;
 const limit=Math.round(f.m*[.67,.33,0][r.phase]);
 if(!limit||f.hp-damage>limit)return damage;
 const amount=f.hp-limit;
 r.phase++;r.veil=1;r.sync=0;r.a=[0,0];
 f.open=f.stun=f.wind=0;f.moving=0;
 s.strikes=s.strikes.filter(b=>b.id!==f.j);
 const lines=['找到属于自己的荆棘，靠近后割藤','跟着同色贝壳移动，一起保持在圈内','穿过属于自己的火种，拦住岩浆','冲入自己的信圈，抢救漂走的信件'];
 ops.say(s,-1,lines[f.rank],['缠根','潮汐结界','熔星','墨线缠绕'][f.rank],106);
 ops.fx(s,'summon',f,-1,f.rank,29);
 return amount;
}
function encounter(s,o,ops){
 const r=s.run;
 const boss=s.f.find(f=>f.rank===o.n&&f.hp>0);
 if(!boss){
   if(o.n<3)s.hearts|=1<<o.n;
   s.active=0;s.coin+=12;s.berries+=3;s.ore+=3;s.energy=100;
   for(const p of s.p)ops.nourish(s,p,ops.maxHp(s));
   complete(s,ops);return;
 }
 if(!r.veil){r.anchor.x=round(boss.x);r.anchor.y=round(boss.y);return}
 if(o.n===1){
   const together=s.p.every((p,h)=>p.hp&&near(p,sealSpot(s,o,h),129));
   r.sync=clamp(r.sync+(together?1:-1),0,29);
   if(r.sync<29)return;
 }else{
   if(o.n!==0)for(let h=0;h<2;h++)if(s.p[h].hp&&!finished(s,h,o)&&near(s.p[h],sealSpot(s,o,h),132)){
     r.a[h]++;ops.fx(s,'gem',s.p[h],h,0,31);
   }
   if(!finished(s,0,o)||!finished(s,1,o)){
     if(s.t%76===0)for(const p of s.p)if(p.hp&&near(p,o.place,865))ops.wave(s,boss,p,o.n===0?1:3,106,36,14+r.phase*3);
     return;
   }
 }
 r.veil=0;r.a=[0,0];r.sync=0;
 boss.stun=74;boss.open=147;
 s.strikes=s.strikes.filter(b=>b.id!==boss.j);
 for(const p of s.p){p.skill=0;p.inv=46}
 ops.say(s,-1,'封印解除，技能已就绪，趁现在进攻！','守护者 · 破绽',63);
 ops.fx(s,'together',boss,-1,315,31);
}
function sail(s,o,ops){
 const r=s.run;
 for(let h=0;h<2;h++){
   const p=s.p[h];if(!p.hp||finished(s,h,o))continue;
   if(near(p,o.path[r.a[h]],151)){
     if(!r.start)r.start=s.t;
     ops.fx(s,'wake',o.path[r.a[h]],h,r.a[h],29);
     p.swell=built(s,2)?66:36;r.a[h]++;
   }
   if(!p.inv&&!p.dodge&&p.i<0)for(const q of seaHazards(s,h)){
     if(near(p,q,q.r)){
       ops.fall(s,p,o.style==='heat'?16:12);r.flags++;
       p.inv=60;p.swell=0;
       if(o.style==='current')p.y=clamp(p.y+45,140,17860);
     }
   }
 }
 if(finished(s,0,o)&&finished(s,1,o))complete(s,ops);
}
function escort(s,o,ops){
 const r=s.run,b=r.ship;if(!b?.hp)return;
 const nearAny=s.p.some(p=>p.hp&&near(p,b,385));
 if(r.guard){
   let enemy=false,close=0;
   for(const f of s.f)if(f.quest&&f.hp){
     enemy=true;
     if(near(f,b,193))close++;
   }
   if(!enemy){r.guard=0;ops.fx(s,'gem',b,-1,0,25);return}
   if(close&&s.t%81===0){
     b.hp=max(0,b.hp-min(12,close*(nearAny?3:6)));
     if(!b.hp)ops.say(s,-1,'靠近旅伴，点按修复，护送可以继续');
   }
   return;
 }
 if(!nearAny)return;
 const dest=o.path[b.j+1];
 if(near(b,dest,9)){
   b.x=dest.x;b.y=dest.y;b.j++;
   if(b.j===o.path.length-1){complete(s,ops);return}
   if(o.ambush[b.j]){
     r.guard=1;r.round++;
     spawn(s,ops,b,o.ambush[b.j],344);ops.say(s,-1,'消灭所有拦路者，留意护送目标的耐久','前方有伏兵',68);
   }
 }else{
   const k=(b.i<0?6.2:4.9)/len(b,dest);
   b.x+=(dest.x-b.x)*k;b.y+=(dest.y-b.y)*k;
 }
}
export function chestSpot(s,h){
 const m=activeVault(s);if(!m)return;
 for(let j=0;j<2;j++){
   const pos=m.sites[j?'U':'T'],key=2*s.dive+j;
   if(!has(s.echoes,key)&&near(pos,s.p[h],136))return {o:pos,code:5,label:'遗宝',key};
 }
}
export function chestOpen(s,h,ops){
 const a=chestSpot(s,h);if(!a)return;
 s.echoes|=1<<a.key;s.coin+=10;s.ore+=4;s.berries+=3;s.renown+=12;
 s.energy=100;ops.fx(s,'gem',a.o,h,0,48);
 ops.say(s,-1,'金币 +10  晶矿 +4  莓果 +3  共鸣已满','遗迹秘宝 · '+count(s.echoes)+'/8',119);
}
export function adventureStep(s,ops){
 const o=stage(s),r=s.run;
 if(s.dive>=0&&s.t%5===0){
   const v=activeVault(s);
   for(const a of v.traps){
     if(trapBeat(s,a)>=21)continue;
     for(const p of s.p)if(p.hp&&!p.inv&&near(p,a,104))ops.fall(s,p,13+s.dive*2);
   }
 }
 if(o.type==='boss'&&r.live){encounter(s,o,ops);return}
 if(o.pads){
   const on=s.p.every((p,h)=>p.hp&&near(p,o.pads[h],101));
   r.sync=clamp(r.sync+(on?1:-2),0,39);
   if(o.type==='boss'||o.type==='end')s.gates[o.n??3]=r.sync;
   if(r.sync>=39)join(s,o,ops);
   return;
 }
 if(o.type==='sail'){sail(s,o,ops);return}
 if(o.type==='escort'){escort(s,o,ops);return}
 if(o.type==='raid'&&r.live&&!s.f.some(f=>f.quest&&f.hp)){
   if(++r.round===o.waves.length)complete(s,ops);
   else{
     spawn(s,ops,o.place,o.waves[r.round],287);
     ops.say(s,-1,'第 '+(r.round+1)+' 波 · '+o.name);
   }
 }
}
