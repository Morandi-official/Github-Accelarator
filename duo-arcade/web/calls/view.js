
import {volumeSliders} from './volume.js';
const paths={
 more:'M4 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M18 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
 video:'M5 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM17 10l5-3v10l-5-3',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6',
 voice:'M5 2h3l2 6-3 2q2 5 7 7l2-3 6 2v3a3 3 0 0 1-3 3C11 22 2 13 2 5a3 3 0 0 1 3-3Z',
 end:'M3 17 1 13q11-10 22 0l-2 4-5-2v-3a20 20 0 0 0-8 0v3Z',
 flip:'M4 10A8 8 0 0 1 18 6l2 3M20 4v5h-5M20 14A8 8 0 0 1 6 18l-2-3M4 20v-5h5',
 down:'M5 9l7 7 7-7',close:'M6 6l12 12M6 18 18 6',wave:'M4 10v4m4-9v14m4-12v10m4-14v18m4-12v6',
 speaker:'M3 9h4l6-5v16l-6-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14'
};
export function sign(k,off=false){return '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/>'+(off?'<path d="M3 3L21 21"/>':'')+'</svg>'}
const button=(id,g,label,cls='',off=false)=>'<button type="button" data-cmd="'+id+'" class="'+cls+'" aria-label="'+label+'">'+sign(g,off)+'<span>'+label+'</span></button>';
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join('∶');
export class CallView{
 constructor(command){
  this.root=document.createElement('div');this.root.id='duocall';
  this.root.hidden=true;
  this.root.innerHTML='<div class="cw-shell"><div class="cw-head"><div><b class="cw-title"></b><small class="cw-state"></small></div><button aria-label="收起" data-cmd="close"></button></div>'+
   '<div class="cw-stage"><video class="cw-remote" autoplay playsinline></video><canvas></canvas><div class="cw-silhouette">'+sign('wave')+'<b></b></div><video class="cw-me" muted autoplay playsinline></video><div class="cw-off"></div><div class="cw-corner"></div><div class="cw-move" role="button" aria-label="展开通话" tabindex="0"></div></div>'+
   '<section id="cw-settings" class="cw-settings" hidden><div class="cw-aux"></div>'+
   '<label class="cw-options"><span>发送画质</span><select aria-label="发送画质">'+
   ['自动适应','省流 · 180p','流畅 · 360p','清晰 · 540p','高清 · 720p'].map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')+
   '</select></label>'+volumeSliders()+'</section><div class="cw-buttons"></div><p class="cw-message"></p></div>';
  document.body.append(this.root);
  const get=s=>this.root.querySelector(s);
  for(const name of ['shell','title','head','state','stage','remote','me','buttons','options','settings','aux','silhouette','message','corner','off','move'])this[name]=get('.cw-'+name);
  this.quality=get('select');this.quality.onchange=()=>command('tier'+this.quality.value);
  this.canvas=get('canvas');this.close=get('[data-cmd=close]');this.me.muted=true;
  this.root.addEventListener('click',e=>{
   const b=e.target.closest('[data-cmd]');
   if(b)command(b.dataset.cmd);
   else if(e.target===this.root)command('close')
  });
  // Keep the target in place until click, including on touch WebViews.
  this.move.addEventListener('click',e=>{
   if(this.mini&&!this.moved)command('expand')
  });
  this.move.addEventListener('keydown',e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();command('expand')}
  });
  this.move.addEventListener('pointerdown',e=>{
   if(!this.mini||this.drag)return;
   this.moved=false;const b=this.shell.getBoundingClientRect();
   this.drag={x:e.clientX,y:e.clientY,l:b.left,t:b.top,id:e.pointerId};
   this.move.setPointerCapture(e.pointerId)
  });
  this.move.addEventListener('pointermove',e=>{
   const d=this.drag;if(!d||d.id!==e.pointerId)return;
   const x=e.clientX-d.x,y=e.clientY-d.y;
   if(Math.hypot(x,y)>5)d.moved=true;
   if(d.moved){this.pos=[d.l+x,d.t+y];this.place()}
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])this.move.addEventListener(type,e=>{
   const d=this.drag;if(!d||d.id!==e.pointerId)return;
   this.drag=null;this.moved=d.moved||type!=='pointerup'
  });
  window.addEventListener('resize',()=>{this.pos=null;this.place()})
 }
 place(){
  const style=this.shell.style;
  if(!this.mini||!this.pos){style.left=style.top='';return}
  style.left=Math.max(4,Math.min(innerWidth-this.shell.offsetWidth-4,this.pos[0]))+'px';
  style.top=Math.max(4,Math.min(innerHeight-this.shell.offsetHeight-4,this.pos[1]))+'px'
 }
 draw(s){
  this.mini=!!s?.mini;
  this.root.hidden=!s;
  if(!s){this.pos=null;this.drag=null;this.remote.srcObject=this.me.srcObject=null;this.canvas.width=1;return}
  const talk=s.phase==='talk',incoming=s.phase==='incoming',start=s.phase==='start',wait=s.phase==='wait';
  this.root.className=(this.mini?'cw-mini ':'')+(s.playing?'cw-play ':'')+(talk?'cw-live':'cw-invite');
  const more=talk&&s.details&&!this.mini;
  this.root.classList.toggle('cw-more',!!more);
  this.place();
  this.close.setAttribute('aria-label',talk?'收起通话':'取消');
  this.close.hidden=incoming;this.close.innerHTML=sign(talk?'down':'close');
  this.title.textContent=start?'和'+s.name+'通话':incoming?s.name+'邀请你'+(s.peer.video?'视频通话':'语音通话'):s.name;
  this.stage.hidden=!talk&&!wait;this.remote.hidden=s.relay||!s.peer.video||!talk;
  this.canvas.hidden=!s.relay||!s.peer.video;
  this.silhouette.hidden=!!(s.peer.video&&talk&&s.picture);
  this.silhouette.lastChild.textContent=!talk?'正在呼叫':!s.peer.video?s.name:'连接画面中';
  this.me.hidden=!s.camera;this.me.style.transform=s.front?'scaleX(-1)':'none';
  this.off.innerHTML=(s.muted?sign('mic',true):'')+(s.peer.mute?'<span>对方静音</span>':'')+(s.quiet?sign('speaker',true):'');
  this.buttons.innerHTML=start?
    button('voice','voice','语音通话')+button('video','video','视频通话','cw-good'):
    incoming?button('reject','end','拒绝','cw-bye')+button('voice','voice','语音接听',s.peer.video?'':'cw-good')+(s.peer.video?button('video','video','视频接听','cw-good'):''):
    talk?
     button('mic','mic',s.muted?'开麦':'静音',s.muted?'cw-offkey':'',s.muted)+
     button('camera','video',s.camera?'关视频':'开视频',s.camera?'':'cw-offkey',!s.camera)+
     button('more','more',more?'收起设置':'更多',more?'cw-selected':'')+
     button('end','end','挂断','cw-bye'):
     button('end','end','取消呼叫','cw-bye');
  this.root.querySelector('.duo-faders').hidden=!talk;
  this.settings.hidden=!(more||start||incoming&&s.peer.video);
  this.aux.hidden=!more;
  this.aux.innerHTML=!more?'':(s.camera?button('flip','flip','翻转镜头'):'')+
    button('listen','speaker',s.quiet?'恢复对方声音':'关闭对方声音',s.quiet?'cw-offkey':'',s.quiet);
  this.quality.value=String(s.tier);
  if(talk){
   const toggle=this.buttons.querySelector('[data-cmd=more]');
   toggle.setAttribute('aria-expanded',String(!!more));
   toggle.setAttribute('aria-controls','cw-settings')
  }
  this.message.hidden=talk||wait;
  this.message.textContent=(start||incoming)?'优先直连，必要时通过游戏服务器中继。切到后台或退出房间会挂断。':'请允许本次通话使用所需设备';
  this.update(s)
 }
 update(s){
  const time=clock(Math.max(0,(performance.now()-s.since)/1000));
  const path=s.relay?'服务器中继':s.connected?'设备直连':'连接中';
  this.state.textContent=s.phase==='talk'?path+' · '+time+(s.camera?' · '+['180p','360p','540p','720p'][s.quality]+' 上限':''):s.phase==='wait'?'等待对方接听':s.phase==='prepare'?'正在准备设备':'仅限当前房间的两个人';
  this.corner.textContent=s.phase==='talk'?time:'';
  const width=s.relay?this.canvas.width:this.remote.videoWidth;
  const height=s.relay?this.canvas.height:this.remote.videoHeight;
  this.stage.classList.toggle('cw-horizontal',!!(s.picture&&s.peer.video&&width>height*1.1))
 }
}
