// Painted neighbourhoods for the cooperative restoration circuit.
// Each facade is baked once per restoration level. Brass, sails, smoke,
// pennants and window light are a small dynamic layer over the painted walls.
import {stations,islands,rand,TAU,has,sq,clamp} from './world.js';
import {STATIONS,TRADES,tradeLevel} from './districts.js';
import {path,poly,line,oval,box,gradient,vert,glow,local,glint,leaf,grass,bloom,tuft,canopies,block,vine,windowBox,door,tileRoof,chimney,stucco} from './props.js';
import {pill,star,ell,txt,rect} from './paint.js';
const {sin,cos,PI,abs,min,max,round}=Math;
const coal='#3a303e',ink='#20334a',cedar='#884432',cherry='#c33e27',gilt='#efaa43',peach='#ffda7e',ivory='#fff9df',tide='#146773',shade='#193957',mint='#4ab8a7';
const copper=(g,x,y,w,h)=>gradient(g,x,y,x+w,y+h,'#8a402b','#ffc764','#ffe596','#c87935','#89402f');
const brass=(g,y,h)=>vert(g,y,y+h,ivory,'#ffbc52','#b85b2b','#683330','#ffce70');
function gem(g,x,y,r,c=mint){
 local(g,x,y,r/10,r/10,0,()=>{
   path(g,'M0 -14 L10 0 L2 13 L-11 0Z',c,peach,2.3);
   path(g,'M0 -12 L-2 0 L-9 0Z M0 -12 L7 -1 L0 0Z','#ffffefa6');
   path(g,'M0 0 L8 -1 L2 11Z','#06345491');glint(g,-4,-4,4,ivory);
 });
}
function planter(g,r,x,y,w,k=1){
 local(g,x,y,k,k,0,()=>{
   box(g,-w/2,-13,w,15,vert(g,-13,0,'#5c3d31','#c07342','#733336'),3,coal,1.3);
   box(g,-w/2-2,-16,w+4,4,'#ffbd67',1.2,cedar,1);
   for(let j=-1;j<=1;j++)line(g,'#4c3439',1.5,j*w*.4,-12,j*w*.37,-1);
   for(let j=0;j<w*.74;j++){
     const a=r()*3.2-3.11,xx=w*(r()-.5);
     leaf(g,xx+cos(a)*5,-15+sin(a)*6,4+r()*7,1.4+r()*2,a,canopies[0][2+j%5]);
   }
   for(let j=0;j<w/5;j++){
     const xx=w*(r()-.5),yy=-17-r()*8;
     bloom(g,xx,yy,2+r()*3.2,['#ff866e','#fde088','#ffe9ae','#f26062'][j%4]);
   }
 });
}
function lantern(g,x,y,k=1){
 local(g,x,y,k,k,0,()=>{
   path(g,'M-8 16 L-6 2 Q0 -3 6 2 L8 16 L4 22 L-4 22Z',vert(g,0,22,'#df6e1e','#fff19d','#ffba25'),coal,1.5);
   path(g,'M-10 3 L-4 -2 L0 -7 L4 -2 L10 3Z',tide,coal,1.5);
   path(g,'M-5 3 L-4 16 L1 16 L0 3Z','#fffac3');
   line(g,cedar,1.5,0,3,1,16);line(g,coal,2.5,-7,17,6,17);
   oval(g,0,-6,2,2,gilt);glow(g,0,10,22,'#ffcf418a');
 });
}
function pier(g,r,x,y,w,h){
 local(g,x,y,w/27,h/96,0,()=>{
   box(g,-11,-94,22,91,gradient(g,-10,0,12,0,'#f5dd9f','#b96a38','#924732','#522e39'),2,coal,1.6);
   for(let j=0;j<8;j++){
     const x=r()*15-9,y=-89+r()*57;
     line(g,j%2?'#7134319d':'#ffd391a4',.79,x,y,x+r()*1.5-.75,y+7+r()*14);
   }
   for(const y of [-87,-17]){
     box(g,-13,y,26,8,'#3f4347',2,coal,1.4);
     line(g,gilt,1,-12,y+1,12,y+1);oval(g,-4,y+4,1.4,1.4,peach);
   }
   box(g,-12,-7,24,7,vert(g,-7,0,'#ae987b','#54526b'),1,coal,1.5);
 });
}
function footing(g,r,w,h=26){
 const n=round(w/21),s=w/n;
 box(g,-w/2-1,-h,w+2,h,shade,3,ink,1.9);
 for(let j=0;j<2;j++)for(let k=0;k<n+j;k++){
   const size=j&&(k===0||k===n)?.5:1;
   const x=-w/2+max(0,k-.5*j)*s,y=-h+j*h*.5;
   box(g,x,y,s*size-.9,h*.5-1,vert(g,y,y+h*.5,r()>.5?'#dab584':'#c5ad95',r()>.5?'#8c787a':'#76666a'),1.35);
   line(g,'#efca99',.98,x+2,y+1,x+s*size-3,y+1);
   if(size===1&&r()>.49)line(g,'#76595068',1,x+s-7,y+2,x+s-6,y+5,x+s-9,y+7.8);
 }
 box(g,-w/2-4,-h-3,w+8,6,brass(g,-h-3,6),1.6,cedar,1.2);
}
function clock(g,r,level){
 // A detached side forge, twin flues and the deep alcove behind the bell.
 chimney(g,r,77,-93,27,81);chimney(g,r,101,-84,16,65);
 line(g,coal,6,48,-101,56,-146,81,-146);
 line(g,gilt,2,48,-101,56,-147,81,-147);
 box(g,-109,-103,218,88,gradient(g,-102,-88,94,-38,'#ffe7ae','#b86948','#84503f'),3,coal,2);
 stucco(g,r,-108,-79,185,54);
 tileRoof(g,r,[[-98,-117],[96,-117],[124,-79],[-123,-79]],4,22);
 line(g,coal,6,-119,-79,119,-79);line(g,peach,2,-120,-81,119,-81);
 for(const x of [-106,-59,59,106])pier(g,r,x,-12,12,64);
 for(const j of [-1,1]){
   local(g,83*j,-19,j,1,0,()=>{
     path(g,'M-17 0 V-33 C-17 -56 17 -56 17 -33 L17 0Z',vert(g,-45,-9,coal,'#922d2d','#ff7e26'),peach,2.8);
     for(let i=-1;i<=1;i++){
       local(g,8*i,1-i*i,1,.8+r()*.39,.22*i,()=>{
         path(g,'M-7 0 Q-10 -11 1 -20 Q0 -8 7 -12 Q11 -4 5 0Z',vert(g,-20,0,'#ff9b17','#fff8b0'));
       });
     }
     line(g,coal,5,-19,-2,19,-2);
     for(let j=-1;j<=1;j++)line(g,coal,2,9*j,0,9*j,-8);
   });
 }
 footing(g,r,221,18);
 box(g,-55,-161,110,144,gradient(g,-52,-85,50,-80,'#fff8c8','#eac184','#ad7260'),1,coal,2);
 stucco(g,r,-51,-145,98,123);
 footing(g,r,121,22);
 for(const h of [-1,1]){
   const x=49*h;pier(g,r,x,-10,13,158);
   line(g,cedar,5,x,-66,21*h,-93,x,-122);line(g,'#f4c578',1.8,x,-69,24*h,-93,x,-119);
   lantern(g,x*.76,-56,.95);
 }
 door(g,0,-9,41,61);
 for(let j=0;j<3;j++){
   const w=44+7*j,y=-9+j*4;
   box(g,-w/2,y,w,6,vert(g,y,y+6,'#e4bd8c','#887170'),.98,ink,.89);
 }
 // The great clock sits in a toothed brass bezel, still before the last firing.
 local(g,0,-108,1,1,0,()=>{
   oval(g,2,3,39,39,'#6740306b');
   for(let j=0;j<16;j++)local(g,0,0,1,1,j*PI/8,()=>{
     box(g,-4,-39,8,9,brass(g,-39,9),1.8,cedar,1.3);
   });
   oval(g,0,0,35,35,copper(g,-23,-18,44,54),coal,2.3);
   oval(g,0,0,29,29,vert(g,-27,30,level>1?'#185679':'#4f3440',level>1?'#123749':'#2c2935'),peach,1.6);
   for(let j=0;j<12;j++)local(g,0,0,1,1,j*PI/6,()=>{
     poly(g,[0,-27,1.8,-24,0,j%3?-21:-18,-1.7,-24],j%3?gilt:peach);
   });
   oval(g,0,0,19,19,null,gilt,.7);
   line(g,peach,2.6,-11,-8,0,0,5,-18);gem(g,0,0,3.8,level>1?'#48e2db':'#a27c61');
 });
 path(g,'M-45 -147 L-40 -196 L-24 -221 H23 L41 -198 L44 -147Z',gradient(g,-29,-195,36,-166,'#905653','#4a3242','#201e31'),coal,2);
 for(const d of [-1,1]){
   pier(g,r,37*d,-146,14,58);
   line(g,gilt,2,34*d,-174,22*d,-188,0,-201);
 }
 if(level>0){
   local(g,0,-176,1,1,0,()=>{
     line(g,cedar,5,0,-28,0,-12);oval(g,0,24,5.5,5,gilt,coal,1.5);
     path(g,'M-20 18 Q-13 11 -13 -5 C-12 -25 12 -25 13 -6 Q13 12 20 18Z',copper(g,-16,0,29,-2),coal,2);
     oval(g,0,18,21,5,brass(g,14,7),cedar,1.3);oval(g,0,19,18,2,coal);
     path(g,'M-15 11 Q0 6 15 11 M-12 -7 Q0 -12 12 -7',null,peach,1.6);
     gem(g,0,0,5.7);
   });
 }
 path(g,'M-60 -144 L-39 -152 H42 L60 -144 L57 -136 L-58 -136Z',brass(g,-151,15),coal,2);
 for(let k=-5;k<=5;k++)oval(g,k*10,-140,1.5,1.5,peach);
 path(g,'M-60 -200 C-26 -210 -19 -243 0 -255 Q21 -229 60 -201 Q0 -188 -60 -200Z',gradient(g,-41,-211,32,-197,'#55c3ae','#238697','#21546d','#1e3855'),ink,2.5);
 for(let i=-2;i<=2;i++)path(g,'M0 -255 Q'+(i*9)+' -210 '+i*22+' -198',null,peach,1.3);
 path(g,'M-60 -200 Q0 -186 60 -201 M-48 -211 Q0 -204 45 -209',null,gilt,3.4);
 if(level===3){
   line(g,cedar,3,0,-253,0,-282);
   path(g,'M0 -280 Q9 -287 24 -281 Q38 -274 53 -281 Q46 -259 22 -267 Q12 -270 0 -263Z','#d74a25',peach,1.7);
   glint(g,17,-276,6,ivory);gem(g,0,-257,6.1);
 }
 planter(g,r,-72,-2,41,.87);
 planter(g,r,74,-2,42,.83);
}
function dome(g,r,x,y,w,h,glass){
 local(g,x,y,w/102,h/100,0,()=>{
   const tones=glass?['#b8efda','#60cac0','#48aab4','#2a8398','#245273']:['#aba3e4','#5379be','#2e4b99','#1d2d62','#162239'];
   const col=glass?'#236671':ink;
   const d='M-102 0 C-97 -76 -42 -88 0 -100 Q87 -90 102 0 Q0 21 -102 0Z';
   path(g,d,gradient(g,-81,-74,88,-16,...tones),col,2.5);
   g.save();g.clip(new Path2D(d));
   if(glass){
     for(let j=0;j<94;j++){
       const x=r()*204-102,y=-r()*r()*64;
       leaf(g,x,y,8+r()*17,3+r()*5,r()*4,canopies[0][1+j%5]+'78');
       if(j%3===0)bloom(g,x+3,y,2+r()*4,j%2?'#ffbe69b4':'#ffe6d28e');
     }
     path(g,'M-106 -42 L-50 -105 L-18 -99 L-82 1 L-100 -8Z M-3 -92 L14 -102 L-54 6 H-69Z M53 -88 L72 -74 L25 9 H8Z M89 -52 L77 8 H59Z','#ffffff48');
   }else{
     for(let j=0;j<122;j++){
       const x=r()*204-102,y=-3-r()*95;
       oval(g,x,y,r()+.3,r()+.3,j%2?'#fce89e':'#e4fdff');
       if(j%18===0)glint(g,x,y,3+r()*5,ivory);
     }
     path(g,'M-90 -22 L-57 -44 L-20 -29 L21 -67 L64 -34 L79 -47 M-20 -29 L20 -11 L64 -34',null,'#ffe891a8',1.2);
     for(const [x,y] of [[-90,-22],[-57,-44],[-20,-29],[21,-67],[64,-34],[79,-47],[20,-11]])glint(g,x,y,6,peach);
   }
   g.restore();
   for(let j=-4;j<=4;j++){
     const u=j/4;
     const p='M0 -100 C'+(63*u)+' -90 '+(99*u)+' -54 '+(101*u)+' '+10*(1-u*u);
     path(g,p,null,glass?tide:coal,4);
     path(g,p,null,u>0?gilt:peach,2.1);
   }
   for(const [v,w,h] of [[-22,95,20],[-53,80,14],[-78,55,12]]){
     const p='M'+(-w)+' '+v+' Q0 '+(v+h)+' '+w+' '+v;
     path(g,p,null,col,3.3);path(g,p,null,glass?'#dff6bb':gilt,1.5);
   }
   path(g,'M-106 -5 Q0 16 106 -5 L103 6 Q0 27 -103 6Z',brass(g,-4,22),coal,1.6);
   path(g,'M-104 -4 Q0 17 104 -4',null,ivory,1.4);
   for(let j=-5;j<=5;j++)oval(g,j*19,10-j*j*.34,1.65,1.65,peach,cedar,.67);
   oval(g,0,-100,17,5,brass(g,-105,9),coal,1.4);
   gem(g,0,-108,7,glass?mint:'#a590ff');
 });
}
function house(g,r,level){
 footing(g,r,230,29);
 box(g,-114,-112,228,86,gradient(g,-114,-109,105,-43,'#d1ebc7','#76b29d','#27817b','#164b5d'),2,tide,2.4);
 for(let j=0;j<4;j++)tuft(g,r,-90+j*59,-52,36,24,canopies[j%2]);
 for(let k=0;k<6;k++){
   const x=-107+k*36;
   local(g,x,-29,1,1,0,()=>{
     path(g,'M0 0 V-55 C0 -79 31 -79 31 -55 V0Z',vert(g,-77,0,'#246986d0','#6cd9c67a','#184956db'),tide,2.6);
     path(g,'M2 -49 L22 -67 L30 -47 L2 -17 Z M6 -10 L31 -35 V-25 L14 -7Z','#e6fff55e');
     line(g,peach,1.6,15,-72,15,-3);line(g,ivory,1.4,1,-42,29,-42);
   });
   if(k)line(g,'#e0f9da',3,x-3,-105,x-3,-26);
 }
 for(const j of [-1,1]){
   local(g,j*104,-7,j,1,0,()=>{
     pier(g,r,5,0,18,113);
     line(g,coal,2.6,5,-85,26,-94,26,-75);lantern(g,26,-73,1);
     vine(g,r,9,-94,58,1.12);vine(g,r,5,-84,73,.81);
   });
 }
 dome(g,r,0,-112,112,94,true);
 path(g,'M-43 -13 V-86 Q-29 -125 0 -129 Q30 -122 43 -86 L42 -14Z',gradient(g,-43,-59,41,-53,'#f4fcce','#f4d4a0','#8db7a0'),tide,2.8);
 stucco(g,r,-39,-77,75,47);
 path(g,'M-50 -85 Q-34 -128 0 -138 Q37 -125 50 -84 L39 -82 Q30 -108 0 -123 Q-34 -109 -41 -80Z',vert(g,-123,-79,mint,tide,'#14465e'),tide,1.8);
 path(g,'M-48 -85 Q-33 -127 0 -135 Q33 -125 48 -85',null,peach,3);
 for(let j=0;j<10;j++){
   const a=j*PI/5;
   leaf(g,cos(a)*11,-92+sin(a)*11,10,4,a,j%2?'#ebb466':'#fde89c');
 }
 oval(g,0,-92,12,12,vert(g,-104,-80,shade,tide),gilt,2);gem(g,0,-92,6.4);
 path(g,'M-21 -7 V-41 C-21 -70 21 -70 21 -41 V-7Z',gradient(g,-23,-44,21,-44,'#27646a','#208c79','#145469'),ink,2.7);
 path(g,'M-17 -50 Q-13 -65 -2 -63 V-26 H-17Z M17 -50 Q13 -65 2 -63 V-26 H17Z',vert(g,-66,-23,'#ff9a35','#ffefa2'),peach,1.4);
 for(const k of [-1,1]){
   line(g,peach,1.5,9*k,-60,9*k,-26);line(g,tide,2.2,17*k,-42,2*k,-42);
   oval(g,6*k,-19,2.4,2.4,peach,cedar,.9);
 }
 for(let j=0;j<3;j++)block(g,0,1-j*3.6,73-j*9,8);
 for(const d of [-1,1]){
   planter(g,r,74*d,-8,56,1.25);
   planter(g,r,41*d,-2,31,1);
   if(level>0)vine(g,r,d*49,-92,33+12*r());
 }
 if(level>=2)for(let k=0;k<13;k++){
   const u=(k-6)/6,x=u*41,y=-128+33*abs(u)**1.7;
   leaf(g,x,y,9,5,k*1.71,k%2?'#68bc4a':'#36825b');
   bloom(g,x,y-4,4+r()*3,k%3===2?'#ffa183':'#fff1b1');
 }
 if(level===3){
   for(let j=0;j<9;j++){
     const a=j*TAU/9;
     leaf(g,cos(a)*14,-236+sin(a)*14,16,8,a,j%2?'#fff7be':'#f9bc40');
   }
   oval(g,0,-236,12,12,copper(g,-4,-230,14,5),coal,1.6);
   gem(g,0,-236,7,'#44afa4');
 }
}
function rig(g,r,level){
 // Unfinished hull on a slipway, two cradles and an overhead pulley.
 footing(g,r,220,16);
 for(let i=0;i<5;i++){
   box(g,-122,-18-i*8,244,7.5,vert(g,-18-i*8,-11-i*8,'#ffc870','#8d4333'),1.6,coal,1.15);
   for(let j=0;j<3;j++){
     const x=r()*173-112;
     line(g,'#68313b78',1,x,-15-i*8,x+23,-15-i*8+1);
   }
 }
 for(const j of [-1,1]){
   pier(g,r,j*102,1,18,69);
   for(let i=0;i<3;i++)line(g,peach,2.4,j*112,-51+i*4,j*93,-48+i*4);
 }
 pier(g,r,-93,-37,21,175);
 line(g,coal,11,-89,-154,-37,-206);
 line(g,'#b65b35',8,-89,-154,-37,-206);
 line(g,gilt,1.8,-89,-149,-36,-202);
 line(g,coal,14,-116,-202,23,-211);
 line(g,'#b96941',10,-116,-203,23,-212);
 line(g,peach,2.4,-117,-207,23,-216);
 for(const j of [-1,1])line(g,cedar,2,-34+j*4,-209,-34+j*4,-153);
 oval(g,-34,-151,10,10,copper(g,-41,-157,13,12),coal,2);
 oval(g,-34,-151,4,4,coal);
 path(g,'M-34 -141 Q-32 -137 -37 -135 C-44 -128 -30 -121 -29 -132',null,ink,4.5);
 lantern(g,-110,-169,1.18);line(g,coal,2,-110,-177,-110,-198);
 line(g,coal,8,22,-223,22,-46);line(g,'#c58952',5,20,-222,20,-46);
 line(g,'#ffe599',1.5,19,-221,19,-68);
 line(g,cedar,1.6,-84,-96,22,-210,102,-71);
 if(level>=1){
   path(g,'M32 -191 Q43 -133 27 -94 Q72 -73 108 -93 Q88 -153 32 -191Z',gradient(g,33,-110,100,-125,'#edba79','#fff9df','#f0bf74'),cedar,1.9);
   path(g,'M42 -175 Q48 -130 37 -102 Q74 -89 96 -99 Q80 -148 42 -175Z',null,gilt,2.3);
   path(g,'M31 -115 Q66 -95 102 -113 L108 -93 Q70 -76 27 -94Z',tide);
   gem(g,61,-134,14,tide);
 }
 if(level>=2){
   path(g,'M14 -186 Q-46 -149 -62 -93 Q-15 -85 14 -97 Q2 -146 14 -186Z',gradient(g,-47,-141,12,-133,'#d1743e','#ffbe5d','#ffdf86'),cedar,1.9);
   path(g,'M3 -168 Q-32 -142 -44 -105 Q-21 -102 3 -108 Q-3 -139 3 -168Z',null,ivory,2);
   glint(g,-18,-122,12,ivory);
 }
 path(g,'M-103 -85 Q-31 -69 56 -75 L116 -97 Q115 -54 91 -43 L69 -24 L-63 -24 Q-82 -40 -103 -85Z',gradient(g,-84,-56,90,-34,'#d9692d','#aa4930','#552d37'),coal,2.7);
 path(g,'M-101 -81 Q30 -55 113 -93 L107 -71 Q33 -39 -91 -61Z',vert(g,-92,-51,'#3fbab6',tide,shade),coal,1.7);
 path(g,'M-103 -85 Q30 -58 115 -97 M-94 -64 Q41 -41 107 -74',null,peach,3.2);
 path(g,'M-87 -52 Q33 -32 96 -54 M-75 -40 Q38 -26 82 -42',null,'#faad5a',1.6);
 for(let j=-2;j<=2;j++){
   const x=32*j,y=-65-j*j*1.07;
   oval(g,x,y,6.6,6,ink,gilt,2);oval(g,x-2,y-2,2.4,1.7,'#7ccdd9');
   line(g,cedar,3,x,-54,x-1,-29);line(g,gilt,1,x-1,-53,x-2,-30);
 }
 for(const x of [-72,74]){
   pier(g,r,x,-5,12,38);line(g,cedar,8,x,-34,x*.73,-8);
   line(g,'#dda662',2,x-1,-34,x*.73-1,-8);
 }
 if(level===3){
   path(g,'M24 -225 Q43 -232 61 -222 L88 -221 Q56 -199 24 -207Z',tide,peach,1.5);
   glint(g,44,-216,8,ivory);
   gem(g,89,-66,11,'#63e6db');
   line(g,coal,4,-32,-79,86,-83);line(g,peach,1.7,-32,-81,86,-85);
 }
 for(let j=0;j<2;j++)local(g,-108+j*27,-4-j*5,.78,.75,0,()=>{
   box(g,-12,-35,24,35,gradient(g,-12,0,12,0,'#ecb060','#b65e2c','#6e3637'),4,coal,2);
   for(const v of [-25,-8])line(g,ink,4,-11,v,11,v);
   oval(g,0,-32,11,4,'#dfa656',coal,1.8);
 });
}
function lens(g,r,level){
 for(let h of [-1,1])local(g,83*h,-8,h,1,0,()=>{
   path(g,'M-24 -19 L-20 -94 H19 L29 -19Z',gradient(g,-21,0,25,0,'#f6e2b4','#c9a38e','#656579'),ink,2);
   stucco(g,r,-16,-94,30,69);
   windowBox(g,0,-44,16,28,true);
   path(g,'M-32 -90 Q-15 -109 0 -147 Q12 -106 30 -90 Q-2 -74 -32 -90Z',gradient(g,-19,-104,22,-96,'#4e8af0','#354078','#1e3252'),ink,2);
   path(g,'M-31 -90 Q-1 -75 30 -90 M0 -147 Q-5 -104 -16 -85 M0 -147 Q8 -99 17 -85',null,gilt,1.7);
   glint(g,0,-146,9,peach);
   planter(g,r,9,-8,52,.92);
 });
 box(g,-64,-123,128,107,vert(g,-116,-23,'#bd9f9e','#fee4b6','#d5b192'),4,ink,2.2);
 stucco(g,r,-61,-99,117,63);
 for(const d of [-1,1]){
   const x=58*d;
   box(g,x-7,-130,14,104,gradient(g,x-7,0,x+7,0,'#ffefc3','#d9ac7b','#806975'),2,ink,1.6);
   for(const y of [-109,-41])block(g,x,y,22,12,true);
   windowBox(g,d*38,-43,16,39,level>0);
   path(g,'M'+x+' -106 l'+(-12*d)+' 30',null,gilt,2.4);
 }
 footing(g,r,141,23);
 door(g,0,-13,41,54);
 oval(g,0,-83,23,23,copper(g,-14,-89,26,12),cedar,2);
 oval(g,0,-83,19,19,shade,ink,1.8);
 for(let j=0;j<8;j++)local(g,0,-83,1,1,j*PI/4,()=>{
   poly(g,[0,-17,4,-6,0,-2,-4,-6],j%2?'#77b8d9':peach);
 });
 gem(g,0,-83,6.7,'#be82fb');
 for(let i=0;i<3;i++)block(g,0,-i*5,72-i*9,9);
 path(g,'M-86 -134 L-72 -146 H72 L86 -134 L77 -111 Q0 -98 -77 -111Z',vert(g,-139,-110,'#a58aa2','#5d4264',ink),ink,1.8);
 for(let j=-6;j<=6;j++){
   const x=j*12,y=-115-j*j*.15;
   line(g,gilt,2.5,x,y-13,x,y);line(g,peach,1,x-1,y-13,x-1,y);
   if(j%2===1)glint(g,x-6,y-7,4,ivory);
 }
 path(g,'M-77 -122 Q0 -106 77 -122 M-74 -111 Q0 -98 74 -111',null,gilt,3);
 dome(g,r,0,-144,84,71,false);
 if(level>0)local(g,36,-171,1,1,-.63,()=>{
   box(g,1,-13,61,26,vert(g,-12,14,'#fff0b6','#64aada','#284b7f','#16244a'),4,ink,2);
   for(const x of [3,43,61])box(g,x,-16,8,33,brass(g,-16,33),2,cedar,1);
   box(g,59,-19,16,38,brass(g,-19,37),2,cedar,1);
   oval(g,76,0,8,19,vert(g,-17,18,ink,shade,'#66c7fd'),coal,2.2);
   oval(g,75,-4,2.5,9,'#9de5ff');glint(g,76,-6,6,ivory);
 });
 if(level>1){
   oval(g,0,-240,34,17,null,gilt,2.7,-.4);
   oval(g,0,-240,15,29,null,peach,2.7,.45);
   oval(g,0,-240,31,32,null,'#dba383',1.2);
   gem(g,0,-240,9,'#9c6eff');oval(g,27,-256,4,4,ivory,gilt,1);
 }
 if(level===3){
   for(const j of [-1,1]){
     local(g,j*59,-96,1,1,0,()=>{
       path(g,'M-9 -3 H9 V43 L0 57 L-9 44Z',vert(g,-6,45,'#367899','#3b4177','#39225b'),peach,1.9);
       path(g,'M-6 41 L0 46 L6 41',null,gilt,1.3);
       glint(g,0,22,12,ivory);
     });
   }
 }
}
const stock=new Map();
const facades=[clock,house,rig,lens],baseHeight=[256,218,224,226];
function shopImage(type,level){
 const id=type*4+level;
 if(stock.has(id))return stock.get(id);
 // Nearly all of the cost is paid only the first time a facade is visited.
 const b=document.createElement('canvas');b.width=420;b.height=420;
 const g=b.getContext('2d'),r=rand(type+19);
 g.translate(210,388);g.scale(1.29,1.29);g.lineJoin=g.lineCap='round';
 for(let j=0;j<3;j++){
   const x=j===0?-113:j===1?112:123;
   tuft(g,r,x,-16,23,12,canopies[0]);
 }
 facades[type](g,r,level);
 for(const j of [-1,1]){
   grass(g,r,j*112,-3,66,.84);
   for(let k=0;k<5;k++)bloom(g,(86+r()*41)*j,-4-r()*9,2.3+r()*1.2,k%2?'#ffe78c':'#ffede1');
   if(level===3)planter(g,r,j*116,-6,43,.85);
 }
 if(stock.size>=8)stock.delete(stock.keys().next().value);
 stock.set(id,b);return b;
}
export function guildHouse(g,type,level,t,dim=0){
 g.drawImage(shopImage(type,level),-210/1.29,-388/1.29,420/1.29,420/1.29);
 if(level===3){
   if(type===3){
     for(let j=0;j<3;j++){
       const a=t*1.5+j*TAU/3;
       const x=32*cos(a),y=-240+12*sin(a)-11*cos(a);
       oval(g,x,y,4,4,j===0?peach:'#8af4fa',ink,.96);
       glow(g,x,y,12,'#ffe89bac');
     }
   }else{
     const x=[8,0,44][type],y=[-260,-236,-216][type];
     glint(g,x,y,8+sin(t*3)*3,ivory);
     if(type===1)for(let j=0;j<8;j++){
       const a=t*.86+j*TAU/8;
       const x=117*cos(a)+sin(a*8)*12,y=-109+sin(a)*51;
       glow(g,x,y,10,'#ffff9dab');oval(g,x,y,2,2,'#fffe9b');
     }
   }
 }
 if(type===0){
   glow(g,83,-43,24+5*cos(t*6),'#ffd8527b');
   glow(g,-83,-43,24+4*sin(t*6),'#ffd8527b');
   smoke(g,79,-176,t,1.3);
 }
 if(dim>.01){
   g.save();g.globalAlpha*=dim;
   glow(g,0,-51,123,'#ffdb7d69');
   for(const j of [-1,1])glow(g,j*79,-52,77,'#ffbc4879');
   g.restore();
 }
}
function patch(g,x,y,w,h){
 for(let j=0;j<3;j++)oval(g,x,y,w+j*7,h+4*j,['#2f353c32','#2035382a','#274a4618'][j]);
}
export function neighbourhood(g,s,p,cx,cy,t,nodes,dim){
 const px=p.x,py=p.y;
 for(const a of stations){
   const x=a.x,y=a.y;
   if(abs(cx-x)>805||y<cy-467||y>cy+689)continue;
   const {type}=STATIONS[a.i],level=tradeLevel(s.fair,type);
   g.save();g.translate(x,y);
   oval(g,0,-14,155,51,'#77553953');oval(g,0,-14,151,47,'#dfb871');
   for(let j=-3;j<=3;j++){
     for(let k=0;k<2;k++){
       const x=j*33+k*15-8,y=k*11+9-.008*x*x*.16;
       box(g,x-16,y,31,10,'#f5d79e',2,'#9c624390',1);
       line(g,ivory,1.2,x-13,y+1,x+10,y+1);
     }
   }
   patch(g,0,-5,127,21);g.restore();
   const fade=abs(px-x)<150&&py<y&&py>y-baseHeight[type]-22;
   nodes.push({x,y,type,level,i:a.i,order:y,shop:true,fade,dim,cy});
 }
 if(abs(cx-islands[0].x)<1120&&abs(cy-islands[0].y)<760){
   g.save();g.translate(islands[0].x,islands[0].y);
   // Lean strings run between the town posts, above the walkable paving.
   streamers(g,-286,-173,-130,-203,t);
   streamers(g,129,-203,225,-169,t);
   if(s.fair.built)streamers(g,-129,-204,131,-204,t+2,true);
   if(s.fair.built===15){
     for(const d of [-1,1])for(let j=0;j<14;j++){
       const a=j*TAU/14+t*.43;
       const x=400*d+cos(a*2)*122,y=-13+sin(a)*68;
       glint(g,x,y,4+3*sin(t*3+j),j%2?'#ffec71':ivory);
     }
   }
   g.restore();
 }
}
export function drawShop(g,o,s,t){
 const {x,y,type,level,i,dim}=o;
 g.save();g.translate(x,y);
 if(o.fade)g.globalAlpha=.35;
 guildHouse(g,type,level,t,dim);
 const a=STATIONS[i],d=TRADES[type],won=has(s.fair.won,i);
 const yy=max(o.cy-y-245,-baseHeight[type]-(level===3?48:16));
 if(!o.fade){
   pill(g,0,yy,d.name+'  '+level+'/3',172,'#fff6df',20);
   if(!won)star(g,-100,yy-4+3*sin(t*3),14,'#ffdd78',cedar);
   else glint(g,0,yy+24,7+sin(t*3)*3,ivory);
 }
 g.restore();
}
function streamers(g,x,y,u,v,t,center=false){
 const steps=center?9:5;
 let a=x,b=y;
 for(let j=1;j<=steps;j++){
   const k=j/steps,ex=x+k*(u-x),ey=y+(v-y)*k+(center?15:25)*sin(k*PI);
   const ax=(a+ex)*.5,ay=(b+ey)*.5;
   line(g,'#7e4c37',1.8,a,b,ex,ey);
   const sway=sin(t*3+j*.78)*.19-.18;
   local(g,ax,ay,1,1,Math.atan2(ey-b,ex-a),()=>{
     poly(g,[-9,1,9,1,-sway*14,21],['#f17042','#27888a','#f8b242'][j%3],ivory,1.33);
     glint(g,-sway*4,7,3.8,ivory);
   });
   a=ex;b=ey;
 }
}
function smoke(g,x,y,t,k){
 for(let j=0;j<6;j++){
   const a=(t*.4+j/6)%1;
   oval(g,x+(sin(t*1.4+a*6)*6+a*26)*k,y-a*56*k,(3+a*10)*k,(4+8*a)*k,'rgba(255,245,220,'+(.41*(1-a))+')');
 }
}
export function hearth(g,o,t,dim){
 const {kind}=o;
 if(kind==='forge'){
   smoke(g,58,-164,t,1);
   glow(g,-43,-39,40+5*sin(t*7),'#ff9b3385');
   for(let j=0;j<5;j++){
     const a=(t*1.1+j*.29)%1;
     glint(g,-42+cos(j*5+a*4)*13,-35-a*33,4*(1-a),'#ffed9c');
   }
 }else if(kind==='hut')smoke(g,45,-175,t,1);
 else if(kind==='bonfire'&&o.camp!=null){
   glow(g,0,-29,50+sin(t*6)*8,'#ffb63886');
   for(let j=0;j<6;j++){
     const a=(t*.8+j*.21)%1;
     oval(g,cos(t*3+j*1.74)*16+a*12,-26-a*54,1+a,1+a*2,'rgba(255,250,180,'+(1-a)+')');
   }
 }
 if(dim>.05){
   g.save();g.globalAlpha*=dim;
   if(kind==='hut')for(const [x,y] of [[-36,-55],[27,-52],[62,-63]])glow(g,x,y,47,'#ffed8070');
   if(kind==='lamp')glow(g,14,-64,67,'#ffda64bb');
   if(kind==='windmill')glow(g,22,-62,49,'#ffda6480');
   if(kind==='bonfire')glow(g,0,-20,88,'#ffc65084');
   g.restore();
 }
}
