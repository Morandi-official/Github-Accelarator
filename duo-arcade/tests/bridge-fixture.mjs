import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const bridge=readFileSync(new URL('../web/flash/bridge.js',import.meta.url),'utf8');
export async function load(game){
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
