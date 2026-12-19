// Floating isles • illustrated puppets. All coordinates are relative to the contact point.
// Only literal paths use this cache. Pose values drive local joint transforms instead.
const cache=new Map(), tau=2*Math.PI;
const ink='#32273c', gold='#ffe197', cream='#fff3cd';
function p(g,d,c,b,w=1.5){
  let a=cache.get(d);
  if(!a){a=new Path2D(d);cache.set(d,a)}
  if(c){g.fillStyle=c;g.fill(a)}
  if(b){g.strokeStyle=b;g.lineWidth=w;g.stroke(a)}
}
function el(g,x,y,rx,ry,c,b,w=1.5){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);
  if(c){g.fillStyle=c;g.fill()}
  if(b){g.strokeStyle=b;g.lineWidth=w;g.stroke()}
}
function dot(g,x,y,r,c,b,w){el(g,x,y,r,r,c,b,w)}
function gr(g,y,h,a,b,c){
  const d=g.createLinearGradient(-h*.16,y,h*.12,y+h);
  d.addColorStop(0,a);if(c)d.addColorStop(.5,b);d.addColorStop(1,c||b);return d;
}
function glow(g,x,y,r,a,b){
  const d=g.createRadialGradient(x,y,0,x,y,r);
  d.addColorStop(0,a);d.addColorStop(.36,b);d.addColorStop(1,b.slice(0,7)+'00');
  dot(g,x,y,r,d);
}
function at(g,x,y,v=1,a=0){
  g.save();g.translate(x,y);if(a)g.rotate(a);if(v!==1)g.scale(v,v);
}
function pair(g,fn){
  g.save();fn(1);g.scale(-1,1);fn(-1);g.restore();
}
function sparkle(g,x,y,z,c=cream,a=0){
  at(g,x,y,z,a);p(g,'M0 -8Q1 -1 6 0Q1 1 0 8Q-1 1 -6 0Q-1 -1 0 -8',c);g.restore();
}
function gem(g,x,y,z,c='#12a9ba',light='#9bffed',edge=gold){
  at(g,x,y,z);
  p(g,'M0 -9L7 -2L5 5L0 9L-6 4L-7 -2Z',c,edge,1.6);
  p(g,'M0 -8L-6 -2L0 2L5 -2Z',light);
  p(g,'M0 2L5 -2L4 4L0 8Z','#1b366b77');
  p(g,'M-3 -2L0 -6L1 -4Z','#ffffff');
  g.restore();
}
function flower(g,x,y,v,c='#fff3d9'){
  at(g,x,y,v,-.28);
  for(let j=0;j<5;j++){g.rotate(tau/5);el(g,0,-5,3.1,5.5,c,'#a3543b',.7)}
  dot(g,0,0,3.1,'#f4af36','#954329',.9);
  dot(g,-.7,-1,1.2,cream);
  g.restore();
}
function eyes(g,x,y,v,blink,side=0,c='#382334'){
  at(g,x,y,v);
  for(const j of [-1,1]){
    at(g,j*(side?7.4:9),j*(side?-.5:0));
    if(side&&j===1)g.scale(.74,.92);
    if(blink)p(g,'M-3 0Q0 -3 3 0',null,c,1.8);
    else{
      el(g,0,0,2.8,4.2,c);
      el(g,.1,2.3,1.85,1.1,'#b87547');
      dot(g,-.8,-1.75,1.15,'#fffdf6');
    }
    g.restore();
  }
  g.restore();
}
const bounded=v=>Math.max(0,Math.min(1,v||0));
function start(g,pose={}){
  const {dx=0,dy=1,t=0,jog=0}=pose;
  const move=bounded(pose.move),hurt=bounded(pose.hurt),swing=bounded(pose.attack);
  const attack=swing*.48+.62*Math.sin(swing*Math.PI);
  const step=Math.sin(jog)*move,step2=Math.abs(Math.sin(jog))*move;
  const idle=Math.sin(t*2.85);
  const back=dy<-.4,side=Math.abs(dx)>.53;
  g.save();g.lineJoin=g.lineCap='round';
  if(dx<0)g.scale(-1,1);
  g.translate(-hurt*2,-hurt*2);
  if(hurt)g.rotate(hurt*-.15);
  return {t,step,step2,move,idle,hurt,attack,back,side,blink:Math.sin(t*1.7)>.993||hurt>.3};
}
const fox={ink:'#103650',shade:'#104666',mid:'#127f91',high:'#39bdba',rim:'#a8fff0',inner:'#ffe0b2'};
const bunny={ink:'#72333a',shade:'#a13f2c',mid:'#e96f2c',high:'#ffad4b',rim:'#ffe295',inner:'#ffd2a7'};
function boots(g,u,size=1){
  const {step,side}=u;
  for(const j of [-1,1]){
    const n=j*step;
    at(g,(side?4:8)*j+(side?9:2)*n,-10-Math.max(0,n)*5,size,side?-.12*n:.04*j);
    if(j<0&&!side)g.scale(-1,1);
    p(g,'M-5 -10L5 -11L6 1L-5 3Z','#ddc5a5',ink);
    p(g,'M-6 -4H6L6 1Q13 4 8 9Q5 11 -6 9Z',gr(g,-5,15,'#c08350','#733b35','#412a31'),ink,1.8);
    p(g,'M-5 0L6 -1M-4 7L7 7',null,'#d99861',1.8);
    p(g,'M0 2Q5 0 7 4L1 4Z','#f4c28b');
    g.restore();
  }
}
function pack(g,x,y,v){
  at(g,x,y,v);
  p(g,'M-17 -9Q-20 -16 -8 -17H11Q19 -16 18 -7L19 9Q20 17 9 17H-11Q-21 17 -18 7Z',gr(g,-15,33,'#d18a49','#a35833','#6a3933'),ink,1.9);
  p(g,'M-17 -11Q-21 5 -12 4L12 4Q20 4 17 -11Z',gr(g,-11,16,'#f3b96b','#995131'),'#552e2b',1.5);
  p(g,'M-15 7V10Q-15 14 -9 14L13 14M-15 2Q0 5 16 2',null,'#e6a15c',1.5);
  pair(g,()=>{
    p(g,'M8 -11L8 10L10.5 13L13 10L13 -11Z','#643b30','#4b2d30',1);
    p(g,'M7 1H14V6H7Z',null,'#ffcc69',2);
  });
  gem(g,0,-1,.54);
  p(g,'M-18 -20H14Q23 -20 22 -13Q21 -7 16 -7H-18Q-23 -14 -18 -20Z',gr(g,-20,14,'#fff4c8','#ebbc83','#a75d3c'),ink,1.7);
  el(g,-18,-13.5,5.6,6.5,'#f7d49d','#693831',1.4);
  p(g,'M-15 -10Q-21 -8 -21 -14Q-20 -19 -17 -16Q-14 -13 -18 -13',null,'#a86549',1.3);
  p(g,'M-10 -20L-9 -8M9 -20L10 -8',null,'#73402f',3.6);
  g.restore();
}
function tail(g,u){
  at(g,-11,-18,1,.09*u.idle+.13*u.step);
  p(g,'M4 -3C-8 -22 -38 -12 -42 8L-44 16L-34 11Q-30 15 -19 11Q-6 12 4 3Z',gr(g,-13,28,'#65e8cd','#13919b','#175070'),fox.ink,2);
  p(g,'M-27 -8Q-37 -6 -42 9L-43 14L-34 10Q-31 13 -21 10L-16 7L-22 5L-18 1L-26 2L-22 -4Z',gr(g,-8,20,'#fffdd6','#ffe8bc','#d4976a'));
  p(g,'M-26 -8Q-13 -15 -4 -6L-13 -8L-15 -6Z',fox.rim);
  g.restore();
}
function ears(g,u,b,c){
  const {t,step,side}=u;
  for(const j of [-1,1]){
    const tilt=b?(j===-1?-.26:.68):.14*j;
    at(g,(side?13:17)*j,-12,side&&j===1?.86:1,tilt+.08*Math.sin(t*3+j)+step*.09*j);
    if(j<0)g.scale(-1,1);
    if(b){
      p(g,'M-7 3C-13 -13 -7 -39 3 -38Q15 -36 6 -10L2 4Z',gr(g,-35,36,c.rim,c.high,c.mid),c.ink,2);
      p(g,'M-4 -1C-8 -16 -4 -33 2 -32Q9 -30 2 -10L0 -2Z',gr(g,-30,31,c.inner,'#f5966d','#c25142'));
      p(g,'M-7 -13Q-6 -34 2 -35',null,'#fff5ba',1.5);
    }else{
      p(g,'M-14 1Q-11 -12 7 -29Q12 -7 7 4L1 8Z',gr(g,-24,34,c.high,c.mid,c.shade),c.ink,2);
      p(g,'M-8 -3L5 -21Q8 -7 5 0L2 -3L0 1L-3 -4Z',gr(g,-16,16,'#ed996b',c.inner,cream));
      p(g,'M-8 -11L5 -25L1 -16Z',c.rim);
    }
    g.restore();
  }
}
function hood(g,u,b,c){
  const {back,side,idle,step}=u;
  at(g,side?3:0,-51-idle*.5,1,step*.045);
  ears(g,u,b,c);
  const hoodFill=gr(g,-24,47,c.high,c.mid,c.shade);
  p(g,'M-28 6Q-30 -10 -17 -19Q-6 -27 10 -23Q23 -20 27 -6Q32 9 24 17Q10 24 -14 21Q-27 20 -28 6Z',hoodFill,c.ink,2.1);
  p(g,'M-25 -5Q-20 -23 4 -22Q-17 -18 -25 -5',c.rim);
  p(g,'M-26 9Q-27 -6 -14 -11L-19 -3L-19 -6Z',c.high);
  if(!back){
    at(g,side?8:0,4);
    if(side)g.scale(.85,1);
    p(g,'M-22 9Q-28 -8 -13 -14Q2 -22 18 -11Q26 -6 22 7Q19 17 0 17Q-17 18 -22 9Z',gr(g,-11,28,'#eca776','#ffdeb1','#ffc596'),c.ink,2.5);
    const hair=b?'#b85a33':'#704032';
    p(g,'M-22 6Q-28 -10 -12 -15Q1 -22 16 -13Q25 -9 22 3L17 0L13 -8L8 -3L8 -8L-3 -2L0 -8Q-4 -5 -12 -4L-11 -9L-18 5L-18 -1Z',hair);
    p(g,'M-14 -10L-10 -14L-4 -14L-10 -11Z M-2 -10L4 -14L10 -12L5 -10Z',b?'#ffa455':'#b97645');
    el(g,-14,7,3.9,1.8,'#f18972');el(g,14,7,3.9,1.8,'#f18972');
    eyes(g,side?3:0,2,1,u.blink,side);
    at(g,side?4:0,8);
    p(g,'M-2 -1Q.5 2 3 -1',null,'#9b4f41',1.3);
    g.restore();
    p(g,'M-22 -6Q-12 -21 2 -19Q16 -19 22 -8',null,gold,1.6);
    p(g,'M-6 -18L0 -23L6 -18L0 -12Z',c.shade,gold,1.5);
    sparkle(g,0,-18,.44,cream);
    g.restore();
    if(b)flower(g,-21,-5,.94);
  }else{
    p(g,'M-27 12Q0 21 27 11L24 17Q0 27 -23 17Z',c.shade);
    p(g,'M-25 11L-18 8L-12 14L-6 10L1 17L10 8L16 13L21 7L26 10M-23 16Q0 24 25 15',null,gold,1.7);
    if(b)flower(g,-4,1,1.12);
    else{gem(g,1,9,.85,'#114c67','#53d9cf');sparkle(g,-10,4,.37)}
  }
  g.restore();
}
function tool(g,b,u){
  at(g,0,1,1,(u.side?.68:.51)+u.attack*(u.back?-.82:1.35));
  if(b){
    p(g,'M0 12V-22',null,ink,5);p(g,'M0 11V-22',null,'#ca8447',2.8);
    p(g,'M-8 -24L0 -14L9 -25Q0 -20 -8 -24Z',gold,'#7e4137',1.6);
    glow(g,0,-27,20+u.attack*10,'#ffffd5','#ffdd5aad');
    gem(g,0,-27,1.04,'#f09229','#ffffb0','#fffbcb');
    sparkle(g,0,-28,.88,'#fff');
    sparkle(g,-9,-29+2*u.idle,.42,'#fff9b9');
    sparkle(g,9,-20-3*u.idle,.32,'#fff9b9');
  }else{
    p(g,'M0 8V-7',null,ink,5);
    p(g,'M-4 -7Q-9 -24 4 -35Q0 -28 7 -15L3 -7Z',gr(g,-34,26,'#ffffff','#bdfff6','#80a6bb'),ink,1.7);
    p(g,'M-3 -11L1 -26L4 -14Z','#5aa9bd');
    p(g,'M-8 -10L0 -8L8 -12L6 -6L-6 -5Z',gold,'#653e36',1.8);
    gem(g,0,-8,.36);dot(g,0,8,2.6,'#ffb247',ink,1.2);
    sparkle(g,2,-29,.57,'#ffffff');
  }
  g.restore();
}
// Outfit pieces share joints so equipment can pass behind the head when aiming north.
export function drawHero(g,seat,pose){
  const u=start(g,pose),b=seat===1,c=b?bunny:fox;
  const {step,step2,move,idle,side,back,attack}=u;
  if(b)g.scale(.93,.93);
  boots(g,u);
  g.translate((side?move*2:0)+attack*3,-step2*3.7-idle*.7);
  if(!b)tail(g,u);else el(g,-17,-17,8,7,cream,'#81442e',1.7);
  at(g,-9,-34,1,.04*idle+.22*move);
  p(g,'M3 -3Q-10 -8 -17 1Q-23 7 -37 3L-31 10L-37 15Q-20 17 -13 9Q-5 3 5 6Z',gr(g,-4,19,'#ffd75d','#ef6729','#aa332a'),'#7e392c',1.6);
  p(g,'M-28 8L-23 12L-18 8',null,gold,1.6);
  g.restore();
  p(g,'M-15 -38Q0 -43 14 -37L21 -12Q2 -4 -21 -12Z',gr(g,-39,31,'#43898c',c.mid,c.shade),ink,2);
  p(g,'M-19 -15L-11 -12L-7 -15L1 -10L9 -15L13 -12L20 -15',null,gold,1.5);
  if(!back){
    p(g,'M-9 -36L-5 -13L7 -13L10 -36Z',cream);
    p(g,'M-13 -36L-8 -20M14 -36L9 -20M-17 -20Q0 -16 17 -20',null,'#77412d',3.8);
    p(g,'M-3 -21H3V-16H-3Z','#ae6831',gold,1.4);
  }
  if(side&&!back)pack(g,-17,-25,.78);
  const arm=(j,weapon)=>{
    const a=weapon?attack:0;
    at(g,weapon?(side?22:21)+a*6:j*(side?15:20),-24-j*step*3+(back?-a*10:a*2),1,j*step*.16);
    if(weapon)tool(g,b,u);
    el(g,-j*2,-1,6,8,cream,ink,1.7);
    p(g,'M-7 -1L7 -1L5 3H-5Z','#cc7e40','#733833',1.2);
    el(g,0,4,5.8,5.5,gr(g,-2,12,'#c5884a','#6d362b'),ink,1.7);
    g.restore();
  };
  arm(-1,false);
  if(back)arm(1,true);
  p(g,'M-20 -38Q-10 -34 0 -36Q13 -34 19 -38L21 -32Q15 -26 0 -27Q-15 -26 -21 -31Z',gr(g,-37,11,'#ffc14f','#f15c28','#9c3231'),'#713032',1.5);
  hood(g,u,b,c);
  if(!back){
    p(g,'M-17 -32Q0 -28 16 -32L13 -27Q0 -23 -14 -28Z',gr(g,-32,6,'#ffb954','#e74f20'),'#673132',1.2);
    gem(g,0,-28,.48);
  }
  if(back)pack(g,side?-6:0,-22,.94);
  else arm(1,true);
  g.restore();
}
function firefly(g,u){
  const flap=.5+.47*Math.cos(u.t*19);
  g.translate(0,-15-u.idle*3);
  glow(g,0,1,27,'#fff9a5','#fff38388');
  pair(g,()=>{
    at(g,2,0,1,-.52*flap);
    g.scale(.56+flap*.58,1);
    p(g,'M0 1Q9 -13 20 -8Q19 3 11 5Q14 10 6 11L0 6Z',gr(g,-8,20,'#ffffde','#a5ffe8','#51d9d5'),'#536776',1.4);
    p(g,'M2 3L15 -4M2 3L9 7',null,'#fffef1',1.8);
    g.restore();
    p(g,'M3 -6Q4 -15 9 -13',null,'#71443b',1.4);
    dot(g,9,-13,1.6,cream);
  });
  el(g,0,4,5.5,8,gr(g,-4,13,'#fda232','#fff482','#fffde1'),'#a35734');
  dot(g,0,-4,6.3,'#ffb33c','#81462a');
  if(!u.back)eyes(g,u.side?1.8:0,-4,.38,u.blink);
  sparkle(g,-1,5,.67,'#fff');
}
const fur={
  keeper:['#f3bb6c','#c36e44','#794138','#68375c','#3c2754'],
  smith:['#9995a2','#584f64','#302c40','#c97636','#742e28'],
  sailor:['#de9c5c','#b05f35','#784033','#298fbd','#1a4274'],
  sage:['#ffca83','#e4985b','#aa513a','#429980','#225665']
};
function antlers(g,x,y,v,c='#79422c',light='#ffd48b'){
  at(g,x,y,v);
  pair(g,()=>{
    p(g,'M9 5Q24 -3 21 -18M22 -6Q30 -8 30 -14M20 -3Q13 -6 14 -13',null,c,5.5);
    p(g,'M10 4Q23 -2 20 -18M23 -7Q28 -8 29 -14M19 -4Q15 -7 14 -13',null,light,2.3);
  });g.restore();
}
function animalFace(g,k,u,f){
  const {side,back,blink}=u,owl=k==='keeper',smith=k==='smith',deer=k==='sage',sea=k==='sailor';
  at(g,side?4:0,-53-u.idle,.98,.035*u.step);
  if(deer)antlers(g,0,-16,1);
  pair(g,()=>{
    if(owl){
      p(g,'M12 -14Q24 -15 31 -27Q32 -8 25 -3L28 -2L19 3Z',gr(g,-25,26,f[0],f[1],f[2]),ink,2);
      p(g,'M19 -10L28 -19L22 -6Z',cream);
    }else if(deer){
      p(g,'M15 -12Q23 -27 36 -21Q32 -4 17 -3Z',f[1],ink,2);
      p(g,'M21 -10Q28 -20 33 -19Q30 -9 21 -10','#f7c4ae');
    }else{
      dot(g,21,smith?-14:-8,smith?9:7,f[2],ink,1.8);
      dot(g,21,smith?-14:-8,smith?5:4,'#f1ad84');
    }
  });
  const head=gr(g,-24,48,f[0],f[1],f[2]);
  if(owl)p(g,'M-28 -1Q-28 -23 0 -23Q27 -23 29 0L32 9L27 9L26 15Q7 28 -16 21L-27 14L-26 11L-32 9Z',head,ink,2.1);
  else p(g,'M-26 -2Q-24 -23 0 -23Q22 -23 26 -5Q35 14 15 20Q-1 25 -16 20Q-32 14 -26 -2Z',head,ink,2.1);
  p(g,'M-22 -9Q-15 -24 7 -21Q-12 -19 -22 -9',owl||deer?gold:'#ffffff80');
  if(!back){
    at(g,side?6:0,1);
    if(side)g.scale(.86,1);
    if(owl){
      pair(g,()=>{
        el(g,11,1,14,16,'#fff3cf');
        dot(g,11,0,11,'#ffda9091','#6e4534',3.1);dot(g,11,0,11,null,gold,1.5);
      });
      eyes(g,0,1,1.17,blink,side);
      p(g,'M-5 5L0 2L5 5L0 13Z','#ffac3a','#7c4436',1.4);
      p(g,'M-2 5L1 4L1 10Z',cream);
      pair(g,()=>p(g,'M2 -9L12 -15L20 -15L14 -11L17 -11L6 -7Z','#a96141'));
    }else{
      if(smith){
        p(g,'M-5 -21L5 -21Q1 -10 8 -5L5 7H-5Q-1 2 -8 -7Q-3 -9 -5 -21Z','#fff3d2');
        pair(g,()=>{
          p(g,'M15 -15Q23 -11 25 6Q25 16 10 19L3 9Q21 7 15 -15Z','#fff2d6');
          el(g,11,1,8.4,10,'#302839');
          p(g,'M5 -6L16 -10',null,'#e4ceaa',2.4);
        });
      }
      if(deer){
        pair(g,()=>{
          p(g,'M4 -10Q13 -12 19 -5Q10 -7 13 -2Z','#ffe6bf');
          dot(g,19,2,2,cream);dot(g,22,6,1.6,cream);
        });
        dot(g,0,-13,2.6,cream);dot(g,-5,-16,1.5,cream);dot(g,5,-16,1.5,cream);
      }
      if(sea){
        pair(g,()=>{
          el(g,12,8,12,9,'#ffd39a');
          p(g,'M16 8L30 5M17 11L30 13',null,'#703933',1.2);
        });
      }
      el(g,1,10,deer?10:13,8,cream);
      eyes(g,0,1,1,blink,side,smith?'#151621':'#382537');
      el(g,1,6,4.3,3,ink);el(g,0,5,1.7,.9,'#b8a4af');
      p(g,'M1 8L1 10Q-2 14 -5 11M1 10Q4 14 6 11',null,'#925044',1.4);
      if(!smith)pair(g,()=>el(g,15,6,3,1.8,'#ee916d'));
    }
    g.restore();
  }else{
    pair(g,()=>p(g,'M3 -3L7 1L10 -3L12 1L17 -4',null,f[0],1.8));
  }
  if(smith){
    p(g,'M-23 -12Q-4 -24 24 -13L24 -8Q3 -13 -23 -8Z','#8b4434',ink,1.5);
    pair(g,()=>{
      dot(g,10,-16,9,'#dda04b',ink,1.6);dot(g,10,-16,6.4,gr(g,-21,14,'#63c9c5','#21405a'),'#704335',1.4);
      p(g,'M6 -16L10 -20',null,cream,2);
    });
  }else if(sea){
    p(g,'M-23 -14Q-34 -29 -4 -32Q27 -34 24 -15Q0 -8 -23 -14Z',gr(g,-32,19,'#fffdf1','#e5d7b4'),ink,2);
    p(g,'M-24 -15Q6 -19 25 -15L22 -9Q1 -12 -22 -9Z','#29598c',ink,1.5);
    if(!back){
      el(g,0,-11,16,3.3,'#234064',ink,1.4);
      p(g,'M0 -26V-16M-5 -20Q0 -12 5 -20',null,'#be773a',2);
      dot(g,0,-26,2,null,'#bf783a',1.3);
    }
  }else if(deer){flower(g,-20,-14,.81);flower(g,-27,-13,.54,'#ffc75a')}
  g.restore();
}
function villageTool(g,k,u){
  if(k==='keeper'){
    at(g,20,-21,.93,.22+u.step*.18);
    p(g,'M-10 -16H10L13 -13V12L9 15H-11Z','#fff3ce',ink,2);
    p(g,'M-11 -12L9 -12V15H-11Z','#7c4550',ink,1.5);
    p(g,'M-8 -12V14M-3 -9H6M-3 11H6',null,gold,1.2);gem(g,0,1,.64);
    g.restore();
  }
  if(k==='smith'){
    at(g,25,-21,1,.34+u.attack+.1*u.idle);
    p(g,'M0 12V-26',null,ink,6);p(g,'M0 11V-27',null,'#bf7740',3.5);
    p(g,'M-12 -31L10 -31L16 -26V-17L-12 -16L-15 -22Z',gr(g,-31,15,'#dce3e1','#798099','#44415c'),ink,1.9);
    p(g,'M-4 -30H4V-17H-4Z',gold,'#a46335',1.4);dot(g,0,-24,2,'#735139');
    g.restore();
  }
  if(k==='sage'){
    at(g,26,-21,1,.19+.055*u.idle);
    p(g,'M0 18L0 -17L-4 -26Q-12 -35 3 -44Q-1 -34 5 -32Q14 -36 8 -44Q20 -34 10 -27L3 -23L2 18Z','#99582c','#573337',2.4);
    p(g,'M0 13L0 -20L-6 -33',null,gold,1.5);
    glow(g,3,-36,19,'#ffffc2','#a3ffd580');gem(g,3,-36,1);
    p(g,'M5 -22Q13 -32 21 -25Q17 -15 5 -22Z','#5ac35c','#276748',1.5);
    g.restore();
  }
  if(k==='sailor'){
    at(g,24,-20,.95,.14);
    dot(g,0,0,14,'#fff0d2',ink,2);
    pair(g,()=>{p(g,'M9 -5L14 -6L14 5L9 5Z M-5 -14H5L4 -8H-4Z','#ef6245')});
    p(g,'M-5 14H5L4 8H-4Z','#ef6245');
    dot(g,0,0,7,'#316387',ink,1.4);
    g.restore();
  }
}
export function drawVillager(g,kind,pose){
  const u=start(g,pose),f=fur[kind]||fur.keeper;
  if(kind==='moth'){firefly(g,u);g.restore();return}
  boots(g,u,.95);
  g.translate(0,-u.step2*3-u.idle*.8);
  if(u.back)villageTool(g,kind,u);
  p(g,'M-18 -39Q0 -50 18 -39L23 -12Q0 -3 -23 -12Z',gr(g,-39,32,f[3],f[4]),ink,2);
  p(g,'M-20 -14Q0 -8 20 -14',null,gold,1.7);
  pair(g,()=>{
    el(g,20,-23,6.5,10,f[1],ink,1.7);
    el(g,20,-19,5.5,5,f[0]);
  });
  if(!u.back){
    p(g,'M-13 -35L0 -24L13 -35L8 -15H-8Z',cream);
    if(kind==='smith')p(g,'M-11 -30H11L14 -12H-14Z','#814431',ink,1.8);
    p(g,'M-15 -30L0 -21L15 -30',null,gold,2.2);
    gem(g,0,-20,.63,kind==='keeper'?'#a43c69':'#167987',kind==='keeper'?'#ffa988':'#b7fff6');
  }
  animalFace(g,kind,u,f);
  if(!u.back){
    villageTool(g,kind,u);
    if(kind!=='sailor')el(g,kind==='sage'?24:21,-19,6,5,f[0],ink,1.5);
  }
  g.restore();
}
function glare(g,u,x,y,v,light='#ffdb62'){
  at(g,x+(u.side?5*v:0),y,v);
  if(u.side)g.scale(.8,1);
  pair(g,()=>{
    p(g,'M3 1L16 -5Q16 8 6 6Z',u.blink?ink:light,ink,1.8);
    if(!u.blink)p(g,'M6 1L13 -2L10 2Z','#fffbd5');
  });
  g.restore();
}
function bud(g,u){
  pair(g,j=>{
    el(g,12,-6-4*Math.max(0,u.step*j),8,6,'#613b31',ink,1.8);
  });
  g.translate(3*u.attack,-24-u.step2*4-u.idle);
  el(g,0,1,23,19,gr(g,-18,38,'#dbac5a','#a35a33','#65352a'),'#4b3031',2.1);
  pair(g,j=>{
    at(g,17,-5,1,-.1+u.attack*.7+u.step*j*.23);
    p(g,'M0 0Q18 -3 15 17Q3 16 0 0Z',gr(g,0,16,'#dded70','#4d9a42'),'#314d2c',1.8);
    g.restore();
  });
  if(!u.back){
    at(g,u.side?6:0,6);
    el(g,0,0,15,10,'#422a38');
    eyes(g,0,-.5,.77,u.blink,u.side,'#f6ce45');
    p(g,'M-5 7L-3 3L0 7Z',cream);
    g.restore();
  }else p(g,'M-13 2L-10 11M-2 3L1 15M10 0L8 11',null,'#7a3f2b',2);
  at(g,0,-12,1,.09*u.idle+u.step*.17);
  p(g,'M-3 -5Q-9 -23 8 -24',null,'#37562c',4);
  p(g,'M-3 -19Q-3 -35 -18 -33Q-19 -18 -3 -19',gr(g,-33,15,'#e4f363','#61b438'),'#2a572d',1.6);
  pair(g,()=>{
    p(g,'M0 -8Q22 -16 31 5L21 3L23 10Q6 12 0 -8Z',gr(g,-11,21,'#d8ed62','#56b844','#337244'),'#2a5929',1.9);
    p(g,'M4 -5L17 2L15 -1L25 1',null,'#c4ed6a',1.5);
  });
  p(g,'M-1 -7Q-13 -4 -5 13Q7 8 9 -8Z',gr(g,-7,20,'#d2f557','#6eb840'),'#375a2e',1.8);
  dot(g,5,-13,8,gr(g,-21,16,'#ffdb61','#fd7940','#c43742'),'#823235',1.8);dot(g,3,-16,2,'#fff4ae');
  g.restore();
}
function crab(g,u){
  const coral=gr(g,-27,26,'#ffbe61','#f0593e','#a42e3d');
  el(g,0,-15,21,10,'#b1313a','#7a2938',1.7);
  pair(g,j=>{
    for(let n=0;n<3;n++){
      at(g,11+n*5,-9-n*4+u.step*j*(n%2?2.5:-2.5),1,-.4*n);
      p(g,'M-2 0L6 -4L12 0L14 8L10 7L6 2L0 4Z','#de4b33','#6a2734',1.7);
      g.restore();
    }
  });
  g.translate(u.side?3:0,-21-u.step2*2);
  el(g,0,-4,28,21,gr(g,-26,40,'#ffb452','#f74832','#a62b43'),'#65293c',2.2);
  pair(g,()=>{
    p(g,'M17 -21L29 -25L25 -12L32 -8L23 -1Z','#f77340','#812938',1.7);
    dot(g,17,-10,3,'#ffbf5a');dot(g,21,-5,1.5,gold);
  });
  if(!u.back){
    el(g,0,5,18,9,gr(g,-5,19,'#fff0a5','#df7147'),'#913644',1.4);
    p(g,'M-9 0Q0 6 9 0Q3 12 -5 9Z',ink);
    p(g,'M-8 1L-5 7L-2 3M6 2L4 7L1 3',cream);
    at(g,u.side?6:0,-16);
    pair(g,()=>{
      p(g,'M11 6L13 -5',null,ink,6);
      dot(g,13,-6,7.5,cream,ink,1.6);
      dot(g,12,-6,u.blink?1:4,ink);dot(g,11,-8,1.2,'#fff');
      p(g,'M4 -11L17 -16',null,'#7d282c',3.2);
    });
    g.restore();
  }else{
    p(g,'M-13 -10L0 -18L13 -10L0 5Z','#d74134','#ffce70',1.9);
    p(g,'M-5 -9L0 -13L5 -9L0 -2Z',gold);
  }
  pair(g,j=>{
    at(g,30+2*u.attack,-9-u.attack*8+u.step*j*3,1,.2+j*.09*u.idle-u.attack*.38);
    p(g,'M-9 3Q-5 10 5 3',null,'#61253c',10);
    p(g,'M-10 3Q-4 11 4 3',null,'#fa7a44',6);
    p(g,'M0 0Q-9 -8 1 -21L4 -11Q6 -16 7 -27Q23 -18 17 -3Q14 5 3 5Z',coral,'#69243c',2);
    p(g,'M10 -22Q16 -14 15 -8',null,'#ffdf8d',2.4);
    g.restore();
  });
}
function wisp(g,u){
  const v=Math.sin(u.t*4.6);
  g.translate(5*u.attack,-30-4*v-2*u.move);
  glow(g,0,-5,42,'#ffd9fe','#ac6cf795');
  at(g,0,0,1,-.07*v+.2*u.move);
  p(g,'M-19 12Q-35 -11 -16 -25L-18 -15Q-3 -24 -6 -40Q17 -31 11 -20Q15 -19 20 -26Q31 -11 23 6Q19 17 9 19Q10 24 2 28Q2 24 -2 22Q-15 19 -19 12Z',gr(g,-38,66,'#9dfaff','#ac74ff','#5943ab'),'#42377d',2);
  p(g,'M-17 6Q-23 -8 -7 -18Q-5 -8 3 -15Q2 -10 11 -10Q20 -11 18 6Q14 21 -3 17Q-15 15 -17 6Z',gr(g,-13,29,'#54347f','#33275a'));
  if(!u.back){
    glare(g,u,0,-1,1,'#71ffec');
    gem(g,u.side?4:0,-12,.55,'#e13fb5','#ffeedb');
    p(g,'M-3 9L0 13L4 9Z','#f096e1');
  }else gem(g,0,1,1.14,'#ac59ea','#f9e5ff');
  p(g,'M-8 -18Q-1 -22 -3 -32Q8 -22 -8 -18M14 12Q22 6 22 -6Q27 3 14 12','#ffe3fc');
  g.restore();
  pair(g,j=>{
    at(g,28+u.attack*5,4+7*Math.sin(u.t*4+j*2),1,.58*j);
    p(g,'M0 7Q-10 2 0 -10Q8 -1 5 5Z','#a982ff','#423480',1.4);
    dot(g,0,2,3,'#c2fffa');
    g.restore();
  });
}
function beetle(g,u){
  pair(g,j=>{
    for(let n=0;n<3;n++){
      at(g,18,-11-n*8+2*j*u.step*(n===1?1:-1),1,n*-.5+.15*u.attack);
      p(g,'M0 0L8 -4L14 0L17 9L13 8L8 3L0 5Z','#574584',ink,2);
      g.restore();
    }
  });
  g.translate(3*u.attack,-26-2*u.step2-u.idle);
  el(g,0,-2,27,24,gr(g,-26,49,'#6646a1','#374386','#232450'),ink,2.1);
  pair(g,()=>{
    p(g,'M0 -25Q22 -31 28 -7Q30 7 21 13Q12 10 0 0Z',gr(g,-25,37,'#6de7f4','#497ace','#51338b'),ink,1.7);
    p(g,'M4 -23Q23 -19 22 -7L16 -13L14 -11Z','#9bf4f4');
    dot(g,18,-5,3,gold);dot(g,22,2,1.8,gold);
  });
  if(!u.back){
    at(g,u.side?5:0,5,1,.07*u.step);
    p(g,'M-19 5Q-18 -11 0 -12Q16 -11 19 5L13 17L-11 17Z','#322352',ink,2);
    pair(g,()=>p(g,'M8 11Q17 12 17 6Q25 20 5 24L12 17Z',gold,ink,1.6));
    glare(g,u,0,1,.98,'#f57b55');
    p(g,'M-9 -5Q-1 -19 -7 -37L0 -31L8 -40Q3 -19 9 -5L0 1Z',gr(g,-38,37,'#bffcf9','#8689d7','#4e3994'),ink,2);
    p(g,'M1 -28L0 -5L5 -6Z','#302062');
    gem(g,0,-10,.6,'#fe8850','#fff5b8');g.restore();
  }else{
    p(g,'M0 -17V18',null,'#191c40',2.8);gem(g,0,-2,1.24);
  }
}
function wolf(g,u){
  el(g,0,-15,18,12,'#514771',ink,1.8);
  pair(g,j=>{
    at(g,13+j*4*u.step,-6-Math.max(0,u.step*j*5));
    p(g,'M-6 -10L6 -12L8 -3Q10 5 0 6Q-10 6 -8 -1Z',gr(g,-10,16,'#41375a','#695d92'),ink,1.8);
    p(g,'M1 0L3 3M-4 0L-2 3',null,'#b0acdb',1.45);g.restore();
  });
  at(g,-12,-15,1,.17*u.idle+.13*u.step);
  p(g,'M5 -4Q-19 -7 -31 -28L-31 -19L-39 -21Q-37 -2 -20 4Q-11 7 4 4Z',gr(g,-24,29,'#e3f3ff','#8284c6','#50417c'),ink,2);
  p(g,'M-18 -11L-31 -25L-29 -16L-36 -18L-31 -7L-25 -10L-26 -6Z','#eaf4fe');
  g.restore();
  g.translate(u.side?6:0,-29-u.step2*3-u.idle+3*u.attack);
  p(g,'M-22 13Q-25 -7 0 -12Q24 -8 22 12L12 10L5 23L1 19L-5 24L-13 10Z','#d5e6fa',ink,1.9);
  pair(g,()=>{
    p(g,'M4 -12Q14 -32 26 -37L23 -24L28 -26Q30 -12 22 -3Z',gr(g,-35,29,'#aebfe6','#645888','#423963'),ink,2);
    p(g,'M13 -15L23 -30L22 -14Z','#d09cba');
  });
  p(g,'M-21 -15Q0 -29 21 -15L31 0L23 -1L28 8L10 13L0 17L-12 13L-30 8L-24 -2L-31 -1Z',gr(g,-20,41,'#9eb7f0','#6b65a1','#4a4176'),ink,2);
  if(u.back){
    p(g,'M-17 -13L0 -6L16 -13L11 1L0 8L-12 0Z','#afbfea');return;
  }
  at(g,u.side?5:0,0,u.side?.92:1);
  p(g,'M-24 4L-15 -1L-4 4L0 -5L6 4L17 -2L24 5L16 6L16 11L6 14L0 18L-13 13L-12 9Z','#eef6fd');
  p(g,'M-9 -15L0 -18L9 -15L0 -5Z','#d8e7fe');
  glare(g,u,0,-5,1.14,'#5ee8ff');
  el(g,1,6,5,3.5,ink);
  p(g,'M-6 9Q0 13 8 9L4 15H-3Z',ink);
  p(g,'M-5 10L-3 15L-1 11M4 11L5 14L7 10',cream);
  g.restore();
}
function moss(g,x,y,v){
  at(g,x,y,v);
  p(g,'M-22 4Q-24 -3 -17 -3Q-14 -13 -4 -8Q7 -15 12 -7Q21 -5 23 4L14 2L11 12L7 3L1 7L-4 4L-11 9L-14 3Z',gr(g,-10,19,'#d3eb53','#7bba40','#2d8950'),'#26533d',1.5);
  p(g,'M-17 -3L-10 -7L-6 -5L3 -9L11 -5L6 -3L0 -4L-6 0Z','#dbf782');
  p(g,'M-7 -9Q-18 -12 -13 -18Q-5 -17 -7 -9M-3 -8Q-3 -20 6 -18Q5 -10 -3 -8','#91d74b','#245e36',1.3);
  dot(g,9,-6,2.5,'#ffc952');dot(g,13,-3,1.7,cream);
  g.restore();
}
function stoneArm(g,u,j){
  const punch=u.attack*(j===1?1:.34);
  at(g,48,-70+u.step*j*4,1,(j===1?-.08:.04)+u.step*.16*j-punch*.66);
  p(g,'M-8 2L13 3L22 37L11 49L-6 36Z','#3f3b54',ink,3);
  p(g,'M-16 -8L-6 -21L12 -18L23 -5L21 13L5 21L-12 14Z',gr(g,-23,44,'#bcc4a0','#718486','#42445d'),ink,2.8);
  p(g,'M-11 -6L-6 -17L12 -14L18 -5L7 -1Z','#abb899');
  p(g,'M-8 0L2 6L17 1M-5 6L2 11L13 8',null,'#5cfff1',2.4);
  moss(g,4,-14,.8);
  at(g,5,28,1+punch*.16,.09);
  p(g,'M-20 -3L17 -9L23 13L14 26L-9 27L-23 16Z',gr(g,-12,35,'#a8b49a','#657982','#363b52'),ink,3);
  p(g,'M-20 0L18 -7L20 1L-20 8Z','#ce924f','#583638',2.1);
  p(g,'M-17 3L18 -4',null,'#ffe799',2.2);
  p(g,'M-5 13L-4 25M7 11L9 24',null,'#302e41',2.5);
  p(g,'M-18 10L-11 9M-1 8L4 7M12 7L18 5',null,'#c4c9ad',2.6);
  gem(g,0,-1,.94);
  g.restore();g.restore();
}
function guardian(g,u){
  pair(g,j=>{
    at(g,23+(u.side?7*u.step:0),-15-6*Math.max(0,j*u.step));
    p(g,'M-13 -24H13L19 -9L22 8L14 15L-16 14L-20 6Z',gr(g,-24,39,'#7a8980','#4c5364','#3f384a'),ink,3);
    p(g,'M-15 -1L15 -4L20 5L-16 7Z','#8b9889');
    p(g,'M-8 4V12M5 3V12',null,ink,2.4);
    p(g,'M-11 -17H12L13 -9H-13Z','#b17d46','#573d3b',2);
    p(g,'M-9 -14H11',null,gold,2.3);
    g.restore();
  });
  g.translate(3*u.attack,-63-5*u.step2-1.75*u.idle);
  el(g,0,-7,54,18,'#404358',ink,2.4);
  p(g,'M-45 -19L-28 -35L24 -35L44 -20L35 17L25 35L-23 35L-39 15Z',gr(g,-38,68,'#9aa488','#506168','#33374f'),ink,3.3);
  pair(g,()=>{
    p(g,'M2 9L16 11L32 1L29 19L19 27L6 26Z','#657376',ink,2.5);
    p(g,'M6 15L17 20L27 12',null,'#5ce7dc',2.4);
  });
  if(!u.back){
    p(g,'M-37 -23L0 -8L38 -24L34 -8L0 11L-33 -8Z','#b28248',ink,2.4);
    p(g,'M-33 -17L0 -3L35 -18',null,'#ffe6a7',3);
    glow(g,0,5,32,'#e4ffff','#48ffdc8a');
    gem(g,0,4,2.2,'#158a9c','#80fff7','#ffdb83');
    sparkle(g,-4,0,1,'#fff');
  }else{
    p(g,'M-16 -10L0 -22L16 -10L0 8Z',null,'#f1c882',4);gem(g,0,-7,1.3);
  }
  at(g,0,63);
  pair(g,j=>stoneArm(g,u,j));
  g.restore();
  at(g,u.side?9:0,-39+u.attack*6,.99,.032*u.idle);
  antlers(g,0,-24,1.92,'#573638','#d49346');
  pair(g,()=>{
    p(g,'M37 -30L47 -51L46 -66M48 -46L62 -49',null,'#634034',6.5);
    p(g,'M36 -30L46 -51L45 -66M48 -47L60 -50',null,'#ffda7b',2.9);
    p(g,'M44 -49Q25 -48 28 -61Q41 -65 44 -49M46 -46Q47 -62 60 -60Q61 -48 46 -46','#74bb46','#294835',2);
    dot(g,56,-41,4,'#ed7844','#76353a',1.6);
  });
  p(g,'M-39 -11L-26 -29L19 -31L36 -22L44 1L31 24L11 30L-19 29L-38 14Z',gr(g,-31,64,'#c8cb98','#738a81','#38495a'),ink,3.3);
  p(g,'M-37 -6L-21 -23L20 -24L34 -16L14 -11L-11 -13Z','#bec7a9');
  pair(g,()=>{
    p(g,'M24 -7L42 -12L46 9L31 22L25 15Z','#747f75',ink,2.3);
    p(g,'M31 -6L38 -6L38 9L32 13',null,'#d49e58',3);
  });
  if(!u.back){
    at(g,u.side?5:0,0);
    p(g,'M-31 -8L-9 -4L0 1L12 -6L29 -9L25 15L11 25L-10 25L-25 17Z','#172d3e','#433344',2.5);
    glare(g,u,0,4,1.7,'#4cfff5');
    pair(g,()=>{
      p(g,'M3 0L8 -10L33 -11L25 -3L11 2Z','#99aa99','#353946',2);
      p(g,'M9 14L23 11L20 18L6 23Z','#70827d');
    });
    p(g,'M-6 4L0 -1L6 4L3 19L0 23L-5 19Z','#c49450',gold,1.7);
    gem(g,0,-13,1.05);g.restore();
  }else p(g,'M-23 -2L-6 13L10 4L21 13',null,'#51635d',3);
  moss(g,-11,-26,1.19);moss(g,19,-25,.89);
  g.restore();
}
function fin(g,x,y,z,a=0){
  at(g,x,y,z,a);
  p(g,'M0 14Q-15 2 -4 -14Q7 -24 9 -40Q14 -21 24 -23L20 -13L29 -13L23 1Q18 12 0 14Z',gr(g,-37,48,'#dcffe5','#51e4df','#1770b7'),'#194b7b',2.4);
  p(g,'M1 8L8 -26L8 -12L12 -17L9 -5L19 -9Z','#acfff2');
  p(g,'M1 12L17 -12M4 12L22 -4',null,'#3f97bb',1.6);
  g.restore();
}
function tide(g,u){
  const lift=4*Math.sin(u.t*2.7),blue='#172f61';
  g.translate(u.attack*5,-12-lift*.35);
  at(g,-40,-24,1,.14*u.idle);
  p(g,'M16 23Q-54 22 -45 -33L-30 -47Q-40 -5 13 -10Z',gr(g,-43,66,'#57f1e5','#2465b2','#273c82'),blue,3);
  fin(g,-36,-38,.89,-1.01);fin(g,-33,-34,.82,-.08);
  p(g,'M-33 -5Q-15 14 3 10',null,'#8cfff3',3);
  g.restore();
  el(g,0,-11,71,23,gr(g,-34,46,'#57e5d7','#197ab0','#183c7a'),blue,3);
  p(g,'M-62 -12Q-38 4 17 -1Q49 -2 62 -15',null,'#56cbd3',4);
  p(g,'M-54 -12L-44 -8L-51 -6M41 -10L52 -12L47 -7',null,'#bbfff0',2.4);
  at(g,0,-49-lift,1,.085*u.idle+.09*u.attack);
  pair(g,j=>{
    at(g,32,-6,1,.17*u.idle+.25*u.attack*j);
    fin(g,0,0,1.29,1.3);
    fin(g,0,8,.85,1.65);
    g.restore();
  });
  p(g,'M-18 -49C-41 -18 -34 4 -9 23Q-45 26 -56 13C-55 53 42 64 48 21Q53 1 29 -14L26 -50Z',gr(g,-40,91,'#2ce1d7','#1b83cc','#23448d'),blue,3.2);
  if(!u.back){
    p(g,'M-9 -42C-18 -12 11 -4 19 12Q27 34 1 35Q43 47 39 17Q35 4 20 -14L24 -45Z',gr(g,-33,72,'#dffad4','#8ae9dd','#519dbb'),blue,2.3);
    p(g,'M-1 -11L20 -17M10 0L28 -6M18 11L34 6M18 23L37 20M13 31L29 34',null,'#307898',2);
    gem(g,8,-21,1.15,'#8f78fb','#ffe3ff');
  }
  p(g,'M-22 -15Q-27 -5 -10 10M-41 29Q-20 41 -3 33',null,'#62faea',3);
  at(g,u.side?15:0,-36+u.attack*8,1,.06*u.step);
  pair(g,()=>{
    fin(g,35,1,.96,.67);
    p(g,'M14 -20Q42 -29 38 -53L30 -42L25 -46L22 -34L7 -28Z',gr(g,-48,30,'#fff8ce','#f9bf69','#af6a54'),blue,2.6);
    p(g,'M22 -26Q31 -32 33 -38',null,cream,2);
  });
  p(g,'M-45 2Q-46 -31 -14 -35Q0 -44 17 -35Q44 -28 45 1L35 14L38 20L12 29L-18 24L-37 20L-33 14Z',gr(g,-39,68,'#8bfff0','#1e9bc7','#2b478f'),blue,3);
  p(g,'M-34 -15L-18 -30L-10 -30L-23 -15Z','#a5fdeb');
  if(!u.back){
    at(g,u.side?8:0,0);
    p(g,'M-31 -8L-15 -1L0 -4L14 -1L29 -9L28 11L18 22H-19L-30 10Z',blue);
    glare(g,u,0,1,1.64,'#ffe25c');
    pair(g,()=>{
      p(g,'M10 2L36 -13L26 -12L40 -23Q15 -21 10 2Z','#cdfff4','#277288',1.6);
      p(g,'M20 19Q51 4 64 23Q79 40 90 19',null,'#d7ffea',3.2);
    });
    el(g,1,21,25,12,'#a4ebe3',blue,2.4);
    p(g,'M-18 18L16 18Q16 27 1 28Q-13 29 -18 18Z','#54324f');
    p(g,'M-15 18L-10 27L-6 18M15 18L11 27L6 18',cream);
    el(g,0,14,20,7,gr(g,7,15,'#81f8df','#379dbc'),blue,2);
    pair(g,()=>el(g,9,14,2.7,2,blue));
    gem(g,0,-17,1.73,'#8869f4','#f9d6ff');sparkle(g,-4,-19,.82,'#ffffff');
    g.restore();
  }else{
    p(g,'M-21 -24L0 -14L21 -24L0 1Z M-18 -1L0 9L18 -1L0 17Z','#79e7e7');
    gem(g,0,-23,1.33);
  }
  g.restore();g.restore();
}
function flame(g,x,y,v,t){
  at(g,x,y,v,.15*Math.sin(t*7));
  glow(g,0,-9,28,'#fff49e','#ff7e2999');
  p(g,'M0 8Q-18 3 -11 -15L-8 -9Q-2 -16 -6 -31Q6 -25 7 -15L11 -20Q20 -1 0 8Z',gr(g,-30,38,'#ffdd67','#ff8523','#de3430'),'#9e2d34',1.7);
  p(g,'M0 4Q-7 1 -4 -9L-3 -6L2 -18Q12 -3 0 4Z','#fff4a3');
  g.restore();
}
function wing(g,u){
  at(g,30,-76,1,.12*u.idle+.09*u.step-.32*u.attack);
  p(g,'M-4 -11Q16 -43 52 -54L63 -43L66 18Q57 7 43 17L40 6Q23 3 18 21L4 11Z',gr(g,-49,72,'#f4a947','#dd4236','#842735'),ink,3);
  p(g,'M-3 -11Q20 -51 56 -57L59 -68L63 -55L69 -51L58 -46L65 12L51 -41L42 12L46 -40L19 16L36 -33Q20 -25 9 -4Z',gr(g,-64,73,'#96707f','#553752','#29283f'),ink,2.3);
  p(g,'M4 -15Q21 -40 47 -48M53 -51L60 -51',null,'#fb8755',2.4);
  g.restore();
}
function ember(g,u){
  pair(g,()=>wing(g,u));
  at(g,-33,-17,1,.1*u.idle);
  p(g,'M14 -2Q-34 16 -54 -25Q-61 -7 -44 5Q-18 23 21 11Z',gr(g,-21,37,'#9d4257','#452943'),ink,3);
  p(g,'M-38 -4L-16 3L-5 -2',null,'#ff752b',3);
  flame(g,-54,-24,.98,u.t);
  g.restore();
  pair(g,j=>{
    at(g,26,-13-6*Math.max(0,u.step*j));
    el(g,0,0,21,13,'#4f3650',ink,3);
    for(let n=0;n<3;n++){
      at(g,-12+12*n,5,.92);
      p(g,'M-5 0L2 -6L7 1L6 10Z',gold,ink,2);g.restore();
    }
    g.restore();
  });
  g.translate(3*u.attack,-62-u.step2*3-u.idle*2);
  p(g,'M-41 -8Q-26 -36 0 -36Q33 -33 43 -6L39 25Q29 48 0 47Q-39 44 -43 19Z',gr(g,-31,80,'#8e4a60','#583452','#30263e'),ink,3);
  if(!u.back){
    p(g,'M-20 -18Q-33 15 -15 35L0 44L15 35Q33 15 20 -18Z',gr(g,-12,55,'#ffe268','#f87c31','#ba342e'),ink,2.8);
    p(g,'M-21 -3L0 6L22 -3M-21 10L0 18L21 10M-17 22L0 30L17 22',null,'#88313c',2.8);
  }else p(g,'M0 -18L-9 -2L0 6L-4 21L0 32L9 15L3 8L8 -6Z','#ff702f');
  pair(g,j=>{
    at(g,38,-2,1,.28*u.step*j-.4*u.attack);
    p(g,'M-16 -9Q-3 -21 16 -9L19 2L24 15Q9 34 -15 18L-12 3Z',gr(g,-10,33,'#944354','#452b46'),ink,2.8);
    p(g,'M-7 0L4 7L13 -3L11 4L4 13Z','#ff703c');
    p(g,'M-12 17L-6 12L-3 22L-10 29Z M-1 18L6 13L9 21L4 30Z M11 16L18 10L21 18L15 26Z',gold,ink,1.7);
    g.restore();
  });
  at(g,u.side?11:0,-35+u.attack*9,1,.05*u.idle);
  pair(g,()=>{
    p(g,'M12 -22Q46 -35 43 -62Q61 -32 31 -7Z',gr(g,-60,48,'#fff1a2','#ff883a','#af3531'),ink,2.7);
    p(g,'M27 -31L39 -20M36 -39L47 -30',null,'#8a4143',2.5);
    p(g,'M27 -12L56 -29L49 -10L62 -11L48 6L57 11L35 16Z',gr(g,-28,47,'#fba63f','#b2363a','#753349'),ink,2.5);
  });
  p(g,'M-43 -5L-35 -25L-16 -31L0 -42L16 -30L38 -25L44 -2L36 18L13 28L-21 26L-39 16Z',gr(g,-37,61,'#9d5b69','#603853','#30253d'),ink,3.2);
  pair(g,()=>p(g,'M14 -27L28 -22L24 -14L39 -10M32 3L27 8L35 10',null,'#ff6739',2.5));
  if(!u.back){
    at(g,u.side?7:0,0);
    pair(g,()=>{
      p(g,'M5 3L17 -14L39 -17L32 -6L13 8Z','#231c32');
      p(g,'M7 -1L14 -13L35 -17L21 -12Z','#ff9b37');
    });
    glare(g,u,0,0,1.68,'#ffa229');
    el(g,0,21,26,11+u.attack*5,'#7f2637',ink,2.2);
    p(g,'M-23 15L-16 29L-11 17M-8 17L-4 24L1 18M22 14L16 29L11 15M7 16L5 24L-1 17',cream,ink,1.4);
    p(g,'M-22 17L-15 7L0 3L17 7L22 16Q13 21 0 18Q-12 22 -22 17Z',gr(g,5,15,'#9e5e67','#513045'),ink,2);
    pair(g,()=>el(g,10,13,3.5,2.5,ink));
    gem(g,0,-18,1.34,'#ff582c','#fff558','#ffad43');
    if(u.attack>.27)flame(g,2,35,u.attack*1.18,u.t);
    g.restore();
  }else flame(g,0,-5,1.24,u.t);
  g.restore();
}
const foes={bud,crab,wisp,beetle,wolf,guardian,tide,ember};
export function drawFoe(g,kind,pose){
  const u=start(g,pose);
  if(kind==='guardian'||kind==='ember')g.scale(.95,.95);
  if(kind==='tide')g.scale(.98,.98);
  if(kind==='crab')g.scale(.93,1.09);
  if(kind==='beetle')g.scale(1,1.08);
  (foes[kind]||bud)(g,u);
  g.restore();
}
