// 星海双翼 · authoritative flight simulation. Angles are radians, meters
// are logical pixels on a 1280×720 field, time is advanced in 1/30 s steps.
import {SCORE,SEGMENT} from './route.js'
export {SEGMENT}
export const TAU=Math.PI*2,END=1800,LIFE=100;
export const WORLD=['晨光群岛','琉璃雨林','熔金天轨','霜月冰峡','雷鸣云寺','星海浮城'];
export const BOSS=['巡空巨鲸','千瓣蝶后','焚日狮鹫','凛霜白麒','鸣空龙王','暮星要塞'];
export const NAMES=['曙隼','潮鳐'],COLOR=['#ffb449','#52efff'];
export const ARMOR=[2200,2820,3450,4250,4860,5700];
export const STICK=[137,584], BUTTONS=[[1157,600,80],[974,614,57],[1167,439,60]];
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const distance=(x,y)=>Math.hypot(x,y);
export const mix=(a,b,t)=>a+(b-a)*t;
export const round=Math.round;
export const left=(n,dt)=>Math.max(0,n-dt);
export const inRange=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<=r*r;
export {create,input,step,view,bot}
function random(s) {
  s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
  return s.seed/4294967296;
}
function pilot(i){
  return {x:i?290:226,y:i?420:248,vx:0,vy:0,dx:0,dy:0,ttl:0,
    hp:LIFE,guard:0,immune:0,hurt:0,cd:0,dash:0,dashCd:0,mx:0,my:0,
    rescue:0,gun:0,last:[-90,0,0],burst:0,pulse:0,points:0,
    mods:Array(12).fill(0),orbit:0,regen:0,surge:0,shots:0,drone:i*.43,lastDrone:[-90,0,0],
    botClock:0,botSkill:0,beam:1.2};
}
function create(seed) {
  const s={seed:seed>>>0,tick:0,t:0,age:0,stage:0,mode:0,schedule:1,
    p:[pilot(0),pilot(1)],e:[],b:[],pick:[],lanes:[],marks:[],boss:null,id:0,
    gate:null,feathers:0,launch:null,reinforce:1.2,energy:18,ask:-1,window:0,combo:0,boost:0,stars:0,events:[],serial:0,drafts:0,draft:null,result:null};
  for(let j=0;j<3;j++)addEnemy(s,0,235+j*48,-137+j*114,j%2?1:-1);
  s.launch={...capture(s),seed:seed>>>0};
  return s;
}
function event(s,kind,x,y,value=0) {
  s.events.push([++s.serial,kind,round(x),round(y),value,s.tick]);
  if(s.events.length>7)s.events.shift();
}
// Both pilots draw separate hands and install independently. At least one
// upgradeable module returns to the hand whenever a stack is available.
const PERKS=[
  ['双生僚翼','#62ffba','僚机自动追击敌机','每阶增加 1 架僚机'],
  ['棱光折射','#df9aff','每三炮折射一道光束','每阶追加 60% 伤害'],
  ['疾风涡轮','#64d9ff','闪避后 2 秒射速加快','每阶射速+35% 冷却-0.6秒'],
  ['流星护环','#78aaff','星环挡伤，每 15 秒补满','每阶多抵挡 1 次伤害'],
  ['星尘磁芯','#ffc962','拾取范围每阶扩大 110','拾取后双机每阶回血 3 点'],
  ['双翼共振','#fb8dbd','双机连线更远，充能更快','每阶合击延长 0.4 秒'],
  ['焰心弹头','#ff865a','每四炮引爆附近的敌机','每阶增加 12 点范围伤害'],
  ['聚能晶格','#ffe47b','主炮光束持续增强','每阶主炮伤害 +18%'],
  ['赤羽弹舱','#ff9a43','强化曙隼的焰雨齐射','每阶追加 3 枚追踪弹'],
  ['守护回响','#54faff','护翼持续每阶延长 0.6 秒','开启时每阶多回复 5 点'],
  ['破阵长枪','#ffc580','每七炮贯穿前方一列敌机','每阶追加 24 点贯穿伤害'],
  ['月轮反斩','#8ad0ff','闪避时发射一轮月刃','每阶前方敌机受伤 16 点'],
  ['双星电弧','#ff8db9','双机连线时每三秒放电','每阶向目标放电 28 点']
];
// 8 denotes the pilot's unique weapon, 9..11 shared rare modules.
export function perk(k,i){return PERKS[k<8?k:k===8?8+i:k+1];}
export function iconId(k,i){return k<8?k:k===8?k+i:k+2;}
export const PAIRS=[7,6,10,8,5,4,1,0,3,11,2,9];
export const BOOSTS=['僚机火力翻倍','爆炸范围扩大','闪避清除近弹','绝技再造护环','拾取额外充能','拾取额外充能','爆炸范围扩大','僚机火力翻倍','绝技再造护环','电弧贯穿全屏','闪避清除近弹','电弧贯穿全屏'];
function draft(s) {
  const options=s.p.map((p,i)=>{
    p.dx=p.dy=p.vx=p.vy=p.ttl=0;
    const pool=p.mods.map((_,k)=>k).filter(k=>p.mods[k]<3);
    const stack=pool.filter(k=>p.mods[k]>0);
    const hand=[!s.drafts?8:stack.length?stack[Math.floor(random(s)*stack.length)]:pool[Math.floor(random(s)*pool.length)]];
    // Rotate between a guaranteed recipe, a role specialty and a wild card.
    const pair=pool.filter(k=>!p.mods[k]&&p.mods[PAIRS[k]]&&!hand.includes(k));
    if(pair.length&&random(s)<.72)hand.push(pair[Math.floor(random(s)*pair.length)]);
    const role=i===0?[0,1,6,7,9,11]:[2,3,4,5,10,11];
    const subset=pool.filter(k=>role.includes(k)&&!hand.includes(k));
    if(hand.length===1&&subset.length)hand.push(subset[Math.floor(random(s)*subset.length)]);
    while(hand.length<3) {
      const k=pool[Math.floor(random(s)*pool.length)];
      if(!hand.includes(k))hand.push(k);
    }
    const j=Math.floor(random(s)*3);
    [hand[0],hand[j]]=[hand[j],hand[0]];
    return hand;
  });
  s.draft={id:++s.drafts,options,choice:[-1,-1],timer:15,lock:0};
  event(s,15,640,297);
}
function advanceDraft(s,dt) {
  const d=s.draft;
  d.timer=left(d.timer,dt);
  if(!d.timer)for(let i=0;i<2;i++)if(d.choice[i]<0)d.choice[i]=0;
  if(d.choice.includes(-1))return;
  if(!d.lock) {
    d.lock=.95;event(s,16,640,292);
  } else {
    d.lock=left(d.lock,dt);
    if(!d.lock) {
      for(let i=0;i<2;i++) {
        const p=s.p[i],k=d.options[i][d.choice[i]];
        p.mods[k]++;
        if(k===3){p.orbit=p.mods[3];p.regen=15;}
        if(p.hp>0)p.immune=Math.max(1.8,p.immune);
      }
      s.draft=null;
      if(!s.age)s.launch=capture(s);
    }
  }
}
// Top and bottom edges reserve room for the cockpit readouts.
const HULL=[31,30,84,24,121,0,61,97,76,118], RADIUS=[23,20,39,22,39,108,32,32,32,34];
function addEnemy(s,k,y,delay=0,sign=1) {
  if(s.e.length>=13)return;
  const x=(s.age<.2?1090:1340)+delay, life=round(HULL[k]*(1+s.stage*.157));
  s.e.push({id:++s.id,k,x,y,home:y,origin:x,dir:sign,hp:life,max:life,
    age:0,cool:.72+random(s)*.93,flash:0,turn:random(s)*TAU});
  return s.e.at(-1);
}
// Alternate side entries with steep descents. Flights cross the visible
// playfield before they can fire. A pilot moving forward shortens engagement
// range, but has less time to avoid a closing wing.
function swoop(s,k,y,d,wave=0) {
  const e=addEnemy(s,k,y,0,d);
  if(!e)return;
  e.side=d;e.origin=e.x=round(902+random(s)*216+wave*42);
  e.y=d>0?-74-wave*94:789+wave*94;
  e.span=.93+wave*.32+random(s)*.24;
  e.start=e.y;e.cool=e.span+.21;
}
function drop(s,x,y,k) {
  if(s.pick.length>=9)s.pick.shift();
  s.pick.push({id:++s.id,x:clamp(x,115,1370),y:clamp(y,139,536),k,age:0});
}
function warning(s,y,width=36,delay=1.45,duration=.54,k=0,slope=0,source=0) {
  if(s.lanes.length>=5)return;
  s.lanes.push({id:++s.id,y:clamp(y,120,k===3?851:554),w:width,t:delay,max:delay,duration,k,slope,source});
}
function rayDistance(z,x,y){
  if(z.k===3)return Math.abs(x-z.y);
  return Math.abs(y-z.y-(x-480)*z.slope);
}
function hoops(s,y){
  const high=y<316;
  const a=round(281+random(s)*153),b=round(485+random(s)*190);
  const pts=[{x:high?a:b,y},{x:high?b:a,y:round((high?438:206)+random(s)*43-21)}];
  s.gate={pts,time:6.5,done:0};
  event(s,20,480,326);
}
function gates(s,dt){
  const g=s.gate;
  if(!g)return;
  g.time-=dt;
  for(let i=0;i<2;i++){
    const p=s.p[i],q=g.pts[i];
    if(!p.hp||(g.done&(1<<i))||!inRange(p,q,64))continue;
    g.done|=1<<i;
    p.points+=75;charge(s,4);event(s,21,q.x,q.y,i);
  }
  if(g.done===3){
    for(const p of s.p){p.points+=125;heal(p,7);}
    s.feathers++;s.stars+=6;s.boost=Math.max(6,s.boost);
    event(s,22,500,328,s.feathers);
  }
  if(g.time<=0||g.done===3)s.gate=null;
}
function mark(s,i) {
  const p=s.p[i];
  if(p.hp && s.marks.length<3)s.marks.push({id:++s.id,x:p.x,y:p.y,t:1.64,r:78});
}
function group(s,kind,y,extra) {
  const a=(k,Y,offset=0,d=1)=>addEnemy(s,k,Y,offset,d);
  switch(kind) {
    case 'gate':hoops(s,y);break;
    case 'sprout':swoop(s,6,y,y>330?1:-1);break;
    case 'crystal':swoop(s,7,y,y>330?-1:1);break;
    case 'storm':swoop(s,8,y,y>330?1:-1);break;
    case 'petal':a(6,y);swoop(s,0,y+46,-1);swoop(s,0,y-46,1);break;
    case 'wing':for(const d of [-1,1]){swoop(s,2,y+d*94,d);a(1,y-d*122,111,d);} break;
    case 'arcs':for(let j=0;j<6;j++)a(j%3===2?1:0,177+(j%3)*152,127*Math.floor(j/3),j%3===2?-1:1);break;
    case 'diagonal':warning(s,y,34,1.64,.46,4,.29*extra);break;
    case 'vertical':warning(s,y,43,1.58,.43,3);break;
    case 'cross':warning(s,y,30,1.74,.47,4,.31);warning(s,y,30,1.74,.47,4,-.31);break;
    case 'icewall':
      for(let j=0;j<4;j++)if(Math.abs(180+j*96-y)>55)warning(s,180+j*96,34,1.62,.49,2);
      break;
    case 'line':
      for(let j=0;j<3;j++)a(0,y+j*9,j*111,j%2?1:-1);
      break;
    case 'pair':a(0,y-79);a(0,y+79,0,-1);break;
    case 'wedge':
      a(2,y);for(const d of [-1,1])a(0,y+d*95,95,d);break;
    case 'arc':
      for(let j=-2;j<=2;j++)a(0,y+j*74,86*Math.abs(j),j<0?-1:1);
      break;
    case 'bomber':a(2,y);break;
    case 'dive':{
      const d=y<315?1:-1;
      swoop(s,1,y,d);swoop(s,1,y,d,1);break;
    }
    case 'mine':a(3,y);break;
    case 'ace':swoop(s,4,y,y>315?1:-1);break;
    case 'ray':warning(s,y,37,1.65,.52);break;
    case 'split':warning(s,y-118,33,1.9,.54);warning(s,y+118,33,1.9,.54);break;
    case 'gift':drop(s,1280,y,extra);break;
  }
}
function targetPlayer(s,x,y) {
  const [a,b]=s.p;
  if(a.hp<=0)return b;
  if(b.hp<=0)return a;
  return (a.x-x)**2+(a.y-y)**2<(b.x-x)**2+(b.y-y)**2?a:b;
}
function bullet(s,x,y,angle,speed,k=0) {
  if(s.b.length>=35 || s.combo>0 || x<25)return;
  s.b.push({id:++s.id,x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,k,age:0});
}
function fan(s,x,y,count,spread,speed,k=0,target=null) {
  const p=target||targetPlayer(s,x,y);
  const angle=Math.atan2(p.y-y,Math.min(-55,p.x-x));
  for(let j=0;j<count;j++)bullet(s,x,y,angle+(j-(count-1)*.5)*spread,speed,k);
}
function circleFire(s,x,y,count,angle,speed,k=0) {
  for(let j=0;j<count;j++)bullet(s,x,y,angle+TAU*j/count,speed,k);
}
function flyEnemy(s,e,dt) {
  const k=e.k;
  let age=e.age+=dt;
  e.flash=left(e.flash,dt);
  if(e.side){
    const f=clamp(e.age/e.span,0,1);
    e.x=e.origin+52*Math.sin(f*Math.PI)-f*123;
    e.y=mix(e.start,e.home,f*f*(3-2*f));
    if(f<1){e.cool-=dt;return;}
    e.side=0;e.age=age=0;e.turn=0;
  }
  if(k===6){
    e.x-=dt*(age<2.2?173:118);
    e.y=clamp(e.home+Math.sin(age*2.83+e.turn)*75,118,549);
  } else if(k===7||k===8){
    e.x-=dt*(e.x>1064?257:age<4?34:164);
    e.y=clamp(e.home+Math.sin(age*2+e.turn)*(k===7?15:47),127,540);
  } else if(k===9){
    if(!s.boss){e.hp=0;return;}
    e.x=s.boss.x-130+39*Math.sin(age*3);
    e.y=s.boss.y+e.dir*(116+27*Math.cos(age*2));
  } else if(k===0) {
    e.x-=dt*(153+14*s.stage);
    e.y=e.home+Math.sin(age*2.55+e.turn)*34;
  } else if(k===1) {
    e.x-=dt*(255+17*s.stage);
    e.y=e.home+e.dir*(132-132*Math.cos(age*1.59));
  } else if(k===2 || k===4) {
    e.x-=dt*(e.x>1010?150:age>(k===4?12:9)?210:52);
    e.y=clamp(e.home+Math.sin(age*(k===4?1.97:1.4)+e.turn)*(k===4?101:42),138,534);
  } else {
    e.x-=dt*159;e.y=e.home+Math.sin(age*2.1+e.turn)*56;
  }
  e.cool-=dt;
  if(e.x<1190 && e.x>195 && e.cool<=0) {
    if(k===6 && e.x<965){
      if(!e.marked){
        e.marked=true;
        for(let j=0;j<5;j++)bullet(s,e.x-21,e.y,Math.PI+(j-2)*.45,151,3);
        e.cool=1.74;
      }else{
        circleFire(s,e.x,e.y,10,age*.7,164,3);e.hp=-1;event(s,0,e.x,e.y,1);
      }
    }
    if(k===7){
      warning(s,e.y,29,1.82,.56,5,0,e.id);
      e.cool=3.34;
    }
    if(k===8){
      warning(s,targetPlayer(s,e.x,e.y).x,37,1.51,.38,3,0,e.id);
      e.cool=2.66;
    }
    if(k===9){
      fan(s,e.x,e.y,3,.18,271,2);e.cool=2.5;
    }
    if(k===0){fan(s,e.x-23,e.y,1,0,230+s.stage*20);e.cool=2.65;}
    if(k===1){fan(s,e.x-23,e.y,1,0,263,1);e.cool=3;}
    if(k===2){fan(s,e.x-28,e.y,3,.24,206+18*s.stage);e.cool=2.24;}
    if(k===3 && e.x<665){
      circleFire(s,e.x,e.y,9,.32*age,174,1);e.hp=-1;event(s,0,e.x,e.y,1);
    }
    if(k===4) {
      if(!e.marked){e.marked=true;mark(s,e.id%2);}
      fan(s,e.x-26,e.y,5,.19,235,1);e.cool=1.89;
    }
  }
}
// Launch records deliberately omit bullets, timers, pressed keys and events.
// A flight resumes before a chapter, its loadout draft or its guardian.
function capture(s,kind=s.mode) {
  return {v:2,stage:s.stage,kind,seed:s.seed,tick:s.tick,stars:s.stars,
    feathers:s.feathers,energy:s.energy,crew:s.p.map(p=>[p.points,p.hp,p.mods.slice()])};
}
export function save(s){return s.result?null:s.launch;}
export function saveLabel(s) {
  const {stage,kind}=s.launch;
  return '第 '+(stage+1)+' 关 · '+(kind===1?BOSS[stage]:WORLD[stage])+(kind===2?' · 装配':'');
}
export function restore(r) {
  const valid=(v,m)=>Number.isInteger(v)&&v>=0&&v<=m;
  if(!r||r.v!==2||r.result||!valid(r.stage,5)||!valid(r.kind,2)||!valid(r.seed,4294967295)||
      !valid(r.tick,END*30)||!valid(r.stars,10000)||!valid(r.feathers,12)||
      !Number.isFinite(r.energy)||r.energy<0||r.energy>100||!Array.isArray(r.crew)||r.crew.length!==2)return null;
  const count=r.stage*2+(r.kind===1?1:r.kind===2?-1:0);
  for(const u of r.crew){
    if(!Array.isArray(u)||u.length!==3||!valid(u[0],9999999)||!Number.isFinite(u[1])||
       u[1]<1||u[1]>100||!Array.isArray(u[2])||u[2].length!==12||
       !u[2].every(n=>valid(n,3))||u[2].reduce((a,b)=>a+b,0)!==count)return null;
  }
  const s=create(r.seed);
  if(r.stage===0&&r.kind===0)return s;
  Object.assign(s,{stage:r.stage,seed:r.seed,tick:r.tick,t:r.tick/30,stars:r.stars,
    feathers:r.feathers,energy:r.energy,schedule:0,e:[],id:0,drafts:count});
  for(let i=0;i<2;i++){
    const p=s.p[i],[points,hp,mods]=r.crew[i];
    p.points=points;p.hp=hp;p.mods=mods.slice();p.orbit=mods[3];p.regen=15;p.immune=1.8;
  }
  if(r.kind===1)guardian(s);
  else{
    s.launch=capture(s,r.kind);
    if(r.kind===2)draft(s);
  }
  return s;
}
function beginBoss(s) {
  for(const e of s.e)event(s,0,e.x,e.y,1);
  // The maintenance shuttle repairs battered engines, not players already at
  // full strength. The same reset is used by an uninterrupted playthrough.
  s.e=[];s.b=[];s.lanes=[];s.marks=[];s.pick=[];s.gate=null;
  s.p=s.p.map((p,i)=>({...pilot(i),points:p.points,mods:p.mods,orbit:p.mods[3],regen:15,
    immune:1.8,hp:Math.max(50,Math.min(100,p.hp+16))}));
  s.energy=clamp(s.energy+s.combo*20,18,100);
  s.combo=s.boost=s.window=0;s.ask=-1;
  guardian(s);
}
function guardian(s) {
  s.mode=1;s.age=SEGMENT[s.stage];
  const hp=ARMOR[s.stage];
  s.boss={x:1430,y:320,k:5,hp,max:hp,phase:0,time:0,life:0,
    flash:0,guard:1.53,fire:.74,special:1.56,turn:0,lock:320,meteor:5.1};
  s.launch=capture(s);
  event(s,6,1010,325,s.stage);
}
export function boundaries(stage){return stage>=4?[.68,.33]:[.54];}
function changePhase(s,b) {
  b.phase++;b.time=0;b.guard=.83;b.fire=.77;b.special=.62;b.turn=0;
  s.b=[];s.lanes=[];s.marks=[];s.e=[];
  event(s,7,b.x,b.y,b.phase);
  drop(s,Math.min(b.x-100,850),b.y,1);
}
function updateBoss(s,dt) {
  const b=s.boss,stage=s.stage;
  b.life+=dt;b.time+=dt;b.guard=left(b.guard,dt);b.flash=left(b.flash,dt);
  if(b.hp<b.max*boundaries(stage)[b.phase])changePhase(s,b);
  const q=b.phase,t=b.time,a=b.life;
  const approach=Math.max(0,1-a/1.53);
  let x=1022+Math.cos(a*.71)*49,y=325+Math.sin(a*.93)*89;
  if(stage===1){x=974+Math.sin(a*1.35)*98;y=326+Math.sin(a*1.42)*114;}
  if(stage===2 && b.special<.05 && b.special>-.94 && b.turn%2===1) {
    x-=Math.sin(Math.PI*(.05-b.special)/.99)*422;
    y=b.lock;
  }
  if(stage===3){x=992+Math.sin(a*.65)*63;y=330+Math.sin(a*.78)*114;}
  if(stage===4){x=920+Math.sin(a*.89)*120;y=320+Math.cos(a*1.46)*118;}
  if(stage===5){y=345+Math.sin(a*.93)*42;}
  b.x=x+380*approach*approach;
  b.y+=clamp(y-b.y,-dt*269,dt*269);
  if(b.guard>0)return;
  b.fire-=dt;b.special-=dt;b.meteor-=dt;
  if(b.meteor<=0) {
    mark(s,(b.turn+q)%2);
    if(stage>1 || q)mark(s,1-(b.turn+q)%2);
    b.meteor=8.3-stage*.47-q*.43;
  }
  if(b.fire<=0) {
    const from=b.x-(stage===5?122:80),at=b.y+Math.sin(t*3)*33;
    const target=s.p[(Math.floor(t*.75)+stage)%2];
    if(stage===0) {
      fan(s,from,at,3+q*2,.185,234+q*15,0,target.hp>0?target:null);
      if(q)bullet(s,from,at,Math.PI+Math.sin(t)*.43,300,1);
      b.fire=1.55-.24*q;
    } else if(stage===1){
      for(let j=0;j<6+q;j++)bullet(s,from,at,Math.PI+.36*(j-2.5)+.21*Math.cos(t*2),171+q*21,3);
      if(q)fan(s,from,at,1,0,278);
      b.fire=1.36-.19*q;
    } else if(stage===2) {
      for(const dir of [-1,1])fan(s,from,at+70*dir,2+q,.167,249+q*20,1);
      b.fire=1.39-.21*q;
    } else if(stage===3) {
      // Faceted bolts reflect once from the lower or upper edge.
      for(let j=-2;j<=2;j++)bullet(s,from,at,Math.PI+.49*j+.3*Math.sin(t),252+q*38,4);
      if(q)fan(s,from,b.y,2,.2,302,2);
      b.fire=1.56-.33*q;
    } else if(stage===4) {
      const aim=target.hp?target:targetPlayer(s,from,at);
      fan(s,from,at,2+q,.23,308+q*17,2,aim);
      if(q)circleFire(s,b.x-22,b.y+54,7+q,t,177,0);
      b.fire=1.13-.15*q;
    } else {
      for(let j=-3;j<=3;j++)bullet(s,from,at,Math.PI+j*.27+Math.sin(t*2.9)*.4,211+q*22,j===0?2:0);
      if(q)fan(s,from+32,b.y-94,1,0,295,1);
      b.fire=1.21-.15*q;
    }
  }
  if(b.special<=0) {
    const target=s.p[(b.turn+q)%2],focus=target.hp?target:targetPlayer(s,b.x,b.y),cy=focus.y;
    if(stage===0) {
      warning(s,cy,39,1.51,.6);
      if(q)warning(s,cy<331?cy+187:cy-187,28,1.77,.63);
      if(b.turn%2===1)addEnemy(s,1,cy<310?470:170,0,cy<310?-1:1);
      b.special=5.7-q*.6;b.turn++;
    } else if(stage===1){
      for(const d of [-1,1])addEnemy(s,6,312+134*d,-310,d);
      if(q)warning(s,cy,28,1.72,.44,4,b.turn%2 ? .22:-.22);
      b.turn++;b.special=4.55-q*.47;
    } else if(stage===2) {
      if(b.turn%2===0) {
        b.lock=clamp(cy,178,483);warning(s,b.lock,49,1.14,.63,1);
        b.turn++;b.special=1.1;
      } else if(b.special<=-.95) {
        circleFire(s,b.x,b.y,16+q*4,t*.81,207,1);
        b.turn++;b.special=3.32-.39*q;
      }
    } else if(stage===3){
      if(b.turn%2===0) {
        addEnemy(s,7,207,-321);addEnemy(s,7,464,-283);
        if(q)warning(s,325,38,2.14,.56,2);
      }else{
        const slot=Math.floor(random(s)*4);
        group(s,'icewall',180+slot*96);
      }
      b.turn++;b.special=4.37-q*.32;
    } else if(stage===4){
      if(b.turn%2===0){
        // A staggered thunder roll. Flying through its wake is safe.
        const dir=focus.x<450?1:-1;
        for(let j=0;j<3+q;j++)warning(s,focus.x+dir*j*134,44,1.16+.27*j,.33,3);
      }else{
        group(s,'cross',clamp(cy,251,406));
        if(q>0)addEnemy(s,8,cy<320?430:203,-282);
      }
      b.turn++;b.special=3.96-q*.29;
    } else {
      if(q===2&&b.turn%2===0) {
        const slot=1+Math.floor(random(s)*3);
        for(let j=0;j<5;j++)if(j!==slot)warning(s,137+j*103,53,2.12,.65,2);
      } else if(b.turn%2===0) {
        for(const d of [-1,1])addEnemy(s,9,b.y+d*96,-420,d);
        if(q)warning(s,cy,36,1.72,.47,4,cy<310 ? .28:-.28);
      } else {
        group(s,'cross',320);
        if(q===2)warning(s,focus.x,38,1.57,.42,3);
        fan(s,b.x-75,b.y,7,.19,204,1);
      }
      b.turn++;b.special=4.15-.36*q;
    }
  }
}
function heal(p,n){if(p.hp>0)p.hp=Math.min(LIFE,p.hp+n);}
function charge(s,n){
  if(!s.combo)s.energy=Math.min(100,s.energy+n);
}
function hit(s,i,dmg) {
  const p=s.p[i];
  if(!p.hp || p.immune>0 || s.combo>0)return;
  if(p.guard>0) {
    p.immune=.19;heal(p,1.5);s.p[1].points+=5;charge(s,1.1);
    return;
  }
  if(p.orbit>0) {
    p.orbit--;p.immune=.75;event(s,17,p.x,p.y,i);return;
  }
  p.hp=Math.max(0,p.hp-dmg);p.immune=1.03;p.hurt=.36;
  event(s,p.hp===0?3:2,p.x,p.y,i);
  if(p.hp===0){p.burst=0;p.dash=0;p.rescue=0;p.guard=0;}
}
function revive(s,i) {
  const p=s.p[i];
  p.hp=58;p.rescue=0;p.immune=3;p.hurt=0;p.guard=0;
  s.p[1-i].points+=110;
  event(s,4,p.x,p.y,i);
}
function resonance(s){return s.p[0].mods[5]+s.p[1].mods[5];}
function linked(s) {
  return !!(s.p[0].hp && s.p[1].hp && inRange(s.p[0],s.p[1],236+62*resonance(s)));
}
function strike(s,i,e,damage) {
  if(!e || e.hp<=0 || e.guard>0)return;
  const p=s.p[i],dmg=damage*(s.boost?1.38:1)*(linked(s)?1.13:1);
  // Artillery turrets can be shot off the citadel. The central core is
  // never invulnerable if pilots prefer to focus their fire instead.
  const actual=e.k===5&&s.stage===5&&s.e.some(z=>z.hp>0&&z.k===9)?dmg*.62:dmg;
  const useful=Math.min(e.hp,actual);
  e.hp=Math.max(0,e.hp-actual);e.flash=.082;
  p.points+=round(useful);charge(s,.022*useful/(1+.094*s.stage));
  if(e.hp>0 || e.k===5)return;
  if(e.k===7||e.k===8){
    const n=s.lanes.length;
    s.lanes=s.lanes.filter(z=>z.source!==e.id||z.t<=0);
    if(s.lanes.length<n){event(s,28,e.x,e.y,i);p.points+=45;}
  }
  if(e.k===9&&s.boss){event(s,26,e.x,e.y,i);strike(s,i,s.boss,97);}
  s.stars++;p.points+=e.k===4?90:25;
  event(s,0,e.x,e.y,e.k);
  const r=random(s);
  if(r<.035 || e.k===4)drop(s,e.x,e.y,1);
  else if(r<.074)drop(s,e.x,e.y,2);
  else if(r<.223 || e.k===2)drop(s,e.x,e.y,0);
}
function choose(s,p,wide=false,except=null) {
  let best=null,weight=Infinity;
  const inspect=e=>{
    if(!e||e===except||e.hp<=0||e.y<105||e.y>561||e.x>(e.k===5?1306:1193)||e.guard>0)return;
    const dx=e.x-p.x,dy=Math.abs(e.y-p.y),boss=e.k===5;
    if(!wide && (dx<14 || dy>Math.max(101,dx*.72)+(boss?99:0)))return;
    if(wide && dx< -175)return;
    const priority=e.k===9?145:e.k>=6&&dy<112?165:0;
    const cost=Math.abs(dx)+dy*1.52+(dx<0?310:0)+(boss?37:0)-priority;
    if(cost<weight){weight=cost;best=e;}
  };
  inspect(s.boss);
  for(const e of s.e)inspect(e);
  return best;
}
function shoot(s,i,p,dt) {
  p.gun-=dt;p.pulse-=dt;
  if(p.gun<=0) {
    const e=choose(s,p,i===1 || s.combo>0);
    const alt=i===1?choose(s,p,true,e):null;
    const to=e?[round(e.x),round(e.y)]:[1340,round(p.y)];
    p.last=[s.tick,...to];
    if(alt && e){p.last.push(round(alt.x),round(alt.y));strike(s,i,alt,5.2);}
    const range=e?distance(e.x-p.x,e.y-p.y):0;
    // Main guns lose intensity over long distances. Closing in is rewarded,
    // skills, drones and the tandem beam retain their full range.
    const focus=!e||e.k===5?1:clamp(1.81-range*.00168,.45,1.2);
    const damage=(i?8.6:5.1)*(1+p.mods[7]*.18)*focus;
    if(e) {
      p.shots++;
      if(p.mods[9]&&p.shots%7===0){
        const dx=Math.max(163,e.x-p.x),slope=(e.y-p.y)/dx;
        event(s,23,1320,p.y+(1320-p.x)*slope,i);
        const strikeLine=z=>{
          if(z===e||(z.x>p.x-90&&Math.abs(z.y-(p.y+(z.x-p.x)*slope))<(z.k===5?135:81)))
            strike(s,i,z,24*p.mods[9]);
        };
        if(s.boss)strikeLine(s.boss);
        for(const z of s.e)strikeLine(z);
      }
      if(p.mods[1] && p.shots%3===0) {
        const split=choose(s,p,true,e)||e;
        event(s,18,split.x,split.y,i);strike(s,i,split,damage*.6*p.mods[1]);
      }
      if(p.mods[6] && p.shots%4===0) {
        event(s,19,e.x,e.y,i);
        const blast=12*p.mods[6],radius=p.mods[1]?241:136;
        if(s.boss && inRange(s.boss,e,radius))strike(s,i,s.boss,blast);
        for(const z of s.e)if(inRange(z,e,radius))strike(s,i,z,blast);
      }
    }
    strike(s,i,e,damage);
    p.gun+=(i ? .32:.17)/(1+(p.surge ? .35*p.mods[2]:0));
  }
  if(p.mods[0] && (p.drone-=dt)<=0) {
    const e=choose(s,p,true);
    if(e) {
      p.lastDrone=[s.tick,round(e.x),round(e.y)];p.drone=.77;
      strike(s,i,e,(p.mods[7]?12.8:6.4)*p.mods[0]);
    }
  }
  if(p.mods[11]&&(p.beam-=dt)<=0&&linked(s)) {
    const e=choose(s,p,true);
    if(e){
      p.beam=3;
      event(s,25,e.x,e.y,i);
      if(p.mods[9]){
        if(s.boss)strike(s,i,s.boss,p.mods[11]*28);
        for(const z of s.e)if(z.x<1215)strike(s,i,z,p.mods[11]*28);
      }else strike(s,i,e,28*p.mods[11]);
    }
  }
  if(p.burst>0 && p.pulse<=0) {
    const e=choose(s,p,true);
    if(e) {
      event(s,5,e.x,e.y,p.burst%2);
      strike(s,i,e,p.guard?21:16);
      for(const z of s.e)if(z!==e && inRange(z,e,127))strike(s,i,z,8);
    }
    p.pulse=.146;p.burst--;
  }
  if(s.combo>0) {
    const e=choose(s,p,true);
    if(e)strike(s,i,e,dt*54);
    for(const z of s.e)if(z!==e && z.x<1180)strike(s,i,z,dt*16);
  }
}
function skill(s,i,k,aim=null) {
  const p=s.p[i];
  if(s.mode===2)return;
  if(k===2) {
    if(s.energy<100 || s.combo>0)return;
    const down=s.p.findIndex(p=>p.hp===0);
    if(down>=0) {
      revive(s,down);s.ask=-1;s.energy=0;s.window=0;return;
    }
    if(s.ask===i)return;
    if(s.ask===-1){s.ask=i;s.window=4.5;event(s,9,p.x,p.y,i);return;}
    s.energy=0;s.combo=2.75+resonance(s)*.4;s.ask=-1;s.window=0;s.b=[];
    for(const q of s.p)heal(q,7);
    event(s,10,634,328,i);
    return;
  }
  if(!p.hp)return;
  if(k===1 && p.dashCd<=0) {
    const perfect=!p.immune&&!p.guard&&!s.combo&&(
      s.b.some(b=>inRange(b,p,68))||
      s.marks.some(z=>z.t>0&&z.t<.24&&inRange(p,z,z.r))||
      s.lanes.some(z=>z.t>0&&z.t<.24&&rayDistance(z,p.x,p.y)<z.w+7));
    if(perfect){p.points+=70;charge(s,9);event(s,29,p.x,p.y,i);}
    p.dashCd=3.65-p.mods[2]*.6;p.dash=.19;if(p.mods[2])p.surge=2.19;p.immune=Math.max(.64,p.immune);
    // Include heading in the same reliable packet as the dodge. With delayed
    // steering snapshots, a pilot crossing the middle line must still dodge
    // in the direction shown on that particular press.
    const dx=aim?aim.x*.01:p.dx,dy=aim?aim.y*.01:p.dy,size=distance(dx,dy);
    if(size>.22) {p.mx=dx/size;p.my=dy/size;}
    else {p.mx=0;p.my=p.y>333?-1:1;}
    if(p.mods[10]){
      event(s,24,p.x,p.y,i);
      if(s.boss&&s.boss.x>p.x)strike(s,i,s.boss,16*p.mods[10]);
      for(const z of s.e)if(z.x>p.x&&z.x<1215)strike(s,i,z,16*p.mods[10]);
      if(p.mods[2])s.b=s.b.filter(b=>!inRange(b,p,224));
    }
    event(s,11,p.x,p.y,i);
  }
  if(k===0 && p.cd<=0) {
    if(i===0){p.burst=8+p.mods[8]*3;p.pulse=0;p.cd=8.2;}
    else {
      p.cd=12;
      for(const q of s.p)if(q.hp>0){q.guard=2.9+p.mods[8]*.6;heal(q,3+5*p.mods[8]);}
    }
    if(p.mods[3]&&p.mods[8])p.orbit=Math.min(p.mods[3],p.orbit+1);
    event(s,12,p.x,p.y,i);
  }
}
function input(s,i,a) {
  if((i!==0 && i!==1)||s.result||!a||typeof a!=='object')return;
  if(s.draft){
    const d=s.draft;
    if(a.type==='take' && d.id===a.id && d.choice[i]<0 &&
      Number.isInteger(a.slot)&&a.slot>=0&&a.slot<3)d.choice[i]=a.slot;
    return;
  }
  if(a.type==='move'){
    if(!Number.isInteger(a.x)||!Number.isInteger(a.y)||Math.abs(a.x)>100||Math.abs(a.y)>100)return;
    const p=s.p[i],m=Math.max(100,distance(a.x,a.y));
    p.dx=a.x/m;p.dy=a.y/m;p.ttl=.68;
  }else if(a.type==='skill'&&Number.isInteger(a.k)&&a.k>=0&&a.k<=2){
    if(a.k===1&&('x' in a||'y' in a)){
      if(!Number.isInteger(a.x)||!Number.isInteger(a.y)||Math.abs(a.x)>100||Math.abs(a.y)>100||
         distance(a.x,a.y)<23)return;
      skill(s,i,a.k,a);
    }else skill(s,i,a.k);
  }
}
function movePilot(s,i,p,dt) {
  for(const key of ['ttl','guard','immune','cd','dashCd','hurt','dash'])p[key]=left(p[key],dt);
  if(!p.ttl)p.dx=p.dy=0;
  p.surge=left(p.surge,dt);
  if(p.mods[3] && (p.regen-=dt)<=0) {p.orbit=p.mods[3];p.regen=15;}
  const speed=p.hp?355:135;
  if(p.dash) {p.vx=p.mx*889;p.vy=p.my*889;}
  else {
    p.vx=mix(p.vx,p.dx*speed,.52);p.vy=mix(p.vy,p.dy*speed,.52);
  }
  p.x=clamp(p.x+p.vx*dt,134,828);
  p.y=clamp(p.y+p.vy*dt,128,539);
  if(p.hp===0) {
    const q=s.p[1-i];
    if(q.hp>0 && inRange(q,p,123))p.rescue+=dt;
    else p.rescue=left(p.rescue,dt*.34);
    if(p.rescue>=1.62)revive(s,i);
  }
}
function processPickups(s,dt) {
  for(const item of s.pick) {
    item.age+=dt;
    const q=targetPlayer(s,item.x,item.y),range=distance(q.x-item.x,q.y-item.y);
    if(range<143+110*q.mods[4]){
      const f=Math.min(1,dt*606/Math.max(1,range));
      item.x=mix(item.x,q.x,f);item.y=mix(item.y,q.y,f);
    } else {
      item.x-=dt*118;item.y+=Math.sin(item.age*3.1+item.id)*dt*32;
    }
    if(range<48){
      event(s,1,item.x,item.y,item.k);q.points+=30;s.stars++;
      if(q.mods[4]&&q.mods[5])charge(s,6);
      if(q.mods[4])for(const z of s.p)heal(z,3*q.mods[4]);
      if(item.k===1)for(const p of s.p)heal(p,13);
      else if(item.k===2)s.boost=8;
      else charge(s,12);
      item.x=-200;
    }
  }
  s.pick=s.pick.filter(p=>p.x> -28 && p.age<14);
}
function collisions(s,dt) {
  for(const b of s.b) {
    b.age+=dt;
    if(b.k===3)b.vy+=Math.sin(b.age*5.25+b.id)*dt*135;
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.k===4&&!b.bounced&&(b.y<118||b.y>558)){
      b.vy=-b.vy;b.bounced=true;event(s,27,b.x,b.y);
    }
    for(let i=0;i<2;i++) {
      const p=s.p[i];
      if(!p.hp)continue;
      const r=p.guard?73:p.dash?57:21+b.k*2;
      if(inRange(p,b,r)) {hit(s,i,14+Math.min(b.k,2)*2);b.x=-200;break;}
    }
  }
  s.b=s.b.filter(b=>b.x> -25 && b.x<1340 && b.y>5 && b.y<724 && b.age<8);
  for(const z of s.lanes) {
    z.t-=dt;
    if(z.t<=0)for(let i=0;i<2;i++)if(rayDistance(z,s.p[i].x,s.p[i].y)<z.w+7)hit(s,i,22);
  }
  s.lanes=s.lanes.filter(z=>z.t> -z.duration);
  for(const z of s.marks){
    z.t-=dt;
    if(z.t<=0)for(let i=0;i<2;i++)if(inRange(s.p[i],z,z.r))hit(s,i,23+s.stage*2);
  }
  s.marks=s.marks.filter(z=>z.t>-.53);
  for(let i=0;i<2;i++) {
    const p=s.p[i];
    if(!p.hp)continue;
    for(const e of s.e)if(e.hp>0 && inRange(p,e,RADIUS[e.k]+19)) {
      hit(s,i,17);
      if(e.k!==2 && e.k!==4&&e.k!==9)strike(s,i,e,99);
    }
    if(s.boss && inRange(p,s.boss,108))hit(s,i,20);
  }
}
function clearStage(s) {
  const b=s.boss;event(s,13,b.x,b.y,s.stage);
  s.mode=2;s.age=0;s.b=[];s.lanes=[];s.marks=[];s.e=[];s.pick=[];s.boss=null;
  s.stars+=10;s.combo=0;s.ask=-1;s.window=0;s.gate=null;
  if(s.stage<WORLD.length-1){
    const next={...s,stage:s.stage+1,energy:Math.max(24,s.energy),p:s.p.map(p=>({...p,hp:100}))};
    s.launch=capture(next,2);
  }
}
function end(s,won,reason) {
  s.result={winner:won?'both':'loss',text:reason,score:s.p.map(p=>p.points)};
}
function step(s,dt) {
  if(s.result)return;
  if(s.draft){advanceDraft(s,dt);return;}
  s.tick++;s.t+=dt;s.age+=dt;
  if(s.mode===2) {
    if(s.age>3.25) {
      if(s.stage===WORLD.length-1){end(s,true,'星海重明，双翼凯旋！');return;}
      s.stage++;s.mode=0;s.age=0;s.schedule=0;
      s.p=s.p.map((p,i)=>({...pilot(i),points:p.points,mods:p.mods,orbit:p.mods[3],regen:15}));
      s.boost=0;s.reinforce=1.2;s.energy=Math.max(24,s.energy);s.launch=capture(s,2);draft(s);
    }
    return;
  }
  if(s.t>=END){end(s,false,'星门已关闭，未能攻克要塞');return;}
  s.combo=left(s.combo,dt);s.boost=left(s.boost,dt);s.window=left(s.window,dt);
  if(!s.window)s.ask=-1;
  for(let i=0;i<2;i++)movePilot(s,i,s.p[i],dt);
  if(s.mode===0) {
    if(s.drafts===2*s.stage && s.age>=30+s.stage){draft(s);return;}
    const score=SCORE[s.stage];
    while(s.schedule<score.length && score[s.schedule][0]<=s.age)group(s,...score[s.schedule++].slice(1));
    // A cleared formation leaves a lane for a scout attack. Never spawn it in
    // the opening tutorial, on a pending gate or into a dangerous live field.
    s.reinforce-=dt;
    const gap=(score[s.schedule]?.[0]??SEGMENT[s.stage])-s.age;
    if(s.age>5&&s.age<SEGMENT[s.stage]-3&&gap>1.06&&s.reinforce<0&&
        !s.combo&&!s.gate&&!s.lanes.length&&!s.e.length&&s.b.length<5){
      const d=random(s)>.5?1:-1;
      swoop(s,d>0?1:0,d>0?177:469,d);
      if(s.stage>=1)addEnemy(s,s.stage>2?2:0,d>0?482:207,-121,-d);
      if(s.stage>=3)addEnemy(s,1,d>0?478:184,22,-d);
      s.reinforce=s.stage===0?6.1:s.stage<3?4.2:3.25;
    }
    if(s.age>=SEGMENT[s.stage]){beginBoss(s);return;}
  }
  if(s.mode===1)updateBoss(s,dt);
  for(const e of s.e)flyEnemy(s,e,dt);
  for(let i=0;i<2;i++)if(s.p[i].hp)shoot(s,i,s.p[i],dt);
  charge(s,dt*(linked(s)?1.66+.65*resonance(s):.42));
  s.e=s.e.filter(e=>e.hp>0 && e.x> -80);
  processPickups(s,dt);gates(s,dt);
  collisions(s,dt);
  if(!s.p[0].hp && !s.p[1].hp)end(s,false,'双翼坠落，航程中断');
  else if(s.boss && s.boss.hp<=0)clearStage(s);
}
const ms=n=>Math.ceil(n*100);
// Public snapshots are deliberately compact. Packed positions and timings are
// rounded for the renderer only. Collision detection retains full precision.
function view(s) {
  const q=s.boss;
  return {
    tick:s.tick,t:ms(s.t),age:ms(s.age),stage:s.stage,mode:s.mode,stars:s.stars,feathers:s.feathers,
    gate:s.gate?[...s.gate.pts.flatMap(p=>[p.x,p.y]),s.gate.done,ms(s.gate.time)]:null,
    energy:Math.floor(s.energy),ask:s.ask,window:ms(s.window),combo:ms(s.combo),boost:ms(s.boost),
    draft:s.draft?{...s.draft,timer:ms(s.draft.timer),lock:ms(s.draft.lock),choice:s.draft.choice.slice()}:null,
    p:s.p.map(p=>({x:round(p.x),y:round(p.y),vx:round(p.vx),vy:round(p.vy),h:Math.ceil(p.hp),
      cd:ms(p.cd),d:ms(p.dashCd),run:ms(p.dash),hurt:ms(p.hurt),g:ms(p.guard),immune:ms(p.immune),
      rescue:ms(p.rescue),last:p.last,m:p.mods.slice(),o:p.orbit,s:ms(p.surge),dr:p.lastDrone})),
    e:s.e.map(e=>[e.id,e.k,round(e.x),round(e.y),round(e.hp*100/e.max),ms(e.flash)]),
    b:s.b.map(b=>[b.id,b.k,round(b.x),round(b.y),round(b.vx),round(b.vy)]),
    lanes:s.lanes.map(z=>[round(z.y),z.w,ms(z.t),ms(z.max),z.k,z.slope]),
    marks:s.marks.map(z=>[z.id,round(z.x),round(z.y),ms(z.t),z.r]),
    pick:s.pick.map(z=>[z.id,z.k,round(z.x),round(z.y)]),
    boss:q?{x:round(q.x),y:round(q.y),life:ms(q.life),h:Math.ceil(q.hp),phase:q.phase,guard:ms(q.guard),flash:ms(q.flash)}:null,
    events:s.events.filter(a=>a[5]>s.tick-9),result:s.result
  };
}

