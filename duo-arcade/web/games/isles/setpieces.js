import {TAU,sq,len,clamp,actors,has,NAMES,point} from './world.js';
import {goal,stage,seaHazards,finished,sealSpot,near,who,actionName,lockTitle} from './navigation.js';
import {BOOKS} from './story.js';
import {ell,disk,poly,rect,line,star,arc,pill,txt,glow,grad,pcolors,ink} from './paint.js';
import {sprite,shrine} from './terrain.js';
import {drawInkWhale,drawPost} from './post.js';
import {drawAnimal} from './wildlife.js';
const {PI,sin,cos,max,min,abs,round,atan2}=Math;
const light='#fff7cb',gold='#ffce57',bronze='#9f562c',night='#182a4b',blue='#1b7185',aqua='#91f8e3';
const syms={ice:'冰',gear:'星',song:'音',pipe:'光',cargo:'箱',letter:'信'};
const heights={plate:0,postbox:98,bottle:63,courier:80,ark:128,satchel:66,hive:95,wreck:144,vault:169,ore:83,flower:44,lamp:115,ink:197,deer:79,desk:102};
export function envelope(g,x,y,z=1,c='#bf3946'){
 g.save();g.translate(x,y);g.scale(z,z);
 rect(g,-19,-13,38,27,4,'#f6d69a','#874642',2.4);
 poly(g,[-17,11,0,-3,17,11],light,bronze,1.2);
 poly(g,[-17,-11,17,-11,1,3],light,'#cb8a45',1.9);
 disk(g,0,0,5,c,'#7c3739',1.4);star(g,0,0,3.7,light);
 g.restore();
}
function machine(g,o,t){
 const key=o.code.split(':')[0],c=BOOKS[o.book].color;
 ell(g,0,1,61,17,'#16273d60');
 for(let j=0;j<3;j++){
   const r=51-9*j,y=-3-j*9;
   ell(g,0,y+2,r,14,'#a25e37',ink,2);
   ell(g,0,y-3,r,12,j===1?gold:'#ffefb9',bronze,2);
 }
 rect(g,-19,-57,38,32,6,bronze,night,2);
 rect(g,-12,-54,24,26,4,c,'#fff89e',2.3);
 disk(g,0,-61,42,bronze,night,3.7);
 disk(g,0,-65,40,grad(g,-106,82,'#ffeda1','#da823b'),bronze,2);
 disk(g,0,-65,31,grad(g,-98,57,c,'#19384b'),light,1.7);
 for(let j=0;j<12;j++){
   const a=j*TAU/12+t*.63;
   disk(g,35*cos(a),-65+35*sin(a),2.8,j%3?'#a6562e':light);
 }
 g.save();g.translate(0,-65);
 if(key==='gear'){
   for(let j=0;j<8;j++){g.rotate(TAU/8);rect(g,-5,13,10,11,1.6,gold)}
   disk(g,0,0,17,gold);disk(g,0,0,9,c);star(g,0,0,8,light);
 }else if(key==='ice'){
   for(let j=0;j<6;j++){g.rotate(PI/3);line(g,0,0,0,-22,aqua,3.4);line(g,0,-9,7,-16,aqua,3);line(g,0,-9,-7,-16,aqua,3)}
 }else if(key==='letter')envelope(g,0,0,1.05);
 else if(key==='song'){
   line(g,-8,-14,-8,13,light,4.5);line(g,13,-18,13,9,light,4.5);line(g,-7,-12,13,-17,light,7);
   ell(g,-13,13,8,6,light);ell(g,8,8,8,6,light);
 }else if(key==='cargo'){
   rect(g,-16,-16,32,32,4,'#bf7642',light,3);line(g,-14,0,14,0,gold,4);line(g,0,-14,0,14,gold,4);
 }else{
   line(g,-20,6,0,6,aqua,9);line(g,0,6,0,-9,aqua,9);line(g,0,-9,20,-9,aqua,9);
   star(g,14,-9,11,light);
 }
 g.restore();
 for(const j of [-1,1]){
   poly(g,[j*35,-78,j*62,-85,j*51,-67,j*69,-72,j*53,-54,j*35,-49],light,bronze,2.6);
   line(g,j*40,-62,j*53,-73,gold,2.6);
 }
 star(g,-22,-93,10+sin(t*4)*3,'#fffdd3');
}
function ripple(g,u,v,r,t,c=gold){
 const f=(t*.71)%1;
 ell(g,u,v+3,r,0.39*r,c+'48',light,2.7);
 ell(g,u,v,r*.86,r*.34,null,c,2);
 g.save();g.globalAlpha*=1-f;ell(g,u,v,r*(1+f*.45),r*.39*(1+f*.45),null,c,3);g.restore();
 for(let j=0;j<6;j++){
   let a=t*1.1+j*TAU/6;star(g,u+r*cos(a),v+.39*r*sin(a),4.5,j%2?c:light);
 }
}
function pad(g,p,h,n,s,t,c=pcolors[h],title=who(h)){
 const on=near(p,s.p[h],101);
 g.save();g.translate(p.x,p.y);
 ell(g,0,6,82,44,'#986248','#553c49',2.5);ell(g,0,0,82,44,'#e7c784',light,2);
 ell(g,0,0,69,36,on?c:night,bronze,3);
 ell(g,0,0,57,31,null,c,2);
 if(on)glow(g,0,0,91,c+'8a');
 g.save();g.scale(1,.52);
 for(let j=0;j<8;j++)star(g,62*sin(j*.785+t*.3),62*cos(j*.785+t*.3),7,c);
 star(g,0,0,35,on?light:c);
 if(n>0)arc(g,0,0,78,n,light,8);
 g.restore();
 if(!on)pill(g,0,-62,title,Math.max(86,23*title.length+18),c,20);
 g.restore();
}
function buoy(g,p,t,n,full){
 g.save();g.translate(p.x,p.y);
 const drift=sin(t*3+n)*6;
 if(!full)g.globalAlpha=.43;
 ell(g,0,4,119,63,'#ffef8e38',light,3.6);ell(g,0,3,102,53,null,gold,2.4);
 for(const j of [-1,1]){
   g.save();g.translate(105*j,drift);g.scale(j,1);
   ell(g,0,4,26,9,'#24445160');
   rect(g,-4,-105,8,99,3,'#9a573c','#f8db95',1.8);
   poly(g,[-4,-96,-56,-79,-25,-72,-35,-59,-4,-64],j<0?'#f4845d':'#1a9c94',light,2.5);
   ell(g,0,-7,19,11,bronze,night,2);ell(g,0,-12,19,10,light,bronze,2);
   disk(g,0,-106,8,gold,bronze,2);star(g,1,-111,10,light);g.restore();
 }
 glow(g,0,-24,88,'#fff66977');
 star(g,0,-30+drift,40,gold,bronze);star(g,0,-30+drift,28,light);
 if(full)pill(g,0,-100,'浮标 '+n,96,light,20);
 g.restore();
}
function hazard(g,a,t){
 g.save();g.translate(a.x,a.y);
 const cold=a.id==='ice',fire=a.id==='heat',r=a.r;
 ell(g,0,0,r+4,.67*r,'#a32a4949','#ff7562',3.4);
 if(cold){
   poly(g,[-53,4,-30,-29,-19,-71,3,-39,21,-48,56,3,36,26,-24,23],'#73baf0',light,2.5);
   poly(g,[-53,4,-30,-30,-19,-71,1,-27,-17,-18,-12,1],'#e6fffa');
   poly(g,[22,-48,36,-5,55,3,37,-30],'#e6fffa');
 }else{
   g.save();g.scale(1,.66);
   disk(g,0,0,r*.85,fire?'#ff81476e':'#2f437c90');
   for(let j=0;j<7;j++)arc(g,0,0,r*(.27+.11*j),.32,fire?(j%2?gold:'#ffc78b'):(j%2?'#9af7ff':'#66b3d7'),5,t*3.8-j*.52);
   g.restore();
   if(fire)for(let j=0;j<7;j++){
     const f=(t*.67+j/7)%1;
     g.globalAlpha=1-f;disk(g,27*cos(j*2.4+t),-f*82,10+f*13,'#fff0bf92');
   }
 }
 g.globalAlpha=1;poly(g,[0,-31,16,-5,-16,-5],'#e8513b',light,2.1);
 line(g,0,-22,0,-16,light,3);disk(g,0,-11,1.8,light);g.restore();
}
function barrier(g,p,h,n,t){
 const c=pcolors[h];
 g.save();g.translate(p.x,p.y);ripple(g,0,0,n===1?103:76,t,c);
 if(n===0){
   for(let j=0;j<6;j++){
     g.save();g.rotate(j*TAU/6);
     poly(g,[-8,0,-25,-39,-8,-72,-11,-36,9,-32,10,4],'#62438b','#2a3152',2);
     poly(g,[-17,-23,-45,-31,-10,-44],'#84b05e',night,2);
     g.restore();
   }
   disk(g,0,-23,28,night,c,4);star(g,0,-23,22,c);
 }else if(n===1){
   for(let j=-3;j<=3;j++){
     g.save();g.rotate(j*.36);ell(g,0,-36,16,37,j%2?'#ddacfa':'#ffe9c5','#905296',2);g.restore();
   }
   glow(g,0,-21,57,c+'bc');disk(g,0,-20,23,c,light,3);star(g,-9,-29,10,light);
 }else if(n===2){
   const f=sin(t*6)*16;
   poly(g,[0,5,-46,-21,-21,-63,-18,-32,13,-92+f,21,-39,44,-57,36,-11], '#f46437',bronze,3);
   star(g,0,-33,39,'#ffe65b');star(g,0,-35,26,light);
 }else{glow(g,0,-50,70,c+'80');envelope(g,0,-48+sin(t*4)*9,2)}
 pill(g,0,-103,who(h)+' · '+['割藤','追潮','焰种','旧信'][n],139,c);
 g.restore();
}
const postProps=['courier','postbox','bottle','ark','wreck','hive','satchel','vault'];
export function storyProp(g,item,s,t){
 const {icon,x,y,caption,side,boat,active}=item;
 const o=stage(s),c=side==null?gold:pcolors[side],h=heights[icon]||82;
 g.save();g.translate(x,y);
 if(item.fade)g.globalAlpha=.7;
 if(!boat)ell(g,0,3,Math.max(23,h*.43),h*.107,'#1c284b43');
 else{
   ell(g,0,0,h*.53,h*.14,'#064c7e4d','#eaf9ff9b',2.2);
   ell(g,-6,-4,h*.55,h*.13,null,'#d7feff89',1.7);g.translate(0,4*sin(t*2.6));
 }
 if(icon==='desk')machine(g,o,t);
 else if(icon==='ink')drawInkWhale(g,{t,dx:1,dy:0,move:.35,jog:t*2,attack:0,hurt:0,phase:3});
 else if(icon==='deer')drawAnimal(g,'deer',t,3);
 else if(postProps.includes(icon))drawPost(g,icon,t,o.page+1);
 else sprite(g,icon,3);
 if(!item.fade&&caption){
   const y=-h-24+sin(t*3)*3;
   pill(g,0,y,caption,max(76,min(206,caption.length*21+23)),c,20);
   if(active)envelope(g,0,y-37,.84);
 }
 if(active&&s.run.ship){
   const hp=s.run.ship.hp;
   rect(g,-65,-h-48,130,11,5,night);
   rect(g,-63,-h-46,hp*1.26,7,4,hp>50?aqua:'#ff8664');
 }
 g.restore();
}
function finder(g,p,a,t){
 const angle=atan2(a.y-p.y,a.x-p.x),d=len(p,a),f=clamp(1-d/310,0,1);
 g.save();g.translate(p.x,p.y+1);
 const r=55+(t*(.8+f)*56)%108;
 g.globalAlpha=1-(r-55)/115;
 disk(g,0,0,r,null,gold,3);
 g.globalAlpha=1;
 arc(g,0,0,74,.22,light,5,angle-.69);
 g.rotate(angle);g.translate(82+sin(t*5)*4,0);
 poly(g,[-8,-12,14,0,-8,12,-3,0],gold,bronze,2);
 g.restore();
}
function soften(nodes,a){
 for(const item of nodes){
   if(item.animal||item.camp!=null||item.star||item.kind==='chest')continue;
   const w=item.w||35,h=item.h||100;
   if(abs(item.x-a.x)<w*.5+52&&item.y>=a.y-73&&item.y-h<a.y+75)item.fade=true;
 }
}
export function landmarks(g,s,fx,nodes,cx,cy,t){
 const o=stage(s),h=fx.seat,p=s.p[h],r=s.run;
 const visible=a=>a&&abs(a.x-cx)<821&&abs(a.y-cy)<636;
 const place=(a,icon,caption,side=null,active=false)=>{
   if(!visible(a))return;
   const c=side==null?gold:pcolors[side];
   ripple(g,a.x,a.y,icon==='vault'?115:68,t,c);soften(nodes,a);
   if(actors.some(q=>q.kind===icon&&sq(q,a)<120**2))return;
   const fade=Math.abs(p.x-a.x)<50&&p.y<=a.y&&p.y>a.y-(heights[icon]||80);
   nodes.push({x:a.x,y:a.y,order:a.y+.2,side,caption,story:true,icon,active,boat:a.i<0,fade});
 };
 if(o.type==='boss'&&r.live){
   if(!r.veil)return;
   for(let j=0;j<2;j++){
     if(finished(s,j))continue;
     const a=sealSpot(s,o,j);
     if(visible(a)){
       barrier(g,a,j,o.n,t);
       if(o.n===1&&r.sync)arc(g,a.x,a.y,110,r.sync/29,light,6);
     }
   }
 }else if(o.pads){
   if(o.type==='boss'&&o.n<3||o.type==='end'){
     if(visible(o.place))shrine(g,s,o.n??3,t);
     return;
   }
   if(o.type==='enter')place(o.place,'vault',o.name);
   if(o.type==='boss'&&o.n===3&&visible(o.place)){
     glow(g,o.place.x,o.place.y,227,'#7b3bea9c');envelope(g,o.place.x,o.place.y-47+sin(t*2.7)*6,2.1);
   }
   for(let j=0;j<2;j++)if(visible(o.pads[j]))pad(g,o.pads[j],j,r.sync/39,s,t);
 }else if(o.type==='trail'){
   for(let j=0;j<2;j++){
     const a=o.legs[j][r.a[j]];
     if(!visible(a))continue;
     if(o.hidden){
       if(j===h&&near(p,a,330))finder(g,p,a,t);
       if(!near(s.p[j],a,143))continue;
     }
     place(a,o.icon,who(j)+' · '+actionName(o,r),j);
   }
 }else if(o.type==='sail'){
   const n=r.a[h],next=o.path[n+1],a=o.path[n];
   if(a){
     if(visible(next))buoy(g,next,t,n+2,false);
     if(visible(a))buoy(g,a,t,n+1,true);
     for(const v of seaHazards(s,h))if(visible(v))hazard(g,v,t);
   }
 }else if(o.type==='escort'&&r.ship){
   const b=r.ship;
   if(visible(b)){
     disk(g,b.x,b.y,385,'#a6ffc817','#f2ffe490',2);
     let q=o.path[b.j+1];
     if(q){
       const ang=atan2(q.y-b.y,q.x-b.x);
       for(let j=0;j<5;j++){
         const d=126+((t*1.8+j)%5)*36;
         star(g,b.x+d*cos(ang),b.y+d*sin(ang),8,light);
       }
     }
     place(b,o.icon,b.hp?'护送中':'待修复',null,true);
   }
 }else if(o.type==='board')place(o.place,'desk',lockTitle(o));
 else if(o.type==='raid'){
   if(!r.live)place(o.place,o.icon,'迎战 · '+o.waves.length+' 波');
   else if(visible(o.place))ripple(g,o.place.x,o.place.y,126,t,'#e88363');
 }else place(o.place,o.icon||'postbox',o.type==='read'?(o.icon==='courier'?NAMES.courier:actionName(o,r)):actionName(o,r),null,true);
}
