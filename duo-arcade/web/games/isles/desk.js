// The illustrated interaction desk is a view of the shared mechanism. The
// world keeps running for the other explorer while this player reads or plays.
import {TAU,clamp} from './world.js';
import {BOOKS,SEALS,SPEAKERS,ART} from './story.js';
import {stage,who,lockTitle} from './navigation.js';
import {lockMeta,recommendation,water,parcels,cargoCells,stampShape} from './locks.js';
import {rect,disk,ell,txt,poly,star,line,arc,grad,glow,pill,pcolors,ink} from './paint.js';
import {panel,darkPage,inside,button,portrait,postmark,role,lines,navy,cream,gold,blue,green,red,sepia} from './paper.js';
import {envelope} from './setpieces.js';
import {chapter,zoomPage} from './illustrations.js';
const {PI,sin,cos,max,min,floor,hypot,atan2}=Math;
const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
const notes=['风','花','海','月','星'];
const tones=['#65cabe','#fa87a6','#61b9dd','#ffbd54','#ac95e8'];
const tileColors=['#267471','#ac6438'];
const grid=(m)=>{
 const unit=min(104,floor(432/m.h),floor(542/m.w));
 return {x:452-unit*m.w/2,y:386-unit*m.h/2,unit,w:m.w,h:m.h};
};
const hold={x:188,y:250,unit:88,w:6,h:4};
const arrows=[[1048,455],[966,518],[886,455],[966,388]];
const cell=(q,i)=>[q.x+(i%q.w+.5)*q.unit,q.y+(floor(i/q.w)+.5)*q.unit];
function index(q,e){
 const u=floor((e.x-q.x)/q.unit),v=floor((e.y-q.y)/q.unit);
 return u>=0&&u<q.w&&v>=0&&v<q.h?v*q.w+u:-1;
}
function wheel(n,i){
 const t=TAU*i/n-PI/2;
 return [452+196*cos(t),387+147*sin(t)];
}
const visibleChoice=(m,l,h)=>recommendation(m,l.b,h)||recommendation(m,l.b);
function local(s,fx,o){
 const m=fx.mem;
 if(m.task?.rev!==s.rev){
   const data={rev:s.rev,hit:-1,until:0,bump:0,at:fx.now,wait:0,moves:-1,listen:fx.now,note:-1,bar:0,stepAt:0};
   if(o.type==='board'){
     const meta=lockMeta(o.code,s.seed),b=s.run.lock.b;
     data.piece=meta.kind==='cargo'?meta.owner.findIndex((v,j)=>v===fx.seat&&b[j]<0):-1;
     data.turn=0;
     data.bar=meta.kind==='song'?floor(b[0]/4)*4:0;
   }
   m.task=data;
 }
 return m.task;
}
function hint(g,x,y,r,t){
 const a=3*cos(t*5);
 rect(g,x-r-a,y-r-a,2*r+2*a,2*r+2*a,14,null,'#fff4a2',4);
 star(g,x+r-3,y-r+3,14+a,'#ffd670',ink);
}
function clicked(ui,j,t){return j===ui.hit&&ui.until>t}
function badge(g,x,y,h,c=pcolors[h]){
 if(h)poly(g,[x,y-7,x+6,y,x,y+7,x-6,y],c,ink,1.3);
 else star(g,x,y,8,c,ink);
}
function pipes(g,m,b,h,t,ui,help){
 const q=grid(m),d=q.unit,lit=water(m,b);
 for(let j=0;j<b.length;j++){
   const [x,y]=cell(q,j),own=h===m.owner[j],c=pcolors[m.owner[j]],pressed=clicked(ui,j,t);
   g.save();g.translate(x,y);
   if(pressed)g.scale(.94,.94);
   rect(g,-d/2+3,-d/2+6,d-6,d-6,14,'#0e2038');
   rect(g,-d/2+3,-d/2+2,d-6,d-7,14,own?tileColors[h]:'#22445a',own?c:c+'91',own?3:1.4);
   rect(g,-d/2+8,-d/2+7,d-16,d-16,10,null,'#ffffff25',1.5);
   badge(g,-d*.32,-d*.31,m.owner[j]);
   const r=d*.5+1;
   for(const [width,paint] of [[.306,'#0d2739'],[.215,lit[j]?'#64f5ec':'#77a3aa'],[.066,lit[j]?'#defdff':'#9ebac1']]){
     for(let k=0;k<4;k++)if(b[j]&(1<<k))line(g,0,0,dirs[k][0]*r,dirs[k][1]*r,paint,width*d);
   }
   if(m.seals.includes(j)){
     disk(g,0,0,16,lit[j]?'#f4c650':'#633e42',gold,2.7);star(g,0,0,13,lit[j]?'#fffade':gold);
   }else if(lit[j])disk(g,0,0,5,'#eeffff');
   g.restore();
   if(help?.i===j)hint(g,x,y,d*.48,t);
 }
 const v=cell(q,0),u=cell(q,b.length-1);
 for(let j=0;j<2;j++){
   const x=j?u[0]+d/2+17:v[0]-d/2-17,y=j?u[1]:v[1],c=j?gold:'#95ffeb';
   disk(g,x,y,19,navy,c,2);txt(g,j?'出':'入',x,y,19,c);
 }
}
function skaters(g,m,b,h,t,ui,help){
 const q=grid(m),d=q.unit;
 for(let j=0;j<m.wall.length;j++){
   const [x,y]=cell(q,j),u=x-d*.49,v=y-d*.49;
   if(m.wall[j]){
     rect(g,u,v,d-1,d-1,9,'#112b41');
     rect(g,u+1,v,d-3,d-9,8,grad(g,v,d,'#567d96','#285373'),'#133248',2);
     poly(g,[x-21,y+3,x-5,y-23,x+1,y-8,x+10,y-13,x+22,y+3,x,y+10],'#a5c5dc');
     poly(g,[x-21,y+3,x-5,y-23,x-8,y-3],'#eafff6');
   }else{
     rect(g,u,v,d-1,d-1,8,(j+floor(j/m.w))%2?'#89c7da':'#9fd3df',lightIce,1.5);
     if(j%3===0){
       line(g,x-19,y-10,x-4,y-19,'#c9fbfa',2.7);
       line(g,x-19,y-1,x+6,y-16,'#c9fbfa',1.8);
     }
   }
 }
 for(let j=0;j<2;j++){
   const [x,y]=cell(q,m.a[j]),c=pcolors[j];
   disk(g,x,y,d*.39,navy,c,4);star(g,x,y,d*.33,c);
   badge(g,x,y,j,navy);
 }
 if(!ui.ice)ui.ice=b.slice();
 for(const j of [1-h,h]){
   let [x,y]=cell(q,b[j]);
   if(ui.ice[j]!==b[j]){
     ui['origin'+j]=cell(q,ui.ice[j]);ui['iceAt'+j]=t;ui.ice[j]=b[j];
   }
   const from=ui['origin'+j];
   if(from){
     const f=clamp(1-(t-ui['iceAt'+j])*4,0,1)**2;
     x+=(from[0]-x)*f;y+=(from[1]-y)*f;
   }
   const c=pcolors[j];
   ell(g,x,y+12,d*.4,d*.21,'#1c476f6c');
   disk(g,x,y,d*.37,c,navy,3);disk(g,x,y,d*.29,null,cream,2);
   if(b[j]===m.a[j])glow(g,x,y,d*.65,'#fff6bbac');
   txt(g,j?'弓':'刃',x,y,23,navy);
   if(j===h)poly(g,[x-8,y-37,x+8,y-37,x,y-26],gold,navy,1.7);
 }
}
const lightIce='#d3eff0';
function gears(g,m,b,h,t,ui,help){
 const r=56;
 for(let i=0;i<b.length;i++){
   const [x,y]=wheel(b.length,i);
   for(const j of m.follow[i]){
     const [a,z]=wheel(b.length,j),theta=atan2(z-y,a-x);
     line(g,x,y,a,z,'#102738',14);line(g,x,y,a,z,'#cd9056',8);line(g,x,y,a,z,'#ffdf8e',2);
     g.save();g.translate(a-(r+19)*cos(theta),z-(r+19)*sin(theta));g.rotate(theta);
     poly(g,[-7,-11,11,0,-7,11],gold,'#9b5a39',2);g.restore();
   }
 }
 for(let j=0;j<b.length;j++){
   const [x,y]=wheel(b.length,j),ok=b[j]===m.a[j],c=pcolors[m.owner[j]];
   g.save();g.translate(x,y);
   if(clicked(ui,j,t))g.rotate(-.12);
   for(let k=0;k<12;k++){
     g.rotate(PI/6);
     rect(g,r-10,-8,18,16,4,'#c7894e','#624138',2);
   }
   disk(g,0,0,r-4,'#965d38','#ffd177',4);
   disk(g,0,0,r-11,m.owner[j]===h?tileColors[h]:navy,c,3.7);
   for(let k=0;k<4;k++)disk(g,38*cos(k*PI/2),38*sin(k*PI/2),4,'#112b3b',cream,1.2);
   const ty=m.a[j]*PI/2;
   star(g,39*cos(ty),39*sin(ty),15,gold,'#935533');
   g.save();g.rotate(b[j]*PI/2);
   poly(g,[-17,-6,13,-6,13,-13,35,0,13,13,13,6,-17,6],ok?gold:cream,'#493740',2.2);
   g.restore();
   disk(g,0,0,10,c,ink,2.3);badge(g,0,0,m.owner[j],navy);
   if(ok)glow(g,0,0,73,'#fee37577');
   g.restore();
   if(help?.i===j)hint(g,x,y,r+7,t);
 }
}
function music(g,m,b,h,t,ui,help,fx){
 const n=b[0],bar=floor(n/4)*4;
 if(ui.bar!==bar){ui.listen=t;ui.bar=bar;ui.note=-1}
 const index=bar+floor((t-ui.listen)/.77),play=index<Math.min(bar+4,m.a.length);
 if(play&&ui.note!==index){
   ui.note=index;fx.sound('note'+m.a[index]);
 }
 envelope(g,448,203,1.55);
 for(const v of [-1,1]){
   line(g,448+v*56,202,448+v*197,202,'#d8b262',2);
   star(g,448+v*214,202,9,gold);
 }
 const end=min(bar+4,m.a.length);
 for(let i=bar;i<end;i++){
   const x=450+(i-(end+bar-1)/2)*113,y=285;
   const on=play&&index===i,show=on||i<n||help&&i===n;
   const actor=m.owner[i],c=pcolors[actor];
   if(on)glow(g,x,y,63,'#ffe5969c');
   disk(g,x,y,32,show?tones[m.a[i]]:'#163146',n===i?lightIce:c,n===i?4:2);
   txt(g,show?notes[m.a[i]]:i+1,x,y,27,show?navy:cream);
   txt(g,who(actor),x,y+54,20,c);
 }
 for(let j=0;j<5;j++){
   const x=207+121*j,select=play&&m.a[index]===j;
   const y=435+sin(t*1.8+j)*2+(clicked(ui,j,t)||select?10:0);
   const c=tones[j];
   if(select)glow(g,x,y,62,c+'aa');
   line(g,x,371,x,y-26,'#fbd881',4);
   disk(g,x,y-32,8,bronze,gold,2);
   poly(g,[x-11,y-31,x-26,y-16,x-29,y+9,x-39,y+26,x+39,y+26,x+29,y+9,x+26,y-16,x+11,y-31],c,cream,3);
   rect(g,x-37,y+18,74,9,4,gold,bronze,1.6);
   disk(g,x,y+35,8,gold,bronze,2);
   txt(g,notes[j],x,y-1,26,navy);
   if(help?.i===j)hint(g,x,y,45,t);
 }
 line(g,175,369,729,369,gold,4.2);
 txt(g,play?'留意正在发光的风铃':'点按风铃，合奏这一小节',451,551,23,cream);
 txt(g,'第 '+(bar/4+1)+' 小节  ·  已合奏 '+n+' / '+m.a.length+' 音',451,593,20,gold);
}
const bronze='#884d39';
function handle(g,x,y,r){
 disk(g,x,y,r,'#fac755','#975530',2);star(g,x,y,r*.85,cream);
}
function cargo(g,m,b,h,t,ui,help){
 const tray=parcels(m,b);
 for(let j=0;j<6;j++){
   const x=200+j*100,selected=ui.piece===j,c=pcolors[m.owner[j]],active=m.owner[j]===h;
   rect(g,x-44,162,88,75,13,selected?'#a0683c':b[j]===-1?'#174159':'#1b3045',selected?gold:c,selected?3.5:1.8);
   const d=selected?ui.turn:b[j]>=0?(b[j]/24|0):0;
   const cells=stampShape(m,j,d);
   const xs=cells.map(k=>k[0]),ys=cells.map(k=>k[1]);
   const cx=(min(...xs)+max(...xs))*.5,cy=(min(...ys)+max(...ys))*.5;
   for(const [i,k] of cells.entries()){
     const u=x+(xs[i]-cx)*14,v=200+(ys[i]-cy)*14;
     rect(g,u-7,v-7,14,14,2,active?c:c+'9c',ink,1);
     if(i===1)handle(g,u,v,5.6);
   }
   if(b[j]!==-1)star(g,x+32,175,9,gold);
 }
 const d=hold.unit,ghost=help?.h===h?cargoCells(m,help.i,help.d):[];
 for(let j=0;j<24;j++){
   const [x,y]=cell(hold,j),a=tray[j],occupied=a.length>0,conflict=a.length>1;
   const c=conflict?'#ea7368':!occupied?'#594341':m.owner[a[0]]?'#db8c41':'#2d9d97';
   rect(g,x-d/2,y-d/2,d,d,6,'#3d2b35','#895b44',2.5);
   rect(g,x-d/2+4,y-d/2+4,d-8,d-8,7,c);
   for(let k=-1;k<=1;k++){
     line(g,x-34,y+18*k,x+34,y+18*k,occupied?'#4c303227':'#b0784b37',3);
     disk(g,x+32,y+18*k,2,'#f3cb8f4b');
   }
   if(occupied){
     const a0=a[0];
     rect(g,x-37,y-37,74,74,6,null,ui.piece===a0?cream:'#e1b77a',ui.piece===a0?3:1.5);
     txt(g,a0+1,x-22,y-19,19,cream);
     if(b[a0]%24===j)handle(g,x,y,14);
   }
   if(conflict){line(g,x-13,y-13,x+13,y+13,cream,7);line(g,x-13,y+13,x+13,y-13,cream,7)}
   if(ghost.includes(j)){
     rect(g,x-35,y-35,70,70,8,'#f8eb7041','#ffed85',3.5);
     if(help.d%24===j)star(g,x,y,23,'#fff5ae',bronze);
   }
 }
 if(help&&help.h===h)hint(g,200+help.i*100,199,39,t);
}
function letters(g,m,l,t,h,ui,help){
 const a=m.choices[h];
 portrait(g,234,241,63,['satchel','sailor','ember','courier'][m.level%4],t);
 txt(g,'邮局卷宗',334,204,21,gold,'left');txt(g,m.scene,334,250,30,cream,'left');
 for(let j=0;j<3;j++){
   const y=329+j*90;
   rect(g,168,y,566,76,13,j%2?'#fff0c9':'#f3e0b6');
   inkStamp(g,205,y+38,j+1);
   txt(g,m.notes[j],238,y+38,22,ink,'left',610,null,469);
 }
 txt(g,m.question[h],786,279,23,navy,'left',760,null,346);
 for(let j=0;j<3;j++){
   const correct=l.b[h]===j,active=l.b[h]===-1,c=correct?green:blue;
   button(g,a[j],795,320+j*75,324,active||correct,c);
   if(help?.h===h&&help.i===j||correct)star(g,824,348+j*75,16,gold,ink);
 }
}
function inkStamp(g,x,y,j){disk(g,x,y,16,red);txt(g,j,x,y,20,cream)}
const guides={
 pipe:'点按自己颜色的石板，让水从入口流到出口，并点亮沿途所有金星。',
 ice:'用方向键滑向自己的星。冰上停不住，碰到墙或同伴就会停下。',
 song:'每节听四声，看亮起的字。轮到你时，按顺序敲风铃。错了只重奏本节。',
 gear:'点自己的铜轮顺转一格，箭头指向的轮子也会转。让指针全部指向金星。',
 cargo:'选上方自己的货物，再点船舱放下金扣。填满格子，红叉表示重叠。',
 letter:'根据三条证词推断，各自回答一个问题。'
};
function side(g,s,fx,m,l,ui,help){
 const h=fx.seat,t=fx.now,a=l.b;
 const next=recommendation(m,a,h),can=!next;
 const current=m.kind==='song'?m.owner[a[0]]:m.kind==='letter'?(a[h]===-1?h:1-h):h;
 txt(g,(current===h?'你是 ':'轮到 ')+who(current),837,172,24,navy,'left');
 role(g,810,172,current,false);
 txt(g,who(1-current)+(1-current===h?' · 我':''),1008,172,20,sepia,'left');
 role(g,987,172,1-current,false);
 line(g,792,200,1126,200,'#cda970',1.6);
 const wrong=l.wrong===h&&t-ui.stepAt<1.85;
 const alert=m.kind==='letter'?'再看看三条证词':m.kind==='song'?'这一节从头再来':'这一步会被困住';
 const prompt=wrong?alert:m.kind==='letter'?a[h]!==-1?'已盖章，等同伴推理':'仔细核对三条证词':
   !s.p[1-h].panel&&m.kind!=='letter'?'搭档靠近后也能加入':
   m.kind==='song'?(current===h?'轮到你敲风铃':'接下来听搭档演奏'):
   l.helper&&help?.h!==h||can?'轮到搭档操作':'两个人都可以操作';
 if(m.kind==='letter'){
   txt(g,prompt,959,232,20,wrong?red:green);
 }else{
   lines(g,guides[m.kind],793,238,321,22,navy,31);
   txt(g,prompt,959,344,21,wrong?red:green);
   if(m.kind==='ice'){
     for(let j=0;j<4;j++){
       const [x,y]=arrows[j],active=clicked(ui,j,t);
       disk(g,x,y+3,32,'#7c603f');disk(g,x,y,32,active?navy:blue,cream,1.7);
       g.save();g.translate(x,y);g.rotate(PI/2*j);poly(g,[-13,-17,10,0,-13,17,-1,17,21,0,-1,-17],cream);g.restore();
       if(help?.i===j&&help.h===h)hint(g,x,y,32,t);
     }
     role(g,966,454,h,false);
   }else if(m.kind==='cargo'){
     button(g,'旋转',794,390,152,ui.piece>=0,blue);
     button(g,'取回',963,390,152,ui.piece>=0&&a[ui.piece]>=0,red);
     const n=parcels(m,a).filter(v=>v.length===1).length;
     txt(g,'已装好 '+n+' / 24 格',952,488,21,navy);
   }else if(m.kind==='song'){
     button(g,'重听本节',793,395,325,true,blue);
     txt(g,'静音时也能看提示演奏',955,492,20,sepia);
   }else{
     const lit=m.kind==='pipe'?water(m,a):null;
     const n=m.kind==='gear'?a.filter((v,i)=>m.a[i]===v).length:m.seals.filter(i=>lit[i]).length;
     const total=m.kind==='gear'?m.a.length:m.seals.length;
     txt(g,m.kind==='gear'?'对齐星轮':'点亮星星',957,407,23,navy);
     for(let j=0;j<total;j++)star(g,955+(j-(total-1)/2)*44,458,21,j<n?'#f4ae38':'#b2a18a',j<n?'#99582b':'#967b5b');
     txt(g,'已操作 '+l.moves+' 次',957,510,21,sepia);
   }
 }
 button(g,l.helper?'提示已开启':'提示下一步',794,561,325,!l.helper,green);
}
export function letterPage(g,s,fx,o,mode='desk'){
 if(o.type==='read'&&o.page===0&&chapter(g,o,fx,mode))return;
 const h=fx.seat,p=s.p[h],t=fx.now,b=BOOKS[o.book];
 panel(g,b.name);
 txt(g,'第 '+(o.page+1)+' 节',1039,99,22,sepia,'right');
 darkPage(g,141,150,372,459);
 portrait(g,327,338,135,ART[o.voice],t,b.color);
 txt(g,SPEAKERS[o.voice],327,533,28,cream);
 postmark(g,1030,210,48,b.color,b.crest);
 txt(g,o.name,554,210,32,navy,'left',820,null,400);
 line(g,554,274,1111,274,'#caaf76',1.8);
 lines(g,o.text,555,317,538,26,navy,43,630);
 if(o.type==='vow'){
   for(let i=0;i<2;i++){
     const [title,detail]=SEALS[o.n][i],x=548+i*298;
     rect(g,x,406,277,185,18,i?blue:green,cream,2.5);
     txt(g,title,x+138,442,25,gold);
     lines(g,detail,x+24,483,229,20,cream,30);
     txt(g,'点选护符',x+138,563,19,gold);
   }
 }else{
   envelope(g,587,561,1.29);
   txt(g,'保存在航行手记中',625,562,20,sepia,'left');
   button(g,'收好这页',852,528,255,true,b.color,65);
 }
}
export function drawDesk(g,s,fx){
 const o=stage(s),ui=local(s,fx,o),h=fx.seat,t=fx.now;
 if(o.type!=='board'){letterPage(g,s,fx,o);return}
 const m=lockMeta(o.code,s.seed),l=s.run.lock,b=l.b;
 if(ui.moves!==l.moves){
   if(ui.moves>=0){
     fx.sound(l.wrong?'bad':m.kind==='song'?'note'+l.light:m.kind==='gear'?'tick':'select');
     ui.stepAt=t;
   }
   ui.moves=l.moves;
 }
 const help=l.helper?visibleChoice(m,l,h):null;
 panel(g,o.name);
 txt(g,lockTitle(o),1033,100,23,sepia,'right');
 darkPage(g,137,143,626,490);
 switch(m.kind){
   case 'pipe':pipes(g,m,b,h,t,ui,help);break;
   case 'ice':skaters(g,m,b,h,t,ui,help);break;
   case 'gear':gears(g,m,b,h,t,ui,help);break;
   case 'cargo':cargo(g,m,b,h,t,ui,help);break;
   case 'letter':letters(g,m,l,t,h,ui,help);break;
   case 'song':music(g,m,b,h,t,ui,help,fx);break;
 }
 side(g,s,fx,m,l,ui,help);
}
export function touchDesk(s,e,fx){
 const o=stage(s),h=fx.seat,rev=s.rev,ui=local(s,fx,o);
 if(o.type==='read'){
   if(zoomPage(o,e,fx))return;
   if(inside(e,786,503,346,115)){fx.mem.finishedLetter=rev;return {k:'read',rev}}
   return;
 }
 if(o.type==='vow'){
   for(let i=0;i<2;i++)if(inside(e,545+i*298,400,283,204))return {k:'seal',rev,i};
   return;
 }
 if(o.type!=='board')return;
 const m=lockMeta(o.code,s.seed),l=s.run.lock,b=l.b;
 if(inside(e,786,553,343,78)&&!l.helper)return {k:'help',rev};
 const send=(i,d=0)=>{
   if(i<0)return;
   ui.hit=i;ui.until=fx.now+.17;
   fx.buzz(6);return {k:'tile',rev,i,d,moves:l.moves};
 };
 const mine=i=>{
   if(i>=0&&m.owner[i]===h)return send(i);
   if(i>=0)fx.sound('tick');
 };
 if(m.kind==='pipe')return mine(index(grid(m),e));
 if(m.kind==='gear'){
   for(let i=0;i<b.length;i++){
     const [x,y]=wheel(b.length,i);
     if(hypot(e.x-x,e.y-y)<65)return mine(i);
   }
 }else if(m.kind==='ice'){
   for(let j=0;j<4;j++){
     const [x,y]=arrows[j];if(hypot(e.x-x,e.y-y)<41)return send(j);
   }
   const q=grid(m),i=index(q,e),j=b[h];
   if(i>=0&&i!==j){
     if(floor(i/q.w)===floor(j/q.w))return send(i>j?0:2);
     if(i%q.w===j%q.w)return send(i>j?1:3);
   }
 }else if(m.kind==='song'){
   if(inside(e,780,374,350,93)){ui.note=-1;ui.listen=fx.now;return}
   for(let j=0;j<5;j++)if(inside(e,151+121*j,377,113,129)){
     if(m.owner[b[0]]===h)return send(j);
     fx.sound('tick');return;
   }
 }else if(m.kind==='cargo'){
   const select=j=>{
     ui.piece=j;ui.turn=b[j]>=0?floor(b[j]/24):0;fx.sound('select');
   };
   for(let j=0;j<6;j++)if(inside(e,153+j*100,155,96,90)&&m.owner[j]===h){
     select(j);return;
   }
   const j=ui.piece;
   if(j>=0&&inside(e,787,375,167,86)){ui.turn=(ui.turn+1)%4;fx.sound('select');return}
   if(j>=0&&inside(e,954,375,172,86))return send(j,-1);
   const i=index(hold,e);
   if(i>=0){
     if(j<0){
       const n=parcels(m,b)[i].find(k=>m.owner[k]===h);
       if(n!=null)select(n);return;
     }
     const d=i+24*ui.turn;
     if(cargoCells(m,j,d).includes(-1)){fx.sound('bad');return}
     const next=b.findIndex((v,k)=>v===-1&&k!==j&&m.owner[k]===h);
     if(next>=0)select(next);
     return send(j,d);
   }
 }else if(m.kind==='letter'){
   for(let j=0;j<3;j++)if(inside(e,785,312+j*75,344,73))return send(j);
 }
}
