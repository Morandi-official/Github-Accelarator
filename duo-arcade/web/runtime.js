import {esc,now,native,read,store,id,key} from './platform.js';
const story=g=>typeof g.save==='function';
const clone=value=>JSON.parse(JSON.stringify(value));
export const slotKey=id=>'slot_'+id;
export function practiceSlot(game){
 if(!story(game))return null;
 const data=read(slotKey(game.id));
 if(!data?.data)return null;
 try{if(!game.restore(clone(data.data)))return null}catch{return null}
 return data;
}
export const practiceRoom=(game,profile,save,side=0)=>{
 const p={name:profile.name,avatar:profile.avatar,online:true,ready:true};
 const cpu={name:'练习搭档',avatar:profile.avatar===1?4:1,online:true,ready:true};
 return {code:'local-'+key().slice(0,12),phase:'count',game:game.id,round:1,players:side?[cpu,p]:[p,cpu],host:side,seat:side,tally:[0,0],paused:false,wait:2050,restore:!!save,solo:true};
};
export class Session{
 constructor(game,room,opt){
   this.room=room;this.g=game;this.h=room.seat;this.solo=room.solo;
   this.opt=opt;this.sound=opt.sound;this.pointers=new Map();
   this.live=false;this.hidden=false;this.overlay=false;this.finished=false;this.active=true;this.started=false;
   this.prev=null;this.view=null;this.state=null;this.snapAt=0;this.ticks=0;this.seq=0;this.lastTick=0;
   this.W=game.landscape?1280:720;this.H=game.landscape?720:1000;
   this.lastPulse=now();this.lastFrame=0;this.lastSave=-10000;this.acc=0;this.lastInputAt=0;
   this.count=-1;this.startAt=now()+room.wait;
   this.fx={seat:this.h,now:now()*.001,dt:0,mem:{},alpha:1,prev:null,age:0,rtt:0,reduceMotion:!!opt.prefs.reduce,
     sound:name=>this.sound.play(name),buzz:ms=>opt.buzz(ms),audio:null,solo:this.solo,ack:0,quality:opt.prefs.quality||'auto'};
   if(game.flash)this.fx.net={calling:opt.calling,pressured:opt.pressured,gameVolume:()=>this.sound.gameVolume?.()??1,round:room.round,pending:opt.pending,write:opt.binary,sync:()=>this.action({sync:1}),act:a=>this.action(a),prefs:opt.prefs};
   this.onPointer=e=>this.pointer(e);
 }
 start(canvas){
   this.canvas=canvas;canvas.width=this.W;canvas.height=this.H;
   const g=this.g;
   const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true})||canvas.getContext('2d');
   this.ctx=ctx;
   this.resolveQuality(now());
   if(this.solo){
     const data=this.room.restore?practiceSlot(g)?.data:null;
     this.state=data&&g.restore?g.restore(data):null;
     if(!this.state||this.state.result)this.state=g.create(crypto.getRandomValues(new Uint32Array(1))[0],g.adaptive?this.h:undefined);
     this.snap({s:g.view(this.state,this.h),n:0,q:0});
   }
   this.sound.scene(g.id);
   for(const e of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,this.onPointer,{passive:false});
   const frame=t=>{
     if(!this.active)return;
     this.next=requestAnimationFrame(frame);
     try{this.render(t)}catch(e){this.interrupt(e)}
   };
   this.next=requestAnimationFrame(frame);
 }
 interrupt(e){
   console.error('runtime caught',this.g.id,e);
   if(this.active){this.active=false;this.opt.crash(e)}
 }
 canInput(){
   return this.active&&!this.hidden&&!this.overlay&&!this.room.paused&&this.room.phase==='play'&&this.view&&!this.finished;
 }
 action(a,when=now()){
   if(a==null||!this.active||this.finished||this.room.phase!=='play')return;
   this.seq++;
   this.fx.seq=this.seq;
   if(this.solo){
     this.g.input(this.state,this.h,a);
     this.snap({s:this.g.view(this.state,this.h),n:this.ticks,q:this.seq});
   }else this.opt.act({a,q:this.seq,round:this.room.round});
   this.lastInputAt=when;
 }
 point(evt){
   const b=this.canvas.getBoundingClientRect();
   if(this.opt.turn())return {id:evt.pointerId,x:(evt.clientY-b.top)*this.W/b.height,y:(b.right-evt.clientX)*this.H/b.width};
   return {id:evt.pointerId,x:(evt.clientX-b.left)*this.W/b.width,y:(evt.clientY-b.top)*this.H/b.height};
 }
 pointer(evt){
   evt.preventDefault();
   if(!this.canInput())return;
   try{
     const a=this.point(evt),kind=evt.type.slice(7),time=now();
     if(kind==='down'||kind==='up'||kind==='cancel')this.freshTouch=true;
     if(kind==='down'){
       if(this.pointers.size>=6)return;
       this.pointers.set(a.id,{event:a,at:0});this.canvas.setPointerCapture(a.id);
     }
     const held=this.pointers.get(a.id);if(!held)return;
     if(kind==='move'){
       held.event=a;
       if(this.g.id!=='ice'&&time-held.at<22){held.pending=true;return}
       held.pending=false;held.at=time;
     }
     if(kind==='up'||kind==='cancel'||evt.type==='lostpointercapture')this.pointers.delete(a.id);
     this.fx.now=time*.001;
     this.action(this.g.touch(this.view,{...a,type:evt.type==='lostpointercapture'?'cancel':kind},this.fx),time);
   }catch(e){this.interrupt(e)}
 }
 release(){
   if(this.pointers.size&&this.view)for(const {event} of this.pointers.values()){
     const a=this.g.touch(this.view,{...event,type:'cancel'},this.fx);if(a!=null)this.action(a);
   }
   this.pointers.clear();
 }
 freezeMovie(){
   this.fx.mem.freeze?.(!!(this.hidden||this.solo&&this.overlay||this.room.paused||this.opt.frozen()||this.room.phase!=='play'))
 }
 hold(on){if(on)this.release();this.overlay=on;this.freezeMovie();this.lastFrame=0}
 visibility(hidden){if(hidden){this.release();this.save()}this.hidden=hidden;this.freezeMovie();this.lastFrame=0}
 snap(m){
   if(!this.active||this.finished||m.round!=null&&m.round!==this.room.round)return;
   this.prev=this.view;
   this.view=this.solo?clone(m.s):m.s;
   this.fx.prev=this.prev;
   this.fx.ack=m.q;this.seq=Math.max(m.q,this.seq);
   const time=now();
   if(m.n>this.lastTick)this.span=Math.max(1,Math.min(3,m.n-this.lastTick))/30;
   this.lastTick=m.n;this.snapAt=time;
   if(this.view?.result){
      this.finished=true;
      this.room.outcome=this.view.result;
      if(this.solo){this.room.phase='end';this.save()}
      this.opt.result(this.view.result);
   }
 }
 update(room){
   const phase=this.room.phase,wasPaused=this.room.paused;
   this.room=room;this.freezeMovie();
   if(room.paused&&!wasPaused)this.release();
   if(room.phase==='count')this.startAt=now()+room.wait;
   if(phase!==room.phase||wasPaused!==room.paused)this.lastFrame=0;
 }
 tick(){
   const a=this.g.bot(this.state,1-this.h,1/30);
   if(a!=null)this.g.input(this.state,1-this.h,a);
   if(!this.state.result)this.g.step(this.state,1/30);
   this.snap({s:this.g.view(this.state,this.h),n:++this.ticks,q:this.seq});
 }
 save(){
   if(!this.solo||!this.state||!story(this.g)||!this.started||this.state.result?.winner==='loss'||this.state.mode==='quick')return;
   const saved=this.g.save(this.state);
   if(!saved&&this.state.result?.winner==='both')store(slotKey(this.g.id),null);
   if(saved&&!store(slotKey(this.g.id),{label:this.g.saveLabel(this.state),data:saved}))this.opt.notice('本机空间不足，无法保存练习进度');
   this.lastSave=now()
 }
 fit(w,h,insets){
   if(!this.g.adaptive||!w||!h)return;
   // Keep input and canvas coordinates in the same logical rectangle.
   const f=Math.min(h/720,w/1280);
   const width=Math.round(w/f),height=Math.round(h/f);
   const resized=this.W!==width||this.H!==height;
   let shifted=false;
   if(this.g.flash){
     const safe={};
     for(const k of ['left','right','top','bottom']){
       safe[k]=Math.round((insets?.[k]||0)*(k==='left'||k==='right'?width/w:height/h));
       if(safe[k]!==this.fx.safe?.[k])shifted=true
     }
     this.fx.safe=safe
   }
   if(resized||shifted)this.release();
   if(resized){
     this.W=width;this.H=height;this.tier=null;this.resolveQuality(now())
   }
   this.fx.width=width;this.fx.height=height;
 }
 resolveQuality(time,dt=0){
   const tier=this.opt.prefs.quality||'auto';
   const hold=this.opt.prefs.fps30;
   const switching=tier!==this.tier;
   const target=tier==='low'?1:tier==='high'?1.5:devicePixelRatio>=1.8?1.25:1;
   let scale=switching?target:this.scale;
   if(!switching&&tier==='auto'&&dt>0){
     const slow=dt>(hold?.054:.041),fast=dt<(hold?.039:.024);
     this.jank=Math.max(0,this.jank+(slow?3:-1));
     this.smooth=!fast?0:this.smooth+1;
     if(time-this.scaledAt>3800&&this.jank>=28&&scale>1)scale-=.25;
     if(time-this.scaledAt>9200&&this.smooth>156&&scale<target)scale+=.25
   }
   if(switching||this.scale!==scale){
     this.scale=scale;this.tier=tier;this.scaledAt=time;this.jank=this.smooth=0;
     const width=this.W*scale,height=this.H*scale;
     if(this.canvas.width!==width||this.canvas.height!==height){
       this.canvas.width=width;this.canvas.height=height;
     }
     this.ctx.setTransform(scale,0,0,scale,0,0)
   }
 }
 render(time){
   if(this.g.flash)this.freezeMovie();
   if(this.hidden)return;
   const room=this.room,fx=this.fx;
   const limit=this.opt.prefs.fps30?32:0;
   if(time-this.lastFrame<limit&&this.lastFrame&&!this.freshTouch)return;
   this.freshTouch=false;
   let dt=Math.min(.133,(time-(this.lastFrame||time))*.001);this.lastFrame=time;
   if(this.solo&&this.overlay||room.paused||this.opt.frozen()){this.startAt+=dt*1000;return}
   if(this.finished&&this.lastPaint===this.view)return;
   if(room.phase==='count'){
     const delta=this.startAt-time;
     if(this.solo&&delta<=0)room.phase='play';
     const count=Math.max(0,Math.ceil(delta/1000));
     if(this.count!==count){this.count=count;this.sound.play('tick');this.opt.count(count)}
   }
   if(room.phase==='play'&&!this.started){
     this.started=true;this.sound.play('start');this.opt.count(-1);this.lastSave=time;
   }else if(room.phase==='end'&&this.count!==-1){this.count=-1;this.opt.count(-1)}
   if(!this.view)return;
   this.resolveQuality(time,dt);
   fx.now=time*.001;fx.dt=dt;fx.rtt=this.solo?0:Math.min(.45,(this.opt.ping()||65)*.001);
   fx.audio=this.sound.bus;fx.running=room.phase==='play';
   fx.reduceMotion=!!this.opt.prefs.reduce;fx.quality=this.opt.prefs.quality||'auto';
   if(this.canInput()){
     for(const p of this.pointers.values())if(p.pending&&time-p.at>=22){
       p.pending=false;p.at=time;
       this.action(this.g.touch(this.view,{...p.event,type:'move'},fx),time);
     }
     if(time-this.lastPulse>172){
       this.lastPulse=time;
       this.action(this.g.pulse?.(this.view,fx),time);
     }
   }
   if(this.solo&&room.phase==='play'&&!this.finished){
     this.acc+=dt;
     while(this.acc>=1/30&&!this.finished){this.tick();this.acc-=1/30}
     if(time-this.lastSave>12000)this.save();
   }
   fx.prev=this.prev;fx.age=this.solo?Math.max(0,this.acc):Math.min(.5,Math.max(0,(time-this.snapAt)*.001));
   fx.alpha=Math.min(1,fx.age/(this.span||1/30));
   const ctx=this.ctx;
   ctx.save();
   try{this.g.draw(ctx,this.view,fx)}finally{ctx.restore()}
   this.lastPaint=this.view;
   if(fx.mem.environment)this.sound.environment(fx.mem.environment);
 }
 close(){
   this.save();this.release();this.active=false;
   cancelAnimationFrame(this.next);
   try{this.g.dispose?.(this.fx)}catch{}
   this.sound.scene('menu');
 }
}
