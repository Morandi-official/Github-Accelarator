import {key,esc,native,now,icon as I} from './platform.js';
import {Follower,project,publish,media,RoomTime} from './cinema-sync.js';
const btn=(op,name,cls='')=>'<button data-bt="'+op+'" class="'+cls+'">'+name+'</button>';
const box=(title,desc,actions,other='')=>'<section class="bt-box"><span class="bt-ticket">'+I('play',15,true)+' BT · 一起看</span><h2>'+title+'</h2><p>'+desc+'</p><div class="bt-actions">'+actions+'</div>'+other+'</section>';
const label={busy:'伙伴正在缓冲',sync:'伙伴已跟上',error:'伙伴暂时无法播放',open:'伙伴正在打开视频',live:'同看直播',back:'伙伴已退出播放'};
const ident=s=>Uint8Array.from(s.match(/../g),hex=>parseInt(hex,16));
const supported=()=>!!native?.cinema;
const prepared=()=>native?.cinemaReady?.()===true;
// Small receipt identifying an already displayed image. It never authenticates
// the sender. Authorization and session isolation are enforced by the hub.
function pictureId(b){
 let h=1;
 for(let i=17;i<b.length;i++)h=Math.imul(h^b[i],16777619);
 return b.length+'-'+(h>>>0)
}

