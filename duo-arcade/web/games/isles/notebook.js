import {islands,has,count,mapFor,quests,actors} from './world.js';
import {BOOKS,CHAPTERS,pageCount,totalPages,mainTask,pageFor,ART,SPEAKERS,LETTERS,SEALS,unlocked} from './story.js';
import {goal,stage,canChoose,instruction,who} from './navigation.js';
import {recognition,medallions} from './adventure.js';
import {score,talents} from './rules.js';
import {rect,disk,star,poly,line,txt,pill,grad,ink} from './paint.js';
import {panel,inside,button,postmark,lines,portrait,role,darkPage,cream,gold,navy,sepia,green,blue,red} from './paper.js';
import {envelope} from './setpieces.js';
import {gallery,galleryInput,warmArt} from './illustrations.js';
import {logGuild,logGuildInput} from './guild.js';
const {min,max}=Math;
const tabs=['航行手记','信件回顾','星灯邮册','行囊委托','群岛共建'];
const range=(s,r)=>max(0,min(s.log[r],CHAPTERS[r].length-1));
export function openLog(s,fx,tab=0){
 const m=fx.mem;
 m.logTab=tab;m.archive=s.route;m.leaf=range(s,s.route);
 m.cover=m.album=null;
 if(m.letter==null)m.letter=Math.max(0,s.p[fx.seat].i);
}
function voyage(g,s,fx){
 const o=mainTask(s),b=BOOKS[o.book],h=fx.seat,q=goal(s,h,true),r=recognition(o);
 const n=pageCount(s),total=totalPages;
 darkPage(g,137,148,558,482);
 txt(g,b.name,171,188,26,cream,'left');
 txt(g,(o.page+1)+' / '+CHAPTERS[o.book].length,660,188,22,gold,'right');
 rect(g,171,218,489,7,3.5,'#092136');rect(g,171,218,489*n/total,7,3.5,gold);
 portrait(g,240,328,62,ART[o.voice],fx.now,b.color);
 txt(g,SPEAKERS[o.voice],328,282,20,'#95e1d3','left');
 txt(g,o.name,328,318,28,cream,'left',800,null,319);
 const dest=s.dive>=0?'遗迹内':q.i>=0?islands[q.i].name:'风之海';
 pill(g,390,366,dest,125,gold,19,'#0e293c');
 lines(g,o.text,174,432,483,22,cream,31);
 line(g,176,539,655,539,'#d3f6da37',1.6);
 txt(g,instruction(s,h),415,580,22,gold,'center',740,null,482);
 txt(g,'三条航路',741,182,27,ink,'left');
 txt(g,'海心 '+count(s.hearts)+'/3',1123,182,22,sepia,'right');
 for(let j=1;j<=3;j++){
   const next=pageFor(s,j),b=BOOKS[j],y=220+(j-1)*88,active=j===s.route,done=!next;
   const on=canChoose(s,j),c=done?green:b.color;
   rect(g,733,y,401,75,17,active?c:done?'#deebc6':'#fff7dc',active?cream:'#ccaf77',2);
   postmark(g,772,y+37,24,active?gold:c,b.crest);
   txt(g,b.name,810,y+25,22,active?cream:ink,'left');
   txt(g,done?'已完成':active?'进行中':on?'切换':s.route>0?'暂停':'未开启',1112,y+25,19,active?gold:c,'right');
   txt(g,done?'获得'+['木之心','潮之心','炎之心'][j-1]:b.land.map(i=>islands[i].name).join(' · '),810,y+53,17,active?cream:sepia,'left',580,null,302);
 }
 const prompt=s.route===0?'完成序章后，可自由选择航路':s.route===4?'三枚邮戳已经合一':s.dive>=0||s.run.live?'结束当前行动后可切换航路':'点选另一条航路，保留当前进度';
 txt(g,prompt,932,507,20,sepia,'center',670,null,395);
 button(g,'打开海图',738,550,192,true,blue);
 button(g,'跟随主线',946,550,186);
}
function archive(g,s,fx){
 const m=fx.mem,r=m.archive??s.route,j=min(m.leaf??0,range(s,r)),o=CHAPTERS[r][j],b=BOOKS[r];
 darkPage(g,138,145,366,482);
 for(let i=0;i<5;i++){
   const available=unlocked(s,i),pick=i===r,c=BOOKS[i];
   const y=173+86*i;
   rect(g,158,y,325,73,15,pick?c.color:'#233e51',pick?'#ffd88b':'#4b6270',1.8);
   star(g,188,y+36,15,available?gold:'#667a7e');
   txt(g,c.short,217,y+23,18,available?gold:'#85999b','left');
   txt(g,c.name,217,y+50,22,available?cream:'#95a1a8','left');
   txt(g,available?s.log[i]+'/'+CHAPTERS[i].length:'未开启',461,y+36,19,available?cream:'#b3ada6','right');
 }
 portrait(g,609,222,62,ART[o.voice],fx.now,b.color);
 txt(g,o.name,700,201,28,ink,'left',790,null,235);
 txt(g,SPEAKERS[o.voice],700,246,22,sepia,'left');
 warmArt(r);
 button(g,'卷首插画',951,164,165,true,b.color);
 line(g,555,303,1111,303,'#c6a26f',1.4);
 lines(g,o.text,554,349,549,24,ink,37);
 if(recognition(o)){
   const medal=has(s.medals[r],j);
   star(g,574,493,21,medal?'#e6982d':'#cebc94',sepia);
   txt(g,medal?'已获金色邮戳':recognition(o),608,493,20,sepia,'left',650,null,478);
 }
 button(g,'上一页',550,550,160,j>0,blue);
 txt(g,(j+1)+' / '+(range(s,r)+1),834,581,23,navy);
 button(g,'下一页',953,550,160,j<range(s,r),blue);
}
function mail(g,s,fx){
 const m=fx.mem,i=m.letter??0,collected=has(s.stars,i);
 const a=islands[i],n=count(s.stars);
 txt(g,'灯下的十二封信',150,176,26,navy,'left');
 txt(g,n+' / 12',663,176,23,sepia,'right');
 for(let j=0;j<12;j++){
   const a=islands[j],x=143+j%4*137,y=216+Math.floor(j/4)*124,lit=has(s.stars,j);
   rect(g,x,y+3,123,110,14,'#c5a16f');
   rect(g,x,y,123,110,15,j===i?green:lit?'#fffae2':'#e8d6aa',j===i?'#ffcf65':'#b39566',j===i?3:1.5);
   const cx=x+62;
   disk(g,cx,y+40,27,a.shade);
   disk(g,cx,y+40,23,lit?a.pale:'#294b63');
   if(lit)envelope(g,cx,y+39,.98);else star(g,cx,y+40,17,gold);
   txt(g,a.name,cx,y+85,19,j===i?cream:ink);
 }
 txt(g,'每点亮 3 盏星灯，双方生命上限提高 9 点',155,610,20,sepia,'left');
 darkPage(g,702,150,435,479);
 postmark(g,1073,218,34,gold,'邮');
 txt(g,a.name,739,189,21,gold,'left');
 txt(g,collected?LETTERS[i][0]:'未收到来信',739,235,25,cream,'left',780,null,289);
 line(g,741,286,1095,286,'#fff3d840',2);
 lines(g,collected?LETTERS[i][1]:'去岛上找到星灯，靠近它，点按点亮。每一盏灯下都留着一封小小的信。',742,325,350,22,cream,36);
 txt(g,'遗迹秘宝 '+count(s.echoes)+'/8     金色邮戳 '+medallions(s),913,506,20,gold);
 button(g,collected?'已收录':s.dive>=0?'回到地面后再定位':'标记这盏星灯',750,546,338,!collected&&s.dive<0);
}
function pack(g,s,fx){
 const h=fx.seat,p=s.p[h];
 darkPage(g,139,149,501,476);
 portrait(g,227,241,57,'hero'+h,fx.now,h?'#ab6647':green);
 txt(g,who(h)+'  ·  '+(p.level+1)+' 级',315,202,25,cream,'left');
 txt(g,'探索星辉  '+score(s),315,241,21,gold,'left');
 txt(g,'武器 +'+s.edge+'    护甲 +'+s.armor,315,279,20,cream,'left');
 const perks=p.mods.map((v,i)=>v?talents[i][0]+v:'').filter(Boolean);
 line(g,169,317,608,317,'#ccdfef3a');
 txt(g,'护符',171,353,21,cream,'left');
 for(let j=0;j<3;j++){
   const n=p.seals[j],txtVal=n?SEALS[j][n-1][0]:'未获得';
   pill(g,289+122*j,352,txtVal,103,n?gold:'#b0bac3',19);
 }
 if(perks.length)lines(g,perks.join('  '),172,405,430,19,cream,31);
 else txt(g,'探索和战斗可以解锁更多强化',170,415,21,cream,'left');
 button(g,s.cards.length?'选择星辉强化':'当前没有待选强化',175,533,428,!!s.cards.length);
 txt(g,'委托板',687,181,26,navy,'left');
 txt(g,'点选可标记位置',1119,181,19,sepia,'right');
 for(let j=0;j<quests.length;j++){
   const a=quests[j],y=230+j*73,done=has(s.jobs,j);
   disk(g,700,y,10,done?green:'#daae6b');
   txt(g,a.title,722,y,22,navy,'left');
   txt(g,done?'已完成':a.reward,1122,y,19,done?green:sepia,'right');
   txt(g,a.hint,723,y+29,19,'#516463','left',540,null,399);
 }
 line(g,678,515,1119,515,'#c0a570',1.6);
 txt(g,'金币 '+s.coin+'   晶矿 '+s.ore+'   莓果 '+s.berries+'   宝箱 '+count(s.chests),687,548,20,ink,'left',730,null,424);
 txt(g,'锻造师可强化武器，营火可缝制护甲',687,592,19,sepia,'left');
}
export function notebook(g,s,fx){
 const m=fx.mem,tab=m.logTab||0;
 if(m.cover!=null)return gallery(g,s,fx);
 panel(g);
 for(let j=0;j<tabs.length;j++){
   const x=144+188*j;
   rect(g,x,66,177,61,16,j===tab?green:'#e5d3a9',j===tab?'#17675d':'#ccb078',1.4);
   txt(g,tabs[j],x+88,97,23,j===tab?cream:ink);
 }
 [voyage,archive,mail,pack,logGuild][tab](g,s,fx);
}
export function logInput(s,e,fx,focus){
 const m=fx.mem,h=fx.seat,tab=m.logTab||0;
 if(m.cover!=null)return galleryInput(e,fx);
 for(let i=0;i<tabs.length;i++)if(inside(e,139+i*188,60,187,73)){m.logTab=i;return}
 if(tab===4)return logGuildInput(s,e,fx,focus);
 const mark=q=>{focus(m,'');return {k:'mark',x:q.x,y:q.y}};
 if(!tab){
   if(inside(e,730,542,203,83)){
     m.selected=Math.max(-1,goal(s,h,true).i);return focus(m,'map');
   }
   if(inside(e,939,542,203,83)){focus(m,'');return {k:'clear'}}
   for(let i=1;i<=3;i++)if(inside(e,725,213+(i-1)*88,417,89)&&canChoose(s,i)){
     focus(m,'');return {k:'book',rev:s.rev,i};
   }
 }else if(tab===1){
   for(let j=0;j<5;j++)if(inside(e,151,168+86*j,338,82)&&unlocked(s,j)){
     m.archive=j;m.leaf=range(s,j);return;
   }
   if(inside(e,929,146,200,97)){m.cover=m.archive;return}
   if(inside(e,540,532,187,95))m.leaf=max(0,m.leaf-1);
   if(inside(e,944,532,181,95))m.leaf=min(range(s,m.archive),m.leaf+1);
 }else if(tab===2){
   for(let i=0;i<12;i++)if(inside(e,138+i%4*137,211+Math.floor(i/4)*124,131,118))m.letter=i;
   if(inside(e,742,528,358,97)&&s.dive<0&&!has(s.stars,m.letter))return mark(mapFor(s.seed).shrines[m.letter]);
 }else{
   if(inside(e,157,512,462,101)&&s.cards.length)return focus(m,'cards');
   if(s.dive<0)for(let j=0;j<4;j++)if(inside(e,666,202+73*j,473,71))return mark(actors[j]);
 }
}
