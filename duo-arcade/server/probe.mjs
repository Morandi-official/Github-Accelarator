import {WebSocket} from 'ws';
import fs from 'node:fs';
import {connect,checkServerIdentity} from 'node:tls';
import {randomBytes} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
export async function probe(catalog){
 const publicTest=process.argv.includes('--public');
 const ca=fs.readFileSync(process.env.DUO_PUBLIC_CA||'/etc/duo-arcade/ca.pem');
 const params={origin:'https://appassets.androidplatform.net',ca,handshakeTimeout:7000};
 if(!publicTest)params.lookup=(_h,_o,cb)=>cb(null,'127.0.0.1',4);
 if(!publicTest)params.createConnection=(options)=>connect({...options,path:undefined,host:'127.0.0.1',checkServerIdentity:(_hostname,cert)=>checkServerIdentity(process.argv.includes('--testhost')?'127.0.0.1':'games.example.invalid',cert)});
 let pings=[],acks=[],frames=0,inflight=new Map(),version;
 const host=process.argv.includes('--testhost')?'127.0.0.1:4445':'games.example.invalid';
 function newPlayer(i,key=randomBytes(16).toString('hex')){
  const ws=new WebSocket('wss://'+host+'/v1/play',params);
  const a={ws,send:(t,args={})=>ws.send(JSON.stringify({t,...args})),key};
  ws.on('open',()=>{version=ws._socket.getProtocol();a.send('hello',{v:1,key,avatar:i,name:'连通测试'})});
  ws.on('error',e=>{console.log('ws-error',e.code||e.name)});
  ws.on('message',data=>{
    const m=JSON.parse(data);
    if(m.t==='pong')pings.push(performance.now()-m.time);
    if(m.t==='snap'){
      frames++;
      if(i===0&&inflight.has(m.q)){acks.push(performance.now()-inflight.get(m.q));inflight.delete(m.q)}
    }
    if(m.t==='err')console.log('server-reply',m.code);
    a[m.t]=m;
  });
  return a
 }
 const until=async fn=>{for(let n=0;n<450;n++){if(fn())return;await wait(21)}throw Error('time')};
 const a=newPlayer(0);let b=newPlayer(1);
 try{
   await until(()=>a.hello&&b.hello);
   const game=catalog.drift.id;
   a.send('create',{game});await until(()=>!!a.room);
   const code=a.room.code;
   b.send('join',{code});await until(()=>!!b.room&&a.room.players[1]);
   a.send('ready',{on:true});b.send('ready',{on:true});
   await until(()=>a.room.phase==='play'&&b.room.phase==='play');
   const round=a.room.round;
   for(const p of [a,b])p.send('i',{round,q:1,a:{k:'vote',v:0}});
   await until(()=>a.snap?.s.phase==='grid'&&b.snap?.s.phase==='grid');
   assert.deepEqual(a.snap.s.vote,[0,0]);
   let q=1;
   for(let j=0;j<72;j++){
     if(j%4===0)a.send('ping',{time:performance.now()});
     if(j%2===0){
       inflight.set(++q,performance.now());
       a.send('i',{round,q,a:{k:'turn',v:j===70?0:Math.sin(j*.38)}});
     }
     if(j===39){
       b.ws.terminate();await until(()=>a.room.paused);
       b=newPlayer(1,b.key);await until(()=>!!b.hello);
       b.send('join',{code,resume:true});await until(()=>b.snap&&!a.room.paused);
       assert.equal(b.room.round,round);assert.equal(b.room.seat,1)
     }
     await wait(30)
   }
   await until(()=>a.snap.q===q&&a.snap.s.p[0].turn===0);
   a.send('leave');b.send('leave');await until(()=>a.left&&b.left);
   assert(acks.length>=14&&pings.length>=10&&frames>=50);
   const stat=arr=>{arr.sort((a,b)=>a-b);return [.5,.95].map(q=>Math.round(arr[Math.floor(q*arr.length)]*100)/100)};
   console.log('checked',publicTest?'public-route':'loopback',version,'peers=2 resume=ok',JSON.stringify({frames,ack:acks.length,ping:pings.length,RTT_ms:stat(pings),actionAck_ms:stat(acks)}));
 }finally{a.ws.terminate();b.ws.terminate()}
}
