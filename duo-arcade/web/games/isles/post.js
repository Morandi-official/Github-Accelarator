// The letters of the Ink Tide. All poses share a water / ground contact point.
// Static paths are interned once. Moving assemblies have individual pivots.
import {disk,ell,line,rect,grad} from './paint.js';

const {sin,cos,PI,max,min,abs}=Math,TAU=2*PI;
const dusk='#30243f',blue='#183456',wine='#703039',oak='#623237';
const cream='#fff7d3',gold='#ffd06d',brass='#b26231',ice='#94fcff';
const paths=new Map();
const bound=v=>max(0,min(1,v||0));
function path(g,d,c,b,w=1.7){
 let p=paths.get(d);
 if(!p){p=new Path2D(d);paths.set(d,p)}
 if(c){g.fillStyle=c;g.fill(p)}
 if(b){g.lineWidth=w;g.strokeStyle=b;g.stroke(p)}
}
function at(g,x,y,r=0,s=1,v=s){
 g.save();g.translate(x,y);
 if(r)g.rotate(r);
 if(s!==1||v!==1)g.scale(s,v);
}
function wash(g,x,y,u,v,...colors){
 const a=g.createLinearGradient(x,y,u,v);
 for(let i=0;i<colors.length;i++)a.addColorStop(i/(colors.length-1),colors[i]);
 return a;
}
function gilt(g,y,h){return grad(g,y,h,'#fff7b1','#ffc248','#c4692e','#ffdc7b')}
function haze(g,x,y,r,c){
 const a=g.createRadialGradient(x,y,0,x,y,r);
 a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');
 g.fillStyle=a;g.fillRect(x-r,y-r,2*r,2*r);
}
function glint(g,x,y,size,c=cream,tilt=0){
 at(g,x,y,tilt,size/10);
 path(g,'M0 -11C1 -3 2 -1 8 0Q1 1 0 11Q-1 1 -8 0Q-1 -1 0 -11Z',c);
 g.restore();
}
function jewel(g,x,y,z,c,hi,b=gold){
 at(g,x,y,0,z);
 path(g,'M0 -9L6 -3L5 4L0 9L-5 4L-6 -3Z',c,b,1.6);
 path(g,'M0 -8L5 -3L0 1L-5 -3Z',hi);
 path(g,'M0 1L5 -3L3 4L0 7Z','#3b358557');
 disk(g,-1.6,-3.7,1.1,'white');
 g.restore();
}
// Letter and wing badge recur at different scales across the whole campaign.
function letter(g,x,y,r=0,s=1,c='#e94734',trim=oak){
 at(g,x,y,r,s);
 path(g,'M-12 -8L12 -8L12.3 7.7L-12 8Z','#ffefb6',trim,1.9);
 path(g,'M-11 7L-1 -2L11 7 M-11 -7L0 2L11 -7',cream,'#be7e49',1.25);
 path(g,'M-11 -7L0 .65L11 -7Z','#fffde6');
 disk(g,0,1,3.2,c,wine,1);
 disk(g,-.7,.1,.87,cream);
 g.restore();
}
function badge(g,x,y,r,s,seal='#e53a37',edge='#723736'){
 at(g,x,y,r,s);
 for(let i=0;i<2;i++){
   path(g,'M7 -6Q18 -5 28 -13Q29 -5 21 -2L25 -2Q23 3 17 3L21 4Q17 10 8 6Z',gilt(g,-11,19),edge,1.55);
   path(g,'M12 -3Q20 -4 25 -9M12 1L20 -1M12 4L16 4',null,cream,1.4);
   g.scale(-1,1);
 }
 letter(g,0,0,0,1.03,seal,edge);
 g.restore();
}

const skies=[
 // backlight, ink, underside, throat, reflected light, eye, trailing wave
 ['#6964d6','#21225b','#100f33','#9065be','#96d9ff','#ff6a79','#6c45dd'],
 ['#5396eb','#27377f','#191649','#ba93d9','#8aedff','#ffae51','#456ff4'],
 ['#5deaff','#2453ab','#292168','#dfd1f5','#acffff','#ffe36d','#508ef8'],
 ['#b3fff9','#328ad9','#3e449e','#fffce5','#fbffea','#6bfbec','#38efee']
];
const stars=[[-41,-4,1.8],[-30,-11,3.2],[-19,-34,2.2],[-8,-29,1.6],[4,-36,2.4],
 [13,-46,1.2],[28,-41,3.8],[41,-48,1.8],[47,-32,1.9],[62,-43,2.6],[88,-34,1.8],[103,-18,2.2],
 [-31,12,1.7],[-12,16,2.4],[22,12,2.2],[37,5,1.8],[44,11,3.3],[56,-1,1.8]];
