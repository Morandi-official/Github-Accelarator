// Concert landscapes. All shapes are drawn once per cover or performance.
// Animated details are separate, so the playing field needs no frame-sized blur.
const tau=Math.PI*2;
function gradient(g,y,z,...colors){
  const c=g.createLinearGradient(0,y,0,z);
  colors.forEach((v,i)=>c.addColorStop(i/(colors.length-1),v));return c;
}
function glow(g,x,y,r,c){
  const f=g.createRadialGradient(x,y,0,x,y,r);
  f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2);
}
function shape(g,p,c,stroke,w=1){
  if(c){g.fillStyle=c;g.fill(p)}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p)}
}
function path(g,d,c,s,w){shape(g,new Path2D(d),c,s,w)}
function line(g,x,y,u,v,c,w=1){
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
}
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function oval(g,x,y,w,h,c,s,lw=1,angle=0){
  const p=new Path2D();p.ellipse(x,y,w,h,angle,0,tau);shape(g,p,c,s,lw);
}
function local(g,x,y,k,fn,r=0){
  g.save();g.translate(x,y);g.rotate(r);g.scale(k,k);fn();g.restore();
}
function moon(g,x,y,r,c,d){
  glow(g,x,y,r*2.55,c+'99');oval(g,x,y,r,r,gradient(g,y-r,y+r,c,d));
  oval(g,x,y,r+9,r+9,null,'#fff9de41',1.7);
}
function pin(g,x,y,r,c){
  local(g,x,y,r,()=>path(g,'M0 -1 Q.06 -.09 .71 0 Q.06 .09 0 1 Q-.06 .09 -.71 0 Q-.06 -.09 0 -1',c));
}
function mountains(g,rand,base,c,high){
  const p=new Path2D();p.moveTo(-10,650);
  for(let j=-1;j<25;j++)p.lineTo(j*32,base-high*(rand()*.57+.41*Math.cos(j*.69)));
  p.lineTo(740,650);p.closePath();shape(g,p,c);
}
function ripples(g,rand,y,c,n,focus=360){
  for(let j=0;j<n;j++){
    const x=rand()*738-11,h=rand()*195;
    rect(g,x,y+h,rand()*(Math.abs(x-focus)<120?67:31)+5,rand()*2.7+.6,c);
  }
}
function birds(g,x,y){
  for(let i=0;i<4;i++)local(g,x+i*21,y+Math.sin(i*2.1)*13,i%2?.67:1,()=>{
    path(g,'M-11 -4 Q-4 -5 0 0 Q4 -7 12 -6 Q3 -3 0 4 Q-3 -1 -11 -4','#3e2b53');
  });
}
function temple(g,x,y,scale){
  local(g,x,y,scale,()=>{
    rect(g,-32,-82,64,95,'#4a2851');
    for(let k=0;k<4;k++){
      const width=49-k*6;
      local(g,0,-k*32,width/45,()=>{
        rect(g,-27,-23,54,27,'#a94760');
        for(let j=-2;j<=2;j++)rect(g,j*10-3,-18,6,11,'#ffd797');
        for(let i of [-1,1])rect(g,i*31-2,-19,4,24,'#612445');
        rect(g,-35,-4,70,3,'#ffd695');
        path(g,'M-55 -32 Q-32 -22 0 -58 Q32 -22 55 -32 L48 -23 Q0 -9 -48 -23Z','#49294e','#fda484',2);
        path(g,'M-55 -32 Q0 -20 55 -32 Q41 -17 0 -16 Q-41 -17 -55 -32','#2d2251');
        for(let i of [-1,1])line(g,48*i,-23,48*i,-14,'#eda057',2.8);
      });
    }
    line(g,0,-121,0,-171,'#3a234e',4);
    for(let i=0;i<5;i++)oval(g,0,-142-i*5,6-i*.75,1.7,'#78415f');
    pin(g,0,-173,10,'#fffdda');
  });
}
function blossom(g,rand,x,y,k,deep){
  local(g,x,y,k,()=>{
    for(let j=0;j<34;j++){
      const u=(rand()-.5)*88,v=(rand()-.5)*42;
      oval(g,u,v,7+rand()*11,6+rand()*9,deep?['#823963','#c44879','#e96588'][j%3]:['#ed7c9d','#ffacb8','#ed81a4'][j%3]);
      if(j%2)oval(g,u-3,v-4,5,4,deep?'#f47e98':'#ffe1d4');
    }
    for(let j=0;j<7;j++){
      const u=rand()*70-35,v=rand()*42-26;
      for(let n=0;n<5;n++)oval(g,u+Math.cos(n*tau/5)*4,v+Math.sin(n*tau/5)*4,3.7,2.8,'#ffded6');
      oval(g,u,v,1.7,1.7,'#ffbc61');
    }
  });
}
function petals(g,rand){
  moon(g,527,284,88,'#fff8ca','#ffac82');
  mountains(g,rand,338,'#c66f9d',75);mountains(g,rand,388,'#96558d',83);
  for(let j=0;j<24;j++){
    const y=360+rand()*96,x=rand()*720;
    oval(g,x,y,64+rand()*95,rand()*5+2,'#ffe5d254');
  }
  temple(g,570,415,1.21);temple(g,125,418,.61);
  rect(g,0,435,720,224,gradient(g,435,644,'#e89eb1','#744e95','#36315d'));
  ripples(g,rand,436,'#ffe0d08b',286,542);
  path(g,'M-10 442 Q165 322 379 444 L390 466 Q172 365 -10 469Z','#55254b');
  path(g,'M-10 414 Q163 299 380 422 M-10 423 Q163 308 380 431',null,'#8f3850',5);
  for(let j=0;j<16;j++){
    const x=24*j,y=412-52*Math.sin(j*Math.PI/15);line(g,x,y-8,x,y+29,'#73304e',5);
  }
  path(g,'M-25 579 Q38 399 15 292 Q130 174 284 224 L171 227 L80 265 Q179 268 227 329 Q160 281 67 290 Q29 399 97 477 L35 586','#381d41');
  for(let k=0;k<18;k++)blossom(g,rand,18+rand()*248,173+rand()*60+k*3,.77+rand()*.58,k%3===0);
  for(let k=0;k<10;k++)blossom(g,rand,673+rand()*108,299+rand()*222,.9,k%2===0);
  birds(g,345,239);
}
function jelly(g,x,y,k,rand,col){
  local(g,x,y,k,()=>{
    glow(g,0,2,182,col+'64');
    for(let i=-5;i<=5;i++){
      const u=i*11,p=new Path2D(),len=75+rand()*116;
      p.moveTo(u,1);
      for(let j=1;j<=24;j++)p.lineTo(u+j*1.1+Math.sin(j*.52+i)*9,j*len/24);
      shape(g,p,null,gradient(g,0,len,col+'ef','#8b9bff00'),i%2?1.5:4);
    }
    path(g,'M-77 12 C-80 -83 69 -114 78 13 Q49 34 0 23 Q-52 32 -77 12',gradient(g,-77,25,'#fffdef',col+'bb','#723fc096'),col,3);
    for(let i=-3;i<=3;i++){
      const p=new Path2D();p.moveTo(-3,-59);p.quadraticCurveTo(i*23,-47,i*19,12);
      shape(g,p,null,'#fff9ed80',1.9);
    }
    oval(g,0,14,77,15,col+'3e','#fff4faad',2.5);
    for(let j=0;j<19;j++){
      const a=tau*j/19;
      oval(g,75*Math.cos(a),13+14*Math.sin(a),3.6,2.1,'#fffaeb');
    }
    oval(g,-20,-46,24,7,'#ffffff98',null,0,-.39);
  },-.24);
}
function marine(g,rand){
  for(let i=0;i<13;i++){
    local(g,385,122,1,()=>path(g,'M-12 -80 L-106 512 L87 512 L16 -80Z',gradient(g,43,506,'#75fff92b','#90ffff00')),rand()*2.2-1.1);
  }
  for(let i=0;i<44;i++)oval(g,rand()*720,131+rand()*385,rand()*5+.8,rand()*5+.8,'#c7ffff28','#ccffff7a');
  jelly(g,530,295,1.24,rand,'#ffa1de');jelly(g,155,361,.65,rand,'#98fff8');jelly(g,70,259,.36,rand,'#b5afff');
  for(let i=0;i<27;i++){
    const x=rand()*664,y=370+48*Math.sin(x*.016)+rand()*92;
    local(g,x,y,.12+rand()*.51,()=>{
      path(g,'M-28 0Q-11 -15 16 -2L27 -12 L25 12 L16 2Q-11 15 -28 0','#153e78a4');
    });
  }
  mountains(g,rand,538,'#112c61',82);
  for(let j=0;j<2;j++){
    g.save();if(j){g.translate(720,0);g.scale(-1,1)}
    for(let i=0;i<19;i++){
      const x=rand()*188,y=494+rand()*151,k=.18+rand()*.72;
      local(g,x,y,k,()=>{
        path(g,'M0 0 Q7 -49 -17 -121 M-1 -36 Q-37 -53 -39 -91 M-4 -60 Q32 -82 23 -114 M19 -86 L44 -98 M-27 -68 L-46 -68',null,i%3?'#22669c':'#725099',7);
        for(let a of [-1,1])oval(g,a*14,-33,7,35,'#45dcd8ac',null,0,a*.52);
      },rand()-.5);
    }
    g.restore();
  }
}
function orbit(g,rand){
  local(g,556,308,1.18,()=>{
    glow(g,0,0,193,'#ffacb477');
    oval(g,0,0,152,27,null,'#f4c3e6ae',12);
    oval(g,0,0,98,98,gradient(g,-99,93,'#ffe2a9','#f08eae','#8954ac','#3d3278'));
    g.save();g.beginPath();g.arc(0,0,98,0,tau);g.clip();
    for(let k=0;k<23;k++){
      const y=-102+k*8.6;
      g.beginPath();g.moveTo(-115,y);g.quadraticCurveTo(-7,y+35,115,y-6);
      g.strokeStyle=k%2?'#4d297021':'#ffefbd5e';g.lineWidth=2+rand()*6;g.stroke();
    }
    path(g,'M-79 -78 C-55 -2 23 57 107 23 L116 140 L-112 131 L-125 -34Z','#3c286863');
    g.restore();
    for(let k=0;k<4;k++){
      const p=new Path2D();
      p.ellipse(0,0,141+k*11,22+k*6,0,0,Math.PI);
      shape(g,p,null,k%2?'#ffe5e6cc':'#de98f7ab',k===1?12:2);
    }
    pin(g,-112,23,15,'#fff6ef');
  },-.33);
  moon(g,103,328,39,'#bcfdff','#7672d9');oval(g,117,318,35,37,'#43377dcb');
  for(let j=0;j<3;j++)oval(g,307,418,452+j*11,141+j*9,null,'#c5bcff45',1.8,-.31);
  mountains(g,rand,519,'#583f9e',111);mountains(g,rand,580,'#231e59',117);
  local(g,207,221,1.23,()=>{
    path(g,'M7 -4 L-171 6 L8 4Z',gradient(g,-5,6,'#d2fcff00','#b1f7ffd7'));
    path(g,'M7 0 L-86 18 L11 3Z','#7bafe88b');
    path(g,'M-15 -17 L17 -9 L45 0 L-15 16 L-4 1Z','#ffffff');
    path(g,'M-4 1 L45 0 L-4 5 L10 20Z','#ff9ea0');
    path(g,'M-15 -17 L45 0 L-4 1Z','#cdf4ff');
  },-.31);
}
function train(g,rand){
  moon(g,156,284,91,'#fffcd5','#ffcc72');
  for(let j=0;j<64;j++){
    const x=rand()*720,y=177+rand()*204;
    oval(g,x,y,13+rand()*77,2+rand()*11,'#fff1b66a');
  }
  mountains(g,rand,388,'#bc6176',109);mountains(g,rand,420,'#714976',86);
  local(g,0,446,1,()=>{
    for(let i=-1;i<9;i++){
      const x=i*96;
      rect(g,x,0,10,251,'#462955');
      local(g,x,0,1,()=>path(g,'M0 -12 H104 V81 C103 -10 3 -10 7 81 H0Z','#4c2a50'));
      rect(g,x-7,71,24,7,'#543856');
    }
    rect(g,-10,-23,760,9,'#392444');rect(g,-10,-25,760,2,'#ffb273');
    for(let j=0;j<5;j++){
      const x=239+j*116;
      rect(g,x,-74,112,42,'#8b3754');rect(g,x,-76,112,5,'#432848');
      rect(g,x,-44,112,5,'#ffba6f');rect(g,x+1,-35,109,6,'#412547');
      for(let k=0;k<6;k++)rect(g,x+6+k*17,-66,11,16,k%2?'#ffe896':'#ffe0ad');
      for(const a of [19,91])oval(g,x+a,-30,7,7,'#241d40');
    }
    path(g,'M108 -26 L125 -44 V-60 H136 V-81 H132 V-88 H151 V-81 H146 V-65 H180 V-88 H222 V-45 H234 V-31Z','#402541');
    rect(g,175,-92,51,5,'#6a2a45');rect(g,189,-79,23,18,'#ffe390');
    rect(g,125,-50,97,5,'#e17c5b');
    for(let j=0;j<4;j++)oval(g,141+j*23,-35,10,10,'#402341','#e59664',2);
    glow(g,124,-55,29,'#ffdb62cb');oval(g,123,-56,5,5,'#fff6b0');
    for(let i=0;i<55;i++){
      const y=i/54;
      oval(g,141+454*y,-91-99*Math.sqrt(y)-rand()*25,6+y*46,7+y*24,'#ffdeb595');
    }
  },-.087);
  birds(g,307,209);
}
function lantern(g,x,y,k){
  local(g,x,y,k,()=>{
    glow(g,0,0,104,'#ff7f3777');
    line(g,0,30,0,74,'#e47547',5);
    for(let i=-2;i<=2;i++)line(g,0,56,i*3,89,'#ff9e54',2.4);
    rect(g,-15,-48,30,95,'#592134');
    oval(g,0,0,34,45,gradient(g,-43,44,'#ff6540','#ffcf63','#ff602d','#b92245'),'#ffd577',1.9);
    for(let i=0;i<3;i++)oval(g,0,0,9+i*11,44,null,'#cc413038',2);
    for(let y of [-38,-31,31,38])rect(g,-20,y,40,2,'#ffeeae92');
    oval(g,0,-1,11,11,'#ffe494');
    pin(g,0,-2,10,'#c8442b');
  });
}
function fest(g,rand){
  for(const [x,y,r,c] of [[158,288,106,'#ffd874'],[465,250,66,'#fc98d2'],[607,196,43,'#8fdbff']]){
    glow(g,x,y,r*1.41,c+'39');
    for(let k=0;k<32;k++){
      const a=k*tau/32,d=r*(.68+rand()*.39),u=Math.cos(a),v=Math.sin(a);
      line(g,x+u*d*.31,y+v*d*.31,x+u*d*.88,y+v*d*.88,c+'82',2);
      oval(g,x+u*d,y+v*d,2.6,2.6,c);
      if(k%3===0)pin(g,x+u*d*.54,y+v*d*.54,6,'#fffbdd');
    }
  }
  for(let x=-12;x<735;x+=68){
    const y=405+rand()*101;
    rect(g,x,y,69,130,'#3d1e3f');
    for(let j=0;j<3;j++)rect(g,x+5+j*21,y+10,16,36,gradient(g,y,y+47,'#ed5335','#ffc96d'));
    local(g,x+33,y,1,()=>path(g,'M-45 1 Q-20 -4 -15 -28 H15 Q25 -4 45 1 L42 7 H-43Z','#1b1b38','#cb5660',2));
  }
  temple(g,337,471,.8);
  for(let j=0;j<2;j++){
    g.save();if(j){g.translate(720,0);g.scale(-1,1)}
    path(g,'M-15 111 Q78 241 407 342',null,'#231434',6);
    for(let i=0;i<4;i++){
      const k=1-i*.19,x=48+i*97,y=171+2.42*Math.sqrt(x*10);
      line(g,x,y-68,x,y+11,'#402039',3);lantern(g,x,y+18,k*.82);
    }
    g.restore();
  }
  lantern(g,569,286,1.29);line(g,569,226,569,176,'#402039',3);
}
function peak(g,x,y,k,c,d){
  local(g,x,y,k,()=>{
    path(g,'M-226 250 L-128 113 L-98 104 L-43 37 L-26 36 L0 0 L31 42 L42 38 L91 101 L123 135 L142 139 L211 250Z',c);
    path(g,'M0 0 L31 42 L42 38 L91 101 L123 135 L142 139 L211 250 L36 201 L-21 111Z',d);
    path(g,'M-117 112 L-98 104 L-43 37 L-26 36 L0 0 L31 42 L42 38 L91 101 L39 75 L24 87 L0 35 L-46 110 L-37 63 L-73 103 L-66 82Z','#c8faff');
    path(g,'M0 0 L31 42 L42 38 L91 101 L39 75 L24 87 L0 35 L-14 60Z','#9dd4f1');
    path(g,'M-123 143 L-75 117 L-104 175 M34 111 L117 202 L74 173 M82 104 L139 154 L113 141','#5c9abd');
  });
}
function polar(g,rand){
  for(let k=0;k<4;k++){
    const base=185+k*23;
    for(let i=0;i<720;i+=3){
      const y=base+39*Math.sin(i*.0123+k*.6)+22*Math.sin(i*.021+1.1);
      const color=['#62ffbf','#77e3ff','#76ffdc','#cab9ff'][k];
      rect(g,i,y-99,3.1,123,gradient(g,y-99,y+24,color+'00',color+'28',color+'9e',color+'00'));
    }
  }
  moon(g,487,237,55,'#f6fff4','#90f2fc');
  peak(g,44,219,1.21,'#5388b6','#214982');peak(g,261,317,.71,'#659ace','#2d5588');
  peak(g,560,256,1.13,'#699ec3','#263d75');peak(g,724,316,.95,'#487aab','#233861');
  rect(g,0,448,720,203,gradient(g,448,648,'#66d1d1','#344f92','#20294b'));
  ripples(g,rand,448,'#9ae4ee99',278,444);
  for(let j=0;j<2;j++)for(let i=0;i<37;i++){
    const x=rand()*188,u=j?720-x:x;
    local(g,u,445+rand()*118,.2+rand()*(184-x)/176,()=>{
      path(g,'M0 -119 L-19 -61 L-12 -68 L-31 -25 L-17 -36 L-43 8 L37 8 L17 -36 L28 -25 L11 -68 L19 -61 Z','#161d45');
    });
  }
}
const colors=[
  ['#291544','#a94d8f','#fd998d','#70458a'],['#10173c','#136e93','#2053a0','#102360'],
  ['#130e37','#483489','#7048a4','#29215d'],['#282157','#cf6181','#ffba66','#773c60'],
  ['#100f32','#2f2157','#994269','#5e2945'],['#101339','#164f76','#359699','#232d6c']
];
export function landscape(g,id){
  g.save();g.lineJoin='round';g.lineCap='round';
  let seed=271+id*887;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  rect(g,0,0,720,1000,'#0c102b');
  rect(g,0,0,720,657,gradient(g,0,656,...colors[id]));
  for(let j=0;j<244;j++){
    const x=rand()*720,y=rand()*635,r=rand()*1.7+.3;
    if(j%12)oval(g,x,y,r,r,'#fffbe4a4');
    else pin(g,x,y,r*5,'#fffce8d0');
  }
  [petals,marine,orbit,train,fest,polar][id](g,rand);
  rect(g,0,413,720,587,gradient(g,413,649,'#13103400','#190f3b87','#0c0d2b'));
  for(let j=0;j<99;j++)oval(g,rand()*720,rand()*480+520,1,1,'#ffeaff50');
  g.restore();
}
export function weather(g,id,t){
  for(let j=0;j<24;j++){
    const p=(j*.137+t*(.06+.014*(j%4)))%1;
    const x=(j%2?620:100)+85*Math.sin(j*17+p*4);
    const y=186+433*(id===0||id===5?p:1-p);
    g.globalAlpha=.75*Math.sin(Math.PI*p);
    if(id===0)oval(g,x,y,8,3,'#ffe3f1',null,0,p*8+j);
    else if(id===1)oval(g,x,y,5,5,'#cffcff27','#b8fcff93',1.6);
    else if(id===5)oval(g,x,y,2.5,2.5,'#f0ffff');
    else pin(g,x,y,j%2?6:9,id===4?'#ffd198':'#fff6d3');
  }
  g.globalAlpha=1;
}
