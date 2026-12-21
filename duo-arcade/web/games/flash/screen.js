import {layout,paint,press,reset,overprint} from './pad.js';
import {Uplink,Downlink} from './media.js';
import {assist} from './menus.js';

const mask=fx=>(fx.mem.pad?.mask||0)|(fx.mem.downlink?.decoder?256:0);
function mount(id,m,fx){
 const frame=document.createElement('iframe');
 frame.width=550;frame.height=m.height;frame.tabIndex=-1;
 frame.setAttribute('aria-hidden','true');frame.setAttribute('allow',"camera 'none'; microphone 'none'");
 frame.style.cssText='position:fixed;left:0;top:0;border:none;pointer-events:none;opacity:0.001;z-index:-10';
 m.frame=frame;
 frame.onload=async()=>{
  if(m.done||m.frame!==frame)return;
  try{
   const movie=m.movie=frame.contentWindow.duoMovie;
   movie.mute(m.mute);movie.volume(fx.net.gameVolume?.()??1);
   movie.freeze(m.frozen);
   await movie.load(id,m.up?(v,r)=>m.up.sound(v,r):null);
   if(m.done||m.frame!==frame)return;
   m.loaded=true;
   movie.wake()
  }catch{if(m.frame===frame)m.error=true}
 };
 frame.src='flash/runtime.html';
 document.body.appendChild(frame)
}
function begin(id,s,fx,now){
 const m=fx.mem;m.host=fx.solo||s.host===fx.seat;m.start=now;
 m.height=id==='ice'?550:400;
 m.mute=fx.net.prefs.music===false;m.frozen=false;
 m.freeze=stop=>{
  if(m.frozen===stop)return;
  m.frozen=stop;m.movie?.freeze(stop);
  if(stop){reset(fx);m.remote=0}
  else{m.up?.refresh();m.downlink?.refresh();m.repeat=0}
 };
 if(m.host){
  if(!fx.solo)m.up=new Uplink(fx.net,550,m.height);
  m.netInput=msg=>{
   if(msg.t==='refresh'){m.up?.refresh();return}
   if(m.frozen||!Number.isInteger(msg.k))return;
   m.up?.codec(!!(msg.k&256));
   const pick=msg.k&255;
   // Never interpret a late flavour selection as an up/down key.
   if(id==='ice'&&pick>=129&&pick<=131){
    if(m.menu==='flavour')m.movie?.tap([343,396,448][pick-129],175);
    return
   }
   m.lastPad=performance.now();m.remote=msg.k&63;
   m.movie?.pad(1,m.remote)
  };
  mount(id,m,fx)
 }else{
  m.downlink=new Downlink(fx.net,fx);
  m.repeat=0;m.downlink.refresh()
 }
}
function banner(c,l,y,message,ice){
 if(!message)return;
 c.save();
 const x=l.x+l.w/2;
 c.textAlign='center';c.textBaseline='middle';c.font='bold 26px sans-serif';
 const w=Math.min(l.w-10,c.measureText(message).width+48);
 c.fillStyle=ice?'rgba(10,28,70,.91)':'rgba(37,17,22,.91)';
 c.fillRect(x-w/2,y-24,w,48);
 c.fillStyle=ice?'#aafcff':'#ffde89';
 c.fillText(message,x,y+1,w-22);c.restore()
}
export function draw(id,c,s,fx){
 const m=fx.mem,now=performance.now(),ice=id==='ice';
 const l=m.layout=layout(id,fx.width||1280,fx.height||720,fx.safe,fx.net.prefs.bladeKeys);
 if(!m.start&&fx.running)begin(id,s,fx,now);
 paint(c,id,fx,l,{host:s.host===fx.seat,latency:fx.rtt*1000,sound:!m.mute});
 if(!m.start){overprint(c,l,fx);return}
 const d=m.downlink;
 if(d){
  // Keep the capability bit and held keys fresh after reconnection.
  if(now>=m.repeat||m.vp!==!!d.decoder){
   m.vp=!!d.decoder;m.repeat=now+750;fx.net.act({k:mask(fx)})
  }
  if(now-(d.lastAt||m.start)>1250){
   d.refresh();
   if(d.firstVideo&&now-Math.max(d.lastAt,d.firstVideo)>4400&&d.decoder)d.fallback()
  }
 }else if(m.remote&&now-m.lastPad>2000){
  m.movie?.pad(1,0);m.remote=0
 }
 const img=d?d.image:m.loaded&&m.movie?.surface();
 if(m.error||!img){
  if(!d&&now-m.start>22000)m.error=true;
  overprint(c,l,fx);
  banner(c,l,l.y+l.h/2,m.error?'载入失败，点此重试 · 请更新系统 WebView':d?'正在连接房主画面…':'正在载入游戏…',ice);
  return
 }
 c.imageSmoothingEnabled=!ice;
 c.drawImage(img,l.x,l.y,l.w,l.h);
 overprint(c,l,fx);
 if(m.host){
  m.up?.video(img,now,fx.rtt);
  assist(id,m,img,now,fx.solo)
 }
 if(d&&now-d.lastAt>1450)banner(c,l,l.y+l.h/2,'正在恢复画面…',ice);
 else if(now<m.noteUntil)banner(c,l,l.y+42,'房主负责菜单与选关',ice)
}
export function touch(id,s,e,fx){
 const m=fx.mem,l=m.layout;
 if(!l||!m.start||m.frozen)return;
 if(e.type==='down')m.movie?.wake();
 const old=m.pad?.mask||0;
 const bits=press(id,fx,l,e);
 if(bits==='sound'){m.mute=!m.mute;m.movie?.mute(m.mute);return}
 if(bits==='defer')return;
 if(bits!==undefined&&bits!=='tap'){
  if(m.host){
   if(id==='blade'&&(bits&64)&&!(old&64)&&m.menu!=='pause')m.movie?.tap(486,12);
   m.movie?.pad(0,id==='blade'&&m.menu!=='pause'?bits&63:bits,e.type==='cancel');
   return
  }
  return {k:mask(fx)}
 }
 if((e.type!=='down'&&bits!=='tap')||e.x<l.x||e.x>l.x+l.w||e.y<l.y||e.y>l.y+l.h)return;
 const x=(e.x-l.x)/l.w*550,y=(e.y-l.y)/l.h*m.height;
 if(m.host){
  if(m.error){
   m.movie?.end();m.frame.remove();m.start=performance.now();m.loaded=false;m.error=false;
   mount(id,m,fx);return
  }
  if(m.menu==='bladeCount'||m.menu==='iceCount')m.manual=true;
  m.movie?.tap(x,y)
 }else if(id==='ice'&&x>=306&&x<=486&&y>=99&&y<=251){
  return {k:(mask(fx)&256)+129+(x<370?0:x<422?1:2)}
 }else m.noteUntil=performance.now()+1550
}
export function dispose(fx){
 const m=fx.mem;m.done=true;reset(fx);
 m.up?.close();m.downlink?.close();
 try{m.movie?.end()}finally{m.frame?.remove()}
}
