// 星海双声部 · Shared stage with two independent, complementary instruments.
import {songs,chart,RUN_IN,lengthOf,preview,audition,stopPreview,perform,brush,release,schedule} from './beat/band.js';
import {landscape,weather} from './beat/art.js';

const GOOD=.210,PERFECT=.098,GRACE=.27,REST=.106,PICK=32;
const TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
function create(seed){
  return {
    seed:seed>>>0,id:-1,sheet:null,t:0,left:PICK,picks:[-1,-1],locked:[false,false],one:[false,false],
    recommend:(seed>>>0)%songs.length,duets:0,duetTime:-10,result:null,
    score:[0,0],p:[0,1].map(()=>({
      next:0,combo:0,best:0,perfect:0,event:0,last:-10,grade:0,index:-1,held:-1,long:0
    })),
    syncHits:[],lastTap:[-1,-1],botPlan:[null,null]
  };
}
function start(s){
  const choices=s.picks.filter(i=>i>=0);
  // Vote resolution never depends on the order in which packets arrived.
  const draw=(Math.imul(s.seed,1664525)+1013904223)>>>31;
  const song=choices.length===2?choices[draw]:choices[0]??s.recommend;
  s.id=song+songs.length*((s.seed>>>6)%4);
  s.sheet=chart(s.id);s.left=0;s.t=0;
}
function choose(s,i,a){
  if(int(a.song,0,songs.length-1)){
    s.picks[i]=a.song;s.locked[i]=false;
  }else if(typeof a.one==='boolean'&&!s.locked[i]){
    s.one[i]=a.one;
  }else if(typeof a.ready==='boolean'){
    if(a.ready&&s.picks[i]===-1)s.picks[i]=s.picks[i^1]>=0?s.picks[i^1]:s.recommend;
    s.locked[i]=a.ready;
    if(s.locked[0]&&s.locked[1])start(s);
  }
}
function grade(s,i,index,value){
  const p=s.p[i];
  p.event++;p.last=s.t;p.grade=value;p.index=index;
  if(index>=0)p.next=index+1;
  if(!value){p.combo=0;return}
  const n=s.sheet.tracks[i][index];
  if(value===2)p.perfect++;
  if(n.sustain)p.held=index;
  p.combo++;p.best=Math.max(p.combo,p.best);
  s.score[i]++;
  if(n.sync){
    s.syncHits[n.slot]=(s.syncHits[n.slot]||0)+1;
    if(s.syncHits[n.slot]===2){s.duets++;s.duetTime=s.t;}
  }
}
function gradeOf(n,lane,t,one){
  return n.lane!==lane&&!one?0:Math.abs(t-n.t)<=PERFECT?2:1;
}
function near(track,start,t,lane,one){
  let best=Infinity,index=-1;
  for(let k=start;k<track.length&&track[k].t<=t+GOOD;k++){
    const n=track[k],error=Math.abs(n.t-t);
    if(error>GOOD)continue;
    const cost=error+(!one&&n.lane!==lane?.061:0);
    if(cost<best){best=cost;index=k}
  }
  return index;
}
function input(s,i,a){
  if(!int(i,0,1)||s.result||!a||typeof a!=='object'||Array.isArray(a))return;
  if(s.id<0){choose(s,i,a);return;}
  if(!int(a.at,0,120000))return;
  const t=a.at/1000;
  if(t>s.t+.116||t<s.t-GRACE)return;
  const track=s.sheet.tracks[i],p=s.p[i];
  if('hold' in a){
    if(p.held<0||a.hold!==p.held||'lane' in a)return;
    const n=track[p.held],dt=t-n.t-n.sustain;
    if(dt<-.067||dt>.39)return;
    p.held=-1;p.long++;s.score[i]++;
    return;
  }
  if(!int(a.lane,0,1)||t-s.lastTap[i]<REST||p.next>=track.length)return;
  s.lastTap[i]=t;
  const k=near(track,p.next,t,a.lane,s.one[i]);
  if(k<0){if(p.combo)grade(s,i,-1,0);return;}
  if(k>p.next)p.combo=0;
  grade(s,i,k,gradeOf(track[k],a.lane,t,s.one[i]));
}
function step(s,dt){
  if(s.result)return;
  if(s.id<0){
    s.left-=dt;
    if(s.left<=1e-6)start(s);
    return;
  }
  s.t=Math.min(s.sheet.end,s.t+dt);
  for(const i of [0,1]){
    const p=s.p[i],track=s.sheet.tracks[i];
    if(p.held>=0&&s.t>track[p.held].t+track[p.held].sustain+.39+GRACE)p.held=-1;
    if(p.next<track.length&&s.t>track[p.next].t+GOOD+GRACE)grade(s,i,p.next,0);
  }
  if(s.t>=s.sheet.end){
    const total=s.score[0]+s.score[1]+s.duets;
    s.result={winner:total>=s.sheet.target?'both':'loss',score:s.score.slice(),
      text:'合奏 '+total+' / '+s.sheet.target+' · 合拍 '+s.duets+' 次'};
  }
}
function view(s){
  const {id,t,score,p,duets,duetTime,result,left,recommend}=s;
  const one=s.one.slice();
  if(id<0)return {id,t,left,recommend,picks:s.picks.slice(),locked:s.locked.slice(),one,result};
  return {id,t,one,score:score.slice(),p:p.map(v=>({...v})),duets,duetTime,result};
}
function bot(s,i){
  if(s.result||!int(i,0,1))return;
  if(s.id<0){
    const other=s.picks[1-i];
    if(other>=0&&other!==s.picks[i])return {song:other};
    if(s.locked[i])return;
    if(s.picks[i]<0&&s.left<PICK-5)return {song:s.recommend};
    if(s.picks[i]>=0&&(s.locked[1-i]||s.left<PICK-7))return {ready:true};
    return;
  }
  const p=s.p[i],track=s.sheet.tracks[i],k=p.next,n=track[k];
  if(p.held>=0){
    const hold=track[p.held];
    if(s.t>=hold.t+hold.sustain)return {hold:p.held,at:Math.round(s.t*1000)};
  }
  if(!n)return;
  let plan=s.botPlan[i];
  if(!plan||plan.k!==k){
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    plan=s.botPlan[i]={k,at:n.t+((s.seed&65535)/65535-.55)*.184,miss:(s.seed>>>16)<3640};
  }
  if(plan.miss||s.t<plan.at)return;
  return {lane:n.lane,at:Math.round(s.t*1000)};
}