function aurora(g,u){
 const {t,wave,wake,shine,pulse,phase}=u;
 at(g,-24,-6,.052*wave);
 haze(g,-32,-17,95,wake+'88');
 path(g,'M52 -8C-60 -58 -61 5 -134 -30C-100 8 -84 -4 -72 3Q-98 13 -126 7Q-82 40 -30 27C-70 53 -115 25 -127 43C-88 40 -53 84 -4 44Z',
   wash(g,-145,3,20,-12,wake+'00',wake+'94',shine+'37'));
 path(g,'M-17 14C-51 13 -97 42 -132 18Q-100 62 -51 37Q-79 57 -103 51Q-75 73 -30 49L27 35Z',
   wash(g,-125,12,-3,3,wake+'15',wake+'af',shine+'55'));
 path(g,'M-23 8C-57 14 -81 44 -116 31M-70 -10Q-97 -10 -119 -21M-29 30Q-60 58 -86 54',null,shine+'9c',2.4);
 g.restore();
 for(let i=0;i<17;i++){
   const f=(t*(.19+.026*(i%3))+i*.61803)%1;
   const a=1-f,y=-14+sin(i*2.32)*(36+15*f)+sin(3.5*t+i)*6;
   const x=-17-129*f;
   if(i%4===0)glint(g,x,y,1+4*a,phase===3?cream:ice);
   else{
     disk(g,x,y,1.3+3*a,i%3===0?shine+'d6':wake+'c4');
     if(i%3)disk(g,x-1,y-1,.95,cream);
   }
 }
 // Captive mail rises above the tail in the ink current.
 const n=phase===3?2:4;
 for(let i=0;i<n;i++){
   const f=(t*(.088+.013*i)+i/n)%1;
   const y=-10-69*sin(PI*f)-5*sin(t*2.2+i);
   const x=-137+178*f;
   at(g,x,y,-.41+.4*sin(t*2+i),.54+.21*sin(PI*f));
   g.globalAlpha*=min(1,sin(PI*f)*2.9);
   if(phase>=1||i===1)haze(g,0,0,23,'#fff3a699');
   letter(g,0,0,.28*sin(t*3+i),.96,i%2?'#c9384e':'#5e62cc',phase===3?brass:dusk);
   g.restore();
 }
 if(pulse>.02)haze(g,65,-14,94,wake+'a6');
}
function driftingMail(g,u){
 const {t,phase,wave,shine,wake}=u;
 at(g,-95,3,.048*wave);
 path(g,'M30 36C-45 53 -67 4 -26 -49C-58 6 -41 36 30 36Z',
   wash(g,-45,-45,11,43,shine+'0a',shine+'9f',wake+'33'));
 path(g,'M-24 29Q-54 16 -36 -21M-32 -31L-29 -36',null,shine+'ce',1.31);
 g.restore();
 for(let j=0;j<2;j++){
   const f=(t*(phase===3?.119:.16)+.19+j*.5)%1;
   const x=-84-49*sin(PI*f)-12*f,y=45-107*f+5*sin(t*3+j);
   at(g,x,y,.21+.49*sin(4*t+j*4),.62+.14*sin(PI*f));
   g.globalAlpha*=min(1,sin(PI*f)*2.48);
   haze(g,0,0,29,phase===3?'#fffcb0a5':shine+'b8');
   letter(g,0,0,0,1.03,phase===3?'#ec5642':'#b7376b',dusk);
   glint(g,11,-7,3.61+1.6*sin(t*3.7),cream);
   g.restore();
 }
 for(let j=0;j<7;j++){
   const f=(.26*t+.148*j)%1,x=-54-74*f,y=31-19*sin(f*3.77+j*.99);
   const r=.41+1.77*sin(PI*f);
   disk(g,x,y,r,phase===3?cream:shine);
 }
}
function flukes(g,u){
 const {t,wave,swish,cap,ink,abyss,shine,wake,phase,pulse}=u;
 at(g,-48,3,.14*wave+.12*swish+.13*pulse);
 path(g,'M18 -15C-8 -6 -36 -7 -43 -41L-60 -34C-56 -3 -35 25 -2 22L28 15Z',
   wash(g,-57,-35,-32,21,cap,ink,abyss),dusk,3.5);
 path(g,'M-53 -30Q-44 -4 -16 5L5 9Q-34 8 -53 -30',shine);
 path(g,'M-52 -22Q-42 5 -22 12',null,phase===3?cream:'#929afc',2);
 path(g,'M-44 -15L-55 -10L-53 -6L-38 -9',gold,brass,1.6);
 jewel(g,-46,-10,.56,wake,shine);
 at(g,-49,-31,.22*cos(t*2.17)+.12*swish);
 // Twin crescent flukes with flowing tips and a gold leading edge.
 path(g,'M1 6C-19 3 -27 -4 -32 -25Q-35 -31 -42 -33Q-28 -40 -12 -33L-9 -29Q-3 -22 -3 -17Q1 -39 27 -47L38 -54C37 -38 36 -24 20 -12L12 -8L21 -9Q12 2 1 6Z',
   wash(g,0,-55,7,7,shine,cap,ink,abyss),dusk,3.2);
 path(g,'M-38 -33Q-20 -36 -14 -28L-24 -29Q-20 -17 -5 -8Q-26 -17 -38 -33 M4 -13Q6 -34 34 -47L25 -35L29 -35Q15 -21 4 -13',shine);
 path(g,'M-24 -16Q-16 -6 -1 0Q18 -8 29 -25',null,gold,2.1);
 path(g,'M-19 -22Q-15 -27 -9 -22M13 -29L21 -34',null,'white',1.7);
 glint(g,3,-7,5.8,cream,.27);
 if(phase!==3){
   for(let j=0;j<3;j++){
    const f=(t*.87+j*.31)%1;
    at(g,-22+j*20,-2+f*23+cos(j*2)*3,.12*sin(t*3+j),1-f);
    path(g,'M0 -7Q-5 0 -3 3Q0 7 3 3Q5 0 0 -7',wake,dusk,1.25);
    disk(g,-.81,.21,1.15,shine);g.restore();
   }
 }
 g.restore();g.restore();
}
function crescent(g,u,far){
 const {wave,pulse,cap,ink,abyss,shine,wake}=u;
 if(far)at(g,29,21,.2+.097*wave-.13*pulse,-.82,.82);
 else at(g,4,18,.16*wave+.37*pulse,1);
 path(g,'M14 -4C11 17 -4 35 -27 43Q-55 55 -85 42C-68 39 -53 31 -48 18L-38 4Q-20 -10 -5 -9',
   wash(g,-42,-5,-30,51,cap,ink,abyss,wake),dusk,3.2);
 path(g,'M-82 42Q-52 41 -30 24Q-10 9 -10 1Q-16 25 -51 38L-37 37Q-63 46 -82 42',
   wash(g,-73,42,-5,4,cream,shine,cap));
 path(g,'M6 8Q-8 32 -43 43 M-63 44Q-58 45 -53 44',null,gold,2.2);
 path(g,'M-40 32L-34 18L-19 6L-22 16ZM-57 37L-45 26L-47 32Z',shine+'9c');
 glint(g,-6,16,4.6,cream);
 if(!far){
   jewel(g,-18,26,.56,wake,shine);
   disk(g,-31,35,1.6,cream);disk(g,-25,32,1.5,cream);
 }
 g.restore();
}
function whaleEye(g,u){
 const {t,phase,hurt,eye,pulse,shine}=u,calm=phase===3;
 at(g,77,-6+1.8*pulse,.02*sin(t*3));
 haze(g,0,0,21,eye+'9a');
 if(hurt>.69||sin(t*1.67)>.992){
   path(g,'M-12 -1Q-1 7 11 -1',null,dusk,5);
   path(g,'M-12 -2Q-1 4 11 -2',null,cream,2.1);
 }else{
   if(calm){
     ell(g,0,0,11.2,12.3,'#102552',shine,2.7);
     ell(g,-1,5,8,5,'#226693');ell(g,.4,8,5,2.2,eye);
     disk(g,2,-3,7.6,'#0c1637');
     disk(g,-2,-5,3.7,'white');disk(g,5,2,1.7,cream);
     ell(g,-9,13,7.8,3.65,'#f38fa4a8');
     path(g,'M-15 -8Q-9 -22 6 -16',null,'#224179',3.2);
   }else{
     path(g,'M-16 -11Q-8 -16 7 -8L15 1Q15 12 0 14Q-16 12 -16 -11Z','#100d29',dusk,2.3);
     path(g,'M-12 -9Q-2 -5 12 -1Q10 10 -1 10Q-11 9 -12 -9Z',grad(g,-10,22,cream,eye,'#db393e'));
     ell(g,1,.3,4.1,8.2,'#220e32');disk(g,4,-1,2.3,cream);
     at(g,0,-7,.11+.16*pulse-.055*phase);
     path(g,'M-26 -9Q-11 -9 13 4L14 9Q-1 1 -12 0Z',grad(g,-10,20,cream,gold,brass),dusk,1.9);
     g.restore();
     path(g,'M-14 7Q-6 19 9 13M15 4L21 1',null,shine,2.1);
   }
 }
 g.restore();
}
function whaleJaw(g,u){
 const {phase,pulse,shine,throat,cap,ink,eye,t,wake}=u;
 const open=pulse*(phase===3?0:1);
 at(g,57,21,0,1,1+.072*open);
 path(g,'M-108 -3Q-67 18 -24 7C3 1 42 -2 64 -23Q68 1 44 18Q21 38 -14 40Q-68 43 -108 -3Z',
   wash(g,-26,0,-38,43,phase===3?cream:throat,throat,cap),dusk,2.45);
 path(g,'M-44 11Q-39 32 -20 39M-29 9Q-21 30 -2 38M-14 6Q-4 28 14 34M4 3Q14 22 29 29M21 -1Q34 14 46 16M38 -7Q50 4 57 6',
   null,ink+'ad',2.2);
 path(g,'M-100 3Q-76 26 -48 32M-24 37Q-7 42 20 32M51 7L56 1',null,shine,2.1);
 path(g,'M-29 11Q-18 34 -5 35M-12 8Q-6 21 6 25M6 5Q13 16 22 22',null,shine+'89',1.72);
 path(g,'M-4 3Q36 -2 63 -22',null,phase===3?'#223460':dusk,3.3);
 if(phase===3)path(g,'M-7 -1Q-5 4 2 4',null,dusk,2.6);
 g.restore();
 if(open>.03){
   // The throat opens against a fixed jaw hinge without pulling the belly.
   g.save();
   g.beginPath();g.moveTo(54,24);
   g.quadraticCurveTo(98,17,120,-3);
   g.bezierCurveTo(123,-2+22*open,105,14+15*open,93,17+9*open);
   g.quadraticCurveTo(71,24+4*open,54,24);g.closePath();
   g.fillStyle='#240e29';g.fill();g.lineWidth=2.1;g.strokeStyle=dusk;g.stroke();g.clip();
   at(g,104,18,.03,1,open);
   ell(g,0,0,18.6,8.7,grad(g,-9,18,'#8c254e',eye,'#fff07d'));
   g.restore();g.restore();
   at(g,117,9,0,open);
   haze(g,1,-1,33+5*sin(15*t),eye+'d9');
   disk(g,6,0,7.2+1.6*sin(12*t),eye+'ac',cream,1.47);
   glint(g,6,-.2,10+2*sin(t*14),cream,t*2.3);
   for(let j=0;j<6;j++){
     const f=(t*1.2+j*.16)%1;
     disk(g,8+19*(1-f),(-21+j*7)*(1-f),.67+1.37*f,j%2?shine:cream);
   }
   g.restore();
 }
}
function constellation(g,u){
 const {t,shine,phase,pulse,eye}=u;
 path(g,'M-42 -3L-19 -34L4 -36L28 -41L47 -32L62 -43L88 -34M28 -41L41 -48',null,shine+'a4',1.33);
 for(let i=0;i<stars.length;i++){
   const [x,y,r]=stars[i],s=.82+.26*sin(3*t+i*2.03);
   if(r>2.5)glint(g,x,y,2.65*r*s,i%2?cream:shine,.09*sin(t+i));
   else disk(g,x,y,r*s,shine);
 }
 at(g,8,-8,.035*sin(t*2.51),1+.062*pulse);
 haze(g,0,0,32,(phase===3?'#fff692':eye)+'aa');
 disk(g,0,0,21,'#0d1b46',gilt(g,-20,40),2.4);
 disk(g,0,0,17,'#2c396c','#ffe27d',1.4);
 for(let n=0;n<4;n++){
   path(g,'M-2 -19L0 -25L2 -19L0 -15Z',gold);
   g.rotate(PI/2);
 }
 badge(g,0,0,0,1.21,phase===3?'#5bdad2':'#ef4756',dusk);
 g.restore();
}
function whaleCrown(g,u){
 const {t,phase,wave,shine,ink,cap,wake,pulse}=u;
 at(g,44,-48,.13*wave+.07*pulse);
 haze(g,0,-6,37,shine+'73');
 path(g,'M-23 5Q-27 -11 -44 -11Q-28 -21 -16 -12Q-26 -29 -7 -39Q-12 -30 -5 -26Q4 -20 1 -14Q6 -26 25 -24Q12 -17 16 -7Q8 10 -23 5Z',
   wash(g,-5,-35,-8,8,shine,cap,ink),dusk,2.6);
 path(g,'M-29 -13Q-15 -12 -11 -4M-9 -28Q-10 -22 -4 -18M10 -16Q4 -13 3 -7',null,shine,2);
 at(g,-5,-2,.031*sin(t*3));
 path(g,'M-20 -12L-8 -6L0 -19L9 -7L19 -13L15 3L0 10L-15 4Z',gilt(g,-18,28),dusk,2.35);
 path(g,'M-16 -6L0 3L16 -7L12 2L0 7L-12 2Z',brass);
 jewel(g,0,-5,.95,wake,shine);
 g.restore();
 if(phase===3){
     glint(g,11,-27,6.14+1.75*wave,cream,.18*sin(t*3));
   glint(g,-26,-22,5.28-.86*wave,cream);
   glint(g,-5,-32,3.91,ice);
 }else{
   glint(g,-25,-23+3*wave,5+2*pulse,cream);
   glint(g,17,-27-3*wave,4.2,shine);
 }
 g.restore();
}
export function drawInkWhale(g,pose={}){
 const {dx=1,dy=0,t=0,jog=0}=pose;
 const phase=min(3,max(0,pose.phase|0)),hurt=bound(pose.hurt),move=bound(pose.move);
 const attack=phase===3?0:bound(pose.attack);
 const wave=sin(t*2.29),swish=sin(jog*.58)*move,pulse=attack**.62;
 const [cap,ink,abyss,throat,shine,eye,wake]=skies[phase];
 const u={t,phase,hurt,wave,swish,pulse,cap,ink,abyss,throat,shine,eye,wake};
 at(g,0,0,0,dx<0?-1:1,1);
 g.lineJoin=g.lineCap='round';
 at(g,-5*hurt-8*pulse,-91+5.6*sin(t*1.83)+3*swish-5*pulse-3*hurt,
   .042*wave+.096*dy-.066*hurt-.07*pulse,.986,.986);
 aurora(g,u);
 flukes(g,u);
 path(g,'M-16 -24Q-26 -56 -56 -56Q-37 -71 -13 -59L12 -44Z',grad(g,-64,41,cap,ink,abyss),dusk,2.9);
 path(g,'M-46 -57Q-27 -59 -15 -44',null,shine,2.4);
 crescent(g,u,true);
 const body='M-65 0C-37 -11 -31 -45 12 -54C51 -64 96 -54 115 -24C133 9 107 47 65 56C21 68 -30 50 -63 20';
 path(g,body,wash(g,13,-61,32,49,cap,ink,abyss,ink),dusk,3.5);
 path(g,'M-53 3Q-27 -4 -12 -31Q13 -59 62 -53C6 -69 -20 -38 -39 -14Z',shine+'9c');
 path(g,'M-49 10Q-18 -15 -6 -19Q-9 -9 -17 1Q-7 -4 13 -6Q-3 3 -17 8Q-15 11 -12 13Z',wake+'70');
 path(g,'M-49 -5Q-12 -53 15 -51M47 -54Q82 -52 99 -35',null,shine,2.64);
 path(g,'M51 -27Q58 -22 72 -24Q100 -29 111 -12Q99 -21 86 -17Q101 -15 110 -7Q92 -14 79 -9L68 -11Z',ink);
 path(g,'M99 -18Q104 -14 109 -13M105 -6L111 -6M36 20Q54 19 58 12',null,shine,2.1);
 if(hurt>.01){
   g.save();g.globalAlpha*=hurt*.61;path(g,body,'#ffd5ed');g.restore();
 }
 whaleJaw(g,u);
 crescent(g,u,false);
 constellation(g,u);
 whaleEye(g,u);
 whaleCrown(g,u);
 driftingMail(g,u);
 if(phase===3){
   glint(g,98,-28,6.1+wave,cream);glint(g,-84,26,6.4-wave,cream);
 }
 g.restore();g.restore();
}

