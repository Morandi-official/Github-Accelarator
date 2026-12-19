// 雾港海战 • The fleet layout, targeting history and soundings stay on the server.
const N=6, count=36, limit=270, turnTime=14, health=7;
const cells=Array.from({length:count},(_,i)=>i);
const xOf=k=>k%N, yOf=k=>Math.floor(k/N);
const near=(a,b)=>Math.abs(xOf(a)-xOf(b))+Math.abs(yOf(a)-yOf(b));
const crosses=cells.map(k=>cells.filter(q=>near(k,q)<=1));
const squares=cells.map(k=>cells.filter(q=>Math.max(Math.abs(xOf(k)-xOf(q)),Math.abs(yOf(k)-yOf(q)))<=1));
const shots=(m,k)=>m===2?crosses[k]:[k];
const loc=k=>'ABCDEF'[xOf(k)]+(1+yOf(k));
function random(s){
  let a=s.r=(s.r+0x6D2B79F5)>>>0;
  a=Math.imul(a^(a>>>15),a|1); a^=a+Math.imul(a^(a>>>7),a|61);
  return ((a^(a>>>14))>>>0)/4294967296;
}
const pick=(s,a)=>a[Math.floor(random(s)*a.length)];
const lines=[2,3].map(len=>cells.flatMap(k=>[1,N].map(d=>Array.from({length:len},(_,j)=>k+j*d))
    .filter(a=>a.at(-1)<count&&near(k,a.at(-1))===len-1)));