// Audio, rendering and taps all use the same smoothed estimate of chart time.
// HAL output latency affects only the look-ahead; it never delays a local tap.
function readClock(s,fx){
  const m=fx.mem,dt=fx.now-(m.stamp??-10);
  const desired=s.t+clamp(fx.age||0,0,.22)+clamp((fx.rtt||0)*.5,0,.221);
  const prediction=(m.play??desired)+Math.max(0,dt),error=desired-prediction;
  if(dt<-.05||dt>.26||Math.abs(error)>.18)m.play=desired;
  else m.play=prediction+clamp(error,-Math.max(0,dt)*.115,Math.max(0,dt)*.115);
  m.stamp=fx.now;
  return m.play;
}
function ready(s,fx){
  const m=fx.mem;
  if(!m.sheet||m.id!==s.id){
    stopPreview(fx);
    m.covers=null;m.sky=null;m.sheet=chart(s.id);m.id=s.id;m.cursor=0;
    m.up=[-10,-10];m.known=[s.p[0].event,s.p[1].event];
    m.local=-1;m.down=-10;m.anim=[-10,-10];m.event=null;
    m.spark=-10;m.lastDuet=s.duets;m.stamp=-10;
    m.hold=null;m.long=s.p[fx.seat].long;m.longAt=-10;
    m.bonus=-10;m.lastCombo=0;
  }
  return m;
}
function playHold(s,fx,t,ending=false){
  const m=fx.mem,h=m.hold;
  if(!h||h.sent)return;
  const diff=t-h.end;
  if(diff>.39){m.hold=null;return}
  if(diff>=(ending?-.057:0)){
    h.sent=true;release(fx);fx.buzz(6);
    return {hold:h.k,at:Math.round(t*1000)};
  }
}
function pulse(s,fx){
  if(s?.id>=0&&!s.result&&fx.mem.hold)return playHold(s,fx,readClock(s,fx));
}
function touch(s,e,fx){
  if(!s||s.result||!e)return;
  const m=fx.mem;
  if(e.type==='cancel'||e.type==='up'){
    if(m.hold&&m.hold.pointer===e.id){
      const claim=e.type==='up'&&playHold(s,fx,readClock(s,fx),true);
      m.hold=null;
      return claim||undefined;
    }
    return;
  }
  if(e.type!=='down'||!Number.isFinite(e.x)||!Number.isFinite(e.y)||
    e.x<0||e.x>720||e.y<0||e.y>1000)return;
  if(s.id<0)return voteTouch(s,e,fx);
  if(e.y<202)return;
  ready(s,fx);
  const i=fx.seat,track=m.sheet.tracks[i],t=readClock(s,fx);
  if(t-m.down<REST+.001)return;
  const lane=e.x<360?0:1;
  m.down=t;
  const k=near(track,Math.max(s.p[i].next,m.local+1),t,lane,s.one[i]);
  if(k>=0){
    const n=track[k],value=gradeOf(n,lane,t,s.one[i]);
    m.up[s.one[i]?n.lane:lane]=fx.now;
    m.local=k;
    m.event={when:fx.now,grade:value,lane,index:k,late:t>n.t};
    if(value){
      m.anim[n.lane]=fx.now;perform(fx,n,i);fx.buzz(8);
      if(n.sustain)m.hold={k,pointer:e.id,pitch:n.pitch,end:n.t+n.sustain,span:n.sustain,lane:n.lane,sent:false};
    }else fx.buzz(13);
  }else{
    m.up[lane]=fx.now;
    brush(fx);
  }
  return {lane,at:Math.round(t*1000)};
}
function updates(s,fx){
  const i=fx.seat,m=fx.mem,p=s.p[i];
  for(let who=0;who<2;who++){
    const a=s.p[who];
    if(m.known[who]===a.event)continue;
    m.known[who]=a.event;
    if(who!==i){
      if(a.grade>0&&a.index>=0)perform(fx,m.sheet.tracks[who][a.index],who,true);
    }else if(a.index>=m.local&&(a.index!==m.local||a.grade!==m.event?.grade)){
      m.event={when:fx.now,grade:a.grade,index:a.index};
    }
  }
  if(m.lastDuet!==s.duets){m.lastDuet=s.duets;m.spark=fx.now;}
  if(m.long!==p.long){m.long=p.long;m.longAt=fx.now;}
  if(m.lastCombo!==p.combo){m.lastCombo=p.combo;if(p.combo>0&&p.combo%10===0)m.bonus=fx.now;}
}

