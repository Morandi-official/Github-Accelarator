import assert from 'node:assert/strict';
import {RoomTime,Follower,media,project,publish} from '../web/cinema-sync.js';

// Deterministic model of the two independent players. Checks actual simulated
// playhead distances, not the follower's own estimate of the distance.
const epoch=1_800_000_000_000;
const vod={
 id:'vod:BV123456789A:22:0',live:false,room:0,bvid:'BV123456789A',aid:21,cid:22,ep:0,
 play:true,running:true,ready:true,speed:1,duration:300000,ms:10000
};
const live={...vod,id:'live:99',live:true,room:99,bvid:'',aid:0,cid:0,ms:0,duration:-1};
const percentile=(a,p)=>Math.round([...a].sort((x,y)=>x-y)[Math.ceil(a.length*p/100)-1]);

function units(){
 const c=new RoomTime();
 assert.equal(c.at(1),null);
 for(const [s,e,v] of [[0,2600,epoch],[12,7,epoch],[0,15,undefined],[0,14,0]])c.probe(s,e,v);
 assert.equal(c.at(50),null);
 for(const t of [0,3000,6000])c.probe(t,t+20,epoch+t+10);
 c.probe(9000,10100,epoch+10000); // one heavily asymmetric delayed probe
 assert.equal(c.at(12000),epoch+12000);
 c.probe(60000,60040,epoch+60023);
 assert.equal(c.at(60041),epoch+60044);
 c.reset();assert.equal(c.at(120000),null);

 assert(media(vod));assert(media(live));
 for(const bad of [{id:'https://example.org'},{ms:-1},{ms:1.1},{play:1},{speed:0},{speed:NaN},{speed:6}])
  assert(!media({...vod,...bad}));
 const initial={...vod,at:100,speed:1.5};
 assert.equal(project(initial,50),vod.ms);
 assert.equal(project(initial,300),vod.ms+300);
 assert.equal(project({...initial,duration:10200},300),10200);
 assert.equal(project({...initial,running:false},300),vod.ms);
 assert.equal(project({...live,at:100},300),0);
 assert(!publish(initial,{...initial,ms:10300},300));
 for(const x of [{speed:1},{play:false},{running:false},{ready:false},{ms:60000}])
  assert(publish(initial,{...initial,ms:10300,...x},300));
 assert(publish(initial,{...initial,ms:11500},1100));

 const f=new Follower();
 assert(!f.receive({...vod,when:epoch-4300},200,epoch,0));
 assert(!f.receive({...vod,when:epoch+4300},200,epoch,0));
 assert(f.receive(vod,200,null,68)); // both clocks still probing
 assert.equal(project(f.ref,200),10068);
 assert.equal(f.adjust({...vod,ready:false},200),null);
 assert.equal(f.adjust(live,200),null);
 assert.equal(f.adjust(vod,3300),null); // expired
 f.reset();assert.equal(f.adjust(vod,3301),null);
 // A VOD player can still want to play despite losing audio focus. If
 // the host has stopped advancing, the guest should wait for playback.
 assert(f.receive({...vod,running:false},3500,epoch,0));
 assert.equal(f.adjust(vod,3500)?.play,false);
 // Without timestamps, live relays only the desired play/pause state.
 assert(f.receive(live,4000,epoch,60));
 assert.deepEqual(f.adjust({...live,play:false,running:false},4000),{id:live.id,ms:-1,speed:1,play:true});
 assert.equal(f.drift,null);
 assert(f.receive({...live,play:false,running:false},4200,epoch,60));
 assert.deepEqual(f.adjust(live,4200),{id:live.id,ms:-1,speed:1,play:false});
 assert.equal(f.drift,null);
 const stream={...live,epoch,when:epoch+1000,at:5000,reserve:4000};
 assert(f.receive(stream,5000,epoch+1060,0));
 const scene=(delta,extra={})=>({...stream,epoch:epoch+60-delta,...extra});
 assert.equal(f.adjust(scene(3),5100),null);
 assert.equal(f.drift,3);
 assert.deepEqual(f.adjust(scene(700),5100),{id:live.id,play:true,ms:-1,speed:1.04});
 assert.equal(f.adjust(scene(600,{reserve:1300}),5400),null);
 assert.deepEqual(f.adjust(scene(-500),5500),{id:live.id,play:true,ms:-1,speed:.97});
 assert.equal(f.adjust(scene(-500,{epoch:0,speed:.97}),5900)?.speed,1);
 assert.equal(f.drift,null);
 assert.equal(f.adjust(scene(40000),6200),null);
 assert.equal(f.drift,null);
 assert.equal(f.adjust(scene(15,{speed:1.04}),6300)?.speed,1);
 assert.equal(f.adjust(scene(500,{id:"live:98",room:98}),6700),null);
}

