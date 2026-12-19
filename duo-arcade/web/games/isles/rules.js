import {CHAPTERS,BOOKS,pageCount,totalPages,mainTask,LETTERS} from './story.js';
import {activeVault,VAULTS,hallTurn,clearLine,vaultMove,cell} from './vaults.js';
import {storyAction,goal,stage,near,isLock,resuming,lockedScene} from './navigation.js';
import {newStory,bossHit,interactStory,adventureInput,adventureStep,chestOpen,chestSpot} from './adventure.js';
import {companion} from './companion.js';
import {built} from './districts.js';
import {newFair,fairView,joined,busy,nearStation,openFair,fairStep,fairInput,fairBot} from './trades.js';
import {TAU,SIDE,clamp,sq,len,count,has,land,islands,spawn,point,actors,camp,gates,finalGates,altar,around,mapFor,NAMES,CHARM,BOSSES,FOES,quests} from './world.js';
const {sin,cos,hypot,round,max,min,floor,atan2}=Math;
export const T=30;
export const speed=(p,s)=>(p.i<0?(has(s.jobs,3)?425:327)*(built(s,2)?1.15:1):242+min(28,count(s.stars)*3))*(1+p.mods[2]*.13)*(p.swell?1.44:1);
export const maxHp=s=>110+count(s.hearts)*10+(has(s.jobs,2)?30:0)+s.armor*14+Math.floor(count(s.stars)/3)*9+Math.floor(s.renown/70)*4+(built(s,1)?24:0);
export const radiusHit=(h,isBoss)=>h?(isBoss?338:285):(isBoss?174:138);
export const skillNames=['旋风斩','星之雨'];
export const day=t=>((t/(30*530)+.27)%1);
export const night=t=>clamp((Math.cos((day(t)+.055)*TAU)-.22)*1.9,0,1);
export const score=s=>30*count(s.hearts)+5*count(s.jobs)+count(s.chests)*2+count(s.camps)+5*count(s.stars)+s.kills+s.renown;
export function target(s,h){
 const p=s.p[h];
 if(s.mark[h]&&s.dive<0)return s.mark[h];
 if(!s.p[1-h].hp)return s.p[1-h];
 return goal(s,h);
}
function player(i){
 const q=spawn(i);
 return {...q,mods:Array(13).fill(0),panel:0,seals:[0,0,0],swell:0,revive:0,blaze:0,streak:0,surge:0,level:0,chain:0,dx:0,dy:1,u:0,v:0,last:0,hp:110,dodge:0,dash:0,skill:0,atk:0,burn:0,
  down:0,hurt:0,inv:60,act:0,ward:0,heal:0,hold:false,jump:0,travel:0,casting:0,combo:0,botAt:0,botTarget:0};
}
function foe(p,j,rank=-1) {
 const kind=rank>=0?BOSSES[rank]:p.kind;
 const life=rank>=0?[4870,5460,5820,10200][rank]:{bud:38,beetle:80,wolf:100,wisp:64,crab:76}[kind];
 return {...p,kind,j,rank,home:{x:p.x,y:p.y},hp:life,m:life,fx:0,fy:1,cd:rank<0?28:53,wind:0,turn:0,respawn:0,hit:0,
   stun:0,link:[-1000,-1000],charge:0,moving:0,open:0,breaks:0};
}
export function create(seed) {
 const k=seed>>>0, w=mapFor(k);
 return {version:4,...newStory(),fair:newFair(),seed:k,p:[player(0),player(1)],t:0,f:w.fields.map((p,i)=>foe(p,i)),chord:null,chordAt:0,
  jobs:0,hearts:0,stars:0,camps:1,seen:1,chests:0,ore:0,berries:2,coin:0,armor:0,edge:0,kills:0,energy:45,
  gates:[0,0,0,0],active:0,spent:{},strikes:[],events:[],seq:0,mark:[null,null],guide:[null,null],result:null};
}
export function save(s){
 const data={...s,p:s.p.map(p=>({...p,hold:false,u:0,v:0,botAt:0,panel:0})),events:[],strikes:[],mark:[null,null],guide:[null,null]};
 // Preserve personal talents on a completed file. Return to the harbour for
 // the remaining lamps, letters and equipment, with the finale ready to replay.
 if(s.result){
   data.p=data.p.map((p,h)=>({...p,...spawn(h),hp:maxHp(s),down:0,inv:90,dodge:0}));
   data.gates=[0,0,0,0];data.run={...data.run,sync:0};data.result=null;data.completed=true;
 }
 return JSON.parse(JSON.stringify(data));
}
export function restore(v){
 if(!v||v.version!==4||v.p?.length!==2||v.result||!Array.isArray(v.f)||!Array.isArray(v.log)||v.log.length!==5||!v.run||!v.pausedBooks)return null;
 if(!Number.isInteger(v.route)||!CHAPTERS[v.route]||v.log.some((n,i)=>!Number.isInteger(n)||n<0||n>CHAPTERS[i].length)||!CHAPTERS[v.route][v.log[v.route]])return null;
 if(v.dive!==-1&&(!activeVault(v)||mainTask(v).dive!==v.dive))return null;
 for(const p of v.p){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Array.isArray(p.mods)||p.mods.length!==talents.length||p.seals?.length!==3)return null;
   p.u=p.v=0;p.hold=false;p.inv=100;p.botAt=0;p.panel=0;p.dodge=0;
 }
 if(!v.fair)v.fair=newFair();
 if(!Number.isInteger(v.fair.won)||!Number.isInteger(v.fair.built)||!v.fair.stored)return null;
 if(v.fair.r){
   const r=v.fair.r;
   if(!Number.isInteger(r.i)||r.i<0||r.i>=12||!Array.isArray(r.b)||!r.members||v.dive>=0)return null;
   // A restored timing round waits for both confirmations before resuming.
   r.ready=0;v.fair.serial++;
 }
 v.events=[];v.strikes=[];v.guide=[null,null];v.mark=[null,null];return v;
}
export const saveLabel=s=>(s.completed||s.result?'已通关':BOOKS[s.route].short)+' · '+mainTask(s).name+' · 海心 '+count(s.hearts)+'/3';
function fx(s,k,p,h=-1,v=0,life=16){
 const e=[++s.seq,k,round(p.x),round(p.y),h,v,s.t,life];
 if(k==='hit'||k==='duet')e.push(p.j);s.events.push(e);
 if(s.events.length>24)s.events.shift();
}
function say(s,h,txt,title='',life=100){
 const q={txt,title,to:s.t+life};
 if(h<0)s.guide=[q,q];else s.guide[h]=q;
}
function nourish(s,p,amt){
 const old=p.hp;p.hp=min(p.hp+amt,maxHp(s));p.hurt=0;p.down=0;p.inv=max(p.inv,18);
 if(p.hp>old)fx(s,'heal',p,s.p.indexOf(p),p.hp-old,28);
}
function fall(s,p,amt){
 if(p.hp<=0||p.inv||p.dodge||p.panel||joined(s,s.p.indexOf(p)))return;
 if(p.ward)amt=Math.ceil(amt*.38);
 amt=max(1,amt-p.mods[10]*2);
 p.hp=max(0,p.hp-amt);p.hurt=14;p.inv=25;p.heal=0;fx(s,'hurt',p,s.p.indexOf(p),amt,26);
 if(!p.hp&&p.seals[2]===2&&!p.revive){
   p.revive=1;nourish(s,p,Math.ceil(maxHp(s)/2));p.inv=75;fx(s,'star',p,s.p.indexOf(p),0,26);return;
 }
 if(!p.hp){
   if(s.run.live)s.run.flags++;
   p.hold=false;p.down=30*11;p.u=p.v=0;say(s,1-s.p.indexOf(p),'靠近伙伴，点按救援','同伴倒下了');
 }
}
function enemy(s,pos,kind,elite,rank=-1){
 const p=foe({...pos,kind},s.serial++,rank);
 const chapters=count(s.hearts),boost=1+min(1.9,s.renown/470)+chapters*.15;
 p.quest=1;p.elite=elite?1:0;
 if(rank<0){
   p.m=p.hp=round((p.hp+57)*boost*(elite?2.62:1));
 }else if(rank<3)p.m=p.hp=round(p.hp*(1+chapters*.29));
 if(s.dive>=0){
   const m=activeVault(s);
   if(!m.tiles[cell(m,p)]){
     p.x=p.home.x=mainTask(s).place.x;p.y=p.home.y=mainTask(s).place.y;
   }
 }
 s.f.push(p);return p;
}
function downFoe(s,f){
 f.hp=0;
 if(f.rank>=0){
   fx(s,'gem',f,-1,f.rank,54);s.strikes=s.strikes.filter(b=>b.id!==f.j);return;
 }
 f.respawn=s.t+30*168;
 s.coin+=f.elite?3:1;s.kills++;s.energy=min(100,s.energy+6);
 if(s.kills%7===0)s.berries++;
 if(s.kills%9===0)s.ore++;
 for(const p of s.p)if(p.hp&&p.mods[12]&&near(p,f,595))nourish(s,p,p.mods[12]*5);
 fx(s,'coin',f,-1,f.elite?3:1,24);
}
function hit(s,f,h,amt,power=false){
 if(f.hp<=0||f.rank>=0&&s.run.veil)return;
 const p=s.p[h];
 const combo=f.link[1-h]>s.t-22;
 f.link[h]=s.t;f.hit=9;
 if(f.rank>=0){
   if(combo){f.open=max(f.open,65);s.energy=min(100,s.energy+1)}
   else if(!f.open)amt*=.48;
   if(f.stun)amt*=1.45;
 }else{
   f.stun=power?(f.elite?12:24):(f.elite?0:4);
   const k=power?58:14,dist=max(len(f,p),1);
   const dx=(f.x-p.x)/dist*k,dy=(f.y-p.y)/dist*k;
   if(s.dive>=0)vaultMove(activeVault(s),f,dx,dy,18);else{f.x+=dx;f.y+=dy}
 }
 if(combo){amt*=1.37;s.energy=min(100,s.energy+2*p.mods[7]+(built(s,3)?2:0))}
 if(p.surge)amt*=1+.30*p.mods[5];
 if(p.seals[0]===2&&p.lastEnemy===f.j)amt*=1+.048*min(p.streak,5);
 if(power&&p.mods[11])amt*=1+p.mods[11]*.12;
 amt=round(amt);
 if(f.rank>=0)amt=bossHit(s,f,amt,ops);
 f.hp-=amt;
 s.energy=min(100,s.energy+(power?3:1));fx(s,combo?'duet':'hit',f,h,amt,21);
 if(f.hp<=0)downFoe(s,f);
}
const visible=(s,f)=>f.hp>0&&(s.dive<0||f.quest);
function nearest(s,p,h){
 let near=null,best=1e10;
 for(const f of s.f)if(visible(s,f)&&!(f.rank>=0&&s.run.veil)){
   const r=radiusHit(h,f.rank>=0),d=sq(f,p);
   if(d<=r*r&&d<best&&(s.dive<0||clearLine(activeVault(s),p,f))){near=f;best=d}
 }
 return near;
}
function face(p,o){
 const d=max(.1,len(p,o));p.dx=(o.x-p.x)/d;p.dy=(o.y-p.y)/d;
}
function attack(s,h,foe){
 const p=s.p[h];if(p.atk||p.down)return;
 const f=foe||nearest(s,p,h);
 if(f)face(p,f);
 p.atk=h?17:13;
 let amt=(h?16:15)+p.mods[0]*5+s.edge*4+(has(s.jobs,1)?5:0)+floor(p.level*.5);
 if(p.blaze){p.blaze--;amt+=18;fx(s,'echo',p,h,0,18)}
 if(f){
   p.chain++;
   p.streak=p.lastEnemy===f.j?p.streak+1:0;p.lastEnemy=f.j;
   if(p.seals[0]===1&&p.chain%4===0&&s.p[1-h].hp&&near(p,s.p[1-h],620))nourish(s,s.p[1-h],8);
   if(!h)p.combo=(p.combo+1)%3;
   fx(s,h?'bolt':'slash',f,h,0,10);hit(s,f,h,amt*(h||p.combo?1:1.6));
   if(f.hp&&p.chain%3===0&&(p.mods[1]||built(s,0))){
     hit(s,f,h,amt*.65*p.mods[1]+(built(s,0)?24:0));fx(s,'echo',f,h,0,20);
   }
   if(!h)for(const b of s.f)if(b!==f&&visible(s,b)&&sq(p,b)<116**2)hit(s,b,h,amt*.72);
 }else fx(s,h?'burst':'slash',point(p,p.dx*63,p.dy*63),h,0,10);
}
function cast(s,h){
 const p=s.p[h];
 if(p.skill||p.down)return;
 p.skill=round((h?30*8:30*6)*(1-p.mods[4]*.17));p.casting=23;p.inv=max(p.inv,22);
 const r=round((h?370:235)*(1+p.mods[6]*.20));
 fx(s,h?'rain':'spin',p,h,r,25);
 for(const f of s.f)if(visible(s,f)&&sq(p,f)<r*r&&(s.dive<0||clearLine(activeVault(s),p,f)))hit(s,f,h,((h?58:94)+s.edge*9)*(1+p.mods[6]*.2),true);
 if(h)for(const a of s.p)if(a.hp&&sq(p,a)<=r*r)nourish(s,a,19);
 if(!h)p.ward=max(p.ward,86);
 if(p.seals[1]===2)for(const a of s.p)if(a.hp)a.ward=max(a.ward,90);
 if(p.seals[2]===1)p.blaze=3;
 const other=s.p[1-h];
 // One player opens the combination and their partner decides when to finish
 // it. The same defensive rules apply in challenge waves and boss encounters.
 if(!other.hp||joined(s,1-h)||sq(p,other)>635**2||s.chordAt>s.t)return;
 if(s.chord?.seat===1-h&&s.chord.until>=s.t){
   s.chord=null;s.chordAt=s.t+285;
   const center=point(p,(other.x-p.x)/2,(other.y-p.y)/2);
   for(const a of s.p){
     a.ward=max(a.ward,69);
     if(a.hp<maxHp(s))nourish(s,a,12);
   }
   s.energy=min(100,s.energy+12);
   fx(s,'braid',center,h,345,38);
   for(const f of s.f)if(visible(s,f)&&sq(f,center)<345**2&&(!activeVault(s)||clearLine(activeVault(s),center,f))){
     if(f.rank>=0&&!s.run.veil)f.open=max(f.open,80);
     hit(s,f,h,67+4*s.edge,true);
   }
 }else if(!other.skill||other.skill<56){
   s.chord={seat:h,until:s.t+87};
 }
}
function union(s,h){
 const p=s.p[h],q=s.p[1-h];
 if(s.energy<100)return say(s,h,'攻击命中、击败怪物都能积攒共鸣');
 if(!q.hp||sq(p,q)>650**2)return say(s,h,'靠近伙伴，再合力释放共鸣');
 s.energy=0;
 const mid=point(p,(q.x-p.x)/2,(q.y-p.y)/2);
 fx(s,'together',mid,h,550,44);
 for(const a of s.p){nourish(s,a,48);a.inv=60;a.skill=0;if(a.mods[5])a.surge=240}
 for(const f of s.f)if(visible(s,f)&&sq(f,mid)<550**2){f.stun=49;hit(s,f,h,184,true)}
}
function talk(s,h,o){
 const n=o.id,title=NAMES[o.kind],job=quests[n];
 if(n===1&&has(s.jobs,1)){
   if(s.edge>=4)return say(s,h,'星刃已锻造成大师品质',title);
   if(s.ore<3||s.coin<4)return say(s,h,'下次锻造需要 3 块晶矿和 4 枚金币',title);
   s.ore-=3;s.coin-=4;s.edge++;fx(s,'gem',o,h,0);say(s,-1,'武器已强化至 +'+s.edge,title);return;
 }
 if(has(s.jobs,n))return say(s,h,['手记里记着当下的线索，去找白翎吧','欢迎回来','打怪和采集都能补充莓果','在海上也能冲刺，顺风远航吧'][n],title);
 if(n===1&&s.ore<4||n===2&&s.berries<6||n===3&&count(s.chests)<5)return say(s,h,job.hint,title);
 s.jobs|=1<<n;
 if(!n){s.berries+=2;say(s,-1,'沿左上方航标出发。走进海里，风帆会自动升起','灯塔长 · 寻回三颗海心',176)}
 if(n===1){s.ore-=4;say(s,-1,'攻击提升，再带晶矿和金币来强化武器',title)}
 if(n===2){s.berries-=6;for(const a of s.p)nourish(s,a,42);say(s,-1,'草药祝福让你们的生命上限增加了 30 点',title)}
 if(n===3)say(s,-1,'获得顺风帆，海上移动速度大幅提升',title);
 fx(s,'gem',o,h,n,24);
}
function useWorld(s,h,o){
 const p=s.p[h];
 if(o.id!=null){talk(s,h,o);return}
 if(o.camp!=null){
   const lit=has(s.camps,o.camp);
   s.camps|=1<<o.camp;
   if(lit) {
     if(s.armor<4&&s.coin>=6&&s.ore>=1){
       s.coin-=6;s.ore--;s.armor++;say(s,-1,'用 6 金币和 1 晶矿缝制护甲，生命上限 +14');
     }else say(s,h,'营火恢复了生命。携带 6 金币和 1 晶矿可制甲');
   }else{say(s,-1,'点开海图，随时传送回已点燃的营火',islands[o.i].name+' · 营火已点亮');s.coin+=2}
   nourish(s,p,200);fx(s,'fire',o,h,0,26);
 }else if(o.kind==='chest'){
   if(has(s.chests,o.ti))return;
   s.chests|=1<<o.ti;s.coin+=4;s.ore+=1;s.berries++;s.energy=min(100,s.energy+8);
   fx(s,'coin',o,h,4,36);say(s,h,'金币 +4    晶矿 +1    莓果 +1','发现沉船宝藏',83);
 }else if(o.star){
   if(has(s.stars,o.ti))return;
   s.stars|=1<<o.ti;s.coin+=3;
   fx(s,'gem',o,h,0,40);say(s,-1,'手记可重读来信 · 星灯 '+count(s.stars)+' / 12','收到「'+LETTERS[o.i][0]+'」');
 }else if(o.ri!=null&&!s.spent[o.j]){
   s.spent[o.j]=s.t+30*125;
   if(o.kind==='berry'){
     s.berries+=2;if(p.hp<maxHp(s))nourish(s,p,9);say(s,h,'莓果 +2，点按生命条旁的莓果能治疗', '',68);
   }else{s.ore+=2;say(s,h,'晶矿 +2，可在锻造师处提升攻击','',68)}
   fx(s,'pick',o,h,o.kind==='ore'?1:0,23);
 }
}
function interactable(s,h){
 const p=s.p[h],q=s.p[1-h];
 if(!q.hp&&sq(p,q)<182**2)return {o:q,label:'救援',code:3};
 const scene=s.fair.r&&!s.fair.r.done?null:storyAction(s,h);
 if(scene)return scene;
 const f=nearest(s,p,h);
 if(f)return {o:f,label:h?'星箭':'斩击',code:2};
 if(s.dive>=0)return chestSpot(s,h)||{o:null,label:h?'星箭':'斩击',code:0};
 const work=nearStation(s,p);
 if(work)return work;
 let best=127**2,near=null;
 for(const a of actors)if(sq(p,a)<best){near=a;best=sq(p,a)}
 around(mapFor(s.seed),p,133,o=>{
   if(o.camp!=null||o.ri!=null&&!s.spent[o.j]||o.kind==='chest'&&!has(s.chests,o.ti)||o.star&&!has(s.stars,o.ti)){
     if(sq(p,o)<best){near=o;best=sq(p,o)}
   }
 });
 if(near){
   let label=near.id!=null?'交谈':near.camp!=null?(has(s.camps,near.camp)?(s.armor<4&&s.coin>=6&&s.ore?'制甲':'休息'):'点火'):near.star?'点亮':near.kind==='berry'?'采集':near.kind==='ore'?'采矿':'开箱';
   return {o:near,label,code:1};
 }
 return {o:null,label:p.i<0?'扬帆':h?'星箭':'斩击',code:0};
}
function main(s,h,held=false){
 const p=s.p[h];if(p.act||p.down)return;
 const {o,code}=interactable(s,h);
 if(code===6){if(!held){face(p,o);openFair(s,h,ops)}}
 else if(held)return;
 else if(code===4){p.act=11;face(p,o);interactStory(s,h,ops)}
 else if(code===5){p.act=11;chestOpen(s,h,ops)}
 else if(code===1){p.act=17;face(p,o);useWorld(s,h,o)}
 else if(code===3){p.act=20;nourish(s,o,56);o.inv=100;say(s,-1,'彼此照应，重新出发！','救援成功')}
 else if(!code&&p.i<0)dash(s,h);
 else attack(s,h,o);
}
function dash(s,h){
 const p=s.p[h];if(p.dash||p.down)return;
 const d=hypot(p.u,p.v);
 if(d>.1){p.dx=p.u/d;p.dy=p.v/d}
 p.dashX=p.x;p.dashY=p.y;p.parried=0;
 p.dashAt=s.t;p.dodge=9;p.dash=round((p.i<0?58:45)*(1-.12*p.mods[9]));p.inv=max(13,p.inv);fx(s,'dash',p,h,0,12);
}
function travel(s,h,a){
 const p=s.p[h];
 if(p.down||p.travel)return;
 if(s.dive>=0&&a>=0)return say(s,h,'先离开遗迹，再传送到营火');
 const q=a===-1?s.p[1-h]:camp(islands[a]);
 if(a>=0&&!has(s.camps,a)||a<0&&!q.hp)return;
 if(s.f.some(f=>f.hp&&f.rank>=0&&sq(f,p)<640**2)&&a!==-1)return say(s,h,'离开守护者的攻击范围后可传送');
 if(s.dive>=0){p.x=q.x;p.y=q.y;p.i=q.i;vaultMove(activeVault(s),p,(h*2-1)*48,27)}
 else {p.x=q.x+(h*2-1)*56;p.y=q.y+58;p.i=land(p.x,p.y)}
 s.mark[h]=null;p.hold=false;p.panel=0;
 p.travel=270;p.inv=55;p.dodge=0;p.u=p.v=0;
 fx(s,'portal',p,h,0,29);
}
const valid=v=>Number.isFinite(v)&&Math.abs(v)<=1;
export function input(s,h,a){
 if(s.result||!a||typeof a!=='object'||Array.isArray(a))return;
 const p=s.p[h];if(p.down)return;
 if(a.k==='work'){fairInput(s,h,a,ops);return}
 if(joined(s,h))return;
 if(a.rev!==undefined){if(!s.fair.r||s.fair.r.done)adventureInput(s,h,a,ops);return}
 if(p.panel&&a.k!=='stop'&&a.k!=='move'&&a.k!=='act')return;
 if(a.k==='talent')grant(s,h,a);
 else if(a.k==='move'&&valid(a.u)&&valid(a.v)){
   const d=max(1,hypot(a.u,a.v));p.u=a.u/d;p.v=a.v/d;
   if(Math.abs(p.u)+Math.abs(p.v)>.1)p.panel=0;
   p.last=s.t;if(a.hold===true){p.holdAt=s.t;p.hold=true}else if(a.hold===false)p.hold=false;
 }else if(a.k==='stop'){p.u=p.v=0;p.hold=false}
 else if(a.k==='act'&&typeof a.hold==='boolean'){p.hold=a.hold;p.holdAt=s.t;if(a.hold)main(s,h)}
 else if(a.k==='skill')cast(s,h);
 else if(a.k==='dash')dash(s,h);
 else if(a.k==='together')union(s,h);
 else if(a.k==='berry'&&!p.heal&&p.hp<maxHp(s)&&s.berries){
   s.berries--;nourish(s,p,36);p.heal=145;
   if(built(s,1)&&s.p[1-h].hp)nourish(s,s.p[1-h],18);
 }
 else if(a.k==='travel'&&Number.isInteger(a.i)&&a.i>=-1&&a.i<islands.length)travel(s,h,a.i);
 else if(a.k==='mark'&&s.dive<0&&Number.isInteger(a.x)&&Number.isInteger(a.y)&&a.x>=0&&a.y>=0&&a.x<=SIDE&&a.y<=SIDE){
   if(s.t-(p.lastMark||-1000)>12){s.mark[h]={x:a.x,y:a.y};p.lastMark=s.t}
 }else if(a.k==='clear')s.mark[h]=null;
}

