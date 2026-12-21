import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import WebSocket from 'ws';
import {listen} from '../server/network.mjs';
import {catalog} from '../web/catalog.js';

// Two rooms on real local sockets. No network requests for media are needed.
const main=listen(catalog,{countdown:60});
await once(main.srv,'listening');
const server='ws://127.0.0.1:'+main.srv.address().port+'/v1/play';
const clients=[];
const id=randomBytes(8).toString('hex');
const audio=Buffer.concat([Buffer.from([67,5]),Buffer.from(id,'hex'),Buffer.from([248,255,254])]);
function frame(sid,size=1600){
 const b=Buffer.alloc(size+17);
 b[0]=0x57;b.write(sid,1,16,'hex');
 b.write('ffd8ffe0',17,4,'hex');b.write('ffd9',b.length-2,2,'hex');
 return b
}
async function client(cinema=1,key=randomBytes(16).toString('hex'),call=1){
 const ws=new WebSocket(server),p={key,ws,msg:[],frames:[]};clients.push(p);
 ws.on('message',(data,binary)=>binary?p.frames.push(data):p.msg.push(JSON.parse(data)));
 p.send=(t,m={})=>ws.send(JSON.stringify({t,...m}));
 p.film=(op,sid,d)=>p.send('cinema',{op,sid,d});
 p.take=async(t,match=()=>true)=>{
   for(let i=0;i<300;i++){
     const index=p.msg.findIndex(x=>x.t===t&&match(x));
     if(index>=0)return p.msg.splice(index,1)[0];
     await sleep(5)
   }
   throw Error('Missing '+t+' among '+p.msg.map(x=>x.t+'/'+x.op).slice(-6))
 };
 p.event=(op,sid)=>p.take('cinema',m=>m.op===op&&(!sid||m.sid===sid));
 p.flush=async()=>{
   const sent=Date.now();
   p.send('ping',{time:5.5});
   const pong=await p.take('pong');
   assert.equal(pong.time,5.5);
   assert(pong.server>=sent&&pong.server<=Date.now())
 };
 await once(ws,'open');
 p.send('hello',{key,v:1,cinema,call,flash:1});await p.take('hello');
 return p
}
async function quiet(sender,...others){
 await sender.flush();
 for(const p of [sender,...others]){
   if(p!==sender)await p.flush();
   assert.equal(p.msg.filter(x=>x.t==='cinema').length,0)
 }
}
async function room(a,b){
 a.send('create',{game:'drift'});
 const {code}=await a.take('room');
 a.film('invite');assert((await a.event('error')).text);
 b.send('join',{code});await a.take('room',m=>m.players[1]);
 return b.take('room')
}
async function invite(a,b){
 a.film('invite');
 const {sid}=await a.event('invite');
 assert.match(sid,/^[0-9a-f]{32}$/);
 assert.deepEqual(await b.event('invite'),{t:'cinema',op:'invite',sid});
 return sid
}
async function accept(a,b,sid){
 b.film('accept',sid);
 for(const p of [a,b]){
   const m=await p.take('room',r=>r.players.every(x=>x&&!x.ready));
   assert(!JSON.stringify(m).includes(sid));
   assert.deepEqual(await p.event('start'),{t:'cinema',op:'start',sid})
 }
}
async function verifyEnd(a,b,sid){
 for(const p of [a,b])assert.deepEqual(await p.event('end'),{t:'cinema',op:'end',sid})
}
try{
 const [a,b,c,legacy]=await Promise.all([client(),client(),client(),client(0)]);
 const lobby=await room(a,b),other=await room(c,legacy);
 const r=main.hub.rooms.get(lobby.code);
 assert.deepEqual(lobby.players.map(p=>p.cinema),[1,1]);
 assert.deepEqual(other.players.map(p=>p.cinema),[1,0]);
 c.film('invite');assert.match((await c.event('error')).text,/更新/);
 b.film('invite');assert.match((await b.event('error')).text,/房主/);
 await quiet(b,a,c,legacy);

 a.send('ready',{on:true});
 await a.take('room',m=>m.players[0].ready);
 a.send('call',{op:'invite',id,data:{video:true}});await b.take('call',m=>m.id===id);
 b.send('call',{op:'accept',id});await a.take('call',m=>m.op==='accept');
 const sid=await invite(a,b);
 const book={kind:'select',clips:[{name:'公开示例',url:'https://example.org/test.webm'}]};
 const small=frame(sid),big=frame(sid,116*1024);
 a.ws.send(small);
 a.film('accept',sid);a.film('data',sid,book);b.film('accept','stale');
 await quiet(a,b);assert.equal(b.frames.length,0);assert.equal(r.cinema.active,false);
 b.send('ready',{on:true});assert.equal((await b.take('err')).code,'cinema');
 await accept(a,b,sid);
 assert.equal(r.cinema.active,true);
 assert(r.p.every(x=>!x.ready));
 a.send('choose',{game:'sky'});b.send('again');
 for(const p of [a,b])assert.equal((await p.take('err')).code,'cinema');
 assert.equal(r.game,'drift');assert.equal(r.phase,'lobby');
 a.send('cinema',{op:'data',sid,d:book,code:other.code,seat:1});
 assert.deepEqual(await b.event('data'),{t:'cinema',sid,op:'data',d:book});
 assert(!JSON.stringify(r.cinema).includes('example.org'));
 for(const kind of ['status','sync','ready','report']){
   b.film('data',sid,{kind,at:3.125});
   assert.deepEqual((await a.event('data',sid)).d,{kind,at:3.125})
 }
 b.film('data',sid,book);b.film('data',sid,{kind:'play'});
 a.film('data',sid,['play']);a.film('data',sid,{kind:'queue',nested:{constructor:'bad'}});
 a.film('data','wrong',book);a.film('end','wrong');
 c.film('data',sid,book);
 await quiet(c,b);await quiet(a,b,c,legacy);
 assert(r.call.active&&r.cinema.active);
 // Only the visible host can send complete, current-session JPEG frames.
 b.ws.send(small);a.ws.send(frame('00'.repeat(16)));
 const bad=Buffer.from(small);bad[17]=0;a.ws.send(bad);a.ws.send(small.subarray(0,-1));
 a.ws.send(small.subarray(0,18));c.ws.send(small);
 await quiet(b,a);await quiet(c,legacy);
 assert.equal(a.frames.length+b.frames.length+c.frames.length+legacy.frames.length,0);
 a.ws.send(big);a.ws.send(big);await quiet(a,b);
 assert.deepEqual(b.frames,[big]);b.frames=[];
 await sleep(225);
 for(let i=0;i<24;i++)a.ws.send(small);
 await quiet(a,b);
 assert(b.frames.length>=2&&b.frames.length<6);b.frames=[];
 await sleep(125);
 a.ws.send(small);await quiet(a,b);assert.deepEqual(b.frames,[small]);b.frames=[];
 // Validate bound including JSON envelope, independent call media and flow control.
 const sample={t:'cinema',op:'data',sid,d:{kind:'queue',name:''}};
 sample.d.name='x'.repeat(12*1024-Buffer.byteLength(JSON.stringify(sample)));
 a.ws.send(JSON.stringify(sample));assert.deepEqual(await b.event('data'),sample);
 const target=r.p[1].ws;
 // One large picture in flight prevents new frames, but not audio or input.
 Object.defineProperty(target,'bufferedAmount',{value:60000,configurable:true});
 a.ws.send(small);a.ws.send(audio);a.film('data',sid,{kind:'pause'});
 await b.event('data',sid);assert.deepEqual(b.frames,[audio]);b.frames=[];
 Object.defineProperty(target,'bufferedAmount',{value:150000,configurable:true});
 a.film('data',sid,book);await quiet(a,b);delete target.bufferedAmount;
 for(let i=0;i<60;i++)a.film('data',sid,{kind:'cursor',i});
 a.ws.send(audio);await a.flush();await b.flush();
 const received=b.msg.filter(m=>m.t==='cinema');
 b.msg=b.msg.filter(m=>m.t!=='cinema');
 assert(received.length>0&&received.length<60);
 assert.deepEqual(b.frames,[audio]);
 a.film('end',sid);await verifyEnd(a,b,sid);
 assert(r.call.active&&!r.cinema);
 a.ws.send(small);await quiet(a,b);assert.deepEqual(b.frames,[audio]);
 b.ws.send(audio);await b.flush();await a.flush();assert.deepEqual(a.frames,[audio]);
 await sleep(300);
 const next=await invite(a,b);assert.notEqual(sid,next);
 a.film('data',sid,book);b.film('accept',sid);b.film('end',sid);await quiet(a,b);
 assert.equal(r.cinema.active,false);
 r.cinema.expires=Date.now()-10;main.hub.reap();await verifyEnd(a,b,next);
 assert(r.call.active&&!r.cinema);
 // A game can start as soon as viewing ends. It keeps the same phone call.
 for(const p of [a,b])p.send('ready',{on:true});
 await a.take('room',m=>m.phase==='play');
 assert(r.call.active);a.film('invite');await a.event('error');
 await quiet(a,b);

 // When seat zero leaves, seat one becomes host. A viewer without call
 // support can still use the larger event envelope and survive backgrounding.
 c.send('leave');await c.take('left');
 await legacy.take('room',m=>m.host===1);
 const host=await client(1,legacy.key,0),guest=await client(1,undefined,0);
 host.send('join',{code:other.code,resume:true});await host.take('room');
 guest.send('join',{code:other.code});await guest.take('room');
 await host.take('room',m=>m.players[0]);
 const second=main.hub.rooms.get(other.code);
 const live=await invite(host,guest);await accept(host,guest,live);
 second.created=Date.now()-50*60*1000;main.hub.reap();
 guest.send('hide',{on:true});await guest.flush();
 host.ws.send(frame(live));host.film('data',live,book);await quiet(host,guest);
 assert.equal(guest.frames.length,0);
 guest.send('hide',{on:false});await guest.flush();
 host.ws.send(small);host.ws.send(frame(live));await quiet(host,guest);
 assert.deepEqual(guest.frames,[frame(live)]);guest.frames=[];
 guest.film('data',live,{kind:'sync'});await host.event('data',live);
 host.film('data',live,{kind:'queue',name:'a'.repeat(2500)});await guest.event('data',live);
 guest.film('end',live);await verifyEnd(host,guest,live);
 main.hub.reap();assert(second.p.every(Boolean));
 const switched=await invite(host,guest);await accept(host,guest,switched);
 const replacement=await client(1,guest.key);
 replacement.send('join',{code:other.code,resume:true});await replacement.take('room');
 await host.event('end',switched);
 guest.ws.terminate();
 const lost=await invite(host,replacement);await accept(host,replacement,lost);
 replacement.ws.terminate();await host.event('end',lost);
 const resumed=await client(1,replacement.key);
 resumed.send('join',{code:other.code,resume:true});await resumed.take('room');
 host.film('data',lost,book);await quiet(host,resumed);
 const last=await invite(host,resumed);
 resumed.send('leave');await verifyEnd(host,resumed,last);
 await resumed.take('left');
 const closed=once(host.ws,'close');
 host.film('data',last,{kind:'queue',name:'x'.repeat(12288)});
 assert.equal((await closed)[0],1009);
 const tooLarge=once(resumed.ws,'close');
 resumed.ws.send(frame(last,116*1024+1));assert.equal((await tooLarge)[0],1009);
 assert.equal(main.hub.stats.errors,0);
 console.log('Cinema relay OK: consent, clocks, host JPEGs, limits, audio and control priority, both seats, old clients, background and teardown')
}finally{
 for(const p of clients)p.ws.terminate();
 main.close()
}