function courier(g,t){
 const wave=sin(3.1*t),lift=sin(4.2*t+.7),blink=sin(t*1.65)>.992;
 const shadow='#7186a4',edge='#29354e';
 for(let j=0;j<2;j++){
   path(g,'M5 -13L12 -12L11 -6Q18 -5 17 -2Q14 -1 7 -1Q4 -2 3 -5Z',
     grad(g,-12,11,'#f88b30','#ffcc50','#dd612c'),wine,1.8);
   path(g,'M9 -5L8 -2M13 -4L12 -2',null,'#e58a28',1.1);
   g.scale(-1,1);
 }
 at(g,0,-25+wave);
 // Tail, folded wing, downy chest and a little leather cross-body pouch.
 path(g,'M-7 4Q-23 0 -28 9L-18 10L-22 14L-10 13Z',shadow,edge,1.9);
 path(g,'M-17 -5C-25 4 -28 9 -23 12Q-18 15 -13 5L-7 -3Z','#e5e8ee',edge,1.8);
 path(g,'M-7 -15C-19 -10 -21 4 -15 13L-17 14Q-7 24 8 18L14 18L13 15Q25 8 15 -9Z',
   grad(g,-10,30,'#d3e5ff','#fffdf0','#b6c3d5'),edge,2);
 path(g,'M-11 -4Q-8 13 8 15Q-16 15 -11 -4','#fff9d6');
 path(g,'M15 -12Q9 3 -12 10',null,oak,5.2);
 path(g,'M15 -12Q9 3 -12 10',null,'#d47a39',2.37);
 at(g,-12,10,.16+.06*wave,.8);
 path(g,'M-12 -7L12 -7L11 7Q9 11 -10 9Z',grad(g,-7,18,'#c66537','#853b32'),dusk,2.1);
 path(g,'M-13 -8L12 -8L13 0L0 4L-12 1Z',grad(g,-8,11,'#ec9a41','#bc512f'),oak,1.65);
 rect(g,-2.7,-2,5.4,7,1.3,gold,brass,1.15);disk(g,0,1.1,1.16,cream);
 g.restore();
 // Fluffy face, turning just a little towards the recipient.
 at(g,1,-14,-.034+.047*lift);
 path(g,'M-20 -1C-20 -14 -9 -21 6 -18Q22 -15 21 -2L25 1L21 3L24 7L19 8Q16 16 3 17L-1 20L-4 17Q-17 16 -20 9L-25 8L-21 5L-25 2L-20 1Z',
   grad(g,-19,38,'#ced8f9','#fffef4','#fffbe5','#c4d6e6'),edge,2.06);
 path(g,'M-19 9Q-11 14 -5 11L-4 14L4 13L5 15Q-8 18 -19 9','#f5ffff');
 for(const s of [-1,1]){
   const x=s*9.7+2,y=1.85;
   ell(g,x+s*2,7.2,4.4,2.5,'#ffb08e');
   if(blink){
     at(g,x,y);
     path(g,'M-3 0Q0 -3 3 0',null,dusk,2.1);
     g.restore();
   }else{
     ell(g,x,y,3.5,4.55,dusk);
     ell(g,x,y+2,2.44,1.7,'#38658a');
     disk(g,x-.71,y-1.13,1.4,'white');disk(g,x+.95,y+1.68,.63,ice);
   }
 }
 path(g,'M-3 7Q0 14 5 12L9 7Z','#d66a2e',wine,1.52);
 path(g,'M-3.7 6.9Q0 1 4 3L10 6Q3 10 -3.7 6.9Z',
   grad(g,3,6,'#fff07e','#ffb32c'),wine,1.4);
 line(g,.8,5,3,4.7,cream,1.25);
 // Tiny navy peaked cap with brass braid.
 at(g,-2,-11,-.127+.042*wave);
 path(g,'M-15 1Q-25 -9 -12 -14Q-2 -18 13 -15Q23 -13 21 -7Q18 -1 14 1Z',
   grad(g,-16,18,'#83dfff','#3980d4','#2a3b89'),edge,2.1);
 path(g,'M-16 -8Q-10 -15 3 -13Q-8 -12 -13 -7Z','#ccf8fa');
 path(g,'M-15 -5Q2 -9 17 -5L16 2Q-3 -1 -14 2Z','#163b76',edge,1.5);
 path(g,'M-13 0Q1 -4 16 0Q26 5 16 5L0 3L-10 4Z',grad(g,-2,8,'#405c9c','#182951'),edge,1.6);
 path(g,'M-13 -2Q2 -6 17 -2',null,gold,1.65);
 letter(g,3,-5.5,.09,.45,'#e54738',oak);
 disk(g,-14,-2,2.06,gold,oak,.87);
 g.restore();g.restore();
 // Held letter bobs as the courier waves.
 at(g,14.5,4.8,-.21+.094*wave+.047*lift);
 letter(g,10,-3-.78*lift,-.09,.94);
 path(g,'M1 -3Q6 1 16 0Q20 8 11 10Q4 12 0 7L-3 4Z',
   grad(g,-2,13,'#fffce4','#e8e9f6','#718bb7'),edge,1.8);
 path(g,'M4 6Q8 9 12 5M7 2L14 3',null,'#aab6d1',1.36);
 g.restore();g.restore();
}
const props={courier,postbox,bottle,wreck,vault,ark,hive,satchel};
export function drawPost(g,kind,t=0,seed=1){
 const draw=props[kind];
 if(!Object.prototype.hasOwnProperty.call(props,kind))return;
 g.save();g.lineJoin=g.lineCap='round';
 draw(g,t+((Math.imul(seed|0,1103515245)>>>0)/4294967296)*12,seed|0);
 g.restore();
}