// The stage is rendered at 720 × 1000. The two tracks converge at the constellation.
const white='#fffaff', muted='#d8d5ff';
const cyan='#5bf7fc', rose='#ff79c3', gold='#ffe18b';
const light=[cyan,rose], dark=['#0b698d','#9d347f'];
const floor=791, horizon=294, distance=floor-horizon;
const LEAD=1.96;
function text(g,v,x,y,size,c=white,b=700,align='center') {
  g.fillStyle=c;g.textBaseline='middle';g.textAlign=align;
  g.font=b+' '+size+'px system-ui, sans-serif';
  g.fillText(v,x,y);
}
function shape(g,p,c,edge,lw=2) {
  if(c){g.fillStyle=c;g.fill(p);}
  if(edge){g.strokeStyle=edge;g.lineWidth=lw;g.stroke(p);}
}
function oval(g,x,y,w,h,c,edge,lw=2,r=0) {
  const p=new Path2D();p.ellipse(x,y,Math.max(w,.01),Math.max(h,.01),r,0,TAU);
  shape(g,p,c,edge,lw);
}
function box(g,x,y,w,h,r,c,edge,lw=2){
  const p=new Path2D();p.roundRect(x,y,w,h,r);shape(g,p,c,edge,lw);
}
function path(g,d,c,edge,lw=2){shape(g,new Path2D(d),c,edge,lw);}
function grad(g,y,z,...colors){
  const b=g.createLinearGradient(0,y,0,z);
  colors.forEach((c,i)=>b.addColorStop(i/(colors.length-1),c));
  return b;
}
function halo(g,x,y,r,c) {
  const b=g.createRadialGradient(x,y,0,x,y,r);
  b.addColorStop(0,c);b.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=b;g.fillRect(x-r,y-r,2*r,2*r);
}
function spark(g,x,y,r,c,a=0) {
  g.save();g.translate(x,y);g.rotate(a);g.scale(r,r);
  path(g,'M0 -1 Q.08 -.08 .8 0 Q.08 .08 0 1 Q-.08 .08 -.8 0 Q-.08 -.08 0 -1',c);
  g.restore();
}
function symbol(g,x,y,r,lane,c) {
  g.save();g.translate(x,y);g.scale(r/24,r/24);
  if(!lane) {
    path(g,'M0 -24 Q2 -24 9 -10 L23 -8 Q26 -7 23 -4 L13 6 L16 21 Q16 24 12 22 L0 15 L-12 22 Q-16 24 -16 21 L-13 6 L-23 -4 Q-26 -7 -23 -8 L-9 -10 Q-2 -24 0 -24',c);
  }else{
    path(g,'M8 -23 C-9 -29 -25 -12 -22 6 C-19 27 14 31 23 7 C7 19 -14 -6 8 -23',c);
    spark(g,13,-8,10,c,.19);
  }
  g.restore();
}


