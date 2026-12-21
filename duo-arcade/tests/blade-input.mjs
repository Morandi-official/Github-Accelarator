// Test the same event, touch and movie APIs used on both phones.
import assert from 'node:assert/strict';
import {load} from './bridge-fixture.mjs';
import {layout,press,reset,positions,fitAction,fits} from '../web/games/flash/pad.js';
import {touch} from '../web/games/flash/screen.js';

const make=(w=844,h=390,safe,keys)=>layout('blade',w,h,safe,keys);
const event=(l,x,y,type,id=1)=>({x:x*l.unit,y:y*l.unit,id,type});
const l=make();
const {events,pad,advance,freeze}=await load('blade');
const seats=[0,1].map(seat=>{
 const movie={pad,wake(){},tap(){throw Error('Moving a finger tapped the movie')}};
 const fx={mem:{host:seat===0,layout:l,start:1,movie}};
 return (x,y,type,id)=>{
  const a=touch('blade',{},event(l,x,y,type,id),fx);
  if(a)pad(1,a.k&63)
 }
});
for(let i=0;i<2;i++)seats[i](180+i*140,329,'down');
for(let n=0;n<8;n++){
 advance(n*27);
 for(let i=0;i<2;i++)seats[i](180+i*140+(n%2?70:-70),329,'move')
}
for(let i=0;i<2;i++)seats[i](180+i*140,329,'up');
advance(300);
for(const [left,right] of [['ArrowLeft','ArrowRight'],['KeyA','KeyD']]){
 const selected=events.filter(([,t,c])=>c===left||c===right);
 assert.equal(selected.length,16);
 for(let n=0;n<8;n++){
  const key=n%2?right:left;
  assert.deepEqual(selected[n*2],[27*n,'keydown',key]);
  assert.deepEqual(selected[n*2+1],[27*n+(n===7?65:27),'keyup',key])
 }
}
// Diagonals, jump plus movement, and an independent simultaneous attack.
pad(0,9|32);pad(1,4|16);advance(307);pad(0,5|32);
assert.deepEqual(events.slice(-2),[[307,'keyup','ArrowRight'],[307,'keydown','ArrowLeft']]);
freeze(true);const count=events.length;advance(1000);assert.equal(events.length,count);
assert.deepEqual(events.slice(-5).map(e=>e[2]).sort(),['ArrowUp','ArrowLeft','Period','KeyA','KeyG'].sort());

for(const [w,h] of [[844,390],[800,360],[2400,1080],[1280,720],[1024,768],[2800,1260]]){
 for(const safe of [{},{left:w*.032,bottom:h*.02},{right:w*.025,top:h*.03}]){
  const base=make(w,h,safe);
  const fx={mem:{}};
  assert.ok(fits(base.action));
  const start=base.action[0];
  const target=fitAction(base,start,start.x-70,start.y+10);
  const keys=positions({...base,action:[target,...base.action.slice(1)]});
  const moved=make(w,h,safe,keys);
  assert.ok(Math.abs(moved.action[0].x-target.x)<.01);
  for(const a of moved.action){
   assert.equal(press('blade',fx,moved,event(moved,a.x,a.y,'down',3)),a.k);
   assert.equal(press('blade',fx,moved,event(moved,a.x,a.y,'up',3)),0)
  }
  const invalid=make(w,h,safe,[[.5,.5],[.5,.5],[.5,.5]]);
  assert.deepEqual(invalid.action,base.action);
  const t=(x,y,type,id=0)=>press('blade',fx,moved,event(moved,x,y,type,id));
  assert.equal(t(117,315,'down'),undefined);
  assert.equal(t(120,315,'move'),undefined);
  assert.equal(t(222,212,'move'),9);
  assert.equal(t(target.x,target.y,'down',1),25);
  assert.equal(t(222,212,'cancel'),16);
  assert.equal(t(target.x,target.y,'up',1),0);
  assert.equal(fx.mem.pad.floating,null);
  const edge=moved.side+11;
  assert.equal(t(edge,340,'down'),'defer');
  assert.equal(t(edge,340,'up'),'tap');
  t(113,380,'down');reset(fx);
  assert.equal(fx.mem.pad.touches.size,0);
  assert.equal(fx.mem.pad.floating,null)
 }
}
console.log('Blade controls OK: independent alternating inputs, diagonals, action buttons, cancellation, map taps and 18 layouts');
