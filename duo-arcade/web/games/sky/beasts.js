import {TAU} from './flight.js'
import {tower} from './worlds.js'
import {diamond,path,poly,line,oval,dot,arc,rect,box,linear,vertical,radial,glow,star,sprite,mirror,cog,jewel,turbine} from './brush.js'
function whale(g) {
  const ink='#292049',gold=vertical(g,-100,180,'#fffbb8','#efa554','#8c3e45');
  const steel=vertical(g,-41,150,'#98b8cb','#526087','#26204c');
  path(g,'M68-25Q128-54 173-102L164-39L197-24L155-5L186 53L125 32L75 19Z',steel,ink,4);
  path(g,'M102-20L167-89L156-43L187-25L135-21L170 45L131 27Z',gold);
  path(g,'M-162-20C-137-128 27-130 128-44L145-5C90 56-76 68-157 15Z',
    vertical(g,-101,147,'#fff5c5','#e57952','#b1365a','#573b68'),ink,5);
  path(g,'M-131-54Q-31-145 100-55Q-16-111-131-45Z','#fff8cfb3');
  g.save();
  g.clip(new Path2D('M-162-20C-137-128 27-130 128-44L145-5C90 56-76 68-157 15Z'));
  for(let j=-2;j<=2;j++){
    const x=j*46-4,k=1-Math.abs(j)*.17;
    g.save();g.translate(x,-15);g.scale(1,k);
    path(g,'M-11-86Q-38-13-7 60L3 60Q-25-9-1-86Z',steel,ink,2);
    path(g,'M-6-84Q-28-14-3 56',null,'#ffdc81',3.5);
    g.restore();
  }
  g.restore();
  path(g,'M-168-30L-64-5L32-11L125-42L125 21L81 63L22 93L-86 75L-148 35Z',steel,ink,5);
  path(g,'M-163-24L-63 4L31-1L117-35L83-4L-54 22L-144 4Z',gold,ink,2.6);
  path(g,'M-148 22L-90 39L45 40L-12 66L-99 59Z','#263156');
  for(let j=0;j<10;j++)oval(g,-98+j*13,49,3,5,'#ffdd8b');
  path(g,'M-41 42L34 43L92 98L8 89Z',steel,ink,3.2);
  line(g,[-24,49,62,86,23,72],'#d5ddf1',3);
  path(g,'M-140 8Q-115-6-81 14L-111 24L-137 18Z','#211c40',ink,3);
  path(g,'M-134 10L-93 14L-115 19L-132 16Z','#ff506a');
  dot(g,-116,14,4.3,'#fff2a2');
  for(const x of [-54,18]) {
    box(g,x,61,53,26,7,steel,ink,3);
    box(g,x-34,68,42,13,4,steel,ink,2.8);
    rect(g,x-30,70,6,9,'#fa6a52');
  }
  for(let j=0;j<5;j++) {
    const x=-133+61*j;
    dot(g,x,-12+Math.sin(j*1.1)*9,3.8,'#ffcf7b',ink,1.7);
  }
  path(g,'M-82-57Q-71-45-36-49Q-62-40-71-29Q-82-44-106-49Q-89-45-82-57','#ffe6a6a1');
  line(g,[-112,67,-95,91,-51,84],ink,3.5);dot(g,-96,91,9,'#ffe483',ink,3);
}
function griffinWing(g) {
  const ink='#451c39';
  for(let j=0;j<5;j++) {
    g.save();g.rotate(j*.21-.46);
    const span=155-j*10;
    poly(g,[0,5,47,-24,span-20,-26,span,-35,span-27,2,78,18,28,23],
      linear(g,0,5,span,-17,['#572459','#b62247','#ff7b35','#fff58c']),ink,3.4);
    poly(g,[24,12,67,-6,span-11,-25,span-25,-8,62,10],'#ffd565');
    g.restore();
  }
  path(g,'M-14-6L28-53L78-60L62-33L94-25L41-8L66 15L8 18Z',
    vertical(g,-62,84,'#ffed93','#c96032','#753052'),ink,3.6);
  line(g,[1,1,38,-40,67,-48],'#fff2ae',3.5);
}
function griffin(g) {
  const ink='#2b193b',brass=vertical(g,-85,164,'#fff5a6','#e8a03e','#9b2d36');
  const armor=vertical(g,-60,135,'#8c5074','#582a5e','#281d4d');
  path(g,'M-69-22Q-30-69 17-53L104-22L137 5L87 37L26 60L-62 28Z',armor,ink,4);
  mirror(g,()=>{
    path(g,'M11 8L68 27L122 59L76 54L76 83L39 55L8 51Z',brass,ink,3.5);
    path(g,'M-27 26L-6 73L-56 74L-83 88L-70 58Z',armor,ink,3.5);
    path(g,'M-50 69L-77 85L-92 105L-88 79L-63 61Z',brass,ink,3.5);
  });
  path(g,'M-150-16Q-142-52-112-61L-65-83L-12-100L-33-72L-2-66L-38-47L-49-8L-80 23L-138 12Z',brass,ink,4);
  path(g,'M-143-28L-92-50L-67-48L-92-18L-131-8Z',armor,ink,3);
  path(g,'M-142-21L-101-30L-83-42L-106-14L-126-10Z','#ff4857');
  dot(g,-115,-19,5,'#fffbb0');
  path(g,'M-126-11L-157-16L-177 7L-144 32L-153 11L-113 2Z',brass,ink,4);
  line(g,[-168,6,-148,4,-141,-6],'#fff5ad',2.5);
  for(let j=0;j<3;j++){
    const px=-74+j*12;
    poly(g,[px,-31+j*4,px+11,-48+j*4,px+3,-21+j*4,px-9,-14+j*4],'#b3402f');
  }
  path(g,'M-89 19L-65 50L-60 36L-34 62L-37 31L-10 45L-22 12L-55 9Z',brass,ink,3);
  line(g,[-66,27,-45,38,-49,23,-28,33],'#fff0af',2.9);
  path(g,'M54-31L87-17L114 3L70-5Z',brass,ink,2.8);
  for(let j=0;j<3;j++)dot(g,73+j*12,9-j*2,3.4,'#fff6a6','#592639',1.6);
  path(g,'M-116-59L-54-116L-57-83L-16-122L-39-71L-93-41Z',brass,ink,3.2);
}
function citadel(g) {
  const ink='#171938',steel=vertical(g,-155,298,'#aab8f0','#5e538f','#303159','#1b163b');
  const brass=vertical(g,-143,310,'#ffe4a0','#ad7e65','#643d69');
  for(let j=0;j<6;j++) {
    const x=-74+j*42,h=83+(j%3)*27;
    tower(g,x,-46,42,h,2,j%2===0);
    const y=-46-h;
    line(g,[x-26,y-1,x-17,y-3,x,y-63,x+17,y-3,x+25,y-1],'#2d1f52',3.3);
    rect(g,x-23,y,46,4,'#f1b972');
    rect(g,x-20,y+6,40,3,'#1c1838');
    for(let l=0;l<3;l++)line(g,[x-17,y+15+l*20,x+16,y+15+l*20],'#53355d',1.6);
    diamond(g,x,y-23,7,'#ffbd62','#5d2962',2);
  }
  path(g,'M-164-39L-115-94L-72-75L22-128L134-96L178-11L146 74L93 107L18 159L-57 114L-125 87Z',
    steel,ink,4.5);
  path(g,'M-152-49L-113-85L-77-71L20-116L125-86L161-39L93-51L53-18L-50 26L-132-13Z',
    brass,ink,3.4);
  for(let j=0;j<6;j++) {
    const x=-92+j*41,y=74+Math.sin(j*.82)*23;
    poly(g,[x-16,y-31,x+14,y-38,x+17,y+4,x,y+47,x-15,y+9],steel,ink,2.6);
    poly(g,[x-8,y-17,x+5,y-19,x+6,y+5,x,y+29],'#995bd9');
    line(g,[x-3,y-14,x,y+13],'#ffacd8',2);
  }
  mirror(g,()=>{
    path(g,'M-47 15L-98 22L-126 48L-168 41L-142 87L-114 89L-71 69L-24 86Z',steel,ink,4);
    path(g,'M-147 54L-110 66L-69 45L-88 65L-124 76Z','#f44dae');
    box(g,-201,26,83,24,5,steel,ink,3);
    box(g,-203,27,18,24,4,brass,ink,2);
    box(g,-207,31,9,15,4,'#ff60a8',ink,2);
  });
  path(g,'M95-79L127-61L153-16L109-30L137-5L101-13Z',steel,ink,2.7);
  path(g,'M105-15L165-1L138 41L145 4L109 7Z',brass,ink,2.7);
  for(let j=0;j<4;j++){
    const x=104+j*12;
    line(g,[x,-60+j*7,x+6,-47+j*7],'#ffacd0',3.6);
    dot(g,x,35-j*5,3.6,'#ffe293');
  }
  cog(g,9,1,102,17,brass,steel,ink);
  dot(g,9,1,75,'#21133e','#c882df',4);
}
export function bossArt(g,s,fx,t,x,y) {
  const b=s.boss,m=fx.mem,q=b.phase,j=s.stage;
  g.save();g.translate(x,y);
  glow(g,0,0,234,['#fdd87566','#ffe6ff82','#ff613990','#94e3ffba','#ffcb5b98','#ee3aae66'][j]);
  if(j===0) {
    g.save();g.translate(149,-17);
    oval(g,0,0,11,64,'#fff4a448','#ffe7b3aa',2);
    oval(g,0,0,6,18+Math.abs(Math.sin(t*28))*48,'#fff6ca9e');g.restore();
    sprite(g,m,'whale',430,246,whale);
    turbine(g,54,19,33,t*3,'#dfb368');
    turbine(g,-22,14,27,-t*2.7,'#f1d78e');
  } else if(j===1) {
    butterfly(g,m,t,q);
  } else if(j===2) {
    for(const dir of [-1,1]) {
      g.save();g.translate(1,dir*39);g.scale(1,dir);
      g.rotate(.61+.19*Math.sin(t*4.1));
      sprite(g,m,'feather',336,236,griffinWing);g.restore();
    }
    sprite(g,m,'griffin',372,266,griffin);
    turbine(g,26,4,44,t*2.4,'#eaa444');
    jewel(g,26,4,25,'#ff7326');
  } else if(j===3) {
    kirin(g,m,t,q);
  } else if(j===4) {
    dragon(g,m,t,q);
  } else {
    g.save();g.rotate(t*.25);
    for(let j=0;j<12;j++) {
      g.rotate(TAU/12);line(g,[138,0,169,0],'#c69dfa',2.8);
      poly(g,[164,0,176,-8,194,0,176,8],'#eed9ff','#614595',2);
    }
    dot(g,0,0,165,null,'#cc9bffb5',3.4);g.restore();
    sprite(g,m,'citadel',452,534,citadel);
    g.save();g.translate(9,1);g.rotate(-t*.6);
    for(let n=0;n<8;n++){
      g.rotate(TAU/8);
      poly(g,[49,0,66,-19,82,0,66,19],'#824e9b','#e3afff',2);
      poly(g,[57,0,66,-11,76,0,66,8],'#ff84d1');
      dot(g,90,0,3.3,'#ffefaa','#442951',1.7);
    }
    g.restore();
    turbine(g,9,1,54,t*2,'#bb8cff');
    jewel(g,9,1,42,'#ff439b');
  }
  const coreX=[-22,-5,26,-14,-9,9][j],coreY=[14,0,4,2,7,1][j];
  if(q>0) {
    for(let a=0;a<q+2;a++){
      const phase=t*1.8+a*TAU/(q+2);
      arc(g,coreX,coreY,54+q*10,phase,phase+.72,'#ffe49d',2.7);
    }
    glow(g,coreX,coreY,77+q*17,'#ff365ab9');
    for(let i=0;i<6+q*3;i++) {
      const z=((i*3.41+t*.83)%1);
      star(g,69+z*91,Math.sin(i*41)*57-z*55,(1-z)*12+1,'#ffb253');
    }
  }
  if(b.flash)glow(g,coreX,coreY,81,'#fff4cd8a');
  if(b.guard){
    dot(g,coreX,coreY,90+Math.sin(t*7)*11,'#ffdbae2a','#ffffca',3);
    for(let j=0;j<4;j++)arc(g,coreX,coreY,119,t+j*1.57,t+j*1.57+.83,'#ffeeb4',4);
  }
  g.restore();
}