// Cover sleeves and concert share one drawing, with a different crop. Only the
// six small rasters remain in memory until voting ends.
const coverX=i=>24+i%2*344,coverY=i=>130+Math.floor(i/2)*218;
function covers(m){
  if(m.covers||typeof document==='undefined')return;
  m.covers=songs.map((_,id)=>{
    const canvas=document.createElement('canvas');canvas.width=328;canvas.height=202;
    const g=canvas.getContext('2d');
    if(g){g.scale(328/720,328/720);g.translate(0,-116);landscape(g,id);}
    return canvas;
  });
}
function voteTouch(s,e,fx){
  const {x,y}=e,i=fx.seat,m=fx.mem;
  for(let k=0;k<songs.length;k++){
    if(x>=coverX(k)&&x<=coverX(k)+328&&y>=coverY(k)&&y<=coverY(k)+202){
      if(m.touched!=null&&fx.now-m.touched<.127)return;
      m.touched=fx.now;m.choice=k;
      preview(fx,k);fx.buzz(7);
      return {song:k};
    }
  }
  if(y<867||y>975)return;
  if(x>=24&&x<=285&&!s.locked[i]){
    fx.buzz(7);fx.sound('tick');return {one:!s.one[i]};
  }
  if(x>=303&&x<=696){
    fx.buzz(10);fx.sound(s.locked[i]?'tap':'ready');
    return {ready:!s.locked[i]};
  }
}
function card(g,s,fx,k,previewing){
  const i=fx.seat,m=fx.mem,track=songs[k];
  const mine=(fx.now-m.touched<.25?m.choice:s.picks[i])===k,friend=s.picks[1-i]===k,both=mine&&friend;
  const c=both?gold:mine?light[i]:friend?light[i^1]:null;
  const x=coverX(k),y=coverY(k);
  g.save();g.translate(x,y);
  box(g,0,7,328,202,24,'#0709209f');
  const panel=new Path2D();panel.roundRect(0,0,328,202,24);
  g.save();g.clip(panel);
  if(m.covers)g.drawImage(m.covers[k],0,0);
  else {g.save();g.scale(328/720,328/720);g.translate(0,-116);landscape(g,k);g.restore()}
  g.fillStyle=grad(g,75,202,'#09082200','#0f0d2797','#100e29f7');
  g.fillRect(0,75,328,127);
  g.restore();
  shape(g,panel,null,c||'#ecefff46',c?4.5:1.7);
  if(c){
    const pick=both?'都选了':mine?'我选的':'队友选';
    box(g,13,13,95,37,18,c);
    text(g,pick,60,31,21,'#171338',850);
  }
  oval(g,289,38,24,24,'#120e357a','#ffffffbd',1.8);
  if(previewing){
    for(let j=0;j<4;j++){
      const h=fx.reduceMotion?[12,22,14,19][j]:9+17*Math.abs(Math.sin(6*fx.now+j));
      box(g,277+7*j,38-h*.5,4.5,h,2,white);
    }
  }else path(g,'M284 28 L299 38 L284 48Z',white);
  text(g,track.title,19,139,32,white,830,'left');
  const secs=Math.ceil(lengthOf(track));
  text(g,Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'),308,142,22,'#fcf8ff',680,'right');
  const level=['轻松','律动','挑战'][track.level];
  const hue=['#9ef6d6','#a5dcff','#ffc295'][track.level];
  text(g,level,20,177,21,hue,760,'left');
  text(g,track.bpm+' BPM',307,177,20,'#e8e8ff',660,'right');
  text(g,track.style,133,177,20,'#ebedff',650);
  g.restore();
}
function selectStage(g,s,fx){
  const i=fx.seat,m=fx.mem;
  covers(m);
  const previewing=audition(fx);
  g.fillStyle=grad(g,0,1000,'#121535','#231b46','#121334');g.fillRect(0,0,720,1000);
  halo(g,596,146,360,'#8050ff4d');halo(g,47,742,320,'#1dd4ef26');
  for(let j=0;j<78;j++)oval(g,(j*283)%711+4,(j*199)%997,1.3,1.3,'#ecd8ff69');
  g.lineCap='round';g.lineJoin='round';
  spark(g,54,50,30,gold,.18);spark(g,81,28,13,white);spark(g,83,66,8,rose);
  text(g,'星海音乐会',105,51,41,white,860,'left');
  text(g,'点封面试听，选曲不同就随机抽取一票',29,101,23,muted,600,'left');
  box(g,497,24,199,54,26,'#17153caa','#b9affe58',1.6);
  text(g,'自动开演',516,51,21,muted,650,'left');
  text(g,Math.max(1,Math.ceil(s.left))+' s',679,50,26,s.left<7?gold:white,790,'right');
  for(let k=0;k<songs.length;k++)card(g,s,fx,k,k===previewing);
  for(let a=0;a<2;a++){
    const who=i^a,x=31+a*345,c=light[who];
    symbol(g,x+16,819,14,who,c);
    text(g,a?'队友':'我',x+43,819,23,c,720,'left');
    text(g,s.picks[who]<0?'选曲中':songs[s.picks[who]].title,x+105,819,24,white,700,'left');
    if(s.locked[who]){
      oval(g,x+286,819,16,16,c);
      lineCheck(g,x+286,819,'#151637');
    }
  }
  const one=s.one[i],locked=s.locked[i];
  g.save();if(locked)g.globalAlpha=.65;
  box(g,24,867,261,108,25,'#252448',one?cyan:'#868bad82',2);
  text(g,'单键模式',44,899,25,one?cyan:white,760,'left');
  text(g,one?'任意一侧都能演奏':'星星点左，月亮点右',44,943,21,muted,600,'left');
  box(g,192,883,68,34,17,one?cyan:'#666887');
  oval(g,one?242:210,900,13,13,one?'#184465':white);
  g.restore();
  box(g,303,874,393,101,25,locked?'#332f62':'#4772a0');
  box(g,303,867,393,101,25,locked?'#514884':grad(g,866,966,'#a4fbfc','#62e2f4'),locked?'#8c89ca':'#d0ffff',2);
  if(!locked){
    symbol(g,396,917,16,0,'#24456a');
    text(g,'准备开演',517,916,35,'#132849',860);
  }else text(g,'已就绪 · 点此取消',499,917,30,white,820);
}
function lineCheck(g,x,y,c){
  g.save();g.translate(x,y);path(g,'M-7 0 L-2 5 L8 -6',null,c,4);g.restore();
}

function paintSky(g,id) {
  landscape(g,id);
  g.fillStyle=grad(g,0,289,'#0b0c2be9','#101133f1','#100c2ecf','#14163700');
  g.fillRect(0,0,720,289);

  // Track surfaces, rendered once per movement.
  for(let l=0;l<2;l++){
    const c=light[l];
    const left0=trackX(l,0)-42,right0=trackX(l,0)+42;
    const left1=trackX(l,1)-130,right1=trackX(l,1)+130;
    const polygon=new Path2D();
    polygon.moveTo(left0,horizon);polygon.lineTo(right0,horizon);
    polygon.lineTo(right1,floor+12);polygon.lineTo(left1,floor+12);polygon.closePath();
    shape(g,polygon,grad(g,horizon,floor,'#170f39b3','#120e35ed',l?'#3b1842':'#10324f'));
    const beam=new Path2D();
    beam.moveTo(left0,horizon);beam.lineTo(left1,floor);
    beam.moveTo(right0,horizon);beam.lineTo(right1,floor);
    shape(g,beam,null,c+'16',13);
    shape(g,beam,null,grad(g,horizon,floor,c+'12',c+'88',c+'ba'),2.5);
    const midline=new Path2D();
    midline.moveTo(trackX(l,0),horizon);midline.lineTo(trackX(l,1),floor);
    shape(g,midline,null,c+'18',2);
  }
}

function sky(g,m,id,t,still) {
  if(!m.sky&&typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1000;
    const ctx=canvas.getContext('2d');
    if(ctx){paintSky(ctx,id);m.sky=canvas}
  }
  if(m.sky)g.drawImage(m.sky,0,0);
  else paintSky(g,id);
  if(!still)weather(g,id,t);
}

function trackX(l,p){return 360+(l?1:-1)*(69+106*p);}
function stage(g,t,beat,pulse,still) {
  if(!still) {
    for(let k=0;k<4;k++) {
      const a=(t*.125+k*.251)%1;
      const x=40+k*178+a*86;
      const y=602-a*356;
      spark(g,x,y,6*Math.sin(a*Math.PI),k%2?'#f2deffbb':'#b9fffab0');
    }
  }
  // Waveform over the horizon
  for(let j=-19;j<=19;j++) {
    const x=360+j*8;
    const h=(1.3+.9*Math.cos(j*1.33+(still?0:t*6)))*(1.05+Math.cos(j*.49+(still?0:t*3)))*(5+7*pulse)+3;
    box(g,x-2,289-h,4,h,2,j<0?'#9bf9ffac':'#ffade6be');
  }
  halo(g,360,horizon,88+pulse*37,'#e2d9ff53');
  oval(g,360,horizon,162,3.6,'#e8deff7a');
  for(let l=0;l<2;l++) {
    for(let k=0;k<5;k++) {
      const pos=1-(k-(t/beat%1))*beat/LEAD;
      if(pos<0||pos>1)continue;
      const p=progress(pos);
      const x=trackX(l,p);
      box(g,x-40-p*84,horizon+distance*p,80+168*p,2+p*2,2,light[l]+'20');
    }
  }
}
function progress(q){return q*(.72+.28*q);}
function ribbon(g,l,p,q){
  const tail=progress(clamp(q)),x=trackX(l,p),y=horizon+distance*p;
  const u=trackX(l,tail),v=horizon+distance*tail;
  const tailPath=new Path2D();tailPath.moveTo(x,y);tailPath.lineTo(u,v);
  shape(g,tailPath,null,'#110f32b0',27);
  shape(g,tailPath,null,gold,21);
  shape(g,tailPath,null,light[l],14);
  shape(g,tailPath,null,'#fff7e2',5);
  if(q>=0){
    oval(g,u,v,18,16,'#452b56',gold,3);
    g.save();g.translate(u,v);
    path(g,'M0 -10 L9 0 L0 10 L-9 0Z',gold);
    g.restore();
  }
}
function link(g,fx){
  const age=(fx.now-fx.mem.spark)/.49;
  if(age<0||age>=1||fx.reduceMotion)return;
  const arc=new Path2D();
  arc.moveTo(185,floor);arc.quadraticCurveTo(360,floor-97,535,floor);
  g.save();g.globalAlpha=(1-age)*.82;
  shape(g,arc,null,'#f5b95e46',16);
  shape(g,arc,null,gold,3.8);
  const p=clamp(age*2);
  for(const sign of [-1,1]){
    const x=360+sign*175*(1-p),y=floor-97*p*(1-.5*p);
    halo(g,x,y,39,'#ffec8394');spark(g,x,y,17+7*p,gold);
  }
  g.restore();
}
function comet(g,l,p,together) {
  const x=trackX(l,p),y=horizon+distance*p;
  const c=light[l],radius=20+25*p;
  const dir=l?1:-1;
  g.save();g.translate(x,y);
  const tail=new Path2D();
  tail.moveTo(-radius*.9,0);tail.lineTo(-dir*16,-83);tail.lineTo(radius*.9,0);tail.closePath();
  shape(g,tail,grad(g,-119,4,c+'00',c+'25',c+'91'));
  halo(g,0,0,radius*1.75,c+'68');
  oval(g,0,3,radius*1.04,radius*.86,dark[l]);
  oval(g,0,0,radius,radius*.85,grad(g,-radius,radius,white,c,l?'#f642a2':'#19aada'),white,2.6);
  oval(g,0,-radius*.51,radius*.58,radius*.21,'#ffffff55');
  symbol(g,0,0,radius*.57,l,dark[l]);
  if(together) {
    oval(g,radius*.85,-radius*.58,radius*.35,radius*.35,'#633649',gold,1.6);
    spark(g,radius*.85,-radius*.58,radius*.31,gold);
    spark(g,-radius*.95,radius*.4,radius*.22,gold);
  }
  g.restore();
}
function pad(g,l,fx,pulse,one) {
  const m=fx.mem,c=light[l],x=trackX(l,1);
  const down=1-clamp((fx.now-m.up[l])/.15);
  const hit=1-clamp((fx.now-m.anim[l])/.42);
  g.save();g.translate(x,floor+(fx.reduceMotion?0:4*down));
  halo(g,0,10,169,c+(hit>.01?'5d':'2d'));
  // Translucent pedestal
  oval(g,0,27,132,81,'#090a2b',c+'77',2);
  oval(g,0,17,132,77,dark[l],c+'5c',3);
  oval(g,0,8,131,76,grad(g,-60,80,l?'#533263':'#205379','#15183c'),c,3);
  oval(g,0,5,113,65,'#100c29',c+'60',2);
  oval(g,0,0,85+5*pulse,69+3*pulse,null,c+'72',4);
  oval(g,0,0,68,56,down>.12||hit>.6?c:dark[l],c,5);
  symbol(g,0,0,31,l,(down>.12||hit>.6)?dark[l]:c);
  if(hit>0&&!fx.reduceMotion) {
    g.globalAlpha=hit;
    oval(g,0,0,88+(1-hit)*66,72+(1-hit)*48,null,white,5*hit);
    for(let k=0;k<12;k++) {
      const a=k*TAU/12, r=76+(1-hit)*(67+k%3*14);
      spark(g,Math.cos(a)*r,Math.sin(a)*r*.8-28*(1-hit),hit*(9+k%3*2),k%3===0?white:c,a);
    }
    g.globalAlpha=1;
  }
  text(g,one?(l?'月亮':'星星'):(l?'右拍':'左拍'),0,146,31,c,800);
  for(const sign of [-1,1]){
    const px=sign*69;
    box(g,px-13,146,26,3,2,c+'87');
    oval(g,px+sign*24,147,3,3,c);
  }
  g.restore();
}
function artist(g,x,y,i,bump,wink) {
  const c=light[i];
  g.save();g.translate(x,y-bump*3);g.scale(.94+bump*.04,.94+bump*.04);
  halo(g,0,0,65,c+'35');
  oval(g,0,4,45,43,'#0c1237',c+'69',3);
  if(i) {
    for(const a of [-1,1]){
      oval(g,17*a,-27,10,23,c,null,0,a*.27);
      oval(g,17*a,-27,5,15,'#b44c9b',null,0,a*.27);
    }
  } else {
    path(g,'M-35 -10 L-31 -38 Q-29 -43 -23 -39 L-5 -21 L5 -21 L23 -39 Q29 -43 31 -38 L35 -10Z',c);
    path(g,'M-29 -15 L-27 -32 L-10 -17 L10 -17 L27 -32 L29 -15Z','#417bb8');
  }
  oval(g,0,5,38,34,grad(g,-29,40,white,c,dark[i]));
  oval(g,0,6,31,23,'#101536');
  for(const a of [-1,1]){
    if(wink) {
      path(g,a<0?'M-18 6 Q-13 -3 -8 6':'M8 6 Q13 -3 18 6',null,c,4);
    } else {
      oval(g,13*a,4,4,7,c);
      oval(g,13*a,1,1.6,2,white);
    }
    oval(g,21*a,12,5,2,'#ed8aa2');
    box(g,40*a-7,-6,14,27,6,'#4b4084',c,2);
    box(g,40*a-2,1,4,13,2,c);
  }
  path(g,'M-5 13 Q0 18 5 13',null,c,2.6);
  g.restore();
}
function hud(g,s,fx,phase,t) {
  const m=fx.mem,{sheet}=m,i=fx.seat;
  const total=s.score[0]+s.score[1]+s.duets;
  const won=total>=sheet.target;
  for(const side of [0,1]) {
    const who=side^i;
    const x=side?651:69,tx=side?550:170;
    const p=s.p[who];
    const bump=p.grade&&!fx.reduceMotion?1-clamp((t-p.last)/.28):0;
    artist(g,x,71,who,bump,bump>.28);
    text(g,(side?'队友':'我')+' · '+(who?'月琴':'星铃'),tx,49,20,light[who],700);
    text(g,s.score[who],tx,88,43,white,800);
  }
  text(g,won?'合奏达标':'合奏能量',360,32,23,won?gold:muted);
  text(g,total+' / '+sheet.target,360,73,34,won?gold:white,800);
  box(g,238,101,244,12,6,'#514675');
  const fill=g.createLinearGradient(238,0,482,0);
  fill.addColorStop(0,cyan);fill.addColorStop(.5,'#f5d4ff');fill.addColorStop(1,rose);
  const length=244*clamp(total/sheet.target);
  if(length>.1)box(g,238,101,length,12,6,won?gold:fill);
  const current=clamp(654*t/sheet.end,0,654);
  box(g,33,139,654,3,2,'#d3c5ff40');
  box(g,33,139,current+.01,3,2,'#ebe0ffcd');
  for(let k=1;k<4;k++)oval(g,33+654*(4+k*32)*sheet.beat/sheet.end,140,3.9,3.9,'#ebd7ffc4');
  oval(g,33+current,140,5,5,white);
  text(g,sheet.song.title,37,175,25,white,700,'left');
  text(g,['序曲','回声','交织','终章'][phase]+'   ·   '+sheet.song.bpm+' BPM',360,175,23,muted,650);
  const sec=Math.max(0,Math.ceil(sheet.end-t));
  text(g,Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'),681,175,26,white,700,'right');
  const sparkTime=fx.now-m.spark;
  const flash=sparkTime<.48;
  const y=221-(flash&&!fx.reduceMotion?6*Math.sin(TAU*sparkTime):0);
  box(g,277,y-19,166,38,19,flash?'#6e4f39':'#19173a9e',flash?gold:'#e5bcfc55',1.5);
  spark(g,302,y,10,gold);
  text(g,'合拍 '+s.duets+' 次',371,y,22,flash?gold:white);
  if(flash&&!fx.reduceMotion){
    const a=clamp(sparkTime/.48);
    for(let k=0;k<10;k++){
      const ang=k*TAU/10;
      spark(g,360+Math.cos(ang)*(83+a*44),y+Math.sin(ang)*(20+a*29),8*(1-a),gold);
    }
  }
}
function indicators(g,s,fx,t) {
  const m=fx.mem,p=s.p[fx.seat];
  const tipEnd=m.sheet.beat*RUN_IN-.57;
  if(t<tipEnd) {
    g.save();g.globalAlpha=clamp((tipEnd-t)*6);
    box(g,183,484,354,143,31,'#141637e8','#d8d9ff8f',2);
    text(g,Math.max(1,Math.ceil(RUN_IN-t/m.sheet.beat)),360,529,56,gold,830);
    text(g,s.one[fx.seat]?'进圈时点任意一侧':'星星点左，月亮点右',360,591,27,white);
    g.restore();
    return;
  }
  if(p.combo>0){
    const fire=fx.now-m.bonus<.68;
    if(fire){halo(g,360,558,81,'#ffba5a57');spark(g,322,522,9,gold);spark(g,398,575,8,gold)}
    text(g,p.combo,360,554,p.combo>=100?40:52,fire?gold:white,850);
    text(g,'连击',360,600,23,muted);
  }
  if(m.event) {
    const a=clamp((fx.now-m.event.when)/.54);
    if(a<1) {
      const value=m.event.grade;
      const y=674-(fx.reduceMotion?0:18*a);
      g.save();g.globalAlpha=clamp((1-a)*3);
      text(g,value===2?'完美':value===0?'再来':m.event.late?'稍晚':'稍早',360,y,33,value===2?gold:value?cyan:'#ffafc3',850);
      g.restore();
    }
  }
}
function draw(g,s,fx) {
  if(s.id<0){selectStage(g,s,fx);return;}
  const m=ready(s,fx),{sheet}=m;
  const t=readClock(s,fx);
  schedule(fx,t);updates(s,fx);
  const phase=clamp(Math.floor((t/sheet.beat-4)/32),0,3);
  const pulse=fx.reduceMotion?0:Math.pow(1-(t/sheet.beat%1),3);
  g.lineJoin='round';g.lineCap='round';
  sky(g,m,s.id%songs.length,t,fx.reduceMotion);
  stage(g,t,sheet.beat,pulse,fx.reduceMotion);
  link(g,fx);
  for(let l=0;l<2;l++)pad(g,l,fx,pulse,s.one[fx.seat]);
  const hold=m.hold;
  if(hold&&!hold.sent&&t<hold.end){
    ribbon(g,hold.lane,1,1+(t-hold.end)/LEAD);
    const x=trackX(hold.lane,1),v=clamp(1-(hold.end-t)/hold.span);
    const arc=new Path2D();arc.ellipse(x,floor,84,65,0,-Math.PI*.5,TAU*v-Math.PI*.5);
    shape(g,arc,null,gold,8);
    box(g,x-49,floor+58,98,37,18,'#ffdf87');
    text(g,'按住',x,floor+76,23,'#322042',820);
  }
  const track=sheet.tracks[fx.seat];
  const begin=Math.max(s.p[fx.seat].next,m.local+1);
  let last=begin;
  while(last<track.length&&track[last].t<t+LEAD)last++;
  for(let k=last-1;k>=begin;k--){
    const n=track[k];
    if(t>n.t+GOOD)continue;
    const q=1+(t-n.t)/LEAD;
    const p=q>1?1+(q-1)*.72:progress(q);
    g.save();
    g.globalAlpha=clamp(q*8)*clamp((n.t+GOOD-t)*12);
    if(n.sustain)ribbon(g,n.lane,p,q-n.sustain/LEAD);
    comet(g,n.lane,p,n.sync);
    g.restore();
  }
  indicators(g,s,fx,t);
  hud(g,s,fx,phase,t);
  const bonus=fx.now-m.longAt<.68;
  text(g,bonus?'长音 +1':s.one[fx.seat]?'单键 · 任意侧点按':'长尾按住多得 1 点',360,970,21,bonus?gold:muted,720);
}

export default {
  id:'beat',name:'节奏合奏',tagline:'选一首喜欢的歌，一起奏响星海',genre:'音游',
  coop:true,accent:'#8d7cff',duration:'1–2 分钟',
  rules:[
    '点封面试听，两人分别选曲并准备。选曲不同就随机抽取一票，倒计时结束自动开演。',
    '只看自己的两条音轨。星星进圈点左边，月亮进圈点右边。单键模式点哪边都可以。',
    '命中得 1 点。长尾音符按住到尾端多得 1 点，带金星的音符两人都击中再得 1 点。',
    '两人分奏不同声部。合奏能量达到目标，一起通关。'
  ],
  hint:'星星点左，月亮点右，长尾按住加分',
  create,step,view,input,bot,touch,pulse,draw
};

