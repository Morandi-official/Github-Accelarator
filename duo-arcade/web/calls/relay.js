// Media relay for peers behind incompatible NATs. Every packet is bound to
// the accepted two-seat invitation by the server and by the receiving client.
// Header C, kind, session[8], sequence[4], width/rate[2], height/samples[2].
const VP='vp8',MAX=98304,HEADER=18;
export const profiles=[
 {height:180,fps:12,rate:170000},
 {height:360,fps:18,rate:430000},
 {height:540,fps:22,rate:780000},
 {height:720,fps:25,rate:1340000}
];
export function capabilities(){
 return {
  vp:!!(globalThis.VideoDecoder&&globalThis.EncodedVideoChunk),
  opus:!!(globalThis.AudioDecoder&&globalThis.EncodedAudioChunk)
 }
}
function safeClose(o){try{o?.close()}catch{}}
export class CallRelay{
 constructor(opts){
  this.o=opts;
  this.key=Uint8Array.from(opts.id.match(/../g),s=>parseInt(s,16));
  this.seq=0;this.audio=0;this.time=0;this.due=0;this.nextKey=0;this.last=0;this.need=true;
  this.sheet=document.createElement('canvas');
  this.g=this.sheet.getContext('2d',{alpha:false});
  this.paint=opts.remote.getContext('2d',{alpha:false});
  this.voices=new Set();this.started=false;
 }
 start(){
  if(this.started||this.done)return;
  this.started=true;
  this.record();
  this.live=setInterval(()=>this.draw(performance.now()),20);
 }
 out(kind,size,x,y){
  if(this.done||size+HEADER>MAX)return null;
  const bytes=new Uint8Array(size+HEADER),v=new DataView(bytes.buffer);
  bytes.set([67,kind]);bytes.set(this.key,2);
  v.setUint32(10,kind===2||kind===5?++this.audio:++this.seq);
  v.setUint16(14,x);v.setUint16(16,y);
  return bytes
 }
 record(){
  const c=this.o.ctx;
  const source=this.mic=c.createMediaStreamSource(new MediaStream([this.o.mic]));
  const processor=this.processor=c.createScriptProcessor(1024,1,1);
  const hz=c.sampleRate,step=hz/16000;
  let offset=0,n=0,pcm=new Float32Array(320);
  processor.onaudioprocess=e=>{
   if(this.done||!this.o.mic.enabled){n=0;return}
   const channel=e.inputBuffer.getChannelData(0);
   while(offset<channel.length){
    pcm[n++]=channel[Math.floor(offset)];offset+=step;
    if(n===320){this.speech(pcm);n=0}
   }
   offset-=channel.length
  };
  source.connect(processor);processor.connect(c.destination)
 }
 speech(pcm){
  if(this.o.queued()>46000)return;
  if(!this.noOpus&&this.o.cap.opus&&globalThis.AudioEncoder&&globalThis.AudioData){
   let frame;
   try{
    if(!this.ae){
     this.ae=new AudioEncoder({output:chunk=>{
      const data=this.out(5,chunk.byteLength,16000,320);
      if(data){chunk.copyTo(data.subarray(HEADER));this.o.send(data)}
     },error:()=>{this.noOpus=true}});
     this.ae.configure({codec:'opus',sampleRate:16000,numberOfChannels:1,bitrate:26000})
    }
    if(this.ae.encodeQueueSize>3)return;
    frame=new AudioData({format:'f32',numberOfFrames:320,numberOfChannels:1,sampleRate:16000,timestamp:this.time,data:pcm});
    this.time+=20000;this.ae.encode(frame);
    return
   }catch{this.noOpus=true}finally{frame?.close()}
  }
  const data=this.out(2,640,16000,320);
  if(!data)return;
  const view=new DataView(data.buffer);
  for(let i=0;i<320;i++)view.setInt16(HEADER+i*2,Math.max(-32767,Math.min(32767,pcm[i]*32767)),true);
  this.o.send(data)
 }
 draw(now){
  const v=this.o.local;
  if(this.done||now<this.due||!v.videoWidth||!v.videoHeight||!this.o.camera()||this.wait)return;
  // Nothing was encoded yet. Skipping this camera capture does not break
  // the reference chain or warrant another large key frame.
  if(this.o.queued()>12500){this.due=now+70;return}
  const p=profiles[this.o.quality()];
  const vp=!this.noVP&&this.o.cap.vp&&globalThis.VideoEncoder&&globalThis.VideoFrame;
  const short=Math.min(v.videoWidth,v.videoHeight);
  const factor=Math.min(1,Math.min(p.height,vp?720:360)/short,1280/Math.max(v.videoWidth,v.videoHeight));
  const w=Math.max(2,Math.floor(v.videoWidth*factor/2)*2),h=Math.max(2,Math.floor(v.videoHeight*factor/2)*2);
  if(w!==this.sheet.width||h!==this.sheet.height){
   this.sheet.width=w;this.sheet.height=h;this.nextKey=0;
   safeClose(this.ve);this.ve=null
  }
  this.g.drawImage(v,0,0,w,h);
  const gap=1000/(vp?p.fps:Math.min(10,p.fps));
  this.due=Math.max(this.due+gap,now+gap*.65);
  if(vp){
   let frame;
   try{
    if(!this.ve){
     const ve=this.ve=new VideoEncoder({output:chunk=>{
      if(this.done||this.ve!==ve)return;
      if(chunk.type!=='key'&&!this.nextKey)return;
      const data=this.out(chunk.type==='key'?3:4,chunk.byteLength,w,h);
      if(!data||this.o.queued()>22000){this.nextKey=0;return}
      chunk.copyTo(data.subarray(HEADER));
      if(!this.o.send(data))this.nextKey=0
     },error:()=>{this.noVP=true}});
     ve.configure({codec:VP,width:w,height:h,bitrate:p.rate,framerate:p.fps,latencyMode:'realtime'})
    }
    if(this.ve.encodeQueueSize>0)return;
    const key=now>=this.nextKey;
    if(key)this.nextKey=now+1300;
    frame=new VideoFrame(this.sheet,{timestamp:Math.round(now*1000)});
    this.ve.encode(frame,{keyFrame:key});return
   }catch{this.noVP=true;safeClose(this.ve)}finally{frame?.close()}
  }
  this.wait=true;
  this.sheet.toBlob(async blob=>{
   try{
    if(!blob||this.done||!this.o.camera())return;
    this.due=Math.max(this.due,now+blob.size*8000/p.rate);
    if(blob.size+HEADER>MAX||this.o.queued()>14000)return;
    const buffer=await blob.arrayBuffer();
    if(this.done||!this.o.camera())return;
    const data=this.out(1,buffer.byteLength,w,h);data.set(new Uint8Array(buffer),HEADER);this.o.send(data)
   }finally{this.wait=false}
  },'image/jpeg',.58)
 }
 play(float,hz){
  const c=this.o.ctx;
  if(this.done||c.state!=='running'||!this.o.listening()||this.voices.size>9||this.at>c.currentTime+.14)return;
  const buf=c.createBuffer(1,float.length,hz);buf.copyToChannel(float,0);
  const node=c.createBufferSource();node.buffer=buf;node.connect(this.o.output);
  this.voices.add(node);node.onended=()=>{node.disconnect();this.voices.delete(node)};
  if(!this.at||this.at<c.currentTime+.002)this.at=c.currentTime+.038;
  node.start(this.at);this.at+=buf.duration
 }
 show(frame){
  try{
   if(this.done)return;
   const w=frame.displayWidth||frame.width,h=frame.displayHeight||frame.height;
   if(w>1280||h>1280||w*h>1280*720)return;
   const c=this.o.remote;
   if(c.width!==w||c.height!==h){c.width=w;c.height=h}
   this.paint.drawImage(frame,0,0,w,h);this.o.painted()
  }finally{frame.close()}
 }
 receive(buf){
  if(this.done||!this.started||buf.byteLength<=HEADER||buf.byteLength>MAX)return;
  const v=new DataView(buf),kind=v.getUint8(1),seq=v.getUint32(10),w=v.getUint16(14),h=v.getUint16(16);
  if(v.getUint8(0)!==67||this.key.some((b,i)=>b!==v.getUint8(i+2)))return;
  const data=new Uint8Array(buf,HEADER);
  if(kind===2||kind===5){
   if(w!==16000||h!==320)return;
   if(kind===2){
    if(data.length!==640)return;
    const pcm=new Float32Array(320);
    for(let i=0;i<320;i++)pcm[i]=v.getInt16(HEADER+2*i,true)/32768;
    this.play(pcm,w);return
   }
   if(data.length>1275||this.noAD)return;
   const fail=()=>{this.noAD=true;this.o.fail('opus')};
   try{
    if(!this.ad){
     this.ad=new AudioDecoder({output:frame=>{
      try{
       if(!this.done&&frame.numberOfFrames<=5760){
        const pcm=new Float32Array(frame.numberOfFrames);
        frame.copyTo(pcm,{planeIndex:0,format:'f32-planar'});this.play(pcm,frame.sampleRate)
       }
      }finally{frame.close()}
     },error:fail});
     this.ad.configure({codec:'opus',sampleRate:16000,numberOfChannels:1})
    }
    if(this.ad.decodeQueueSize<5)this.ad.decode(new EncodedAudioChunk({type:'key',timestamp:seq*20000,data}))
   }catch{fail()}
   return
  }
  if(!w||!h||w>1280||h>1280||w*h>1280*720)return;
  if(kind===1){
   if(this.decoding||data[0]!==255||data[1]!==216)return;
   this.decoding=true;
   createImageBitmap(new Blob([data],{type:'image/jpeg'}),{resizeWidth:w,resizeHeight:h}).then(pic=>this.show(pic)).catch(()=>{}).finally(()=>{this.decoding=false});
   return
  }
  if((kind!==3&&kind!==4)||this.noVD)return;
  if(this.last+1!==seq)this.need=true;
  this.last=seq;
  if(kind===3){
   if(data.length<10||(v.getUint16(HEADER+6,true)&16383)!==w||(v.getUint16(HEADER+8,true)&16383)!==h)return;
   this.need=false
  }else if(this.need)return;
  const fail=()=>{this.noVD=true;this.o.fail('vp')};
  try{
   if(!this.vd){
    this.vd=new VideoDecoder({output:frame=>this.show(frame),error:fail});
    this.vd.configure({codec:VP,optimizeForLatency:true})
   }
   if(this.vd.decodeQueueSize>3){this.need=true;return}
   this.vd.decode(new EncodedVideoChunk({type:kind===3?'key':'delta',timestamp:seq*40000,data}))
  }catch{fail()}
 }
 close(){
  this.done=true;clearInterval(this.live);
  if(this.processor){this.processor.onaudioprocess=null;this.processor.disconnect();this.mic.disconnect()}
  for(const codec of [this.ve,this.vd,this.ae,this.ad])safeClose(codec);
  for(const sound of this.voices){try{sound.stop()}catch{}}
 }
}
