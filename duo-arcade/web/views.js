import {icon as I,esc as E,logo} from './platform.js';
import {studioCard} from './studio.js';
export {studio} from './studio.js';
import {life,badges,trophies} from './progress.js';
import {catalog as games} from './catalog.js';
import {practiceSlot} from './runtime.js';
const files={
 one:['hockey','orbit','drift','tanks','bastion','counter'],
 two:['links','crates','fleet','realm','pairs','beat'],
 flight:['kitchen','sky']
};
const url={};
for(const [file,ids] of Object.entries(files))ids.forEach((id,i)=>{
 url[id]=ids.length===2?'url(art/'+file+'.png) 50% '+i*100+'% / 100% 200%':'url(art/'+file+'.png) '+(i%2*100)+'% '+(Math.floor(i/2)*50)+'% / 200% 300%';
});
for(const name of ['isles','lantern','rift'])url[name]='url(art/'+name+'.png) center / cover';
url.conquest='url(art/conquest/cover.webp) center 73% / cover';
for(const name of ['blade','ice'])url[name]='url(previews/'+name+'-0.webp) center / cover';
const heroes=['blade','ice','conquest','isles','lantern','rift','kitchen','sky'];
const order=['blade','ice','conquest','lantern','rift','isles','kitchen','sky','bastion','drift','hockey','beat','crates','orbit','counter','tanks','fleet','pairs','realm','links'];
const categories=[['all','全部'],['coop','合作'],['versus','对战'],['story','冒险'],['fav','收藏']];
const story=['blade','ice','conquest','lantern','rift','isles'];
export const emotions=['出发吧','等等我','到我这里','需要支援','你来试试','准备合击','漂亮！','再来一局'];
export function img(game,tag='art'){const wide=heroes.includes(game);return '<span aria-hidden="true" class="'+tag+(wide?' wide':'')+'"><i style="background:'+url[game]+'"></i></span>'}
export const portrait=(i,size=45)=>'<img class="avatar" width="'+size+'" height="'+size+'" src="portraits/'+(i>7&&i<20?i+'.webp':i+'.svg')+'" alt="">';
export const button=(action,label,cls='',extra='')=>'<button data-action="'+action+'" class="'+cls+'" '+extra+'>'+label+'</button>';
const actionIcon=(a,icon,name,size=22,cls='')=>button(a,I(icon,size),'round '+cls,'aria-label="'+name+'"');
const fav=(s,g)=>button('favorite/'+g,I('heart',19,s.fav.includes(g)),'fav '+(s.fav.includes(g)?'on':''),'aria-label="收藏"');
const kind=g=>I(g.coop?'people':'swords',14)+(g.coop?'合作':'对战');
const one=(value,label)=>'<div><strong>'+value+'</strong><span>'+label+'</span></div>';
const info=g=>'<div class="facts"><span>'+kind(g)+'</span><span>'+I('time',15)+E(g.duration)+'</span><span>'+I('pad',16)+(g.landscape?'横屏':'竖屏')+'</span></div>';
export function filter(s){
 return order.filter(k=>games[k]&&(s.cat==='all'||s.cat==='fav'&&s.fav.includes(k)||s.cat==='coop'&&games[k].coop||s.cat==='versus'&&!games[k].coop||s.cat==='story'&&story.includes(k)))
}
export const linkText=s=>s.net==='online'?'<i class="dot ok"></i>'+(s.ping==null?'已连接':s.ping+' ms'):s.net==='connecting'?'<i class="dot pending"></i>连接中':'<i class="dot"></i>离线';
function top(s,title,back,action){
 return '<header>'+(back?actionIcon(back,'back','返回'):logo)+'<h1>'+title+'</h1>'+(action||'')+'</header>'
}
function nav(s){
 const a=s.room&&!s.room.solo;
 return '<nav>'+[['home','game','大厅'],['friends','people',a?'房间 '+s.room.code:'好友房间'],['me','me','我的']].map(([k,ic,name])=>{
   const current=s.page===k||k==='me'&&s.page==='my'||k==='friends'&&s.page==='lobby';
   return button(k,I(ic,24)+'<span>'+name+'</span>',(current?'current ':'')+(a&&k==='friends'?'present':''))
 }).join('')+'</nav>'
}
const strings={blade:'踏入古希腊，背靠背击退妖兽',ice:'打碎冰墙，抢在怪物前收齐水果',conquest:'各领一军，合围敌城',rift:'穿越镜面，相逢在时间尽头',isles:'扬帆远航，找回三颗海心',lantern:'提一盏灯，走进八章和风物语',kitchen:'开着餐车，巡游八家风味小店',sky:'双翼共振，突破浮空要塞'};
const features={blade:'横版共斗',ice:'像素迷宫',conquest:'双人战役',rift:'双人闯关',lantern:'像素物语',isles:'海岛冒险',kitchen:'餐车巡游',sky:'飞行射击'};
function spotlight(s){
 const matches=heroes.filter(k=>games[k]);const slot=Math.max(0,matches.indexOf(s.focus)),k=matches[slot],g=games[k];
 return '<section class="spot" id="spot">'+button('detail/'+k,img(k)+'<div class="shading"></div><div class="caption"><b>'+I('star',14,true)+features[k]+'</b><h2>'+g.name+'</h2><p>'+strings[k]+'</p><span class="smallplay">'+I('play',15,true)+'进入游戏</span></div>','spotbtn')+'<div class="pips">'+matches.map((i,j)=>button('focus/'+i,'<i></i>',slot===j?'lit':'','aria-label="'+games[i].name+'"')).join('')+'</div></section>'
}
export const featureChoices=()=>heroes.filter(k=>games[k]);
export function home(s){
 const filtered=filter(s);
 const actions=button(s.room?'friends':'join',I(s.room?'people':'join',18)+(s.room?'回到房间':'加入房间'),'button mini')+button('me',portrait(s.self.avatar,37),'avbtn','aria-label="我的资料"');
 const title=top(s,'智齿组合',null,actions);
 const tabs='<div class="tabs">'+categories.map(([a,b])=>button('cat/'+a,b,s.cat===a?'on':'')).join('')+'</div>';
 return '<main class="scroll">'+title+spotlight(s)+'<div class="collection"><h2>游戏库 <small>'+filtered.length+'</small></h2><div class="signal" data-net>'+linkText(s)+'</div></div>'+tabs+
 (filtered.length?'<div class="grid">'+filtered.map(k=>{
   const g=games[k];
   return '<article>'+button('detail/'+k,img(k)+'<span class="tint"></span><span class="cardmode '+(g.coop?'co':'vs')+'">'+kind(g)+'</span><div class="meta"><h3>'+g.name+'</h3><small>'+g.genre+'<em></em>'+g.duration+'</small></div>','tile')+fav(s,k)+'</article>'
 }).join('')+'</div>':'<p class="empty">'+I('heart',37)+'<br>点游戏封面上的心形收藏</p>')+'</main>'+nav(s);
}
const how=g=>'<ol class="how">'+g.rules.map(v=>'<li>'+E(v)+'</li>').join('')+'</ol>';
const stills=(g,n)=>'<img width="'+(g.landscape?1280:720)+'" height="'+(g.landscape?720:1000)+'" src="previews/'+g.id+'-'+n+'.webp" alt="'+g.name+' · 游戏画面 '+(n+1)+'" decoding="sync" draggable="false">'
const screenshots=g=>'<div class="rowtitle"><h3>游戏画面</h3><small>点按放大</small></div><div class="snaprow '+(g.landscape?'along':'')+'">'+[0,1,2].map(n=>button('picture/'+n,stills(g,n),'framethumb')).join('')+'</div>'
export function detail(s){
 const g=games[s.detail],saved=practiceSlot(g),rs=life().games[g.id];
 return '<main class="scroll detail"><div class="wall">'+img(g.id)+'<div class="coverfade"></div>'+actionIcon('home','back','返回',24,'backfloat')+fav(s,g.id)+'</div><section class="intro"><h1>'+g.name+'</h1><p>'+g.tagline+'</p>'+info(g)+'</section>'+screenshots(g)+'<div class="rowtitle"><h3>怎么玩</h3>'+(rs?'<span class="muted">已玩 '+rs.count+' 局</span>':'')+'</div>'+how(g)+(g.save?'<div class="note">'+I('save',19)+'<span>联机进度跟随房主。练习进度另存于本机。</span></div>':'')+'</main><div class="actions">'+
 (s.room?button('choose/'+g.id,I('check')+'换成这款游戏','button primary'):button('practice/'+g.id,I('game',20)+(saved?'继续练习':'单人练习'),'button')+button('create/'+g.id,I('people',20)+'创建双人房','button primary'))+
 '</div>'
}
export const tabsHtml=(s)=>nav(s);
export function friends(s){
 const first=games[s.focus]||games[filter({...s,cat:'all'})[0]];
 return '<main class="scroll">'+top(s,'好友房间',null,'<span class="signal" data-net>'+linkText(s)+'</span>')+
 '<div class="illustrated"><span class="doodles">'+I('star',25,true)+I('plus',19)+I('star',16,true)+'</span>'+portrait(0,82)+portrait(1,82)+'</div><h2 class="center">和朋友一起玩</h2><p class="muted center">用 6 位房间码相遇，玩完还能留在房里换游戏</p><div class="panel"><h3>我有房间码</h3>'+joinField()+'</div>'+
 '<div class="panel"><h3>邀请朋友</h3><p class="muted">选一款游戏，创房后把房间码发给好友。</p>'+button('chooseNew','选择游戏'+I('arrow',19),'button full')+'</div></main>'+nav(s)
}
export function joinField(){
 return '<form id="enter"><label for="code" class="hidden">房间码</label><input class="field code" maxlength="56" type="text" id="code" placeholder="输入 6 位房间码" inputmode="numeric" autocomplete="off"><button type="submit" class="button primary full">加入房间 '+I('arrow',18)+'</button></form>'
}
export function lobby(s){
 const r=s.room,g=games[r.game],me=r.players[r.seat],together=r.players.every(x=>x?.online);
 const cards=r.players.map((p,i)=>'<div class="player '+(p?'':'absent')+'">'+
 (p?portrait(p.avatar,75):'<div class="circle">'+I('plus',32)+'</div>')+'<b>'+(p?E(p.name)+(i===r.seat?' · 我':''):'等待好友')+'</b><small class="'+(p?.ready?'ready':'')+'">'+
 (p?(!p.online?'重连中':p.ready?'已准备':i===r.host?'房主':'已加入'):'分享房间码邀请')+'</small></div>').join('');
 return '<main class="scroll">'+top(s,'双人房','home','<span class="signal" data-net>'+linkText(s)+'</span>')+
 '<div class="room-code">'+button('copy','<span>房间码</span><strong>'+r.code+'</strong>'+I('copy',20),'copycode')+'<small>点按复制，私发给好友</small></div>'+
 '<div class="lineup">'+cards+'<span class="pair">'+I(g.coop?'heart':'swords',22,true)+'</span></div>'+
 '<div class="panel roomcard">'+button('chooseNew',img(g.id,'thumb')+'<div><b>'+g.name+'</b><small>'+g.genre+' · '+g.duration+'</small></div><span>换游戏 '+I('right',16)+'</span>','change')+
 (g.save&&r.save?'<div class="checkpoint">'+I('save',18)+'<div><b>'+E(r.save)+'</b><small>'+(r.restore?'继续房主进度':'新开一局会替换此进度')+'</small></div>'+(r.seat===r.host?button('saveMode',r.restore?'新开':'继续','link'):'')+'</div>':'')+
 '<div class="glance">'+E(g.hint)+button('how','玩法','link')+'</div></div>'+
 '<div class="muted center statusline">'+(!together?'好友加入后，双方准备即可开始':me?.ready?'已准备，等待好友':'双方准备后自动开始')+'</div><div class="rowacts">'+button('quit','退出房间','button')+
 button('ready',I('check',20)+(me?.ready?'取消准备':'准备好了'),'button primary')+'</div></main>'+nav(s);
}
export function my(s){
 const d=life(),p=s.self;
 const pass=d.xp-d.base,delta=d.need-d.base;
 return '<main class="scroll">'+top(s,'我的游乐局',null,actionIcon('settings','settings','偏好设置'))+
 button('profile',portrait(p.avatar,77)+'<div><h2>'+E(p.name)+I('edit',16)+'</h2><p>等级 '+d.level+' · 星光 '+pass+' / '+delta+'</p><div class="strip"><b style="width:'+pass/delta*100+'%"></b></div></div>','profile')+
 '<div class="numbers">'+one(d.online||0,'联机局数')+one(d.coop||0,'合作通关')+one(d.duels||0,'对战胜利')+'</div>'+
 studioCard()+
 '<div class="rowtitle"><h3>旅程徽章</h3><small>'+d.badges.length+' / '+badges.length+'</small></div>'+
 '<div class="medals">'+badges.map(([a,b,c],j)=>button('badge/'+j,'<i>'+I(c,26)+'</i>'+a,d.badges.includes(j)?'lit':'')).join('')+'</div>'+
 '<div class="rowtitle"><h3>近期对局</h3></div>'+
 (d.history.length?'<div class="panel history">'+d.history.filter(x=>games[x.id]).slice(0,8).map(x=>button('detail/'+x.id,img(x.id,'thumb')+'<div><b>'+games[x.id].name+'</b><small>'+(x.practice?'单人练习':'双人联机')+' · '+(new Date(x.date).getMonth()+1)+' 月 '+new Date(x.date).getDate()+' 日</small></div><span class="'+(x.won?'win':'')+'">'+(x.won?'胜利':x.draw?'平局':'挑战结束')+'</span>','change')).join('')+'</div>':'<p class="empty small">完成第一局后，这里会留下战绩</p>')+
 '<p class="note">'+I('save',17)+'资料、徽章和房主身份保存在这台设备上。清除应用数据或卸载会丢失存档入口。</p></main>'+nav(s)
}
export function play(s){
 const g=games[s.room.game],wide=g.landscape;
 const net=s.room.solo?'练习':'<span data-net>'+linkText(s)+'</span>';
 const head=wide?'':'<div class="playhead">'+actionIcon('menu','dots','菜单')+'<b>'+g.name+'</b><small>'+net+'</small>'+actionIcon('emotes','chat','快捷语')+'</div>';
 return '<div id="stage" class="'+(wide?'land':'port')+'" style="--accent:'+g.accent+'">'+head+
 '<div id="arena"><canvas id="board"></canvas>'+(wide?actionIcon('menu','dots','菜单',23,'menu')+actionIcon('emotes','chat','快捷语',21,'emote'):'')+
 '<div id="count" hidden></div><div id="reaction" hidden></div><div id="pause" hidden></div></div>'+
 (wide?'':'<div class="footerhint">'+E(g.hint)+'</div>')+'</div>'
}
const checkSetting=(s,k,label)=>button('toggle/'+k,'<span>'+label+'</span><i></i>','toggle '+(s.prefs[k]?'on':''));
const tiers=[['low','流畅','标准分辨率，适合发热或卡顿时使用'],['auto','自适应','根据屏幕和运行速度调整清晰度'],['high','精细','提升绘制分辨率，耗电较高']];
const settings=s=>{
 const quality=s.prefs.quality||'auto';
 const toggle=checkSetting(s,'music','背景音乐')+checkSetting(s,'sfx','游戏音效')+checkSetting(s,'haptic','触感反馈')+checkSetting(s,'reduce','减少画面震动')+checkSetting(s,'fps30','节电模式 · 30 帧');
 return toggle+'<div class="gfx"><b>游戏清晰度</b><div>'+tiers.map(([k,n])=>button('quality/'+k,n,(k===quality?'active':''))).join('')+'</div><small>'+tiers.find(([k])=>k===quality)?.[2]+'</small></div>'
};
function avatarGrid(s){
 const gifts=trophies();
 const pick=(k,locked=false)=>button('avatar/'+k,portrait(k,49)+(locked?'<i>'+I('lock',14)+'</i>':''),'pick '+(s.self.avatar===k?'chosen ':'')+(locked?'locked':''),'aria-label="'+(k<8?'头像 '+(k+1):gifts[k-8].name)+'"')
 return '<div class="avatars base">'+Array.from({length:8},(_,k)=>pick(k)).join('')+'</div>'+
 '<div class="rowtitle"><h3>旅程伙伴</h3><small>'+gifts.filter(q=>q.open).length+' / 12</small></div>'+
 '<small id="avatar-hint" aria-live="polite">轻触头像查看解锁条件</small>'+
 '<div class="avatars gifts">'+gifts.map(x=>pick(x.id,!x.open)).join('')+'</div>'
}
function prizeText(p){
 const masks=trophies()
 const ids=p.unlocked||[]
 const badge=p.medals.map(j=>badges[j][0]).join('、')
 return '<div class="stars">'+I('star',16,true)+'星光 +'+p.xp+(p.newLevel?' · 升到 '+p.newLevel+' 级':p.best?' · 个人最佳':'')+'</div>'+
 (badge?'<div class="earned">解锁徽章 · '+badge+'</div>':'')+
 (ids.length?'<div class="earned buddies">'+ids.map(j=>portrait(j,31)).join('')+'<span>新伙伴 · '+ids.map(j=>masks[j-8].name).join('、')+'</span></div>':'')
}
export function dialog(s,kind,arg){
 const r=s.room,g=games[r?.game||s.detail||s.focus];
 let body='',title='',cls='',wide=s.page==='play'&&g?.landscape;
 const submit=(k,t)=>button(k,t,'button primary full');
 switch(kind){
 case 'picture':{
   const k=games[s.detail],n=Number(arg)
   return '<div id="lightbox" role="dialog" aria-label="'+k.name+'游戏画面">'+stills(k,n)+
   actionIcon('close','x','关闭画面',21,'imgclose')+
   '<div class="photonav">'+actionIcon('photo/-1','back','上一张',19)+'<span>'+(n+1)+' / 3</span>'+actionIcon('photo/1','arrow','下一张',19)+'</div></div>'
 }
 case 'join':title='加入好友房间';body=joinField();break;
 case 'settings':title='偏好设置';body=settings(s);break;
 case 'profile':title='编辑资料';
 body=avatarGrid(s)+'<form id="profile-form"><label for="name">游戏昵称</label><input type="text" id="name" class="field" autocapitalize="off" maxlength="15" placeholder="最多 10 个字" value="'+E(s.self.name)+'"><button type="submit" class="button primary full">保存</button></form>';break;
 case 'how':title=g.name;body=info(g)+how(g)+submit('close','知道了');break;
 case 'badge':{
   const [name,txt,ic]=badges[arg];title=name;body='<div class="medals big"><span class="'+(life().badges.includes(+arg)?'lit':'')+'"><i>'+I(ic,46)+'</i></span></div><p class="center">'+txt+'</p>'+submit('close','知道了');break;
 }
 case 'practice':{
   const m=games[arg];
   if(m.flash){title='原版单人模式';body='<p class="muted">单人使用 1P 手柄。和朋友一起玩，请返回并创建双人房。</p>'+submit('solo0/'+arg,'单人开始');break}
   title='单人练习';body='<p class="muted">练习搭档会操控另一个角色</p>'+
   (practiceSlot(m)?submit('soloResume/'+arg,'继续 · '+E(practiceSlot(m).label))+'<p class="muted">新开练习将替换上次进度</p>':'')+
   '<div class="pairbuttons">'+button('solo0/'+arg,'一号位','button')+button('solo1/'+arg,'二号位','button')+'</div>';break
 }
 case 'leave':title=r.solo?'退出练习？':'退出这个房间？';body='<p class="muted">'+(g.save?'当前进度将保留，下次可继续。':r.solo?'本局练习将结束。':'退出后本局结束，好友会回到等待房间。')+'</p>'+submit('leave','确定退出')+button('close','取消','button full');break;
 case 'overwrite':title='开始新冒险？';body='<p class="muted">双方准备并开始后，将覆盖房主在这款游戏中的旧进度。</p>'+submit('resetSave','改为新开')+button('close','取消','button full');break;
 case 'exit':title='离开智齿组合？';body=submit('appExit','退出应用')+button('close','取消','button full');break;
 case 'menu':
   title=g.name;
   body='<div class="menurow"><span>'+(r.solo?'练习已暂停':'房间 '+r.code+' · 联机仍在进行')+'</span>'+(r.solo?'':'<span data-net>'+linkText(s)+'</span>')+'</div>'+
    '<div class="menuactions">'+button('how',I('help',19)+'玩法','button')+button('settings',I('settings',19)+'设置','button')+button('quit',I('leave',19)+'退出','button')+'</div>'+submit('close','继续游戏');break;
 case 'emotes':title='快捷语';body='<div class="chatgrid">'+emotions.map((a,i)=>button('say/'+i,a,'button')).join('')+'</div>';break;
 case 'resume':title='回到上次的房间';body='<p class="muted">房间码 '+E(s.code)+'</p>'+submit('resume','重新连接')+button('escape','放弃重连','button full');break;
 case 'error':title='本局已中断';body='<p>画面加载失败。可以退回大厅后重试。</p>'+submit('leave','回到大厅');break;
 case 'end':{
   const outcome=r.outcome;if(!outcome)return '';
   const own=r.seat,won=outcome.winner==='both'||own===outcome.winner,score=outcome.score||[0,0];
   title=won?(g.coop?'携手通关':'本局获胜'):outcome.winner==='draw'?'打成平局':g.coop?'挑战结束':'再接再厉';
   const prize=s.prize,ready=r.players[own]?.ready,peer=r.players[1-own]?.ready;
   const resume=r.solo?practiceSlot(g):r.restore;
   const replay=resume?(won?'继续旅程':'重试本关'):'再来一局';
   const wait=r.solo?'':ready?'正在等伙伴确认':peer?'伙伴想再玩一局':'';
   body='<div class="resultmark '+(won?'victory':'')+'">'+I(won?'cup':'star',38)+'</div><p class="verdict">'+E(outcome.text)+'</p><div class="score">'+r.players.map((p,j)=>'<div>'+portrait(p?.avatar||0,39)+'<span>'+E(j===own?'我':p?.name||'搭档')+'</span><b>'+E(score[j]??'')+'</b></div>').join('')+'</div>'+
    (prize?prizeText(prize):'')+
    (s.nextRoom?submit('table',s.nextRoom.players.every(Boolean)?'回到房间':'伙伴已离开 · 回到房间'):
    (wait?'<div class="center muted">'+wait+'</div>':'')+'<div class="rowacts">'+button(r.solo?'leave':'chooseNew',r.solo?'回到大厅':'换款游戏','button')+button('again',ready&&!r.solo?'取消准备':replay,'button primary')+'</div>')+(r.solo?'':button('leave','退出房间','link full'));
   cls='result';break
 }
 }
 return '<div id="scrim" class="'+(wide?'widepanel':'')+'"><section role="dialog" class="sheet '+cls+'"><div class="rowtitle"><h2>'+title+'</h2>'+(kind==='end'||kind==='error'?'':actionIcon('close','x','关闭',20))+'</div>'+body+'</section></div>'
}