// Constellations: shared expedition milestones generate a separate personal draft.
// Players claim any time rather than stopping their friend's movement in the world.
export const gatesXp=[5,12,24,39,60,84,115,149,187,228,271,318,367,419,473,530,590,653,722,792,866,946,1030,1120,1220];
export const talents=[
 ['追星','普攻每次多造成 5 点伤害','攻击','#ec783c','blade'],
 ['回音','每三击追加一次星光追击','连击','#a764d8','echo'],
 ['疾风','疾跑和航行速度提高 13%','移动','#2699ce','wind'],
 ['长夏','每 4 秒恢复 3 点生命','生存','#36ae6b','leaf'],
 ['潮汐','主动技能冷却时间缩短 17%','技能','#2874af','time'],
 ['明镜','共鸣后 8 秒内伤害提升 30%','爆发','#d79020','sun'],
 ['破晓','技能半径与威力各增加 20%','范围','#c55084','nova'],
 ['流萤','双人合击额外积累 2 点共鸣','配合','#378e91','spark'],
 ['风刃','冲刺时对沿途敌人造成 28 点伤害','穿行','#d16932','wing'],
 ['逐浪','冲刺冷却时间缩短 12%','移动','#2685bb','wind'],
 ['磐石','受到的伤害减少 2 点','防御','#a27746','sun'],
 ['烈曜','技能与共鸣伤害提升 12%','爆发','#bd5460','nova'],
 ['回春','附近击败敌人时，回复 5 点生命','生存','#369255','leaf']
];
const pending=(s,h)=>gatesXp[s.p[h].level]<=score(s);
export function offer(s,h){
 const p=s.p[h];
 if(!pending(s,h))return [];
 const pool=talents.map((e,i)=>i).filter(i=>p.mods[i]<3);
 let n=(s.seed^(h+1)*19987^(p.level+1)*984203)>>>0;
 return [0,1,2].map(()=>{n=Math.imul(n,1664525)+1013904223>>>0;return pool.splice(n%pool.length,1)[0]});
}
function grant(s,h,a){
 const p=s.p[h];
 if(a.level!==p.level||!offer(s,h).includes(a.card))return;
 p.mods[a.card]++;p.level++;
 fx(s,'star',p,h,a.card,40);
 say(s,h,talents[a.card][1],talents[a.card][0]+'  '+['','Ⅰ','Ⅱ','Ⅲ'][p.mods[a.card]]);
}
function wave(s,f,p,k,radius,wind,dmg,dx=0,dy=0,speed=0){
 s.strikes.push({id:f.j,x:round(p.x),y:round(p.y),r:radius,u:dx,v:dy,spd:speed,k,at:s.t,to:s.t+wind,dmg});
}
function fight(s,f,p,d){
 const boss=f.rank>=0,limit=boss?905:f.quest?773:372;
 if(f.hit)f.hit--;
 if(f.stun){f.stun--;return}
 if(f.open)f.open--;
 if(f.wind){f.wind--;return}
 if(f.cd>0)f.cd--;
 f.moving=0;
 if(!p||d>limit||sq(f.home,p)>limit**2*1.28){
   if((!p||d>limit*1.45)&&!f.quest&&f.hp<f.m)f.hp=min(f.hp+.1,f.m);
   if(sq(f,f.home)>25){
     face(f,f.home);f.x+=f.dx*3;f.y+=f.dy*3;f.fx=f.dx;f.fy=f.dy;f.moving=1;
   }
   return;
 }
 let ang=atan2(p.y-f.y,p.x-f.x);
 f.fx=cos(ang);f.fy=sin(ang);
 const range=boss?(f.rank===0?180:280):f.kind==='wisp'?192:76;
 if(d>range){
   const v=(boss?[111,134,119,143][f.rank]:(f.kind==='wolf'?158:f.elite?139:94))/30;
   if(s.dive>=0)vaultMove(activeVault(s),f,f.fx*v,f.fy*v,17);else{f.x+=f.fx*v;f.y+=f.fy*v}
   f.moving=1;
 }
 if(f.cd>0||d>range+38)return;
 f.turn++;
 if(!boss){
   f.cd=(f.elite?36:f.quest?49:62)+f.j%14;
   const damage=(f.elite?19:f.quest?11:9)+f.j%5+(f.quest?count(s.hearts)*3:0);
   f.wind=f.elite?22:18;
   if(f.quest&&f.kind==='wisp'){
     for(let j=-1;j<=1;j++)wave(s,f,f,2,26,f.wind,damage,cos(ang+j*.38),sin(ang+j*.38),177);
   }else if(f.elite&&f.turn%2){
     const type=f.kind==='wolf'?2:1;
     for(let j=0;j<5;j++)wave(s,f,point(f,123*cos(TAU*j/5),123*sin(TAU*j/5)),type,89,f.wind+j*3,damage);
   }else{
     wave(s,f,p,0,f.elite?117:72,f.wind,damage);
     if(f.quest&&f.kind==='wolf')wave(s,f,point(p,p.u*166,p.v*166),2,86,32,damage);
   }
   return
 }
 const enraged=f.hp<f.m*.49;
 f.cd=(enraged?54:74)+floor(f.rank*4);
 f.wind=enraged?22:29;
 if(f.rank===0){
   if(f.turn%3===1){
     wave(s,f,f,1,192,f.wind,22);
     if(enraged)for(const a of s.p)wave(s,f,a,1,99,44,21)
   }else{
     for(let j=0;j<4;j++)wave(s,f,point(f,f.fx*(j+1)*120,f.fy*(j+1)*120),1,93,f.wind+j*4,17);
   }
 }else if(f.rank===1){
   const n=enraged?10:7;
   for(let j=0;j<n;j++){
     let t=ang+j*TAU/n;
     wave(s,f,f,2,39,f.wind,17,cos(t),sin(t),190);
   }
   if(f.turn%2===0)wave(s,f,p,2,123,25,19);
 }else if(f.rank===3){
   const k=f.turn%3;
   f.wind=23;f.cd=46;
   if(k===0)for(let j=0;j<10;j++){
     const t=ang+TAU*j/10+f.turn*.31;
     wave(s,f,f,4,42,24+j%2*12,27,cos(t),sin(t),219);
   }
   if(k===1)for(const a of s.p)if(a.hp&&near(a,f,855)){
     for(let j=-1;j<2;j++)wave(s,f,point(a,152*j,75*j),4,114,25+9*(j+1),27);
   }
   if(k===2){
     wave(s,f,f,4,211,31,34);
     for(const a of s.p)if(a.hp&&near(a,f,920))wave(s,f,point(a,178*a.u,178*a.v),2,154,49,30);
   }
 }else{
   for(const a of s.p)if(a.hp&&sq(a,f)<890**2){
     wave(s,f,a,3,137,f.wind,26);
     if(enraged)wave(s,f,point(a,a.u*188,a.v*188),3,132,f.wind+21,20);
   }
   if(f.turn%3===0)for(let j=-2;j<=2;j++){
     const t=ang+j*.39;wave(s,f,f,3,50,24,16,cos(t),sin(t),220);
   }
 }
}
function movement(s,p,h){
 for(const k of ['inv','hurt','act','atk','skill','dash','ward','heal','travel','casting','surge','swell'])if(p[k]>0)p[k]--;
 if(p.down){
   if(!--p.down){
     const v=activeVault(s),boss=s.f.find(f=>f.rank>=0&&f.quest&&f.hp);
     let b;
     if(v)b=v.sites[s.rest]||v.sites.S;
     else if(boss)b=point(boss.home,420*(h*2-1),355);
     else if(s.run.ship)b=s.run.ship;
     else if(s.run.live)b=point(mainTask(s).place,246*(h*2-1),167);
     else b=camp(islands.filter(a=>has(s.camps,a.i)).sort((a,b)=>sq(p,a)-sq(p,b))[0]);
     p.x=b.x;p.y=b.y;p.i=v?v.i:land(p.x,p.y);p.inv=147;nourish(s,p,maxHp(s));fx(s,'portal',p,h,0,29);
     say(s,h,v||boss||s.run.live?'重新出发，留意脚下的危险':'营火已将你唤醒，可通过海图返回同伴身边');
   }
   return;
 }
 if(p.mods[3]&&s.t%120===0&&p.hp<maxHp(s))nourish(s,p,p.mods[3]*3);
 if(s.t-p.last>24)p.u=p.v=0;
 if(p.hold&&s.t-p.holdAt>26)p.hold=false;
 if(p.panel)return;
 const d=hypot(p.u,p.v);
 if(d>.05&&!p.dodge){p.dx=p.u/d;p.dy=p.v/d}
 if(d>.05||p.dodge){
   const sp=speed(p,s)/30;
   const vx=p.dodge?p.dx*3.2:p.u,vy=p.dodge?p.dy*3.2:p.v;
   if(s.dive>=0)vaultMove(activeVault(s),p,sp*vx,sp*vy);
   else{
     p.x=clamp(p.x+sp*vx,140,SIDE-140);p.y=clamp(p.y+sp*vy,140,SIDE-140);
     p.i=land(p.x,p.y);
     if(p.i>=0&&!has(s.seen,p.i)){
       s.seen|=1<<p.i;s.coin+=2;
       say(s,h,islands[p.i].guide,'发现新岛 · '+islands[p.i].name,91);fx(s,'coin',p,h,2,30);
     }
     if(s.mark[h]&&sq(s.mark[h],p)<110**2)s.mark[h]=null;
   }
   if(p.dodge){
     if(p.mods[8])for(const f of s.f)if(visible(s,f)&&f.cut!==p.dashAt*2+h&&sq(p,f)<145**2){
       f.cut=p.dashAt*2+h;hit(s,f,h,p.mods[8]*28);
     }
     if(!--p.dodge&&p.seals[1]===1)p.skill=max(0,p.skill-30);
   }
 }
 if(p.hold&&!p.atk&&!p.act&&!p.dodge){
   const target=nearest(s,p,h);
   if(target)attack(s,h,target);
   else if(p.i>=0)main(s,h,true);
 }
}
function evade(s,b,p,h){
 if(!p.hp||!p.dodge||p.parried||b.spd&&sq(p,b)>(b.r+19)**2)return;
 const x=p.dashX-b.x,y=p.dashY-b.y;
 if(x*x+y*y>(b.r+18)**2&&sq(p,b)>(b.r+8)**2)return;
 p.parried=1;s.energy=min(100,s.energy+9);
 const other=s.p[1-h];
 if(other.hp&&near(p,other,650))other.ward=max(other.ward,54);
 fx(s,'parry',p,h,9,33);
}
export function step(s,dt){
 if(s.result)return;
 s.t++;
 if(s.chord&&s.chord.until<s.t)s.chord=null;
 if(s.t%45===0){
   for(const j in s.spent)if(s.spent[j]<s.t)delete s.spent[j];
 }
 for(let h=0;h<2;h++){
   if(!joined(s,h))movement(s,s.p[h],h);
   if(s.guide[h]&&s.guide[h].to<s.t)s.guide[h]=null;
 }
 if(s.fair.r&&!s.fair.r.done){
   fairStep(s,ops);
   if(s.run.start)s.run.start++;
 }else adventureStep(s,ops);
 for(const f of s.f){
   if(s.dive>=0&&!f.quest||f.rank>=0&&s.run.veil)continue;
   if(!f.hp){
     if(f.quest)continue;
     if(f.rank<0&&s.t>f.respawn&&!s.p.some(p=>sq(f.home,p)<475**2)){
       f.x=f.home.x;f.y=f.home.y;f.hp=f.m;f.cd=25;
     }
     continue;
   }
   const d0=s.p[0].hp&&!s.p[0].panel&&!joined(s,0)?sq(f,s.p[0]):Infinity,d1=s.p[1].hp&&!s.p[1].panel&&!joined(s,1)?sq(f,s.p[1]):Infinity;
   const near=min(d0,d1);
   if(near>(f.rank<0?720:1290)**2&&!f.wind&&!f.hit&&!f.open&&!f.stun){
     f.x=f.home.x;f.y=f.home.y;f.moving=0;continue
   }
   fight(s,f,s.p[d0<d1?0:1],Math.sqrt(near));
 }
 for(let i=s.strikes.length-1;i>=0;i--){
   const b=s.strikes[i];if(b.to>s.t)continue;
   let hit=false;
   if(b.spd){b.x+=b.u*b.spd/30;b.y+=b.v*b.spd/30}
   for(let h=0;h<2;h++){
     const p=s.p[h];evade(s,b,p,h);
     if(sq(p,b)<(b.r+9)**2){fall(s,p,b.dmg);hit=true}
   }
   if(!b.spd||hit||s.t-b.to>103){
     if(!b.spd||hit)fx(s,'shock',b,-1,b.r,12);
     s.strikes.splice(i,1);
   }
 }
 if(s.events.length)s.events=s.events.filter(e=>s.t-e[6]<e[7]);
}
function heroView(p){
 return {x:round(p.x),y:round(p.y),i:p.i,dx:round(p.dx*100)/100,dy:round(p.dy*100)/100,u:round(p.u*100)/100,v:round(p.v*100)/100,
   hp:p.hp,down:p.down,atk:p.atk,combo:p.combo,act:p.act,ward:p.ward,dash:p.dash,skill:p.skill,hurt:p.hurt,casting:p.casting,dodge:p.dodge,heal:p.heal,travel:p.travel,surge:p.surge,mods:p.mods,level:p.level,seals:p.seals,panel:p.panel,swell:p.swell,blaze:p.blaze};
}
export function view(s,h){
 const p=s.p[h],f=[],hits=[],spent=[];
 for(const e of s.f)if(visible(s,e)&&sq(p,e)<(e.rank<0?886:1150)**2)
   f.push([e.j,FOES.indexOf(e.kind),round(e.x),round(e.y),Math.ceil(e.hp),e.m,round(e.fx*100),round(e.fy*100),e.moving,e.wind,e.hit,e.open,e.stun,e.elite||0]);
 for(const b of s.strikes)if(sq(p,b)<940**2)hits.push([round(b.x),round(b.y),b.r,b.k,b.to-s.t,b.to-b.at,round(b.u*100),round(b.v*100),b.spd]);
 if(s.dive<0)for(const j in s.spent)if(sq(p,mapFor(s.seed).items[j])<940**2)spent.push(+j);
 const a=interactable(s,h);
 const memo=s.letter&&s.letter[3]!==h&&s.t-s.letter[2]<420?s.letter:null;
 return {t:s.t,seed:s.seed,p:s.p.map(heroView),route:s.route,log:s.log,run:s.run,rev:s.rev,dive:s.dive,medals:s.medals,renown:s.renown,echoes:s.echoes,f,hits,spent,events:s.events.filter(e=>(p.x-e[2])**2+(p.y-e[3])**2<960**2),
  gates:s.gates,jobs:s.jobs,camps:s.camps,active:s.active,hearts:s.hearts,stars:s.stars,seen:s.seen,chests:s.chests,ore:s.ore,berries:s.berries,coin:s.coin,edge:s.edge,armor:s.armor,kills:s.kills,energy:s.energy,
  mark:s.mark,memo,chord:s.chord,fair:fairView(s),guide:s.guide[h],cards:offer(s,h),act:[a.label,a.o?round(a.o.x):0,a.o?round(a.o.y):0,a.code],result:s.result};
}

const ops={fx,say,nourish,fall,wave,enemy,maxHp,score,offer,radiusHit,nearest,interactable};
export function bot(s,h,dt){return s.fair.r?fairBot(s,h):companion(s,h,ops)}
// Deterministic user-side driver used by local replay tests only.
export function driver(s,h){return s.fair.r?fairBot(s,h):companion(s,h,ops,true)}