// [uplink base, downlink base, jitter] in milliseconds. Probe responses and
// playback controls use distinct samples. Keep arrival order as in WebSocket.
const wifi=[10,9,5],cell=[47,30,18];
const profiles=[
 ['Wi-Fi / Wi-Fi',wifi,[13,12,6],0],
 ['Wi-Fi / mobile',wifi,cell,0],
 ['mobile / Wi-Fi',cell,wifi,0],
 ['jitter + stalls',[22,20,24],[86,46,53],390]
];
function simulate([label,h,g,spike],wallSkew=50*60000,events=true){
 const f=new Follower(),clock=[new RoomTime(),new RoomTime()];
 const source={...vod},guest={...vod},queue=new Map(),rtt=[[],[]];
 const steady=[],all=[],transit=[],bias=[],actions=[];
 let seed=0x8d01ef27;
 const draw=n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>8)%(n+1);
 const timer=[t=>18123+t*1.000020,t=>324569+t*.999970];
 const wall=[t=>epoch+t+wallSkew,t=>epoch+t-wallSkew];
 const stamp=(side,t,ms)=>timer[side](t+ms)-(wall[side](t+ms)-wall[side](t));
 let first=0,last=null,sample=null,release=0,order=0,packet=0,open=true;
 const schedule=(at,fn)=>{if(!queue.has(at))queue.set(at,[]);queue.get(at).push(fn)};
 const probe=(side,t,[up,down,jitter])=>{
  const to=up+draw(jitter),back=down+draw(jitter)+(spike&&draw(7)===0?spike:0);
  rtt[side].push(to+back);
  schedule(t+to+back,()=>clock[side].probe(timer[side](t),timer[side](t+to+back),epoch+t+to))
 };
 // Model 7 and 9 ms native-to-WebView sample delivery, 6 ms for the return
 // command and 82 ms of decoding before a seek becomes visible. The player
 // polls every 115 ms. These are explicit inputs, not real device timings.
 const adjust=t=>{
  const now=timer[1](t);
  if(!open||!sample||now-sample.at>=250)return;
  const fix=f.adjust({...sample,ms:project(sample,now)},now);
  if(!fix)return;
  schedule(t+6,()=>{
   if(!open)return;
   guest.play=fix.play;guest.speed=fix.speed;
   if(fix.ms>=0){guest.ms=fix.ms;release=Math.max(release,t+6+82)}
   actions.push({time:t+6,...fix})
  })
 };
 const send=t=>{
  const ms=7,at=stamp(0,t,ms);
  const state={...source,ms:Math.round(source.ms)};
  if(!publish(last,state,at))return;
  last={...state,at};
  const delay=ms+h[0]+draw(h[2])+g[1]+draw(g[2])+(++packet%11===0?spike:0);
  const arrive=Math.max(t+delay,order+1);
  const msg={...state,when:clock[0].at(at)};
  order=arrive;
  schedule(arrive,()=>{
   if(!open||t<first)return;
   const now=timer[1](arrive),serverNow=clock[1].at(now);
   const fallback=(percentile(rtt[0],50)+percentile(rtt[1],50))/2;
   if(!f.receive(msg,now,serverNow,fallback))return;
   transit.push(arrive-t);
   if(serverNow!==null&&msg.when!==null)bias.push(Math.abs(serverNow-msg.when-(arrive-t)));
   if(first){
    guest.ms=project(f.ref,now);release=arrive+420;first=0
   }
   adjust(arrive)
  })
 };
 // One UI-thread turn after a playback, seek or buffer transition.
 // Coalesce only within 40 ms of the previous sample, as on Android.
 const edges=new Set([5050,7080,10130,15500,18830,20100,21500,45500,46200,47000]);
 let lastSample=-115,next=0;
 let shortGap,joinGap,longGap,shown=guest.ms;
 for(let t=-7500;t<=60000;t++){
  if(t===47500){ // A fresh invitation is required after dropping the socket.
   open=false;sample=null;last=null;f.reset();clock.forEach(x=>x.reset());
   assert.equal(f.ref,null);
   guest.ms=0
  }
  if(t===51000){open=true;first=t;release=60001;guest.play=true;guest.speed=1}
  if(open&&(t%3000===0||t===-7500)){
   probe(0,t,h);probe(1,t,g)
  }
  if(t>=0){
   if(t===5050)source.play=false;
   if(t===7080)source.play=true;
   if(t===10130)source.ms+=27000;
   if(t===15500)source.speed=1.5;
   if(t===18830)source.speed=1;
   if(t===20100)source.ready=false;
   if(t===21500)source.ready=true;
   if(t===26000)release=t+950;
   if(t===32100)release=t+470;
   if(t===45500)source.play=false;
   if(t===46200)source.ms=22000;
   if(t===47000)source.play=true;
   source.running=source.play&&source.ready;
   guest.ready=t>=release;guest.running=guest.ready&&guest.play;
   if(events&&edges.has(t))next=Math.min(next,Math.max(t+1,lastSample+40));
   if(t===next){
    if(open)send(t);
    lastSample=t;next=t+115
   }
   if(open&&!first&&t%115===39){
    const local={...guest,ms:Math.round(guest.ms),at:stamp(1,t,9)};
    schedule(t+9,()=>{if(open){sample=local;adjust(t+9)}})
   }
  }
  for(const fn of queue.get(t)||[])fn();queue.delete(t);
  if(t<0)continue;
  guest.ready=t>=release;
  if(guest.ready)shown=guest.ms;
  const gap=Math.abs(source.ms-shown);
  if(t%10===0&&open){
   all.push(gap);
   if(t<5000||t>=12000&&t<15000||t>=23400&&t<25700||t>=54000)steady.push(gap)
  }
  if(t>=26950&&longGap==null&&guest.ready&&gap<=150)longGap=t-26950;
  if(t>=32570&&t<45500&&shortGap==null&&guest.ready&&gap<=150)shortGap=t-32570;
  if(t>=51000&&joinGap==null&&guest.ready&&gap<=150)joinGap=t-51000;
  if(source.running)source.ms+=source.speed;
  if(open&&t>=release&&guest.play)guest.ms+=guest.speed
 }
 const elapsed=(start,match)=>actions.find(a=>a.time>=start&&match(a)).time-start;
 // ControlP95 is the sample-to-arrival delay. Pause/resume and scrubs are
 // measured to command execution (not decoder completion). Steady intervals
 // omit changes. AllP95 includes buffering, scrubs and startup, excluding the
 // disconnected interval. Gaps measure time back to <=150 ms of the host
 // after the 950 / 470 ms stalls and the new session start, respectively.
 const result={
  label,rttP50:rtt.map(v=>percentile(v,50)).join('/'),
  controlP95:percentile(transit,95),clockP95:percentile(bias,95),
  steadyP95:percentile(steady,95),allP95:percentile(all,95),
  pause:elapsed(5050,x=>!x.play),resume:elapsed(7080,x=>x.play),
  scrub:elapsed(10130,x=>x.ms>=0),pausedScrub:elapsed(46200,x=>!x.play&&x.ms===22000),
  longGap,shortGap,joinGap,seeks:actions.filter(a=>a.ms>=0).length
 };
 assert(result.steadyP95<=175,label+' failed to converge');
 assert(result.allP95<370,label+' drift persisted across state changes');
 assert(result.pause<900&&result.resume<900&&result.scrub<900&&result.pausedScrub<900);
 assert(longGap<1500&&shortGap<1500&&joinGap<2600);
 assert(result.seeks<18,label+' excessive seeking');
 return result
}
units();
const results=profiles.map(p=>simulate(p));
for(const [i,p] of profiles.entries())assert.deepEqual(simulate(p,0),results[i]);
console.log('Simulated milliseconds. Guest gap measured against actual modeled host playhead. Clock skew ±50 min.');
console.table(results);
const timerOnly=profiles.map(p=>simulate(p,50*60000,false));
console.log('Simulated command latency in ms, scheduled sampling vs event-assisted');
console.table(results.map((result,i)=>({
 profile:result.label,
 pause:[timerOnly[i].pause,result.pause].join(' / '),
 scrub:[timerOnly[i].scrub,result.scrub].join(' / '),
 resume:[timerOnly[i].resume,result.resume].join(' / ')
})));