function deploy(s){
  const list=[];
  for(const len of [3,2,2]){
    // No edge contact between ships. A run of connected hits is unambiguous.
    const valid=lines[len-2].filter(a=>list.every(b=>a.every(k=>b.every(q=>near(k,q)>1))));
    list.push(pick(s,valid));
  }
  return list;
}
function create(seed){
  const s={r:seed>>>0, score:[0,0], moves:0, turn:0, time:0, left:turnTime, wait:0, seq:0, last:null, result:null,
    scans:[[],[]], barrage:[1,1], map:[Array(count).fill(0),Array(count).fill(0)], aiAt:1.85};
  s.fleet=[deploy(s),deploy(s)];
  s.turn=+(random(s)<.5);
  return s;
}
const wrecks=(s,i)=>s.fleet[1-i].filter(a=>a.every(k=>s.map[i][k]===2));
function end(s){
  const [a,b]=s.score;
  s.result={winner:a===b?'draw':a>b?0:1,text:Math.max(a,b)===health?'敌舰尽沉，制海权已定':a===b?'时间到，双方命中数相同':'时间到，命中更多的一方获胜',score:[a,b]};
}
function input(s,i,a){
  if(!a||s.result||s.wait>0||s.turn!==i||!Number.isInteger(a.k)||a.k<0||a.k>=count||
      !Number.isInteger(a.m)||a.m<0||a.m>2) return;
  const {k,m}=a, targets=s.map[i], enemy=s.fleet[1-i].flat(), log=s.scans[i];
  if(m===1){
    if(log.length>=2||log.some(item=>item[0]===k)||s.last?.m===1)return;
    const n=squares[k].filter(q=>enemy.includes(q)).length;
    log.push([k,n]);
    s.last={i,m,k,n};
    s.seq++;
    s.aiAt=turnTime-s.left+1.5;
    return;
  }
  if(m===2&&!s.barrage[i])return;
  const hits=shots(m,k).filter(q=>!targets[q]);
  if(!hits.length)return;
  if(m===2)s.barrage[i]=0;
  const before=wrecks(s,i).length;
  let n=0;
  for(const q of hits){
    targets[q]=enemy.includes(q)?2:1;
    n+=targets[q]===2?1:0;
  }
  s.score[i]+=n;
  s.moves++;
  s.seq++;
  s.last={i,m,k,n,hits,sunk:wrecks(s,i).length-before};
  s.turn=1-i;
  s.wait=1.05;
  s.left=turnTime;
  s.aiAt=1.6+random(s)*.95;
  if(s.score[i]===health)end(s);
}
function step(s,dt){
  if(s.result)return;
  s.time+=dt;
  if(s.time>=limit){end(s);return}
  if(s.wait>0){s.wait=Math.max(0,s.wait-dt);return}
  s.left-=dt;
  if(s.left<=0)input(s,s.turn,{m:0,k:pick(s,cells.filter(k=>!s.map[s.turn][k]))});
}
function view(s,i){
  const last=s.last;
  return {turn:s.turn,left:Math.ceil(s.left),remain:Math.max(0,Math.ceil(limit-s.time)),wait:!!s.wait,seq:s.seq,score:s.score,
    own:s.fleet[i],map:s.map[i],incoming:s.map[1-i],wrecks:wrecks(s,i),scans:s.scans[i],barrage:s.barrage[i],
    last:last?.m===1&&last.i!==i?{i:last.i,m:1}:last,result:s.result};
}
// Use the same information available on the opponent's screen to pick targets.
function bot(s,i,dt){
  if(s.result||s.turn!==i||s.wait>0||turnTime-s.left<s.aiAt)return;
  const {map,scans,wrecks:dead,barrage,last}=view(s,i);
  const sunk=dead.flat(), open=cells.filter(q=>!map[q]), live=cells.filter(q=>map[q]===2&&!sunk.includes(q));
  const randomBest=fn=>open.map(k=>[k,fn(k)+random(s)*.32]).sort((a,b)=>b[1]-a[1])[0][0];
  if(!live.length&&scans.length<2&&last?.m!==1&&open.length>=11&&(scans.length===0||open.length<24)){
    return {m:1,k:randomBest(k=>scans.some(p=>p[0]===k)?-99:
      squares[k].reduce((v,q)=>v+(map[q]||scans.some(([p])=>squares[p].includes(q))?0:1),0))};
  }
  const weights=Array(count).fill(0);
  const blocked=new Set(sunk.flatMap(q=>crosses[q]));
  for(const [c,n] of scans)if(squares[c].filter(q=>map[q]===2).length>=n)
    squares[c].filter(q=>map[q]===0).forEach(q=>blocked.add(q));
  for(const group of lines){
    if(dead.filter(a=>a.length===group[0].length).length===(group[0].length===3?1:2))continue;
    for(const run of group){
      if(run.some(q=>blocked.has(q)||map[q]===1))continue;
      const connected=run.filter(q=>live.includes(q)).length;
      for(const q of run)if(!map[q])weights[q]+=connected?3*connected:0.082;
    }
  }
  for(const [c,n] of scans){
    const left=n-squares[c].filter(q=>map[q]===2).length;
    const still=squares[c].filter(q=>!map[q]&&!blocked.has(q));
    for(const q of still)weights[q]+=left/Math.max(1,still.length)*2.8;
  }
  if(barrage&&(!live.length||open.length<=9))return {m:2,k:randomBest(k=>crosses[k].reduce((v,q)=>v+weights[q],0))};
  return {m:0,k:randomBest(k=>weights[k]+random(s)*.36)};
}

