// Use the same relay clock on both devices. Date.now() is only compared to
// a local sample in the same callback, never to another phone's wall clock.
export class RoomTime {
 constructor(){this.reset()}
 reset(){this.offset=null;this.samples=[]}
 probe(sent,received,server){
  const rtt=received-sent;
  if(!Number.isFinite(server)||server<1e12||!(rtt>=0&&rtt<2600))return;
  const value=server-(sent+received)/2;
  this.samples=this.samples.filter(s=>received-s.at<35000).slice(-11);
  this.samples.push({at:received,rtt,value});
  const fastest=[...this.samples].sort((a,b)=>a.rtt-b.rtt).slice(0,3).sort((a,b)=>a.value-b.value);
  this.offset=fastest[fastest.length>>1].value
 }
 at(t){return this.offset===null?null:t+this.offset}
}
const clamp=(a,x,b)=>Math.min(Math.max(x,a),b);
export function media(d){
 return !!d&&typeof d.id==='string'&&/^(?:vod:(?:av\d{1,16}|BV[0-9a-zA-Z]{10}):\d{1,16}:\d{1,16}|live:\d{1,10})$/.test(d.id)&&
  ['room','aid','cid','ep','ms'].every(k=>Number.isSafeInteger(d[k])&&d[k]>=0)&&typeof d.bvid==='string'&&d.bvid.length<=12&&
  d.ms<=2678400000&&typeof d.speed==='number'&&d.speed>=.125&&d.speed<=5&&
  ['play','running','ready','live'].every(k=>typeof d[k]==='boolean')
}
// A live stream may have no program time at all. Two clients can use
// different CDN windows even for the same room, so never seek by position.
function liveTime(p,now){
 if(!p.live||!Number.isSafeInteger(p.epoch)||p.epoch<=1500000000000||p.epoch>=4102444800000||!Number.isFinite(p.at))return null;
 return p.epoch+(p.running?p.speed*clamp(0,now-p.at,2000):0)
}
export function project(p,now){
 if(!p||p.live)return 0;
 const elapsed=p.running?clamp(0,now-p.at,2000):0;
 const duration=p.duration>0?p.duration:2678400000;
 return Math.round(clamp(0,p.ms+p.speed*elapsed,duration))
}
// Only the guest adjusts playback. Don't continually seek to nearby GOPs
// during network jitter. Apply explicit scrubs and paused changes immediately.
export class Follower {
 constructor(){this.reset()}
 reset(){this.lastSeek=-Infinity;this.lastFix=-Infinity;this.correcting=false;this.ref=null;this.jump=true;this.recovered=false;this.drift=null}
 receive(data,now,serverNow,estimated){
  if(!media(data))return false;
  const external=serverNow!==null&&Number.isFinite(data.when)?serverNow-data.when:estimated;
  if(external>2400||external< -2100)return false;
  const at=now-clamp(0,external,1900),prev=this.ref;
  if(prev?.id!==data.id)this.reset();
  else if(Math.abs(project(prev,at)-data.ms)>380){
   this.jump=true;this.lastSeek=-Infinity
  }
  this.ref={...data,at,received:now};return true
 }
 adjust(local,now){
  const ref=this.ref;
  if(!ref||!media(local)||ref.id!==local.id||now-ref.received>2300)return null;
  if(!local.ready){this.recovered=true;return null}
  const play=ref.play&&(ref.live||ref.ready&&ref.running),target=project(ref,now);
  const diff=target-local.ms,gap=Math.abs(diff);
  this.drift=ref.live?null:diff;
  let speed=ref.speed,ms=-1;
  if(ref.live){
   const a=liveTime(ref,now),b=liveTime(local,now);
   speed=1;
   this.correcting=false;
   if(play&&ref.ready&&ref.running&&local.running&&a!==null&&b!==null&&Math.abs(a-b)<=30000){
    this.drift=a-b;
    // Leave enough headroom to avoid turning catch-up into a rebuffer.
    const threshold=Math.abs(local.speed-1)>.01?100:260;
    if(this.drift < -threshold)speed=.97;
    else if(this.drift>threshold&&Number.isFinite(local.reserve)&&local.reserve>=2400)speed=1.04
   }
  }else{
   const jump=gap>(!play?64:this.jump?125:this.recovered?260:575);
   if(jump&&now-this.lastSeek>(play?1450:420)){
    ms=target;this.lastSeek=now;this.correcting=false
   }else if(play&&ref.running&&now-this.lastSeek>600){
    this.correcting=gap>(this.correcting?45:110);
    if(this.correcting)speed=clamp(.125,ref.speed+Math.sign(diff)*(gap>280?.055:.032),5)
   }else this.correcting=false;
   this.jump=false;this.recovered=false
  }
  if(ms===-1&&play===local.play&&(Math.abs(local.speed-speed)<.009||now-this.lastFix<250))return null;
  this.lastFix=now;
  return {id:local.id,ms,play,speed}
 }
}
export function publish(last,d,now){
 return !last||last.id!==d.id||last.running!==d.running||last.ready!==d.ready||last.play!==d.play||
   last.speed!==d.speed||now-last.at>=590||Math.abs(project(last,now)-d.ms)>150
}