function flower(g,x,y,r,c=cream){
 at(g,x,y,.2,r/5);
 for(let i=0;i<5;i++){ell(g,0,-3,1.79,2.76,c);g.rotate(TAU/5)}
 disk(g,0,0,2.07,'#faa52a',brass,.65);disk(g,-.53,-.58,.73,cream);
 g.restore();
}
function postbox(g,t){
 const red=wash(g,-21,-39,22,-39,'#c4372e','#f56538','#e53b2d','#9f2931');
 const iron=wash(g,-12,0,14,0,'#194258','#386c80','#183c55');
 // Enamel pillar, brass shoe and a bolted cast-iron foot.
 ell(g,0,-3.7,26,4.2,'#173749',dusk,1.8);
 path(g,'M-25 -5L-19 -11L-14 -13H14L19 -11L25 -5Q22 1 0 0Q-19 0 -25 -5Z',iron,dusk,1.78);
 path(g,'M-21 -7Q-1 -3 22 -7',null,'#5da29e',1.64);
 rect(g,-11,-32,22,24,3,iron,dusk,1.8);
 rect(g,-13.5,-16,27,5.7,2.1,gilt(g,-16,5.7),oak,1.24);
 path(g,'M-21 -72H21V-29Q21 -24 14 -22L-11 -22Q-21 -23 -21 -29Z',red,dusk,2.36);
 path(g,'M-16 -65L-14 -36Q-14 -29 -8 -28M-9 -40L-9 -29',null,'#ffa467',2.03);
 rect(g,-24,-30.5,48,7.7,3.1,grad(g,-31,8,'#ff8a42','#de452a','#9a2531'),dusk,1.94);
 line(g,-20,-28,19,-28,gold,1.7);
 // The signal pennant rocks independently from the hinged flag.
 line(g,18,-49,30,-79,dusk,5.4);line(g,18,-49,30,-79,gold,2.6);
 disk(g,20.3,-51.6,4.2,gold,oak,1.37);disk(g,20,-52,1.8,cream);
 at(g,30,-79,.105*sin(t*3));
 path(g,'M0 -1Q8 1 16 -3L12 5L14 10Q6 14 -3 10Z',grad(g,-3,14,'#82fded','#1f9faa','#156485'),blue,1.8);
 glint(g,6,5.5,3.51,cream);g.restore();
 // Rounded dome and locked flap.
 path(g,'M-24 -70Q-22 -91 0 -91Q22 -91 24 -70Z',
   wash(g,-10,-93,1,-70,'#ffbf62','#ff6633','#cf2e2f'),wine,2.3);
 path(g,'M-18 -77Q-12 -88 -3 -87',null,'#ffda96',2.7);
 disk(g,0,-92,3.95,gilt(g,-96,8),oak,1.3);disk(g,-1,-93,1.28,cream);
 rect(g,-26,-74,52,7.3,3.2,grad(g,-74,7,'#ffac59','#d33632','#b03136'),wine,1.83);
 line(g,-22,-72,20,-72,cream,1.25);
 rect(g,-16,-64,32,10.4,2.42,'#541e31','#fdba61',1.56);
 rect(g,-13,-62,26,4.32,1.4,'#251e32');
 path(g,'M-16 -63Q-18 -69 0 -68Q16 -68 17 -63L14 -61H-13Z',gilt(g,-68,7),wine,1.3);
 const blink=max(0,sin(t*1.97))**4;
 haze(g,0,-43,24,'#fff88d80');
 badge(g,0,-43.26,0,.73,'#ce342a',wine);
 glint(g,12,-50,2+4*blink,cream,-.18);
 path(g,'M-14 -3Q-27 -15 -30 -12L-25 -5Q-36 -10 -33 -4L-22 -1Z','#39854c','#275a42',1.2);
 flower(g,-26,-8,4.6);
}
function shell(g,x,y,s,tilt=.1){
 at(g,x,y,tilt,s);
 path(g,'M-3 6Q-12 4 -10 -3Q-9 -7 -6 -6Q-4 -10 0 -8Q5 -10 6 -6Q10 -6 10 -2Q11 4 3 6Z',
   grad(g,-8,15,'#ffefb6','#ff9876','#ce4953'),wine,1.7);
 path(g,'M-7 -3L-2 4M-3 -6L-1 3M2 -6L1 3M7 -4L3 4',null,'#ffefe2',1.37);
 rect(g,-3.5,4.1,7,3,1,gold,brass,1.06);g.restore();
}
function bottle(g,t){
 const blink=.5+.5*sin(t*3.77);
 at(g,-4,-4,.26+.044*sin(2.71*t));
 // Thick glass heel, rolled letter and thread seen through the glaze.
 path(g,'M-7 -45L7 -45L7 -35C8 -31 15 -31 15 -23L15 -5Q15 2 2 2H-2Q-15 2 -15 -5L-15 -23C-15 -31 -7 -31 -7 -35Z',
   wash(g,-16,-15,15,-15,'#117683','#7affee','#60d7e1','#2189ad','#094967'),blue,2.1);
 path(g,'M-13 -13Q-3 -15 3 -12L13 -15V-5Q9 2 -4 0Q-13 0 -13 -5Z','#197eab');
 at(g,0,-18,-.24);
 rect(g,-7,-13.2,14,26.4,2.64,wash(g,-7,0,7,0,'#d07d34','#fff3ae','#ffcf5d','#bd6a32'),oak,1.25);
 ell(g,0,-12.44,7.2,2.4,'#ffedb1',brass,1.27);
 path(g,'M-3 -12Q2 -15 4 -12Q3 -11 1 -12',null,brass,1.11);
 line(g,-6.28,-.54,6.62,.74,wine,4.55);line(g,-6.28,-.91,6.62,.4,'#ed4340',2.55);
 disk(g,.14,.5,3.22,'#cf362d',wine,1.13);glint(g,0,.48,2.08,gold);
 g.restore();
 path(g,'M-11 -26Q-10 -31 -5 -31L-5 -40H-3V-33L-8 -25L-10 -6Q-13 -10 -11 -26M10 -26L11 -8L8 -13Z','#effff8bb');
 path(g,'M-12 -7Q-11 -2 -7 -2M-12 -22L-12 -15M10 -8L10 -5',null,'#e6fff9',1.72);
 rect(g,-6.4,-53.7,12.8,10.84,1.94,grad(g,-54,10,'#e2a663','#9d552f'),oak,1.63);
 ell(g,0,-52.9,6.31,1.97,'#f2bc77',oak,1.26);disk(g,-1.68,-53,.87,brass);
 rect(g,-9,-47,18,6,2.5,grad(g,-47,6,'#b1fff0','#29bac7','#1d8395'),blue,1.73);
 line(g,-5,-45,4,-45,cream,1.38);
 line(g,-7,-39.4,7,-37.7,oak,5.4);line(g,-7,-39.4,7,-37.7,gold,2.95);
 path(g,'M6 -38Q13 -40 10 -32L12 -28',null,brass,1.9);
 shell(g,12,-28,.61,.48);
 glint(g,-10,-20,3.8+1.81*blink);
 g.restore();
 for(let j=0;j<3;j++){
   const f=(.38*t+j*.343)%1;
   ell(g,-17+2.88*sin(j+t),-16-22*f,1+2*(1-f),1+2*(1-f),'#c0fef688','#fff7da',.96);
 }
}
function bee(g,x,y,t,s){
 at(g,x,y,.1*sin(7*t),s);
 const wing=.84+.32*sin(23*t);
 ell(g,-2,-5,3,4.5*wing,'#e8ffff',blue,1.29);
 ell(g,2,-5,2.95,4.34*wing,'#dcfcff',blue,1.29);
 path(g,'M-6 0L-10 -1L-6 3',dusk);
 ell(g,0,.5,7.04,4.91,'#ffba30',dusk,1.82);
 path(g,'M-3 -3Q-4 .4 -2 4M.8 -3Q-.41 -.3 1.56 4',null,dusk,2.31);
 disk(g,4.4,-.12,1.19,dusk);disk(g,4.16,-.51,.36,cream);
 g.restore();
}
function hive(g,t){
 // Woven skeps sit on a split stump. Glazed honey hangs over the rings.
 path(g,'M-27 -20L-24 -9L-30 -4L-16 -3L-1 -1L21 -3L29 -2L24 -9L28 -19Z',
   wash(g,-25,0,25,0,'#825035','#c37b42','#7a442e'),oak,1.73);
 path(g,'M-19 -13L-22 -7M-10 -11L-10 -6M3 -12L2 -6M18 -12L19 -6',null,'#e4a55b',1.82);
 ell(g,0,-18,32,7.5,'#fdca74',oak,2.21);
 path(g,'M-8 -66Q-10 -82 -1 -83Q8 -85 8 -72',null,oak,5.47);
 path(g,'M-8 -66Q-10 -82 -1 -83Q8 -85 8 -72',null,gold,2.61);
 const bands=[15.4,21,25.1,27.18,26.42];
 for(let j=0;j<bands.length;j++){
   const y=-69+j*10.1,w=bands[j];
   at(g,0,y,0,w/25,1);
   path(g,'M-24 -1C-24 -10 24 -10 24 -1Q30 8 16 9Q0 13 -16 9Q-30 8 -24 -1Z',
     grad(g,-8,18,'#fff8aa','#ffc746','#d47822'),oak,1.85);
   path(g,'M-20 -1Q-14 -6 -1 -5',null,'#fff4a8',2.24);
   path(g,'M16 -2L12 4M21 0L18 4',null,'#d07722',1.36);
   g.restore();
 }
 ell(g,0,-32,10.56,11.39,'#ad5128','#ffe876',2.17);
 ell(g,.8,-31.35,8.27,9.2,'#41223a',oak,2.12);
 path(g,'M-20 -56Q-9 -53 1 -55Q-1 -51 -5 -51L-9 -49Q-10 -38 -14 -43L-15 -51Q-18 -51 -20 -56Z',
   grad(g,-54,14,'#ffc727','#f68b14'),brass,1.38);
 path(g,'M-13 -49L-13 -45',null,cream,1.38);
 path(g,'M-16 -3Q-41 -4 -37 -18Q-28 -20 -25 -11Q-24 -18 -15 -14Z M11 -4Q18 -18 27 -13Q37 -19 40 -17Q40 -6 11 -4Z','#488d45','#315343',1.31);
 flower(g,-29,-15,6.28);flower(g,-18,-10,5.49,'#ffbb9b');flower(g,29,-11,6.16);
 for(let j=0;j<3;j++){
   const phase=t*(1.58+.33*j)+j*2.01;
   const dir=j===1?-1:1;
   at(g,dir*(31+4*cos(phase)),-66+(j===1?13:7)*sin(phase)+17*j,0,cos(phase)>0?1:-1,1);
   bee(g,0,2.1*sin(3*phase),t+j,.71+.13*j);
   g.restore();
 }
}
function satchel(g,t){
 const sway=sin(t*2.01),twinkle=sin(t*4.81);
 path(g,'M-25 -18C-45 -24 -41 -44 -23 -48Q9 -63 28 -47Q42 -33 24 -22',null,oak,7.3);
 path(g,'M-25 -18C-45 -24 -41 -44 -23 -48Q9 -63 28 -47Q42 -33 24 -22',null,'#cf7840',3.72);
 path(g,'M-31 -17Q-31 -39 -20 -41L17 -42Q27 -41 29 -24L27 -8Q12 -1 -29 -4Z',
   grad(g,-40,37,'#603242','#99603c','#5c3442'),dusk,2.06);
 letter(g,-18,-42,-.36+.025*sway,1.08);
 letter(g,12,-45,.38+.059*sway,1.23,'#3baaae');
 letter(g,-4,-52,.11+.04*sway,1.05,'#c52d37');
 path(g,'M-30 -32Q-1 -38 21 -34L27 -9Q13 -1 -24 -5L-31 -9Z',
   wash(g,-20,-36,3,-5,'#ec9a49','#bf6033','#893c32'),dusk,2);
 path(g,'M-27 -30L-25 -10Q-3 -5 19 -10M22 -31L23 -14',null,'#ffc164',1.49);
 path(g,'M-34 -35Q-12 -31 23 -36L25 -21L7 -14L-28 -19Z',
   grad(g,-35,21,'#e3974a','#bc6532','#a3442d'),oak,1.87);
 path(g,'M-32 -33L-28 -22L6 -17L21 -23',null,gold,1.44);
 path(g,'M-8 -31L2 -31L1 -13L-3 -9L-8 -14Z',oak);
 rect(g,-10,-23,13,10.4,1.68,gilt(g,-23,11),oak,1.38);
 rect(g,-7.58,-20.7,8.12,5.4,1,oak);line(g,-4,-21.61,-4,-18,gold,1.76);
 disk(g,-19,-24,2.01,gold,brass,1);disk(g,12,-25,2.01,gold,brass,1);
 letter(g,28,-14,.19,1.15);
 letter(g,17,-9,-.18,1.02,'#9e567e');
 glint(g,-10,-56,3.51+1.47*twinkle);
}

