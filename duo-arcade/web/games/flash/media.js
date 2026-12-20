// The host plays one local movie. Binary packets travel only to the other
// seat, on the authenticated room's existing connection. Never queue a frame
// behind another on the encoder. VP8 is optional, still frames are baseline.
const LIMIT=98304;
const codec='vp8';
const hz=1000/30;
function packet(round,type,seq,size){
 const bytes=new Uint8Array(size+8),head=new DataView(bytes.buffer);
 bytes[0]=70;bytes[1]=type;head.setUint16(2,round&65535);head.setUint32(4,seq);
 return bytes
}
export class Uplink{
 constructor(net,W,H){
  this.net=net;this.width=W;this.height=H;this.seq=0;this.audioSeq=0;
  this.wantKey=true;this.due=0;this.sinceKey=0;this.jpegQuality=.79;this.busyUntil=0;this.recheck=0;
 }
 refresh(){this.wantKey=true}
 codec(on){
  if(this.failed||this.closed)return;
  if(!on){
   if(this.vp){this.vp.close();this.vp=null}
   return
  }
  if(this.vp||!globalThis.VideoEncoder||!globalThis.VideoFrame)return;
  try{
   const vp=new VideoEncoder({
    output:chunk=>{
     if(this.closed||this.vp!==vp)return;
     const key=chunk.type==='key';
     if(chunk.byteLength+8>LIMIT||this.net.pending()>39000){this.wantKey=true;return}
     if(!key&&this.wantKey)return;
     const out=packet(this.net.round,key?3:4,++this.seq,chunk.byteLength);
     chunk.copyTo(out.subarray(8));
     if(!this.net.write(out))this.wantKey=true
    },
    error:()=>{if(this.vp===vp)this.encoderError()}
   });
   this.vp=vp;this.wantKey=true;
   this.configure(this.net.calling?.()?960000:1250000)
  }catch{this.encoderError()}
 }
 encoderError(){
  // Some older WebViews provide VP8 but reject constant bitrate mode.
  // Retry the original encoder before falling back to still images.
  if(!this.closed&&this.constant&&!this.compat){
   this.compat=true;
   try{this.vp?.close()}catch{}
   this.vp=null;this.codec(true);return
  }
  this.fallback()
 }
 fallback(){
  this.failed=true;try{this.vp?.close()}catch{}
  this.vp=null
 }
 configure(bitrate){
  this.constant=!!this.net.calling?.()&&!this.compat;
  const config={codec,width:this.width,height:this.height,bitrate,framerate:30,latencyMode:'realtime'};
  if(this.constant)config.bitrateMode='constant';
  this.vp.configure(config);
  this.bitrate=bitrate;this.wantKey=true
 }
 video(surface,now,rtt=0){
  if(this.closed||now<this.due-2)return;
  const queue=this.net.pending();
  // Shed video load first. Hold the lower rate after a backlog to keep
  // small bursts from continuously resetting the encoder.
  if(queue>24000||rtt>.17)this.busyUntil=now+4000;
  if(queue>32000)return;
  const pressure=!!this.net.pressured?.();
  const busy=pressure||now<this.busyUntil,calling=!!this.net.calling?.();
  const rate=busy?620000:calling?960000:1250000;
  if(this.vp){
   const vp=this.vp;
   if(vp.encodeQueueSize>0)return;
   if((this.bitrate!==rate||this.constant!==(calling&&!this.compat))&&(now>=this.recheck||pressure&&rate<this.bitrate)){
    this.recheck=now+2000;
    try{this.configure(rate)}catch{this.encoderError();return}
   }
   const key=this.wantKey||now-this.sinceKey>1400;
   this.wantKey=false;
   if(key)this.sinceKey=now;
   let frame;
   try{
    frame=new VideoFrame(surface,{timestamp:Math.round(now*1000)});
    vp.encode(frame,{keyFrame:key});this.due=Math.max(now+hz*.75,this.due+hz);return
   }catch{this.encoderError()}finally{frame?.close()}
  }
  if(this.capturing)return;
  this.capturing=true;
  this.due=now+1000/24;
  surface.toBlob(async blob=>{
   try{
    if(!blob||this.closed||this.vp)return;
    const budget=busy?190:calling?350:610;
    const target=budget*(busy?83:58);
    if(blob.size>target)this.jpegQuality=Math.max(.38,this.jpegQuality-.055);
    else if(blob.size<target*.83)this.jpegQuality=Math.min(.79,this.jpegQuality+.01);
    this.due=Math.max(this.due,now+blob.size/budget);
    if(blob.size+8>LIMIT||this.net.pending()>27000)return;
    const bytes=await blob.arrayBuffer();
    if(this.closed||this.vp)return;
    const out=packet(this.net.round,1,++this.seq,bytes.byteLength);
    out.set(new Uint8Array(bytes),8);this.net.write(out)
   }catch{}finally{this.capturing=false}
  },'image/jpeg',this.jpegQuality)
 }
 sound(mono,rate){
  if(this.closed||this.net.pending()>46000)return;
  const stride=rate>=32000?2:1,n=Math.floor(mono.length/stride);
  const out=packet(this.net.round,2,++this.audioSeq,2+2*n);
  const d=new DataView(out.buffer);d.setUint16(8,Math.round(rate/stride));
  let peak=0;
  for(let j=0,k=0;j<n;j++,k+=stride){
   const value=stride===2?(mono[k]+mono[k+1])*.5:mono[k];
   const val=Math.max(-32767,Math.min(32767,Math.round(value*32767)));
   peak|=val;d.setInt16(10+j*2,val,true)
  }
  if(peak)this.net.write(out)
 }
 close(){this.closed=true;this.fallback()}
}
export class Downlink{
 constructor(net,fx){
  this.net=net;this.fx=fx;this.need=true;this.seq=0;this.lastAt=0;
  this.voices=new Set();this.playAt=0;
  if(globalThis.VideoDecoder&&globalThis.EncodedVideoChunk){
   try{
    this.decoder=new VideoDecoder({
     output:frame=>{this.put(frame);if(!this.closed)this.need=false},
     error:()=>{if(this.vp===vp)this.encoderError()}
    });
    this.decoder.configure({codec,optimizeForLatency:true})
   }catch{this.fallback()}
  }
 }
 put(frame){
  if(this.closed){frame.close();return}
  this.image?.close();this.image=frame;this.lastAt=performance.now()
 }
 fallback(){
  try{this.decoder?.close()}catch{}
  this.decoder=null;this.need=true
 }
 refresh(){
  this.need=true;
  const now=performance.now();
  if(now-(this.request||0)>340){this.net.sync();this.request=now}
 }
 sound(view){
  const bus=this.fx.audio,c=bus?.ctx;
  if(this.fx.mem.mute||!c||c.state!=='running'||view.byteLength<12||view.byteLength>8202||view.byteLength%2)return;
  const rate=view.getUint16(8),n=(view.byteLength-10)/2;
  if(rate<8000||rate>64000||n/rate>.11||this.voices.size>=7)return;
  if(this.playAt>c.currentTime+.09)return;
  const buf=c.createBuffer(1,n,rate),data=buf.getChannelData(0);
  for(let k=0;k<n;k++)data[k]=view.getInt16(10+2*k,true)/32768;
  const source=c.createBufferSource();source.buffer=buf;
  source.connect(bus.out);this.voices.add(source);
  source.onended=()=>{this.voices.delete(source);source.disconnect()};
  if(this.playAt<c.currentTime+.004)this.playAt=c.currentTime+.026;
  source.start(this.playAt);this.playAt+=buf.duration
 }
 receive(bytes){
  if(this.closed||bytes.byteLength<=8||bytes.byteLength>LIMIT)return;
  const v=new DataView(bytes),kind=v.getUint8(1);
  if(v.getUint8(0)!==70||v.getUint16(2)!==(this.net.round&65535))return;
  if(kind===2){this.sound(v);return}
  if(!this.firstVideo)this.firstVideo=performance.now();
  const seq=v.getUint32(4),data=new Uint8Array(bytes,8);
  if(kind===1){
   if(this.decoding)return;
   this.decoding=true;
   createImageBitmap(new Blob([data],{type:'image/jpeg'})).then(pic=>{
    if(pic.width===550&&(pic.height===550||pic.height===400))this.put(pic);else pic.close()
   }).catch(()=>{}).finally(()=>{this.decoding=false});
   return
  }
  if(!this.decoder||kind!==3&&kind!==4)return;
  const key=kind===3;
  if(!key&&(this.need||seq!==this.seq+1)||this.decoder.decodeQueueSize>2){this.refresh();return}
  if(key){
   if(data.length<10||(v.getUint16(14,true)&16383)!==550||![400,550].includes(v.getUint16(16,true)&16383))return;
   this.need=false;
  }
  this.seq=seq;
  try{this.decoder.decode(new EncodedVideoChunk({type:key?'key':'delta',timestamp:seq*33333,data}))}catch{this.fallback()}
 }
 close(){
  this.closed=true;this.fallback();this.image?.close();this.image=null;
  for(const a of this.voices){try{a.stop()}catch{}}
 }
}
