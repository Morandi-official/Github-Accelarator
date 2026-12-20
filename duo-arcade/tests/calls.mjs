import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import WebSocket from 'ws';
import {listen} from '../server/network.mjs';
import {catalog} from '../web/catalog.js';

// Local integration with real sockets. No cameras, microphones or external ICE
// servers are required to test signalling, consent and isolated frame relays.
const main=listen(catalog,{countdown:100});
await once(main.srv,'listening');
const url='ws://127.0.0.1:'+main.srv.address().port+'/v1/play';
const clients=[];
const randomId=()=>randomBytes(8).toString('hex');
const packet=(id,kind=1,bytes=Buffer.from([1,2,3]))=>
 Buffer.concat([Buffer.from([67,kind]),Buffer.from(id,'hex'),bytes]);
async function client({call=true,key=randomBytes(16).toString('hex'),flash=true}={}){
 const ws=new WebSocket(url),p={key,ws,msg:[],frames:[]};clients.push(p);
 ws.on('message',(data,binary)=>{
  if(binary)p.frames.push(data);
  else p.msg.push(JSON.parse(data))
 });
 p.send=(t,m={})=>ws.send(JSON.stringify({t,...m}));
 p.signal=(op,id,data={})=>p.send('call',{op,id,data});
 p.take=async(t,pred=()=>true)=>{
  for(let i=0;i<320;i++){
   const index=p.msg.findIndex(m=>m.t===t&&pred(m));
   if(index>=0)return p.msg.splice(index,1)[0];
   await sleep(5)
  }
  throw Error('Missing '+t+' '+p.msg.map(x=>x.t).slice(-7))
 };
 p.call=(op,id)=>p.take('call',m=>m.op===op&&m.id===id);
 p.flush=async()=>{p.send('ping',{time:17});await p.take('pong')};
 p.clear=()=>{p.msg.length=0;p.frames.length=0};
 await once(ws,'open');
 p.send('hello',{v:1,key,call:call?1:undefined,flash:flash?1:undefined});
 await p.take('hello');return p
}
async function join(a,b,game){
 a.send('create',{game});const {code}=await a.take('room');
 b.send('join',{code});
 const room=await b.take('room',m=>m.code===code);
 await a.take('room',m=>m.code===code&&m.players[1]);
 return room
}
async function noCall(sender,...receivers){
 await sender.flush();
 for(const p of receivers){
  await p.flush();
  assert.equal(p.msg.filter(x=>x.t==='call').length,0);
  assert.equal(p.frames.length,0)
 }
}
async function accept(a,b,id){
 a.signal('invite',id,{video:true,audio:true});
 const invite=await b.call('invite',id);
 assert.deepEqual(invite.data,{video:true,audio:true});
 b.signal('accept',id,{video:true,audio:true});
 await a.call('accept',id)
}
async function expectClose(p,bytes){
 const closed=once(p.ws,'close');p.ws.send(bytes);
 assert.equal((await closed)[0],1009)
}
try{
 const [a,b,c,d,old]=await Promise.all([client(),client(),client(),client({flash:false}),client({call:false})]);
 const id=randomId(),alt=randomId();
 const lobby=await join(a,b,'ice'),other=await join(c,old,'drift');
 const r=main.hub.rooms.get(lobby.code);
 assert.deepEqual(lobby.players.map(x=>x.call),[1,1]);
 assert.deepEqual(other.players.map(x=>x.call),[1,0]);
 c.signal('invite',id);
 assert.equal((await c.call('decline',id)).data.reason,'unsupported');
 await noCall(c,old);
 old.send('leave');await old.take('left');
 c.signal('invite',alt);
 assert.equal((await c.call('decline',alt)).data.reason,'offline');
 d.send('join',{code:other.code});await d.take('room');
 await c.take('room',x=>x.players[1]?.call===1);
 a.signal('invite','INVALID');a.signal('accept',id);
 a.signal('offer',id,{sdp:'x'});a.ws.send(packet(id));await noCall(a,b);
 a.signal('invite',id);await b.call('invite',id);
 b.signal('invite',alt);assert.equal((await b.call('decline',alt)).data.reason,'busy');
 a.signal('accept',id); // Caller cannot consent for the other seat.
 a.signal('offer',id,{type:'offer',sdp:'x'.repeat(4096)});
 a.signal('ice',id,{candidate:'example'});a.ws.send(packet(id));
 await noCall(a,b);
 b.signal('accept',alt);b.ws.send(packet(id));await noCall(b,a);
 assert.equal(r.call.active,false);
 b.signal('decline',id);await a.call('decline',id);assert.equal(r.call,null);

 const live=randomId();
 // Matching session ids in different rooms cannot be used as addresses.
 await Promise.all([accept(a,b,live),accept(c,d,live)]);
 // A stale client's unavailable game choice must not disrupt a call.
 d.send('choose',{game:'fleet'});
 assert.match((await d.take('err',m=>m.code==='game')).text,/已下架/);
 assert.equal(main.hub.rooms.get(other.code).game,'drift');
 const offer={type:'offer',sdp:'v=0\r\n'+'a=ice-options:trickle\r\n'.repeat(720)};
 const answer={type:'answer',sdp:'v=0\r\n'+'a=mid:audio\r\n'.repeat(980)};
 a.send('call',{op:'offer',id:live,data:offer,to:other.code});
 assert.deepEqual(await b.call('offer',live),{t:'call',op:'offer',id:live,data:offer});
 b.signal('answer',live,answer);assert.deepEqual((await a.call('answer',live)).data,answer);
 const candidate={candidate:'candidate:1 1 UDP 500 192.0.2.1 5355 typ host',sdpMLineIndex:0,sdpMid:'video',usernameFragment:'test'};
 for(let i=0;i<23;i++)a.signal('ice',live,candidate);
 for(let i=0;i<23;i++)assert.deepEqual((await b.call('ice',live)).data,candidate);
 await noCall(a,c,d);
 a.signal('mode',live,{video:false,mic:true});await b.call('mode',live);
 b.signal('fallback',live);await a.call('fallback',live);
 a.signal('end',alt);a.signal('decline',live);
 a.signal('offer',live,{type:'answer',sdp:'invalid'});
 a.signal('ice',live,{candidate:{candidate:'nested'}});
 a.signal('other',live);a.signal('mode',live,{sdp:'invalid'});
 a.ws.send(packet(alt));a.ws.send(packet(live,6));a.ws.send(packet(live,0));a.ws.send(Buffer.alloc(10,67));
 await noCall(a,b);assert(r.call.active);
 const video=[
  packet(live,1,Buffer.from('ffd8ffe00004ffd9','hex')),
  packet(live,2,Buffer.alloc(960)),
  packet(live,3,Buffer.from('8AIAnQEqEAAQAABHCIWFiIWEiAICAnWqA/gD+gINTRgA/v1u8//itYdZxf+K3//TZPFXjP/piwA=','base64')),
  packet(live,4,Buffer.from('sQEABRCsABgAGFgv9AAIAAA=','base64')),
  packet(live,5,Buffer.from([248,255,254]))
 ];
 for(const buf of video){a.ws.send(buf);b.ws.send(buf)}
 await a.flush();await b.flush();await a.flush();
 assert.deepEqual(a.frames,video);assert.deepEqual(b.frames,video);
 await noCall(a,c,d);
 a.clear();b.clear();
 d.ws.send(video[4]);await d.flush();await c.flush();
 assert.deepEqual(c.frames,[video[4]]);c.clear();
 await noCall(d,a,b);

 // Lobby, countdown, play, end, game selection and rematch use the same
 // signalling session, with neither call credentials nor SDP in snapshots.
 for(const p of [a,b])p.send('ready',{on:true});
 await a.take('room',x=>x.phase==='count');
 a.signal('mode',live,{video:true});await b.call('mode',live);
 await b.take('room',x=>x.phase==='play');assert(r.call.active);
 const snap=await b.take('snap');
 assert(!JSON.stringify(snap).includes(live));
 const flash=Buffer.alloc(14);flash[0]=70;flash[1]=1;flash.writeUInt16BE(1,2);
 a.ws.send(flash);a.ws.send(video[4]);await a.flush();await b.flush();
 assert.deepEqual(b.frames,[flash,video[4]]);
 a.clear();b.clear();
 // Backpressure drops call video first and keeps controller edges intact.
 const dst=r.p[1].ws;
 Object.defineProperty(dst,'bufferedAmount',{value:18000,configurable:true});
 a.ws.send(video[0]);a.ws.send(video[4]);await a.flush();await b.flush();
 delete dst.bufferedAmount;
 assert.deepEqual(b.frames,[video[4]]);
 b.clear();
 const large=packet(live,1,Buffer.alloc(98304-10));
 for(let i=0;i<12;i++)a.ws.send(large);
 a.ws.send(video[4]);
 b.send('i',{a:{k:16},round:1,q:1});b.send('i',{a:{k:0},round:1,q:2});
 assert.equal((await a.take('pad')).k,16);assert.equal((await a.take('pad')).k,0);
 await a.flush();await b.flush();
 assert(b.frames.length>=1&&b.frames.length<12);
 assert.deepEqual(b.frames.at(-1),video[4]);
 a.clear();b.clear();
 // The original titles have no synthetic result; simulate the normal
 // room's end transition without changing code in those games.
 r.data.result={winner:'both'};main.hub.finish(r);
 await a.take('room',x=>x.phase==='end');
 a.signal('mode',live,{audio:true});await b.call('mode',live);
 a.send('choose',{game:'blade'});await b.take('room',x=>x.phase==='lobby'&&x.game==='blade');
 for(const p of [a,b])p.send('ready',{on:true});
 await a.take('room',x=>x.phase==='play'&&x.round===2);assert(r.call.active);
 b.ws.send(video[1]);await b.flush();await a.flush();assert.deepEqual(a.frames,[video[1]]);
 a.clear();b.clear();
 a.signal('end',live);await b.call('end',live);assert.equal(r.call,null);
 a.ws.send(video[4]);await noCall(a,b);
 // Late messages from an earlier call cannot affect a new call.
 const next=randomId();await accept(b,a,next);
 a.signal('end',live);a.ws.send(video[4]);await noCall(a,b);
 assert.equal(r.call.id,next);
 b.send('hide',{on:true});await a.call('end',next);await b.call('end',next);
 assert.equal(r.call,null);
 b.send('hide',{on:false});await b.flush();
 const timeout=randomId();a.signal('invite',timeout);await b.call('invite',timeout);
 r.call.expires=Date.now()-1;main.hub.reap();
 assert.equal((await a.call('end',timeout)).data.reason,'timeout');
 await b.call('end',timeout);assert.equal(r.call,null);
 const dropped=randomId();await accept(b,a,dropped);
 a.ws.terminate();await b.call('end',dropped);assert.equal(r.call,null);
 const replacement=await client({key:a.key});
 replacement.send('join',{code:lobby.code,resume:true});await replacement.take('room');
 b.ws.send(packet(dropped));await noCall(b,replacement);
 const swap=randomId();await accept(replacement,b,swap);
 const swapper=await client({key:a.key});
 swapper.send('join',{code:lobby.code,resume:true});await swapper.take('room');
 await b.call('end',swap);assert.equal(r.call,null);
 const left=randomId();await accept(swapper,b,left);
 b.send('leave');await swapper.call('end',left);assert.equal(r.call,null);
 // Oversize ordinary JSON still fails, even on a call-capable connection.
 await expectClose(swapper,JSON.stringify({t:'ping',payload:'x'.repeat(1401)}));
 await expectClose(c,JSON.stringify({t:'call',op:'offer',id:live,data:{sdp:'x'.repeat(49152)}}));
 await d.call('end',live);
 assert.equal(main.hub.stats.errors,0);
 console.log('Call relay OK: consent, SDP/ICE, 5 media types, limits, game controls, cross-round calls, expiry and disconnect');
}finally{
 for(const p of clients)p.ws.terminate();
 main.close()
}