// Twisted ropes and wood grain bind the wreck to the ship it used to be.
function timber(g,x,y,u,v,w){
 line(g,x,y,u,v,dusk,w+2.77);line(g,x,y,u,v,'#975033',w);
 line(g,x-.77,y-.91,u-.77,v-.91,'#efaf61',w*.36);
}
function anchor(g,x,y,s,angle){
 at(g,x,y,angle,s);
 disk(g,0,-9,3.6,null,dusk,4.37);disk(g,0,-9,3.6,null,'#8babbb',1.94);
 path(g,'M0 -6V10M-6 -3H6M-9 4Q-1 15 9 4',null,dusk,5.2);
 path(g,'M0 -6V10M-6 -3H6M-9 4Q-1 15 9 4',null,'#8095ac',2.23);
 path(g,'M-12 0L-6 3L-11 7Z M12 0L6 3L11 7Z','#c5d6d4',dusk,1.36);
 g.restore();
}
function grass(g,x,y,s,t){
 at(g,x,y,0,s);
 const colors=['#59bd65','#23846a','#41c7a1','#68d79a','#8bce56'];
 for(let j=0;j<5;j++){
   at(g,0,0,(j-2)*.39+sin(1.86*t+.71*j)*.117,.68+.21*cos(j*5.4));
   path(g,'M0 0C-10 -8 3 -16 -4 -31C12 -19 1 -15 5 -5Z',
     grad(g,-31,31,colors[j],'#1b7965'),'#1d5451',1.6);
   path(g,'M1 -5Q-2 -9 1 -19',null,'#b2ed91b3',1.75);
   g.restore();
 }
 g.restore();
}
function barnacles(g,x,y,s){
 at(g,x,y,0,s);
 for(const [u,v,r] of [[-4,0,4.36],[2.5,.5,3.31],[0,-4,4.1],[6,-4,2.27]]){
   at(g,u,v,.2,r/4);
   path(g,'M-5 2L-3 -3H3L5 2Q0 6 -5 2Z',grad(g,-3,8,'#fdf0cc','#96b4b4'),dusk,1.19);
   ell(g,0,-2.59,2.51,1.65,'#5f505d','#fff1cc',1.14);
   g.restore();
 }
 g.restore();
}
function wreck(g,t){
 const breeze=sin(2.61*t),edge='#432738';
 // Broken mast, frayed shrouds, and the last fragment of a mail sail.
 timber(g,-3,-31,-47,-128,5.4);
 path(g,'M-51 -129L-49 -137L-46 -129L-43 -133L-43 -124Z','#eba85b',oak,1.4);
 path(g,'M-42 -121Q-48 -65 -75 -44M-43 -121Q5 -61 66 -30M-40 -112Q-13 -83 -3 -77T44 -47',null,oak,1.87);
 at(g,-43,-123,.16+.123*breeze);
 path(g,'M0 0Q-8 -4 -26 0L-20 2L-28 8L-15 5L-13 9L1 6Z','#bb4140',oak,1.55);
 path(g,'M-15 2L-3 2',null,'#ff9865',1.47);
 g.restore();
 at(g,-34,-107,.076+.032*breeze);
 g.transform(1,0,.049*breeze,1,0,0);
 path(g,'M-24 1Q-28 29 -7 55L0 50L6 56L9 40L14 48L21 38L22 47L30 45L42 53L37 35L44 41L46 35L39 27L48 30L52 25Q23 18 18 0Z',
   wash(g,-16,0,22,53,'#a47555','#ffe2a1','#d79c67','#936352'),edge,1.94);
 path(g,'M-19 6Q-18 20 -12 30L-3 40L-7 27L-9 16L-3 6Z','#ffe8af');
 path(g,'M-17 35L-9 30L3 32L1 39L-5 40L-6 47L-12 44Z M28 34L30 29L37 30L33 37L37 43Z','#bd5042');
 path(g,'M20 21L22 27L18 30L14 25L16 23Z M-5 9L2 9L4 15L-4 14Z',oak);
 path(g,'M-12 10L-11 16M10 33L8 39M41 20L34 21',null,'#aa6f4a',1.65);
 at(g,9,21,.24,.69);g.globalAlpha*=.83;
 path(g,'M-16 -9L16 -7L15 10L-15 8Z M-16 -9L0 3L16 -7',null,'#954337',3);
 g.restore();g.restore();
 timber(g,-64,-109,-6,-102,3.4);
 path(g,'M-35 -110L-36 -103M-31 -110L-32 -103M-28 -109L-29 -103',null,gold,1.83);
 // Splintered bulwarks and the ribs left standing on the far side.
 path(g,'M-76 -50Q-52 -66 -44 -60L-33 -65L-28 -54L-14 -55L24 -47L21 -41L30 -36L19 -35L16 -32L51 -30L64 -20L28 -10L-56 -22Z',
   grad(g,-60,41,'#864837','#4a2638','#302238'),edge,2.37);
 for(const [x,y,r] of [[-66,-63,.21],[-47,-58,.14],[-21,-53,.06],[2,-43,-.24],[18,-46,-.21],[41,-38,-.34]]){
   at(g,x,y,r);
   path(g,'M-4 33L-5 0L-1 4L0 -4L3 2L5 33Z',wash(g,-4,0,5,0,'#9a553d','#d4935a','#754038'),edge,1.93);
   line(g,-2,7,-2,15,'#fac176',1.38);disk(g,1.6,9.8,1.43,oak);
   g.restore();
 }
 path(g,'M-78 -51Q-46 -50 -18 -40L30 -34L45 -38L37 -30L57 -27L34 -24L62 -17L38 -18L48 -13L35 -9L-58 -10Q-72 -17 -78 -51Z',
   wash(g,-9,-56,-20,-11,'#ce8040','#975338','#63333b'),edge,2.85);
 path(g,'M-78 -52L-76 -46L-42 -40Q-2 -29 28 -30L40 -35L20 -36Q-20 -38 -78 -52Z','#eca657',oak,1.79);
 path(g,'M-72 -39Q-36 -27 28 -23M-66 -27Q-32 -18 34 -15',null,oak,2.2);
 path(g,'M-69 -37L-55 -33M-25 -25L9 -22M22 -20L31 -20M-59 -25L-40 -21',null,'#e59c59',1.63);
 for(const x of [-53,-12,18]){
   const y=x===-53?-43:-34;
   timber(g,x,y,x+2,-15,4.78);disk(g,x,y+3,1.4,dusk);
 }
 for(const [x,y] of [[-38,-31],[-26,-29],[3,-21]]){
   disk(g,x,y,4.83,'#2c2738',brass,2.38);disk(g,x-.82,y-1.14,2.47,'#185163');disk(g,x-1.5,y-2,1,ice);
 }
 path(g,'M-66 -49Q-60 -24 -47 -32L-30 -38Q-20 -13 -10 -19Q2 -25 10 -32',null,oak,3.87);
 path(g,'M-66 -49Q-60 -24 -47 -32L-30 -38Q-20 -13 -10 -19Q2 -25 10 -32',null,gold,1.57);
 // Detached prow and anchor half buried in the beach.
 path(g,'M32 -6L50 -13L42 -18L58 -19L50 -27L69 -28L78 -41Q80 -16 66 -6Z',grad(g,-39,35,'#da8946','#884031','#613139'),edge,2.28);
 path(g,'M79 -38L67 -18L56 -15M77 -22L64 -12',null,'#f7ac5f',1.7);
 anchor(g,56,-16,1.55,.39);
 grass(g,-72,-8,.88,t);grass(g,10,-8,.77,t+.8);
 path(g,'M-85 -3L-73 -10L-46 -10Q-35 -17 -12 -12L9 -10L34 -14L47 -9L78 -9L88 -4L49 -2L23 -4L-4 -1L-41 -4Z',
   grad(g,-14,15,'#f6cd7e','#c58955'),'#936747',1.55);
 barnacles(g,-58,-13,.96);barnacles(g,-35,-10,1.13);barnacles(g,38,-11,.8);
 shell(g,-10,-8,.78,-.15);
 path(g,'M-38 -7L-24 -6M3 -6L24 -8M54 -5L73 -6',null,'#ffe7ad',1.77);
 glint(g,2,-22,3.9+2*sin(t*3.47));
}
function pennant(g,x,y,s,r,t,color){
 at(g,x,y,r+.071*sin(4.28*t),s);
 g.transform(1,.035*sin(5.1*t),0,1,0,0);
 path(g,'M1 -1C-10 -7 -18 3 -32 -2L-24 4L-31 11Q-15 15 -2 8L1 9Z',color,dusk,1.68);
 path(g,'M-23 4Q-17 2 -8 3L-14 5Z','#fff2b68f');
 glint(g,-7,4,3.89,cream);
 g.restore();
}
function ark(g,t){
 const sway=sin(t*2.73),wind=sin(t*4.79);
 at(g,0,-6+1.31*sway,.019*sin(2.16*t));
 // Under-sail side of the cabin, stays, and a pair of masts.
 path(g,'M-66 -22L-62 -46L-39 -52L-23 -31L-30 -18Z',grad(g,-49,33,'#d95231','#98343c'),dusk,2.32);
 path(g,'M-69 -43L-63 -52L-43 -57L-34 -49Z','#1b8792',dusk,1.7);
 for(let j=0;j<2;j++)rect(g,-61+j*10,-41-j,7,9,2,'#ffe794',oak,1.44);
 timber(g,-46,-29,-47,-89,3.74);
 timber(g,8,-28,6,-115,4.35);
 path(g,'M-46 -86Q-62 -54 -77 -22M-47 -85Q-18 -94 6 -108Q50 -56 79 -33M-46 -73L-15 -25M6 -107L-53 -24',null,oak,1.62);
 pennant(g,-47,-87,.75,0,t,'#209dae');
 pennant(g,6,-111,.95,0,t+.18,'#ee4838');
 disk(g,6,-115,3.39,gold,oak,1.5);disk(g,-47,-90,2.63,gold,oak,1.25);
 // Jib, mizzen and broad painted mainsail. Each billows separately.
 at(g,39,-71,.035*wind);
 path(g,'M-8 -10Q22 23 42 34Q23 31 -6 37Q2 21 -8 -10Z',
   wash(g,-3,7,33,29,'#e6a252','#ffe7a9','#fff9e5'),oak,2.02);
 path(g,'M4 5Q18 23 37 31Q20 29 13 30Z','#e84135');
 path(g,'M9 15Q18 24 29 28L14 26Z',gold);
 g.restore();
 at(g,-45,-77,.025*wind);
 g.transform(1,0,.033*wind,1,0,0);
 path(g,'M-15 0L13 -3Q4 20 12 37Q-7 32 -24 40Q-29 16 -15 0Z',
   wash(g,-24,2,6,30,'#fce8af','#fff8d7','#f3c06d'),oak,1.93);
 path(g,'M-24 12Q-3 7 9 12L8 27Q-9 23 -25 31Z','#207ca0',blue,1.26);
 path(g,'M-23 12Q-9 8 7 11M-23 28Q-10 23 7 25',null,ice,1.13);
 glint(g,-8,18,7.2,cream);
 timber(g,-19,0,15,-3,2.4);
 g.restore();
 at(g,7,-96,.028*wind);
 g.transform(1,0,-.039*wind,1,0,0);
 path(g,'M-26 0Q6 4 30 -2Q15 23 38 61Q8 53 -29 63Q-43 29 -26 0Z',
   wash(g,-32,19,32,14,'#c99557','#fff9dd','#ffe0a0','#dfa251'),oak,2.18);
 path(g,'M-26 0Q6 4 30 -2L25 9Q4 14 -31 10Z','#ea4434');
 path(g,'M-34 43Q-7 38 31 46L36 58Q9 51 -29 61Z','#dd3534');
 path(g,'M-32 47Q-5 42 31 48M-31 55Q1 48 34 55',null,'#ffcd69',1.39);
 path(g,'M-31 16Q-35 28 -31 41L-26 26L-20 13L-25 18Z','#fffdfa');
 disk(g,-2,27,14.81,'#208ca1',brass,1.94);
 badge(g,-2,27,-.08,.91,'#e53631',wine);
 timber(g,-31,-.5,32,-2.6,2.93);
 timber(g,-32,63,39,61,2.45);
 g.restore();
 // Raised gunwale, gilt windows, planked hull, and messenger gull figurehead.
 path(g,'M-80 -35Q-26 -23 40 -31Q70 -40 80 -40Q85 -13 52 -5L-41 1Q-69 -1 -80 -35Z',
   grad(g,-39,41,'#c84b36','#a53131','#552539'),dusk,2.73);
 path(g,'M-76 -31Q-20 -22 4 -26Q55 -26 79 -39L76 -25Q47 -13 11 -11Q-26 -7 -66 -15Z',
   grad(g,-36,24,'#19617b','#189595','#0c4b66'),dusk,1.71);
 path(g,'M-79 -35Q-15 -17 67 -36L81 -40',null,dusk,6.45);
 path(g,'M-79 -35Q-15 -17 67 -36L81 -40',null,gold,3.68);
 path(g,'M-67 -13Q-43 -5 32 -13L73 -24M-54 -6Q-36 -1 -8 -4L54 -10',null,'#e48a4e',1.52);
 for(const x of [-49,-12,33,62]){
   const y=-17-(abs(x-2)/26)**2-2*(x>0);
   disk(g,x,y,4.68,blue,gold,1.51);disk(g,x-1,y-1,2.38,ice);
 }
 path(g,'M-39 -27L-35 -7M22 -27L21 -7M47 -30L42 -12',null,dusk,4.62);
 path(g,'M-39 -27L-35 -7M22 -27L21 -7M47 -30L42 -12',null,gold,1.86);
 anchor(g,-65,-19,.82,-.29);
 at(g,73,-39,.065*wind);
 path(g,'M-13 12Q-11 5 -5 -2Q-1 -7 0 -12Q-1 -19 6 -19Q13 -20 13 -14Q17 -10 9 -7L5 2L-4 11Z',
   grad(g,-19,27,'#fff7de','#eed399','#b76a32'),oak,1.7);
 path(g,'M11 -15L19 -12L10 -10Z',gold,oak,1.12);disk(g,7,-14,1.75,dusk);
 path(g,'M-4 4Q-21 1 -21 -15L-16 -9L-9 -16Q-10 -6 -1 -3Z',cream,oak,1.45);
 path(g,'M-6 0L-15 -7',null,gold,1.5);
 g.restore();
 haze(g,-64,-43,14,'#fff1b27a');
 glint(g,-63,-41,4.4+wind,cream);
 // Foam curls along the moving waterline, without an extra ground shadow.
 path(g,'M-69 -8Q-44 3 -25 -4Q0 3 21 -6Q48 -3 66 -17L73 -15L87 -23Q77 -10 68 -7L77 -6Q44 1 23 0L9 3L-15 3L-38 6L-61 3Z','#88f7ecbf');
 path(g,'M-68 -6Q-48 3 -33 -3M-19 -2Q-2 2 14 -3Q37 0 56 -10Q69 -8 79 -16',null,'#f2fff7',2.77);
 for(let j=0;j<9;j++){
   const f=(.87*t+j*.319)%1;
   disk(g,(j%2?1:-1)*(57+24*f),-5-13*sin(PI*f)+sin(j)*3,.71+1.81*(1-f),'#edffef');
 }
 g.restore();
}
function coral(g,x,y,s,r){
 at(g,x,y,r,s);
 const sprig='M0 -2Q-5 -7 -2 -21L-6 -31M-2 -17L8 -22L10 -32M-2 -11L-15 -18L-14 -29M-14 -21L-21 -25M7 -22L15 -24';
 path(g,sprig,null,'#933452',6.44);
 path(g,sprig,null,'#ed6168',4.19);
 path(g,sprig,null,'#ffac75',1.71);
 for(const [u,v] of [[-6,-31],[10,-32],[-14,-29],[-21,-25],[15,-24]])disk(g,u,v,2.2,'#ffdda3');
 g.restore();
}
const runes=[
 'M-5 4L-3 -3L0 1L4 -4L5 5M-4 0H4',
 'M-5 1L0 -5L5 1L0 5Z M0 0V5',
 'M-4 -4L3 -4L-3 4L4 4M0 -6V6',
 'M-5 -4L0 3L5 -4M0 3V6',
 'M-5 4L-1 -5L5 -4L2 2L0 -1M-2 4L4 4'
];
function vault(g,t){
 const gleam=sin(t*2.61),stone='#293147',water='#149695';
 const face=wash(g,-83,-30,85,-31,'#395461','#5a8490','#305268','#29526a');
 // Stepped base and a recessed arch. The stars behind the door drift upward.
 path(g,'M-99 -2L-95 -12L-88 -16H86L95 -13L99 -3L42 -1L17 -3L-69 -1Z',
   grad(g,-15,14,'#99b7a7','#608982','#3b585d'),stone,2.57);
 path(g,'M-88 -14L-84 -23L81 -23L90 -12L-86 -11Z',face,stone,2.18);
 path(g,'M-92 -9H-40M-32 -9L-6 -9M6 -10H63L90 -9',null,'#abc69f',2.38);
 path(g,'M-76 -19L-75 -89C-75 -179 75 -179 75 -89V-20Z',grad(g,-152,132,'#8abfc2','#397087','#203d55'),stone,3.18);
 path(g,'M-52 -18L-53 -88C-53 -155 53 -155 53 -88L53 -17Z',
   grad(g,-135,119,'#14335a','#172141','#0e5370'),stone,3.57);
 haze(g,1,-81,53,'#3cdce2b8');
 for(let j=0;j<11;j++){
   const f=(t*.217+.174*j)%1;
   const x=sin(j*2.441)*40,y=-21-f*77;
   disk(g,x,y,.72+1.21*sin(f*PI),ice+'b9');
 }
 path(g,'M0 -126L0 -24M-45 -60L-27 -28L-1 -21L32 -34L48 -64M-41 -101L-24 -87M36 -106L25 -89',null,water,2.4);
 path(g,'M-37 -63L-19 -38L-11 -35M9 -38L23 -43L36 -67',null,'#91eee2',1.63);
 // Voussoirs and inlaid glyphs radiate around the keystone.
 at(g,0,-84);
 for(let j=-5;j<=5;j++){
   at(g,0,0,j*.2856);
   path(g,'M-10 -70L-6 -51L7 -51L10 -70Q1 -74 -10 -70Z',
     grad(g,-74,24,j%2?'#a8d2b9':'#8fbbbc','#4a7e87','#295267'),stone,2.02);
   path(g,'M-7 -70L6 -70L8 -68M-6 -68L-4 -59',null,'#c0e0be',1.64);
   at(g,0,-61,.03,.83);
   path(g,runes[(j+5)%runes.length],null,sin(j+t*3)>.25?cream:ice,2.03);
   g.restore();g.restore();
 }
 g.restore();
 for(let j=0;j<2;j++){
   const marble=wash(g,48,-56,84,-56,'#386372','#75a8a4','#467c84','#225063');
   path(g,'M47 -86L78 -84L77 -21L51 -20Z',marble,stone,2.72);
   path(g,'M54 -75L68 -75L70 -34L53 -34Z','#28445a',stone,1.69);
   line(g,57,-73,58,-37,'#327983',2.1);
   for(let k=0;k<3;k++){
     at(g,61.4,-68+k*13.4,0,.76);
     path(g,runes[k+1],null,k===1?gold:ice,2.12);
     g.restore();
   }
   rect(g,45,-90,37,11,2.64,grad(g,-90,11,'#97c2b4','#486e7e','#224c62'),stone,2.18);
   rect(g,45,-35,36,9.63,2.18,marble,stone,2.13);
   rect(g,42,-28,44,11.37,2.51,grad(g,-28,11,'#91c1a8','#4a7d7e'),stone,2.36);
   path(g,'M49 -87H77M48 -25L68 -25M73 -24H81',null,'#e5d79b',1.67);
   path(g,'M73 -76L81 -60L75 -49L80 -40L77 -35M56 -23L59 -20L57 -17',null,'#243d54',1.92);
   // Moss, climbing kelp and branches of rose coral.
   path(g,'M57 -94L60 -104L68 -109L71 -97L81 -94L87 -86L76 -88L71 -83L62 -89Z','#408f58','#245753',1.71);
   path(g,'M62 -98L66 -102L68 -96L74 -92L62 -94Z','#95ca63');
   grass(g,78,-16,1.53,t+j*.7);
   coral(g,85,-8,.81,j?.25:-.05);
   grass(g,63,-11,.84,t+1.1*j);
   barnacles(g,56,-17,.84);
   g.scale(-1,1);
 }
 // Seal door: a rotating celestial compass and a fixed winged mail seal.
 at(g,0,-77);
 disk(g,0,0,38,'#134864',stone,3.47);
 disk(g,0,0,33.5,'#183151','#4aada9',2.23);
 at(g,0,0,t*.135);
 for(let j=0;j<16;j++){
   if(j%4===0)path(g,'M-6 -34L0 -44L6 -34L0 -25Z',gilt(g,-44,19),stone,1.77);
   else path(g,'M-2 -35L0 -37L2 -35L0 -30Z',j%2?ice:gold);
   g.rotate(PI/8);
 }
 g.restore();
 disk(g,0,0,26,'#287685','#efbd6a',2);
 disk(g,0,0,21,'#16616f',ice,1.4);
 haze(g,0,0,31+3*gleam,'#66fff2bf');
 badge(g,0,0,0,1.14,'#e7474a',dusk);
 glint(g,0,-16,4.39+gleam,cream);glint(g,0,16,3.8-gleam,ice);
 g.restore();
 path(g,'M-15 -150L-10 -160L0 -164L11 -160L15 -149L9 -135L0 -131L-8 -135Z',
   grad(g,-163,31,'#d7e5bb','#65a8ab','#31718a'),stone,2.28);
 path(g,'M-10 -154L0 -160L10 -154',null,cream,1.73);
 haze(g,0,-146,15+gleam*2,'#84fff4ce');jewel(g,0,-146,1.13,'#1a9aab',ice);
 shell(g,-37,-9,.79,-.27);shell(g,64,-9,.51,.22);
 for(let j=0;j<7;j++){
   const f=(.177*t+.32*j)%1;
   const x=(j%2?1:-1)*(83+11*sin(t*1.7+j*3.77));
   ell(g,x,-41-90*f,1.58+1.74*f,1.52+1.63*f,'#b6f7fc74','#e1fff7',1.04);
 }
}