function botChoice(s,i) {
  const p=s.p[i],hand=s.draft.options[i];
  let place=0,best=-1;
  const weights=i?[1.2,1.05,.87,1.14,1.08,1.07,.93,1.09,1.28,1.21,1.05,1.17]:[1.2,1.12,.8,1.07,.99,.97,1.15,1.08,1.21,1.18,1.08,1.09];
  for(let k=0;k<3;k++) {
    const level=p.mods[hand[k]],roll=((s.seed>>>((i*3+k)*5))&31)/31;
    const score=weights[hand[k]]+roll*.66+(!level&&p.mods[PAIRS[hand[k]]] ? .19:0)+level*.08+(p.hp<45&&hand[k]===3 ? .4:0);
    if(score>best){place=k;best=score;}
  }
  return {type:'take',slot:place,id:s.draft.id};
}
function bot(s,i,dt) {
  if(s.result || s.mode===2)return;
  const p=s.p[i],q=s.p[1-i],t=s.t;
  if(s.draft) {
    if(s.draft.timer<12.62-i*.83 && s.draft.choice[i]===-1)return botChoice(s,i);
    return;
  }
  p.botSkill-=dt;p.botClock-=dt;
  if(p.botClock>0)return;
  p.botClock=.1+((s.tick+i*3)%5)*.012;
  const danger=s.b.some(b=>distance(b.x+.29*b.vx-p.x,b.y+.29*b.vy-p.y)<64);
  const laser=s.lanes.some(z=>z.t<.38 && rayDistance(z,p.x,p.y)<z.w+13);
  if(p.botSkill<=0){
    let k=-1;
    if(s.energy>=100 && (s.ask===1-i||!p.hp||!q.hp||s.boss?.guard===0||s.e.length>=3))k=2;
    else if(p.hp>0 && !p.cd && !s.combo && (i?danger||laser||p.hp<64||q.hp<68:
      s.boss?.guard===0 || s.e.some(z=>z.x<1085)))k=0;
    else if(p.hp && !p.immune && !p.guard && !p.dashCd && (danger||laser))k=1;
    if(k!==-1 && (k!==2 || s.ask!==i || !p.hp || !q.hp)) {
      p.botSkill=.43;
      return {type:'skill',k};
    }
  }
  let ax=279+i*106+66*Math.sin(.81*t+i),ay=236+i*173+91*Math.sin(t*.67+i);
  if(s.boss)ay=mix(ay,s.boss.y,.33);
  if(!p.hp || !q.hp){ax=q.x;ay=q.y;}
  else {
    let high=0;
    for(const v of s.pick){
      const value=v.k===1?(Math.min(p.hp,q.hp)<80?560:160):v.k===2?415:288;
      const goal=value-distance(v.x-p.x,v.y-p.y);
      if(v.x<671 && goal>high){high=goal;ax=v.x-10;ay=v.y;}
    }
    if(s.gate&&!(s.gate.done&(1<<i))){
      high=999;ax=s.gate.pts[i].x;ay=s.gate.pts[i].y;
    }
    if(!high && !s.boss && i===0) {
      const aim=choose(s,p,true);
      if(aim)ay=mix(ay,aim.y,.4);
    }
  }
  const fall=!p.hp || !q.hp;
  let cost=Infinity,mx=0,my=0;
  for(let j=-1;j<16;j++) {
    const dx=j<0?0:Math.cos(j*TAU/16),dy=j<0?0:Math.sin(j*TAU/16);
    const speed=p.hp?104:49,x=clamp(p.x+dx*speed,144,817),y=clamp(p.y+dy*speed,130,537);
    let score=distance(x-ax,y-ay)*(fall?1.5:1);
    if(!fall && !s.gate) {
      const apart=distance(x-q.x,y-q.y);
      score+=Math.max(0,116-apart)*1.2+Math.max(0,apart-225)*.31;
    }
    if(p.hp && !s.combo && p.guard<.49 && p.immune<.39){
      for(const a of s.marks)if(a.t<1.09)score+=Math.max(0,107-distance(x-a.x,y-a.y))*5;
      for(const a of s.lanes)if(a.t<.95)score+=Math.max(0,a.w+52-rayDistance(a,x,y))*5;
      for(const b of s.b) {
        const d=distance(x-b.x-.33*b.vx,y-b.y-.33*b.vy);
        score+=Math.max(0,58-d)*4;
      }
      for(const e of s.e)score+=Math.max(0,79-distance(x-e.x+51,y-e.y))*4;
      if(s.boss)score+=Math.max(0,204-distance(x-s.boss.x,y-s.boss.y))*4;
    }
    if(score<cost){cost=score;mx=dx;my=dy;}
  }
  return {type:'move',x:round(mx*100),y:round(my*100)};
}

