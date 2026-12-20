import {listen} from '../server/network.mjs';
import {catalog} from '../web/catalog.js';
import WebSocket from 'ws';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
const main=listen(catalog,{countdown:110,grace:6000});
const {hub,srv}=main;
await new Promise(r=>srv.once('listening',r));
const url='ws://127.0.0.1:'+srv.address().port+'/v1/play';
class Client{
  constructor(){this.key=randomBytes(16).toString('hex');this.msg=[];}
  connect(features={conquest:3,flash:1}){
    this.ws=new WebSocket(url);
    this.ws.on('message',data=>{const m=JSON.parse(data);this.msg.push(m);if(m.t==='room')this.room=m;if(m.t==='snap')this.snap=m});
    this.ws.on('open',()=>this.send('hello',{key:this.key,name:'拾光✨',avatar:4,v:1,...features}));
    return this.until(x=>x.t==='hello')
  }
  send(t,p={}){this.ws.send(JSON.stringify({t,...p}))}
  async until(fn){
   for(let i=0;i<240;i++){
     const at=this.msg.findIndex(fn);
     if(at>=0)return this.msg.splice(0,at+1).at(-1);
     await sleep(10);
   }
   throw Error('Message timeout '+fn.toString()+' last '+this.msg.map(x=>x.t).slice(-3));
  }
}
const a=new Client(),b=new Client(),c=new Client();
async function legacy(){
 const retired='isles rift lantern kitchen hockey crates tanks orbit fleet pairs counter links beat realm'.split(' ');
 const host=new Client(),guest=new Client();
 try{
   await Promise.all([host.connect({}),guest.connect({})]);
   async function reject(p,t,game){
     p.send(t,{game});
     const m=await p.until(x=>x.t==='err');
     assert.equal(m.code,'game');assert.match(m.text,/已下架/);
   }
   for(const game of retired)await reject(guest,'create',game);
   assert.equal(hub.rooms.size,0);
   host.send('create',{game:'drift'});
   const {code}=await host.until(x=>x.t==='room');
   host.send('ready',{on:true});await host.until(x=>x.t==='room'&&x.players[0].ready);
   for(const game of retired.slice(0,12))await reject(host,'choose',game);
   guest.send('join',{code});await guest.until(x=>x.t==='room');
   // Respect the same per-client rate limits as the app before retrying.
   await sleep(800);
   for(const game of retired.slice(12))await reject(guest,'choose',game);
   const room=hub.rooms.get(code);
   assert.equal(room.game,'drift');assert.equal(room.p[0].ready,true);
   for(const p of [host,guest]){p.send('leave');await p.until(m=>m.t==='left')}
   assert.equal(hub.rooms.size,0);
 }finally{host.ws?.terminate();guest.ws?.terminate()}
}
try{
 const all=Object.keys(catalog);
 assert.deepEqual([...all].sort(),['bastion','blade','conquest','drift','ice','sky']);
 const health=await fetch('http://127.0.0.1:'+srv.address().port+'/v1/health');
 assert.deepEqual(await health.json(),{service:'duo',protocol:1,games:all});
 await legacy();
 await Promise.all([a.connect(),b.connect(),c.connect()]);
 a.send('create',{game:'drift'});
 const r=await a.until(m=>m.t==='room');
 assert.equal(r.players[0].name,'拾光');
 b.send('join',{code:r.code});await b.until(x=>x.t==='room');
 c.send('join',{code:r.code});assert.equal((await c.until(x=>x.t==='err')).code,'full');
 for(const game of all){
   a.send('choose',{game});await b.until(m=>m.t==='room'&&m.game===game&&m.phase==='lobby');
   a.send('ready',{on:true});b.send('ready',{on:true});
   const start=m=>m.t==='room'&&m.game===game&&m.phase==='play';
   await Promise.all([a.until(start),b.until(start)]);
   const round=a.room.round;
   await b.until(m=>m.t==='snap'&&m.round===round);
   assert(a.room.players.every(x=>x.ready));
   const room=hub.rooms.get(r.code);
   if(game==='drift'){
     b.ws.terminate();await a.until(m=>m.t==='room'&&m.paused===true);
     const n=room.tick;await sleep(120);assert.equal(room.tick,n);
     await b.connect();b.send('join',{resume:true,code:r.code});await b.until(start);
     assert.equal(b.room.seat,1);assert.equal(b.room.round,round);
   }
   for(let i=0;i<2;i++){
      const actor=i?b:a;
      for(const act of [null,[],{'__proto__':{}},{x:-1e204,y:1e212},'hello',{},42])actor.send('i',{a:act,q:++actor.local|| (actor.local=1),round});
   }
   await sleep(70);assert.equal(hub.stats.errors,0);
   if(game==='blade'||game==='ice'){
     b.send('i',{a:{k:17},q:++b.local,round});
     assert.equal((await a.until(m=>m.t==='pad'&&m.round===round)).k,17);
     b.send('i',{a:{k:0},q:++b.local,round});
     assert.equal((await a.until(m=>m.t==='pad'&&m.round===round)).k,0);
     assert.equal(room.data.result,null);
     b.send('leave');await b.until(m=>m.t==='left');
     await a.until(m=>m.t==='room'&&m.round===round&&m.phase==='lobby'&&!m.players[1]);
     b.send('join',{code:r.code});await b.until(m=>m.t==='room');
     console.log(game,'round',round,'original controls and voluntary exit ok');
     continue
   }
   {
     for(let i=0;i<475000&&!room.data.result;i++){
       for(let j=0;j<2&&!room.data.result;j++){const x=catalog[game].bot(room.data,j,1/30);if(x!=null)catalog[game].input(room.data,j,x)}
       if(!room.data.result)catalog[game].step(room.data,1/30);
     }
     assert(room.data.result,game+' needs ending');
   }
   hub.finish(room);
   assert.equal(hub.stats.errors,0);
   if(game==="conquest"){
     const record=hub.vault.load(a.key,game);assert.ok(record?.label);
     const replay=catalog[game].restore(record.data);assert.equal(replay.n,7);
     assert.ok(replay.h.best.slice(0,8).every(Boolean));
   }
   await a.until(m=>m.t==='room'&&m.phase==='end'&&m.round===round);
   assert(a.snap.s.result&&a.snap.round===round,'end snapshot');
   console.log(game,'round',round,'both clients ok');
   await sleep(360);
 }
 b.send('leave');await b.until(m=>m.t==='left');a.send('leave');await a.until(m=>m.t==='left');
 assert.equal(hub.rooms.size,0);console.log(hub.stats);
}finally{for(const p of [a,b,c])p.ws?.terminate();main.close()}
