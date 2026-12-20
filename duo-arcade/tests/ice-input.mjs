// Run with node tests/ice-input.mjs. The bridge clock is deterministic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {layout,press} from '../web/games/flash/pad.js';
import ice from '../web/games/ice.js';

const bridge=readFileSync(new URL('../web/flash/bridge.js',import.meta.url),'utf8');
async function load(game){
 const events=[],timers=new Map();
 let now=0,seq=0;
 function advance(time){
  for(;;){
   const task=[...timers.values()].sort((a,b)=>a.when-b.when)[0];
   if(!task||task.when>time)break;
   now=task.when;timers.delete(task.id);task.fn()
  }
  now=time
 }
 const player={
  focus(){},remove(){},ruffle:()=>({async load(){},suspend(){},resume(){}}),
  dispatchEvent(e){events.push([now,e.type,e.code])}
 };
 const env={
  performance:{now:()=>now},document:{body:{appendChild(){}}},
  location:{href:'https://example.invalid/flash/runtime.html'},fetch(){},URL,
  setTimeout(fn,delay){const id=++seq;timers.set(id,{fn,when:now+delay,id});return id},
  clearTimeout(id){timers.delete(id)},HTMLCanvasElement:class {},AudioNode:class {},
  KeyboardEvent:class {constructor(type,{code}){Object.assign(this,{type,code})}}
 };
 env.window=env;
 vm.runInNewContext(bridge,env);
 env.RufflePlayer.newest=()=>({createPlayer:()=>player});
 await env.duoMovie.load(game);
 return {events,advance,...env.duoMovie}
}
{
 const {events,advance,pad}=await load('ice');
 pad(0,8);advance(12);pad(0,4);advance(24);pad(0,8);advance(31);pad(0,0);
 advance(300);
 assert.deepEqual(events,[
  [0,'keydown','ArrowRight'],[12,'keyup','ArrowRight'],[12,'keydown','ArrowLeft'],
  [24,'keyup','ArrowLeft'],[24,'keydown','ArrowRight'],[60,'keyup','ArrowRight']
 ])
}
{
 const {events,advance,pad,freeze}=await load('ice');
 pad(0,1);pad(1,24);advance(4);pad(1,0);
 advance(6);pad(1,4);advance(9);pad(0,0,true);
 advance(15);pad(1,4);advance(55);pad(1,0);advance(100);
 assert.deepEqual(events,[
  [0,'keydown','ArrowUp'],[0,'keydown','KeyD'],[0,'keydown','KeyF'],
  [6,'keyup','KeyD'],[6,'keydown','KeyA'],[9,'keyup','ArrowUp'],
  [55,'keyup','KeyA'],[65,'keyup','KeyF']
 ]);
 pad(0,2);pad(0,0);advance(101);freeze(true);pad(0,1);
 advance(102);freeze(false);pad(0,2);advance(170);pad(0,0);
 assert.deepEqual(events.slice(-4),[
  [100,'keydown','ArrowDown'],[101,'keyup','ArrowDown'],
  [102,'keydown','ArrowDown'],[170,'keyup','ArrowDown']
 ])
}
{
 const {events,advance,pad}=await load('blade');
 pad(0,9);advance(1);pad(0,0);advance(100);
 assert.deepEqual(events,[
  [0,'keydown','ArrowUp'],[0,'keydown','ArrowRight'],
  [65,'keyup','ArrowUp'],[65,'keyup','ArrowRight']
 ])
}
for(const [w,h] of [[844,390],[2400,1080],[2800,1260]]){
 const fx={mem:{}},l=layout('ice',w,h),s=l.stick;
 const touch=(type,dx,dy)=>press('ice',fx,l,{type,id:1,x:(s.x+s.r*dx)*l.unit,y:(s.y+s.r*dy)*l.unit});
 assert.equal(touch('down',.05,0),undefined);
 assert.equal(touch('move',.11,0),8);
 assert.equal(touch('move',.09,0),undefined);
 assert.equal(touch('move',.06,0),0);
 assert.equal(touch('move',-.6,0),4);
 assert.equal(touch('move',0,.7),2);
 assert.equal(touch('move',0,-.8),1);
 assert.equal(touch('up',0,0),0)
}
// Use the actual session and both seats, including two moves in one tick.
globalThis.window={structuredClone};
globalThis.CanvasRenderingContext2D=class {};
const {Session}=await import('../web/runtime.js');
for(const seat of [0,1]){
 const sent=[],room={phase:'play',round:1,seat,wait:0};
 const session=new Session(ice,room,{prefs:{},turn:()=>false,buzz(){},act:v=>sent.push(v.a.k)});
 const l=layout('ice',1280,720),s=l.stick;
 session.canvas={setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
 session.view={host:0};
 session.fx.mem={layout:l,start:1,host:seat===0,movie:{wake(){},pad:(_,bits)=>sent.push(bits)}};
 for(const [type,dx] of [['down',0],['move',.13],['move',-.3],['move',.4],['up',.4]]){
  session.pointer({type:'pointer'+type,pointerId:3,clientX:s.x+dx*s.r,clientY:s.y,preventDefault(){}})
 }
 assert.deepEqual(sent,[8,4,8,0]);
 assert.equal(session.pointers.size,0)
}
console.log('Ice input OK: both seats, immediate changes, tap, cancel, pause, joystick, Blade regression');