const X=102,Y=200,W=86,miniX=49,miniY=792,small=29;
const mx=k=>X+(xOf(k)+.5)*W, my=k=>Y+(yOf(k)+.5)*W;
const sx=k=>miniX+(xOf(k)+.5)*small, sy=k=>miniY+(yOf(k)+.5)*small;
const button=m=>266+144*m;
const team=['#55ecdc','#ff977b'];
const tau=Math.PI*2;
function fill(g,c,stroke,w=1){
  if(c){g.fillStyle=c;g.fill()}
  if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
}
function box(g,x,y,w,h,r,c,b,t){
  g.beginPath();g.roundRect(x,y,w,h,r);fill(g,c,b,t);
}
function disk(g,x,y,r,c,b,t){
  g.beginPath();g.arc(x,y,r,0,tau);fill(g,c,b,t);
}
function poly(g,a,c,b,t,close=true){
  g.beginPath();g.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);
  if(close)g.closePath();fill(g,c,b,t);
}
function path(g,d,c,b,t){
  const p=new Path2D(d);
  if(c){g.fillStyle=c;g.fill(p)}if(b){g.lineWidth=t||1;g.strokeStyle=b;g.stroke(p)}
}
function grad(g,y,h,...cs){
  const v=g.createLinearGradient(0,y,0,y+h);cs.forEach((c,i)=>v.addColorStop(i/(cs.length-1),c));return v;
}
function text(g,s,x,y,size,c='#fff',weight=750,align='center'){
  g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;g.font=weight+' '+size+'px system-ui,sans-serif';g.fillText(s,x,y);
}
function island(g,x,y,size,angle=0){
  g.save();g.translate(x,y);g.scale(size,size);g.rotate(angle);
  const shape=[-90,-8,-73,-42,-38,-52,-6,-77,59,-61,78,-31,110,12,65,45,33,42,-2,61,-51,53,-86,24];
  for(const [v,c,d] of [[1.55,'#23798a',0],[1.29,'#28959c',0],[1.11,'#52c9bd',3],[1.06,'#a5ebcd',5],[1,'#987053',10],[1,'#ffdc95',2],[.85,'#a68548',1],[.85,'#81ba65',-6],[.73,'#4b9754',-10]]){
    g.save();g.translate(0,d);g.scale(v,v);poly(g,shape,c);g.restore();
  }
  for(const [a,b,r] of [[-25,-4,33],[11,-27,28],[37,11,20],[-44,15,17]]){
    g.save();g.translate(a,b);g.scale(r/30,r/30);disk(g,0,1,28,'#235955');
    for(let j=0;j<7;j++){
      g.rotate(tau/7);
      path(g,'M0 2 Q-15 -8 -4 -29 Q14 -19 0 2',j%2?'#49a969':'#82c456');
      path(g,'M0 2 Q-15 -8 -4 -29 Q-8 -15 0 2','#287c59');
    }
    disk(g,0,0,4,'#ffc96a');g.restore();
  }
  g.restore();
}
function ocean(g){
  g.lineJoin=g.lineCap='round';
  box(g,0,0,720,1000,0,grad(g,0,1000,'#0c536e','#145e78','#114460','#09293f'));
  for(let l=0;l<7;l++){
    g.beginPath();
    for(let j=-2;j<=10;j++){
      let x=j*80+l*19-90;
      const y=118+l*107+Math.sin(j+1.3*l)*32;
      if(j===-2)g.moveTo(x,y);else g.lineTo(x,y);
    }
    g.lineTo(720,1000);g.lineTo(0,1000);g.closePath();fill(g,l%2?'#49becc0b':'#08294c16');
  }
  for(let j=0;j<185;j++){
    const x=(j*493)%733,y=(j*j*241+127*j)%995;
    g.save();g.translate(x,y);g.scale(.38+(j%12)/12,.8);
    path(g,'M-16 1Q-8 5 0 -1Q7 5 16 1',null,'#68daff33',2);
    g.restore();
  }
  island(g,-7,311,.76,.8);island(g,700,570,.73,-.5);island(g,1,651,.46,.15);island(g,728,183,.4,.7);
  box(g,0,0,720,102,0,grad(g,0,102,'#0e354e','#0c2e45'));
  box(g,0,101,720,3,0,'#68d9d47d');
  box(g,85,183,550,555,24,'#031a2b96');
  box(g,87,185,546,546,21,'#082f48','#64b4b1',3);
  box(g,94,192,532,532,15,'#10435a','#ffe099c9',2);
  for(const k of cells){
    const x=mx(k),y=my(k),v=(k*113%53)/53;
    const c=v>.62?'#217f92':v>.28?'#20778e':'#237c8f';
    box(g,x-41.5,y-41.5,83,83,8,grad(g,y-41,82,c,'#16657e'),'#67d8e23d',1.5);
    for(let d=0;d<2;d++){
      const a=x-20+((k*89+d*53)%40),b=y-23+d*49;
      poly(g,[a-9,b,a-4,b-2,a,b,a+5,b-2,a+10,b],null,'#aeeffd28',2,false);
    }
    disk(g,x,y,3.2,'#89dcd8a6');
  }
  for(let j=0;j<N;j++){
    text(g,'ABCDEF'[j],mx(j),168,22,'#e2fbff',850);
    disk(g,67,my(j*N),16,'#0c4059c9');
    text(g,String(j+1),67,my(j*N),22,'#e2fbff',850);
  }
  for(const x of [94,626])for(const y of [192,724]){
    disk(g,x,y,6,'#ecad63','#011e39',2);disk(g,x-1,y-2,2.3,'#fff4c1');
  }
  box(g,0,748,720,252,0,grad(g,748,252,'#092a42','#091f34'));
  box(g,0,747,720,2,0,'#71bbc7a8');
  box(g,40,783,192,192,14,'#082237','#65c9c88c',2);
  for(const k of cells)box(g,sx(k)-13.5,sy(k)-13.5,27,27,4,'#165065');
  text(g,'我方海图',136,765,21,'#97dade');
}
// Illustrated schooner for the arena header.
function schooner(g,x,y,c,other){
  g.save();g.translate(x,y);if(other)g.scale(-1,1);
  path(g,'M-52 23 Q-20 17 14 23T53 23Q35 37 -4 36Q-35 39 -52 23','#156481');
  path(g,'M-27 13L-27 -25 M-3 13L-3 -40 M20 16L20 -20 M32 13L51 5',null,'#b17847',4);
  path(g,'M-3 -40L-23 -37L-16 -33L-25 -28L-3 -30Z',c);
  path(g,'M-3 -27Q-20 -16 -16 3Q-6 -2 12 1Q4 -10 6 -26Z','#ffe6bb');
  path(g,'M-3 -27Q-20 -16 -16 3Q-7 -3 -3 -27','#f5b16e');
  path(g,'M-27 -20Q-41 -11 -38 6Q-29 1 -18 6Q-23 -7 -20 -19Z','#fff4d8');
  path(g,'M20 -18L35 4Q22 1 15 6Z','#fff0c7');
  path(g,'M-3 -21L-13 -16L-14 -9L8 -12L7 -19Z M-27 -15L-35 -10L-36 -5L-22 -8L-21 -13Z',c);
  path(g,'M-43 6L-23 6L-17 11L33 11L44 5L33 24L18 29L-24 27L-40 20Z','#944533','#38283a',2);
  path(g,'M-42 8L-26 8L-16 14L32 14L40 9L36 17L-17 20L-40 14Z','#ffc477');
  for(let j=-3;j<=3;j++)disk(g,j*9,17,2.6,'#352638');
  path(g,'M-50 25Q-39 29 -27 23Q-1 32 27 24Q42 27 49 21',null,'#96ebee',3.5);
  g.restore();
}
function ship(g,list,big,c){
  const d=big?W:small,x=big?mx:sx,y=big?my:sy;
  const w=list.length*d-7, h=d*.66;
  g.save();g.translate((x(list[0])+x(list.at(-1)))/2,(y(list[0])+y(list.at(-1)))/2);
  if(list[1]-list[0]===N)g.rotate(Math.PI/2);
  g.scale(w/100,h/36);
  path(g,'M-47 -14L-10 -17L28 -15Q46 -11 50 0Q46 14 24 17L-45 17L-50 4Z','#553f34','#0b2232',3);
  path(g,'M-43 -11L22 -12Q41 -9 45 0Q35 9 21 11L-44 10Z','#b6744e','#fdd482',2);
  for(let q=-30;q<=24;q+=9)poly(g,[q,-9,q,9],null,'#794937',1,false);
  for(const q of list.length===3?[-26,0,25]:[-21,18]){
    disk(g,q,0,8,'#384757','#f8eace',2);
    poly(g,[q-6,-10,q+9,-7,q+6,8,q-8,9],c,'#122b40',2);
  }
  g.restore();
}
function icon(g,m,x,y){
  g.save();g.translate(x,y);
  if(m===0){
    disk(g,14,21,10,'#303d55','#342d36',3);
    path(g,'M-25 15L-24 6L9 -5L19 14L8 22L-19 22Z','#a85234','#462e39',3);
    g.save();g.rotate(-.42);
    box(g,-36,-18,66,28,12,grad(g,-18,28,'#9cb9bf','#4f647b','#27384b'),'#1a283a',3);
    box(g,-23,-20,8,31,3,'#f2b664','#5e4036',2);
    box(g,17,-20,15,32,3,'#f2b664','#5e4036',2);
    path(g,'M-12 -11L12 -11',null,'#b7f2f7',3);
    g.restore();
    disk(g,-14,16,15,'#bb6843','#472f36',3);disk(g,-14,16,9,'#754032','#ffc477',3);disk(g,-14,16,3,'#ffe0a5');
  }else if(m===1){
    disk(g,0,0,32,'#0d3344','#c6e1da',4);
    disk(g,0,0,23,null,'#48bdaa',2);disk(g,0,0,13,null,'#48bdaa',2);
    path(g,'M0 -30V30 M-30 0H30',null,'#48bdaa',2);
    path(g,'M0 0L1 -28Q14 -29 24 -14Z','#42f7ae85');
    path(g,'M0 0L24 -14',null,'#73ffd7',4);disk(g,16,-10,4,'#fffbbb');disk(g,-10,11,4,'#73ffdc');
  }else{
    path(g,'M0 -39L8 -22L20 -27L21 -13L37 -9L28 6L36 18L19 21L16 37L3 29L-9 37L-17 23L-34 23L-29 7L-39 -6L-23 -12L-23 -28L-8 -22Z','#eb613b','#773a39',3);
    path(g,'M0 -28L7 -10L18 -15L16 -4L26 3L11 9L11 23L1 17L-12 25L-11 9L-24 5L-14 -1L-18 -16L-5 -10Z','#ffc15c');
    disk(g,0,2,10,'#fffccd');
  }
  g.restore();
}
function effect(g,x,y,f,hit,big){
  g.save();g.translate(x,y);g.scale(big?1:.55,big?1:.55);g.globalAlpha=Math.pow(1-f,1.25);
  disk(g,0,0,18+41*f,null,hit?'#ffe98b':'#c2fffd',7*(1-f)+1);
  for(let j=0;j<10;j++){
    const a=tau*j/10,d=f*(j%2?49:61);
    disk(g,Math.cos(a)*d,Math.sin(a)*d-18*Math.sin(f*Math.PI),2+6*(1-f),hit?j%2?'#ff8234':'#fff5a3':'#b0f6f9');
  }
  g.restore();
}
function mark(g,x,y,type,smallMap,dead=false){
  g.save();g.translate(x,y);if(smallMap)g.scale(.52,.52);
  if(type===1){
    if(!smallMap)box(g,-40,-40,80,80,8,'#0827387d');
    disk(g,0,0,11,'#174664','#86bfcd',3);disk(g,0,0,4,'#acd9df');
  }else{
    if(!smallMap&&!dead)box(g,-39,-39,78,78,8,'#822b34aa','#ff9873',3);
    disk(g,0,0,21,'#ba392d','#ffae5c',3);
    path(g,'M-8 -8L8 8M8 -8L-8 8',null,'#fff1c9',6);
  }
  g.restore();
}
function label(last,i){
  if(!last)return '击中全部 7 格舰体获胜';
  if(last.m===1)return last.i===i?'探测到 '+last.n+' 格舰体':'对手正在探测';
  return (last.i===i?'我方':'对手')+' '+loc(last.k)+'  '+(last.sunk?'击沉 '+last.sunk+' 艘':last.n?'命中 '+last.n+' 格':'落空');
}
function used(s,m){return m===1?s.scans.length>=2||s.last?.m===1:m===2&&!s.barrage}
function selected(s,mem){const m=mem.mode||0;return used(s,m)?0:m}
function touch(s,e,fx){
  if(!s||s.result)return;
  const mem=fx.mem,{x,y}=e;
  function note(t){mem.note=t;mem.until=fx.now+1.35}
  if(e.type==='cancel'){
    if(mem.ptr===e.id){mem.ptr=null;mem.hover=null}
    return;
  }
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const k=x<X||x>=X+6*W||y<Y||y>=Y+6*W?null:Math.floor((y-Y)/W)*N+Math.floor((x-X)/W);
  if(e.type==='down'&&mem.ptr==null){
    if(y>=810&&y<970&&x>=button(0)&&x<button(3)){
      const m=Math.floor((x-button(0))/144);
      if(used(s,m))return note(m===1&&s.scans.length<2?'每回合限用一次声呐':'本局次数已用完');
      mem.mode=m;mem.until=0;fx.sound('select');return;
    }
    if(k===null)return;
    if(s.turn!==fx.seat)return note('等待对手开火');
    if(s.wait)return note('炮弹落下后可开火');
    mem.ptr=e.id;mem.seqDown=s.seq;mem.hover=k;mem.until=0;return;
  }
  if(mem.ptr!==e.id)return;
  if(e.type==='move'){mem.hover=k;return}
  if(e.type!=='up')return;
  mem.ptr=null;mem.hover=null;
  if(k==null||mem.seqDown!==s.seq||s.wait||s.turn!==fx.seat)return;
  const m=selected(s,mem);
  if(m===1?s.scans.some(a=>a[0]===k):shots(m,k).every(q=>s.map[q]))return note(m===1?'该位置已探测':'该海域已炮击');
  mem.mode=0;mem.sent={k,m,seq:s.seq,t:fx.now};fx.sound(m===1?'select':'shoot');fx.buzz(12);
  return {k,m};
}
function draw(g,s,fx){
  const {seat:i,mem,now}=fx,t=fx.reduceMotion?0:now,last=s.last;
  if(!mem.bg&&typeof document!=='undefined'){
    const bg=document.createElement('canvas');bg.width=720;bg.height=1000;
    ocean(bg.getContext('2d'));mem.bg=bg;
  }
  if(mem.bg)g.drawImage(mem.bg,0,0);else ocean(g);
  if(!fx.reduceMotion)for(let j=0;j<14;j++){
    const a=(j*17+now*.45)%3,b=now*.21+j*7.1;
    if(a>1)continue;
    const x=22+(j%2)*653+Math.cos(b+1)*18,y=217+(j*113)%514+Math.sin(b)*22,h=6*Math.sin(Math.PI*a);
    poly(g,[x-h,y,x-h*.21,y-h*.26,x,y-h*1.5,x+h*.21,y-h*.26,x+h,y,x+h*.21,y+h*.26,x,y+h*1.5,x-h*.21,y+h*.26],'#b4fff7');
  }
  g.lineCap=g.lineJoin='round';
  if(mem.seq!==s.seq){
    if(mem.seq!=null&&last){
      mem.start=now;
      if(last.m===1){if(last.i===i)fx.sound('bell')}
      else {fx.sound(last.n?'boom':'pop');if(last.n)fx.buzz(40)}
    }
    mem.seq=s.seq;
  }
  const elapsed=mem.start==null?100:now-mem.start,active=!s.wait&&s.turn===i,mode=selected(s,mem);
  for(let j=0;j<2;j++){
    const player=j===0?i:1-i,clr=team[player],x=j===0?180:498;
    schooner(g,j===0?66:654,50+Math.sin(t*2.1+j)*2,clr,j===1);
    text(g,j===0?'我方':'对手',x-24,34,26,clr,850);
    text(g,(health-s.score[1-player])+'/7',x+54,35,26,'#ebffff',800);
    for(let a=0;a<health;a++)box(g,x-55+22*a,61,18,14,4,a<health-s.score[1-player]?clr:'#061e30');
  }
  disk(g,360,53,43,'#071e34','#375b6a',5);
  g.beginPath();g.arc(360,53,43,-Math.PI/2,-Math.PI/2+tau*s.left/turnTime);
  fill(g,null,s.left<=4?'#ff975e':team[s.turn],5);
  text(g,s.left,360,51,36,s.left<=4?'#ffbd7f':'#f1fcff',900);
  const title=s.wait?(last?.n?'命中！':'落空'):(active?'轮到你开火':'对手回合');
  const titleCol=s.wait?(last?.n?'#ffbb75':'#b9dce5'):active?'#ffda7c':'#b1ede7';
  text(g,title,100,130,28,titleCol,850,'left');
  text(g,label(last,i),620,130,23,'#f0fcff',630,'right');
  for(const a of s.wrecks)ship(g,a,true,'#70424a');
  for(const a of s.own)ship(g,a,false,team[i]);
  const wreck=s.wrecks.flat();
  for(const k of cells){
    if(s.map[k])mark(g,mx(k),my(k),s.map[k],false,wreck.includes(k));
    if(s.incoming[k])mark(g,sx(k),sy(k),s.incoming[k],true);
  }
  for(const [c,n] of s.scans){
    const l=squares[c],a=l[0],b=l.at(-1),x=mx(a)-38,y=my(a)-38;
    g.save();g.setLineDash([8,8]);
    box(g,x,y,mx(b)-x+38,my(b)-y+38,10,null,'#7fffdba8',3);
    g.restore();
    disk(g,mx(c)+26,my(c)-25,16,'#073f47','#76ffde',2.5);
    text(g,n,mx(c)+26,my(c)-26,22,'#aaffde',800);
    if(!fx.reduceMotion&&elapsed<1.35&&last?.m===1&&last.k===c){
      const f=elapsed/1.35;
      g.save();g.globalAlpha=1-f;disk(g,mx(c),my(c),125*f,'#82ffe12b','#8dffb7',4);g.restore();
    }
  }
  if(last&&last.m!==1){
    const mine=last.i===i,dx=mine?mx:sx,dy=mine?my:sy;
    const w=mine?78:28;
    box(g,dx(last.k)-w/2,dy(last.k)-w/2,w,w,7,null,'#ffe18d',mine?3:2);
    if(!fx.reduceMotion&&elapsed<.94)for(const k of last.hits)effect(g,dx(k),dy(k),elapsed/.94,(mine?s.map:s.incoming)[k]===2,mine);
  }
  if(active&&mem.hover!=null){
    for(const k of mode===1?squares[mem.hover]:shots(mode,mem.hover)){
      const x=mx(k),y=my(k);
      box(g,x-39,y-39,78,78,8,'#fff29d3d','#ffe590',4);
    }
  }
  const sent=mem.sent;
  if(sent&&sent.seq===s.seq&&now-sent.t<.8){
    const w=fx.reduceMotion?17:34-13*Math.sin((now-sent.t)*8);
    disk(g,mx(sent.k),my(sent.k),w,'#ffffff28',sent.m===1?'#71ffe2':'#ffd982',4);
  }
  const tip=now<mem.until?mem.note:mode===1?'探测 3×3 舰体格数 · 仍可开火':mode===2?'同时炮击目标及上下左右':'点选海格，发射一枚炮弹';
  text(g,tip,475,784,24,now<mem.until?'#ffb885':'#c3ecf4',700);
  for(let m=0;m<3;m++){
    const x=button(m),y=819,on=mode===m,off=used(s,m);
    g.save();if(off)g.globalAlpha=.48;
    box(g,x,y+6,132,142,21,on?'#b56b35':'#041728');
    box(g,x,y,132,142,21,on?grad(g,y,142,'#fff2bd','#ffc563'):grad(g,y,142,'#235774','#12364f'),on?'#fff4c8':'#437e91',3);
    icon(g,m,x+66,y+48);
    const b=on?'#543428':'#e3f3f6';
    text(g,['主炮','声呐','齐射'][m],x+66,y+105,26,b,840);
    if(m!==0){
      disk(g,x+112,y+17,17,on?'#795231':'#0a2d40',on?'#ffeeb0':'#5192a5',2);
      text(g,m===1?2-s.scans.length:s.barrage,x+112,y+16,21,'#fff0bd',800);
    }
    g.restore();
  }
  if(s.remain<60)text(g,s.remain+'s',360,165,20,'#ffe6a8',800);
}
export default {
  id:'fleet',name:'雾港海战',tagline:'声呐探雾，击沉对手三艘船',genre:'推理',coop:false,duration:'2–4 分钟',accent:'#22b8c9',
  rules:[
    '双方各有三艘横放或竖放的船，长度为 3、2、2。船之间不会共边。左下角是自己的海图。',
    '轮流点上方海图开炮。红叉表示命中，空心圆表示落空。先击中全部 7 格舰体获胜。',
    '声呐可用两次。点选后，虚线框显示探测范围，数字包含已命中的舰体格。每回合可探测一次，再开炮。',
    '齐射仅一次，攻击目标及上下左右。14 秒未开炮会随机射击，整局限时 4 分 30 秒，时间到比命中数。'
  ],hint:'选武器后点上方海图，按住可预览范围',create,input,step,view,bot,touch,draw
};
