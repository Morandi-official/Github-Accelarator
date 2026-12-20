import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import game from '../web/games/conquest.js';
import {stats} from '../web/games/conquest/library.js';
import {frames,sheets} from '../web/games/conquest/sprites.js';
import {world,price,techCost,capacity} from '../web/games/conquest/rules.js';
globalThis.window=globalThis;globalThis.CanvasRenderingContext2D=class {};const {Session}=await import("../web/runtime.js");
const {input,create,view,step,bot,restore,save}=game;
const lock={t:'lock',on:true};
const run=s=>{for(let i=0;i<2;i++){const a=bot(s,i);if(a)input(s,i,a)}step(s)};
const art=p=>assert(existsSync('web/art/conquest/'+p+'.webp'),p);
assert(game.landscape&&game.adaptive&&game.coop);
for(const [j,v] of sheets.entries())art('atlas'+j);
for(const [key,arr] of Object.entries(frames))for(const a of arr)assert(a&&sheets[a[0]]&&a[3]&&a[4],key);
for(const [W,H] of [[2400,1080],[2376,1080],[2408,1080],[2772,1272],[2800,1260],[2340,1080],[2560,1440],[2160,1080],[2560,1600]]){
 const session={g:game,fx:{},release(){},resolveQuality(){}};
 Session.prototype.fit.call(session,W,H);
 assert(Math.abs(session.fx.width/session.fx.height-W/H)<.001);
 assert(session.fx.width>=1280&&session.fx.height>=720);
 let px=.28*W,py=.71*H;
 const hit=Session.prototype.point;
 for(const rotated of [false,true]){
  const pt=hit.call({...session,opt:{turn:()=>rotated},canvas:{getBoundingClientRect:()=>({left:0,top:0,width:rotated?H:W,height:rotated?W:H,right:rotated?H:W})}},{clientX:rotated?H-py:px,clientY:rotated?px:py});
  assert(Math.abs(pt.x/session.W-.28)<1e-5&&Math.abs(pt.y/session.H-.71)<1e-5)
 }
}
for(let n=0;n<24;n++){
 const w=world(n),s=create(n,1);
 art('field'+n);art('thumb'+n);
 assert(w.forts.length>=2);
 for(const j of w.plots)assert(w.forts.includes(w.owner[w.nodes[j][2]]));
 for(const j of [...w.forts,...w.chests,...w.guards])assert(w.d[w.start][j]<1e6);
 input(s,0,{t:'map',n:4});assert.equal(s.n,0);
 input(s,0,lock);input(s,1,{t:'map',n});assert.equal(s.p[0].lock,false);
 for(let i=0;i<2;i++){
  input(s,i,{t:'faction',f:(n+i)%4});input(s,i,{t:'lead',k:(n+i)%5});input(s,i,lock)
 }
 assert.equal(s.n,n);assert.equal(s.phase,1);
 const t=s.towns.find(v=>v.a<0).j;
 for(let i=0;i<2;i++){
  assert.equal(s.army[i].f,(n+i)%4);
  assert.equal(s.army[i].k,(n+i)%5)
 }
 input(s,0,{t:'command',j:t,k:-1});assert.equal(s.army[0].d,t);assert.equal(s.army[1].d,w.start);
 let v=view(s);
 const fx={mem:{map:{x0:240,y0:0,scale:1.2}},now:0,seat:1};
 for(const j of [...w.forts,...w.chests,...w.guards]){
   const [x,y]=w.nodes[j];
   const e={x:x*1.2+240,y:y*1.2,id:2};
   game.touch(v,{...e,type:'down'},fx);
   const a=game.touch(v,{...e,type:'up'},fx);
   assert.equal(a?.j,j,'node '+n+' / '+j)
 }
 const c=restore(JSON.parse(JSON.stringify(save(s))));
 assert.equal(c.p[1].f,s.p[1].f);assert.equal(c.n,n);
 for(let k=0;k<360&&!s.result;k++)run(s);
 assert(JSON.stringify(view(s)).length<60000);
}
for(let f=0;f<4;f++)for(let k=0;k<5;k++){
 const s=create(4117);for(let i=0;i<2;i++){input(s,i,{t:'faction',f});input(s,i,{t:'lead',k});input(s,i,lock)}
 const [a,b]=s.p;
 a.g=999;const g=price(a,k);
 input(s,0,{t:'train',k});assert.equal(a.g,999-g);assert.equal(b.g,145);
 while(a.used+stats[f][k][0][10]<=capacity(a))input(s,0,{t:'train',k});
 const gold=a.g;
 input(s,0,{t:'train',k});assert.equal(a.g,gold);
 const cost=techCost(a,k);input(s,0,{t:'upgrade',k});assert.equal(a.g,gold-(stats[f][k].length>1?cost:0));assert.equal(b.tier[k],0);
 a.m=120;input(s,0,{t:'spell',j:b.base});input(s,0,{t:'spell',j:b.base});assert.equal(a.m,60);assert.equal(b.m,55);
 const old=JSON.stringify(view(s));
 for(const val of [null,true,[],{},NaN,1.01,-2,9999,'0'])for(const t of ['command','train','spell','build','upgrade','select','rampart'])input(s,0,{t,k:val,j:val});
 assert.equal(JSON.stringify(view(s)),old)
}
for(const n of [0,8,16]){
 let s=create(n),checked=0;
 s.n=n;
 for(let t=0;t<125000&&!s.result;t++){
   run(s);
   if(s.phase===2&&!s.result&&s.won>checked){
    checked=s.won;
    input(s,0,{t:'perk',k:1});const a=restore(JSON.parse(JSON.stringify(save(s))));
    assert.deepEqual(a.opts,s.opts);assert.equal(a.p[0].choice,s.opts[0][1]);assert.equal(a.p[1].choice,-1);
    input(a,1,{t:'perk',k:0});assert.equal(a.n,s.n+1);assert.equal(a.p[0].perk.reduce((a,b)=>a+b,0),checked)
   }
 }
 console.log('campaign',n/8+1,s.result?.winner,s.won,'stars',s.stars);
 assert(s.result&&s.won>=1);
}
console.log('24 stages, both seats, 20 loadouts, 9 viewports, 3 campaigns OK');
