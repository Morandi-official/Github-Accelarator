import {TAU,round} from './flight.js'
import {paint,path,poly,line,oval,dot,arc,rect,box,linear,vertical,radial,glow,star,layer,rng,jewel} from './brush.js'

// Existing coast, railway and citadel panoramas retain their shared palette
// indices. New skies insert at chapters two, four and five.
const PAINT=[0,3,1,4,5,2];
const PALETTE=[
  {sky:['#2362a9','#61bfec','#c2edfb','#ffeacc','#eef7ef'],sun:'#fffae1',light:'#fff6c6',
    cloud:['#fffffa','#f0f8ff','#bddff5','#7cb6dc'],haze:'#84bdda',far:'#669fbe',near:'#326b9d',
    cliff:['#284873','#46779c','#94b6aa','#397e69','#82bd62'],land:['#cad9dc','#fff1c7','#b04b36','#427d95']},
  {sky:['#392961','#9c5097','#f08278','#ffcb84','#ffdea0'],sun:'#ffe8ae',light:'#ffd086',
    cloud:['#ffe9ba','#ffb08a','#d8777c','#8a4672'],haze:'#ca6879',far:'#a55572',near:'#673763',
    cliff:['#402f58','#783e5e','#c9745b','#ab4e30','#ef9f45'],land:['#e38d52','#ffdf9e','#633354','#904056']},
  {sky:['#101736','#302873','#5b50a0','#a481c6','#d2a0c2'],sun:'#c1fbff',light:'#9ce9ff',
    cloud:['#e6d3ff','#9e99df','#6963b4','#373275'],haze:'#715fae',far:'#443f8b',near:'#272657',
    cliff:['#232148','#443576','#7472c4','#325798','#56b9ba'],land:['#8b8bd0','#cffdfe','#305a98','#4d3d7c']},
  {sky:['#092f51','#198383','#87d9bc','#ffeaab','#f9b785'],sun:'#fff8c4',light:'#bcffca',
    cloud:['#fff4ba','#d6f4d3','#5fc3bb','#167084'],haze:'#81bb99',far:'#43958c',near:'#195573',
    cliff:['#143751','#286171','#74b783','#377e5b','#adc754'],land:['#908a63','#ffebb7','#4d5059','#55827b']},
  {sky:['#091235','#143d78','#3d9dc5','#c2e7fb','#f1d4ef'],sun:'#e5ffff',light:'#c3ffff',
    cloud:['#f9f6ff','#cfdcff','#92aad4','#425b98'],haze:'#8da8ce',far:'#6986c0',near:'#2c4f84',
    cliff:['#132d60','#2963a3','#81d7fc','#aeffff','#f3faff'],land:['#699de2','#e8fbff','#29346b','#3b68b2']},
  {sky:['#140f38','#36236c','#88478d','#ff916b','#ffce91'],sun:'#ffefac',light:'#ffcc7f',
    cloud:['#fdc386','#dc7585','#6f377b','#331f57'],haze:'#bb6485',far:'#803e78',near:'#48204a',
    cliff:['#351943','#632151','#e47866','#db513b','#ffc970'],land:['#7b3461','#ffcb68','#351943','#a94a52']}
];
function cloud(g,x,y,sx,sy,c,fade=1,flip=1) {
  g.save();g.translate(x,y);g.scale(sx*flip,sy);g.globalAlpha*=fade;
  const d='M-212 25Q-202 15-175 16Q-168 2-139 5Q-120-27-84-15Q-66-52-25-51C-13-91 55-92 65-34Q95-45 119-14Q149-22 159 5Q185 4 211 24Q162 34 110 30Q91 49 49 40Q-5 67-81 39Q-136 46-159 31Z';
  path(g,d,vertical(g,-73,126,...c));
  path(g,'M-174 17Q-162-1-139 6Q-116-24-83-14Q-64-49-25-49Q-7-84 27-77Q57-72 65-37Q42-57 16-39Q-36-55-56-14Q-91-22-110 9Q-139 4-146 17Z',c[0]);
  path(g,'M-132 28Q-87 31-76 10Q-62 20-41 17Q-11-20 18-9Q32-43 73-25Q38-30 28 6Q-11-3-31 23Q-63 22-78 30Z',c[0]+'89');
  path(g,'M-137 33Q-84 43-65 31Q-22 46 0 25Q41 36 67 14Q40 44 3 37Q-32 59-87 39Z',c[3]+'56');
  g.restore();
}
function skyPaint(g,stage) {
  if(stage>2)return newSky(g,stage);
  const c=PALETTE[stage],rand=rng(117+stage*41);
  rect(g,0,0,1280,720,vertical(g,-80,690,...c.sky));
  const sx=[784,840,779][stage],sy=[202,243,204][stage];
  glow(g,sx,sy,490,c.light+'a8');
  if(stage===2) {
    for(let i=0;i<320;i++){
      const x=rand()*1280,y=rand()*465;
      dot(g,x,y,.4+rand()*1.5,'#f2ebffbd');
      if(i%13===0)star(g,x,y,3+rand()*5,'#fff7ce');
    }
    g.save();g.rotate(-.14);
    for(let i=0;i<3;i++) {
      g.translate(0,38);
      path(g,'M-20 96Q195 218 485 167T1020 207Q1162 251 1360 41L1410 0L0-130Z',
        vertical(g,0,230,'#00fffa00','#55ffe611','#58ffe52a'));
    }
    g.restore();
    g.save();g.translate(sx,sy);g.rotate(-.29);
    oval(g,0,0,229,36,null,'#a5edff94',6);
    oval(g,0,0,211,30,null,'#bae4ff60',17);
    dot(g,0,0,113,radial(g,44,-63,205,'#dbfaff','#72b3ee','#8573cf','#494a99'),'#dbfeff',2.6);
    g.save();g.beginPath();g.arc(0,0,112,0,TAU);g.clip();
    for(let j=0;j<8;j++)oval(g,0,-75+j*26,134,9+rand()*12,null,j%2?'#aae8ff35':'#4b459a1e',7+rand()*16);
    dot(g,-39,44,126,'#2b28625d');g.restore();
    g.beginPath();g.ellipse(0,0,211,30,0,0,Math.PI);paint(g,null,'#d5fbff98',13);
    g.beginPath();g.ellipse(0,0,230,36,0,0,Math.PI);paint(g,null,'#ceecffad',2);
    g.restore();
    dot(g,579,120,18,'#edf5ffbd');dot(g,573,115,17,'#6977b2');
  } else {
    const r=stage===1?105:57;
    glow(g,sx,sy,245,c.light+'da');dot(g,sx,sy,r,c.sun);
    if(stage===1) {
      for(let j=1;j<=5;j++)rect(g,sx-r-1,sy+17*j,2*r+2,j*1.5,'#f9a07998');
      dot(g,611,121,22,'#ffe1a2a9');dot(g,605,116,21,'#ac5990');
    } else {
      g.save();g.translate(sx,sy);
      for(const a of [.42,.77,1.44,1.63,2.18,2.42,2.55]){
        g.rotate(a);
        poly(g,[0,0,695,-65,700,58],linear(g,0,0,620,0,['#fff8d885','#fff8d800']));
        g.rotate(-a);
      }
      g.restore();
    }
    dot(g,sx,sy,r+19,null,c.light+'47',2);
    dot(g,sx,sy,r+33,null,c.light+'33',1.4);
  }
  for(let j=0;j<9;j++){
    const x=rand()*1420-100,y=165+rand()*242;
    poly(g,[x-167,y+4,x+rand()*178,y-10,x+200,y-6],c.cloud[0]+'43');
  }
  for(let j=0;j<9;j++)cloud(g,j*174-65,397+rand()*43,.74+rand()*.64,.4+rand()*.39,c.cloud,.55,j%2?1:-1);
  rect(g,0,475,1280,245,vertical(g,475,245,c.sky[3],stage===0?'#5abfcd':c.far,c.near));
  for(let j=0;j<250;j++){
    const x=rand()*1370-60,y=479+rand()*204,w=6+rand()*83;
    oval(g,x,y,w,1+rand()*1.8,Math.abs(x-sx)<99+rand()*67?c.light+'a5':c.light+'3f');
  }
}
export function tower(g,x,y,w,h,stage,flag=false) {
  const c=PALETTE[stage],a=c.land;
  g.save();g.translate(x,y);
  rect(g,-w*.48,-h,w*.96,h,linear(g,-w*.5,0,w*.5,0,[a[3],a[0],a[1]]));
  rect(g,-w*.56,-h,w*1.12,h*.07,a[3]);
  rect(g,-w*.56,-h,w*1.12,h*.028,a[1]);
  poly(g,[-w*.77,-h,0,-h-w*1.47,w*.77,-h],a[2]);
  poly(g,[0,-h-w*1.47,w*.77,-h,w*.16,-h],a[1]+'9f');
  line(g,[0,-h-w*1.41,0,-h-w*2.08],a[2],Math.max(1,w*.052));
  if(flag)poly(g,[0,-h-w*2.04,-w*1.1,-h-w*1.9,0,-h-w*1.64],stage===2?'#83e8ff':'#ee6040');
  for(let j=0;j<3;j++) {
    const cy=-h*(.74-j*.27);
    for(let k=-1;k<=1;k++){
      const xx=k*w*.27;
      box(g,xx-w*.058,cy-h*.077,w*.113,h*.154,w*.05,stage===2?'#96f4ff':a[3]);
    }
  }
  g.restore();
}
function farPaint(g,stage) {
  if(stage>2)return horizon(g,stage);
  const c=PALETTE[stage],rand=rng(415+stage*23);
  for(let layer=0;layer<2;layer++) {
    const base=layer?590:490,step=layer?128:64;
    for(let j=0;j<2048/step;j++) {
      const x=j*step,y=base-58-rand()*(layer?152:118),w=step*(1.2+rand());
      const color=layer?c.far:c.haze;
      if(stage===0) {
        poly(g,[x-w,base,x-w*.5,y+72,x-w*.27,y+48,x-w*.09,y+6,x,y,x+w*.24,y+45,x+w*.5,y+64,x+w,base],
          vertical(g,y,base-y,color,c.sky[3]+'33'));
        poly(g,[x,y,x+w*.24,y+45,x+w*.43,y+63,x+w*.26,y+61,x+w*.15,y+45,x+w*.11,y+48],c.cloud[0]+'60');
      } else {
        const h=base-y;
        poly(g,[x-w,base,x-w*.46,y+61,x-w*.3,y,x+w*.1,y-8,x+w*.45,y+78,x+w,base],
          vertical(g,y,h,color,c.near+'50'));
        if(stage===2 || j%3===0) {
          for(let k=0;k<4;k++) {
            const tx=x-w*.16+k*w*.1,hh=18+rand()*71;
            rect(g,tx-7,y-hh,14,hh+21,color);
            poly(g,[tx-10,y-hh,tx,y-hh-32,tx+10,y-hh],color);
            if(stage===2)for(let l=0;l<5;l++)rect(g,tx-1,y-hh+4+l*6,2.6,3,'#ffe2c285');
          }
        }
      }
    }
  }
  if(stage===1){
    for(let j=0;j<16;j++){
      const x=j*128;
      path(g,'M'+x+' 391h128v147h-14v-68q-50-93-100 0v68h-14Z',vertical(g,391,153,'#7b3d54','#b25c69a6'));
      rect(g,x,382,128,7,'#a2585c');rect(g,x,388,128,4,'#ffcf8a');
    }
  }
}
function island(g,x,y,k,stage,style) {
  if(stage>2)return outpost(g,x,y,k,stage,style);
  const c=PALETTE[stage],a=c.cliff,rand=rng(416+style*17+stage);
  g.save();g.translate(x,y);g.scale(k,k);
  // Faceted hanging basalt, broad grassy crown, hanging roots.
  path(g,'M-161 1L-148 33L-101 44L-83 84L-55 71L-31 126L-3 147L25 95L45 104L79 54L114 55L137 19L159 10L133-13Z',
    vertical(g,0,142,a[0],a[1],c.haze));
  for(let j=-5;j<=5;j++) {
    const x=j*24,y=(1-Math.abs(j)/6)*(89+rand()*51)+7;
    poly(g,[x-23,0,x-12,y*.46,x,y-4,x+13,y*.47,x+17,0],
      linear(g,x-16,0,x+19,0,[a[0],a[1],a[2]+'66']));
    if(j%2===0)line(g,[x,y*.7,x+7,y*.84,x+1,y+17],a[1],2.6);
  }
  if(stage!==1){
    for(let j=0;j<3;j++){
      const x=-95+j*8;
      poly(g,[x,-4,x+10,-5,x+9,161+j*21,x-3,155+j*12],vertical(g,0,172,'#d7fcffce','#78e4ff8a','#b3ecff00'));
    }
  }
  path(g,'M-162 9L-126-16L-98-16L-61-31L-2-19L26-37L66-24L120-15L164 6L97 19L49 8L2 20L-83 6Z',a[3]);
  path(g,'M-163 4L-118-20L-68-22L-48-34L2-27L31-41L92-21L134-18L163 3L102 7L41-5L8 7L-52-5Z',a[4]);
  if(style===0 || stage===2) {
    for(let j=-2;j<=2;j++) {
      const h=(3-Math.abs(j))*29+rand()*24;
      tower(g,j*29,-12,24,h,stage,j%2===0);
    }
    tower(g,18,-14,45,stage===2?149:121,stage,true);
    tower(g,-17,-8,34,72,stage);
  } else if(style===1) {
    const hull=c.land;
    path(g,'M-53-4L-31-93L9-93L32-4Z',linear(g,-42,0,25,0,[hull[3],hull[1]]));
    poly(g,[-43,-92,-11,-135,24,-92],hull[2]);
    for(let j=0;j<4;j++){
      g.save();g.translate(-10,-76);g.rotate(j*Math.PI/2+.56);
      line(g,[0,0,0,-96],hull[3],4);
      poly(g,[0,-29,18,-35,14,-96,0,-96],hull[1],hull[3],2);
      g.restore();
    }
    dot(g,-10,-76,11,hull[3]);dot(g,-10,-76,5,hull[1]);
    tower(g,68,-3,27,55,stage,true);
  } else {
    tower(g,48,-10,39,76,stage,true);
    for(let j=0;j<3;j++) {
      const x=-70+j*29,s=48+j%2*21;
      poly(g,[x-15,-15,x-8,-s,x,-s-21,x+14,-s,x+12,-8],a[1]);
      poly(g,[x,-s-21,x+14,-s,x+12,-8,x-4,-25],a[2]);
    }
  }
  for(let j=0;j<19;j++){
    const x=rand()*277-143,y=-12+rand()*17,h=rand()*32+16;
    if(Math.abs(x)>72 || j<6) {
      rect(g,x-2,y-h*.48,4,h*.53,a[0]);
      oval(g,x,y-h*.61,9+rand()*10,h*.57,a[3]);
      oval(g,x+4,y-h*.91,8,h*.27,a[4]);
      dot(g,x+8,y-h*.99,3,c.light+'95');
    }
  }
  g.restore();
}
function makeScene(g,stage) {
  const c=PALETTE[stage];
  return {
    stage,base:layer(g,1280,720,b=>skyPaint(b,stage)),
    far:layer(g,2048,720,b=>{
      for(const x of [-2048,0,2048]){b.save();b.translate(x,0);farPaint(b,stage);b.restore();}
    }),
    main:layer(g,2280,720,b=>{
      const positions=[[209,505,.9,1],[584,381,.44,2],[970,439,.78,0],[1511,458,1.13,2],[2000,388,.54,1]];
      for(const [x,y,k,style] of positions){
        b.globalAlpha=.79;island(b,x,y,k,stage,style);
        cloud(b,x-105,y+78,k*.82,k*.7,c.cloud,.71);
      }
      b.globalAlpha=1;
    }),
    clouds:layer(g,1650,244,b=>{
      for(const offset of [-1650,0,1650]){
      const rand=rng(991+stage);
      for(let j=0;j<11;j++){
        const x=offset+j*150+76,y=121+55*rand();
        cloud(b,x,y,1.02,.84+rand()*.55,c.cloud,.9,j%2?1:-1);
      }
      for(let j=0;j<8;j++)cloud(b,offset+j*206+103,226,1.22,1.09,c.cloud,1,j%2?-1:1);
      }
    })
  };
}
function tile(g,img,offset,y) {
  let x=-(offset%img.width);
  while(x<1280){g.drawImage(img,round(x),y);x+=img.width;}
}
export function scenery(g,s,m,t) {
  const stage=PAINT[s.stage];
  if(!m.scenery || m.scenery.stage!==stage)m.scenery=makeScene(g,stage);
  const scene=m.scenery,c=PALETTE[stage];
  g.drawImage(scene.base,0,0);
  tile(g,scene.far,t*8,0);
  // Distant birds, or drifting meteors by moonlight.
  if(stage<3)for(let j=0;j<10;j++){
    const x=1360-(t*(26+j%3*4)+j*229)%1490,y=128+((j*127)%156)+Math.sin(t*.83+j)*12;
    if(stage===2) {
      line(g,[x,y,x+48,y-12],linear(g,x,y,x+48,y-12,['#c8faff99','#c8faff00']),1.6);star(g,x,y,3,'#e9ffff');
    } else {
      const k=4+Math.cos(t*3+j)*4;
      line(g,[x-10,y-k,x-4,y-k*.86,x,y,x+5,y-k,x+11,y-k-1],c.near+'a6',1.7);
    }
  }
  tile(g,scene.main,t*30,0);
  if(stage>2)climate(g,stage,t);
  tile(g,scene.clouds,t*69,483);
  for(let j=0;j<22;j++) {
    const x=1320-(j*193+t*(105+j%5*21))%1390,y=(j*317)%580+92;
    line(g,[x,y,x+12+j%6*7,y],'#ecffff65',1.25+j%2);
  }
  rect(g,0,0,1280,119,vertical(g,0,119,'#07122c8c','#07122c00'));
  rect(g,0,510,1280,210,vertical(g,510,210,'#06132a00','#06132a96'));
}


