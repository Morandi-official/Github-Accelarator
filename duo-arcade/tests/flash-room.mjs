import assert from 'node:assert/strict';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {randomBytes} from 'node:crypto';
import WebSocket from 'ws';
import {listen} from '../server/network.mjs';
import * as state from '../web/games/flash/state.js';

// Run with node tests/flash-room.mjs. No SWF, external host or phone required.
const main=listen({blade:state,ice:state,other:state},{countdown:85});
await once(main.srv,'listening');
const url='ws://127.0.0.1:'+main.srv.address().port+'/v1/play';
const peers=[];
async function client(modern=true,key=randomBytes(16).toString('hex')){
 const ws=new WebSocket(url),p={ws,key,frames:[],messages:[],q:0};
 peers.push(p);
 ws.on('message',(d,b)=>b?p.frames.push(d):p.messages.push(JSON.parse(d)));
 p.send=(t,data)=>ws.send(JSON.stringify({t,...data}));
 p.act=(a,round=1)=>p.send('i',{a,q:++p.q,round});
 p.take=async (t,pred=()=>true)=>{
  for(let j=0;j<300;j++){
   const i=p.messages.findIndex(v=>v.t===t&&pred(v));
   if(i>=0)return p.messages.splice(i,1)[0];
   await sleep(5)
  }
  throw Error('Missing '+t+' '+JSON.stringify(p.messages.slice(-3)))
 };
 p.barrier=async()=>{p.send('ping',{time:12});await p.take('pong')};
 await once(ws,'open');
 p.send('hello',{key,v:1,name:'玩家',flash:modern?1:undefined,delta:1});
 await p.take('hello');
 return p
}
const start=async(a,b,game)=>{
 a.send('create',{game});
 const {code}=await a.take('room',x=>!x.players[1]);
 b.send('join',{code});await b.take('room');
 a.send('ready',{on:true});b.send('ready',{on:true});
 await a.take('room',x=>x.phase==='count');
 a.ws.send(frame(1));
 await b.take('room',x=>x.phase==='play');
 assert.equal(b.frames.length,0);
 return code
};
// A tiny PNG, sample audio and two elementary VP8 packets, key then delta.
const payloads=[
 null,
 Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'),
 Buffer.alloc(512,0x7f),
 Buffer.from('8AIAnQEqEAAQAABHCIWFiIWEiAICAnWqA/gD+gINTRgA/v1u8//itYdZxf+K3//TZPFXjP/piwA=','base64'),
 Buffer.from('sQEABRCsABgAGFgv9AAIAAA=','base64')
];
function frame(type,round=1,seq=0,payload=payloads[type]){
 const head=Buffer.alloc(8);
 head[0]=0x46;head[1]=type;head.writeUInt16BE(round,2);head.writeUInt32BE(seq,4);
 return Buffer.concat([head,payload])
}
async function requireFrames(p,n){
 for(let attempts=0;attempts<300&&p.frames.length<n;attempts++)await sleep(5);
 assert.equal(p.frames.length,n);
}
try{
 const [a,b,c,d,old]=await Promise.all([client(),client(),client(),client(),client(false)]);
 old.send('create',{game:'blade'});assert.equal((await old.take('err')).code,'game');
 old.send('create',{game:'other'});const legacy=await old.take('room');
 a.send('join',{code:legacy.code});await a.take('room');
 a.send('choose',{game:'ice'});assert.equal((await a.take('err')).code,'game');
 assert.equal(main.hub.rooms.get(legacy.code).game,'other');
 for(const p of [a,old]){p.send('leave');await p.take('left');p.messages=[]}
 const [code,second]=await Promise.all([start(a,b,'blade'),start(c,d,'ice')]);
 old.send('join',{code});assert.equal((await old.take('err')).code,'game');
 const room=main.hub.rooms.get(code);
 assert.equal(room.data.host,0);
 b.ws.send(frame(1)); // A guest cannot send media to the host.
 a.ws.send(Buffer.alloc(8));
 a.ws.send(frame(1,2)); // Wrong round.
 a.ws.send(frame(0,1,0,Buffer.alloc(3)));
 const malformed=frame(1);malformed[0]=0;a.ws.send(malformed);
 const valid=[1,2,3,4].map((type,i)=>frame(type,1,i+1));
 for(const buf of valid)a.ws.send(buf);
 await b.barrier();await requireFrames(b,valid.length);
 assert.deepEqual(b.frames,valid);
 assert.equal(a.frames.length+c.frames.length+d.frames.length,0);
 // Press and release within a single 30 Hz tick must both reach the host.
 a.act({k:4});b.act({k:511});b.act({k:0});
 assert.equal((await a.take('pad')).k,511);assert.equal((await a.take('pad')).k,0);
 assert.equal((await b.take('snap',s=>s.s.keys[0]===4)).s.host,0);
 b.act({k:400},0);b.act({k:512});b.act({k:-1});b.act({k:'1'});
 b.act({sync:1});b.act({sync:1});await b.barrier();
 assert.equal((await a.take('refresh')).round,1);
 assert.deepEqual(room.data.keys,[4,0]);
 assert(!a.messages.some(x=>x.t==='refresh'||x.t==='pad'));
 assert(!b.messages.some(x=>x.t==='pad'));
 assert(!d.messages.some(x=>x.t==='pad'||x.t==='refresh'));
 b.act({k:8});await a.take('pad',x=>x.k===8);b.send('hide',{on:true});
 await a.take('room',x=>x.paused);await a.take('pad',x=>x.k===0);
 assert.deepEqual(room.data.keys,[0,0]);
 a.ws.send(frame(1));a.act({k:8});await a.barrier();
 assert.deepEqual(room.data.keys,[0,0]);assert.equal(b.frames.length,4);
 b.send('hide',{on:false});await b.take('snap',x=>x.s.keys[0]===0&&x.s.keys[1]===0);
 await b.barrier();assert(!room.paused);
 b.act({k:128});await a.take('pad',x=>x.k===128);
 b.ws.terminate();await a.take('room',x=>x.paused);
 assert.deepEqual(room.data.keys,[0,0]);assert.equal((await a.take('pad')).k,0);
 const resumed=await client(true,b.key);resumed.send('join',{code,resume:true});
 assert.deepEqual((await resumed.take('snap')).s.keys,[0,0]);assert(!room.paused);
 assert(!room.data.result);
 room.tick=30*43200;await sleep(65);assert.equal(room.phase,'play');
 a.ws.send(frame(3,1,7));await requireFrames(resumed,1);
 assert.deepEqual(resumed.frames[0],frame(3,1,7));
 // Voluntary exit leaves host in slot 1. A new player gets slot 0.
 a.send('leave');await a.take('left');
 await resumed.take('room',x=>x.phase==='lobby'&&x.host===1);
 a.send('join',{code});await a.take('room',x=>x.seat===0&&x.host===1);
 resumed.send('ready',{on:true});a.send('ready',{on:true});
 await resumed.take('room',x=>x.phase==='play'&&x.round===2);
 assert.equal(room.data.host,1);
 a.act({k:17},2);await resumed.take('pad',x=>x.k===17&&x.round===2);
 resumed.ws.send(frame(1,1));resumed.ws.send(frame(1,2));await requireFrames(a,1);
 assert.deepEqual(a.frames[0],frame(1,2));
 // Synthetic backpressure on the receiving side must shed media without
 // deferring subsequent controller events.
 const dst=room.p[0].ws;
 Object.defineProperty(dst,'bufferedAmount',{value:196608,configurable:true});
 resumed.ws.send(frame(3,2));await resumed.barrier();
 delete dst.bufferedAmount;
 a.act({k:0},2);await resumed.take('pad',x=>x.k===0&&x.round===2);
 assert.equal(a.frames.length,1);
 // Burst > bucket, followed by an independent recovered frame.
 const big=frame(1,1,99,Buffer.alloc(98304-8));
 for(let i=0;i<12;i++)c.ws.send(big);
 await c.barrier();await sleep(70);
 assert(d.frames.length>=1&&d.frames.length<12);assert.deepEqual(d.frames[0],big);
 c.ws.send(frame(3,1,100));await c.barrier();
 for(let i=0;i<150&&d.frames.at(-1)?.[1]!==3;i++)await sleep(5);
 assert.equal(d.frames.at(-1)?.[1],3);
 assert.equal(main.hub.rooms.get(second).data.keys[1],0);
 const tooLarge=await client(),largeJSON=await client();
 const over=once(tooLarge.ws,'close'),control=once(largeJSON.ws,'close');
 tooLarge.ws.send(Buffer.alloc(98305));largeJSON.send('ping',{pad:'x'.repeat(1401)});
 assert.equal((await over)[0],1009);assert.equal((await control)[0],1009);
 assert.equal(main.hub.stats.errors,0);
 console.log('Flash relay OK: 2 rooms, 4 media types, both host seats, key edges, pause, reconnect, limits and compatibility');
}finally{
 for(const p of peers)p.ws.terminate();
 main.close()
}
