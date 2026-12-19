// A practice partner uses exactly the same actions as a human. It follows a
// freely exploring player, but takes its own route during split assignments.
import {sq,len,point,camp,islands,has} from './world.js';
import {stage,finished,goal,near,storyAction,isLock} from './navigation.js';
import {lockMeta,recommendation} from './locks.js';
import {activeVault,hallTurn} from './vaults.js';
const {min,max}=Math;
const stop=()=>({k:'move',u:0,v:0,hold:false});
const act=()=>({k:'act',hold:true});
function steer(s,p,target,settle=35){
 if(!target||near(p,target,settle))return stop();
 const dest=s.dive>=0?hallTurn(activeVault(s),p,target):target;
 const d=max(54,len(p,dest));
 return {k:'move',u:(dest.x-p.x)/d,v:(dest.y-p.y)/d,hold:false};
}
function desk(s,h,q,p,o,auto){
 const rev=s.rev;
 if(!auto&&!near(q,o.place,423)&&!(o.type==='vow'&&q.seals[o.n]))return {k:'shut',rev};
 if(o.type==='read')return {k:auto?'read':'shut',rev};
 if(o.type==='vow')return {k:'seal',rev,i:(o.n+h)&1};
 if(o.type!=='board'||s.t-p.lastTile<(auto?8:17))return;
 if(!auto&&q.panel!==rev)return;
 const l=s.run.lock,m=lockMeta(o.code,s.seed),a=recommendation(m,l.b,h);
 if(a)return {k:'tile',rev,moves:l.moves,i:a.i,d:a.d};
}
export function companion(s,h,api,manual=false){
 const p=s.p[h],q=s.p[1-h],r=s.run;
 if(!manual)p.botAt=s.t+11;
 if(p.down||s.result||s.t%3!==h)return;
 const auto=manual||q.botAt>s.t,o=stage(s);
 if(p.panel===s.rev)return desk(s,h,q,p,o,auto);
 const cards=api.offer(s,h);
 if(cards.length){
   const order=[0,1,3,10,12,2,4,8,6,5,7,9,11];
   return {k:'talent',card:order.find(j=>cards.includes(j)),level:p.level};
 }
 const go=(target,stop=31)=>steer(s,p,target,stop);
 if(!q.hp){
   if(near(p,q,147))return act();
   return go(q);
 }
 if(s.berries&&!p.heal&&p.hp<api.maxHp(s)*.47)return {k:'berry'};
 const target=goal(s,h,true),side=goal(s,1-h,true);
 const dual=o.type==='trail'||o.type==='sail'||o.type==='pads';
 const split=dual&&(r.a[0]+r.a[1]>0||near(q,side,1452)||o.type==='pads'||s.dive>=0);
 const urgent=s.run.live||s.run.veil||split;
 const follow=()=>go(s.dive>=0?q:point(q,h?92:-92,63),s.dive>=0?111:58);
 if(!auto&&!urgent&&s.dive<0&&sq(p,q)>1740**2&&!p.travel)return {k:'travel',i:-1};
 if(o.type==='boss'&&r.veil){
   if(finished(s,h,o))return stop();
   if(storyAction(s,h))return act();
   return go(target,30);
 }
 if(o.type==='escort'&&r.ship&&!r.ship.hp)return storyAction(s,h)?act():go(r.ship);
 const nearest=api.nearest(s,p,h);
 let enemy=nearest,d=nearest?sq(nearest,p):Infinity;
 for(const f of s.f){
   if(!f.hp||!f.quest)continue;
   const distance=sq(f,p);if(distance<d){d=distance;enemy=f}
 }
 if(!enemy&&!auto&&!split&&s.dive<0&&!r.live)enemy=s.f.find(f=>f.hp&&near(f,q,216));
 if(enemy){
   const dist=len(enemy,p);
   if(s.energy>=100&&near(p,q,536)&&dist<386&&(enemy.rank>=0||enemy.elite||p.hp<66||q.hp<65))return {k:'together'};
   if(!p.skill&&dist<(h?331:226))return {k:'skill'};
   if(!auto&&(o.type==='read'||o.type==='raid'&&!r.live||o.type==='exit')&&storyAction(s,h))return follow();
   const danger=s.strikes.find(b=>b.to-s.t<6&&b.to>=s.t&&near(p,b,b.r+20));
   if(danger&&!p.dash&&enemy.rank>=0&&p.hp<api.maxHp(s)*.58)return {k:'dash'};
   if(!nearest)return go(enemy,18);
   if(p.u||p.v)return {k:'move',u:0,v:0,hold:true};
   return act();
 }
 if(dual&&finished(s,h,o))return stop();
 if(!auto){
   if(dual&&!split)return follow();
   if(!dual&&!r.live&&!(o.type==='vow'&&q.seals[o.n])&&!near(q,side,725))return follow();
   if(o.type==='read'||o.type==='raid'&&!r.live||o.type==='escort'&&!r.ship||o.type==='exit')return follow();
   if(o.type==='board'&&!q.panel)return near(p,target,142)?stop():go(target);
 }
 if(o.type==='pads'&&s.dive<0&&!p.travel&&target.i>=0&&has(s.camps,target.i)&&!near(p,target,4280)){
   return {k:'travel',i:target.i};
 }
 if(o.type==='escort'&&r.ship)return go(r.ship,125);
 if(finished(s,h,o))return stop();
 if(storyAction(s,h)){
   if(p.act)return stop();
   if(p.u||p.v)return stop();
   return act();
 }
 return go(target,o.pads?30:o.type==='sail'?40:51);
}
