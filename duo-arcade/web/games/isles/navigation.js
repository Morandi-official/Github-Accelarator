import {TAU,sq,len,point,clamp,has,count,NAMES,BOSSES,islands,off,land} from './world.js';
import {CHAPTERS,BOOKS,pageFor,mainTask,ENTRIES} from './story.js';
import {VAULTS,activeVault} from './vaults.js';
import {LOCK_NAMES} from './locks.js';
const {cos,sin,round}=Math;
export const who=h=>h?'星弓':'岚刃';
export const near=(a,b,r)=>!!(a&&b&&sq(a,b)<r*r);
export const resuming=s=>mainTask(s).dive>=0&&s.dive<0;
export const entrance=s=>{
  const o=mainTask(s);
  return o.dive>=0?CHAPTERS[o.book].find(c=>c.type==='enter'):o;
};
export const stage=s=>resuming(s)?entrance(s):mainTask(s);
export const ship=s=>s.run.ship;
export const roomName=s=>activeVault(s)?.name||'风之海';
export const isLock=o=>o.type==='board'||o.type==='read'||o.type==='vow';
export const lockedScene=s=>s.dive>=0||s.active||s.run.live||s.run.ship||s.run.wave;
export const canChoose=(s,k)=>Number.isInteger(k)&&k>=1&&k<=3&&k!==s.route&&s.route>0&&s.route<4&&!!pageFor(s,k)&&!lockedScene(s);
export const lockTitle=o=>LOCK_NAMES[o.code?.split(':')[0]];
export const finished=(s,h,o=stage(s))=>{
 const r=s.run;
 return o.type==='trail'?r.a[h]===o.legs[h].length:
        o.type==='sail'?r.a[h]===o.path.length:
        o.type==='vow'?!!s.p[h].seals[o.n]:
        o.type==='boss'&&r.veil&&o.n!==1?r.a[h]===veilCount(o,r):false;
};
export const veilCount=(o,r)=>o.n===0?1:o.n===2?r.phase+1:r.phase;
export function sealSpot(s,o,h,j=s.run.a[h]){
 const t=s.run.phase;
 if(o.n===1){
   const a=(s.t*.012+Math.PI*h),r=297+cos(s.t*.05)*55;
   return point(o.place,r*cos(a),r*.67*sin(a));
 }
 if(o.n===0)return point(o.place,(h*2-1)*395,(t===1?-225:240));
 const a=t*.91+j*2.4+h*Math.PI;
 return point(o.place,round(535*cos(a)),round(396*sin(a)));
}
// Only the current task is in the network snapshot. Shared authored paths
// allow the compass, map, assistant and world markers to agree exactly.
export function goal(s,h,precise=false){
 const o=stage(s),r=s.run;
 if(finished(s,h,o))return s.p[1-h];
 if(o.type==='trail'){
   const p=o.legs[h][r.a[h]];
   if(o.hidden&&!precise){
     const an=(s.seed%19+h*2.31+r.a[h]*1.83+o.page);
     if(near(p,s.p[h],302))return s.p[h];
     return point(p,cos(an)*92,sin(an)*92);
   }
   return p;
 }
 if(o.type==='sail')return o.path[r.a[h]];
 if(o.type==='boss'){
   if(r.veil)return sealSpot(s,o,h);
   if(r.live)return r.anchor||o.place;
 }
 if(o.pads)return o.pads[h];
 if(o.type==='escort'&&r.ship)return r.ship;
 return o.place;
}
export function goalLabel(s,h){
 const o=stage(s),r=s.run;
 if(finished(s,h,o))return '同伴';
 if(o.type==='boss'&&r.veil)return ['荆棘','贝壳','焰种','旧信'][o.n];
 if(s.dive>=0)return '遗迹';
 if(o.type==='sail')return '浮标';
 if(o.type==='trail'&&o.hidden)return '寻宝';
 if(o.type==='escort'&&r.ship)return '护送';
 const i=goal(s,h,true)?.i;
 return i===-1?(o.type==='boss'?'海眼':'海上'):islands[i]?.name||'航向';
}
const sealHint=['贴近带名字的荆棘，点按割藤','追上各自的贝壳，保持在圈内','依次触碰你的焰种，给熔岩降温','抢救漂走的信件，划过自己的信圈'];
const sailNames={heat:'蒸汽',ice:'冰块',star:'落星',petal:'花涡',current:'急流',echo:'声浪',tide:'漩涡'};
export function instruction(s,h){
 const o=stage(s),r=s.run,p=s.p[h];
 if(!p.hp)return '等待搭档救援或自动复苏';
 if(!s.p[1-h].hp)return '走到同伴身边，点右下角救援';
 if(finished(s,h,o))return '这边完成了，等同伴或前去照应';
 if(resuming(s))return '双方站上光阵，返回遗迹继续探索';
 if(o.type==='read'){
   if(o.name==='灯塔下的陌生人')return '走近灯塔长，点右下角交谈';
   return (o.place.i===-1?'前往海上':islands[o.place.i].name)+' · 靠近后点按'+actionName(o,r);
 }
 if(o.type==='trail'){
   const hidden=o.hidden,dist=len(p,goal(s,h,true));
   const n=(r.a[h]+1)+'/'+o.legs[h].length;
   const label=hidden&&dist<303?((s.act?s.act[3]===4:dist<116)?'宝物就在脚下，点按挖掘':('跟随探针 · 约 '+Math.ceil(dist/25)+' 米')):hidden?'跟着金色航标寻找埋藏物':'沿光点寻找'+(o.items?.[r.a[h]+(h?o.legs[0].length:0)]||'线索');
   return label+'  '+n;
 }
 if(o.type==='sail')return '穿过发光浮标，避开'+sailNames[o.style]+'  '+r.a[h]+'/'+o.path.length;
 if(o.type==='board')return '靠近并点按解谜 · '+lockTitle(o);
 if(o.type==='vow')return '靠近信箱，各选一枚常驻护符';
 if(o.type==='escort'){
   if(!r.ship)return '靠近后点按护送，陪它走完这段路';
   if(!r.ship.hp)return '靠近并点按修复，让它重新出发';
   if(r.guard)return '保护旅伴，击退来袭的敌人';
   return '保持在护送圈内  '+r.ship.j+'/'+(o.path.length-1);
 }
 if(o.type==='raid')return !r.live?'抵达后点按迎战':'清除袭击者 · 第 '+(r.round+1)+'/'+o.waves.length+' 波';
 if(o.type==='exit')return '靠近光门，点按返回地面';
 if(o.type==='boss'){
   if(r.veil)return sealHint[o.n];
   if(r.live)return '交替命中破盾，避开红色攻击区';
 }
 return '找到'+who(h)+'光阵，等同伴一起站稳';
}
export function actionName(o,r){
 if(o.type==='read')return ['keeper','smith','sailor','sage','courier'].includes(o.icon)?'交谈':'查阅';
 if(o.type==='boss')return '割藤';
 if(o.type==='trail')return o.hidden?'挖掘':'拾取';
 if(o.type==='escort')return r.ship?'修复':'护送';
 return ({board:'解谜',raid:'迎战',vow:'许愿',exit:'返回'})[o.type]||'触碰';
}
export function storyAction(s,h){
 const o=stage(s),r=s.run,p=s.p[h];
 if(finished(s,h,o)||o.type==='sail'||o.pads&&!(o.type==='boss'&&o.n===0&&r.veil))return null;
 if(o.type==='raid'&&r.live||o.type==='escort'&&r.ship?.hp)return null;
 const pos=goal(s,h,true);
 if(!near(p,pos,o.type==='trail'?116:o.type==='boss'?151:154))return null;
 return {code:4,label:actionName(o,r),o:pos};
}
// The obstacle lies near the next leg of the channel and moves across it.
// Players on different legs see their own approaching obstacle.
export function seaHazards(s,h){
 const o=stage(s);if(o.type!=='sail')return [];
 const target=s.run.a[h],p=o.path[target],prev=o.path[target-1];if(!p||!prev)return [];
 const d=len(prev,p),u=(p.x-prev.x)/d,v=(p.y-prev.y)/d;
 const a=s.t/19+target*3.88+h*.6,id=o.style;
 const second=d>705||id==='heat'||id==='current';
 const n=second?2:1,out=[];
 for(let j=0;j<n;j++){
   const shift=sin(a+j*3.14)*(id==='ice'?160:117);
   const f=second?(j?.72:.39):.54;
   const q={x:prev.x+u*d*f+v*shift,y:prev.y+v*d*f-u*shift,r:id==='ice'?68:id==='echo'?77:64,id};
   out.push(q);
 }
 return out;
}
