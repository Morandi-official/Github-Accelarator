import {key,native,read,store} from '../platform.js';
import {volume} from './volume.js';
import {CallView} from './view.js';
import {CallRelay,profiles,capabilities} from './relay.js';

const info=s=>({video:!!s.camera,mute:!!s.muted,...capabilities()});
const face=front=>({facingMode:{ideal:front?'user':'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:25,max:30}});
const audio={echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1};
function hangup(track){if(track){track.onended=null;track.stop()}}
const reason={busy:'对方正在通话，请稍后再试',offline:'伙伴不在线',unsupported:'双方都需要更新至 1.4.0',timeout:'对方未接听'};
function getTracks(mic,video){
 native?.prepareCapture?.(mic,!!video);
 return navigator.mediaDevices.getUserMedia({audio:mic?audio:false,video})
}
export class Phone{
 constructor(link,room,notice,mix){
  this.link=link;this.room=room;this.notice=notice;this.mix=mix;
  this.view=new CallView(cmd=>this.action(cmd))
 }
 peer(){const r=this.room();return r&&!r.solo?r.players[1-r.seat]:null}
 sync(r=this.room()){
  const s=this.s;
  if(!s)return;
  if(!r||r.solo||r.code!==s.code||!r.players[1-r.seat]?.online){this.finish('通话已结束');return}
  const play=['count','play'].includes(r.phase);
  if(s.playing!==play&&s.phase==='talk'){s.mini=true;s.details=false}
  s.playing=play;s.game=r.game;
  this.draw()
 }
 get ready(){return this.s?.phase==='talk'}
 send(s,op,data={}){
  return this.s===s&&this.link.send('call',{op,id:s.id,data})
 }
 draw(){this.view.draw(this.s)}
 open(incoming){
  const peer=this.peer(),r=this.room();
  if(!peer?.online){if(!incoming)this.notice('请先等伙伴进入房间');return}
  if(peer.call!==1){this.notice('双方都要升级到智齿组合 1.4.0 才能通话');return}
  if(this.s){this.s.mini=false;this.draw();return}
  const tier=read('callQuality',0);
  const s=this.s={phase:incoming?'incoming':'start',id:incoming?.id||key().slice(0,16),name:peer.name,code:r.code,game:r.game,playing:['play','count'].includes(r.phase),
   peer:incoming?.data||{},front:true,caller:!incoming,quality:1,tier:[0,1,2,3,4].includes(tier)?tier:0,since:performance.now(),candidates:[]};
  if(incoming)s.timer=setTimeout(()=>this.expire(s),45000);
  this.draw()
 }
 expire(s){if(this.s===s&&!this.ready)this.finish('通话邀请已超时',true)}
 async request(s,video){
  const answering=!s.caller;
  if(!navigator.mediaDevices?.getUserMedia){this.finish('请更新 Android 系统 WebView 后重试',true);return}
  s.phase='prepare';this.draw();
  try{
   s.ctx=new AudioContext({latencyHint:'interactive'});
   s.ctx.resume().catch(()=>{});
   const input=await getTracks(true,video?face(true):false);
   if(this.s!==s){input.getTracks().forEach(hangup);return}
   s.mic=input.getAudioTracks()[0];s.camera=input.getVideoTracks()[0];
   if(!s.mic)throw Error('mic');
   s.mic.onended=()=>{if(this.s===s)this.finish('麦克风已断开',true)};
   this.preview(s);
   if(!this.send(s,answering?'accept':'invite',info(s)))throw Error('offline');
   if(answering)this.connect(s);
   else {
    s.phase='wait';s.timer=setTimeout(()=>this.expire(s),46000);this.draw()
   }
  }catch{
   if(this.s!==s)return;
   if(video&&!s.mic){
    s.ctx?.close().catch(()=>{});s.ctx=null;
    s.phase=answering?'incoming':'start';this.draw();
    this.notice('相机或麦克风不可用，可检查权限或选择语音');return
   }
   this.finish('无法通话，请检查麦克风权限和网络',true)
  }
 }
 preview(s){
  const video=this.view.me;
  if(s.camera){
   video.srcObject=new MediaStream([s.camera]);video.play().catch(()=>{});
   s.camera.onended=()=>{if(this.s===s)this.video(s,false)}
  }else video.srcObject=null
 }
 async video(s,on,flip=false){
  if(s.changing)return;
  s.changing=true;
  const old=s.camera;hangup(old);s.camera=null;
  this.preview(s);this.send(s,'mode',info(s));this.draw();
  if(flip)s.front=!s.front;
  try{
   if(on){
    const input=await getTracks(false,face(s.front));
    if(this.s!==s){input.getTracks().forEach(hangup);return}
    s.camera=input.getVideoTracks()[0];
    this.preview(s)
   }
   if(s.sender&&s.pc)await s.sender.replaceTrack(s.camera||null)
  }catch{
   if(this.s!==s)return;
   if(s.camera&&s.pc)this.fallback(s);
   else this.notice('摄像头不可用，语音仍可使用')
  }finally{
   if(this.s===s){
    s.changing=false;this.send(s,'mode',info(s));this.draw();this.tune(s,true)
   }
  }
 }
 playback(){
  const s=this.s;
  if(!s?.ctx||!s.output||s.ctx.state==='closed')return;
  s.output.gain.setTargetAtTime(s.quiet?0:volume('call'),s.ctx.currentTime,.009)
 }
 action(cmd){
  const s=this.s;if(!s)return;
  switch(cmd){
   case 'video':case 'voice':
    if(['incoming','start'].includes(s.phase))this.request(s,cmd==='video');return;
   case 'reject':this.send(s,'decline');this.finish();return;
   case 'end':this.finish('',true);return;
   case 'close':if(!this.ready){this.finish('',true);return}s.mini=true;s.details=false;break;
   case 'expand':s.mini=false;break;
   case 'more':if(!this.ready||s.mini)return;s.details=!s.details;break;
   case 'mic':
    if(!this.ready)return;
    s.muted=!s.muted;s.mic.enabled=!s.muted;this.send(s,'mode',info(s));break;
   case 'listen':s.quiet=!s.quiet;this.playback();break;
   case 'camera':case 'flip':if(this.ready)this.video(s,cmd==='flip'||!s.camera,cmd==='flip');return;
   default:
    if(!/^tier[0-4]$/.test(cmd))return;
    s.tier=Number(cmd[4]);store('callQuality',s.tier);
    if(this.ready)this.tune(s,true)
  }
  this.draw()
 }
 async event({op,id,data}){
  const s=this.s;
  if(op==='invite'){
   if(s?.phase==='start')this.finish();
   if(this.s){this.link.send('call',{op:'decline',id,data:{reason:'busy'}});return}
   this.open({id,data});if(this.s)this.mix('ring');return
  }
  if(!s||s.id!==id)return;
  if(op==='end'||op==='decline'){this.finish(reason[data.reason]||(op==='decline'?'对方未接听':'通话已结束'));return}
  if(op==='accept'&&s.phase==='wait'&&s.caller){s.peer=data;this.connect(s);return}
  if(!this.ready)return;
  if(op==='mode'){
   if(data.noVP===true)s.peer.vp=false;
   if(data.noOpus===true)s.peer.opus=false;
   if(typeof data.video==='boolean'){s.peer.video=data.video;s.peer.mute=!!data.mute}
   if(!s.peer.video)s.picture=false;
   else if(s.pc&&this.view.remote.readyState>=2)s.picture=true;
   this.draw();return
  }
  if(op==='fallback'){this.fallback(s,false);return}
  const pc=s.pc;if(!pc)return;
  try{
   if(op==='ice'){
    if(pc.remoteDescription)await pc.addIceCandidate(data);
    else if(s.candidates.length<64)s.candidates.push(data);
    return
   }
   if((op==='offer'&&!s.caller)||(op==='answer'&&s.caller)){
    await pc.setRemoteDescription({type:op,sdp:data.sdp});
    if(this.s!==s||pc!==s.pc)return;
    while(s.candidates.length)await pc.addIceCandidate(s.candidates.shift()).catch(()=>{});
    if(!s.caller){
     const tr=pc.getTransceivers();
     for(const t of tr){
      t.direction='sendrecv';
      if(t.receiver.track.kind==='video'){s.sender=t.sender;await t.sender.replaceTrack(s.camera||null)}
      else await t.sender.replaceTrack(s.mic)
     }
     await pc.setLocalDescription(await pc.createAnswer());
     this.send(s,'answer',pc.localDescription.toJSON())
    }
    this.tune(s,true)
   }
  }catch{if(op!=='ice')this.fallback(s)}
 }
 connect(s){
  clearTimeout(s.timer);
  s.output=s.ctx.createGain();s.output.gain.value=volume('call');s.output.connect(s.ctx.destination);
  s.phase='talk';s.since=performance.now();s.mini=s.playing;s.clean=0;
  this.mix(true);native?.callActive?.(true);this.draw();
  this.tune(s,true);s.tick=setInterval(()=>this.tune(s),1000);
  this.rtc(s).catch(()=>this.fallback(s))
 }
 async rtc(s){
  // No third-party ICE service. When an in-network route isn't possible
  // both peers use this deployment's encrypted room connection instead.
  const pc=s.pc=new RTCPeerConnection({iceServers:[],bundlePolicy:'max-bundle'});
  const v=this.view.remote;
  const stream=new MediaStream();v.muted=true;v.srcObject=stream;
  pc.ontrack=e=>{
   if(s.pc!==pc)return;
   if(e.track.kind==='audio'){
    try{
     s.direct?.disconnect();
     s.direct=s.ctx.createMediaStreamSource(new MediaStream([e.track]));
     s.direct.connect(s.output)
    }catch{this.fallback(s)}
   }
   stream.addTrack(e.track);
   e.track.onunmute=()=>{if(s.pc===pc&&e.track.kind==='video'){s.picture=true;this.draw()}};
   v.play().catch(()=>{})
  };
  const changed=()=>{
   if(s.pc!==pc||s!==this.s)return;
   const life=pc.connectionState||pc.iceConnectionState;
   if(life==='failed'||life==='closed'){this.fallback(s);return}
   const ok=['connected','completed'].includes(life);
   if(ok&&!s.connected){s.connected=true;clearTimeout(s.deadline);this.tune(s,true)}
   if(life==='disconnected'&&s.connected){s.connected=false;s.deadline=setTimeout(()=>this.fallback(s),1800)}
  };
  pc.onconnectionstatechange=pc.oniceconnectionstatechange=changed;
  pc.onicecandidate=e=>{if(e.candidate&&pc===s.pc)this.send(s,'ice',e.candidate.toJSON())};
  s.deadline=setTimeout(()=>this.fallback(s),4300);
  if(s.caller){
   pc.addTransceiver(s.mic,{direction:'sendrecv'});
   s.sender=pc.addTransceiver(s.camera||'video',{direction:'sendrecv'}).sender;
   await pc.setLocalDescription(await pc.createOffer());
   if(s.pc===pc)this.send(s,'offer',pc.localDescription.toJSON())
  }
 }
 fallback(s,notify=true){
  if(s!==this.s||s.relay||!this.ready)return;
  clearTimeout(s.deadline);
  const pc=s.pc;s.pc=null;s.sender=null;pc?.close();
  s.direct?.disconnect();s.direct=null;this.view.remote.srcObject=null;s.connected=true;s.picture=false;
  if(notify)this.send(s,'fallback');
  const relay=s.relay=new CallRelay({
   id:s.id,ctx:s.ctx,output:s.output,cap:s.peer,mic:s.mic,local:this.view.me,remote:this.view.canvas,
   camera:()=>!!s.camera,quality:()=>s.quality,listening:()=>!s.quiet,
   queued:()=>this.link.ws?.bufferedAmount??Infinity,
   send:bytes=>this.s===s&&this.link.media(bytes),
   fail:k=>this.send(s,'mode',k==='vp'?{noVP:true}:{noOpus:true}),
   painted:()=>{if(this.s===s&&!s.picture){s.picture=true;this.draw()}}
  });
  try{relay.start();this.draw();this.tune(s,true)}catch{this.finish('当前设备无法转接通话',true)}
 }
 receive(bytes){this.s?.relay?.receive(bytes)}
 tune(s,force=false){
  if(s!==this.s)return;
  const congested=this.link.ws?.bufferedAmount>14000||this.link.ping>180;
  const cap=s.playing&&['blade','ice'].includes(s.game)?1:s.playing?2:3;
  s.clean=congested?0:(s.clean||0)+1;
  // Save the selected quality. Yield camera bandwidth to gameplay only
  // while the measured path is congested, then restore the user's limit.
  const q=this.link.pressured?0:s.tier?s.tier-1:Math.min(cap,congested?Math.max(0,s.quality-1):s.clean>=5?Math.min(s.quality+1,cap):s.quality);
  if(force||q!==s.quality){
   s.quality=q;s.clean=0;
   const v=s.sender,plan=profiles[q];
   if(v&&s.camera){
    try{
     const p=v.getParameters(),dims=s.camera.getSettings();
     if(p.encodings?.length){
      const a=p.encodings[0];
      a.maxBitrate=plan.rate;a.maxFramerate=plan.fps;
      a.scaleResolutionDownBy=Math.max(1,Math.min(dims.width||720,dims.height||720)/plan.height);
      v.setParameters(p).catch(()=>{})
     }
    }catch{}
   }
  }
  this.view.update(s)
 }
 finish(text,notify=false){
  const s=this.s;if(!s)return;
  if(notify&&s.phase!=='start')this.send(s,s.phase==='incoming'?'decline':'end');
  this.s=null;
  clearTimeout(s.deadline);clearTimeout(s.timer);clearInterval(s.tick);
  const pc=s.pc;s.pc=null;pc?.close();s.relay?.close();
  hangup(s.camera);hangup(s.mic);
  s.ctx?.close().catch(()=>{});
  this.draw();this.mix(false);native?.callActive?.(false);
  if(text)this.notice(text)
 }
}
