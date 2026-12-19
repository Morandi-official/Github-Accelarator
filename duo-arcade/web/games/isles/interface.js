import {BOOKS,CHAPTERS,mainTask,ART,SPEAKERS} from './story.js';
import {goal,goalLabel,stage,instruction,who,finished,roomName,isLock} from './navigation.js';
import {drawDesk,touchDesk,letterPage} from './desk.js';
import {warmArt,zoomPage} from './illustrations.js';
import {joined} from './trades.js';
import {inviteInput,inviteMsg,fairDraw,fairTouch} from './guild.js';
import {STATIONS,TRADES} from './districts.js';
import {stations} from './world.js';
import {anticipate} from './motion.js';
import {notebook,logInput,openLog} from './notebook.js';
import {panel,button,portrait,postmark,lines} from './paper.js';
import {floorMap} from './caves.js';
import {activeVault,VAULTS} from './vaults.js';
import {envelope} from './setpieces.js';
import {TAU,clamp,SIDE,rand,ring,mapFor,land,islands,point,has,count,sq,len,around,gates,finalGates,camp,actors,altar,NAMES,BOSSES,FOES,CHARM,quests} from './world.js';
import {ell,disk,line,poly,rect,grad,glow,star,txt,arc,pill,teal,orange,ink,paper,pcolors} from './paint.js';
import {drawHero} from './heroes.js';
import {night,day,maxHp,speed,score,talents,gatesXp,target,skillNames} from './rules.js';
import {sprite} from './terrain.js';
import {scene} from './scene.js';
const {abs,sqrt,floor,sin,cos,min,max,round,PI,exp,hypot,atan2}=Math;
const inputs=[['act',1160,586,78],['dash',972,610,57],['skill',1060,456,58],['together',1193,373,52]];
const dark='#163145e6',gold='#ffdd83',white='#fffbed',outside=(v,a,b)=>v<a||v>b;
function inRect(e,x,y,w,h){return x<=e.x&&e.x<=x+w&&y<=e.y&&e.y<=y+h}
function focus(m,value){m.panel=value;m.pad=null;m.u=m.v=0;m.press=null;m.keys={};return {k:'stop'}}
const atlas={x:136,y:84,size:548},toMap=a=>({x:atlas.x+a.x*atlas.size/SIDE,y:atlas.y+a.y*atlas.size/SIDE});
function mapInput(s,e,fx){
 const m=fx.mem,h=fx.seat,p=s.p[h],a=m.selected;
 if(inRect(e,713,401,415,82)&&!p.travel){focus(m,'');return {k:'travel',i:-1}}
 if(s.dive>=0){
   if(inRect(e,718,502,411,91)&&!s.run.live){
     if(m.leavePrompt!==s.rev){m.leavePrompt=s.rev;return}
     focus(m,'');return {k:'leaveVault',rev:s.rev};
   }
   return;
 }
 if(inRect(e,712,491,416,87)){
   if(a>=0){
     const lit=has(s.camps,a);if(lit&&p.travel)return;
     focus(m,'');
     if(lit)return {k:'travel',i:a};
     const place=camp(islands[a]);
     return {k:'mark',x:place.x,y:place.y};
   }
   focus(m,'');return {k:'clear'};
 }
 if(inRect(e,703,582,443,69)){focus(m,'');return {k:'clear'}}
 if(a>=0&&inRect(e,911,247,218,61)){
   const shop=stations[a];focus(m,'');return {k:'mark',x:shop.x,y:shop.y};
 }
 if(a>=0&&inRect(e,906,309,223,69)&&!has(s.stars,a)){
   const star=mapFor(s.seed).shrines[a];focus(m,'');return {k:'mark',x:star.x,y:star.y};
 }
 if(inRect(e,atlas.x,atlas.y,atlas.size,atlas.size)){
   const x=round((e.x-atlas.x)/atlas.size*SIDE),y=round((e.y-atlas.y)/atlas.size*SIDE);
   let pick=null;
   for(const a of islands)if(sq(a,{x,y})<max(1160,a.w*1.11)**2){if(!pick||sq(a,{x,y})<sq(pick,{x,y}))pick=a}
   if(pick)m.selected=pick.i;
   else {focus(m,'');return {k:'mark',x,y}}
 }
}
function stick(m,e){
 const dx=e.x-m.x,dy=e.y-m.y,d=hypot(dx,dy);
 if(d>102){m.x=clamp(e.x-102*dx/d,77,403);m.y=clamp(e.y-102*dy/d,217,637)}
 const len=hypot(e.x-m.x,e.y-m.y);
 if(len<=7)m.u=m.v=0;
 else{const n=min(1,(len-7)/57);m.u=round((e.x-m.x)/len*n*100)/100;m.v=round((e.y-m.y)/len*n*100)/100}
 return move(m);
}
function move(m){return {k:'move',u:m.u||0,v:m.v||0,hold:m.press!=null}}
export function pulse(s,fx){
 const m=fx.mem;
 if(joined(s,fx.seat))return;
 if(!m.panel&&m.activeDesk===s.rev&&s.p[fx.seat].panel===s.rev){
   m.activeDesk=null;m.dismiss=s.rev;
   return {k:'shut',rev:s.rev};
 }
 if(!m.panel&&(m.pad!=null||m.press!=null))return move(m)
}
export function touch(s,e,fx){
 const h=fx.seat,m=fx.mem,p=s.p[h];
 if(joined(s,h))return fairTouch(s,e,fx);
 if(e.type==='cancel'||e.type==='up'){
   if(m.keys)delete m.keys[e.id];
   if(m.pad===e.id){m.pad=null;m.u=m.v=0;return move(m)}
   if(m.press===e.id){m.press=null;return {k:'act',hold:false}}
   return;
 }
 if(e.type==='move'){if(!m.panel&&m.pad===e.id)return stick(m,e);return}
 if(e.type!=='down')return;
 if(m.panel){
   if(m.panel!=='desk')fx.sound('tap');
   if(inRect(e,1093,47,91,93)||outside(e.x,101,1179)||outside(e.y,43,671)){
     m.album=m.cover=null;
     if(m.panel==='desk'){
       focus(m,'');m.dismiss=s.rev;return {k:'shut',rev:s.rev};
     }
     m.leavePrompt=null;return focus(m,'');
   }
   if(m.panel==='desk')return touchDesk(s,e,fx);
   if(m.panel==='memo'){
     if(zoomPage(m.memorial,e,fx))return;
     if(inRect(e,785,495,357,126))return focus(m,'');
     return;
   }
   if(m.panel==='log')return logInput(s,e,fx,focus);
   if(m.panel==='map')return mapInput(s,e,fx);
   if(m.panel==='cards'){
     for(let j=0;j<3;j++)if(inRect(e,140+j*342,171,313,389)&&s.cards[j]!=null){
        focus(m,'');return {k:'talent',card:s.cards[j],level:p.level}
     }
   }
   return;
 }
 const invitation=inviteInput(s,e,fx);
 if(invitation){focus(m,'');fx.sound('select');return invitation}
 if(inRect(e,1015,7,169,169)){
   fx.sound('select');m.leavePrompt=null;m.selected=p.i>=0?p.i:-1;
   return focus(m,'map');
 }
 if(inRect(e,902,7,108,93)||inRect(e,96,8,311,79)||inRect(e,486,0,390,76)||inRect(e,303,597,597,107)){
   fx.sound('tap');openLog(s,fx,inRect(e,96,8,311,79)?3:0);return focus(m,'log')
 }
 if(inRect(e,419,0,64,95)){fx.sound('pop');return {k:'berry'}}
 if(s.cards.length&&inRect(e,16,95,219,84)){
   fx.sound('bell');return focus(m,'cards')
 }
 if(!s.cards.length&&s.memo&&m.seenLetter!==s.memo[2]&&inRect(e,21,94,223,82)){
   m.memorial=CHAPTERS[s.memo[0]][s.memo[1]];m.seenLetter=s.memo[2];m.album=null;
   fx.sound('bell');return focus(m,'memo');
 }
 if(p.down)return;
 for(let [k,x,y,r] of inputs){
   if(hypot(e.x-x,e.y-y)<r+15){
     if(!m.keys)m.keys={};m.keys[e.id]=k;
     fx.buzz(k==='act'?6:11);anticipate(s,fx,k);
     if(k==='act'){
       if(p.panel&&p.panel===s.rev){m.dismiss=null;focus(m,'desk');return}
       m.press=e.id;return {k,hold:true};
     }
     if(k==='together'&&s.energy<100)fx.sound('tick');
     return {k};
   }
 }
 if(e.x<576&&e.y>165&&m.pad==null){
   m.pad=e.id;m.x=clamp(e.x,88,435);m.y=clamp(e.y,248,622);
   if(hypot(e.x-164,e.y-553)<125){m.x=164;m.y=553}
   return stick(m,e);
 }
}
function skillIcon(g,k,c='#fff9db'){
 const l=(x,y,a,b,w=4)=>line(g,x,y,a,b,c,w);
 g.save();g.lineJoin='round';g.lineCap='round';
 if(k==='dash'||k==='wind'||k==='wing'){
   for(let j=-1;j<=1;j++){
     const a=j*12;poly(g,[a-11,-20,a+7,0,a-11,20,a+1,20,a+18,0,a+1,-20],c);
   }
 }else if(k==='blade'||k==='斩击'){
   poly(g,[-15,6,12,-24,26,-27,23,-13,-5,15],c);
   l(-22,22,-10,9,7);l(-23,2,-3,22,5);
   line(g,-4,3,18,-19,'#e1a64e',2);
 }else if(k==='星箭'||k==='nova'){
   for(let j=0;j<3;j++){let x=(j-1)*18;star(g,x,-9+j%2*11,14+j%2*9,c);l(x-6,6+j%2*10,x-14,21+j%2*8,3)}
 }else if(k==='bell'||k==='spark'||k==='together'){
   for(let j=0;j<2;j++){g.rotate(PI);poly(g,[-22,0,-8,-18,5,-18,-9,0,5,18,-8,18],j===0?c:'#ffcc73')}
   star(g,0,0,11,'#fff')
 }else if(k==='time'){disk(g,0,0,20,null,c,4);l(0,-13,0,2);l(0,2,12,8)}
 else if(k==='echo'){for(let i=0;i<3;i++)arc(g,-14,0,11+i*10,.38,c,4.5,-1.2)}
 else if(k==='leaf'||k==='救援'){
   rect(g,-6,-21,12,42,3,c);rect(g,-21,-6,42,12,3,c);
 }else if(k==='spin'){
   for(let j=0;j<3;j++){g.rotate(TAU/3);poly(g,[-4,-17,10,-28,25,-27,14,-20,6,-8,1,1],c)}
   star(g,0,0,11,c)
 }else if(k==='book'){
   rect(g,-24,-18,21,35,4,null,c,4);rect(g,3,-18,21,35,4,null,c,4);
   for(let j=-1;j<=1;j+=2)l(j*8,-7,j*17,-7,2);
 }else if(k==='sun'){
   disk(g,0,0,13,c);for(let j=0;j<8;j++){g.rotate(PI/4);l(0,19,0,26,3.5)}
 }else if(k==='共建'||k==='再战'){
   poly(g,[-24,2,0,-23,24,2,17,2,17,21,-17,21,-17,2],null,c,4);star(g,0,3,12,c);
 }else if(['查阅','许愿','拾取'].includes(k))envelope(g,0,-1,1.36);
 else if(k==='解谜'){
   disk(g,0,0,23,null,c,4);disk(g,0,0,6,null,c,3);
   for(let j=0;j<8;j++){g.rotate(PI/4);l(0,-12,0,-19,4)}
 }else if(k==='迎战'||k==='割藤'){
   for(const j of [-1,1]){
     l(-20*j,22,19*j,-19,8);l(-18*j,1,-2*j,18,4);
   }
 }else if(k==='挖掘'){
   l(-17,20,15,-16,7);poly(g,[-28,22,-15,4,-3,18,-21,27],c);
   disk(g,16,-17,9,null,c,4);
 }else if(k==='护送'||k==='修复'){
   poly(g,[-23,-15,0,-26,23,-15,20,5,0,25,-20,5],null,c,4);star(g,0,-3,14,c);
 }else if(k==='交谈'){
   rect(g,-24,-19,48,32,9,c);poly(g,[-11,10,3,10,-14,23],c);for(const dx of [-12,0,12])disk(g,dx,-2,3.8,ink)
 }else if(k==='扬帆'){
   poly(g,[-21,3,-3,-19,-3,3],c);poly(g,[3,3,3,-25,21,3],c);poly(g,[-28,9,28,9,18,20,-17,20],c)
 }else if(k==='开箱'){
   rect(g,-24,-18,48,35,6,null,c,5);l(-21,-4,21,-4,5);rect(g,-5,-8,10,15,3,c);
 }else {
   disk(g,0,0,24,null,c,3);star(g,0,0,20,c)
 }
 g.restore();
}
function control(g,opt,s,fx){
 const [k,x,y,r]=opt,m=fx.mem,h=fx.seat,p=s.p[h];
 const down=Object.values(m.keys||{}).includes(k),cd=k==='act'?0:k==='together'?0:p[k],together=k==='together';
 const cap=k==='dash'?(p.i===-1?58:45)*(1-.12*p.mods[9]):k==='skill'?(h?240:180)*(1-p.mods[4]*.17):100;
 const link=k==='skill'&&s.chord?.seat===1-h&&sq(p,s.p[1-h])<635**2;
 const title=k==='act'?s.act[0]:k==='dash'?'冲刺':together?(s.energy===100?'共鸣':s.energy+'%'):link&&!cd?'连携':skillNames[h];
 const name=k==='act'?title:k==='skill'?(h?'nova':'spin'):k;
 const color=k==='act'?((s.act[3]===1||s.act[3]>=3)?'#fbc056':h?'#ed9b3b':'#1ca994'):together?'#a38bfa':k==='dash'?'#4f9ed6':h?'#e56688':'#3888cb';
 g.save();g.translate(x,y);if(down)g.scale(.91,.91);
 const active=!cd&&(link||together&&s.energy>=100||k==='act'&&(s.act[3]===1||s.act[3]>=3));
 if(active)glow(g,0,0,r*1.55,'#ffe675aa');
 disk(g,0,4,r+3,'#19283b61');disk(g,0,0,r,'#163345bb',active?'#fff7ad':'#fff3d4d1',3);
 disk(g,0,0,r-6,grad(g,-r,r*2,color+'ff',color+'9a','#15314875'),color,2);
 if(cd||together&&s.energy<100){
   disk(g,0,0,r-6,'#19314aa1');
   arc(g,0,0,r-4,together?s.energy/100:1-cd/cap,white,6);
 }
 if(link){
   arc(g,0,0,r+6,(s.chord.until-s.t)/87,'#fff48a',5.2);
   if(!cd)for(let j=0;j<3;j++){
     const a=fx.now*2+j*TAU/3;star(g,cos(a)*r,sin(a)*r,9,gold);
   }
   if(m.linkAt!==s.chord.until){m.linkAt=s.chord.until;fx.sound('note6')}
 }
 if(cd)txt(g,(cd/30).toFixed(1),0,-10,32,white);
 else{
   g.save();g.translate(0,k==='act'?-13:-11);g.scale(r/58,r/58);
   skillIcon(g,name);g.restore();
 }
 txt(g,title,0,k==='act'?36:24,k==='act'?25:20,white,'center',780,'#2030418f',r*1.68);
 g.restore();
}
function pad(g,m){
 const x=m.pad!=null?m.x:164,y=m.pad!=null?m.y:553;
 disk(g,x,y,102,'#102d4948','#fff5cfb0',3);disk(g,x,y,76,'#1b344439','#fffdcc79',1.8);
 for(let j=0;j<4;j++){
   g.save();g.translate(x,y);g.rotate(j*PI/2);poly(g,[-9,-81,0,-92,9,-81],'#fffadae6');g.restore();
 }
 const u=x+(m.u||0)*62,v=y+(m.v||0)*62;
 disk(g,u,v+4,45,'#15344b4f');disk(g,u,v,44,grad(g,v-47,96,'#ffffe6df','#fdf4c774'),'#ffffeddf',3);
 disk(g,u,v,29,'#fffefb4a','#fffffab8',1.6);
}
const coastline=islands.map(a=>ring(a,1,82));
function drawMap(g,s,x,y,k,tiny,h){
 g.save();g.translate(x,y);g.scale(k/SIDE,k/SIDE);
 for(let a of islands){
   let shape=coastline[a.i];g.beginPath();for(const v of shape)g.lineTo(v.x,v.y);g.closePath();
   g.fillStyle=has(s.seen,a.i)?a.land:'#78b8af';g.fill();g.strokeStyle='#f9d995';g.lineWidth=tiny?150:98;g.stroke();
   if(!tiny&&a.i>=1&&a.i<=3&&!has(s.hearts,a.i-1))star(g,a.x,a.y,364,'#fffae6','#8b6355');
   if(!tiny&&has(s.camps,a.i)){
     const b=camp(a);disk(g,b.x,b.y,175,'#ffd670','#ae5f48',84);
   }
 }
 const next=goal(s,h);
 if(next&&!finished(s,h)){
   disk(g,next.x,next.y,tiny?921:523,null,'#ffeb7e',tiny?146:61);
   star(g,next.x,next.y,tiny?822:408,'#ffdc62','#ffd366');
 }
 for(const q of s.mark)if(q)star(g,q.x,q.y,tiny?965:510,'#ff9553','#fff');
 for(const j of [1-h,h]){
   const p=s.p[j];disk(g,p.x,p.y,tiny?600:287,pcolors[j],ink,tiny?260:104);disk(g,p.x,p.y,tiny?175:65,'#fff')
 }
 g.restore()
}
function compass(g,s,p,q,x,y,t,c,label){
 const dx=q.x-p.x,dy=q.y-p.y,d=hypot(dx,dy);
 if(d<234)return;
 const a=atan2(dy,dx),r=min(1,409/max(1,abs(dx)),202/max(1,abs(dy)));
 if(r>=1&&label==='同伴')return;
 const u=640+dx*r,v=360+dy*r;
 g.save();g.translate(u,v);g.rotate(a);g.translate(4*sin(3*t),0);
 poly(g,[-11,-16,16,0,-11,16,-4,0],c,ink,2.6);g.restore();
 const text=label+' '+Math.round(d/25)+'m';
 pill(g,u,v+(dy<0?34:-34),text,clamp(text.length*13+20,82,146),c,18)
}
const nearComp=(a,b)=>sq(a,b)<230**2;
function summary(g,s,fx,state){
 const m=fx.mem,h=fx.seat,p=s.p[h],q=s.p[1-h],t=fx.now;
 const boss=s.f.find(f=>f[1]>=5);
 const targetP=target(s,h);
 const shop=s.mark[h]&&stations.find(a=>sq(a,s.mark[h])<1);
 const label=shop?'工坊':s.mark[h]?'路标':!q.hp?'救援':goalLabel(s,h);
 if((!boss||s.run.veil)&&!finished(s,h)&&s.dive<0)compass(g,s,p,targetP,state.x,state.y,t,gold,label);
 if((!targetP||!nearComp(targetP,q)||finished(s,h)||s.dive>=0)&&q.hp&&sq(p,q)>361**2)compass(g,s,p,q,state.x,state.y,t,pcolors[1-h],'同伴');
 if(s.mark[1-h])compass(g,s,p,s.mark[1-h],state.x,state.y,t,pcolors[1-h],'集结');
 // health and expedition controls use the same anchors in every biome
 rect(g,98,13,311,69,29,dark,'#f6eabc90',2);
 disk(g,132,47,32,pcolors[h],'#fff8de',2);
 g.save();g.beginPath();g.arc(132,47,31,0,TAU);g.clip();g.translate(132,184);g.scale(1.45,1.45);
 drawHero(g,h,{t,move:0,dx:.04,dy:1,attack:0,hurt:0,jog:0});g.restore();
 txt(g,(h?'星弓':'岚刃')+' · '+(p.level+1)+' 级',178,34,20,white,'left');
 txt(g,p.hp+' / '+maxHp(s),389,34,19,white,'right');
 rect(g,176,51,215,13,7,'#0b2435');rect(g,176,51,215*p.hp/maxHp(s),13,7,p.hp<27?'#fe8174':pcolors[h]);
 rect(g,176,70,215,4,2,'#10223b');rect(g,176,70,215*clamp((score(s)-(gatesXp[p.level-1]||0))/max(1,(gatesXp[p.level]||1)-(gatesXp[p.level-1]||0)),0,1),4,2,gold);
 disk(g,450,48,32,dark,'#fbf1caa0',2);disk(g,442,48,11,'#ef5364','#ffd493',2);disk(g,456,42,10,'#ff7766','#ffd493',2);
 ell(g,443,33,10,5,'#8ce5a2');txt(g,s.berries,463,65,19,white,'center',760,ink);
 if(p.heal)arc(g,450,48,31,1-p.heal/145,white,4);
 if(boss){
   rect(g,501,13,385,66,24,dark);
   txt(g,NAMES[FOES[boss[1]]],542,35,22,white,'left');
   txt(g,s.run.veil?'封印':boss[12]?'眩晕':boss[11]?'破盾':'护盾',844,35,20,s.run.veil?'#ffac90':gold,'right');
   rect(g,525,54,335,11,6,'#072136');rect(g,525,54,335*boss[4]/boss[5],11,6,'#ff7968')
 }else{
   rect(g,512,17,355,53,25,dark);
   txt(g,s.dive>=0?roomName(s):p.i>=0?islands[p.i].name:'风之海',536,44,21,white,'left',735,null,103);
   txt(g,'海心 '+count(s.hearts)+'/3',717,44,20,gold,'right');
   for(let j=0;j<3;j++)star(g,746+39*j,44,16,has(s.hearts,j)?gold:'#425d73','#ffe296')
 }
 disk(g,953,48,32,dark,'#fbf1caa0',2);
 g.save();g.translate(953,48);g.scale(.83,.83);skillIcon(g,'book');g.restore();
 rect(g,1027,14,147,147,35,'#204a62db','#fff2c3de',3);
 if(s.dive>=0)floorMap(g,s,1034,20,132,118,h,true);else drawMap(g,s,1036,20,129,true,h);
 pill(g,1100,151,s.dive>=0?'遗迹图':'海图',81,white,18);
 if(s.cards.length){
   const pulse=.85+.15*sin(6*t);
   rect(g,38,102,188,62,28,'#973b27','#fff1bb',3);rect(g,40,103,184,56,26,grad(g,103,58,'#ffcf5a','#f88c3e'));
   star(g,73,130,23*pulse,'#fffad5','#b47131');txt(g,'选择强化',154,131,24,'#56351c')
   if(m.notice!==p.level){m.notice=p.level;fx.sound('bell')}
 }
 const o=stage(s),elapsed=s.t-(s.run.began??-999);
 const memo=!s.cards.length&&s.memo&&m.seenLetter!==s.memo[2];
 if(memo){
   rect(g,38,102,188,60,24,dark,'#fce9b8',2.5);
   envelope(g,76,131,1.31);
   txt(g,'同伴来信',151,131,22,white);
 }
 if(!p.down&&!s.cards.length&&!memo&&!s.run.live&&!s.run.veil&&elapsed>=5&&elapsed<159&&
   !['read','vow','boss','exit','end'].includes(o.type)&&!s.mark[h]){
   g.save();
   if(targetP.x<p.x-10)g.translate(434,0);
   g.globalAlpha=clamp(min((elapsed-5)/10,(159-elapsed)/21),0,1);
   rect(g,106,101,466,134,22,'#142e42e9','#f4d8989f',1.7);
   portrait(g,155,166,32,ART[o.voice],t,BOOKS[s.route].color);
   txt(g,SPEAKERS[o.voice],208,125,19,gold,'left');
   lines(g,o.text,208,155,343,19,white,25,580);g.restore();
 }
 if(!p.down){pad(g,m);for(const opt of inputs)control(g,opt,s,fx)}
 if(p.down) {
   rect(g,365,495,550,102,31,dark);
   txt(g,'等待同伴救援',640,528,29,white);txt(g,Math.ceil(p.down/30)+' 秒后在最近的营火复苏',640,568,22,gold);
 }
 if(!p.down){
   const o=stage(s),note=s.guide,marked=!!s.mark[h];
   const body=note?.txt||(shop?'抵达后点按共建，邀请搭档远程加入':marked?'路标已共享 · 点手记可取消标记':instruction(s,h));
   const title=note?.title||(shop?islands[shop.i].name+' · '+TRADES[STATIONS[shop.i].type].name:marked?'自定航线':o.name);
   const x=303,y=598;
   rect(g,x,y,598,99,24,'#112c40eb','#ffffd89c',1.8);
   rect(g,x+9,y+10,67,78,17,'#ffe7a720');
   postmark(g,x+42,y+48,23,gold,BOOKS[s.route].crest);
   txt(g,title,x+91,y+29,22,gold,'left',780,null,448);
   txt(g,body,x+91,y+68,23,white,'left',650,null,485);
   poly(g,[x+559,y+20,x+571,y+29,x+559,y+38],null,white,2.4);
 }
}
function worldMap(g,s,fx){
 panel(g,'');
 const h=fx.seat,p=s.p[h],t=fx.now,m=fx.mem,q=s.p[1-h],dive=s.dive>=0;
 rect(g,129,78,563,561,24,grad(g,75,559,'#24587c','#2192a5'),'#18607d',4);
 if(!dive){
   for(let j=0;j<8;j++){
     line(g,151+75*j,82,151+75*j,636,'#e9e9b81b',1.6);
     line(g,135,97+75*j,683,97+75*j,'#e9e9b81b',1.6)
   }
   drawMap(g,s,atlas.x,atlas.y,atlas.size,false,h);
   for(const a of islands){
     const q=toMap(a);
     const selected=a.i===m.selected;
     if(selected)disk(g,q.x,q.y,39+sin(t*3)*3,null,'#ffdc85',3.5);
     txt(g,a.name,q.x,q.y+a.h*.019+17,19,selected?gold:white,'center',680,'#173553');
   }
 }else{
   const v=activeVault(s);
   rect(g,134,83,553,551,19,v.ink);
   txt(g,v.name,407,124,28,white);
   floorMap(g,s,139,147,543,420,h,false);
   txt(g,'金线指路  ·  红点危险  ·  金箱藏有遗宝',409,600,20,white);
 }
 const a=islands[m.selected],lit=a&&has(s.camps,a.i);
 const title=dive?roomName(s):a?.name||'风之海',next=goal(s,h);
 txt(g,dive?'遗迹图':'航海图',736,109,24,'#8c663c','left');
 txt(g,dive?'遗宝 '+count(s.echoes)+' / 8':'发现 '+count(s.seen)+' / 12',1053,109,21,'#926541','right');
 txt(g,title,735,178,35,ink,'left');
 const prompt=dive?mainTask(s).name:next.i===m.selected?'主线 · '+mainTask(s).name:a?.guide||'点岛屿查看营地，点海面标位置';
 txt(g,prompt,735,233,23,'#425a59','left',660,null,386);
 if(dive){
   lines(g,instruction(s,h),733,288,366,22,ink,33);
 }else if(a){
   txt(g,'距离约 '+round(len(p,a)/25)+' 米',737,278,21,ink,'left');
   pill(g,1013,278,has(s.fair.won,a.i)?'重访工坊':'标记工坊',181,white,21,'#28787b');
   txt(g,lit?'营火已点燃':'营火未点燃',737,334,21,lit?'#168078':'#945636','left');
   const starLit=has(s.stars,a.i);
   pill(g,1013,334,starLit?'星灯已点亮':'标记星灯',181,white,21,starLit?'#818d77':'#a86d38');
 }else txt(g,'金星是主线，橙色路标双方可见',735,308,20,ink,'left');
 line(g,735,372,1101,372,'#caab6b',1.8);
 txt(g,'同伴   '+(dive?roomName(s):q.i<0?'风之海':islands[q.i].name),734,395,21,ink,'left');
 txt(g,round(len(p,q)/25)+' 米',1104,395,21,ink,'right');
 button(g,p.travel?'传送冷却 '+Math.ceil(p.travel/30)+' 秒':'前往同伴身边',734,423,368,!p.travel&&!!q.hp,'#40749a');
 if(dive){
   button(g,s.run.live?'战斗结束后可离开':m.leavePrompt===s.rev?'再次点按，两人一起离开':'返回地面',734,517,368,!s.run.live,'#a45d43');
   txt(g,'保留进度，再次进入可继续',918,614,20,'#805a38');
 }else{
   button(g,a?lit?'传送至营火':'标记营地':'返回当前任务',734,512,368,!lit||!p.travel);
   txt(g,'清除路标，继续主线指引',918,611,20,'#805a38');
 }
}
function cards(g,s,fx){
 panel(g,'星辉赐福');
 const p=s.p[fx.seat],t=fx.now;
 txt(g,'选一项强化，效果保留至本次远航结束',579,101,22,'#825937','left');
 for(let j=0;j<s.cards.length;j++){
   const i=s.cards[j],card=talents[i],lev=p.mods[i],col=card[3],x=140+342*j,y=170+Math.sin(t*2+j)*3;
   rect(g,x,y+8,313,388,24,'#9976466e');
   rect(g,x,y,313,388,24,grad(g,y,395,'#193247','#2d4960'),'#fff9dd',3);
   rect(g,x+10,y+10,293,368,17,null,col,2);
   pill(g,x+78,y+44,card[2],91,white,20,col);
   const a=x+156;
   glow(g,a,y+136,100,col+'dd');
   g.save();g.translate(a,y+136);g.rotate(Math.PI/4);rect(g,-43,-43,86,86,19,col,'#ffecad',3);g.restore();
   g.save();g.translate(a,y+136);g.scale(1.24,1.24);skillIcon(g,card[4]);g.restore();
   for(let k=0;k<3;k++)star(g,a+33*(k-1),y+209,13,k<=lev?gold:'#456474');
   txt(g,card[0]+'  '+['Ⅰ','Ⅱ','Ⅲ'][lev],a,y+249,28,white);
   txt(g,card[1],a,y+298,21,'#f7f4e3','center',530,null,274);
   txt(g,lev?'叠加至第 '+(lev+1)+' 层':'获得新能力',a,y+348,20,lev?gold:'#8af1df')
 }
 txt(g,'队友可以继续行动，关闭后随时再选',640,609,21,'#705237');
}
export function draw(g,s,fx){
 if(!s)return;
 const state=scene(g,s,fx),m=fx.mem,h=fx.seat;
 if(joined(s,h)){
   if(m.panel!=='work'){focus(m,'work');m.activeDesk=null}
   fairDraw(g,s,fx);return;
 }
 if(m.panel==='work')focus(m,'');
 if(!mainTask(s).page)warmArt(s.route);
 if(s.p[h].panel===s.rev&&isLock(stage(s))){
   if(m.activeDesk!==s.rev&&m.dismiss!==s.rev){
     m.activeDesk=s.rev;m.album=null;m.lastDesk=stage(s);focus(m,'desk');
   }
 }else{
   if(m.panel==='desk'){
     if(s.memo&&m.lastDesk?.type==='read'&&s.memo[0]===m.lastDesk.book&&s.memo[1]===m.lastDesk.page&&m.finishedLetter!==m.activeDesk){
       m.memorial=m.lastDesk;m.seenLetter=s.memo[2];focus(m,'memo');
     }else focus(m,'');
   }
   m.activeDesk=m.dismiss=null;
 }
 const which=m.panel;
 if(which==='desk')drawDesk(g,s,fx);
 else if(which==='memo')letterPage(g,s,fx,m.memorial,'keepsake');
 else if(which==='map')worldMap(g,s,fx);
 else if(which==='log')notebook(g,s,fx);
 else if(which==='cards'&&s.cards.length)cards(g,s,fx);
 else {if(which)m.panel='';summary(g,s,fx,state);inviteMsg(g,s,fx)}
}
