import {icon as I,esc as E,logo} from './platform.js';
import {studioCard} from './studio.js';
export {studio} from './studio.js';
import {life,badges,trophies} from './progress.js';
import {catalog as games} from './catalog.js';
import {sign} from './calls/view.js';
import {practiceSlot} from './runtime.js';
import {volumeSliders} from './calls/volume.js';

const highlights={
 blade:['横版共斗','背靠背击退神话中的妖兽'],
 ice:['像素迷宫','一起造冰封路，抢收水果'],
 conquest:['双人战役','各领一军，合围敌城']
};
const order=Object.keys(games);
const categories=[['all','全部'],['coop','合作'],['versus','对战'],['classic','经典'],['fav','收藏']];
export const emotions=['出发吧','等等我','到我这里','需要支援','你来试试','准备合击','漂亮！','再来一局'];
export function img(game,tag='art'){
 return '<span aria-hidden="true" class="'+tag+' art-'+game+'"><i></i></span>'
}
export const portrait=(i,size=45)=>'<img class="avatar" width="'+size+'" height="'+size+'" src="portraits/'+(i>7&&i<20?i+'.webp':i+'.svg')+'" alt="">';
export const button=(action,label,cls='',extra='')=>'<button data-action="'+action+'" class="'+cls+'" '+extra+'>'+label+'</button>';
const actionIcon=(a,icon,name,size=22,cls='')=>button(a,I(icon,size),'round '+cls,'aria-label="'+name+'"');
const fav=(s,g)=>button('favorite/'+g,I('heart',19,s.fav.includes(g)),'fav '+(s.fav.includes(g)?'on':''),'aria-label="收藏"');
const kind=g=>I(g.coop?'people':'swords',14)+(g.coop?'合作':'对战');
const one=(value,label)=>'<div><strong>'+value+'</strong><span>'+label+'</span></div>';
const info=g=>'<div class="facts"><span>'+kind(g)+'</span><span>'+I('time',15)+E(g.duration)+'</span><span>'+I('pad',16)+(g.landscape?'横屏':'竖屏')+'</span></div>';
export function filter(s){
 return order.filter(k=>games[k]&&(s.cat==='all'||s.cat==='fav'&&s.fav.includes(k)||s.cat==='coop'&&games[k].coop||s.cat==='versus'&&!games[k].coop||s.cat==='classic'&&Object.hasOwn(highlights,k)))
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
export const featureChoices=()=>Object.keys(highlights).filter(k=>games[k]);
function spotlight(s){
 const matches=featureChoices(),slot=Math.max(0,matches.indexOf(s.focus)),k=matches[slot],g=games[k];
 const [label,subtitle]=highlights[k];
 const art=img(k)+'<div class="shading"></div>';
 const intro='<div class="caption"><b>'+I('star',14,true)+label+'</b><h2>'+g.name+'</h2><p>'+subtitle+'</p><span class="smallplay">'+I('play',15,true)+'进入游戏</span></div>';
 const pips=matches.map((i,j)=>button('focus/'+i,'<i></i>',slot===j?'lit':'','aria-label="'+games[i].name+'" aria-pressed="'+(slot===j)+'"')).join('');
 return '<section class="spot spot-'+k+'" id="spot">'+button('detail/'+k,art+intro,'spotbtn')+'<div class="pips">'+pips+'</div></section>'
}
// A miniature outdoor theatre shared by the hall and room. The left edge of
// the scene dissolves into the title area as the screen gets narrower.
const theatre=`<svg class="cinema-scene" aria-hidden="true" viewBox="0 0 260 128" fill="none" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="ce-sky" x2="0" y2="1"><stop stop-color="#5142a6"/><stop offset=".47" stop-color="#bd75c7"/><stop offset=".73" stop-color="#ffab99"/><stop offset="1" stop-color="#663b83"/></linearGradient>
  <linearGradient id="ce-glow" x2=".35" y2="1"><stop stop-color="#fff8b7"/><stop offset=".52" stop-color="#ffc884"/><stop offset="1" stop-color="#f68992"/></linearGradient>
  <linearGradient id="ce-fox" x2=".15" y2="1"><stop stop-color="#82fae0"/><stop offset="1" stop-color="#1a888f"/></linearGradient>
  <linearGradient id="ce-bun" x2=".15" y2="1"><stop stop-color="#fff6d8"/><stop offset="1" stop-color="#ffb256"/></linearGradient>
  <radialGradient id="ce-light"><stop stop-color="#fffcb9"/><stop offset=".36" stop-color="#ffcb79" stop-opacity=".5"/><stop offset="1" stop-color="#ffa367" stop-opacity="0"/></radialGradient>
  <path id="ce-pine" d="m0 0 6 13-3-1 7 12-5-1 9 14-7-2 10 12-15-2v7h-4v-7l-15 2 10-12-7 2 9-14-5 1 7-12-3 1Z"/>
  <g id="ce-lamp"><circle r="10" fill="url(#ce-light)"/><path stroke="#413364" stroke-width="2" d="M0-5v5"/><ellipse rx="2.2" ry="3" fill="#fff7b4"/></g>
 </defs>
 <path d="M0 0h260v128H0z" fill="url(#ce-sky)"/>
 <g fill="#fee6df"><circle cx="34" cy="49" r="1"/><circle cx="54" cy="34" r="1.1"/><circle cx="95" cy="9" r=".8"/><circle cx="73" cy="50" r=".9"/><circle cx="99" cy="45" r="1"/><circle cx="112" cy="25" r="1"/><circle cx="198" cy="9" r="1"/><circle cx="234" cy="32" r="1"/><circle cx="243" cy="27" r="1.3"/><path d="m86 28 1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM218 21l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/></g>
 <path d="M42 67q4-5 12-3 7-9 14-2 12-2 13 5zm176-17q5-7 12-4 7-12 15-3 6-2 10 3l5 4Z" fill="#ffcee0" opacity=".48"/>
 <path d="m0 89 58-15 7 2 29-20 10 5 13-9 61 28 25-26 12 12 7-3 29 17 9-1v49H0" fill="#9e5a9c"/>
 <path d="m0 76 51 10 24-7 19 6 9-6 44 12 36-14 14 8 38-19 25 8v54H0" fill="#624182"/>
 <g fill="#483878"><use href="#ce-pine" transform="translate(89 61) scale(.78)"/><use href="#ce-pine" transform="translate(105 67) scale(.62)"/><use href="#ce-pine" transform="translate(228 60) scale(.84)"/></g>
 <g fill="#302862"><use href="#ce-pine" transform="translate(71 46) scale(1.29)"/><use href="#ce-pine" transform="translate(249 36) scale(1.45)"/><path d="M0 102q20-12 46-6 16-8 30-2 30 12 68 7 52-2 87-10 12-5 29-4v41H0Z"/></g>
 <g transform="rotate(-3 164 58)">
  <path d="M119 77v25m92-25v27" stroke="#4a2751" stroke-width="5"/>
  <rect x="111" y="27" width="108" height="60" rx="3" fill="url(#ce-glow)" stroke="#ffebbf" stroke-width="2"/>
  <path d="m112 76 20-15 12 10 5-2 22 13 26-24 8 8 13-7v25q0 2-2 2H114q-2 0-2-2" fill="#e67e8f"/>
  <path d="m112 71 19 7 16 4 16 4h-49q-2 0-2-2m106-15-11 4-9-2-19 15h37q2 0 2-2" fill="#af5c84"/>
  <path d="M110 27h110M110 87h110" stroke="#523357" stroke-width="4" stroke-linecap="round"/>
  <path d="M110 25h110" stroke="#ffe1c5" stroke-linecap="round"/>
  <circle cx="163" cy="48" r="14" fill="#812e5b" fill-opacity=".68"/><path d="M159 41q-1-1-1 1v12q0 2 1 1l11-6q2-1 0-2Z" fill="#fff8dd"/>
 </g>
 <path d="M13-6Q166 33 269-6" stroke="#423066" stroke-width="1.5"/>
 <use href="#ce-lamp" x="57" y="8"/><use href="#ce-lamp" x="91" y="13"/><use href="#ce-lamp" x="127" y="17"/><use href="#ce-lamp" x="160" y="17"/><use href="#ce-lamp" x="193" y="15"/><use href="#ce-lamp" x="225" y="10"/><use href="#ce-lamp" x="251" y="4"/>
 <path d="m96 112 47-6 59 3 15 19H67Z" fill="#e37084"/><path d="m112 111-15 17m91-18 9 18m-108-10 118-1" stroke="#ffc094" stroke-width="3"/>
 <ellipse cx="152" cy="120" rx="50" ry="5" fill="#77365e"/>
 <g stroke="#28325a" stroke-width="1.6" stroke-linejoin="round">
  <path d="M126 117q-10-12-18-7t-14-1q1 17 29 12Z" fill="url(#ce-fox)"/>
  <path d="M117 115q0-13 15-15t17 15q1 7-15 7t-17-7" fill="#e36052"/>
  <path d="M113 89q-4-10-2-14 8 1 15 7 6-1 12 0 7-8 14-9l-2 15q4 7 1 11l2 1q-9 9-23 8-13 0-22-8l3-1q-2-5 2-10Z" fill="url(#ce-fox)"/>
  <path d="M198 117q0-14-17-17t-19 16q0 6 18 6 17 0 18-5Z" fill="#8567da"/>
  <path d="M165 84q-13-16-4-19 7-3 13 15l7-1q-1-23 7-22 10 1 2 26 8 4 8 13 0 11-21 11t-21-12q0-7 9-11Z" fill="url(#ce-bun)"/>
  <circle cx="181" cy="117" r="5" fill="#ffedc8"/>
 </g>
 <path d="m118 90-1-8 6 4m21 2 4-10-7 7" fill="#209294"/>
 <path d="M118 88q12-7 24-3m23 1q12-7 23-1" fill="none" stroke="#fff3bb" stroke-width="2" stroke-linecap="round" opacity=".65"/>
 <g fill="#191943"><path d="M0 122q21-19 56-9 11-9 20-2 14-6 22 13l28 4H0zm190 6q6-10 21-9 8-15 21-8 12-15 28-12v29Z"/></g>
 <g fill="#ffdd88"><circle cx="76" cy="99" r="1.6"/><circle cx="91" cy="92" r="1.1"/><circle cx="232" cy="89" r="1.5"/><circle cx="213" cy="106" r="1"/><circle cx="242" cy="101" r="1.3"/></g>
</svg>`;
function cinemaEntry(s,location){
 const r=s.room,room=location==='room';
 const subtitle=!room?'一起逛 B 站，边看边聊':!r.players.every(p=>p?.online)?'好友加入后就能一起看':r.seat===r.host?'邀请好友同步看视频':'跟着房主一起选片';
 return button('cinema',theatre+'<span class="cinema-caption"><b><em>BT</em>一起看'+I('right',18)+'</b><small>'+subtitle+'</small></span>','cinema-entry cinema-'+location)
}
export function home(s){
 const filtered=filter(s);
 const actions=button(s.room?'friends':'join',I(s.room?'people':'join',18)+(s.room?'回到房间':'加入房间'),'button mini')+button('me',portrait(s.self.avatar,37),'avbtn','aria-label="我的资料"');
 const title=top(s,'智齿组合<small>双人互娱</small>',null,actions);
 const tabs='<div class="tabs">'+categories.map(([a,b])=>button('cat/'+a,b,s.cat===a?'on':'','aria-pressed="'+(s.cat===a)+'"')).join('')+'</div>';
 return '<main class="scroll library">'+title+cinemaEntry(s,'home')+'<div class="collection"><h2>双人游戏 <small>'+filtered.length+'</small></h2><div class="signal" data-net>'+linkText(s)+'</div></div>'+spotlight(s)+tabs+
 (filtered.length?'<div class="grid">'+filtered.map(k=>{
   const g=games[k],summary=k==='conquest'?'24 关':g.duration.replace(/^原版 · |^约 /,'');
   return '<article>'+button('detail/'+k,img(k)+'<span class="cardmode '+(g.coop?'co':'vs')+'">'+kind(g)+'</span><div class="meta"><h3>'+g.name+'</h3><small>'+g.genre+'<em></em>'+summary+'</small></div>','tile')+fav(s,k)+'</article>'
 }).join('')+'</div>':'<p class="empty">'+I('heart',37)+'<br>点游戏封面上的心形收藏</p>')+'</main>'+nav(s);
}
const myths=[
 ["两位勇士的远行", "荷马史诗《奥德赛》讲的是奥德修斯在特洛伊战争后，漂泊十年才回到故乡的故事。《双刃战士》把多则希腊神话串成了两个人的冒险。"],
 ["迈达斯的点金手", "国王迈达斯向酒神许愿，想让碰到的一切都变成黄金。直到面包和酒都变成金子，他才后悔。游戏里若被点成金像，反复左右拨动摇杆就能挣脱。"],
 ["塔洛斯的脚踝", "青铜巨人塔洛斯每天绕克里特岛巡行三圈，向靠岸的船只投掷巨石。传说他全身只有一条血脉，封口就在脚踝上。"],
 ["走出牛头怪的迷宫", "牛头人身的米诺陶洛斯住在迷宫深处。英雄忒修斯带着公主阿里阿德涅送的线团，边走边放线，才找得到回去的路。"],
 ["大力神的十二项苦役", "赫拉克勒斯的第一项苦役，是对付刀枪不入的涅墨亚狮子。他只好扔下武器，徒手制服猛狮，后来还把狮皮披在身上。"],
 ["美杜莎与铜盾", "谁与蛇发女妖美杜莎对视，谁就会变成石头。英雄珀耳修斯背过身去，把擦亮的铜盾当作镜子，盯着她的倒影一步步靠近。"],
 ["独眼巨人与“无人”", "《奥德赛》里，奥德修斯骗独眼巨人说自己名叫“无人”。巨人受伤后高喊“无人害我”，赶来帮忙的同伴一听，又都走了。"]
];
const bladeTools=g=>g.id!=='blade'?'':'<div class="blade-links">'+
 button('arrange',I('game',19)+'按键布局','button')+
 button('myths/0',I('swords',18)+'神话小记','button')+'</div>';
function mythPage(arg){
 const n=Math.max(0,Math.min(myths.length-1,Number(arg)||0));
 const [title,story]=myths[n],last=n===myths.length-1;
 return '<article class="myth-page"><small>希腊神话　·　'+(n+1)+' / '+myths.length+'</small><h3>'+title+'</h3><p>'+story+'</p></article>'+
 '<div class="myth-nav">'+(n?button('myths/'+(n-1),I('back',17)+'上一篇','link'):button('close','返回','link'))+
 button(last?'close':'myths/'+(n+1),last?'读完了':myths[n+1][0]+I('arrow',17),'button mini')+'</div>'
}
const how=g=>'<ol class="how">'+g.rules.map(v=>'<li>'+E(v)+'</li>').join('')+'</ol>';
const stills=(g,n)=>'<img width="'+(g.flash?550:g.landscape?1280:720)+'" height="'+(g.flash?(g.id==='blade'?400:550):g.landscape?720:1000)+'" src="previews/'+g.id+'-'+n+'.webp" alt="'+g.name+' · 游戏画面 '+(n+1)+'" decoding="sync" draggable="false">'
const screenshots=g=>'<div class="rowtitle"><h3>游戏画面</h3><small>点按放大</small></div><div class="snaprow '+(g.flash?g.id:g.landscape?'along':'')+'">'+[0,1,2].map(n=>button('picture/'+n,stills(g,n),'framethumb')).join('')+'</div>'
export function detail(s){
 const g=games[s.detail],saved=practiceSlot(g),rs=life().games[g.id];
 return '<main class="scroll detail"><div class="wall">'+img(g.id)+'<div class="coverfade"></div>'+actionIcon('home','back','返回',24,'backfloat')+fav(s,g.id)+'</div><section class="intro"><h1>'+g.name+'</h1><p>'+g.tagline+'</p>'+info(g)+'</section>'+bladeTools(g)+screenshots(g)+'<div class="rowtitle"><h3>怎么玩</h3>'+(rs?'<span class="muted">已玩 '+rs.count+' 局</span>':'')+'</div>'+how(g)+(g.save?'<div class="note">'+I('save',19)+'<span>联机进度跟随房主。练习进度另存于本机。</span></div>':'')+'</main><div class="actions">'+
 (s.room?button('choose/'+g.id,I('check')+'换成这款游戏','button primary'):button('practice/'+g.id,I('game',20)+(saved?'继续练习':'单人练习'),'button')+button('create/'+g.id,I('people',20)+'创建双人房','button primary'))+
 '</div>'
}
export const tabsHtml=(s)=>nav(s);
export function friends(s){
 const first=games[s.focus]||games[filter({...s,cat:'all'})[0]];
 return '<main class="scroll friend-page">'+top(s,'好友房间',null,'<span class="signal" data-net>'+linkText(s)+'</span>')+
 '<div class="illustrated"><span class="doodles">'+I('star',25,true)+I('plus',19)+I('star',16,true)+'</span>'+portrait(0,82)+portrait(1,82)+'</div><h2 class="center">约好友来坐坐</h2><p class="muted center">一起看视频、玩游戏、聊聊天</p><div class="panel"><h3>我有房间码</h3>'+joinField()+'</div>'+
 '<div class="panel"><h3>邀请朋友</h3><p class="muted">建好房间后，把 6 位房间码发给好友。</p>'+button('create/'+first.id,sign('video')+' 创建双人房','button full primary')+'<div class="friend-picks">'+button('chooseNew',I('game',20)+'选游戏','button')+button('cinema',I('play',18,true)+'BT 一起看','button cinema-entry')+'</div></div></main>'+nav(s)
}
export function joinField(){
 return '<form id="enter"><label for="code" class="hidden">房间码</label><input class="field code" maxlength="56" type="text" id="code" placeholder="输入 6 位房间码" inputmode="numeric" autocomplete="off"><button type="submit" class="button primary full">加入房间 '+I('arrow',18)+'</button></form>'
}
const phoneKey=(description='')=>button('call',sign('video')+'语音与视频'+(description?'<small>'+description+'</small>':''),'cw-entry');
export function lobby(s){
 const r=s.room,g=games[r.game],me=r.players[r.seat],together=r.players.every(x=>x?.online);
 const cards=r.players.map((p,i)=>'<div class="player '+(p?'':'absent')+'">'+
 (p?portrait(p.avatar,75):'<div class="circle">'+I('plus',32)+'</div>')+'<b>'+(p?E(p.name)+(i===r.seat?' · 我':''):'等待好友')+'</b><small class="'+(p?.ready?'ready':'')+'">'+
 (p?(!p.online?'重连中':p.ready?'已准备':i===r.host?'房主':'已加入'):'分享房间码邀请')+'</small></div>').join('');
 return '<main class="scroll duo-room">'+top(s,'双人房','home','<span class="signal" data-net>'+linkText(s)+'</span>')+
 '<div class="room-code">'+button('copy','<span>房间码</span><strong>'+r.code+'</strong>'+I('copy',20),'copycode')+'<small>点按复制，私发给好友</small></div>'+
 '<div class="lineup">'+cards+'<span class="pair">'+I(g.coop?'heart':'swords',22,true)+'</span></div>'+
 phoneKey(together?'游戏和观影时也能聊':'等好友加入后通话')+cinemaEntry(s,'room')+
 '<div class="panel roomcard">'+button('chooseNew',img(g.id,'thumb')+'<div><b>'+g.name+'</b><small>'+g.genre+' · '+g.duration+'</small></div><span>换游戏 '+I('right',16)+'</span>','change')+
 (g.save&&r.save?'<div class="checkpoint">'+I('save',18)+'<div><b>'+E(r.save)+'</b><small>'+(r.restore?'继续房主进度':'新开一局会替换此进度')+'</small></div>'+(r.seat===r.host?button('saveMode',r.restore?'新开':'继续','link'):'')+'</div>':'')+
 '<div class="glance">'+E(g.hint)+button('how','玩法','link')+'</div></div>'+
 '<div class="muted center statusline">'+(!together?'好友加入后，双方准备即可进入游戏':me?.ready?'已准备，等待好友':'双方准备后自动开始游戏')+'</div><div class="rowacts">'+button('quit','退出房间','button')+
 button('ready',I('check',20)+(me?.ready?'取消准备':'准备好了'),'button primary')+'</div></main>'+nav(s);
}
export function my(s){
 const d=life(),p=s.self;
 const history=d.history.filter(x=>games[x.id]).slice(0,8);
 const records=Object.values(d.games);
 const rounds=records.reduce((n,g)=>n+g.count,0),team=records.reduce((n,g)=>n+g.team,0);
 const pass=d.xp-d.base,delta=d.need-d.base;
 return '<main class="scroll">'+top(s,'我的游乐局',null,actionIcon('settings','settings','偏好设置'))+
 button('profile',portrait(p.avatar,77)+'<div><h2>'+E(p.name)+I('edit',16)+'</h2><p>等级 '+d.level+' · 星光 '+pass+' / '+delta+'</p><div class="strip"><b style="width:'+pass/delta*100+'%"></b></div></div>','profile')+
 '<div class="numbers">'+one(rounds,'计分局数')+one(team,'合作胜场')+one(d.games.drift?.wins||0,'竞速胜场')+'</div>'+
 studioCard()+
 '<div class="rowtitle"><h3>旅程徽章</h3><small>'+d.badges.length+' / '+badges.length+'</small></div>'+
 '<div class="medals">'+badges.map(([a,b,c],j)=>button('badge/'+j,'<i>'+I(c,26)+'</i>'+a,d.badges.includes(j)?'lit':'')).join('')+'</div>'+
 '<div class="rowtitle"><h3>近期对局</h3></div><p class="record-hint">双刃战士和坏蛋冰淇淋在原版游戏内结算，不计入战绩。</p>'+
 (history.length?'<div class="panel history">'+history.map(x=>button('detail/'+x.id,img(x.id,'thumb')+'<div><b>'+games[x.id].name+'</b><small>'+(x.practice?'单人练习':'双人联机')+' · '+(new Date(x.date).getMonth()+1)+' 月 '+new Date(x.date).getDate()+' 日</small></div><span class="'+(x.won?'win':'')+'">'+(x.won?'胜利':x.draw?'平局':'挑战结束')+'</span>','change')).join('')+'</div>':'<p class="empty small">完成首场计分对局后，这里会显示战绩</p>')+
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
 return volumeSliders()+toggle+'<div class="gfx"><b>游戏清晰度</b><div>'+tiers.map(([k,n])=>button('quality/'+k,n,(k===quality?'active':''))).join('')+'</div><small>'+tiers.find(([k])=>k===quality)?.[2]+'</small></div><p class="build-label">智齿组合 · 版本 1.4.3</p>'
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
 case 'arrange':return '<div id="bladeArrange" role="dialog" aria-label="按键布局"><div class="ba-box"><canvas></canvas>'+
  '<section class="ba-tools"><h2>按键布局</h2><p class="ba-tip" aria-live="polite"></p><div>'+
  button('close','取消','link')+'<button class="ba-reset">恢复默认</button><button class="ba-save">保存</button></div></section></div></div>';
 case 'myths':title='神话小记';body=mythPage(arg);cls='myth-book';break;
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
   if(m.flash){title='原版单人模式';body='<p class="muted">单人使用一号手柄。和朋友一起玩，请返回并创建双人房。</p>'+submit('solo0/'+arg,'单人开始');break}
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
    (r.solo?'':phoneKey())+bladeTools(g)+'<div class="menuactions">'+button('how',I('help',19)+'玩法','button')+button('settings',I('settings',19)+'设置','button')+button('quit',I('leave',19)+'退出','button')+'</div>'+submit('close','继续游戏');break;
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