const deep='#221438',gold='#ffce7e',ivory='#fff5c9';
function topWing(g){
  const coat=linear(g,0,-12,80,-182,['#393182','#285786','#1aa19c','#9df9cc']);
  const rim='M-41 12C-76-58-39-117 17-141Q78-159 112-197Q142-179 131-141Q156-115 134-88Q151-62 119-37Q89-5-6 18Z';
  path(g,rim,vertical(g,-198,188,'#61276a','#431444','#25224e'),deep,4);
  path(g,'M-39 0Q-53-94 21-127Q72-145 111-183Q132-123 88-74Q61-38-3 4Z',coat,gold,2.4);
  path(g,'M-41 5Q-63-64-14-98Q-37-47-26 6Z','#eac4fc',gold,2);
  path(g,'M-24-9Q-11-89 75-134Q24-84 22-43Z','#e1ffda','#fff5c1',1.9);
  path(g,'M-27 8Q32-28 117-94Q126-41 65-20L-4 9Z','#be55ad',gold,2);
  path(g,'M18-15Q98-67 109-78Q101-49 18-15Z','#ffbc99');
  path(g,'M-32 6Q-2-33 79-101L104-162M-33-10Q-41-95 37-125M20-44L83-76',null,'#fbe7ae',2.3);
  oval(g,70,-104,28,17,'#41234e','#ffeabe',2,-.79);
  oval(g,70,-104,19,11,'#9251a1','#ebb6df',1.7,-.79);star(g,69,-103,11,ivory);
  for(const [x,y,r] of [[119,-156,5],[123,-121,5],[132,-113,4],[132,-103,3],[125,-71,4],[120,-60,3],[112,-48,3],[15,-118,3],[-10,-85,5]])dot(g,x,y,r,ivory);
  line(g,[109,-194,102,-216,119,-226],gold,2);jewel(g,120,-226,7,'#f976be');
}
function lowerWing(g){
  path(g,'M-26-2Q99-156 189-122Q176-88 136-75Q157-46 118-30L170-13Q116 20 16 6Z',
    vertical(g,-128,138,'#ea81c3','#803577','#341343'),deep,4);
  path(g,'M29-24Q105-110 172-114Q134-68 29-24Z','#ffe89c',ivory,2);
  path(g,'M32-16Q134-85 136-62Q140-20 32-16Z','#20d3be',gold,2.3);
  path(g,'M50-9Q95-28 152-12Q92-2 50-9Z','#d299ea');
  oval(g,103,-49,21,13,deep,gold,2,-.57);jewel(g,104,-50,8,'#9ffff1');
  for(let j=0;j<8;j++)dot(g,49+13*j,-6-10*Math.abs(Math.sin(j*.61)),3,ivory);
  path(g,'M79-4Q153 31 189-22',null,gold,2);star(g,189,-22,11,'#fff9c4');
}
function monarch(g){
  mirror(g,()=>{
    path(g,'M-11 1Q-66-29-113-58Q-135-91-159-55Q-153-32-139-49',null,deep,5);
    path(g,'M-11 1Q-66-29-113-58Q-135-91-159-55Q-153-32-139-49',null,gold,2.3);
    jewel(g,-139,-49,6,'#ffe79f');
    path(g,'M-26 10L-72-23L-109-31L-72-38L-99-65Q-47-51-13-8Z',
      linear(g,-76,-48,-33,-2,['#fffad5','#e582ad','#65327a']),deep,3.1);
    line(g,[-76,-48,-27,-14,-14,-5],gold,2.8);
  });
  // Lacquered moth mask and segmented abdomen.
  for(let j=4;j>0;j--){
    const x=14+j*20,h=28-j*3.6;
    oval(g,x,0,h*1.62,h,vertical(g,-h,2*h,'#f7d7aa','#923576','#371945'),deep,3);
    oval(g,x+9,0,5,h,gold);dot(g,x+2,0,h*.31,'#63e7c7');
  }
  path(g,'M-102 0Q-85-49-14-27L24-13V13L-14 27Q-85 49-102 0Z',vertical(g,-28,55,'#ffe9a7','#ffd16d','#a83768'),deep,4);
  mirror(g,()=>{
    path(g,'M-93 0L-61-15L-66-28L-28-19L-10 0Z','#48183c');
    path(g,'M-90-1Q-71-21-51-10L-59-2Z','#fc5883',ivory,2);
    path(g,'M-79-6L-66-11L-65-4Z','#fff');
  });
  cog(g,-5,0,36,10,'#f8cf79','#522458',deep);
  jewel(g,-5,0,26,'#fc739c');
}
function butterfly(g,m,t,q){
  for(let d of [-1,1]){
    const a=.24*Math.sin(t*5.3)+.04*q;
    g.save();g.scale(1,d);g.rotate(-.23-a*.62);
    sprite(g,m,'orchidLower',408,285,lowerWing);g.restore();
    g.save();g.scale(1,d*(.89+Math.sin(t*5.3)*.113));g.rotate(.055+a*.55);
    sprite(g,m,'orchidUpper',336,484,topWing);g.restore();
  }
  sprite(g,m,'monarch',360,174,monarch);
  for(let j=0;j<18;j++){
    const a=TAU*j/18+t*.92,r=45+3*Math.sin(2*t+j*3.3);
    star(g,-5+r*Math.cos(a),r*Math.sin(a),j%3?3.3:8,j%2?'#fff8ae':'#ee92fa',4,.5,'',1,a);
  }
}
const frost='#142058',ice='#a9faff',pearl='#fffbec';
function kirinLeg(g){
  path(g,'M-17 0Q-12-22 11-12L28 30L18 77L38 103L4 98L-5 79L-1 36Z',
    linear(g,-12,16,24,11,['#335bad','#a8e7ff','#fff6de','#3e92bc']),frost,3);
  poly(g,[-3,67,11,74,27,58,19,79,39,105,7,99,-6,82],'#364b92',frost,2.7);
  line(g,[-4,77,14,86,21,82],gold,3.3);
  poly(g,[14,13,39,-15,30,18,42,9,23,43],'#a2faff',frost,2);
  jewel(g,11,31,8,'#61e7ff');
}
function kirinBody(g){
  const hair=vertical(g,-106,149,'#eefcff','#87edff','#587ad0','#244397');
  const shell=vertical(g,-65,114,'#ffffff','#cceaff','#80cbf1','#293b81');
  const edge='#182456';
  path(g,'M-79-27Q-59-29-16-43L49-33Q105-47 99 8Q93 35 45 22L-3 42L-54 41Z',shell,edge,4);
  path(g,'M-13-23L33-4L69-27L83-19L52 9L17 15L-24 0Z','#4f70af',edge,2.5);
  line(g,[-20,-16,27,6,69,-22],gold,3);
  for(let j=2;j>=0;j--) {
    const x=29+j*15;
    poly(g,[x,-26,x+33,-31-j*11,x+16,-9,x-3,0],j%2?'#e1ffff':'#77deff',edge,2);
  }
  // Layered ice mane.
  path(g,'M-102-85Q-50-141 29-121L-17-98L71-91L16-77L69-57L-8-52L33-30L-37-9L-105-42Z',hair,edge,4);
  path(g,'M-84-89Q-24-114 8-115L-43-87L22-88L-45-68L39-60L-33-47L-60-36Z','#ddfeff');
  path(g,'M-139-41L-91-75L-56-33L-16-28L-30 29L-70 41L-79 14L-112 14Z',shell,edge,4);
  path(g,'M-113-57L-53-35L-49-21L-75-31L-49-6L-57 12L-106-19Z','#80addc');
  line(g,[-97,-30,-59,16,-40,13],gold,2.9);
  // A ridged branching antler, an asymmetric ear and a long spiral horn.
  path(g,'M-105-67Q-74-102-84-145L-68-132L-64-106L-39-131L-5-145L-22-126L-36-121L-54-94L-20-95L-74-65Z',
    vertical(g,-142,78,ice,gold,'#704fa3'),edge,2.6);
  path(g,'M-109-56L-201-100L-125-40Z',linear(g,-160,-91,-168,-60,['#fff7ce','#f6cb8b','#ac7681']),edge,2.7);
  for(let j=0;j<4;j++)line(g,[-165+j*11,-82+j*7,-158+j*14,-77+j*10],pearl,1.6);
  path(g,'M-155 0Q-139-39-122-54L-115-81L-75-61Q-49-45-64-19L-94-12L-113 0L-120 13L-149 13Z',shell,edge,4);
  path(g,'M-96-57L-45-78L-58-53L-86-38Z',pearl,edge,3);
  path(g,'M-80-54L-59-67L-68-56Z','#55c7ed');
  path(g,'M-136-24L-124-45L-82-42L-98-13L-122-8Z','#173168',edge,3);
  path(g,'M-123-28L-93-37L-106-21Z','#5cfaff',pearl,2);
  dot(g,-109,-27,4.5,pearl);
  path(g,'M-153-3L-128-11L-119 0L-128 12L-150 10Z','#536998',edge,2.6);
  oval(g,-145,1,5,2.8,frost);
  line(g,[-132,8,-114,5,-99,-4],edge,2.5);
  path(g,'M-118-49L-129-69L-101-84L-85-67L-65-73L-83-48Z','#d7fbff',edge,2.6);
  jewel(g,-112,-53,9,'#60faff');
  cog(g,-14,2,40,9,gold,'#445ca5',frost);
  jewel(g,-14,2,29,'#44deff');
  star(g,71,1,16,ice,6,.37,frost,1.8);
}
function kirin(g,m,t,q){
  for(let j=-1;j<=1;j++){
    const v=t*4.1+j*.75,a=-62+37*j+Math.sin(v)*24,b=11+j*38+Math.cos(v)*36;
    const d='M65-16Q130 '+b+' 146 '+a+'Q152 '+(a-13)+' 204 '+(a-19)+'Q166 '+a+' 161 '+(a+29)+'Q132 '+(b+48)+' 66 3Z';
    path(g,d,linear(g,118,b,127,a,['#224598','#55cdeb','#e0ffff']),frost,2.4);
  }
  for(const j of [0,1,2,3]){
    if(j===2)sprite(g,m,'kirin',422,314,kirinBody);
    const leg=j%2===1;
    const a=Math.cos(t*4.5+j*2.1);
    g.save();g.translate(leg?71:-47,j<2?8:12);
    g.scale(leg?1:-1,j<2 ? .9:1);g.rotate(.23+a*.76);
    if(j<2)g.globalAlpha=.82;
    sprite(g,m,'kirinLeg',98,228,kirinLeg);
    g.restore();
  }
  for(let j=0;j<11;j++) {
    const a=(t*.55+j/11)%1;
    star(g,81+147*a,-41+Math.sin(4.1*j)*91-55*a,(1-a)*10,ice,6,.39);
  }
  for(let j=0;j<4+q;j++){
    const a=j*TAU/(4+q)+t*1.2;
    line(g,[-14,2,-14+24*Math.cos(a),2+24*Math.sin(a)],'#ffffffae',2.5);
  }
}

