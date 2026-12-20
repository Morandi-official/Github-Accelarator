import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import game from '../web/games/conquest.js';
import {stats} from '../web/games/conquest/library.js';
import {frames,sheets} from '../web/games/conquest/sprites.js';
import {world,price,allowed,cost} from '../web/games/conquest/rules.js';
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
import {badges,details,ink,free,rank,spent,canBuy,medalTime,missions,describe,unlocked,checked} from '../web/games/conquest/campaign.js';
import {trees,goals,rewardXP,ranks} from '../web/games/conquest/original.js';
assert(existsSync('web/art/conquest/prologue.webm'));
for(const k of ['badges','decrees','spells','worm','guide'])art(k);
for(let i=0;i<27;i++)art('realm'+i);
for(let i=0;i<5;i++)art('turn'+i);
assert.equal(goals.length,22);assert.equal(badges.length,22);assert.equal(details.length,22);
assert.equal(missions.length,24);
assert.deepEqual([0,2399,2400,4199,4200].map(medalTime),[0,3,2,2,1]);
assert.deepEqual(ranks.map(rank),ranks.map((x,i)=>i+1));
assert(stats.flat(2).every(v=>!/\w/.test(v[0])));
for(let f=0;f<3;f++){
 const s=create(1);s.h.xp[0]=43000;s.seen=true;
 for(const k of ['crest','flag','lord'])art(k+f);
 input(s,0,{t:'faction',f});
 input(s,0,{t:'edict',k:8});assert.equal(free(s,0),30);
 for(let k=0;k<9;k++){
  const a=trees[f][k];
  for(let i=1;i<a.length;i++)assert(!/[a-z#]/i.test(describe(f,k,i)));
  while(canBuy(s,0,k))input(s,0,{t:'edict',k});
  assert.equal(ink(s,0)[k],a.length-1)
 }
 assert.equal(free(s,0),0);
 assert.equal(spent(ink(s,1)),0);
 assert(checked(s.h));
 const t=restore(save(s));assert.deepEqual(t.h,s.h);
 input(t,0,{t:'reset'});assert.equal(free(t,0),30);
 input(s,0,lock);input(s,1,lock);s.lesson=0;s.tutorial=false;
 for(let k=0;k<4;k++){
  const p=s.p[0];p.m=1000;p.towers=1;p.charge=p.limit;
  assert(allowed(p,k));input(s,0,{t:'spell',k,x:420,y:360});
  assert.equal(k===3?p.charge:p.m,k===3?0:1000-cost(p,k))
 }
}
const legacy=restore({v:2,n:12,seed:42,first:10,opts:true,p:[{f:3},{f:2}]});
assert(legacy&&legacy.n===13&&legacy.p[0].f===1&&!legacy.h.best.some(Boolean));
assert(restore(save(legacy)));
const l=create(15,1);
input(l,1,{t:'map',n:8});assert.equal(l.n,0);
input(l,0,lock);input(l,1,{t:'map',n:0});assert.equal(l.p[0].lock,false);
input(l,1,{t:'faction',f:3});assert.equal(l.p[1].f,0);
input(l,1,{t:'faction',f:2});input(l,0,lock);input(l,1,lock);
assert(game.saveLabel(l).includes(missions[0]));
assert.equal(l.lesson,1);assert.equal(l.p[0].m,0);assert.equal(l.p[0].income,0);assert.equal(l.p[0].cap,1);
for(let i=0;i<2;i++){
 const p=l.p[i],j=p.base;
 input(l,i,{t:'train',k:1,j});assert.equal(p.used,0);
 const g=p.g-price(p,0);input(l,i,{t:'train',k:0,j});
 assert.equal(p.used,1);assert.equal(p.g,g)
}
assert.equal(l.army.find(u=>u.id===l.duel).d,3);
const u=l.army.find(u=>u.o===0),v=l.army.find(u=>u.o===1);
input(l,1,{t:'command',j:5,k:u.id});assert.equal(u.d,4);
input(l,0,{t:'command',j:5,k:u.id});assert.equal(u.d,5);assert.equal(v.d,4);
input(l,1,{t:'command',j:9,k:-1});assert.equal(v.d,9);
for(const a of [null,[],{t:'spell',k:3,x:-1,y:0},{t:'train',k:4,j:-1},{t:'command',j:8,k:'bad'}])input(l,1,a);
for(let n=0;n<24;n++){
 const w=world(n);
 art('field'+n);art('thumb'+n);
 assert(w.forts.length>=2);
 for(const j of w.plots)assert(w.forts.includes(w.owner[w.nodes[j][2]]));
 for(const j of [...w.forts,...w.chests,...w.guards])assert(w.d[w.start][j]<1e6);
 for(let k=0;k<3;k++){
  const s=create(n*21+k+7);s.n=n;s.p[0].f=k;s.p[1].f=(k+1)%3;
  if(n>7)s.h.best[0]=s.h.best[1]=2345;
  s.h.best.fill(2840,8*(n>>3),n);
  s.h.xp[n>>3]=rewardXP.slice(0,n%8).reduce((x,y)=>x+y,0);
  assert(unlocked(s.h,n));
  for(let t=0;t<21000&&s.phase!==2;t++)run(s);
  assert(s.grade>0,'incomplete map '+n+' pairing '+k);
  assert.equal(s.reward,rewardXP[n%8]);assert.equal(view(s).h.best[n],s.t);
  assert(restore(save(s)),'save after map '+n);
  assert(game.saveLabel(s).includes(missions[s.next]));
  input(s,0,{t:'continue'});assert.equal(s.phase,2);
  input(s,1,{t:'continue'});
  if(n%8===7)assert.equal(s.result.winner,'both');else assert.equal(s.n,n+1)
 }
}
console.log('Conquest: 9 layouts, 3 campaigns, 72 co-op victories, 27 decrees, 12 spells, 22 badges, legacy saves OK');
