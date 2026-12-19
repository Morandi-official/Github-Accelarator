// Isles • local sea and meadow animations. Origin is a ground or water contact point.
const swatches=[
  {edge:'#123f56',shadow:'#155169',color:'#1598a1',light:'#66ece1',trim:'#ffe1a1'},
  {edge:'#69343a',shadow:'#a4392d',color:'#f06c27',light:'#ffb84f',trim:'#ffefb1'}
];
const ink='#3e2d40',wood='#643937',gold='#ffd278',pearl='#fff9d8',navy='#224367';
const sin=Math.sin,cos=Math.cos,tau=2*Math.PI;
const art=new Map();
function shape(g,d,c,b,w=1.6){
  let p=art.get(d);if(!p){p=new Path2D(d);art.set(d,p)}
  if(c){g.fillStyle=c;g.fill(p)}
  if(b){g.lineWidth=w;g.strokeStyle=b;g.stroke(p)}
}
function grad(g,y,h,a,b,c){
  const d=g.createLinearGradient(-h*.18,y,h*.12,y+h);
  d.addColorStop(0,a);if(c)d.addColorStop(.54,b);d.addColorStop(1,c||b);return d;
}
function oval(g,x,y,rx,ry,c,b,w=1.4){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);
  if(c){g.fillStyle=c;g.fill()}
  if(b){g.strokeStyle=b;g.lineWidth=w;g.stroke()}
}
function dot(g,x,y,r,c,b,w){oval(g,x,y,r,r,c,b,w)}
function at(g,x,y,v=1,a=0){
  g.save();g.translate(x,y);if(v!==1)g.scale(v,v);if(a)g.rotate(a);
}
function glow(g,x,y,r,core,edge){
  const d=g.createRadialGradient(x,y,.1,x,y,r);
  d.addColorStop(0,core);d.addColorStop(.46,edge);d.addColorStop(1,edge.slice(0,7)+'00');
  dot(g,x,y,r,d);
}
function star(g,x,y,r,c=pearl){
  at(g,x,y,r);shape(g,'M0 -1Q.08 -.08 .76 0Q.08 .08 0 1Q-.08 .08 -.76 0Q-.08 -.08 0 -1',c);g.restore();
}
function petal(g,x,y,r){
  at(g,x,y,r);
  for(let n=0;n<5;n++){g.rotate(tau/5);oval(g,0,-.54,.32,.49,pearl)}
  dot(g,0,0,.3,'#efaa32');g.restore();
}
function wake(g,t,speed){
  const surge=sin(3.8*t);
  oval(g,0,5,60+2*surge,12,'#0b416758');
  if(speed<.02)return;
  g.save();
  g.globalAlpha*=speed;
  shape(g,'M41 -10Q-26 -11 -102 -16L-88 -9L-114 -6L-89 0L-123 3Q-80 24 -23 17L36 10Z','#b7fdee30');
  shape(g,'M-52 -8Q-68 -18 -99 -13M-47 -5Q-63 -13 -72 -8M-41 7Q-74 21 -94 13',null,'#d9fff0a5',2.4);
  for(let n=0;n<14;n++){
    const f=(t*1.22+n*.618)%1;
    const x=-35-(70+19*sin(n*8))*f,y=5+sin(38*n)*(7+7*f)+1.4*surge;
    oval(g,x,y,5*(1-f)+.8,1.3*(1-f)+.5,'#dcfff2ce');
  }
  g.restore();
}
function sail(g,t,v,s,seat){
  shape(g,'M-34 -7L-32 -77',null,ink,5);
  shape(g,'M-34 -7L-32 -77',null,'#dc9959',2.9);
  shape(g,'M-32 -65Q4 -33 54 -15M-32 -65L-56 -12',null,'#6d4136',1.4);
  at(g,-32,-74,1,.09*sin(5.4*t));
  shape(g,'M0 -2C-6 -6 -16 1 -28 -3L-21 3L-29 8Q-18 13 -1 8Z',s.color,s.edge,1.5);
  shape(g,'M-5 1Q-19 5 -24 2L-21 5Q-13 7 -5 3Z',s.light);
  star(g,-9,4,3.5,s.trim);
  g.restore();
  dot(g,-32,-78,3.6,gold,wood,1.5);
  dot(g,-33,-79,1.4,pearl);
  at(g,-32,-62);
  g.transform(1,0,.04*sin(t*4.3)-.025*v,1,0,0);
  shape(g,'M0 -3Q-21 1 -31 30L-31 43Q-9 37 15 45Q10 16 0 -3Z',grad(g,0,49,'#fffce3','#ffefbc','#dfa266'),wood,1.9);
  shape(g,'M0 -2Q-8 11 -4 39L12 42Q8 16 0 -2Z','#e4b775');
  shape(g,'M-4 2Q-14 12 -21 26L-13 21Q-10 12 -4 2',pearl);
  shape(g,'M-29 23Q-10 18 9 24L12 35Q-5 28 -31 34Z',s.color);
  shape(g,'M-29 24Q-10 20 9 25M-30 32Q-13 27 12 33',null,s.light,1.2);
  if(seat===1)petal(g,-17,26.5,5.7);
  else{
    shape(g,'M-23 27L-18 21L-13 26L-18 31Z',s.shadow,s.trim,1.1);
    star(g,-18,26,3,s.trim);
  }
  shape(g,'M-32 43Q-13 38 16 45',null,wood,3.5);
  shape(g,'M-32 42Q-13 37 16 44',null,gold,1.6);
  g.restore();
}
function deck(g,t,s){
  shape(g,'M-54 -10Q-25 -25 29 -22L60 -19L52 -8L29 1L-42 2Z',grad(g,-21,23,'#9b5234','#efb465','#b27046'),ink,2.2);
  shape(g,'M-52 -12Q-15 -23 49 -18M-46 -7L37 -11M-26 -18L-21 -2M21 -21L24 -4',null,'#885335',1.5);
  shape(g,'M-54 -11Q-30 -26 57 -19',null,gold,2.4);
  // Raised prow lantern and tiller.
  shape(g,'M41 -16L50 -32L53 -33L53 -13Z',s.shadow,s.edge,1.7);
  glow(g,51,-28,13,'#ffffce','#ffe58071');
  shape(g,'M46 -30L50 -35L56 -30L54 -23H48Z','#ffb336',wood,1.5);
  star(g,51,-28,3.8+sin(t*5)*.6);
  shape(g,'M-48 -12L-62 -20',null,wood,5.5);
  shape(g,'M-48 -13L-62 -21',null,'#ffc66c',2.8);
}
function hull(g,t,v,s,seat){
  shape(g,'M-58 -14Q-31 -4 16 -9Q46 -12 63 -23Q58 -2 41 8Q7 18 -37 9Q-52 4 -58 -14Z',grad(g,-15,30,'#e99447','#9c5136','#603338'),ink,2.3);
  shape(g,'M-54 -9Q-27 1 28 -8L60 -19L54 -7Q26 5 -20 4L-47 0Z',s.color,s.edge,1.5);
  shape(g,'M-56 -13Q-12 1 49 -15L61 -21',null,gold,3.3);
  shape(g,'M-52 -13Q-23 -5 13 -9M45 -14L59 -20',null,pearl,1.3);
  shape(g,'M-47 1Q-9 11 44 1M-35 8Q-13 15 36 9',null,'#efa155',1.4);
  shape(g,'M-36 -7L-29 9M33 -10L25 10',null,wood,4.3);
  shape(g,'M-36 -7L-29 9M33 -10L25 10',null,'#e6a45c',2);
  for(const x of [-22,18]){
    dot(g,x,x<0?0:-1,3.9,s.edge,'#ffc55d',1.7);
    dot(g,x-1,x<0?-1:-2,1.55,s.light);
  }
  shape(g,'M-14 -6L-1 -8L12 -7L8 5L-2 10L-12 5Z',s.shadow,wood,2.3);
  shape(g,'M-13 -5L-1 -7L10 -6L7 4L-2 8L-11 4Z',s.color,gold,1.5);
  if(seat===1)petal(g,-1,0,5.3);
  else{
    shape(g,'M-8 -1L-2 -6L4 -1L-2 5Z',s.edge,s.trim,1.3);star(g,-2,-1,4);
  }
  // Foaming bow and trailing ripples above the plank line.
  at(g,0,.8*sin(t*4.1));
  shape(g,'M-53 4Q-41 15 -20 14Q-5 18 15 14Q38 15 49 5L56 7L47 12L52 14L35 15Q10 24 -25 18Q-46 18 -53 4Z','#79ecdf98');
  shape(g,'M-54 5Q-41 13 -29 10Q-18 18 0 14Q11 18 28 11Q38 13 51 5',null,'#e0fff4',2.4);
  if(v>.05){
    g.globalAlpha*=v;
    shape(g,'M38 9Q52 4 57 -7L56 -1L67 -9Q64 4 54 5L60 7L48 11Z','#effff2');
    for(let n=0;n<6;n++){
      const f=(t*1.9+n*.237)%1;
      dot(g,50+19*f+3*cos(n),3-sin(Math.PI*f)*(9+7*sin(n)),2.5*(1-f)+.3,'#ecfff7');
    }
  }
  g.restore();
}
// Draw the hero between these layers, at (0,-6) and 80% native scale.
export function drawBoat(g,seat,t=0,direction=1,speed=0,layer='back',restored=false){
  const s=swatches[seat]||swatches[0],v=Math.max(0,Math.min(speed,1));
  g.save();g.lineJoin=g.lineCap='round';if(direction<0)g.scale(-1,1);
  if(layer==='back')wake(g,t,v);
  g.translate(0,1.25*sin(t*3.95+seat));
  g.rotate(.015*sin(t*3.2)-.014*v);
  if(layer==='back'){
    if(restored){
      shape(g,'M-32 -77 Q-68 -63 -77 -23 Q-60 -25 -38 -21 Q-38 -52 -32 -77Z',grad(g,-71,54,'#feffcf',s.light,s.color),s.edge,1.7);
      shape(g,'M-40 -67 Q-63 -63 -74 -30 M-70 -32 Q-58 -34 -44 -30',null,pearl,1.8);
      at(g,-32,-74,1,.06*sin(t*5)-.13);
      shape(g,'M-5 -1 C-22 -21 -42 0 -62 -17 L-56 -6 L-65 -2 C-41 9 -23 -9 -4 7Z',s.color,gold,1.5);
      star(g,-34,-4,4.4,pearl);g.restore();
    }
    sail(g,t,v,s,seat);deck(g,t,s);
  }else if(layer==='front'){
    hull(g,t,v,s,seat);
    if(restored){
      shape(g,'M47 -5 Q66 -13 65 -37 L74 -34 L67 -47 L79 -38 Q84 -13 52 1Z',grad(g,-43,45,pearl,gold,'#bb6631'),s.edge,1.6);
      shape(g,'M63 -16 Q77 -21 74 -33 Q74 -15 60 -12Z',s.color);
      star(g,74,-33,6,s.light);
    }
  }
  g.restore();
}
const school=[[-36,0,.83],[-15,-14,.93],[-9,7,.77],[12,-1,1.13],[17,15,.72],[35,-7,.9]];
function fish(g,t,n){
  const goldFish=n%3===0;
  for(let j=0;j<school.length;j++){
    const [x,y,v]=school[j],a=t*3.8+j*2.3;
    at(g,x+3*sin(a*.4),y+2.8*cos(a*.5),v,.11*sin(a));
    const bright=goldFish&&j===3;
    const c=bright?'#f4af56':'#17598a',b=bright?'#ffdc76':'#73d2dd';
    at(g,-5,0,1,.44*sin(a*2.1));
    shape(g,'M1 0L-8 -5L-7 0L-9 5Z',bright?'#eb7433':'#1f6d8f');
    g.restore();
    shape(g,'M-8 0Q4 -9 11 0Q3 8 -8 0Z',c);
    shape(g,'M-4 -1Q3 -5 8 -1Q4 -3 -4 -1M-1 2L4 2L0 6Z',b);
    dot(g,6,-.3,.95,bright?ink:'#c3f5e8');
    g.restore();
  }
  for(let j=0;j<5;j++){
    const f=(t*.36+.314*j)%1;
    dot(g,-18+j*13+sin(t+j)*4,8+sin(j*3.86)*13-23*f,.8+1.9*f,'#d4fff522','#dbfff29d',.85);
  }
}
function gull(g,t){
  const wing=sin(t*4.6),b='#354567';
  g.translate(0,1.6*wing);
  for(const j of [-1,1]){
    g.save();g.scale(1,j*(.76+.2*wing));
    g.rotate((j===-1?.13:.1)*wing);
    shape(g,'M-12 2Q-19 20 -25 25L-12 23L-1 15Q11 11 7 0Z',j===-1?'#d3deef':'#fffce9',b,1.55);
    shape(g,'M-24 24L-12 22L-5 17L-10 18L-9 14L-14 16L-13 13L-18 15Z',b);
    shape(g,'M-9 11L-4 6L3 7',null,'#adc2d9',1.4);
    g.restore();
  }
  shape(g,'M-10 0L-21 -6L-20 0L-22 5Z','#e4ebf1',b,1.5);
  shape(g,'M-14 0Q-6 -8 8 -5Q19 -10 21 0Q18 7 10 4Q-3 8 -14 0Z',grad(g,-7,14,'#fffdf1','#d9eaf3','#9fb5d1'),b,1.5);
  shape(g,'M20 -3L29 0L20 3Z','#fcb548','#9a553b',1.15);
  dot(g,16,-2,1.65,b);dot(g,15.7,-2.6,.54,'#fff');
}
function flies(g,t,n){
  const cold=(n&1)!==0;
  for(let j=0;j<7;j++){
    const a=j*2.39+t*.55,x=cos(a)*(10+j*3.7)+4*sin(2.9*t+j),y=sin(a)*(12+j*2.8)+5*cos(t*2.3+j*3);
    const v=.36+.64*(.5+.5*sin(3*t+j*2.6));
    glow(g,x,y,v*13,'#fffce1',cold?'#54ffdb7d':'#ffe849a4');
    dot(g,x,y,v*2.5,cold?'#d8fffc':'#ffface');
    if(v>.89)star(g,x,y,5.4*v,'#ffffff');
  }
}
const wings=[['#813d54','#ef673e','#ffc35b'],['#304572','#307aca','#7eedff'],['#683b78','#c462b3','#ffaed8']];
function butterfly(g,t,n){
  const [edge,mid,light]=wings[Math.abs(n)%3];
  const flap=.58+.4*sin(t*14.3);
  g.translate(0,1.9*sin(t*6));
  for(const j of [-1,1]){
    g.save();g.scale(1,flap*j);
    shape(g,'M1 0Q-3 11 -10 13Q-21 17 -17 7L-7 1Z',mid,edge,1.6);
    shape(g,'M-3 0Q-9 11 -2 16Q12 25 14 11Q13 5 4 0Z',grad(g,0,18,light,mid,edge),edge,1.7);
    shape(g,'M1 3L3 13L9 12L10 8Z M-7 5L-15 7L-13 10L-10 9Z',light);
    dot(g,5,15,1.8,pearl);dot(g,10,13,1.1,pearl);
    g.restore();
  }
  shape(g,'M5 0Q10 -5 16 -5M5 0Q11 5 16 6',null,edge,1.2);
  oval(g,-1,0,8,2.2,ink);dot(g,6,0,2.45,edge);
}
function deer(g,t,n){
  const step=sin(t*4.4),rest=sin(t*2.7),b='#60373d';
  const dark='#a35137',sand='#ffd396';
  g.scale(.91,.91);
  for(const j of [-1,1]){
    for(const k of [-1,1]){
      const a=(j===1?-1:1)*step*.2*k;
      at(g,17*j-3+k*4,-22,1,a);
      shape(g,'M-5 -2L4 -3L2 8L3 19L6 22H-3L-4 11Z',k<0?dark:'#d88142',b,1.55);
      shape(g,'M-3 17L3 17L5 21L-3 21Z',ink);
      g.restore();
    }
  }
  g.translate(0,-31-rest*.6);
  at(g,-25,-7,1,rest*.16);
  shape(g,'M3 5Q-14 7 -14 -7Q0 -12 3 5Z',sand,b,1.6);
  shape(g,'M-11 -6L-4 0L-1 -3Z',pearl);
  g.restore();
  shape(g,'M-28 -1Q-22 -15 -5 -11Q11 -7 19 -21L28 -19Q25 0 20 7Q9 17 -11 15Q-30 17 -28 -1Z',grad(g,-14,31,'#f9b663','#cc703a','#9b4d36'),b,2.1);
  shape(g,'M-24 7Q-8 15 11 8L19 -4Q15 12 5 13Q-12 18 -24 7Z',pearl);
  for(const [x,y,r] of [[-19,-3,2.2],[-10,-6,2.5],[-4,-2,1.8],[-14,2,1.5],[2,1,1.75]])dot(g,x,y,r,pearl);
  at(g,21,-19,1,.045*rest+.07*sin(t*1.7));
  for(const j of [-1,1]){
    at(g,j*5,-9,1,j*.36);
    shape(g,'M0 0Q-4 -14 -1 -20M-2 -8L4 -14M-2 -5L-9 -13',null,b,4.1);
    shape(g,'M0 0Q-4 -14 -1 -20M-2 -8L4 -14M-2 -5L-9 -13',null,gold,2.1);
    g.restore();
  }
  at(g,-8,-8,1,.16*sin(t*4.5));
  shape(g,'M0 5Q-15 2 -17 -11Q-1 -12 0 5Z','#d88043',b,1.8);
  shape(g,'M-4 1Q-12 -2 -14 -9Q-6 -8 -4 1Z','#ffd0a8');
  g.restore();
  shape(g,'M-14 -1Q-9 -18 6 -15Q14 -14 15 -3L23 3Q25 12 12 13L4 11L-1 20L-5 17L-12 21L-10 10Q-17 7 -14 -1Z',grad(g,-14,31,'#ffcb7d','#e18a48','#a85336'),b,1.9);
  shape(g,'M-10 4Q-5 13 3 4L14 1L22 4Q22 14 4 9L0 16L-4 13L-10 18L-9 10Z',pearl);
  dot(g,-8,-4,1.7,pearl);dot(g,-5,-8,1.35,pearl);
  if(cos(t*1.9)>.989)shape(g,'M2 0L7 -1',null,ink,2);
  else{oval(g,5,-2,3.1,4.2,ink);dot(g,4,-3.7,1.25,'#fff')}
  oval(g,21,3,3.5,2.7,ink);oval(g,.5,4,3,.95,'#f59878');
  if(n%2===0)petal(g,-12,-8,5.2);
  g.restore();
}
function whale(g,t){
  const swell=sin(t*1.23),rise=Math.max(0,cos(t*1.23)),wave=sin(t*2.7);
  const dark='#1b365e';
  oval(g,4,1,102,17,'#11386343');
  oval(g,1,-1,112+5*wave,17+1.7*wave,'#4de6e831','#bcffff80',2.2);
  shape(g,'M-104 -6Q-62 -26 5 -18Q69 -22 108 -6',null,'#d1ffffb6',2);
  at(g,0,-19-8*swell,1,-.12*swell);
  at(g,-57,6,1,.22*wave);
  shape(g,'M12 -12Q-17 -11 -20 -28L-33 -23Q-37 6 1 14L15 11Z',grad(g,-24,40,'#72ddf5','#236ead','#25477a'),dark,2.5);
  shape(g,'M-21 -20Q-50 -12 -56 -40Q-43 -33 -28 -39Q-24 -50 -4 -54L6 -60Q8 -34 -21 -20Z',grad(g,-58,42,'#71deef','#227ec2','#364b91'),dark,2.5);
  shape(g,'M-51 -35Q-36 -31 -28 -36L-25 -31L-21 -41L3 -55Q-13 -50 -23 -27Q-30 -30 -44 -29Z','#98f5ee');
  g.restore();
  shape(g,'M-28 -17Q-31 -42 -43 -46Q-22 -51 -1 -33Z','#3573bc',dark,2.4);
  shape(g,'M-67 -4C-34 -4 -21 -45 34 -48Q82 -52 98 -16C112 19 73 38 22 36Q-41 35 -67 11',grad(g,-49,85,'#70e7ee','#267bc3','#283f84'),dark,2.8);
  shape(g,'M-57 10Q-17 25 9 21Q63 21 99 -7Q101 9 86 19Q73 31 38 34Q-25 38 -57 10Z',grad(g,-7,42,'#fffce0','#cef5eb','#69adc8'),navy,1.8);
  shape(g,'M25 21Q36 32 50 33M38 19Q51 30 62 30M51 16Q63 24 74 26M64 12Q80 20 86 18',null,'#72adc0',1.5);
  shape(g,'M45 16Q80 11 98 -7',null,navy,2.6);
  shape(g,'M-33 -10Q-2 -40 36 -43Q59 -45 75 -33Q50 -43 18 -35Q-4 -32 -33 -10','#b7ffed97');
  for(const [x,y,v] of [[-31,-1,2],[-20,-7,2.9],[-22,-3,1.1],[-11,-14,2.1],[1,-14,3],[5,-23,1.9],[13,-18,2.2],[22,-28,2.6],[30,-22,1.4]])dot(g,x,y,v,'#b8f8efd5');
  star(g,4,-5,7,'#f9fff5');star(g,-16,2,3.8);star(g,20,-15,3.5);
  if(sin(t*1.8)>.978)shape(g,'M52 -4Q56 -9 61 -4',null,dark,3);
  else{
    oval(g,56,-6,5.4,6.6,'#112844','#a2eeeb',1.3);
    dot(g,54.4,-8.4,2.15,'#ffffff');dot(g,58,-3.7,1.2,'#87ddf1');
  }
  oval(g,50,4,7,2.4,'#edb0a588');
  at(g,14,10,1,.21*wave-.08*swell);
  shape(g,'M4 -6Q5 24 -31 36Q-39 36 -43 31Q-20 8 -15 -4',grad(g,-6,43,'#267dc4','#25438d','#47aad1'),dark,2.3);
  shape(g,'M-35 32Q-19 26 -7 10Q-13 25 -35 32','#89e4e5');g.restore();
  oval(g,34,-46,5.8,1.6,navy);
  if(rise>.02){
    at(g,34,-47);
    g.scale(.67+rise*.33,rise);
    shape(g,'M-3 0Q-7 -40 -20 -30Q-27 -20 -31 -27Q-38 -43 -19 -48Q-6 -50 0 -37Q16 -62 30 -44Q38 -31 27 -31Q19 -31 21 -39Q7 -42 3 0Z',grad(g,-51,51,'#f1fff2','#74f6fb','#41bcea'),'#b7fffe',1.5);
    shape(g,'M-1 -2Q-2 -57 19 -48M-7 -37Q-16 -47 -23 -41',null,'#ffffffba',2.2);
    for(let j=0;j<10;j++){
      const f=(t*.98+j*.371)%1;
      const x=(j%2?-1:1)*(13+f*(18+14*sin(j*4.9)));
      const y=-35-22*sin(f*Math.PI)+f*17;
      dot(g,x,y,1.4+2.7*(1-f),'#e7fffd');
    }
    g.restore();
  }
  g.restore();
  at(g,0,7+wave*2);
  shape(g,'M-98 1Q-76 -8 -55 0Q-43 6 -28 4Q-11 11 8 8Q25 14 44 6Q66 11 79 0Q93 0 108 -7Q92 14 55 15Q0 23 -50 14Q-93 13 -98 1Z','#36bdceae');
  shape(g,'M-93 2Q-84 -4 -80 1Q-66 -2 -52 6Q-35 5 -24 10M8 11Q24 16 33 10Q49 15 63 6Q78 8 88 -1Q99 2 105 -5',null,'#d9fff1',2.8);
  for(let i=0;i<8;i++){
    const f=(t*1.13+i*.618)%1;
    dot(g,(i%2?-1:1)*(68+37*f+4*sin(i)),3-sin(f*Math.PI)*(8+12*Math.abs(sin(i*4.23))),1+3.8*(1-f),'#dcfff3');
  }
  g.restore();
}
const fauna={fish,gull,flies,butterfly,deer,whale};
export function drawAnimal(g,kind,t=0,seed=0){
  const fn=fauna[kind];
  if(!fn)return;
  const n=seed|0;
  g.save();g.lineCap=g.lineJoin='round';
  fn(g,t+((Math.imul(n,1103515245)>>>0)/4294967296)*12.5,n);
  g.restore();
}
