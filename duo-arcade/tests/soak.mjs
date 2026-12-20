import {SnapReader} from '../web/wire.js';
import {randomBytes} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {listen} from '../server/network.mjs';
import {catalog as modules} from '../web/catalog.js';
const catalog=process.env.STAGED==='1'?Object.fromEntries(await Promise.all(Object.keys(modules).map(async k=>[k,(await import('../lab/host/'+k+'.cjs')).default.default]))):modules;
import WebSocket from 'ws';
const longRun=process.env.STORY_TEST?.split(',');
const names=longRun||process.env.SOAK_GAMES?.split(',')||Object.keys(catalog);
if(!names.every(k=>Object.hasOwn(catalog,k)))throw Error('Unregistered game');
// Flash levels end in the native game, so use dedicated controller lanes.
// Server-scored games keep rotating after a result.
const rounds=names.filter(id=>!modules[id].flash);
if(longRun&&rounds.length!==names.length)throw Error('Use SOAK_GAMES for titles without a server result');
const start=Date.now(), seconds=Number(process.argv[2]||4500);
const main=listen(catalog,{countdown:250,grace:6400});
const {hub,srv}=main;
await new Promise(r=>srv.once('listening',r));
const url='ws://127.0.0.1:'+srv.address().port+'/v1/play';
const rr=[],log=o=>console.log(new Date().toISOString(),JSON.stringify(o));
const errors=[],tally={},cap=Array(256).fill(0),latency=Array.from({length:4},()=>Array(650).fill(0));
let deltas=0,rawWire=0,syncs=0,recon=0,bytes=0,bad=0,closed=false;
function pct(b,f=.99){let n=b.reduce((a,x)=>a+x,0)*f,s=0;return b.findIndex(x=>(s+=x)>=n)}
const tick=hub.tick.bind(hub);
hub.tick=(...args)=>{const t=performance.now();tick(...args);cap[Math.min(255,Math.round((performance.now()-t)*10))]++};
function stats(){log({elapsed:Math.round((Date.now()-start)/1000),tally,stages:rr.map(l=>{const r=hub.rooms.get(l.code);return r?.data?catalog[r.game].saveLabel?.(r.data):null}),clientErrors:errors.slice(-4),countErrors:errors.length,bad,deltas,syncs,rawMB:(rawWire/1e6).toFixed(1),wireMB:(bytes/1e6).toFixed(1),tick99:pct(cap)/10,msPerTick:+(main.perf.ms/Math.max(main.perf.ticks,1)).toFixed(3),late:main.perf.late,big:main.perf.big,ack50:latency.map(x=>pct(x,.50)),ack95:latency.map(x=>pct(x,.95)),...hub.stats,rss:Math.round(process.memoryUsage().rss/1048576),clients:hub.clients.size})}
const lag=[0,15,40,85],jitter=[0,4,12,28];
function peer(lane,i){
 const key=randomBytes(16).toString('hex');
 const p={on:false,q:0,ack:0,ts:new Map(),at:0};
 p.send=(t,args={},apply=true)=>{
   const sock=p.sock;
   const send=()=>{if(sock?.readyState===1)sock.send(JSON.stringify({t,...args}))};
   if(!apply||!lane.index){send();return}
   const slot=lane.index,now=performance.now(),when=Math.max(p.at,now+lag[slot]+(Math.random()*2-1)*jitter[slot]);
   p.at=when;setTimeout(send,Math.max(0,when-now));
 };
 p.connect=()=>{
  const reader=new SnapReader();
  const sock=p.sock=new WebSocket(url);p.on=false;
  sock.on('open',()=>p.send('hello',{name:'QA',key,avatar:i,v:1,flash:1,conquest:3,delta:process.env.FULL?0:1},false));
  sock.on('error',()=>errors.push('websocket failure'));
  sock.on('message',data=>{
   bytes+=data.length;
   const frame=JSON.parse(data);if(frame.t==='d')deltas++;
   const m=reader.read(frame,()=>{syncs++;p.send('sync',{},false)});
   if(!m)return;
   rawWire+=m.t==='snap'?Buffer.byteLength(JSON.stringify(m)):data.length;
   if(m.t==='hello'){
      if(lane.code)p.send('join',{code:lane.code,resume:p.rejoining},false);
      else p.send('create',{game:lane.name()},false);
   }else if(m.t==='err'){errors.push(m.code)}
   else if(m.t==='room'){
      p.on=true;p.rejoining=false;p.room=m;
      if(!lane.code){lane.code=m.code;lane.p[1].connect()}
      if(m.phase==='lobby'&&!m.players[i].ready&&m.players.every(x=>x?.online)&&!p.waiting){
         p.waiting=true;p.send('ready',{on:true},false);
      }
      if(m.phase==='play'){
        p.waiting=false;
        if(lane.round!==m.round){lane.round=m.round;lane.changed=Date.now();lane.disrupted=false}
      }
      if(m.phase==='end'&&i===0&&m.round!==lane.end){
        lane.end=m.round;tally[m.game]=(tally[m.game]||0)+1;lane.k++;
        if(longRun){
          lane.finished=true;
          // Release completed lanes promptly while another longer campaign
          // runs. Otherwise these idle lobbies deliberately expire at 45 min.
          setTimeout(()=>{for(const c of lane.p)if(c.on)c.send('leave',{},false)},500)
        }else setTimeout(()=>p.send('choose',{game:lane.name()},false),300);
      }
   }else if(m.t==='snap'){
      if(!m.s||typeof m.s!=='object'||m.s.result===undefined)bad++;
      if(p.ts.has(m.q)){
         const lagRound=performance.now()-p.ts.get(m.q)+lag[lane.index];
         latency[lane.index][Math.max(0,Math.min(649,Math.round(lagRound)))]++;
         for(const num of p.ts.keys())if(num<=m.q)p.ts.delete(num);
      }
   }
  })
 };
 return p;
}
for(let i=0;i<Math.max(lag.length,names.length);i++){
 const initial=names[i%names.length];
 const lane={index:i%lag.length,code:null,k:rounds.indexOf(initial),round:0,end:-1,changed:Date.now(),
   name(){return this.k<0?initial:rounds[this.k%rounds.length]}};
 lane.p=[peer(lane,0),peer(lane,1)];lane.p[0].connect();rr.push(lane)
}
const drive=setInterval(()=>{
 for(const lane of rr){
   const r=hub.rooms.get(lane.code);
   if(!r||r.phase!=='play'||r.paused||lane.lastTick===r.tick)continue;
   lane.lastTick=r.tick;
   if((!lane.disrupted&&lane.index===2&&r.tick>270)||(longRun&&lane.index===2&&r.tick>lane.disruptionAt)){
      lane.disrupted=true;lane.disruptionAt=r.tick+18030;const b=lane.p[1];b.rejoining=true;b.on=false;b.sock.terminate();recon++;
      setTimeout(()=>b.connect(),1100);
      continue;
   }
   for(let i=0;i<2;i++){
      const p=lane.p[i];
      if(!p.on||p.room.round!==r.round)continue;
      const a=modules[r.game].flash?(r.tick%3?null:{k:r.tick%6?16<<i:0}):catalog[r.game].bot(r.data,i,1/30);
      if(a!=null){
        const q=++p.q;p.ts.set(q,performance.now());
        if(p.ts.size>150)p.ts.delete(p.ts.keys().next().value);
        p.send('i',{round:r.round,q,a});
      }
   }
 }
 if(((Date.now()-start)>=seconds*1000||rr.every(l=>l.finished))&&!closed){
   closed=true;stats();
   for(const lane of rr)for(const p of lane.p)p.sock?.terminate();
   main.close();clearInterval(drive);clearInterval(poll);clearInterval(ping);
   setTimeout(()=>process.exit(hub.stats.errors||errors.length||bad?1:0),300);
 }
},12);
const poll=setInterval(stats,60000),ping=setInterval(()=>{for(const lane of rr)for(const p of lane.p){if(p.on)p.send('ping',{time:Date.now()},false)}},8500);
log({duration:seconds,games:names,lanes:rr.length,simulatedRtt:lag.map(x=>x*2)});
