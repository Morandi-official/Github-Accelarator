// Combat strokes are anchored to world-space contacts. Curves grow on the
// leading edge and taper at the tail instead of stretching a painted sprite.
import {TAU,clamp} from './world.js';
import {ell,disk,line,poly,glow,txt,star,pill,pcolors,arc} from './paint.js';
const {sin,cos,min,max,sqrt,atan2,hypot,PI}=Math;
const pale='#fffbd8',amber='#ffc055',water='#65fff0',ice='#dffffa',rose='#f17c4f';
function crescent(g,x,y,r,t,a,b,w){
 g.save();g.translate(x,y);g.rotate(t);
 g.beginPath();g.moveTo(-r*.42,-r);
 g.bezierCurveTo(r*.75,-r*.92,r*1.15,r*.3,-r*.21,r);
 g.bezierCurveTo(r*.68,r*.26,r*.73,-r*.69,-r*.42,-r);g.closePath();
 const z=g.createLinearGradient(0,-r,0,r);
 z.addColorStop(0,a+'00');z.addColorStop(.45,a+'dd');z.addColorStop(.66,b);z.addColorStop(1,b+'10');
 g.fillStyle=z;g.fill();
 g.beginPath();g.moveTo(-r*.35,-r*1.05);g.bezierCurveTo(r*.72,-r*.95,r*1.26,r*.29,-r*.18,r);
 g.lineCap='round';g.lineWidth=w;g.strokeStyle=b;g.stroke();
 g.restore();
}
export function trail(g,k,h,a,p,x,y){
 const c=pcolors[h],ox=p.x-x,oy=p.y-y-54,dx=-ox,dy=-oy-42;
 if(k==='slash'){
   const angle=atan2(dy,dx)+(p.combo===2?1:-1)*(.57-.98*a);
   const end=p.combo===0;
   g.save();g.translate(ox*.09,-45+dy*.05);g.rotate(angle);
   if(p.combo===2)g.scale(1,-1);
   const r=(end?76:60)*(1-.34*(1-a)**2);
   glow(g,-2,2,60+19*a,end?'#ffc95173':'#51f3ff74');
   crescent(g,-29,-3,r,.2-a*.28,c,ice,3.8*(1-a)+1);
   if(end)crescent(g,-37,-11,r*.88,-.72,amber,pale,1.4);
   const t=(1-a)*36;
   for(let j=0;j<6;j++){
     const u=(j%2?1:-1),v=(j+.7)*9*u;
     line(g,1+37*a,v*a,1+37*a+t,v*a+u*t*.43,j%3?ice:pale,.73+2*(1-a));
   }
   if(a>.18)star(g,9,2,r*.36*sin(a*PI),pale);
   g.restore();
 }else if(k==='bolt'){
   // Arrow release, a short shallow arc ending just above the target's feet.
   const u=clamp((a-.08)*1.4,0,1),dist=max(1,hypot(dx,dy)),rise=min(44,dist*.16);
   const pos=t=>[ox+dx*t,oy+dy*t-4*rise*t*(1-t)];
   const [rx,ry]=pos(u),[lx,ly]=pos(max(0,u-.55));
   const path=(color,width)=>{
     g.beginPath();g.moveTo(lx,ly);
     for(let j=1;j<=7;j++)g.lineTo(...pos(max(0,u-.55)+min(.55,u)*j/7));
     g.lineCap='round';g.strokeStyle=color;g.lineWidth=width;g.stroke();
   };
   if(u<1){
     path('#ff923c58',13);path('#ffbb44b4',6);path('#fffbd9',2.1);
     g.save();g.translate(rx,ry);g.rotate(atan2(dy+4*rise*(2*u-1),dx));
     glow(g,0,0,28,'#ffd24cbc');
     poly(g,[-22,0,-9,-4,-16,-12,16,0,-16,12,-9,4],pale,'#ee9747',1.3);
     star(g,0,0,15,pale);g.restore();
   }else{
     glow(g,0,-47,52,'#ffc346ba');
     star(g,0,-47,22,pale);
     for(let j=0;j<4;j++)star(g,cos(j*1.57)*35,-48+sin(j*1.57)*36,8,amber);
   }
 }else if(k==='echo'){
   const r=48*(1-a)+11;
   glow(g,0,-52,50,h?'#ffb4349b':'#20f4df8a');
   for(let j=0;j<3;j++){
     const u=a*4+TAU*j/3;
     star(g,r*cos(u),-51+r*sin(u),11-a*5,j?c:pale);
   }
 }else{
   const angle=atan2(p.dy,p.dx);g.save();g.translate(0,-52);g.rotate(angle);
   line(g,0,0,63*a,0,pearlYellow,2);star(g,63*a,0,13-a*5,pale);g.restore();
 }
}
const pearlYellow='#ffdf70';
function orbit(g,r,age,spin,c,pulse){
 g.save();g.scale(1,.66);
 for(let j=0;j<3;j++){
   const a=spin*TAU*(age+j/3),n=19;
   g.beginPath();
   for(let i=0;i<=n;i++){
     const u=a-spin*i*.084,rr=r*(1-.015*i);
     g.lineTo(rr*cos(u),rr*sin(u));
   }
   for(let i=n;i>=0;i--){
     const u=a-spin*i*.084,rr=r*(1-.015*i)-18*sin(i/n*PI)*pulse;
     g.lineTo(rr*cos(u),rr*sin(u));
   }
   g.closePath();g.fillStyle=c+'84';g.fill();
   arc(g,0,0,r,.13,pale,2.7+1.7*pulse,a-(spin===1?.8:0));
   const x=r*cos(a),y=r*sin(a);
   star(g,x,y,15*pulse,pale);
 }
 g.restore();
}
export function waveArt(g,k,r,a,fx){
 const pulse=sin(a*PI),solar=k==='together'||k==='braid',storm=k==='spin';
 const radius=sqrt(min(1,a*1.5))*r;
 const c=storm?water:solar?amber:'#ffbf4b';
 ell(g,0,0,radius,radius,'#fffedb0a',c+'99',2.1);
 if(solar||storm)orbit(g,radius*.89,a,1,water,pulse);
 if(solar||!storm)orbit(g,radius*.82,a,-1,amber,pulse);
 if(fx.reduceMotion)return;
 if(solar||storm){
   for(let j=0;j<3;j++){
     const t=TAU*j/3+a*6.4;
     const x=cos(t)*radius*.61,y=sin(t)*radius*.39;
     crescent(g,x,y-9,radius*.29,t+.41,j===1&&solar?amber:water,pale,2.2*pulse+.5);
   }
 }
 if(!storm){
   const count=solar?17:22;
   for(let j=0;j<count;j++){
     const t=(a*1.7+j*.618)%1,z=sin(t*PI);
     const dx=cos(j*2.4)*(r*.85)*(j/count),dy=sin(j*2.4)*r*.79*(j/count);
     const x=dx+56*(1-t),y=dy-185*(1-t);
     g.save();g.globalAlpha*=z;
     line(g,x,y,x+14,y-46,c+'9e',7);line(g,x,y,x+14,y-46,pale,2);
     star(g,x,y,12*z+4,c);star(g,x,y,8*z+2,ice);
     g.restore();
   }
 }
 if(k==='braid'){
   const w=96+37*pulse;
   glow(g,0,-66,w,'#ffe67d98');
   pill(g,0,-174-a*22,'星风合奏',134,'#fff3ac',24,'#312653cc');
 }
}
export function parry(g,a,c){
 const r=76*sqrt(a);
 glow(g,0,-39,97*(1-a),'#87fedeb5');
 for(let j=0;j<6;j++){
   const u=TAU*(j/6+a*.28);
   star(g,cos(u)*r,-52+sin(u)*r*.84,(1-a)*14+2,j%2?c:pale);
 }
 txt(g,'闪避  +9',0,-162-a*26,23,pale,'center',850,'#15354b');
}
export function targetHint(g,s,t,me){
 if(s.act[3]!==2)return;
 const [,x,y]=s.act,r=37+sin(t*5)*2;
 if(!x&&!y)return;
 g.save();g.translate(x,y);g.scale(1,.54);
 const c=pcolors[me];
 for(let j=0;j<4;j++){
   const a=j*TAU/4+t;
   arc(g,0,0,r,.15,'#fffef2',4,a);
   arc(g,0,0,r+2,.15,c,2.7,a);
 }
 g.restore();
}
