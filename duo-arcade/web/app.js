import {Cinema} from './cinema.js';
import {arrange} from './games/flash/arrange.js';
import {mountStudio} from './studio.js';
import {recorded} from './album.js';
import {now,native,id,esc,key,read,store,icon as I} from './platform.js';
import {catalog as games} from './catalog.js';
import {Link} from './relay.js';
import {Session,practiceRoom,practiceSlot} from './runtime.js';
import {listenLevels,volume} from './calls/volume.js';
import {Phone} from './calls/phone.js';
import {SoundDesk} from './sound.js';
import {record,trophies} from './progress.js';
import * as ui from './views.js';
const createSelf=()=>{
 const v=read('self');if(v&&/^[0-9a-f]{32}$/.test(v.key))return v;
 const n=crypto.getRandomValues(new Uint8Array(1))[0],avatar=n%8;
 const user={avatar,name:['青柠小狐','蜜糖兔','团子熊猫','麦芽小狗','枫叶阿狸','雪山白狼','星夜猫头鹰','草莓奶猫'][avatar],key:key()};
 store('self',user);return user
};
const self=createSelf(),prefs=read('prefs',{music:true,sfx:true,haptic:true,reduce:matchMedia('(prefers-reduced-motion:reduce)').matches,fps30:false,quality:'auto'});
let s={self,prefs,net:'idle',ping:null,room:null,page:'home',focus:ui.featureChoices()[0],cat:'all',fav:read('favorites',[]).filter(k=>Object.hasOwn(games,k)),detail:null,code:read('room')};
let session=null,dialog=null,scroll=0,hidden=false,turn=false,offlineLeave=false,attempting=false;
const desk=new SoundDesk();
desk.set(prefs.music,prefs.sfx);desk.recordings(recorded);desk.gameVolume(volume('game'));
const pages=id('pages'),overlays=id('overlays'),toast=id('toast');
let toastTimer,emoteTimer,delayedEnd;
function buzz(ms){if(prefs.haptic&&native)try{native.buzz(Math.min(72,Math.max(2,Math.round(ms))))}catch{}}
function notice(text){
 clearTimeout(toastTimer);toast.textContent=text;toast.classList.add('on');toastTimer=setTimeout(()=>toast.classList.remove('on'),2750);
}
function saveCode(code){s.code=code;store('room',code)}
function clearDialog(){
 if(native&&(dialog?.kind==='picture'||dialog?.kind==='arrange'&&!session))native.landscape(false);
 overlays.innerHTML='';dialog=null;
 if(session)session.hold(false)
}
function closeDialog(){
 if(dialog?.kind==='end')return;
 if(dialog?.kind==='error')return leaveRoom();
 clearDialog();
}
function modal(kind,arg){
 if(session)session.hold(true);
 dialog={kind,arg};
 overlays.innerHTML=ui.dialog(s,kind,arg);
 if(kind==='join')id('code')?.focus();
}
function setMusic(){desk.set(prefs.music,prefs.sfx);store('prefs',prefs)}
let fullGame=false;
function resize(){
 const stage=id('stage'),game=stage&&games[s.room?.game];
 const edge=!!game?.flash;
 if(edge!==fullGame){
   fullGame=edge;
   native?.edgeToEdge?.(edge)
 }
 if(!stage){dialog?.resize?.();return}
 const land=stage.classList.contains('land');
 // Measure the root itself after the Android WebView drops its native padding.
 let w=pages.clientWidth||innerWidth,h=pages.clientHeight||innerHeight;
 turn=land&&h>w;
 if(turn)[w,h]=[h,w];
 stage.classList.toggle('turned',turn);
 stage.classList.toggle('edgeplay',edge);
 if(land&&game?.adaptive){
   stage.style.setProperty('--aw',w+'px');
   stage.style.setProperty('--ah',h+'px');
   let safe;
   if(edge){
     const css=getComputedStyle(stage);
     const get=k=>Math.max(0,Number(window.duoSafeInsets?.[k])||0,parseFloat(css.getPropertyValue('--cutout-'+k))||0);
     const left=get('left'),top=get('top'),right=get('right'),bottom=get('bottom');
     // On browsers locked in portrait we turn clockwise. The physical top
     // edge is then the logical left edge, and the right edge becomes top.
     safe=turn?{left:top,top:right,right:bottom,bottom:left}:{left,top,right,bottom};
     for(const k of ['left','right','top'])stage.style.setProperty('--button-'+k,safe[k]+'px');
     stage.style.setProperty('--game-button',Math.max(30,Math.min(48,h*.118))+'px')
   }
   session?.fit(w,h,safe);dialog?.resize?.();return
 }
 const f=land?Math.min(w/1280,h/720):Math.min(w/720,Math.max(120,h-94)/1000);
 stage.style.setProperty('--aw',Math.round((land?1280:720)*f)+'px');
 stage.style.setProperty('--ah',Math.round((land?720:1000)*f)+'px');
}
window.addEventListener('resize',resize);
window.addEventListener('duoInsets',resize);
if(window.ResizeObserver)new ResizeObserver(resize).observe(pages);
let unmountStudio;
function goto(page,keep=false){
 if(unmountStudio){unmountStudio();unmountStudio=null}
 if(s.page==='home'&&pages.firstChild)scroll=pages.firstChild.scrollTop||0;
 clearDialog();s.page=page;
 pages.classList.toggle('playing',page==='play');
 const g=games[s.room?.game];
 if(native)native.landscape(page==='play'&&!!g?.landscape);
 pages.innerHTML=ui[page](s);
 if(page==='home'&&(keep||scroll))pages.firstChild.scrollTop=scroll;
 if(page!=='play')desk.scene('menu');
 if(page==='studio')unmountStudio=mountStudio(desk,notice);
 resize()
}
function refreshPause(){
 const r=s.room,p=id('pause');
 if(!p||!r)return;
 const offline=!r.solo&&s.net!=='online';
 const on=r.paused||offline;
 if(p.hidden===!on&&p.dataset.why===(offline?'self':'peer'))return;
 p.hidden=!on;p.dataset.why=offline?'self':'peer';
 if(!on)p.innerHTML="";
 if(on){
   session?.release();p.innerHTML='<h2>'+(offline?'正在重新连接':'等待伙伴回来')+'</h2><small>对局已暂停，最多保留 90 秒</small>'+ui.button('quit','退出对局','button');
 }
}
function signal(life,ping){
 if(life==='offline'){phone.finish('通话已断开');cinema.clock.reset();if(!cinema.local&&(cinema.sid||cinema.offered))cinema.end()}
 s.net=life;s.ping=ping;
 document.querySelectorAll('[data-net]').forEach(n=>{n.innerHTML=ui.linkText(s)});
 if(s.page==='play')refreshPause()
}
function emote(text){
 if(!id('reaction'))return notice(text);
 clearTimeout(emoteTimer);const r=id('reaction');
 r.innerHTML='<strong>'+esc(text)+'</strong>';r.hidden=false;emoteTimer=setTimeout(()=>r.hidden=true,2600)
}
function closeRunner(){
 clearTimeout(delayedEnd);session?.close();session=null;turn=false;
}
function activate(room){
 const g=games[room.game];
 if(!g)return notice('请更新应用后再进入');
 s.nextRoom=null;s.dispatch=false;closeRunner();s.room=room;
 goto('play');
 session=new Session(g,room,{sound:desk,prefs,buzz,turn:()=>turn,ping:()=>s.ping,
   calling:()=>phone.ready,pressured:()=>link.pressured,binary:b=>link.media(b),pending:()=>link.ws?.bufferedAmount??Infinity,
   act:a=>link.send('i',a),frozen:()=>!room.solo&&s.net!=='online',
   notice,count:c=>{
     const el=id('count');if(!el)return;
     el.hidden=c<0;el.innerHTML=c<0?'':'<b>'+(c||'GO')+'</b><small>'+esc(g.name)+' · '+(g.flash?(room.seat===room.host?1:2):room.seat+1)+' 号位</small>'
   },
   result:outcome=>{
     s.room.outcome=outcome;s.prize=record(g,s.room,room.solo,session.lastTick);
     const won=outcome.winner===room.seat||outcome.winner==='both';
     desk.play(won?'win':outcome.winner==='draw'?'bell':'lose');
     buzz(won?43:19);
     clearTimeout(delayedEnd);
     delayedEnd=setTimeout(()=>{if(session?.finished)modal('end')},510)
   },
   crash:()=>{modal('error')}
 });
 session.start(id('board'));if(g.adaptive)resize();refreshPause();
}
function leaveRoom(){
 const r=s.room;
 if(r&&!r.solo||s.code){
   if(link.hello)link.send('leave');
   else if(s.code){offlineLeave=true;store('leave',s.code)}
 }
 goodbye()
}
function goodbye(){
 phone.finish();
 s.nextRoom=null;s.dispatch=false;closeRunner();s.room=null;saveCode(null);clearDialog();goto('home')
}
// If a peer gets ready between pointerdown and pointerup, replacing the
// button would swallow the tap. Keep both the button and scroller mounted.
function refreshSeats(previous,current){
 if(s.page!=='lobby'||previous?.phase!=='lobby'||
    ['code','seat','game','round','host','save','restore'].some(k=>previous[k]!==current[k]))return false;
 const view=document.createElement('template');
 view.innerHTML=ui.lobby(s);
 for(const sel of ['.lineup','.statusline','.cw-entry','.cinema-entry']){
   const old=pages.querySelector(sel),fresh=view.content.querySelector(sel);
   if(!old||!fresh)return false;
   if(old.innerHTML!==fresh.innerHTML)old.replaceWith(fresh)
 }
 const action='[data-action="ready"]';
 const label=pages.querySelector(action)?.lastChild,updated=view.content.querySelector(action)?.lastChild;
 if(!label||label.nodeType!==3||!updated)return false;
 if(label.nodeValue!==updated.nodeValue)label.nodeValue=updated.nodeValue;
 return true
}
function frame(m){
 if(m.t==='cinema'){cinema.event(m);return}
 if(!cinema.local&&(m.t==='left'||m.t==='replace'||m.t==='room'&&m.phase!=='lobby'))cinema.end();
 if(m.t==='call'){phone.event(m);return}
 if(m.t==='hello'){
   if(read('leave')){offlineLeave=true;link.send('join',{code:read('leave'),resume:true});return}
   if(s.code&&!s.room?.solo){attempting=true;link.send('join',{code:s.code,resume:true})}
   return
 }
 if(m.t==='err'){
   if(offlineLeave){store('leave',null);offlineLeave=false;return}
   if(attempting&&['expired','missing','full'].includes(m.code)){saveCode(null);attempting=false;if(s.room)goodbye();return notice('上次房间已结束')}
   if(m.code==='occupied'&&m.room){saveCode(m.room);link.send('join',{resume:true,code:m.room});return}
   if(m.code==='occupied'&&s.code)modal('resume');
   if(m.code==='version')modal('error');
   return notice(m.text)
 }
 if(m.t==='replace'){if(!s.room?.solo)goodbye();return notice('此房间已在另一处恢复')}
 if(m.t==='left'){
   if(offlineLeave){offlineLeave=false;store('leave',null);return}
   if(s.room&&!s.room.solo)goodbye();return
 }
 if(m.t==='emote'){if(!s.room||s.room.solo)return;emote((m.seat===s.room.seat?'我':s.room.players[m.seat]?.name)+' · '+ui.emotions[m.id]);return}
 if(m.t==='snap'){if(session&&!session.solo)session.snap(m);return}
 if((m.t==='pad'||m.t==='refresh')&&session&&!session.solo&&session.room.round===m.round){session.fx.mem.netInput?.(m);return}
 if(m.t!=='room')return;
 if(offlineLeave){link.send('leave');return}
 if(s.room?.solo){link.send('leave');return}
 const r=s.room;
 attempting=false;
 saveCode(m.code);phone.sync(m);
 if(m.phase==='lobby'){
   const wasMatch=s.page==='play';
   if(wasMatch&&session?.finished&&r?.outcome&&!s.dispatch){
     // A peer may leave the table without dismissing this player's results.
     s.nextRoom=m;
     if(dialog?.kind==='end')overlays.innerHTML=ui.dialog(s,'end');
     return
   }
   s.dispatch=false;s.nextRoom=null;
   closeRunner();s.room=m;
   if(refreshSeats(r,m))return;
   if(wasMatch&&m.players.some(x=>!x))notice('伙伴已离开，房间仍可使用');
   if(!r||wasMatch||s.page==='lobby'||m.game!==r.game||m.round!==r.round||r.phase!=='lobby'||m.players[m.seat]?.ready!==r.players[m.seat]?.ready)goto('lobby');
   else if(s.page==='home'&&r.players.filter(Boolean).length<m.players.filter(Boolean).length){notice('好友已加入房间');desk.play('bell')}
   return
 }
 if(!r||r.round!==m.round||!session||session.g.id!==m.game)activate(m);
 else{
   if(r.outcome)m.outcome=r.outcome;
   session.update(m);s.room=m;
   if(m.phase==='end'&&dialog?.kind==='end')overlays.innerHTML=ui.dialog(s,'end');
   refreshPause()
 }
}
const link=new Link(self,{frame,signal,clock:(...args)=>cinema.clock.probe(...args),
 dualVideo:()=>session?.g.flash&&phone.ready&&(phone.s.camera||phone.s.peer.video),
 media:b=>{
 if(new Uint8Array(b)[0]===87)cinema.frame(b);
 else if(new Uint8Array(b)[0]===67)phone.receive(b);
 else session?.fx.mem.downlink?.receive(b)
}});
const phone=new Phone(link,()=>s.room,notice,on=>{
 if(on==='ring'){desk.play('bell');buzz(32);return}
 if(!on)link.resetMedia()
});
const cinema=new Cinema(link,()=>s.room,phone,notice,handle,on=>{
 if(on){clearDialog();desk.suspend()}else if(!hidden)desk.resume()
});
listenLevels((k,value)=>{
 if(k==='call')phone.playback();
 else {desk.gameVolume(value);session?.fx.mem.movie?.volume?.(value)}
});
function transmit(k,data){
 if(!link.hello){if(!link.ws||link.blocked)link.connect(true);notice('联机尚未连接，可先进入单人练习');return false}
 if(!link.send(k,data)){notice('正在重新连接');return false}
 return true;
}
function startPractice(k,h=0,restore=false){
 const g=games[k];
 if(!g)return;
 if(s.code&&!s.room?.solo)return notice('正在恢复联机房间');
 if(s.room&&!s.room.solo)return notice('请先退出好友房间');
 if(restore)h=read('seat_'+k,0);
 else store('seat_'+k,h);
 activate(practiceRoom(g,self,restore,h))
}
function handle(a,arg){
 const r=s.room;
 if(!['close','avatar','toggle'].includes(a))desk.play('tap');
 switch(a){
 case 'cinema':clearDialog();cinema.intro();break;
 case 'call':clearDialog();phone.open();break;
 case 'home':if(session)return modal('leave');goto('home');break;
 case 'friends':if(r)goto('lobby');else goto('friends');break;
 case 'studio':goto('studio');break;
 case 'me':goto('my');break;
 case 'focus':s.focus=arg;goto('home',true);break;
 case 'cat':s.cat=arg;goto('home',true);break;
 case 'favorite':
   s.fav=s.fav.includes(arg)?s.fav.filter(k=>k!==arg):[arg,...s.fav];
   buzz(10);store('favorites',s.fav);goto(s.page,true);break;
 case 'detail':s.detail=arg;goto('detail');break;
 case 'table':if(s.nextRoom){s.dispatch=true;frame(s.nextRoom)}break;
 case 'chooseNew':
   if(session&&r.phase==='end'){transmit('choose',{game:r.game});closeRunner();r.phase='lobby';r.outcome=null}
   s.cat='all';goto('home');pages.firstChild.scrollTop=0;break;
 case 'choose':if(transmit('choose',{game:arg}))goto('lobby');break;
 case 'create':transmit('create',{game:arg});break;
 case 'picture':if(s.page==='detail'){modal('picture',arg);if(native&&games[s.detail].landscape)native.landscape(true)}break;
 case 'arrange':
   if((session?.g.id||s.detail)!=='blade')return;
   modal('arrange');
   dialog.resize=arrange(id('bladeArrange'),prefs.bladeKeys,session,value=>{
    if(!store('prefs',{...prefs,bladeKeys:value}))return notice('设备空间不足，未能保存');
    prefs.bladeKeys=value;
    clearDialog();notice(value?'按键位置已保存':'已使用默认布局')
   });
   if(!session)native?.landscape(true);
   break;
 case 'myths':modal('myths',arg);break;
 case 'photo':if(dialog?.kind==='picture')modal('picture',(+dialog.arg+Number(arg)+3)%3);break;
 case 'profile':if(r)return notice('结束房间后可以修改昵称和头像');modal('profile');break;
 case 'avatar':{
   const f=id('profile-form');if(!f)return;
   const mask=trophies().find(q=>q.id===+arg)
   if(mask&&!mask.open){
     id('avatar-hint').textContent=mask.name+' · '+mask.hint;
     return
   }
   id('avatar-hint').textContent=mask?mask.name+' · 已解锁':'基础头像';
   f.dataset.avatar=arg;
   document.querySelectorAll('.pick').forEach(b=>b.classList.toggle('chosen',b.dataset.action==='avatar/'+arg));
   break
 }
 case 'quality':{
   if(!['low','auto','high'].includes(arg)||prefs.quality===arg)return;
   prefs.quality=arg;store('prefs',prefs);
   const sheet=overlays.querySelector('.sheet'),top=sheet?.scrollTop||0;
   overlays.innerHTML=ui.dialog(s,'settings');
   overlays.querySelector('.sheet').scrollTop=top;desk.play('tap');buzz(9);break
 }
 case 'toggle':prefs[arg]=!prefs[arg];setMusic();document.querySelector('[data-action="toggle/'+arg+'"]')?.classList.toggle('on',prefs[arg]);if(arg==='haptic')buzz(15);if(arg==='sfx')desk.play('bell');break;
 case 'join':case 'settings':case 'how':case 'badge':case 'practice':case 'menu':case 'emotes':
   if(a==='emotes'&&r?.solo)return notice('快捷语可在双人联机时使用');
   if(a==='menu'&&session?.finished)return;
   modal(a,arg);break;
 case 'close':closeDialog();break;
 case 'soloResume':startPractice(arg,0,true);break;
 case 'solo0':case 'solo1':startPractice(arg,a==='solo1'?1:0);break;
 case 'copy':
   if(!r)return;
   if(native){native.copy(r.code);notice('房间码已复制')}
   else if(navigator.clipboard)navigator.clipboard.writeText(r.code).then(()=>notice('房间码已复制')).catch(()=>notice('房间码 '+r.code));
   else notice('房间码 '+r.code);
   break;
 case 'ready':if(r)transmit('ready',{on:!r.players[r.seat].ready});break;
 case 'saveMode':if(r.restore)modal('overwrite');else transmit('mode',{restore:true});break;
 case 'resetSave':clearDialog();transmit('mode',{restore:false});break;
 case 'say':closeDialog();transmit('emote',{id:+arg});break;
 case 'quit':modal('leave');break;
 case 'leave':leaveRoom();break;
 case 'again':if(r?.solo)startPractice(r.game,r.seat,!!practiceSlot(games[r.game]));else transmit('again',{on:!r.players[r.seat]?.ready});break;
 case 'appExit':leaveRoom();native?.exit();break;
 case 'resume':clearDialog();link.reconnect();break;
 case 'escape':leaveRoom();break;
 }
}
function back(){
 if(phone.s&&!phone.s.mini){phone.action('close');return}
 if(cinema.back())return;
 if(dialog)return closeDialog();
 if(session){if(session.finished)modal('end');else if(session.g.back?.(session.fx))return;else modal('menu');return}
 if(s.page==='studio')return goto('my');
 if(s.page!=='home')return goto('home');
 if(s.room)return goto('lobby');
 if(native)modal('exit')
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-action]');
 if(a){e.preventDefault();const [action,arg]=a.dataset.action.split('/');handle(action,arg)}
 else if(e.target.id==='scrim')closeDialog()
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='enter'){
   const code=id('code').value.trim().match(/(?:^|\D)([1-9][0-9]{5})(?:\D|$)/)?.[1];
   if(!code)return notice('请输入 6 位房间码');
   transmit('join',{code});
 }else if(e.target.id==='profile-form'){
   const name=Array.from(id('name').value.normalize('NFC').replace(/[^\p{L}\p{N}_. -]/gu,'').trim()).slice(0,10).join('');
   if(!name)return notice('请输入中文、字母或数字昵称');
   if(s.room)return notice('请先退出房间');
   self.name=name;self.avatar=+(e.target.dataset.avatar??self.avatar);
   store('self',self);link.reconnect();goto('my');notice('资料已更新')
 }
});
let swipe=null;
document.addEventListener('pointerdown',e=>{
 if(!hidden&&!cinema.active)desk.unlock();
 const b=e.target.closest('.spotbtn,#lightbox');swipe=b?{x:e.clientX,y:e.clientY,at:now(),el:b}:null
},{capture:true,passive:true});
document.addEventListener('pointerup',e=>{
 if(swipe&&swipe.el.id==='lightbox'&&dialog?.kind==='picture'&&Math.abs(e.clientX-swipe.x)>42&&Math.abs(e.clientY-swipe.y)<77){
   handle('photo',e.clientX<swipe.x?1:-1)
 }
 if(swipe&&Math.abs(e.clientX-swipe.x)>50&&Math.abs(e.clientY-swipe.y)<38&&s.page==='home'){
  const list=ui.featureChoices(),pos=list.indexOf(s.focus);
  s.focus=list[(pos+(e.clientX<swipe.x?1:-1)+list.length)%list.length];goto('home',true)
 }
 swipe=null
},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='GoBack'){e.preventDefault();back()}});
function visibility(on){
 if(hidden===!!on)return;hidden=!!on;
 if(hidden){if(!cinema.local)cinema.end('',true);phone.finish('',true)}
 session?.visibility(hidden);
 if(hidden||cinema.active)desk.suspend();else desk.resume();
 link.visibility(hidden,!!s.room&&!s.room.solo);
 if(!on){resize();if(native&&!cinema.active)native.landscape(!!session?.g?.landscape||dialog?.kind==='arrange'||dialog?.kind==='picture'&&!!games[s.detail]?.landscape)}
}
document.addEventListener('visibilitychange',()=>{if(cinema.active||document.hidden&&native?.capturePrompt?.())return;visibility(document.hidden)});
window.addEventListener('pagehide',()=>visibility(true));
window.addEventListener('pageshow',()=>visibility(false));
window.duoVisibility=visibility;
window.duoBack=back;
goto('home',false);link.connect();
if(typeof __PLAY_HOST__==='undefined')window.arcadeQA={cinema,get phone(){return phone},get session(){return session},get room(){return s.room},get game(){return session?.g},get page(){return s.page},link,frame,handle,visibility,startPractice,go:goto};