export class Cinema {
 constructor(link,room,phone,notice,action,quiet){
  Object.assign(this,{link,room,phone,notice,action,quiet});
  this.clock=new RoomTime();this.follow=new Follower();
  this.el=document.createElement('div');this.el.id='cinema';this.el.hidden=true;
  document.body.append(this.el);
  this.el.onclick=e=>{
   const b=e.target.closest('[data-bt]');
   if(b)this.command(b.dataset.bt);
   else if(e.target===this.el&&!this.active)this.back()
  };
  window.duoBT=(sid,k,value)=>{if(this.active&&sid===this.sid)this.receive(k,value)};
  window.addEventListener('resize',()=>this.layout());
  const observer=new MutationObserver(()=>this.layout());
  observer.observe(this.phone.view.root,{attributes:true,attributeFilter:['class','hidden']});
  observer.observe(this.phone.view.shell,{attributes:true,attributeFilter:['style']});
 }
 call(k,v=''){
  if(this.sid)native?.cinema?.(this.sid,k,typeof v==='string'?v:JSON.stringify(v))
 }
 send(op,d){return this.link.send('cinema',{sid:this.sid,op,d})}
 data(kind,d={}){return this.send('data',{...d,kind})}
 modal(content){this.el.className='bt-sheet';this.el.innerHTML=content;this.el.hidden=false}
 intro(){
  if(this.sid)return;
  const r=this.room(),host=r&&r.seat===r.host,peer=r?.players[1-r.seat],online=peer?.online;
  const close=btn('close','稍后再说');
  let title='和朋友一起逛 B 站',desc='房主打开内置 BT，搭档跟看浏览、搜索和选片。点开视频后两端各自播放，房主控制进度。',actions;
  if(!supported()){
   this.modal(box('请在 Android 客户端打开','需要双方安装含 BT 的智齿组合 1.5.0 或更新版本。',close));return
  }
  if(!prepared()){
   this.modal(box('先单独打开一次 BT','请在自己的手机上阅读 BT 启动声明，自行决定是否接受。此时不会共享画面。完成后用左下角菜单退出 BT，再回来一起看。',
    btn('local','单独打开 BT','bt-main')+btn('close','返回'),
    '<small class="bt-terms">BT 仅供学习研究，原作者要求安装后 24 小时内卸载本版。</small>'));return
  }
  if(!r)actions=btn('create','创建房间','bt-main')+btn('join','加入房间');
  else if(!online){
   title='等搭档进来';desc='把房间码 '+esc(r.code)+' 发给搭档，再从房间里发起一起看。';
   actions=btn('copy','复制房间码','bt-main')+close
  }else if(peer.cinema!==1){
   title='请搭档更新应用';desc='双方都需要安装带 BT 的智齿组合 1.5.0 或更新版本。';actions=close
  }else if(!host){
   title='等房主邀请你';desc='搭档发起邀请后，点「加入观影」就能看到对方在 BT 里的操作。';
   actions=btn('call','语音与视频','bt-main')+close
  }else{
   title='邀请'+esc(peer.name)+'一起看';
   desc='对方接受后会看到你的 BT 推荐、动态、收藏和搜索内容。可随时暂停共享。登录请提前在「单独打开 BT」里完成。';
   actions=btn('invite','共享 BT 并邀请','bt-main')+btn('call',this.phone.ready?'通话设置':'先打个电话')
  }
  this.modal(box(title,desc,actions,'<div class="bt-notes">'+btn('local','单独打开 BT · 不共享')+btn('close','返回')+'</div><small class="bt-terms">BT 仅供学习研究，原作者要求安装后 24 小时内卸载本版。</small>'))
 }
 command(op){
  const r=this.room();
  switch(op){
   case 'invite':
    if(!r||r.seat!==r.host||this.sid||!supported())return;
    this.offered=true;
    if(!this.link.send('cinema',{op:'invite'})){this.offered=false;this.notice('房间连接已断开')}
    else this.modal(box('正在发送邀请','等待房间响应…',btn('close','取消')));
    return;
   case 'accept':
    if(!this.sid||this.host||this.active)return;
    this.agreed=true;this.send('accept');return;
   case 'local':
    if(this.sid||!supported())return;
    this.sid=key();this.local=true;this.host=false;this.begin();return;
   case 'end':case 'close':this.end('',true);return;
   case 'call':
    if(!this.active)this.end();
    this.phone.open();return;
   case 'create':case 'join':case 'copy':
    this.end();this.action(op,op==='create'?'blade':undefined);return;
   case 'menu':this.expand(!this.expanded);return;
   case 'keys':this.remote=!this.remote;this.toggle();return;
   case 'hide':
    this.hide=!this.hide;this.ack=this.uploaded='';this.call('shield',this.hide?'1':'0');
    this.refreshHost();this.toggle();return;
   case 'retry':
    this.skipped=null;this.opened=null;this.follow.reset();
    this.data('sync');this.status('正在重新跟随');this.expand(false);return;
   default:if(/^k(4|19|20|21|22|23)$/.test(op))this.call('key',op.slice(1))
  }
 }
 event(m){
  const room=this.room();
  if(!room||room.solo||room.phase!=='lobby')return;
  if(m.op==='error'){if(this.offered)this.end();this.notice(m.text);return}
  if(m.op==='invite'){
   if(!/^[a-f0-9]{32}$/.test(m.sid))return;
   const host=room.seat===room.host;
   if(!supported()||this.sid||host&&!this.offered){
    this.link.send('cinema',{sid:m.sid,op:'end'});return
   }
   if(!prepared()){
    this.link.send('cinema',{sid:m.sid,op:'end'});
    this.offered=false;
    this.modal(box('请先在本机打开 BT','本次没有加入观影。请单独打开 BT 阅读启动声明，自行决定是否接受。返回后请房主重新邀请。',
     btn('local','单独打开 BT','bt-main')+btn('close','返回'),
     '<small class="bt-terms">BT 仅供学习研究，原作者要求安装后 24 小时内卸载本版。</small>'));
    return
   }
   this.sid=m.sid;this.host=host;this.local=false;this.agreed=host;this.offered=false;
   const name=esc(room.players[1-room.seat].name);
   if(this.phone.ready)this.phone.action('close');
   this.modal(host?box('等待'+name+'加入','对方同意后才会打开 BT。邀请将在 45 秒后失效。',btn('end','撤回邀请')):
    box(name+' 邀你一起看','你会看到房主在 BT 内的浏览和选片。播放视频时会使用你自己的网络和账号权限。',btn('accept','加入观影','bt-main')+btn('end','这次不了')));
   return
  }
  if(!this.sid||this.local||m.sid!==this.sid)return;
  if(m.op==='end'){this.end(this.active?'一起看已结束':'观影邀请已结束');return}
  if(m.op==='start'&&!this.active){
   if(!this.agreed)return this.end('',true);
   this.begin();return
  }
  if(m.op==='data'&&this.active&&m.d)this.incoming(m.d)
 }
 begin(){
  this.active=true;this.surface=false;this.mode='browse';this.remote=false;
  this.hide=false;this.protected=false;this.busy=false;this.lastStatus='';this.statusAt=0;
  this.sent=null;this.opened=null;this.skipped=null;this.recent=null;this.openAfter=0;this.lastPeer=0;this.displayAt=0;this.lastImage=0;
  this.shown=this.ack=this.uploaded='';this.flying=new Map();
  this.bytes=ident(this.sid);this.follow.reset();
  this.quiet(true);
  if(this.phone.ready)this.phone.action('close');
  const host=this.host,guest=!this.local&&!host;
  this.el.hidden=false;this.el.className='bt-scene';
  this.el.innerHTML='<img hidden class="bt-screen" alt="房主的 BT 浏览画面"><div class="bt-load">'+I('play',32,true)+'<strong></strong></div>'+
   '<div class="bt-controls"><button class="bt-badge" data-bt="menu"><i></i><span></span>'+I('dots',16)+'</button>'+
   '<div class="bt-tools">'+(guest?btn('retry',I('redo',17)+'重新跟随'):btn('keys',I('game',18)+'遥控器'))+
   (this.local?'':(host?btn('hide','暂停共享'):'')+btn('call',I('people',18)+'通话'))+btn('end',I('leave',16)+(this.local?'退出 BT':'结束一起看'),'bt-stop')+'</div></div>'+
   '<div class="bt-arrows" hidden>'+[19,21,23,22,20,4].map((k,i)=>btn('k'+k,['↑','←','确定','→','↓','返回'][i])).join('')+'</div>';
  this.image=this.el.querySelector('img');this.spinner=this.el.querySelector('.bt-load');
  this.status(this.local?'仅自己可见':host?'正在打开 BT':'等待房主打开 BT');
  this.expand(false);
  if(guest)native?.landscape?.(true);
  this.call('begin',this.local?'local':host?'host':'guest');
  this.pulse=setInterval(()=>this.heartbeat(),500);
  this.heartbeat()
 }
 expand(value){
  this.expanded=value;
  this.el.classList.toggle('bt-expanded',value);
  clearTimeout(this.timeout);
  if(value)this.timeout=setTimeout(()=>this.expand(false),6400);
  this.layout()
 }
 toggle(){
  this.el.querySelector('.bt-arrows').hidden=!this.remote;
  const shield=this.el.querySelector('[data-bt=hide]');
  if(shield)shield.textContent=this.hide?'继续共享':'暂停共享';
  this.el.classList.toggle('bt-private',this.hide||this.protected);
  this.expand(false)
 }
 status(value){
  if(!this.active||this.caption===value)return;
  this.caption=value;this.el.querySelector('.bt-badge span').textContent=value;
  this.spinner.querySelector('strong').textContent=value;this.layout()
 }
 layout(){
  if(!this.active||!this.surface||this.scheduled)return;
  this.scheduled=requestAnimationFrame(()=>{
   this.scheduled=0;if(!this.active||!this.surface)return;
   const rects=[];
   const phone=this.phone.view.root;
   const targets=[this.el.querySelector('.bt-controls'),this.el.querySelector('.bt-arrows'),
    phone.classList.contains('cw-mini')?this.phone.view.shell:phone];
   for(const el of targets){
    const r=el.getBoundingClientRect();
    if(r.width>0&&r.height>0)rects.push([r.left/innerWidth,r.top/innerHeight,r.right/innerWidth,r.bottom/innerHeight])
   }
   this.call('rects',rects)
  })
 }
 back(){
  if(this.el.hidden)return false;
  if(this.active&&this.surface&&(this.host||this.local))this.call('key','4');
  else if(this.active&&!this.expanded)this.expand(true);
  else this.end('',true);
  return true
 }
 end(reason='',notify=false){
  if(notify&&this.sid&&!this.local)this.send('end');
  const was=this.active;
  this.offered=false;this.agreed=false;
  if(was){
   this.call('end');native?.landscape?.(false);
   this.quiet(false);this.clearImage()
  }
  clearInterval(this.pulse);clearTimeout(this.timeout);
  document.body.classList.remove('bt-glass');
  this.el.hidden=true;this.el.className='';this.el.innerHTML='';
  this.active=false;this.local=false;this.sid=null;this.surface=false;this.caption='';
  if(reason)this.notice(reason)
 }
 heartbeat(){
  if(!this.active||this.local)return;
  const t=now();
  if(this.clock.offset===null||t-this.link.pingAt>2700)this.link.probe();
  if(this.host){
   const ws=this.link.ws;
   if(!ws||ws.bufferedAmount>8192)this.lastBusy=t;
   const busy=t-this.lastBusy<3000||this.link.ping>190;
   if(busy||busy!==this.busy){this.call('pressure',busy?'1':'0');this.busy=busy}
   if(t-this.statusAt>1600)this.refreshHost();
   if(this.mode==='player'&&!this.hide&&this.sent&&t-this.sent.at>2200)this.sent=null
  }else{
   const ref=this.follow.ref;
   if(ref&&t-ref.received>2400){
    this.status('正在校准进度');this.data('sync')
   }
   if(this.mode==='browse'&&this.lastImage&&t-this.lastImage>5200){
    this.clearImage();this.status('正在接收画面')
   }
  }
 }
 refreshHost(){
  if(this.local)return;
  this.statusAt=now();
  if(this.hide||this.protected){
   this.status(this.hide?'共享已暂停':'隐私保护中');this.data('hidden');return
  }
  if(this.mode==='browse'){
   this.status('正在共享 BT');this.data('browse',{picture:this.ack});return
  }
  if(this.mode==='player'&&!this.sent){
   this.data('loading');this.status('正在打开视频')
  }
 }
 receive(k,v){
  switch(k){
  case 'fail':this.end('暂时无法打开内置 BT',true);break;
  case 'background':this.end('',true);break;
  case 'returned':
   if(this.host||this.local)this.end('',true);
   else if(this.opened){
    this.skipped=this.opened;this.opened=null;this.status('已退出播放 · 点此跟随');
    this.report('back')
   }
   break;
  case 'surface':
   this.surface=v;
   document.body.classList.toggle('bt-glass',v);
   this.layout();break;
  case 'shield':
   if(!this.host)return;
   this.protected=v;this.ack=this.uploaded='';this.refreshHost();this.toggle();break;
  case 'mode':
   this.mode=v;
   if(this.host){
    this.sent=null;this.protected=false;this.ack=this.uploaded='';this.toggle();this.refreshHost()
   }
   break;
  case 'jpeg':this.upload(v);break;
  case 'unavailable':
   this.status('暂时无法同步此视频');
   if(this.host){this.sent=null;this.data('unavailable')}
   else this.report('error');
   break;
  case 'sample':
   if(this.hide||this.local||!media(v))return;
   this.sample(v);break
  }
 }
 sample(v){
  const t=now(),at=t-Math.min(200,Math.max(0,Date.now()-(v.stamp||Date.now())));
  delete v.stamp;
  if(this.host){
   if(!publish(this.sent,v,at))return;
   const when=this.clock.at(at);
   if(!this.data('media',{...v,when,latency:this.link.ping??0}))return;
   this.sent={...v,at};this.statusAt=t;
   if(t-this.lastPeer>4000||!this.lastPeer)this.status(v.live?'同看直播':'同步播放中')
  }else{
   const ref=this.follow.ref;
   if(!ref||ref.id!==v.id){
    if(ref&&this.opened===ref.id&&t>this.openAfter+2500)this.report('error');
    return
   }
   this.recent={...v,at};this.followNow(this.recent,t)
  }
 }
 followNow(local,t){
  const ref=this.follow.ref;
  if(!ref||local.id!==ref.id||this.skipped===ref.id)return;
  if(t-ref.received>2300){this.status('正在校准进度');return}
  const snapshot={...local,ms:project(local,t)};
  if(!local.ready){this.follow.adjust(local,t);this.report('busy');this.status('视频缓冲中');return}
  const change=this.follow.adjust(snapshot,t);
  if(change)this.call('adjust',change);
  if(ref.live){
   this.report('live');
   if(t-this.displayAt>600||!ref.play){
    this.displayAt=t;
    const d=this.follow.drift;
    this.status(!ref.play?'直播 · 房主已暂停':d==null?'直播 · 以平台为准':Math.abs(d)<200?'直播 · 进度接近':
     '直播 · '+(d>0?'慢约 ':'快约 ')+(Math.abs(d)/1000).toFixed(1)+' 秒')
   }
   return
  }
  const delta=Math.abs(this.follow.drift??0);
  this.report(delta>260?'busy':'sync');
  if(t-(this.displayAt||0)>520||!ref.play){
   this.displayAt=t;
   this.status(!ref.ready?'等房主缓冲':!ref.play?'房主已暂停':
     delta>260?'正在对齐进度':delta<70?'同步播放中':'进度差约 '+Math.round(delta/10)*10+' ms')
  }
 }
 report(state){
  if(this.lastStatus===state&&now()-this.statusAt<1800)return;
  this.statusAt=now();this.lastStatus=state;this.data('status',{state})
 }
 incoming(d){
  if(this.host){
   if(d.kind==='sync'){this.sent=null;this.ack='';this.refreshHost()}
   else if(d.kind==='report'&&this.flying.has(d.picture)){
    const elapsed=now()-this.flying.get(d.picture);
    if(elapsed>Math.max(280,(this.link.ping||0)+200))this.lastBusy=now();
    this.flying.delete(d.picture);
    if(d.picture===this.uploaded)this.ack=d.picture
   }
   else if(d.kind==='status'&&Object.hasOwn(label,d.state)&&this.mode==='player'&&!this.hide){
    this.lastPeer=now();this.status(label[d.state])
   }
   return
  }
  if(d.kind==='media'){
   const t=now(),estimate=((this.link.ping||0)+(Number.isFinite(d.latency)?d.latency:0))*.5;
   if(!this.follow.receive(d,t,this.clock.at(t),estimate))return;
   this.clearImage();this.mode='player';
   if(this.skipped===d.id)return;
   if(this.opened!==d.id){
    if(t<this.openAfter)return;
    this.openAfter=t+1550;this.opened=d.id;this.skipped=null;this.recent=null;
    this.status('正在跟随房主');this.report('open');
    const {id,live,room,bvid,aid,cid,ep}=d;
    this.call('open',{id,live,room,bvid,aid,cid,ep,ms:project(this.follow.ref,t)});
   }else if(this.recent&&t-this.recent.at<250)this.followNow(this.recent,t);
   return
  }
  if(!['hidden','browse','loading','unavailable'].includes(d.kind))return;
  if(d.kind==='loading'&&this.mode==='player'&&this.opened)return;
  const changed=this.mode!==d.kind;
  if(d.kind==='browse'&&this.shown&&d.picture===this.shown)this.lastImage=now();
  this.mode=d.kind;
  if(d.kind!=='browse'||changed)this.clearImage();
  if(this.opened||this.surface){this.opened=null;this.call('browse')}
  this.skipped=null;this.recent=null;this.follow.reset();
  this.status(d.kind==='browse'?'跟随房主浏览':d.kind==='hidden'?'房主已暂停共享':d.kind==='loading'?'房主正在打开视频':'该内容暂不支持同步')
 }
 upload(value){
  const ws=this.link.ws;
  if(!this.host||this.mode!=='browse'||this.hide||this.protected||ws?.readyState!==1)return;
  if(ws.bufferedAmount>8192){this.lastBusy=now();return}
  const data=atob(value);
  if(data.length>116*1024)return;
  const out=new Uint8Array(17+data.length);
  out[0]=87;out.set(this.bytes,1);
  for(let i=0;i<data.length;i++)out[17+i]=data.charCodeAt(i);
  const mark=pictureId(out);
  if(this.uploaded===mark&&this.ack===mark)return;
  this.uploaded=mark;this.ack='';
  if(this.flying.size>=12)this.flying.delete(this.flying.keys().next().value);
  this.flying.set(mark,now());ws.send(out)
 }
 clearImage(){
  if(this.url){URL.revokeObjectURL(this.url);this.url=null}
  this.shown='';this.image.onload=null;this.image.hidden=true;this.image.removeAttribute('src');this.spinner.hidden=false;this.lastImage=0
 }
 frame(buf){
  if(!this.active||this.host||this.local||this.mode!=='browse'||buf.byteLength<22||buf.byteLength>116*1024+17)return;
  const bytes=new Uint8Array(buf);
  if(this.bytes.some((v,i)=>bytes[i+1]!==v)||bytes[17]!==255||bytes[18]!==216)return;
  const url=URL.createObjectURL(new Blob([bytes.subarray(17)],{type:'image/jpeg'}));
  const old=this.url;this.url=url;
  this.image.onload=()=>{
   if(this.url!==url||!this.active)return;
   this.shown=pictureId(bytes);
   this.data('report',{picture:this.shown})
  };
  this.image.src=url;this.image.hidden=false;this.spinner.hidden=true;
  if(old)URL.revokeObjectURL(old);
  this.status('跟随房主浏览');this.lastImage=now()
 }
}