const bronze='#a24e3e',storm='#31143a',sun='#ffd568';
function scaleDisc(g){
  poly(g,[5,-34,13,-75,32,-28,39,-47,51,-8,40,15],vertical(g,-71,75,sun,'#ee6139','#8b2450'),storm,3);
  dot(g,0,0,48,radial(g,-16,-27,65,'#cb5d58','#742969','#341e59'),storm,3.8);
  for(let j=-2;j<=2;j++){
    const x=-Math.abs(j)*6;
    g.save();g.translate(x,j*14);g.rotate(.2*j);
    path(g,'M-25 0L10-10L31 0L6 10Z','#492257',bronze,1.8);
    path(g,'M15-6L28 0L1 5',null,sun,2);g.restore();
  }
  path(g,'M-41-6Q-35 36 25 36Q-11 69-41 22Z',vertical(g,-9,55,ivory,sun,bronze),storm,2.9);
  line(g,[-28,15,-23,39,-14,44,-18,27],bronze,2.6);
}
function talon(g){
  path(g,'M-34-8L-2-12L21 32L13 68L13 84L-9 71L0 41L-27 16Z',
    linear(g,-18,38,20,38,['#ecbd69','#ae3a45','#492754']),storm,4);
  for(let j=0;j<3;j++){
    g.save();g.translate(j*11-16,j*5+60);g.rotate(-.7+.56*j);
    path(g,'M0-9Q-24 12-6 38L11 11L19-4Z',vertical(g,2,35,sun,'#fffed5'),storm,2.7);
    g.restore();
  }
  jewel(g,5,36,11,'#fa7542');
}
function dragonMask(g){
  const fire=linear(g,-36,0,96,-62,['#6b1548','#d73a44','#ffe168']);
  const metal=vertical(g,-86,131,ivory,'#f8d64b','#e9813b','#9f2f47');
  // Fire mane is an open cutout around two woven bronze temple bells.
  for(const d of [-1,1]){
    g.save();g.scale(1,d);
    path(g,'M-74-48Q-48-86-3-69L33-112L29-83L120-87L75-60L139-44L78-18L101 9L-29 4Z',fire,storm,4);
    path(g,'M-18-48L15-80L6-60L77-78L17-41L80-31L10-26Z','#ffd566');
    path(g,'M-41-38L-22-82L-33-117L-4-91L27-128L89-140L48-120L26-98L75-100L-8-45Z',metal,storm,3.3);
    path(g,'M-23-49L6-76L71-96L23-71Z',ivory);
    g.restore();
  }
  path(g,'M-155 12L-118-21L-76-42L-69-61L8-70L47-37L60-4L31 36L-4 62L-103 54L-134 42Z',metal,storm,4.5);
  path(g,'M-87-28L-59-55L-19-48L37-49L8-17L-24-9L-60-3L-88-8Z','#5b1a49',storm,2.5);
  path(g,'M-88-28L-65-36L-32-30L-59-12L-82-13Z','#f47b27',ivory,2);
  dot(g,-68,-22,7,'#fff3a2');dot(g,-67,-23,3,storm);
  path(g,'M-95-33Q-39-78-25-49L29-68L-36-36Z',metal,storm,3);
  path(g,'M-138 26L-80 5L-38 10L-65 46L-107 43L-123 47Z','#69203b',storm,3.6);
  path(g,'M-126 20L-104 13L-107 37L-116 24L-124 38Z',ivory,storm,2);
  poly(g,[-97,15,-82,11,-88,27],ivory);
  poly(g,[-86,42,-78,28,-70,42],ivory);
  path(g,'M-152 0L-112-15L-83 1L-110 15L-139 29L-160 17Z',metal,storm,3.4);
  oval(g,-138,6,13,8,storm);oval(g,-141,2,7,2,gold);
  line(g,[-38,12,-77,55,-118,58,-129,48],storm,5);
  path(g,'M-89 60L-64 61Q-45 102-24 112L-47 106L-31 133Q-68 111-89 60Z',fire,storm,3);
  cog(g,-9,7,42,11,gold,'#991d50',storm);
  jewel(g,-9,7,33,'#ffaa2e');
  path(g,'M-18-18L-7-5L10-16L-2 6L16 6L-12 29L-6 12L-20 11L-8 0Z',ivory,storm,1.7);
}
function dragon(g,m,t,q){
  // A separately articulated tail with small orbital fin and claw joints.
  const spine=[0,0];
  for(let j=1;j<=12;j++){
    const a=t*2.5-j*.47,h=37+j*7;
    spine.push(16+18*j+Math.cos(a)*h*.4,Math.sin(a)*h);
  }
  line(g,spine,storm,32);line(g,spine,bronze,26);
  line(g,spine,sun,7);
  for(let j=12;j>=1;j--){
    const a=t*2.5-j*.47;
    const x=spine[2*j],y=spine[2*j+1];
    const k=1.29-j*.072;
    g.save();g.translate(x,y);g.scale(k,k);g.rotate(-Math.cos(a)*.77);
    if(j===12) {
      path(g,'M-22 16Q72-88 148-66L82-24L154-29L89 8L151 19L73 48L0 20Z',
        linear(g,21,0,118,4,['#832353','#ff6034','#ffe074']),storm,4.6);
    }
    sprite(g,m,'dragonScale',122,165,scaleDisc);
    if(j===9||j===3){
      g.rotate(Math.sin(a)*.42);g.translate(0,25);
      sprite(g,m,'dragonClaw',101,234,talon);
    }
    g.restore();
  }
  sprite(g,m,'dragonFace',350,306,dragonMask);
  for(const d of [-1,1]){
    const a=t*3.71+d,w=Math.cos(a)*18;
    const ribbon='M-124 8Q-163 '+(d*39)+' -175 '+(d*79+w)+'T-208 '+(d*101+w);
    path(g,ribbon,null,storm,4.8);path(g,ribbon,null,sun,2.6);
    star(g,-208,d*101+w,6,ivory);
    if(q)for(let j=0;j<3;j++){
      const v=Math.sin(a*6+j*27);
      line(g,[47+j*42,d*66,64+j*42,d*(96+v*12),77+j*42,d*80,101+j*42,d*99],'#ffe492cc',2.1);
    }
  }
}
export function specialist(g,k){
  if(k===6) {
    for(let j=0;j<6;j++){
      g.rotate(TAU/6);
      path(g,'M0-4Q-23-20 0-42Q20-20 0-4Z',vertical(g,-42,38,'#ffd584','#ec5493','#632580'),deep,2.6);
      path(g,'M-1-11L-3-27L1-34Z',ivory);
    }
    cog(g,0,0,20,6,gold,'#493160',deep);jewel(g,0,0,12,'#ff315c');
  }else if(k===7){
    for(let j=0;j<6;j++){
      g.rotate(TAU/6);
      path(g,'M0-44L11-22L8-10L-8-10L-11-22Z',vertical(g,-44,39,'#faffff','#55ebff','#7160cc'),frost,2.8);
      poly(g,[0,-39,6,-23,0,-17],ice);
    }
    dot(g,0,0,20,'#352061',pearl,1.8);
    jewel(g,0,0,14,'#fe4577');
  }else if(k===8){
    cog(g,0,0,37,9,'#734262','#49234a',storm);
    for(let j=0;j<5;j++) {
      g.rotate(TAU/5);oval(g,0,-33,8,11,gold,storm,2);dot(g,0,-33,3,'#de2945');
    }
    dot(g,0,0,22,'#a72e4c',gold,2.6);
    path(g,'M-3-16L-12 4L-3 3L-7 17L13-5L5-5L10-16Z',ivory);
  }else{
    cog(g,0,0,43,9,'#614882','#31204b',deep);
    for(const d of [-1,1]){
      box(g,-44,14*d-6,47,12,4,vertical(g,14*d-6,12,'#e0e0ff','#64528a'),deep,3);
      dot(g,-44,d*14,5,'#ff5a9e',deep,2);
    }
    jewel(g,2,0,23,'#ff457d');
  }
}
