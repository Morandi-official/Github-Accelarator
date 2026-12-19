// Angular controls are always ship-relative. Only a committed shot crosses the wire.
const PI=Math.PI, TAU=2*PI, DEG=PI/180, TURNS=12, THINK=15, HOLD=1.45, DT=1/120;
const CY=448, START=710, HIT=43, NEAR=86, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function unit(n){
  let x=Math.imul(n^(n>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function project(x,y,i){return i?[720-x,2*CY-y]:[x,y];}
function ship(s,i){return project(s.home,START,i);}
function course(s){
  const round=s.turn>>1,n=(s.seed+round*8599)>>>0;
  s.key=n;
  const type=(round+Math.floor(unit(s.seed+31)*6))%6;
  const direction=unit(n+92)<.5?1:-1;
  s.home=360+direction*Math.round(36+unit(n+121)*79);
  s.planets=[];
  function put(x,y,r,skin){
    s.planets.push({x:360+Math.round(x),y:CY+Math.round(y),r,skin});
  }
  function pair(x,y,r,a,b){put(x,y,r,a);put(-x,-y,r,b);}
  const big=65+Math.floor(unit(n+17)*17),flip=unit(n+5)<.5?-1:1;
  if(type===0){put(0,0,big,0);pair(218,flip*69,29,2,3);}
  if(type===1){pair(117,flip*(28+unit(n+43)*41),56,1,0);}
  if(type===2){put(0,0,61,1);pair(184,flip*107,39,0,3);}
  if(type===3){pair(126,flip*92,45,0,2);put(0,0,32,3);}
  if(type===4){put(0,0,84,2);pair(232,-direction*44,28,1,1);}
  if(type===5){pair(95,flip*93,58,3,1);}
  s.roll=type;
}
function turnOwner(s){
  // Each pair of shots uses identical geometry with starting advantage alternating.
  return s.first^((s.turn>>1)&1)^(s.turn&1);
}
function next(s){
  s.actor=turnOwner(s);
  if(s.turn%2===0)course(s);
  s.phase='aim';s.left=THINK;s.missile=null;s.points=0;s.impact='';s.angle=0;s.power=0;
}
function create(seed){
  const s={seed:seed>>>0,first:seed&1,time:0,turn:0,result:null,score:[0,0],history:[]};
  next(s);return s;
}
function launch(s,i,angle,power){
  const a=angle*DEG,dx=Math.sin(a)*(i?-1:1),dy=Math.cos(a)*(i?1:-1);
  const [x,y]=ship(s,i),v=127+power*3.11;
  return {x:x+dx*41,y:y+dy*41,vx:dx*v,vy:dy*v,age:0,near:1500};
}
function input(s,i,a){
  if(s.result||s.phase!=='aim'||i!==s.actor||!a||typeof a!=='object'||a.turn!==s.turn||
    !Number.isFinite(a.angle)||Math.abs(a.angle)>78||!Number.isInteger(a.power)||a.power<0||a.power>100)return;
  s.angle=a.angle;s.power=a.power;
  s.missile=launch(s,i,a.angle,a.power);s.phase='fly';s.left=0;
}
function integrate(s,p,i){
  for(const planet of s.planets){
    const x=planet.x-p.x,y=planet.y-p.y;
    const r2=Math.max(x*x+y*y,1);
    // Identical gravity and substeps in the aiming guide and authoritative simulation.
    const a=planet.r*75000*DT/(r2*Math.sqrt(r2));
    p.vx+=x*a;p.vy+=y*a;
  }
  p.x+=p.vx*DT;p.y+=p.vy*DT;p.age+=DT;
  const [tx,ty]=ship(s,1-i);
  p.near=Math.min(p.near,Math.hypot(tx-p.x,ty-p.y));
  if(p.near<=HIT)return 'hit';
  for(const o of s.planets)if((p.x-o.x)**2+(p.y-o.y)**2<=(o.r+6)**2)return 'rock';
  if(p.x<0||p.x>720||p.y<106||p.y>790||p.age>=4.6)return 'out';
  return '';
}
function settle(s,event){
  s.points=s.missile?.near<=HIT?3:s.missile?.near<=NEAR?1:0;
  s.score[s.actor]+=s.points;s.history.push(s.points);
  s.phase='report';s.left=HOLD;s.impact=event;
}
function step(s,dt){
  if(s.result)return;
  s.time+=dt;
  if(s.phase==='fly'){
    for(let n=0;n<4;n++){
      const event=integrate(s,s.missile,s.actor);
      if(event){settle(s,event);break;}
    }
    return;
  }
  s.left=Math.max(0,s.left-dt);
  if(s.left>1e-7)return;
  if(s.phase==='aim'){settle(s,'time');return;}
  if(s.turn>=TURNS-1){
    const [a,b]=s.score;
    s.result={winner:a===b?'draw':a>b?0:1,text:a===b?'六轮结束，双方同分':'六轮结束，得分高者获胜',score:[a,b]};
  }else{s.turn++;next(s);}
}
function bearing(s){return Math.atan2(720-s.home*2,2*(START-CY))/DEG;}
function simulate(s,i,angle,power){
  const p=launch(s,i,angle,power);
  let end='';
  while(!end)end=integrate(s,p,i);
  return p.near;
}
function bot(s,i){
  if(s.actor!==i||s.result||s.phase!=='aim')return;
  const key=s.seed+4927*s.turn+99*i;
  if(THINK-s.left<3.75+unit(key+3)*2.6)return;
  // Try a few plausible arcs, then aim with a small, deterministic error.
  let best=Infinity,choice;
  for(let k=0;k<12;k++){
    const angle=bearing(s)+(unit(key+11*k+5)-.5)*91;
    const power=32+Math.floor(unit(key+7*k+9)*66);
    const d=simulate(s,i,angle,power);
    if(d<best){best=d;choice={angle,power};}
  }
  return {turn:s.turn,power:choice.power,angle:clamp(choice.angle+(unit(key+73)-.5)*7,-78,78)};
}
// Select a clearly visible curved guide without solving the shot for the player.
function defaults(s,i){
  const side=s.home>360?1:-1;
  let closest=null,best=-1;
  for(const power of [62,54,78]){
    for(const a of [24,-24,31,-31,18,-18,37,-37,11,-11,42,-42]){
      const angle=Math.round(bearing(s)+side*a);
      const near=simulate(s,i,angle,power);
      if(near<=NEAR)continue;
      const path=orbitGuide(s,{angle,power}),length=path.points.length;
      if(!path.end&&near<225&&length>=20)return {angle,power};
      const rank=length-(path.end?16:0)-Math.max(0,near-210)*.03;
      if(rank>best){closest={angle,power};best=rank;}
    }
  }
  return closest||{angle:Math.round(bearing(s)+side*23),power:62};
}
function aim(s,fx){
  const m=fx.mem;
  if(m.turn!==s.turn){
    m.turn=s.turn;m.pointer=null;m.flight=[];m.held=false;
    m.pending=null;m.guideKey='';m.mode='';
    Object.assign(m,defaults(s,s.actor));
  }
  if(m.pending&&fx.now-m.pending.at>Math.max(.9,2*(fx.rtt||0)+.3))m.pending=null;
  return m;
}
function touch(s,e,fx){
  const i=fx.seat;
  if(s.result||s.actor!==i||s.phase!=='aim'||!Number.isFinite(e.x)||!Number.isFinite(e.y))return;
  const m=aim(s,fx),x=e.x,y=e.y;
  if(m.pending)return;
  if(e.type==='down'&&m.pointer==null){
    if(x<0||x>720||y<104||y>1000)return;
    if(y>=797&&x>=505){
      if(x<518||x>699||y<810||y>978)return;
      const action={turn:s.turn,angle:m.angle,power:m.power};
      m.pending={at:fx.now,p:launch(s,i,m.angle,m.power),action};m.shot=s.turn;
      fx.sound('shoot');fx.buzz(16);
      return action;
    }
    m.pointer=e.id;
    if(y>=893){
      m.mode='nudge';
      if(x<168||x>348){
        const sign=x<168?-1:1;
        m.angle=clamp(m.angle+sign,-78,78);
        fx.sound('tick');
      }else{m.angle=Math.round(bearing(s));fx.sound('tap');}
    }else if(y>=797){
      m.mode='power';fx.sound('select');
    }else{
      m.mode=Math.hypot(x-s.home,y-START)<69||y>=START?'sling':'target';
      fx.sound('tap');
    }
  }
  if(m.pointer==null||m.pointer!==e.id)return;
  if(e.type==='cancel'||e.type==='up'){m.pointer=null;m.mode='';return;}
  let angle=m.angle,power=m.power;
  if(m.mode==='sling'||m.mode==='target'){
    const dx=x-s.home,dy=y-START,d=Math.hypot(dx,dy);
    if(d>=15){
      const pull=m.mode==='sling'&&dy>=0?-1:1;
      angle=Math.atan2(dx*pull,-dy*pull)/DEG;
      if(m.mode==='sling')power=Math.round(d/1.67);
    }
  }else if(m.mode==='power')power=Math.round((x-126)/2.85);
  m.angle=clamp(Math.round(angle*2)/2,-78,78);m.power=clamp(power,0,100);
}
const pilots=[
  {bright:'#5af6f4',lit:'#ccfffa',base:'#139dbd',dark:'#0b5b89',ink:'#092047'},
  {bright:'#ffb05d',lit:'#ffe9b6',base:'#fb692c',dark:'#af3645',ink:'#301840'}
];
const planets=[
  ['#ffd88b','#ff9c57','#e75a64','#ab3663','#662761'],
  ['#84fff6','#33dbce','#248cce','#2349b5','#271e73'],
  ['#f5adff','#c980ff','#9653ef','#6939bc','#381679'],
  ['#ffbfc5','#fc869e','#f05983','#b12768','#601755']
];
function circle(g,x,y,r,c,w=0,from=0,to=TAU){
  g.beginPath();g.arc(x,y,r,from,to);
  if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke();}else{g.fillStyle=c;g.fill();}
}
function oval(g,x,y,rx,ry,col,rot=0,w=0,from=0,to=TAU){
  g.beginPath();g.ellipse(x,y,rx,ry,rot,from,to);
  if(w){g.strokeStyle=col;g.lineWidth=w;g.stroke();}else{g.fillStyle=col;g.fill();}
}
function box(g,x,y,w,h,r,c,width=0){
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(width){g.strokeStyle=c;g.lineWidth=width;g.stroke();}else{g.fillStyle=c;g.fill();}
}
function line(g,points,c,width=0){
  g.beginPath();points.forEach(([x,y],k)=>k===0?g.moveTo(x,y):g.lineTo(x,y));
  if(width){g.strokeStyle=c;g.lineWidth=width;g.stroke();}
  else{g.closePath();g.fillStyle=c;g.fill();}
}
function label(g,value,x,y,size,color,weight=680,align='center'){
  g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(value,x,y);
}
function gradient(g,x,y,x2,y2,...stops){
  const q=g.createLinearGradient(x,y,x2,y2);stops.forEach((c,i)=>q.addColorStop(i/(stops.length-1),c));return q;
}
function glow(g,x,y,r,c){
  const q=g.createRadialGradient(x,y,0,x,y,r);
  q.addColorStop(0,c);q.addColorStop(1,c.slice(0,7)+'00');circle(g,x,y,r,q);
}
function star(g,x,y,r,c){
  g.save();g.translate(x,y);
  g.beginPath();g.moveTo(0,-r);g.quadraticCurveTo(r*.06,-r*.12,r*.76,0);g.quadraticCurveTo(r*.05,r*.12,0,r);
  g.quadraticCurveTo(-r*.05,r*.12,-r*.76,0);g.quadraticCurveTo(-r*.06,-r*.12,0,-r);g.fillStyle=c;g.fill();g.restore();
}
function scene(g,s,i){
  g.fillStyle=gradient(g,0,0,630,890,'#0a1333','#141a43','#211c55','#130f32');g.fillRect(0,0,720,1000);
  const n=s.key;
  const hue=['#7954ff','#405bea','#b557fb','#b13dda','#5751e7','#4944c3'][s.roll];
  glow(g,105,680,540,'#196acf44');
  glow(g,670,200,480,hue+'53');
  // A winding nebula, far stars and streaks behind the playable orbits.
  for(let j=0;j<138;j++){
    const x=unit(n+j*47+9)*840-60,y=645-x*.56+Math.sin(x*.011+s.roll)*45+unit(n+j*769)*180-90;
    const r=unit(n+j*5+72)*121+42;
    glow(g,x,y,r,[hue+'19','#ff76c410','#8066ed1b','#67d6fb0a','#0e103c25'][j%5]);
  }
  for(let j=0;j<690;j++){
    const x=unit(n+j*1231+99)*720,y=unit(n+j*743+66)*810;
    const r=.38+unit(n+j*175+32)**3*1.4;
    if(j%30===0){glow(g,x,y,18,'#c3e3ff4a');star(g,x,y,r*4+2,'#c8e9ffdb');}
    else circle(g,x,y,r,['#8eacf88a','#b5bffc68','#ecd8ff5e','#b4dbffad'][j%4]);
  }
  for(let j=0;j<4;j++){
    const x=260*unit(n+12*j+49)+(j%2?457:0),y=120+545*unit(n+13*j+812);
    line(g,[[x+65,y-34],[x,y],[x+48,y-28]],gradient(g,x,y,x+65,y-34,'#bfdeff8f','#9fa5ff00'));
    circle(g,x,y,2,'#dbfaff');
  }
  for(const o of s.planets){
    const [x,y]=project(o.x,o.y,i);
    g.save();g.translate(x,y);
    const r=o.r;
    for(let k=0;k<2;k++){
      g.setLineDash(k?[2,10]:[]);
      circle(g,0,0,r*(1.45+k*.5),'#c2d5ff20',1.5);
    }
    g.restore();
  }
  for(const o of s.planets){
    const [x,y]=project(o.x,o.y,i);
    paintPlanet(g,x,y,o,s.key+o.skin*775);
  }
}
function paintPlanet(g,x,y,p,seed){
  g.save();g.translate(x,y);g.scale(p.r/100,p.r/100);
  const pal=planets[p.skin],rings=p.r>=56&&(p.skin===0||p.skin===2);
  g.rotate((unit(seed+17)-.5)*.56-.24);
  glow(g,0,0,168,pal[1]+'75');
  const disk=()=>{
    oval(g,0,0,146,36,pal[0]+'77',0,13);
    oval(g,0,0,135,33,pal[0]+'e6',0,5);
    oval(g,0,0,163,41,pal[0]+'94',0,4);
    oval(g,0,0,126,30,'#ffffff5b',0,2);
    oval(g,0,0,151,37,'#fffde1b8',0,2);
  };
  if(rings)disk();
  circle(g,0,0,101,pal[2]);
  g.save();g.beginPath();g.arc(0,0,100,0,TAU);g.clip();
  g.fillStyle=gradient(g,-35,-100,58,106,...pal);g.fillRect(-100,-100,200,200);
  if(p.skin===0||p.skin===2&&p.r>46){
    // Gas giant belts, eddies and one bright storm eye.
    for(let j=0;j<25;j++){
      const h=-103+j*8,th=2+unit(seed+j*113)*14;
      const curve=(y,a)=>{
        if(!a)g.moveTo(-125,y);else g.lineTo(125,y-2);
        if(!a)g.bezierCurveTo(-60,y+16,60,y+25,125,y-2);
        else g.bezierCurveTo(60,y+25,-60,y+16,-125,y);
      };
      g.beginPath();curve(h,0);curve(h+th,1);g.closePath();
      g.fillStyle=pal[Math.min(4,Math.max(0,Math.floor((h+110)/55+unit(seed+17*j)*2-.6)))]+'a6';g.fill();
      if(j%5===0){
        g.beginPath();curve(h-2,0);g.strokeStyle='#fff2c199';g.lineWidth=2;g.stroke();
      }
    }
    oval(g,-37,5,30,12,pal[1],.11);oval(g,-38,4,22,8,pal[3],.11);
    oval(g,-42,3,12,3,pal[0],.13);
    oval(g,48,-38,18,5,pal[0]+'8e',-.1);
  }else if(p.skin===1){
    // Hand-shaped archipelagos edged with pale shallows and curls of cloud.
    const land=[
      [[-98,-55],[-64,-76],[-28,-64],[-4,-66],[8,-47],[-8,-34],[-2,-14],[-24,-7],[-27,18],[-41,36],[-55,25],[-53,7],[-67,-3],[-69,-29],[-96,-28]],
      [[99,-55],[55,-48],[47,-31],[26,-25],[23,4],[36,10],[31,28],[45,47],[54,82],[79,69],[86,37],[110,20]],
      [[-81,36],[-56,45],[-20,43],[-8,60],[-19,82],[-9,107],[-75,82]]
    ];
    for(const v of land){
      line(g,v.map(([a,b])=>[a-2,b+5]),'#19bed7');line(g,v,gradient(g,-50,-69,24,47,'#ccffe1','#52e4a2','#21b4ac'));
    }
    for(let j=0;j<22;j++){
      const x=unit(seed+175*j)*190-95,y=unit(seed+315*j+42)*161-83;
      oval(g,x,y,10+unit(seed+j)*34,3+unit(seed+j*314)*2,'#d3fffb95',-x*.0025);
    }
    oval(g,-18,-94,65,13,'#e5ffff');
  }else{
    for(let j=0;j<14;j++){
      const a=j*2.4,r=j===0?35:Math.sqrt(unit(seed+j*91))*94;
      const x=r*Math.cos(a),y=r*Math.sin(a),w=j===0?21:unit(seed+761*j)*11+5;
      oval(g,x,y+3,w*1.17,w*.91,pal[0]+'88',x*.007);
      oval(g,x,y,w*1.15,w*.89,pal[3]+'c0',x*.007);
      oval(g,x-1,y-1,w*.87,w*.63,pal[4]+'a3',x*.007);
    }
  }
  const q=g.createRadialGradient(-39,-48,25,-28,-36,136);
  q.addColorStop(0,'#fffff42c');q.addColorStop(.56,'#20143600');q.addColorStop(.66,'#100e5063');
  q.addColorStop(.89,'#0c0739a8');q.addColorStop(1,pal[1]+'48');circle(g,0,0,100,q);
  circle(g,0,0,97,pal[0]+'a6',5,PI*.93,PI*1.7);
  circle(g,0,0,98,'#fff3c48c',2,PI*1.22,PI*1.6);
  circle(g,0,0,99,pal[0]+'4a',2);
  g.restore();
  if(rings){
    g.save();g.beginPath();g.rect(-185,0,370,68);g.clip();disk();g.restore();
    oval(g,-112,24,18,2.8,'#fff5b4',.23);
  }
  g.restore();
}
function background(g,s,fx){
  const m=fx.mem;
  if((!m.bg||m.bgKey!==s.key)&&g.canvas?.ownerDocument){
    const b=m.bg||g.canvas.ownerDocument.createElement('canvas');
    const ratio=Math.max(1,Math.min(g.canvas.width/720,1.6));
    b.width=720*ratio;b.height=1000*ratio;
    const ctx=b.getContext('2d');ctx.scale(ratio,ratio);scene(ctx,s,fx.seat);
    m.bg=b;m.bgKey=s.key;
  }
  if(m.bg)g.drawImage(m.bg,0,0,720,1000);else scene(g,s,fx.seat);
}
function rocket(g,x,y,angle,pilot,now,size=1){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size);
  const c=pilots[pilot],plume=7*Math.sin(now*21);
  glow(g,0,18,68,c.bright+'49');
  line(g,[[-12,24],[0,60+plume],[12,24]],gradient(g,0,29,0,61,'#fff4a9','#ff7743','#fb506000'));
  line(g,[[-7,20],[0,50+plume*.73],[7,20]],'#fffcd9');
  box(g,-15,18,30,14,5,'#1c2a60');box(g,-13,28,26,5,2,'#99a9d9');
  for(let n=0;n<2;n++){
    g.save();if(n)g.scale(-1,1);
    line(g,[[12,-18],[33,4],[39,23],[37,30],[15,22]],c.dark);
    line(g,[[12,-19],[33,1],[37,21],[11,13]],gradient(g,33,-4,17,17,c.lit,c.bright,c.base));
    line(g,[[34,8],[36,14],[24,8],[24,1]],'#ffffffdb');
    circle(g,35,23,4,'#fff5be');
    g.restore();
  }
  g.beginPath();g.moveTo(0,-45);g.bezierCurveTo(-15,-38,-32,-3,-17,23);
  g.quadraticCurveTo(0,31,17,23);g.bezierCurveTo(32,-3,15,-38,0,-45);g.fillStyle=gradient(g,-22,-12,24,0,c.bright,'#ffffff','#dceeff',c.base);g.fill();
  g.strokeStyle=c.ink;g.lineWidth=2.5;g.stroke();
  g.beginPath();g.moveTo(0,-45);g.quadraticCurveTo(-9,-39,-14,-27);g.quadraticCurveTo(0,-34,14,-27);g.quadraticCurveTo(9,-39,0,-45);
  g.fillStyle=c.bright;g.fill();
  oval(g,0,-5,19,16,c.dark);oval(g,0,-6,18,15,c.ink);
  oval(g,-7,-15,7,2,'#ffffff7d',-.29);
  for(const x of [-6,6])oval(g,x,-4,2.5,now%4.8<.11?.7:5,c.bright);
  line(g,[[-14,17],[0,21],[14,17]],c.base,4);
  g.restore();
}
function orbitGuide(s,m){
  const key=s.turn+'-'+m.angle+'-'+m.power;
  if(m.guideKey===key)return m.guide;
  const p=launch(s,s.actor,m.angle,m.power);
  const points=[[p.x,p.y]];
  let dist=0,end='',last=0;
  while(!end&&dist<402&&p.age<1.65){
    const x=p.x,y=p.y;
    end=integrate(s,p,s.actor);
    dist+=Math.hypot(p.x-x,p.y-y);
    if(dist-last>=16||end){points.push([p.x,p.y]);last=dist;}
  }
  m.guide={points,end};m.guideKey=key;
  return m.guide;
}
function guide(g,s,m,i,t){
  const c=pilots[i],route=orbitGuide(s,m),angle=m.angle*DEG;
  const pts=route.points.map(([x,y])=>project(x,y,i));
  line(g,pts,c.bright+'43',2);
  for(let j=0;j<pts.length;j++){
    const [x,y]=pts[j],f=j/pts.length;
    g.save();g.globalAlpha=1-.5*f;
    circle(g,x,y,4.8-1.6*f+.8*Math.sin(t*6-j*.72),j%4===0?c.bright:'#f8f9ff');g.restore();
  }
  const [endX,endY]=pts[pts.length-1];
  if(route.end==='rock'){
    circle(g,endX,endY,12,'#571339');circle(g,endX,endY,12,'#ff7383',2);
    for(const n of [-1,1])line(g,[[endX-5,endY-5*n],[endX+5,endY+5*n]],'#fff4e9',2.5);
  }else if(pts.length>2){
    const [lx,ly]=pts[pts.length-2];
    g.save();g.translate(endX,endY);g.rotate(Math.atan2(endY-ly,endX-lx));
    line(g,[[-5,-8],[7,0],[-5,8]],'#f7f4ffde',3);g.restore();
  }
  const r=m.mode==='sling'?clamp(m.power*1.67,45,112):66;
  g.save();g.translate(s.home,START);g.rotate(angle);
  line(g,[[-29,2],[0,r],[29,2]],c.bright+'c7',3);
  circle(g,0,r,11,c.ink);circle(g,0,r,10,c.bright,3);circle(g,0,r,4,c.lit);
  g.restore();
}
function topBar(g,s,i,phase){
  g.fillStyle=gradient(g,0,0,0,111,'#080e27','#0c1432f2','#111632e2');g.fillRect(0,0,720,108);
  line(g,[[0,108],[720,108]],'#899be541',2);
  const active=s.actor===i;
  for(let k=0;k<2;k++){
    const actor=k?1-i:i,c=pilots[actor],x=k?610:110;
    rocket(g,x-58,41,.55,actor,1,.57);
    label(g,k?'对手':'我',x-5,42,24,c.lit,680);
    label(g,s.score[actor],x+60,40,48,'#ffffff',820);
    for(let r=0;r<TURNS/2;r++){
      const idx=r*2+(s.first^(r&1)^actor);
      const points=s.history[idx],u=x-81+r*29;
      box(g,u,79,21,8,4,points===3?c.bright:points===1?'#ffd771':points===0?'#68688f':'#34395f');
      if(idx===s.turn&&phase!=='report')box(g,u-2,76,25,14,7,c.bright,1.5);
    }
  }
  const title='第 '+((s.turn>>1)+1)+' / 6 轮';
  label(g,title,360,30,23,'#c2cbe9',700);
  const sec=Math.ceil(s.left);
  const status=phase==='fly'?'飞行中':phase==='report'?(s.points===3?'命中 +3':s.points===1?'擦边 +1':'未得分'):(active?'轮到你':'对手瞄准')+'  '+sec+'s';
  label(g,status,360,73,29,phase==='aim'&&sec<=4?'#ff899f':pilots[s.actor].bright,760);
  if(phase==='aim'){
    const w=s.left/THINK*130,c=sec<=4?'#ff899f':pilots[s.actor].bright;
    line(g,[[230,106],[490,106]],'#1d2751',4);
    line(g,[[360-w,106],[360+w,106]],c,4);
  }
}
function controls(g,s,m,i,phase){
  const available=s.actor===i&&phase==='aim',c=pilots[i];
  g.fillStyle=gradient(g,0,790,0,1000,'#192650','#101737','#0c1029');g.fillRect(0,797,720,203);
  line(g,[[0,797],[720,797]],'#6573ae82',2);
  const committed=s.missile&&phase!=='aim';
  const power=committed?s.power:m.power,angle=Math.round((committed?s.angle:m.angle)*10)/10;
  g.save();if(!available)g.globalAlpha=.5;
  label(g,'力度',67,846,25,'#e5ebff',680);
  const x=126+2.85*power;
  box(g,126,838,285,16,8,'#070d26');
  box(g,126,838,Math.max(4,x-126),16,8,gradient(g,125,0,404,0,c.base,c.bright));
  for(let j=0;j<=10;j++)line(g,[[126+j*28.5,866],[126+j*28.5,870]],'#949fce99',2);
  if(m.mode==='power')circle(g,x,846,31,c.bright+'47');
  circle(g,x,846,17,'#17244e');circle(g,x,846,14,'#ffffff');circle(g,x,846,9,c.bright);
  label(g,power+'%',464,846,23,c.lit,750);
  box(g,27,889,460,85,25,'#101737');box(g,27,889,460,85,25,'#53629576',2);
  for(let k=0;k<2;k++){
    const xx=k?430:84,dir=k?1:-1;
    box(g,xx-54,892,108,79,22,gradient(g,0,888,0,976,'#344779','#243457'));
    line(g,[[xx-dir*7,919],[xx+dir*6,932],[xx-dir*7,945]],'#e0edff',5);
  }
  label(g,'角度',205,932,23,'#b5c5e8',650);
  label(g,(angle>0?'+':'')+angle+'°',301,931,31,'#fff',770);
  g.restore();
  const lit=available;
  box(g,519,822,172,156,32,lit?'#bc5a0e':'#0b102c');
  box(g,519,815,172,156,32,lit?gradient(g,0,815,0,971,'#ffe48b','#ffba44','#ff9333'):'#293557');
  box(g,522,818,166,149,29,lit?'#ffecac':'#46567a',2);
  const ink=lit?'#4b240c':'#b6c7e8';
  if(lit){
    g.save();g.translate(605,867);g.rotate(-.65);
    line(g,[[-26,-20],[30,0],[-26,20],[-15,0]],ink);
    line(g,[[-27,0],[4,0]],'#ffcb55',4);
    g.restore();
  }else{
    circle(g,605,867,22,ink,4);
    line(g,[[605,855],[605,867],[616,875]],ink,4);
  }
  label(g,lit?'发射':phase==='fly'?'飞行中':phase==='report'?'结算':'等待',605,928,31,ink,850);
}
function report(g,s,t,i){
  const active=i===s.actor,who=active?'我方':'对手';
  const what=s.points===3?'精准命中  +3':s.points===1?'擦过护盾  +1':s.impact==='rock'?'撞上星球':s.impact==='time'?'瞄准超时':'飞出轨道';
  g.save();
  g.globalAlpha=Math.min(1,t*8,s.left*5);
  const c=s.points?pilots[s.actor].lit:'#f5d4ef';
  box(g,132,CY-51,456,102,35,'#101533ee');box(g,132,CY-51,456,102,35,c+'aa',2);
  label(g,who+' · '+what,360,CY,33,c,820);g.restore();
}
function flight(g,s,m,fx,phase,t){
  const i=fx.seat,c=pilots[s.actor];
  let p;
  if(s.phase==='aim'&&m.pending){
    p={...m.pending.p};
    const hops=Math.min(30,Math.round((fx.now-m.pending.at)/DT));
    for(let n=0;n<hops;n++)if(integrate(s,p,s.actor))break;
  }else if(s.missile){
    p={...s.missile};
    if(s.phase==='fly'){
      const hops=Math.round(clamp((fx.age||0)+(fx.rtt||0)*.5,0,.085)/DT);
      for(let n=0;n<hops;n++)if(integrate(s,p,s.actor))break;
    }
  }
  if(!p)return;
  const [x,y]=project(p.x,p.y,i);
  if(phase==='fly'){
    if(!m.flight.length||p.age>m.flight[m.flight.length-1][3])m.flight.push([x,y,fx.now,p.age]);
    m.flight=m.flight.filter(v=>v[2]>fx.now-.72).slice(-48);
    for(let n=1;n<m.flight.length;n++){
      const frac=n/m.flight.length;
      g.save();g.globalAlpha=.11+.75*frac;
      line(g,[m.flight[n-1],m.flight[n]],c.bright,3+frac*9);
      if(frac>.57)line(g,[m.flight[n-1],m.flight[n]],'#fffedb',4);
      g.restore();
    }
    glow(g,x,y,43,c.bright+'c3');circle(g,x,y,13,c.bright);circle(g,x,y,8,'#fffbe2');
    star(g,x,y,23,'#fff8bd');
  }else if(phase==='report'&&!fx.reduceMotion){
    const age=HOLD-s.left;
    if(age>.96)return;
    g.save();g.globalAlpha=1-age/.96;
    circle(g,x,y,age*132+12,c.bright,4.5);
    glow(g,x,y,135,c.bright+'9e');
    for(let k=0;k<25;k++){
      const a=k*2.4,r=age*(79+190*unit(k+72));
      const spot=d=>[x+d*Math.sin(a),y+d*Math.cos(a)];
      line(g,[spot(r),spot(r+12)],k%3?c.bright:'#fffbc1',5);
    }g.restore();
  }
}
function draw(g,s,fx){
  const m=aim(s,fx),i=fx.seat,active=s.actor===i,phase=s.phase==='aim'&&m.pending?'fly':s.phase;
  const t=fx.reduceMotion?1.4:fx.now;
  if(s.phase==='fly'&&m.shot!==s.turn){m.shot=s.turn;fx.sound('shoot');}
  if(s.phase==='report'&&m.reported!==s.turn){
    m.reported=s.turn;
    if(s.points){fx.sound(s.points===3?'boom':'bell');fx.buzz(s.points===3?26:12);}
    else fx.sound(s.impact==='rock'?'boom':'bad');
  }
  if(s.phase==='aim'&&m.notice!==s.turn){
    m.sec=THINK;m.notice=s.turn;if(active&&s.turn>0){fx.sound('bell');fx.buzz(10);}
  }
  if(phase==='aim'&&active&&s.left<4&&m.sec!==Math.ceil(s.left)){
    m.sec=Math.ceil(s.left);fx.sound('tick');
  }
  g.save();g.lineCap='round';g.lineJoin='round';background(g,s,fx);
  g.save();g.beginPath();g.rect(0,108,720,689);g.clip();
  for(let k=0;k<9;k++){
    const u=s.key+k*551;
    const x=unit(u+521)*720,y=130+635*unit(u+88);
    if(s.planets.some(o=>{const [a,b]=project(o.x,o.y,i);return (a-x)**2+(b-y)**2<(o.r+6)**2;}))continue;
    star(g,x,y,5+Math.sin(k+t*2)*3,'#dfebffd9');
  }
  const [tx,ty]=project(...ship(s,1-s.actor),i);
  const c=pilots[1-s.actor];
  circle(g,tx,ty,NEAR,c.bright+'0c');
  g.save();g.setLineDash([7,9]);g.lineDashOffset=-t*13;
  circle(g,tx,ty,NEAR,c.bright+'82',2);
  g.restore();
  for(let k=0;k<4;k++){
    const start=k*PI*.5+.34;
    circle(g,tx,ty,53,c.bright+'c7',3,start,start+.87);
  }
  if(active&&phase==='aim')guide(g,s,m,i,t);
  for(let j=0;j<2;j++){
    const [x,y]=project(...ship(s,j),i);
    const rotation=j===s.actor?(s.phase!=='aim'?s.angle??0:active?m.angle:0):0;
    rocket(g,x,y,(j===i?0:PI)+rotation*DEG,j,t+1);
  }
  flight(g,s,m,fx,phase,t);
  if(s.phase==='report')report(g,s,HOLD-s.left,i);
  g.restore();
  controls(g,s,m,i,phase);topBar(g,s,i,phase);g.restore();
}
export default{
 id:'orbit',name:'星轨弹射',tagline:'借星球引力，绕出绝妙弧线',genre:'物理',coop:false,
 duration:'1–3 分钟',accent:'#ad91ff',
 rules:['每人每轮发射一次，六轮后总分高者胜。你的飞船始终在下方。','点星空瞄准，左右箭头微调，滑动力度后点「发射」。也能从飞船向后拉弓，松手保留瞄准。','星球会吸引炮弹，虚线只预览前半段轨迹。命中飞船得 3 分，擦过外圈得 1 分。','每次有 15 秒瞄准，超时本次不得分。双方出手后会更换星图。'],
 hint:'点星空瞄准，调节力度，点发射命中上方飞船',
 create,input,step,view:s=>s,bot,touch,draw
};
