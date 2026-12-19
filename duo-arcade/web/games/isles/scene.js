import {drawInkWhale} from './post.js';
import {landmarks,storyProp} from './setpieces.js';
import {cave,caveAir} from './caves.js';
import {TAU,SIDE,clamp,rand,ring,mapFor,land,islands,point,has,sq,len,around,gates,finalGates,camp,actors,NAMES,BOSSES,FOES} from './world.js';
import {ell,disk,line,poly,rect,grad,glow,star,txt,arc,pill,teal,orange,ink,paper,pcolors} from './paint.js';
import {drawHero} from './heroes.js';
import {drawFoe,drawVillager} from './cast.js';
import {drawBoat} from './wildlife.js';
import {night,day,maxHp,speed} from './rules.js';
import {neighbourhood,drawShop} from './town.js';
import {terrain,trees,decor,wildlife,shrine} from './terrain.js';
const {abs,sqrt,floor,sin,cos,min,max,round,PI,exp,hypot,atan2}=Math;
import {predict} from './motion.js';
import {built} from './districts.js';
import {trail,waveArt,parry,targetHint} from './combat.js';
function heroes(g,o,s,me,t){
 const h=o.hero,walking=hypot(o.u,o.v),c=pcolors[h],fly=o.i<0;
 g.save();g.translate(o.x,o.y);
 if(!fly){
   if(walking>.18){
     for(let j=0;j<4;j++){
       const f=(o.jog/TAU*1.7+j*.27)%1,side=j%2?-11:11;
       const x=-o.u*45*f+o.dy*side,y=-o.v*45*f+o.dx*side;
       ell(g,x,y,(3+f*5)*walking,2+2*f,'rgba(255,241,175,'+(.53*(1-f))+')');
     }
   }
   ell(g,0,1,37,12,'#19334848');
   ell(g,0,1,27,7,'#17402d4b');
   if(me===h)ell(g,0,0,38,13,null,c,2.4)
 }
 if(o.ward||o.surge||o.casting){
   const col=o.surge?'#ffda6d':c;
   glow(g,0,-30,77,col+'88');disk(g,0,-36,55,col+'28',col,2);star(g,sin(t*4)*41,-33+cos(t*4)*33,9,col);
 }
 if(o.dodge){
   for(let j=-2;j<=2;j++)line(g,-o.dx*22+j*9,-27-o.dy*20+9*j,-o.dx*123+j*16,-27-o.dy*123+j*14,c+'a9',5);
 }
 const dir=o.dx>=0?1:-1;
 if(fly){
   g.translate(0,sin(t*3+3*h)*3);drawBoat(g,h,t,dir,walking,'back',built(s,2));
 }
 g.save();
 if(o.down){g.rotate(.9);g.globalAlpha=.62}
 if(fly){g.translate(0,-6);g.scale(.87,.87)}
 else g.scale(1.13,1.13);
 if(o.dodge)g.rotate(o.dx*.11);
 if(o.casting&&!fly)g.translate(0,-14*sin(PI*o.casting/23));
 drawHero(g,h,{t,dx:o.dx,dy:o.dy,move:fly?0:walking,jog:o.jog,combo:o.combo,
   attack:o.atk?1-o.atk/(h?17.1:13.1):0,hurt:o.hurt/14,cast:o.casting?1-o.casting/23.2:0,
   reach:o.act?1-min(1,o.act/16):0,dash:o.dodge?1-o.dodge/9.2:0,flowers:built(s,1),forge:built(s,0)});
 g.restore();
 if(fly)drawBoat(g,h,t,dir,walking,'front',built(s,2));
 if(built(s,3)){
   const u=t*2+h*PI;
   g.save();g.translate(-dir*(58+cos(u)*12),-58+sin(u*1.34)*17);
   g.scale(.88,.88);
   drawVillager(g,'moth',{t:t+h,dx:o.dx,dy:o.dy,move:walking,jog:o.jog});
   g.restore();
 }
 const y=fly?-123:-146;
 if(o.down)pill(g,0,-78,'救援 '+Math.ceil(o.down/30),95,'#ffddd1',22,'#a63649');
 else{
   if(h===me)poly(g,[-9,y-9,9,y-9,0,y],c,ink,2);
   else pill(g,0,y-3,'搭档',64,c,18);
   if(o.hp<maxHp(s)){
     rect(g,-29,y-24,58,7,3,'#242b42');rect(g,-28,y-23,max(0,56*o.hp/maxHp(s)),5,3,c);
   }
 }
 g.restore()
}
function villagers(g,o,s,t){
 g.save();g.translate(o.x,o.y);
 ell(g,0,2,31,8,'#20533645');drawVillager(g,o.kind,{t:t+o.id,dx:o.id%2?-1:.45,dy:1,jog:0,move:0,hurt:0,attack:0});
 const a=has(s.jobs,o.id);
 pill(g,0,-109,NAMES[o.kind],150,'#fff7dd',19);
 if(!a){
   const dy=-147+sin(t*3.3)*4;
   disk(g,0,dy,16,'#ffc844','#fffce3',3);txt(g,'!',0,dy+1,24,'#844626');
 }
 g.restore()
}
function monsters(g,o,t,s){
 const f=o.f,b=f[1]>=5,c=b?'#ff6c53':'#f4595d';
 g.save();g.translate(o.x,o.y);const whale=f[1]===8,elite=!!f[13],h=whale?206:b?179:elite?105:82;
 ell(g,0,0,b?66:31,b?17:8,'#21264347');
 if(b&&!f[11]){ell(g,0,-5,93,29,'#76d6ff58','#cafffe',3);glow(g,0,-68,102,'#91d6ff55')}
 if(f[10])g.translate(sin(f[10]*3)*3,0);
 const pose={t:t+f[0]*1.7,dx:f[6]*.01,dy:f[7]*.01,move:f[8],jog:t*11+f[0],attack:f[9]?1-min(.96,f[9]/(b?30:19)):0,hurt:f[10]/9,phase:s.run.phase};
 if(whale)drawInkWhale(g,pose);
 else if(elite){
   glow(g,0,-45,79,'#c546898a');
   g.save();g.scale(1.28,1.28);drawFoe(g,FOES[f[1]],pose);g.restore();
   for(const j of [-1,1])star(g,j*42,-91,10,'#ffca54',ink);
 }else drawFoe(g,FOES[f[1]],pose);
 if(f[4]<f[5]||b){
   const w=b?133:55;rect(g,-w/2,-h,w,10,5,'#431938ab');rect(g,-w/2+2,-h+2,(w-4)*f[4]/f[5],6,3,c);
 }
 if(b&&o.y-s.p[0].y>-78&&o.y-s.p[1].y>-78)pill(g,0,-h-23,s.run.veil?'封印':f[12]?'眩晕':f[11]?'破盾':'护盾',70,f[11]?'#ffdd9f':'#bdf9ff',19);
 else if(!b&&f[9]>0)txt(g,'!',0,-h-12,28,'#fff0ae','center',900,'#d23140');
 g.restore();
}
function danger(g,s,t){
 for(const [x,y,r,k,left,total,u,v,spd] of s.hits){
   const c=['#fb4f35','#c93643','#6966e8','#ff4828','#bc4cb5'][k];
   if(left>0){
     if(spd){
       line(g,x,y,x+u*3.3,y+v*3.3,c+'55',30);line(g,x,y,x+u*3.3,y+v*3.3,'#fff4f0ad',2);
     }else{
       disk(g,x,y,r,c+'50',c,3);disk(g,x,y,r*(1-left/total),c+'66');arc(g,x,y,r,1-left/total,'#fff8d7',6);
     }
   }else if(spd){
     glow(g,x,y,r*1.5,c+'dc');line(g,x,y,x-u*.52,y-v*.52,c,21);
     disk(g,x,y,r*.62,c,'#fff4e7',4);star(g,x,y,r*.45,'#fef0bb')
   }
 }
}
function effects(g,s,fx,cx,cy){
 const m=fx.mem;
 let latest=m.lastEffect||0;
 const damage=new Map();
 for(const e of s.events)if(e[8]!=null){
   const v=damage.get(e[8]);
   damage.set(e[8],{no:e[0],sum:e[5]+(v?.sum||0),combo:e[1]==='duet'||v?.combo});
 }
 for(const e of s.events){
   const [no,k,x,y,h,amount,at,life]=e,a=clamp((s.t-at+min(1,fx.age*30))/life,0,1),color=h===-1?'#fff2c0':pcolors[h];
   if(no>(m.lastEffect||0)&&s.t-at<6){
     const name={hit:'hit',hurt:'bad',duet:'note4',gem:'good',star:'bell',together:'win',coin:'coin',dash:'dash',rain:'bell',spin:'boom',pick:'pop',portal:'good',fire:'good',heal:'note5',summon:'boom',echo:'note3',shock:'boom',wake:'note4',appear:'pop',stamp:'good',desk:'tap'}[k];
     if(name)fx.sound(name);
     else if(k==='braid'||k==='parry')fx.sound(k==='braid'?'note7':'note5');
     if(h===fx.seat&&['hurt','gem','star','together','dash'].includes(k))fx.buzz(k==='hurt'?26:12);
     if(k==='hurt'&&h===fx.seat||k==='together'||k==='summon')m.shake=fx.now+.15;
   }
   latest=max(no,latest);
   const combined=damage.get(e[8]);
   if(combined&&combined.no!==no)continue;
   const val=combined?.sum??amount;
   g.save();g.translate(x,y);g.globalAlpha=min(1,(1-a)*3.4);
   if(k==='hit'||k==='duet'||k==='hurt'||k==='heal'||k==='coin'){
     const big=k==='duet'||val>55;
     const dx=(no%3-1)*21,dy=-80-62*sqrt(a),size=(big?31:25)+6*sin(a*PI);
     const c=k==='heal'?'#88ffaf':k==='hurt'?'#ffaaa0':k==='coin'||k==='duet'?'#ffe05b':'#fff9d9';
     txt(g,(k==='heal'||k==='coin'?'+':k==='hurt'?'−':'')+val,dx,dy,size,c,'center',900,'#4c3040');
     if(big&&combined?.combo)txt(g,'合击',dx,dy-30,18,c,'center',800,'#55344d');
     for(let j=0;j<5;j++)star(g,cos(j*1.23)*42*a,-37+sin(j*1.23)*43*a,8*(1-a),c);
   }else if(k==='spin'||k==='rain'||k==='braid'||k==='together'){
     waveArt(g,k,val,a,fx);
   }else if(k==='parry'){
     parry(g,a,color);
   }else if(k==='shock'||k==='summon'){
     const r=k==='summon'?280:val,c=k==='shock'?'#ff8253':k==='rain'?'#ffdc67':k==='together'?'#fff2ba':color;
     disk(g,0,0,r*sqrt(a),c+'30',c,3);
     for(let j=0;j<3;j++)arc(g,0,0,r*sqrt(a)*.86,.26,c,(1-a)*14+1,(a*1.4+j/3)*TAU);
   }else if(k==='slash'||k==='bolt'||k==='echo'||k==='burst'){
     if(s.p[h])trail(g,k,h,a,s.p[h],x,y);
   }else if(k!=='dash'){
     glow(g,0,-40,112*(1-a)+20,color+'9b');
     for(let j=0;j<14;j++)star(g,cos(j*.449)*72*sqrt(a),-20+sin(j*.449)*60*sqrt(a)-a*66,5+sin(a*PI)*7,j%3?'#fff5ba':color);
   }
   g.restore();
 }
 m.lastEffect=latest;
}
function weather(g,s,p,cx,cy,tm,fx){
 const dim=night(s.t),phase=day(s.t);
 if(dim>.01){
   if(!fx.mem.moon){
     const a=g.createRadialGradient(640,365,92,640,365,754);
     a.addColorStop(0,'#11225d17');a.addColorStop(.52,'#1528643b');a.addColorStop(1,'#100f4a77');
     fx.mem.moon=a;
   }
   g.save();g.globalAlpha=dim;g.fillStyle=fx.mem.moon;g.fillRect(0,0,1280,720);g.restore();
 }else if(phase>.52&&phase<.63){
   g.fillStyle='#ffd45117';g.fillRect(0,0,1280,720);
 }
 if(fx.reduceMotion)return;
 const snow=p.i===4,rain=p.i!==3&&!snow&&(s.t+1125)%7720>6880,petals=p.i===5||p.i===7||p.i===3;
 if(rain||snow||petals){
   for(let j=0;j<(rain?89:38);j++){
     const y=((j*738.04+tm*(rain?632:snow?54:78)-cy*.36+48000)%776)-30,x=((j*119.7+tm*(rain?-286:47)-cx*.33+46000)%1360)-40;
     if(rain)line(g,x,y,x+10,y-24,'#eaffff9b',1.8);
     else if(snow)disk(g,x+9*sin(tm+j),y,1.6+j%4*.56,'#ffffffd1');
     else ell(g,x+sin(tm*2+j)*31,y,4.4,1.8,p.i===3?'#ffe172':'#ffcce5');
   }
 }else for(let j=0;j<15;j++){
   const x=(j*729+tm*16-cx*.38+45000)%1320,y=(j*267-tm*12-cy*.56+1e7)%750;
   const r=1.8+sin(j*7+tm*1.9)*1.5;
   disk(g,x,y,r,'#fffcacbd');if(dim>.24)glow(g,x,y,13,'#fff76196');
 }
}
export function scene(g,s,fx){
 const m=fx.mem,h=fx.seat,t=fx.now;
 const players=[predict(s,0,fx),predict(s,1,fx)],p=players[h],ally=players[1-h];
 const town=s.dive<0?clamp(1-max(0,len(p,islands[0])-186)/445,0,1):0;
 let x=round(p.x),y=round(p.y-30-62*town);
 if(!fx.reduceMotion&&m.shake>t){x+=round(sin(123*t)*4);y+=round(sin(193*t)*3)}
 const nodes=[],air=[];g.save();g.translate(640-x,360-y);
 if(s.dive>=0)cave(g,s,fx,x,y,t,nodes);
 else{
   m.cavern=null;
   terrain(g,s,m,x,y,t,nodes,air);
   neighbourhood(g,s,p,x,y,t,nodes,night(s.t));
   trees(g,s,m,x,y,p,t,nodes);
   for(const a of actors)if(sq(p,a)<900**2)nodes.push({...a,npc:true,order:a.y});
 }
 landmarks(g,s,fx,nodes,x,y,t);
 for(const a of players)if(sq(a,p)<875**2)nodes.push(a);
 for(const f of s.f){
   let old=fx.prev?.f?.find(a=>a[0]===f[0]),alpha=1-min(1,fx.alpha);
   let ax=f[2]+(old?old[2]-f[2]:0)*alpha,ay=f[3]+(old?old[3]-f[3]:0)*alpha;
   if(abs(ax-x)<775&&abs(ay-y)<555)nodes.push({x:ax,y:ay,order:ay,f});
 }
 if(s.act[3]===1||s.act[3]>=3){
   const [_,ax,ay]=s.act;
   ell(g,ax,ay+6,55+4*sin(t*4),20,'#fff79d5b','#fff5ab',4)
 }
 targetHint(g,s,t,h);
 danger(g,s,t);
 nodes.sort((a,b)=>a.order-b.order);
 for(const o of nodes){
   if(o.hero!=null)heroes(g,o,s,h,t);
   else if(o.shop)drawShop(g,o,s,t);
   else if(o.npc)villagers(g,o,s,t);
   else if(o.f)monsters(g,o,t,s);
   else if(o.story)storyProp(g,o,s,t);
   else if(o.animal){if(o.kind!=='whale'||!s.run.live)wildlife(g,o,t)}
   else decor(g,o,s,t);
 }
 for(const o of air)wildlife(g,o,t);
 g.restore();if(s.dive>=0)caveAir(g,s,t,fx,x,y);else weather(g,s,p,x,y,t,fx);
 g.save();g.translate(640-x,360-y);effects(g,s,fx,x,y);g.restore();
 m.environment=s.f.some(a=>a[1]>4)?'boss':s.dive>=0?'night':p.i<0?'ocean':night(s.t)>.56?'night':'forest';
 return {p,ally,x,y};
}
