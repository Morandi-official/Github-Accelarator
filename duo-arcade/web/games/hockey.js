// The arena is symmetric about y=544. Commands are always sent in world space.
const L=41, R=679, T=147, B=941, M=544, CR=69, PAD=46, BALL=21, POST=7;
const GOAL=136, SPEED=1570, LIMIT=120, EXTRA=20, MAXGOALS=7;
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mirror=(y,i)=>i?M*2-y:y;
function noise(seed){
  let x=Math.imul(seed^(seed>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function reset(s,serve){
  s.serve=serve;
  s.wait=s.time===0?.85:1.40;
  s.p={x:360,y:M,vx:0,vy:0,spin:0};
  s.rally=s.bank=s.age=0;
  s.last=-1;
}
function create(seed){
  const s={seed:seed>>>0,time:0,score:[0,0],result:null,overtime:false,fx:[0],m:[0,1].map(i=>{
    const y=mirror(B-105,i);
    return {x:360,y,tx:360,ty:y,vx:0,vy:0};
  })};
  reset(s,seed&1);
  return s;
}
function clampPaddle(x,y,i){
  let v=mirror(y,i);
  x=clamp(x,L+PAD,R-PAD);
  v=clamp(v,M+PAD+BALL+1,B-PAD);
  const cx=x<360?L+CR:R-CR, cy=B-CR, dx=x-cx, dy=v-cy;
  if(dy>0 && (x<360?dx<0:dx>0)){
    const d=Math.hypot(dx,dy);
    if(d>CR-PAD){x=cx+dx/d*(CR-PAD);v=cy+dy/d*(CR-PAD);}
  }
  return {x,y:mirror(v,i)};
}
function input(s,i,a){
  if(s.result||(i!==0&&i!==1)||!a||typeof a!=='object'||!Number.isFinite(a.x)||!Number.isFinite(a.y)||
    a.x<L||a.x>R||mirror(a.y,i)<M||mirror(a.y,i)>B)return;
  const target=clampPaddle(a.x,a.y,i);
  s.m[i].tx=target.x;s.m[i].ty=target.y;
}
function move(m,x,y,h){
  const dx=x-m.x,dy=y-m.y,d=Math.hypot(dx,dy);
  const k=d>0?Math.min(1/h,SPEED/d):0;
  m.vx=dx*k;m.vy=dy*k;
  m.x+=m.vx*h;m.y+=m.vy*h;
}
function event(s,type,i) {s.fx=[s.fx[0]+1,type,s.p.x,s.p.y,i];}
function finish(s){
  const [a,b]=s.score;
  const text=a===b?'加时结束，平分秋色':Math.max(a,b)===MAXGOALS?'率先打进七球':s.overtime?'加时金球制胜':'时间到，领先方获胜';
  s.result={winner:a===b?'draw':a>b?0:1,score:[a,b],text};
}
function goal(s,i){
  s.score[i]++;
  event(s,s.bank?'bank':'goal',i);
  if(s.overtime||s.score[i]>=MAXGOALS)finish(s);
  else reset(s,1-i);
}
function hit(s,i) {
  const p=s.p,m=s.m[i],dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy);
  if(d>=PAD+BALL)return;
  const nx=d?dx/d:0,ny=d?dy/d:i?1:-1;
  p.x=m.x+nx*(PAD+BALL+.1);p.y=m.y+ny*(PAD+BALL+.1);
  let dot=(p.vx-m.vx)*nx+(p.vy-m.vy)*ny;
  if(dot>=0)return;
  // The contact normal of a grazing strike determines the outbound angle.
  const tangent=clamp(-m.vx*ny+m.vy*nx,-800,800);
  const impulse=-1.92*dot;
  p.vx+=nx*impulse-ny*.095*tangent;
  p.vy+=ny*impulse+nx*.095*tangent;
  p.spin=.00065*tangent;
  if(i!==s.last||s.time-s.contact>.14){
    s.rally++;s.last=i;s.contact=s.time;s.bank=0;
    event(s,'hit',i);
  }
}
function rail(s,nx,ny,depth){
  const p=s.p;
  p.x+=nx*(depth+.01);p.y+=ny*(depth+.01);
  const dot=p.vx*nx+p.vy*ny;
  if(dot>=0)return;
  p.vx-=1.993*dot*nx;p.vy-=1.993*dot*ny;
  p.spin=-.65*p.spin;
  if(!s.wall||s.time-s.wall>.075){s.bank++;s.wall=s.time;event(s,'wall',-1);}
}
function walls(s){
  const p=s.p,side=p.x<360?-1:1,end=p.y<M?-1:1;
  const cx=360+side*(R-360-CR),cy=M+end*(B-M-CR);
  const dx=p.x-cx,dy=p.y-cy;
  if(dx*side>0&&dy*end>0){
    const d=Math.hypot(dx,dy);
    if(d>CR-BALL)rail(s,-dx/d,-dy/d,d-CR+BALL);
  }else{
    if(p.x<L+BALL)rail(s,1,0,L+BALL-p.x);
    if(p.x>R-BALL)rail(s,-1,0,p.x-R+BALL);
    const x=360+side*GOAL,y=end<0?T:B;
    const edge=(y-p.y)*end;
    if(edge<BALL+POST){
      const d=Math.hypot(x-p.x,y-p.y);
      if((x-p.x)*side<=0)rail(s,0,-end,BALL+POST-edge);
      else if(d<BALL+POST)rail(s,(p.x-x)/d,(p.y-y)/d,BALL+POST-d);
      if(end*(p.y-y)>0&&Math.abs(p.x-360)<GOAL)goal(s,end<0?0:1);
    }
  }
}
function step(s,dt){
  if(s.result)return;
  s.time+=dt;
  if(s.time>=LIMIT){
    if(!s.overtime&&(s.score[0]!==s.score[1])||s.time>=LIMIT+EXTRA)return finish(s);
    s.overtime=true;
  }
  const h=dt/6;
  for(let n=0;n<6;n++){
    for(const m of s.m)move(m,m.tx,m.ty,h);
    const p=s.p;
    if(s.wait>0){
      s.wait=Math.max(0,s.wait-h);
      if(s.wait===0){
        let u=noise(s.seed+871*(1+s.score[0]+s.score[1]));
        p.vx=(u<.5?-1:1)*(128+Math.abs(u-.5)*340);
        p.vy=s.serve?-362:362;
        event(s,'serve',s.serve);
      }
      continue;
    }
    s.age+=h;
    const speed=Math.hypot(p.vx,p.vy)||1;
    // A little spin curves slices. A shallow drift never stalls against the boards.
    const speedCap=1040+Math.min(220,s.rally*17+s.age*5);
    const k=clamp(speed*(1-.15*h),Math.min(650,350+s.age*11+s.rally*12),speedCap)/speed;
    const vx=p.vx,vy=p.vy;
    p.vx=(vx-vy*p.spin*h)*k;p.vy=(vy+vx*p.spin*h)*k;
    p.spin*=1-2.1*h;
    if(Math.abs(p.vy)<117&&Math.abs(p.spin)<.04)p.vy+=(p.vy<0?-1:1)*h*178;
    p.x+=p.vx*h;p.y+=p.vy*h;
    hit(s,0);hit(s,1);
    walls(s);
    if(s.result)break;
  }
}
// React a few times a second, with imperfect wall prediction and lateral aim.
function bot(s,i){
  if(s.result||Math.round(s.time*30)%4!==0)return;
  const p=s.p,v=mirror(p.y,i),vy=i?-p.vy:p.vy;
  const turn=Math.floor(s.time*2.2);
  const err=(noise(s.seed+turn*51+17*i)-.5)*85;
  let x=360+(p.x-360)*.33+err*.45,y=B-111;
  if(!s.wait){
    const predict=clamp((B-87-v)/Math.max(1,vy),0,.46);
    const a=L+BALL,w=R-BALL-a;
    let tx=p.x+p.vx*predict;
    tx=a+w-Math.abs(((tx-a)%(2*w)+2*w)%(2*w)-w);
    x=clamp(tx+err,160,560);
    if(v>M-6&&v<B-50){
      if(vy>0&&v<B-210){
        y=B-137+err*.43;
      }else{
        x=p.x+err*.81+p.vx*.045;
        y=v+(vy>0?-22:30);
      }
    }
    if(v>=B-50){x=p.x;y=B-39;}
  }
  return clampPaddle(x,mirror(y,i),i);
}
function touch(s,e,fx){
  if(s.result||!Number.isFinite(e.x)||!Number.isFinite(e.y))return;
  const m=fx.mem,i=fx.seat,p=s.m[i],y=mirror(p.y,i);
  if(e.type==='down'&&e.y>M-20&&m.grab==null){
    const hx=m.hand?.x??p.x,hy=m.hand?mirror(m.hand.y,i):y;
    const near=Math.hypot(e.x-hx,e.y-hy)<PAD*1.45;
    m.grab=e.id;m.ox=near?hx-e.x:0;m.oy=near?hy-e.y:-45;
    m.used=true;fx.sound('tap');
  }
  if(m.grab==null||m.grab!==e.id)return;
  if(e.type==='up'||e.type==='cancel'){m.grab=null;return;}
  const t=clampPaddle(e.x+m.ox,mirror(e.y+m.oy,i),i);
  m.target=t;m.touched=fx.now;
  return t;
}

const team=[
  {main:'#23dcff',soft:'#9df5ff',dark:'#0752a6',rim:'#098df1',deep:'#06355d'},
  {main:'#ff459d',soft:'#ffb3de',dark:'#8a1253',rim:'#f31578',deep:'#5d1440'}
];
function path(g,ps,color,w){
  g.beginPath();
  ps.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  if(w){g.strokeStyle=color;g.lineWidth=w;g.stroke();}
  else{g.closePath();g.fillStyle=color;g.fill();}
}
function ring(g,x,y,r,c,l=0,a=0,b=TAU){
  g.beginPath();g.arc(x,y,r,a,b);
  if(l){g.strokeStyle=c;g.lineWidth=l;g.stroke();}
  else{g.fillStyle=c;g.fill();}
}
function box(g,x,y,w,h,r,c,l=0){
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(l){g.strokeStyle=c;g.lineWidth=l;g.stroke();}
  else{g.fillStyle=c;g.fill();}
}
function text(g,value,x,y,size,color,weight=700,align='center'){
  g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(value,x,y);
}
function glow(g,x,y,r,c){
  const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c);q.addColorStop(1,c.slice(0,7)+'00');
  ring(g,x,y,r,q);
}
function grad(g,x,y,X,Y,colors){
  const q=g.createLinearGradient(x,y,X,Y);
  colors.forEach((c,i)=>q.addColorStop(i/(colors.length-1),c));return q;
}
function beam(g,x1,y1,x2,y2,c,w=4){
  for(const [size,suffix] of [[w*6,'10'],[w*3,'28'],[w,'ff'],[w*.35,'ff']]){
    path(g,[[x1,y1],[x2,y2]],size===w*.35?'#ffffff':c+suffix,size);
  }
}
function rink(g,seat){
  const top=team[1-seat],bottom=team[seat];
  g.fillStyle='#05091a';g.fillRect(0,0,720,1000);
  g.lineCap='round';g.lineJoin='round';
  box(g,16,T-29,688,B-T+58,90,'#15243f');
  box(g,16,T-29,688,B-T+58,90,'#415476',2);
  box(g,25,T-20,670,B-T+40,81,'#02081a');
  box(g,L,T,R-L,B-T,CR,grad(g,0,T,0,B,['#27132e','#111734','#0a142c','#0f1e39','#062745']));
  g.save();g.beginPath();g.roundRect(L,T,R-L,B-T,CR);g.clip();
  glow(g,360,T-135,475,top.main+'3b');glow(g,360,B+135,475,bottom.main+'3b');
  for(let j=0;j<24;j++){
    for(let i=0;i<15;i++){
      const x=27+i*48+(j%2)*24,y=T+j*41.57;
      let points=[];
      for(let a=0;a<=6;a++)points.push([x+27.71*Math.sin(PI/3*a),y+27.71*Math.cos(PI/3*a)]);
      path(g,points,'#98d4ff0d',1.4);
    }
  }
  const mid=grad(g,L,M,R,M,[bottom.main+'a0',bottom.main+'2b',top.main+'2b',top.main+'a0']);
  path(g,[[L,M],[R,M]],mid,3);
  for(const r of [94,129])ring(g,360,M,r,'#799ddb4d',2.5);
  for(let n=0;n<60;n++){
    const a=n*TAU/60;
    const point=r=>[360+Math.cos(a)*r,M+Math.sin(a)*r];
    path(g,[point(n%5?117:110),point(121)],'#98caff55',n%5?1.5:3);
  }
  for(let k=0;k<2;k++){
    const c=k?top:bottom;
    g.save();if(k){g.translate(720,M*2);g.rotate(PI);}
    for(const r of [151,161,226])ring(g,360,B,r,c.main+(r===161?'40':'2d'),r===151?4:2);
    ring(g,360,B,151,c.main+'0c');
    ring(g,360,M,94,c.main+'84',3.5,0,PI);
    for(let i=0;i<2;i++){
      const x=i?586:134,y=B-193;
      ring(g,x,y,44,c.main+'23',2);ring(g,x,y,13,c.main+'32',3);
      path(g,[[x-7,y],[x+7,y]],c.main+'6d',2);path(g,[[x,y-7],[x,y+7]],c.main+'6d',2);
      const edge=i?R:L;
      for(let j=0;j<8;j++){
        const offset=j*39+32;
        path(g,[[edge,M+offset],[edge+(i?-1:1)*(j%3?14:24),M+offset]],c.main+'66',2);
      }
    }
    for(let n=0;n<2;n++){
      const x=n?495:225,z=n?1:-1;
      for(let j=0;j<3;j++){
        let p=x+j*z*14;
        path(g,[[p+10*z,M+24],[p,M+34],[p+10*z,M+44]],c.main+'35',4);
      }
    }
    glow(g,360,B+80,234,c.main+'3d');g.restore();
  }
  g.restore();
  for(let k=0;k<2;k++){
    const c=k?top:bottom;
    g.save();if(k){g.translate(720,M*2);g.rotate(PI);}
    // Two mirrored rails and recessed goal pockets.
    for(let j=0;j<2;j++){
      g.save();if(j){g.translate(720,0);g.scale(-1,1);}
      for(const [color,w] of [[c.main+'18',24],[c.main+'27',15],[c.main,5],[c.soft,2]]){
        g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(L,M+7);
        g.lineTo(L,B-CR);g.arcTo(L,B,L+CR,B,CR);g.lineTo(360-GOAL,B);g.stroke();
      }
      for(let i=0;i<3;i++){
        const y=M+75+i*97;
        box(g,21,y-30,10,61,4,'#040d1c');
        beam(g,26,y-24,26,y+24,c.main,3);
      }
      for(let a=0;a<6;a++){
        const t=(a+.5)*PI/12;
        const vec=r=>[L+CR-Math.cos(t)*r,B-CR+Math.sin(t)*r];
        path(g,[vec(81),vec(88)],c.main+'bd',4);
      }
      ring(g,360-GOAL,B,POST+4,c.deep);ring(g,360-GOAL,B,POST,c.main);ring(g,360-GOAL,B,3,'#ffffff');
      g.restore();
    }
    box(g,234,B-4,252,36,9,'#060c19');
    for(let x=240;x<=467;x+=13)path(g,[[x,B+3],[x+12,B+22]],c.main+'4a',3);
    beam(g,245,B+25,475,B+25,c.main,3);
    g.restore();
  }
}
function cachedRink(g,fx){
  const m=fx.mem;
  if(!m.bg&&g.canvas?.ownerDocument){
    const b=g.canvas.ownerDocument.createElement('canvas');
    const ratio=Math.min(1.7,Math.max(1,g.canvas.width/720));
    b.width=720*ratio;b.height=1000*ratio;
    const ctx=b.getContext('2d');ctx.scale(ratio,ratio);rink(ctx,fx.seat);m.bg=b;
  }
  if(m.bg)g.drawImage(m.bg,0,0,720,1000);else rink(g,fx.seat);
}
function paddle(g,x,y,c,own,vx,vy){
  const r=PAD;
  g.save();g.translate(x,y);
  if(Math.hypot(vx,vy)>80)for(let n=3;n>=1;n--)ring(g,-vx*.012*n,-vy*.012*n,r-n*3,c.main+'18');
  glow(g,0,4,95,c.main+'57');
  ring(g,0,8,r+2,'#02081988');ring(g,0,3,r,'#03091d');ring(g,0,2,r,c.main,2.5);
  ring(g,0,0,r-2,grad(g,-r,-r,r,r,[c.soft,c.rim,c.dark]));
  ring(g,0,-2,r-5,c.main,3);
  ring(g,0,-3,r-10,c.deep);ring(g,0,-4,r-13,c.main,2);
  ring(g,0,-4,r-16,grad(g,0,-32,0,28,[c.main,c.rim,c.dark]));
  ring(g,0,-3,r-6,'#ffffffb8',3.5,PI*1.06,PI*1.61);
  ring(g,0,-5,r-17,'#ffffff73',2,PI*1.1,PI*1.75);
  if(!own)g.rotate(PI);
  for(let n=0;n<2;n++){
    const a=(own?-8:0)+n*10;
    path(g,[[-11,a],[0,a-7],[11,a]],n?'#ffffffaa':'#ffffff',4.2);
  }
  g.restore();
}
function hud(g,s,fx,rem){
  const self=fx.seat;
  for(let i=0;i<2;i++){
    const j=i?1-self:self,c=team[j],x=i?557:163;
    g.save();if(i){g.translate(720,0);g.scale(-1,1);}
    path(g,[[29,16],[279,16],[254,94],[29,94]],grad(g,29,0,265,0,[c.deep+'44',c.deep+'bd']));
    path(g,[[31,18],[277,18],[253,93]],c.main+'99',2);
    for(let n=0;n<3;n++){
      const xx=45+n*9;
      path(g,[[xx,61],[xx+8,34]],c.main+(n===2?'5c':'cc'),4);
    }
    for(let n=0;n<7;n++){
      const filled=s.score[j]>n;
      box(g,40+n*30,76,24,6,3,filled?c.main:c.soft+'32');
    }
    g.restore();
    text(g,i?'对手':'我',x+(i?48:-48),50,26,c.soft,750);
    text(g,s.score[j],x+(i?-44:44),48,54,'#fff',860);
  }
  const n=Math.max(0,Math.ceil(rem)),str=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  text(g,str,360,39,43,rem<=15?'#ffca67':'#f4f8ff',820);
  text(g,s.overtime?'金球加时':'先得 7 分',360,82,21,'#98aed2',600);
}
function draw(g,s,fx){
  g.save();cachedRink(g,fx);
  g.lineCap='round';g.lineJoin='round';
  const {seat:i,now:t,mem:m}=fx,prior=fx.prev,k=clamp(fx.alpha??1,0,1),dt=clamp(fx.dt||.016,.001,.06);
  const [seq,type,bx,by,id]=s.fx;
  const score=type==='goal'||type==='bank';
  if(seq!==m.seq){
    if(m.seq!=null&&seq){
      if(score){fx.sound(id===i?'good':'bad');fx.buzz(id===i?38:18);}
      else if(type==='hit'){fx.sound('hit');if(id===i)fx.buzz(11);}
      else if(type==='serve')fx.sound('shoot');
      else fx.sound('bounce');
      m.impact={x:bx,y:mirror(by,i),t,self:id===i,score};
    }
    m.seq=seq;
  }
  const f=m.impact,age=f?t-f.t:10;
  hud(g,s,fx,(s.overtime?LIMIT+EXTRA:LIMIT)-s.time);
  if(!fx.reduceMotion&&f&&age<(f.score?.78:.34)){
    const frac=age/(f.score?.78:.34),len=f.score?180:75;
    g.save();g.globalAlpha=1-frac;
    ring(g,f.x,f.y,18+frac*len,'#fff3b9',3);
    for(let n=0;n<(f.score?24:10);n++){
      const a=n*2.4,r=len*(.5+noise(n+31)*.9)*frac+8;
      const point=u=>[f.x+Math.cos(a)*u,f.y+Math.sin(a)*u];
      path(g,[point(r),point(r+13)],n%2?'#ffd635':'#fff',4);
    }g.restore();
  }
  const mix=(old,v)=>old==null?v:old+(v-old)*k;
  const p=s.p,pp=prior?.p,freeze=s.wait>0;
  let x=freeze?p.x:mix(pp?.x,p.x),y=mirror(freeze?p.y:mix(pp?.y,p.y),i);
  // Project at most two ticks on an uninterrupted segment. A server event
  // (bounce, tap, goal) discards projection and pins the puck to its new path.
  if(!freeze&&prior?.fx[0]===seq){
    const ahead=clamp((fx.age||0)+(fx.rtt||0)*.5+(1-k)/30,0,.065);
    x=clamp(x+p.vx*ahead,L+BALL,R-BALL);
    y=clamp(y+p.vy*(i?-1:1)*ahead,T+BALL,B-BALL);
  }
  if(!m.trail||freeze)m.trail=[];
  if(!fx.reduceMotion&&!freeze){
    m.trail.push([x,y,t]);
    m.trail=m.trail.filter(a=>a[2]>t-.132).slice(-22);
    for(let n=1;n<m.trail.length;n++){
      const frac=n/m.trail.length;
      path(g,[m.trail[n-1],m.trail[n]],'rgba(255,175,29,'+(.5*frac)+')',33*frac);
    }
  }
  for(let j=0;j<2;j++){
    const a=s.m[j],old=prior?.m[j],own=i===j;
    let u=mix(old?.x,a.x),v=mix(old?.y,a.y),vx=a.vx,vy=a.vy;
    if(own){
      const target=m.target&&t-m.touched<clamp((fx.rtt||0)+.12,.2,.65)?m.target:{x:a.tx,y:a.ty};
      if(!m.hand)m.hand={x:a.x,y:a.y};
      if(m.grab!=null&&m.target&&!fx.reduceMotion&&Math.hypot(m.hand.x-target.x,m.hand.y-target.y)>38){
        ring(g,target.x,mirror(target.y,i),PAD,team[j].main+'83',2);
      }
      move(m.hand,target.x,target.y,dt);
      u=m.hand.x;v=m.hand.y;vx=m.hand.vx;vy=m.hand.vy;
      if(!m.used&&s.time<4&&!fx.reduceMotion){
        const f=t-Math.floor(t);
        g.save();g.globalAlpha=1-f;
        ring(g,u,mirror(v,i),54+f*21,team[j].main,2.5);g.restore();
      }
    }
    paddle(g,u,mirror(v,i),team[j],own,vx,i?-vy:vy);
    if(own&&!m.used&&s.time<3.2&&!score){
      text(g,'拖动击球',u,mirror(v,i)-76,23,team[j].soft,650);
    }
  }
  glow(g,x,y,56,'#ff9d007d');
  ring(g,x,y+5,BALL+1,'#492000');ring(g,x,y,BALL+1,'#fff2bb');
  ring(g,x,y,BALL-1,grad(g,x,y-BALL,x,y+BALL,['#fff78a','#ffbd24','#ff760b']));
  ring(g,x,y,13,'#ad4c0a',2);ring(g,x,y,10,'#ffdc52');
  ring(g,x,y,BALL-4,'#ffffdd',2,PI,PI*1.56);
  if(freeze){
    ring(g,360,M,37,'#ffdf73',3,-PI/2,-PI/2+TAU*s.wait/(score?1.4:.85));
    if(score){
      const c=team[id];
      box(g,206,M-135,308,66,24,'#071126ee');box(g,206,M-135,308,66,24,c.main+'a0',2);
      text(g,(id===i?'我方':'对手')+(type==='bank'?'折射进球':'进球')+'  +1',360,M-102,33,c.soft,800);
    }
  }else if(s.rally>=3){
    text(g,'连击 '+s.rally,360,M+67,23,'#afc7f2',650);
  }
  g.restore();
}
export default{
  id:'hockey',name:'气垫冰球',tagline:'沿墙折射，打穿对方球门',genre:'竞技',coop:false,
  duration:'1–2 分钟',accent:'#18dafe',
  rules:['你的球拍始终在下方，把金色冰球打进上方球门。','在下半场按住拖动球拍，快速挥击能加速冰球，擦边击球能让它转弯。','每球得 1 分，先得 7 分或两分钟后领先即胜。平局加时 20 秒，先进球者胜。'],
  hint:'拖动下方球拍击球，瞄准上方发光球门',
  create,input,step,bot,touch,draw,view:s=>s
};