function newSky(g,z){
  const c=PALETTE[z],r=rng(816+z*453);
  rect(g,0,0,1280,720,vertical(g,0,610,...c.sky));
  if(z===3){
    glow(g,487,188,556,'#f1ff9c9e');
    for(let j=0;j<21;j++) {
      const x=426+r()*341,w=6+r()*82;
      poly(g,[x,0,x+w,0,x-340+w*1.4,566,x-368,566],
        vertical(g,20,556,'#dbfbc90c','#e7ffad32','#f5ffac07'));
    }
    for(let j=0;j<6;j++){
      const x=r()*1260,y=152+r()*125;
      cloud(g,x,y,.76,.38,c.cloud,.32);
    }
    for(let j=0;j<4;j++)arc(g,237,564,452+j*7,-Math.PI*.67,-.27,['#eef3bb57','#ffd47446','#ffa9c049','#d2e6ff4b'][j],6);
    glow(g,526,195,151,'#fff599b8');dot(g,526,195,43,c.sun);
    const d=vertical(g,81,390,'#5fa99e','#8cc9a6','#d9edb8');
    for(let i=0;i<22;i++){
      const x=i*73-55,y=250+r()*139,w=30+r()*74;
      g.save();g.translate(x,y);g.scale(w*.012,1);
      path(g,'M-116 222Q-48 117-48 47C-46-36 29-26 45 31Q53 140 109 219Z',d);
      g.restore();
      if(i%4===0)rect(g,x-3,y-7,7,175,'#caffde49');
    }
  }else if(z===4){
    for(let j=0;j<292;j++) {
      const x=r()*1280,y=r()*299;
      dot(g,x,y,r()*1.43+.52,'#d5f7ef9d');
      if(j%23===0)star(g,x,y,3+r()*6,'#c6ffff');
    }
    // Aurora drapery. The two light folds have different phase, width and tint.
    for(let l=0;l<2;l++)for(let j=-5;j<336;j++){
      const x=4*j,y=117+l*88+39*Math.sin(x*.008+l*.8)+27*Math.cos(x*.014+l*.63);
      const h=65+r()*103+61*Math.pow(Math.sin(x*.004),2);
      const col=l?'#6ffff0':'#98ffaf';
      poly(g,[x-2,y,x+2,y+1,x+63,y-h,x+59,y-h],vertical(g,y-h,h,col+'00',col+'1d',col+'65'));
    }
    const mx=793,my=163;
    glow(g,mx,my,299,'#bcfaff75');
    dot(g,mx,my,68,'#c7ffff');dot(g,mx-19,my-19,62,vertical(g,96,148,'#2a6282','#4890aa'));
    star(g,mx-30,my-4,21,'#aeffff');star(g,mx-61,my-42,7,'#fdebb8');
    for(let i=0;i<18;i++){
      const x=i*91-122,w=125+r()*93,h=110+r()*157,y=459-h;
      poly(g,[x-w,476,x,y,x+w,475],vertical(g,y,h,'#9aaee0','#d0e4f1'));
      poly(g,[x,y,x+w,475,x+61,461,x+28,y+104,x+19,y+86], '#8ea4d8');
      poly(g,[x,y,x+w*.35,y+h*.38,x+18,y+h*.28,x+7,y+h*.33,x-6,y+h*.16,x-55,y+h*.37], '#e4f4ff');
    }
  }else{
    const x=662,y=248;
    glow(g,x,y,380,'#ffaa6f8d');
    g.save();g.translate(x,y);
    for(let j=0;j<24;j++){
      g.rotate(TAU/24);
      poly(g,[15,80,0,301,-15,80],linear(g,0,80,0,303,['#ffb45c5f','#ffae6100']));
    }
    for(const a of [105,110,139])dot(g,0,0,a,null,'#ffc47b92',a===110?3:1.3);
    for(let j=0;j<12;j++){
      g.rotate(TAU/12);star(g,0,-139,j%3?6:13,'#ffe093');
    }
    dot(g,0,0,97,vertical(g,-75,156,'#fff5a6','#fead66'));
    dot(g,-8,6,86,vertical(g,-86,173,'#45266c','#a34c69'));
    path(g,'M-38 16L8-57L7-14L33-18L-7 52L-6 5Z','#ffcf839d');
    g.restore();
    const clouds=['#482666','#36235d','#23184d','#611a61'];
    for(let j=0;j<9;j++){
      const x=158*j-12,y=54+r()*45-Math.sin(Math.PI*x/1280)*47;
      cloud(g,x,y,.86,.9,clouds,.71);
    }
    for(let j=0;j<44;j++) {
      const x=r()*1280,y=r()*321;
      dot(g,x,y,1.3+r(),'#fbd6a9bf');
      if(j%4===0)line(g,[x,y,x+11,y-31],'#ffb67266',2);
    }
  }
  for(let j=0;j<13;j++)cloud(g,123*j-80,414+r()*80,.84,.74,c.cloud,.63);
  rect(g,0,455,1280,269,vertical(g,455,227,c.sky[3],c.far,c.near));
  for(let j=0;j<219;j++){
    const x=-36+r()*1410,y=462+r()*133,w=16+r()*78;
    oval(g,x,y,w,1+r()*2,c.light+'63');
  }
}
function pine(g,x,y,h,color,snow){
  g.save();g.translate(x,y);g.scale(h/63,h/63);
  rect(g,-2,-14,4,14,color);
  for(let j=0;j<3;j++){
    const top=-64+j*14,w=10+j*4;
    poly(g,[0,top,w,top+28,0,top+23,-w,top+28],color);
    if(snow)poly(g,[0,top,w*.7,top+19,2,top+15,-w*.72,top+21],snow);
  }
  g.restore();
}
function pagoda(g,x,y,k,n,c,detailed){
  const [ink,base,gold,edge]=c;
  g.save();g.translate(x,y);g.scale(k,k);
  for(let j=0;j<n;j++){
    const w=66-j*8,top=-j*31;
    rect(g,-w*.51,top-28,w*1.02,29,base);
    if(detailed){
      for(let h=-2;h<=2;h++)rect(g,h*w*.179-3,top-22,6,16,h%2?edge:gold);
      for(let d of [-1,1])rect(g,d*w*.51-3,top-25,6,28,ink);
    }
    rect(g,-w*.6,top-26,w*1.2,6,ink);
    g.save();g.translate(0,top-28);g.scale(w/72,1);
    path(g,'M-78-12Q-25 0 0-38Q28 0 78-12L66-1L0 5L-66 0Z',ink);
    if(detailed){
      path(g,'M-78-12Q-37 11 0-1Q40 9 78-12',null,gold,2.5);
      for(const d of [-1,1]){
        line(g,[d*65,1,d*65,8],gold,2);oval(g,d*65,10,3.6,4.6,gold);
        path(g,'M0-36Q17-6 56-8',null,edge,2);
        g.scale(-1,1);
      }
    }
    g.restore();
  }
  const top=-n*31-34;
  line(g,[0,top+4,0,top-22],ink,4);
  for(let i=0;i<3;i++)oval(g,0,top-i*7,8-i*2,2.7,detailed?gold:ink);
  g.restore();
}
function horizon(g,z){
  const c=PALETTE[z],r=rng(73378+z);
  if(z===3){
    for(let j=0;j<19;j++){
      const x=112*j,y=216+r()*172;
      g.save();g.translate(x,y);g.scale(.48+r()*.62,.8+r()*.55);
      path(g,'M-86 380Q-38 241-56 104L-36 12Q0-11 32 5L65 171L128 380Z',
        vertical(g,0,286,'#378885','#36788348'));
      for(let l=0;l<6;l++)oval(g,-42+l*15,-r()*28,16+r()*9,25,r()>.5?'#35887b':'#469880');
      const fall=vertical(g,0,210,'#d2ffdfac','#ceffd59e','#ddffdd00');
      for(let l=0;l<3;l++)rect(g,-21+l*7,4,6,203,fall);
      for(let l=0;l<11;l++){
        const u=-47+l*9.5,v=-r()*32;
        oval(g,u,v,9+r()*8,13,vertical(g,v-13,26,'#8bbc85','#35887b'));
        if(l<3||l>8)line(g,[u,v,u+2,v+42+r()*38],'#367365',2.4);
      }
      for(let l=0;l<5;l++)oval(g,-22+l*9,182+(l%3)*11,16,7,'#defada29');
      if(j%3===1)path(g,'M9 61Q102 128 198 34',null,'#256c71',3);
      g.restore();
    }
  }else if(z===4){
    for(let j=0;j<13;j++){
      const x=j*176-36,y=200+r()*151;
      poly(g,[x-212,554,x,y,x+207,551],vertical(g,y,342,'#4873aa','#85aad8'));
      poly(g,[x,y,x+207,551,x+45,504,x+30,y+126,x+14,y+131], '#3d5897');
      poly(g,[x,y,x+87,y+(554-y)*.427,x+27,y+73,x+17,y+85,x-11,y+39,x-38,y+69], '#d9f0ff');
    }
    for(let j=0;j<124;j++)pine(g,j*17,528,r()*76+31,'#365d91','#a4cafa69');
    rect(g,0,491,2048,68,vertical(g,491,68,'#4a659d00','#446a99','#698ac4'));
    for(let j=0;j<23;j++)oval(g,94*j,543+r()*5,91,14,'#698ac4');
    rect(g,0,549,2048,64,vertical(g,549,64,'#698ac4','#698ac400'));
  }else{
    for(let j=0;j<18;j++){
      const x=j*124,y=391+r()*75,s=.65+r()*.54;
      g.save();g.translate(x,y);g.scale(s,s);
      path(g,'M-72 72L-33 0H37L94 79L114 156H-103Z',vertical(g,0,131,'#703264','#8c3e6e77'));
      pagoda(g,0,-1,.38+r()*.45,2+Math.floor(r()*3),['#713967','#92406d'],false);
      g.restore();
    }
    for(let j=0;j<10;j++)path(g,'M'+(j*217)+' 412q68 48 217 0',null,'#7a315f',4);
  }
}
function hangingRock(g,z,r){
  const c=PALETTE[z].cliff;
  path(g,'M-111 0L-69 42L-54 57L-14 113L30 83L61 38L91 29L116 0Z',vertical(g,0,101,c[1],c[0]));
  for(let j=0;j<8;j++){
    const x=-111+28*j,w=17+r()*28;
    poly(g,[x,0,x+w,0,(x+w*.44)*.61,21+79*r()*(1-Math.abs(x)/129)],j%2?c[1]:c[2]);
  }
  oval(g,0,-4,114,18,c[3]);oval(g,0,-9,109,14,c[4]);
  oval(g,-3,-9,88,9,c[3]);
}
function outpost(g,x,y,k,z,style){
  const c=PALETTE[z],r=rng(187*style+z*276);
  g.save();g.translate(x,y);g.scale(k,k);
  hangingRock(g,z,r);
  if(z===3){
    for(let j=0;j<6;j++){
      const u=-48+j*15;
      path(g,'M'+u+' -1q2 69 -9 172',null,vertical(g,0,181,j%2?'#e0ffce':'#74f7d8','#69ded536'),16);
    }
    oval(g,-10,1,52,7,'#d4f6db');
    for(const d of [-1,1]){
      g.save();g.scale(d,1);
      for(let j=0;j<4;j++){
        const x=67+j*8,H=74+r()*68;
        path(g,'M'+x+' -4q27 50 -4 '+H,null,'#235443',4-j*.63);
        oval(g,x+6,H*.42,4,13,c.cliff[4],null,1,.47);
      }
      path(g,'M47 0Q81-52 61-125Q107-109 89-62L84 0Z','#44553f');
      for(let j=0;j<5;j++){
        const u=47+r()*62,v=-67-j*14-r()*28;
        oval(g,u,v,19+r()*12,19+r()*13,vertical(g,v-31,53,'#c5d859','#398f52','#245a52'));
        for(let h=0;h<4;h++)oval(g,u-10+h*7,v-18+Math.cos(h*2)*7,10,5,h%2?'#83be61':'#6caa51',null,1,h*.7);
        dot(g,u-3,v-10,4,'#ffcc91');
      }
      g.restore();
    }
    const stone=linear(g,-32,0,31,0,['#41605e','#ebd694','#8f9468']);
    for(let d of [-1,1]){
      rect(g,30*d-8,-86,16,84,stone);rect(g,30*d-11,-87,22,10,'#baa260');
    }
    path(g,'M-43-84A43 43 0 0 1 43-84H23A23 23 0 0 0-23-84Z',stone);
    arc(g,0,-84,34,Math.PI,TAU,'#fff2ac',3);jewel(g,0,-118,8,'#51ffd3');
    star(g,0,-67,16,'#baffed');dot(g,0,-67,23,null,'#cdffce',1.7);
  }else if(z===4){
    for(let j=0;j<7;j++){
      const x=-89+j*28,h=33+103*r();
      poly(g,[x,4,x+16,-h,x+25,-8],linear(g,x,0,x+29,0,['#d4fcff','#4995d8','#255b9c']));
      poly(g,[x,4,x+16,-h,x+12,-6],'#9febff');
      poly(g,[x,5,x+14,50+r()*28,x+14,-4],'#92dbff');
    }
    for(let j=0;j<5;j++)pine(g,j*37-72,-6,r()*74+36,'#234675','#a4ecff');
    if(style!==2){
      tower(g,0,-9,30,136,2,true);
      tower(g,-21,-4,18,81,2);
      tower(g,23,-8,16,104,2);
      star(g,-1,-187,10,'#bfffff');
    }
    oval(g,-4,-3,97,9,'#ddf7ff');
  }else{
    pagoda(g,0,-10,1.07,style+2,['#341e47','#87364d','#fac56c','#b75342'],true);
    for(const d of [-1,1]){
      const u=d*84;
      line(g,[u,-6,u,-83],'#402145',6);
      line(g,[u-10,-76,u+10,-76],'#f3a956',3);
      poly(g,[u+7,-73,u-10,-73,u-10,-25,u-4,-31,u+7,-24],'#c9363e');
      star(g,u-1,-56,6,'#ffc268');
      path(g,'M'+u+' -14q9 49 -7 88',null,'#512344',3);
      oval(g,u-7,74,6,9,'#f5a855');
    }
    for(let j=0;j<12;j++)dot(g,-58+10*j,3,3.3,'#ffe494');
  }
  g.restore();
}
function climate(g,z,t){
  if(z===3){
    for(let j=0;j<39;j++){
      const x=1392-(j*151+t*(33+j%6*9))%1426,y=135+(j*183)%387+Math.sin(j+t*.9)*51;
      const c=j%3?'#f0ffd278':'#ffd99ecf';
      oval(g,x,y,2.3,5.1,c,null,1,Math.sin(j+t));
    }
    for(let j=0;j<7;j++){
      const x=1358-(j*197+t*27)%1495,y=119+(j*193)%233+Math.cos(j+t)*37;
      const q=5+3*Math.sin(15*t+j);
      oval(g,x-q*.7,y-1,q,3,'#ffe490bc',null,1,.77);
      oval(g,x+q*.7,y-1,q,3,'#fffec2ce',null,1,-.77);
    }
  }else if(z===4){
    for(let j=0;j<87;j++){
      const x=1318-(j*137+t*(72+13*(j%5)))%1355,y=(j*341+t*(31+4*(j%3)))%587;
      dot(g,x,y,1.1+j%4*.56,'#f0ffffc1');
      if(j%19===0)star(g,x,y,7,'#daf8ffbf',5,.31,'',1,t*.7);
    }
  }else{
    const cycle=t%6.2;
    if(t>0&&cycle<.72){
      g.save();g.globalAlpha=(1-cycle/.72)*.77;
      const x=180+Math.sin(Math.floor(t/6.2)*2.93)*79;
      g.translate(x,0);
      path(g,'M0 0L-36 147L-3 138L-62 217L-40 204L-76 318L-14 182L-31 184L11 120L-23 130Z','#ffe6a3');
      path(g,'M-41 194L-86 216L-86 240L-126 265',null,'#ffeab3',2);
      glow(g,-20,121,109,'#fff7c775');g.restore();
    }
    for(let j=0;j<24;j++){
      const x=1320-(j*367+t*(53+j%6*14))%1360,y=511-(j*227+t*(20+j%4*8))%516;
      oval(g,x,y,2.2,5.2,'#ffd68e9e',null,1,Math.sin(t+j));
    }
  }
}
