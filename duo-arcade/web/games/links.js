// A tree of wire terminals, with an optional free connection between portals.
// N powered cells imply that every terminal is paired. A star lock needs two
// distinct signatures before it can supply its last clockwise turn.
const LIMIT=14100,TAU=2*Math.PI;
const DX=[0,1,0,-1],DY=[-1,0,1,0];
const TEAM=['#56efff','#ff83c6','#ffe18b','#e5c7ff'];
const BOARD={left:36,top:159,width:648};
// Side, region name, initial scramble density, feature flags.
// P paired portals, R side-by-side gears, S shared lock, H asteroids.
const ATLAS=[
  [4,'晨星初照',.25,''], [4,'月兔小径',.52,'H'], [4,'心愿双星',.58,'S'],
  [5,'蓝鲸星门',.46,'P'], [5,'星河飞瀑',.58,'PH'], [5,'空岛之约',.65,'PS'],
  [5,'琥珀齿轮',.59,'R'], [5,'彗尾工坊',.66,'RH'], [5,'行星钟楼',.73,'RS'],
  [6,'长夜航道',.62,'PR'], [6,'极光岛链',.70,'PHS'], [6,'群星合鸣',.77,'PSR']
];
const last=s=>s.stage===ATLAS.length-1;
const rest=s=>!last(s)&&s.stage%3===2;
const stars=s=>Array.from(s.album,Number).reduce((n,v)=>n+v,0);
function neighbor(p,d,n){
  const x=p%n+DX[d],y=Math.floor(p/n)+DY[d];
  return x>=0&&x<n&&y>=0&&y<n ? x+n*y : -1;
}
function rotated(m,i){
  return i ? (m>>1)|(m&1)<<3 : ((m<<1)&15)|(m>>3);
}
function rotCount(from,to,i){
  for(let t=0;t<4;t++){
    if(from===to)return t;
    from=rotated(from,i);
  }
  return -1;
}
function rand(s){
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
  return s.seed/4294967296;
}
const pick=(s,list)=>list[Math.floor(rand(s)*list.length)];
function connected(a,n,start,portal){
  const depth=a.map(()=>-1),q=[start];
  depth[start]=0;
  for(let j=0;j<q.length;j++){
    const from=q[j];
    if(portal.includes(from)){
      const end=portal[0]===from?portal[1]:portal[0];
      if(depth[end]<0){depth[end]=depth[from]+1;q.push(end);}
    }
    for(let d=0;d<4;d++){
      if(!(a[from]&(1<<d)))continue;
      const p=neighbor(from,d,n);
      if(p>=0&&depth[p]<0&&(a[p]&(1<<(d^2)))){
        depth[p]=depth[from]+1;q.push(p);
      }
    }
  }
  return {depth,q};
}
function refresh(s){
  const {depth,q}=connected(s.tiles,s.n,s.source,s.portal);
  s.depth=depth;s.lit=q.length;
  if(s.lit===s.total&&s.open){
    s.album+=1+Number(!s.reset)+Number(s.turns<=s.par+4);
    s.clear=rest(s)?15:last(s)?5:2.75;
    s.vote=[-1,-1];s.ping=null;
  }
}
function pivot(s,p,i){
  s.tiles[p]=rotated(s.tiles[p],i);
  const other=s.gear[p];
  if(other>=0)s.tiles[other]=rotated(s.tiles[other],i);
}
function start(s){
  s.seed=(s.origin^Math.imul(s.stage,0x9e3779b1))>>>0;
  const [n,,scatter,flags]=ATLAS[s.stage],area=n*n;
  const has=c=>flags.includes(c),flip=rand(s)<.5;
  const pos=(x,y)=>flip?x*n+y:x+y*n;
  const mid=Math.floor(n/2),portal=[],holes=new Set();
  if(has('P')){
    for(let y=0;y<n;y++)holes.add(pos(mid,y));
    const row=1+Math.floor(rand(s)*(n-2));
    portal.push(pos(mid-1,row),pos(mid+1,n-row-1));
  }
  if(has('H')){
    // Removed corners cannot split either half of a star chart.
    holes.add(pos(0,rand(s)<.5?0:n-1));
    holes.add(pos(n-1,rand(s)<.5?0:n-1));
  }
  const source=has('P')?pos(mid-2,mid):pos(mid,mid);
  const solution=Array(area).fill(0),visited=new Set(holes);
  function tree(root){
    const edges=[];
    function grow(p){
      visited.add(p);
      for(let d=0;d<4;d++){
        const to=neighbor(p,d,n);
        if(to>=0&&!visited.has(to))edges.push([p,d,to]);
      }
    }
    grow(root);
    while(edges.length){
      const [p,d,to]=edges.splice(Math.floor(rand(s)*edges.length),1)[0];
      if(visited.has(to))continue;
      solution[p]|=1<<d;solution[to]|=1<<(d^2);grow(to);
    }
  }
  tree(source);
  if(portal.length)tree(portal[1]);
  const {q}=connected(solution,n,source,portal);
  const owner=solution.map(k=>k?2:-1),tiles=solution.slice(),gear=solution.map(()=>-1);
  const free=q.filter(k=>k!==source&&solution[k]!==15&&!portal.includes(k));
  const lock=has('S')?pick(s,free):-1;
  const order=free.filter(p=>p!==lock);
  if(lock>=0){
    owner[lock]=3;
    tiles[lock]=rotated(solution[lock],1);
  }
  let seat=rand(s)<.5?0:1;
  for(let j=0;j<order.length;j++){
    owner[order[j]]=seat;
    seat=j%2===0?1-seat:rand(s)<.5?0:1;
  }
  const straight=p=>solution[p]===5||solution[p]===10;
  if(has('R')){
    // The two members of a gear pair have the same rotational period, so
    // rotating toward either member's correct drawing also fixes its twin.
    for(let i=0;i<2;i++){
      const movable=order.filter(p=>owner[p]===i);
      let list=movable.filter(k=>!straight(k));
      if(list.length<2)list=movable.filter(straight);
      const a=pick(s,list);
      const b=pick(s,list.filter(k=>k!==a));
      gear[a]=b;gear[b]=a;
    }
  }
  Object.assign(s,{n,source,portal,gear,tiles,owner,solution,order,lock,awaiting:-1,open:lock<0,total:q.length,
    histories:[[],[]],advice:[null,null],clear:0,last:[null,null],pace:[.92,1.25],vote:[-1,-1],ping:null,
    par:lock<0?0:2,turns:0,reset:false});
  const used=[0,0];
  for(const p of order){
    if(gear[p]>=0&&gear[p]<p)continue;
    const i=owner[p];
    if(gear[p]>=0||used[i]<(s.stage?2:1)||rand(s)<scatter){
      const steps=straight(p)?1:1+Math.floor(rand(s)*(s.stage?3:1));
      for(let k=0;k<steps;k++)pivot(s,p,1-i);
      s.par+=steps;used[i]++;
    }
  }
  s.initial=s.tiles.slice();
  refresh(s);
}
function create(seed){
  const s={origin:seed>>>0,stage:0,time:LIMIT,idle:0,result:null,count:[0,0],seq:0,album:''};
  start(s);return s;
}
function suggest(s,i){
  if(!s.open&&s.awaiting===1-i)return {p:s.lock,t:1};
  const p=s.order.find(k=>s.owner[k]===i&&s.tiles[k]!==s.solution[k]);
  if(p!==undefined)return {p,t:rotCount(s.tiles[p],s.solution[p],i)};
  return !s.open&&s.awaiting!==i?{p:s.lock,t:1}:null;
}
function input(s,i,a){
  if((i!==0&&i!==1)||s.result||!a||typeof a!=='object'||Array.isArray(a)||a.level!==s.stage)return;
  if(s.clear){
    if(a.type==='next'&&rest(s)&&[0,1].includes(a.k)&&s.vote[i]!==a.k){
      s.vote[i]=a.k;
      s.clear=s.vote[0]===s.vote[1]?Math.min(1,s.clear):Math.max(3.5,s.clear);
    }
    return;
  }
  const h=s.histories[i];
  let p=a.p,dir=(i?-1:1)*(a.type==='undo'?-1:1);
  if(a.type==='ping'){
    if(!s.ping&&Number.isInteger(p)&&p>=0&&p<s.owner.length&&s.owner[p]===1-i)
      s.ping={p,i,seq:++s.seq,until:s.time-3};
    return;
  }
  if(a.type==='turn'){
    if(!Number.isInteger(p)||p<0||p>=s.tiles.length)return;
    if(p===s.lock){
      if(s.open||s.awaiting===i)return;
      if(s.awaiting===1-i){
        s.tiles[p]=s.solution[p];s.open=true;s.awaiting=-1;dir=1;
        s.advice=s.advice.map(h=>h?.p===p?null:h);
      }else{s.awaiting=i;dir=0;}
    }else{
      if(s.owner[p]!==i)return;
      h.push(p);if(h.length>120)h.shift();pivot(s,p,i);
      if(s.ping?.p===p)s.ping=null;
    }
    s.count[i]++;s.turns++;
  }else if(a.type==='undo'){
    if(!h.length)return;
    p=h.pop();pivot(s,p,1-i);
  }else if(a.type==='reset'){
    if(!h.length)return;
    for(const k of s.order)if(s.owner[k]===i)s.tiles[k]=s.initial[k];
    h.length=0;p=-1;s.reset=true;
  }else if(a.type==='help'){
    s.idle=0;s.advice[i]={...(suggest(s,i)||{p:-1,t:0}),until:s.time-12};return;
  }else return;
  s.idle=0;
  s.last[i]={p,seq:++s.seq,dir};
  if(s.advice[i]&&p===s.advice[i].p&&a.type==='turn'&&s.advice[i].t>1)s.advice[i].t--;
  else s.advice[i]=null;
  refresh(s);
}
function step(s,dt){
  if(s.result)return;
  if(s.clear){
    s.clear=Math.max(0,s.clear-dt);
    if(!s.clear){
      if(last(s))s.result={winner:'both',text:'点亮 12 张星图，收集 '+stars(s)+' 颗星',score:s.count.slice()};
      else if(s.vote.every(k=>k===1)){
        s.stopped=true;s.result={winner:'both',text:'航线已保存，点亮 '+(s.stage+1)+' 张星图',score:s.count.slice()};
      }else{s.stage++;start(s);}
    }
    return;
  }
  s.time=Math.max(0,s.time-dt);s.idle+=dt;
  for(let i=0;i<2;i++)if(s.advice[i]&&s.time<=s.advice[i].until)s.advice[i]=null;
  if(s.ping&&s.ping.until>=s.time)s.ping=null;
  if(!s.time||s.idle>=900)s.result={winner:'loss',text:'休息一下，点亮 '+s.stage+' 张星图',score:s.count.slice()};
}
function view(s,i){
  return {stage:s.stage,n:s.n,source:s.source,owner:s.owner.slice(),tiles:s.tiles.slice(),depth:s.depth.slice(),
    lit:s.lit,total:s.total,portal:s.portal,gear:s.gear,lock:s.lock,awaiting:s.awaiting,open:s.open,
    album:s.album,turns:s.turns,reset:s.reset,par:s.par,vote:s.vote.slice(),idle:Math.floor(s.idle),
    last:s.last.slice(),canUndo:s.histories[i].length>0,advice:s.advice[i]&&{...s.advice[i]},
    ping:s.ping,clear:s.clear,result:s.result};
}
function bot(s,i,dt){
  if(s.result)return;
  if(s.clear){
    if(rest(s)&&s.clear<11){
      const k=Math.max(0,s.vote[1-i]);
      if(s.vote[i]!==k)return {type:'next',level:s.stage,k};
    }
    return;
  }
  if((s.pace[i]-=dt)>0)return;
  const move=suggest(s,i);
  s.pace[i]=move ? move.p===s.lock ? .94 : .55+((s.count[i]*7+move.p*3+11*i)%13)*.064 : .46;
  if(move)return {type:'turn',p:move.p,level:s.stage};
}
function save(s){
  if(s.result&&!s.stopped)return null;
  const stage=s.stage+Number(!!s.clear||!!s.stopped);
  if(stage>=ATLAS.length)return null;
  const pack={v:1,origin:s.origin,stage,album:s.album,count:s.count.slice()};
  if(stage===s.stage)Object.assign(pack,{tiles:s.tiles.slice(),turns:s.turns,reset:s.reset,open:s.open,
    awaiting:s.awaiting,history:s.histories.map(list=>list.slice())});
  return pack;
}
function saveLabel(s){
  const chapter=s.stage+Number(!!s.clear||!!s.stopped);
  return chapter>=ATLAS.length?'星图全部点亮':'第 '+(chapter+1)+' 关 · '+ATLAS[chapter][1]+' · '+stars(s)+' 星';
}
function restore(a){
  const good=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  if(!a||a.v!==1||!good(a.origin,0xffffffff)||!good(a.stage,11)||
    typeof a.album!=='string'||a.album.length!==a.stage||/[^123]/.test(a.album)||
    !Array.isArray(a.count)||a.count.length!==2||!a.count.every(n=>good(n,10000000)))return null;
  const s=create(a.origin);s.count=a.count.slice();s.album=a.album;
  if(a.stage){s.stage=a.stage;start(s);}
  if(a.tiles==null)return a.history==null?s:null;
  if(!Array.isArray(a.tiles)||a.tiles.length!==s.tiles.length||typeof a.reset!=='boolean'||
    typeof a.open!=='boolean'||![-1,0,1].includes(a.awaiting)||a.open&&a.awaiting!==-1||
    !a.open&&s.lock<0||!good(a.turns,10000000)||!Array.isArray(a.history)||a.history.length!==2||
    !a.history.every((arr,i)=>Array.isArray(arr)&&arr.length<=120&&arr.every(k=>good(k,s.tiles.length-1)&&s.owner[k]===i)))return null;
  for(let p=0;p<s.tiles.length;p++){
    const k=s.owner[p],q=s.gear[p],mask=a.tiles[p];
    if(k===0||k===1){
      const t=rotCount(s.initial[p],mask,k);
      if(t<0||q>=0&&rotCount(s.initial[q],a.tiles[q],k)!==t)return null;
    }else if(mask!==(p===s.lock&&a.open?s.solution[p]:s.initial[p]))return null;
  }
  Object.assign(s,{tiles:a.tiles.slice(),turns:a.turns,reset:a.reset,awaiting:a.awaiting,open:a.open,
    histories:a.history.map(x=>x.slice())});
  refresh(s);
  return s.clear?null:s;
}
function round(g,x,y,w,h,r,fill,stroke,width=1) {
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(fill) {g.fillStyle=fill;g.fill();}
  if(stroke) {g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function circle(g,x,y,r,fill,stroke,width=1) {
  g.beginPath();g.arc(x,y,r,0,TAU);
  if(fill) {g.fillStyle=fill;g.fill();}
  if(stroke) {g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function text(g,str,x,y,size,color,align='center',weight=700) {
  g.textAlign=align;g.textBaseline='middle';g.font=weight+' '+size+'px system-ui,sans-serif';
  g.fillStyle=color;g.fillText(str,x,y);
}
function path(g,pts,color,width,fill=false) {
  g.beginPath();g.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1]);
  if(fill){g.closePath();g.fillStyle=color;g.fill();}
  else {g.lineWidth=width;g.strokeStyle=color;g.stroke();}
}
function gradient(g,y,height,top,end) {
  const grad=g.createLinearGradient(0,y,0,y+height);
  grad.addColorStop(0,top);grad.addColorStop(1,end);return grad;
}
function glow(g,x,y,r,c) {
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,c);grad.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
}
function star(g,x,y,r,c,arms=4) {
  const pts=[];
  for(let k=0;k<arms*2;k++) {
    const a=k*Math.PI/arms, l=k%2 ? r*.38 : r;
    pts.push(x+Math.cos(a)*l,y+Math.sin(a)*l);
  }
  path(g,pts,c,0,true);
}
function arc(g,x,y,r,a,b,color,width) {
  g.beginPath();g.arc(x,y,r,a,b);g.lineWidth=width;g.strokeStyle=color;g.stroke();
}
function spinIcon(g,x,y,r,reverse,c) {
  g.save();g.translate(x,y);if(reverse)g.scale(-1,1);
  arc(g,0,0,r,.38,5.78,c,3.6);
  path(g,[r*.2,-r*.55,r*.94,-r*.33,r*1.07,-r*1.06],c,3.6);
  g.restore();
}
const THEMES=[
  ['#151d43','#080e27','#653185','#183784','#8c86eb'],
  ['#0c3550','#081831','#22688c','#146976','#60cdc3'],
  ['#351f40','#180f2b','#8d4346','#5f3367','#f0a968'],
  ['#1e2858','#13102e','#446594','#5d346b','#9edaff']
];
function crest(g,x,y,r,i,t){
  g.save();g.translate(x,y);g.scale(r/30,r/30);
  const c=THEMES[i][4];
  glow(g,0,0,45,c+'70');
  if(i===0){
    g.rotate(-.47);
    g.beginPath();g.ellipse(0,0,32,14,0,0,TAU);g.lineWidth=2.4;g.strokeStyle='#90b3ff';g.stroke();
    circle(g,30,4,4,TEAM[0]);g.rotate(.47);star(g,0,0,23,TEAM[2]);star(g,0,0,13,'#fff');
  }else if(i===1){
    g.rotate(.12*Math.sin(t));
    g.beginPath();g.moveTo(-28,7);
    g.bezierCurveTo(-31,-15,1,-26,18,-3);
    g.quadraticCurveTo(20,0,20,-7);
    g.quadraticCurveTo(13,-11,11,-20);
    g.quadraticCurveTo(22,-21,24,-14);
    g.quadraticCurveTo(29,-23,37,-22);
    g.quadraticCurveTo(37,-10,26,-6);
    g.bezierCurveTo(25,23,-23,26,-28,7);
    g.fillStyle=gradient(g,-20,42,'#6dfbff','#32a5e9');g.fill();
    g.strokeStyle='#d5fdff';g.lineWidth=1.7;g.stroke();
    path(g,[-25,8,-12,15,4,15,20,6,0,10,-15,7],'#d2ffea',0,true);
    circle(g,-16,0,3,'#102846');star(g,2,-13,6,'#fff4bf');
  }else if(i===2){
    gearIcon(g,0,0,26,'#ffb869',t*.2);
    circle(g,0,0,14,gradient(g,-14,28,'#ffc36f','#c25853'),'#ffdd9d',1.5);
    g.rotate(-.4);g.beginPath();g.ellipse(0,0,35,10,0,-.3,3.54);
    g.lineWidth=2.6;g.strokeStyle='#fff1bc';g.stroke();
    circle(g,30,6,4,'#fff5c3');
  }else{
    for(let j=0;j<6;j++){
      g.rotate(Math.PI/3);
      path(g,[0,0,0,-28],c,3.2);
      path(g,[-8,-20,0,-12,9,-20],'#ebfdff',2.6);
    }
    star(g,0,0,16,'#fff5a5',6);circle(g,0,0,4,'#fff');
  }
  g.restore();
}
function gearIcon(g,x,y,r,c,t){
  g.save();g.translate(x,y);g.rotate(t);
  for(let j=0;j<8;j++){
    g.rotate(Math.PI/4);
    round(g,-.15*r,-r,.30*r,.48*r,.08*r,c);
  }
  circle(g,0,0,r*.78,c);
  circle(g,0,0,r*.51,'#161c3d');
  circle(g,0,0,r*.24,c);
  g.restore();
}
function roleMark(g,x,y,r,i,c=TEAM[i]){
  if(i===0)circle(g,x,y,r,c);
  else path(g,[x,y-r*1.28,x+r*1.28,y,x,y+r*1.28,x-r*1.28,y],c,0,true);
}
function backdrop(g,t,s){
  const region=Math.floor(s.stage/3),[a,b,c,d,e]=THEMES[region];
  g.fillStyle=gradient(g,0,1000,a,b);g.fillRect(0,0,720,1000);
  glow(g,665,135,493,c+'98');glow(g,24,696,468,d+'9b');
  if(region===0||region===2){
    for(let j=0;j<5;j++){
      g.save();g.translate(360,470);g.rotate(-.31-j*.22);
      g.beginPath();g.ellipse(0,0,422+j*64,320+j*20,0,0,TAU);
      g.strokeStyle=e+'37';g.lineWidth=1.6;g.stroke();
      if(region===2)circle(g,(422+j*64)*Math.cos(t*.12+j),(320+j*20)*Math.sin(t*.12+j),6+j,c,e,1);
      g.restore();
    }
  }else for(let j=0;j<7;j++){
    const y=(j*163)%985;
    g.beginPath();g.moveTo(-84,y);
    g.bezierCurveTo(118,120*Math.sin(t*.3+j)+y,442,y-112,773,y+35*Math.cos(t*.4+j));
    g.strokeStyle=e+(region===1?'23':'2a');g.lineWidth=9+j%2*23;g.stroke();
  }
  for(let j=1;j<112;j++){
    const x=(j*409)%719,y=(j*j*593+171*j)%997;
    g.globalAlpha=.4+.25*Math.sin(j+t*1.5);
    if(j%8===5)star(g,x,y,4+j%3,'#bfd5ff');else circle(g,x,y,1+j%2*.7,'#a6caff');
  }
  g.globalAlpha=1;
}
function skyWindow(g,s,p,t,u){
  const region=Math.floor(s.stage/3),c=THEMES[region][4];
  if(s.portal.length){
    const [a,b]=s.portal;
    if((a%s.n===b%s.n&&p%s.n===(s.n>>1))||
      (Math.floor(a/s.n)===Math.floor(b/s.n)&&Math.floor(p/s.n)===(s.n>>1)))return;
  }
  const offset=p%4,angle=-.42+.13*offset;
  g.save();g.scale(u/100,u/100);
  for(let i=0;i<10;i++){
    const x=(i*29+p*41)%89-44,y=(i*47+p*29)%89-44;
    star(g,x,y,2+Math.sin(t*2+i)+i%3,c);
  }
  if(p%3===0)crest(g,0,-3,29,region,t);
  else if(region===1)crest(g,0,3*Math.cos(t+p),24,1,t);
  else{
    g.rotate(angle);
    const x=-4+3*Math.sin(t+p);
    glow(g,0,0,34,c+'6a');
    circle(g,x,0,21,gradient(g,-21,41,['#d28dfb','#5af6ee','#ffd464','#a2cfff'][region],
      ['#6c4bb8','#196cad','#c04732','#805ebe'][region]),c,1.4);
    g.save();g.beginPath();g.arc(x,0,20,0,TAU);g.clip();
    for(let j=0;j<4;j++)path(g,[-26,-14+j*9,-8,-10+j*9,13,-12+j*9,24,-8+j*9],'#ffffff37',4);
    g.restore();g.beginPath();g.ellipse(x,0,36,9,0,-.5,Math.PI+.5);
    g.strokeStyle='#fff1c4';g.lineWidth=3;g.stroke();
    circle(g,x+32,4,3,'#fff9d5');
  }
  g.restore();
}
function coordinate(s,p){
  const d=BOARD.width/s.n;
  return [BOARD.left+(p%s.n+.5)*d,BOARD.top+(Math.floor(p/s.n)+.5)*d];
}
function gatePath(g,s,t,u){
  if(!s.portal.length)return;
  const [a,b]=s.portal,[x,y]=coordinate(s,a),[xx,yy]=coordinate(s,b);
  const horizontal=b%s.n!==a%s.n;
  const pathPoints=horizontal?[x,y,x+u,y,x+u,yy,xx,yy]:[x,y,x,y+u,xx,y+u,xx,yy];
  const powered=s.depth[a]>=0,c=powered?'#ffde73':'#87affb';
  g.save();
  path(g,pathPoints,'#2d3162',15);
  g.setLineDash([11,11]);g.lineDashOffset=-t*23;
  path(g,pathPoints,c,4);g.setLineDash([]);
  const cx=(x+xx)/2,cy=(y+yy)/2;
  glow(g,cx,cy,44,c+'67');
  const wide=horizontal?0:Math.PI/2;
  g.translate(cx,cy);g.rotate(wide);
  for(let j=0;j<2;j++){
    g.beginPath();g.ellipse(j*26-13,0,14,10,0,0,TAU);g.lineWidth=4;g.strokeStyle=c;g.stroke();
  }
  star(g,0,0,8,'#fff');
  g.restore();
}
function wormhole(g,x,y,r,lit,t){
  const c=lit?'#ffdb65':'#8dc9ff';
  circle(g,x,y,r,'#201738',c,2);
  for(let i=0;i<2;i++)arc(g,x,y,r*.68,t+i*Math.PI,t+i*Math.PI+2.3,c,3);
  star(g,x,y,r*.5,'#fff4ca');
}
function doubleLock(g,s,t){
  const a=s.awaiting,c=s.open?'#ffdf86':'#e6d8ff';
  glow(g,0,0,40,c+'80');
  circle(g,0,0,25,'#362654',c,2.5);
  for(let j=0;j<2;j++){
    const x=j?10:-10;
    const on=s.open||a===j;
    if(on)glow(g,x,0,15,TEAM[j]+'a7');
    roleMark(g,x,0,7,j,on?TEAM[j]:'#ada1c7');
    if(on)path(g,[x-4,0,x-1,3,x+5,-4],'#1f1930',2.1);
  }
  if(!s.open)for(let k=0;k<3;k++){
    const v=t*1.2+k*TAU/3;
    star(g,32*Math.cos(v),32*Math.sin(v),5,'#ffeda5');
  }
  else star(g,0,-19,6,'#fffdaa');
}
function hud(g,s,t,fx){
  const me=fx.seat,m=fx.mem,region=Math.floor(s.stage/3);
  crest(g,58,53,29,region,t);
  text(g,String(s.stage+1).padStart(2,'0')+' / 12',104,53,30,'#fff1cd','left');
  text(g,ATLAS[s.stage][1],364,54,33,'#f4f5ff');
  round(g,528,22,157,59,25,'#111738d4',THEMES[region][4],2.4);
  circle(g,561,51,16,TEAM[2]);text(g,'?',561,52,24,'#392c3f');
  text(g,'玩法',625,52,27,'#fff7dd');
  path(g,[53,94,35,117,46,117,42,133,63,109,51,109],TEAM[2],0,true);
  text(g,'点亮 '+s.lit+' / '+s.total,76,113,25,'#fbebc0','left');
  const w=455/s.total;
  for(let j=0;j<s.total;j++){
    round(g,230+j*w,105,w-3,16,4,j<s.lit?gradient(g,105,16,'#fff3ac','#ffba45'):'#384364');
  }
  for(let j=0;j<2;j++){
    const i=me^j,x=182+j*354,c=TEAM[i];
    spinIcon(g,x-109,840,13,!!i,c);
    roleMark(g,x-109,840,4.6,i);
    text(g,(j===0?'我':'队友')+' · '+(i?'菱形逆转':'圆点顺转'),x+18,840,25,c);
  }
  let hint='接通金色星核，让每条线路都发光';
  const flags=ATLAS[s.stage][3];
  if(flags.includes('H'))hint='小行星是风景，不用连线';
  if(flags.includes('P'))hint='虚线连接两座星门，光能传到另一岸';
  if(flags.includes('R'))hint='带齿轮的一对会同步旋转';
  if(!s.open)hint=s.awaiting===me?'你按好了，等对方按双星锁':s.awaiting>=0?'队友在等你，点双星锁一起解开':'闪星的双星锁需要两人各点一次';
  if(s.advice){
    if(s.advice.p===s.lock&&s.lock>=0)hint='点金框里的双星锁，等同伴一起开锁';
    else hint=s.advice.p<0?'你的元件都已就位，等队友接通':'点金框里的元件 '+s.advice.t+' 次';
  }
  if(s.idle>=840)hint='即将休息，点提示可以继续';
  if(s.ping&&s.ping.i!==me)hint='队友想请你看看闪光标出的元件';
  if(m.milestone?.until>fx.now)hint=m.milestone.text;
  if(m.tip?.until>fx.now)hint=m.tip.text;
  text(g,hint,360,876,23,'#ffe5a7');
}
function controls(g,s,fx) {
  const m=fx.mem;
  for(let b=0;b<3;b++) {
    const x=136+224*b, y=938+((m.b && m.b.b===b && fx.now-m.b.at<.14)?4:0);
    const on=b===2 || s.canUndo, watch=b===1 && m.confirm>fx.now;
    const c=watch || b===2 ? TEAM[2] : on ? '#e0ecff' : '#8592b4';
    round(g,x-103,y-42,206,90,26,'#040b1a');
    round(g,x-103,y-42,206,84,26,gradient(g,y-42,84,b===2 ? '#3d3652' : '#263763',b===2 ? '#2b243e':'#182445'),
      b===2 ? '#987656' : watch ? '#ffd983' : '#415783',2);
    g.save();g.translate(x-48,y);
    if(!b) {
      g.beginPath();g.moveTo(-16,-6);g.lineTo(4,-6);g.bezierCurveTo(23,-6,23,14,5,14);
      g.lineTo(-5,14);g.lineWidth=4;g.strokeStyle=c;g.stroke();
      path(g,[-6,-16,-16,-6,-6,4],c,4);
    } else if(b===1) spinIcon(g,0,0,15,true,c);
    else {
      arc(g,0,-6,13,Math.PI*.73,Math.PI*2.27,c,3.6);
      path(g,[-8,5,-6,10,6,10,8,5],c,3.4);path(g,[-4,17,4,17],c,3);
      star(g,0,-6,6,c);
    }
    g.restore();
    text(g,['撤回',watch ? '确认':'复位','提示'][b],x+22,y-1,28,c);
  }
}
function sync(s,fx) {
  const m=fx.mem, now=fx.now;
  if(m.stage!==s.stage) {
    Object.assign(m,{stage:s.stage,prevDepth:s.depth.slice(),seen:s.last.map(a=>a?.seq||0),
      spin:{},flash:{},tap:null,tip:null,confirm:0,lit:s.lit,clear:false,open:s.open,help:false,echo:null,ping:0,milestone:null});
  }
  for(let i=0;i<2;i++) {
    const a=s.last[i];
    if(!a || a.seq===m.seen[i]) continue;
    m.seen[i]=a.seq;
    if(a.p>=0&&a.dir){
      m.spin[a.p]={at:now,dir:a.dir};
      if(s.gear[a.p]>=0)m.spin[s.gear[a.p]]={at:now,dir:a.dir};
    }
    if(i===fx.seat) {fx.buzz(10);fx.sound('select');}
    else fx.sound('tick');
  }
  let min=Infinity;
  for(let p=0;p<s.depth.length;p++) if(s.depth[p]>=0 && m.prevDepth[p]<0) min=Math.min(s.depth[p],min);
  for(let p=0;p<s.depth.length;p++) {
    if(s.depth[p]>=0 && m.prevDepth[p]<0) m.flash[p]=now+.05*Math.min(8,s.depth[p]-min);
    if(s.depth[p]<0) delete m.flash[p];
  }
  if(s.ping&&m.ping!==s.ping.seq){m.ping=s.ping.seq;if(s.ping.i!==fx.seat){fx.sound('bell');fx.buzz(14);}}
  if(!m.open&&s.open){
    m.milestone={text:'双星锁打开了，配合得真好！',until:now+1.9};fx.sound('good');fx.buzz(24);
  }else if(s.lit>=m.lit+5)m.milestone={text:'一口气点亮了 '+(s.lit-m.lit)+' 个元件！',until:now+1.45};
  m.open=s.open;
  if(s.clear && !m.clear) {fx.buzz(30);fx.sound('bell');}
  else if(s.lit>m.lit) fx.sound('note'+Math.min(7,Math.floor(s.lit*8/s.tiles.length)));
  m.prevDepth=s.depth.slice();m.lit=s.lit;m.clear=!!s.clear;
}
function panel(g,u,i,lit,mine,highlight,flash) {
  const c=TEAM[i], h=u*.5-4, r=u*.132;
  round(g,-h,-h+4,h*2,h*2,r,'#020821');
  const top=['#193e61','#462950','#574237','#443578'][i], bottom=['#12233e','#231b39','#2e2430','#2a193b'][i];
  round(g,-h,-h,h*2,h*2,r,gradient(g,-h,2*h,top,bottom),highlight ? TEAM[2] : c+(mine ? 'ad':'57'),highlight?5:2);
  round(g,3-h,3-h,2*h-6,2*h-6,r-2,null,'#c5ecff18',1.8);
  if(lit) glow(g,0,0,h*1.16,'#ffd36a43');
  if(flash>0) round(g,-h,-h,h*2,h*2,r,'rgba(255,226,135,'+(.36*flash)+')');
  // Colour plus shape encodes ownership. Bright corner tracks mark my tiles.
  if(i<2) {
    const q=-h+u*.135;
    roleMark(g,q,q,u*.048,i,c);
    if(mine) {
      arc(g,h-r,h-r,r-5,.16,1.41,c,3.6);
      arc(g,r-h,r-h,r-5,3.30,4.55,c,3.6);
    }
  }
}
function circuit(g,mask,c,lit,source,t,depth,branches,shine) {
  const bends=mask===3 || mask===6 || mask===12 || mask===9;
  const leaf=!(mask&(mask-1));
  function trace() {
    g.beginPath();
    if(bends) {
      const a=mask===3?0:mask===6?1:mask===12?2:3,b=(a+1)%4;
      g.moveTo(DX[a]*50,DY[a]*50);g.lineTo(DX[a]*18,DY[a]*18);
      g.quadraticCurveTo(0,0,DX[b]*18,DY[b]*18);g.lineTo(DX[b]*50,DY[b]*50);
    } else {
      for(let d=0;d<4;d++) if(mask&(1<<d)) {g.moveTo(0,0);g.lineTo(DX[d]*50,DY[d]*50);}
    }
    g.stroke();
  }
  g.lineCap='butt';
  const power=lit?'#ffda71':c;
  for(const [w,color] of [[17,'#080e25'],[12,lit?'#ffa93d':c+'8f'],[7,power],[2.3,lit?'#fffed9':'#ecfeffbf']]) {
    g.lineWidth=w;g.strokeStyle=color;trace();
  }
  for(let d=0;d<4;d++) {
    if(!(mask&(1<<d))) continue;
    g.save();g.rotate(d*Math.PI*.5);
    round(g,-8,-47,16,6,2,'#0a1328',power,1.5);
    round(g,-6,-46,12,4,1,power);
    if(lit && branches[d]) {
      const z=((t*1.58-depth*.27)%1+1)%1;
      circle(g,0,-z*50,3.5,'#fff');
    }
    g.restore();
  }
  g.lineCap='round';
  if(source) {
    glow(g,0,0,47,'#ffc948ea');
    g.save();g.rotate(t*.36);
    for(let j=0;j<8;j++) {g.rotate(TAU/8);path(g,[0,-28,0,-32],TEAM[2],2);}
    g.restore();
    circle(g,0,0,23,'#512d28',TEAM[2],2.5);
    circle(g,0,0,19,gradient(g,-19,38,'#fff9b3','#ff9b23'));
    star(g,0,0,16,'#813d18');star(g,0,0,10,'#fff');
  } else if(leaf) {
    if(lit) glow(g,0,0,37,'#ffe05799');
    circle(g,0,0,18,'#071128',power,2.5);circle(g,0,0,13,power+(lit?'ff':'35'));
    star(g,0,0,11,lit?'#fff':c);
  } else if(!bends && mask!==5 && mask!==10) {
    circle(g,0,0,10,'#0c1529',power,2.5);circle(g,0,0,5,lit?'#fff':power);
  }
  if(shine>0) {
    g.globalAlpha=shine;
    circle(g,0,0,18+(1-shine)*28,null,'#fff6b4',2);
    star(g,19,-19,shine*10,'#fff');g.globalAlpha=1;
  }
}
function draw(g,s,fx) {
  sync(s,fx);
  const m=fx.mem,t=fx.reduceMotion ? 0 : fx.now, u=BOARD.width/s.n;
  g.lineCap='round';g.lineJoin='round';
  backdrop(g,t,s);hud(g,s,t,fx);controls(g,s,fx);
  round(g,23,146,674,674,34,gradient(g,146,674,'#0d1331','#10142e'),THEMES[Math.floor(s.stage/3)][4],2.4);
  round(g,28,151,664,664,29,null,'#152443',3);
  gatePath(g,s,t,u);
  for(let pass=0;pass<2;pass++) {
    for(let p=0;p<s.tiles.length;p++) {
      const x=BOARD.left+(p%s.n+.5)*u, y=BOARD.top+(Math.floor(p/s.n)+.5)*u;
      const i=s.owner[p],spin=m.spin[p],flash=fx.now-(m.flash[p]??-100);
      const shine=fx.reduceMotion?0:Math.max(0,1-Math.max(0,flash)*2);
      const lit=s.depth[p]>=0 && (fx.reduceMotion || flash>=0), high=s.advice?.p===p;
      g.save();g.translate(x,y);
      if(i===-1){
        if(pass===0)skyWindow(g,s,p,t,u);
      }else if(pass===0) {
        panel(g,u,i,lit,i===fx.seat,high,shine);
        if(s.ping?.p===p){
          round(g,7-u*.5,7-u*.5,u-14,u-14,u*.13,null,'#fff8d8',4+2*Math.sin(t*8));
          star(g,u*.33,u*.27,15,'#ffd05e');
        }
      } else {
        g.scale(u*.01,u*.01);
        const z=spin && !fx.reduceMotion ? Math.max(0,1-(fx.now-spin.at)/.185) : 0;
        g.save();if(z>0) g.rotate(-spin.dir*z*z*Math.PI*.5);
        const branches=DX.map((_,d)=>s.depth[neighbor(p,d,s.n)]===s.depth[p]+1);
        circuit(g,s.tiles[p],TEAM[i],lit,p===s.source,t,s.depth[p],branches,shine);
        g.restore();
        if(p===s.lock)doubleLock(g,s,t);
        if(s.portal.includes(p))wormhole(g,-27,-25,14,lit,t);
        if(s.gear[p]>=0){
          circle(g,28,-27,15,'#111731','#ffda74',1.5);
          gearIcon(g,28,-27,11,'#ffed9b',z*1.57*(spin?.dir||1));
        }
        if(high) {
          const r=13+Math.sin(t*5);
          circle(g,26,25,r,TEAM[2],'#4d3320',1.5);
          text(g,String(s.advice.t),26,25,20,'#40200e');
        }
        const tap=m.tap?.p===p?m.tap:m.echo?.p===p?m.echo:null;
        if(tap&&fx.now-tap.at<.28){
          const f=(fx.now-tap.at)/.28;
          g.globalAlpha=1-f;circle(g,0,0,18+f*28,null,tap.mine!==false?'#fff':'#ff8594',3);
        }
      }
      g.restore();
    }
  }
  if(s.clear)celebrate(g,s,fx,t);
  else if(m.help)guide(g,s,fx,t);
}
export default {
  id:'links',name:'连线解谜',tagline:'一起旋转电路，点亮整片星空',genre:'解谜',coop:true,
  duration:'8–20 分钟',accent:TEAM[0],
  rules:[
    '接通金色星核的所有线路，点亮 12 张星图。点圆点元件顺时针转，点菱形元件逆时针转。',
    '双星锁要两人各点一次。星门跨区传光，齿轮成对旋转。右上角有本关图解。',
    '双击队友的元件可以提醒对方。撤回和复位只影响自己，提示会标出点击次数。',
    '提示不扣星，每三关可存档休息。结算显示两人各自的旋转与合锁次数。'
  ],
  hint:'点自己标记的元件接通星核，点玩法看图解',
  create,input,step,view,bot,touch,draw,save,saveLabel,restore
};

function touch(s,e,fx){
  if(!e||s.result||e.type!=='down'||!Number.isFinite(e.x)||!Number.isFinite(e.y))return;
  const {x,y}=e,m=fx.mem,level=s.stage;
  if(s.clear){
    m.help=false;
    if(rest(s)&&y>=515&&y<=636&&x>=104&&x<=616){
      fx.sound('select');return {type:'next',k:Number(x>360),level};
    }
    return;
  }
  if(m.help){m.help=false;fx.sound('tap');return;}
  if(x>=518&&x<=696&&y>=3&&y<=94){m.help=true;fx.sound('select');return;}
  const note=text=>{m.tip={text,until:fx.now+1.8};fx.sound('tick');};
  if(x>=BOARD.left&&x<BOARD.left+BOARD.width&&y>=BOARD.top&&y<BOARD.top+BOARD.width){
    const u=BOARD.width/s.n,p=Math.floor((x-BOARD.left)/u)+s.n*Math.floor((y-BOARD.top)/u);
    const own=s.owner[p],mine=own===fx.seat||p===s.lock;
    const repeat=m.tap?.p===p&&fx.now-m.tap.at<.72;
    m.tap={p,at:fx.now,mine};
    m.confirm=0;
    if(p===s.lock){
      if(s.open)return note('双星锁已打开');
      if(s.awaiting===fx.seat)return note('你已按下，等队友一起开锁');
    }else if(!mine){
      if(own<0)return note('陨石不需要连线');
      if(own===2)return note(s.portal.includes(p)?'这对星门互相传光，无需旋转':'金色节点已固定，无需旋转');
      if(repeat&&!s.ping){
        fx.sound('bell');fx.buzz(10);
        m.tip={text:'已提醒队友看看这里',until:fx.now+1.4};m.tap=null;
        return {type:'ping',p,level};
      }
      return note('这是队友的元件，双击提醒对方');
    }
    m.tip=null;
    if(s.gear[p]>=0)m.echo={p:s.gear[p],at:fx.now};
    return {type:'turn',level,p};
  }
  if(y<889||y>987||x<24||x>696)return;
  const b=Math.floor((x-24)/224);
  if(b>2)return;
  m.b={b,at:fx.now};
  if(b<2&&!s.canUndo)return note('还没有转过自己的元件');
  fx.sound('tap');m.tip=null;
  if(b===1&&!(m.confirm>fx.now)){
    m.confirm=fx.now+2.4;m.tip={text:'再点一次，复位你的元件',until:m.confirm};return;
  }
  m.confirm=0;
  return {type:['undo','reset','help'][b],level};
}

function guide(g,s,fx,t){
  const [n,title,,flags]=ATLAS[s.stage],me=fx.seat;
  g.fillStyle='#06091cb8';g.fillRect(0,0,720,1000);
  round(g,42,85,636,814,36,gradient(g,85,814,'#283565','#101734'),'#abbbfb',3);
  text(g,'第 '+(s.stage+1)+' 关 · '+title,360,147,34,'#fff5cc');
  for(let j=0;j<3;j++){
    const x=220+j*140;
    g.save();g.translate(x,264);panel(g,136,j===0?2:j-1,true,j===me+1,false,0);
    g.scale(1.36,1.36);circuit(g,[2,10,8][j],TEAM[j],true,!j,t,j,[false,true,false,false],0);g.restore();
  }
  text(g,'把每个接口接上，让星核点亮所有线路。',360,377,26,'#fff6cc');
  roleMark(g,170,430,9,me);
  text(g,me?'你点菱形，每次逆时针转 90°':'你点圆点，每次顺时针转 90°',377,430,25,TEAM[me]);
  const help=[];
  if(flags.includes('S'))help.push(['S','双星锁要两人各点一次，顺序不限。']);
  if(flags.includes('P'))help.push(['P','虚线两端是星门，接通一端即传光。']);
  if(flags.includes('R'))help.push(['R','同标记的两个齿轮会一起转动。']);
  if(flags.includes('H'))help.push(['H','小行星只作风景，不需要连线。']);
  help.push(['H','金色节点固定，双击队友元件能提醒。'],['H','撤回和复位都只影响你自己的元件。'],['H','提示标出点击次数，使用提示不扣星。']);
  for(let j=0;j<3;j++){
    const [kind,str]=help[j],y=505+j*57;
    g.save();g.translate(122,y);
    if(kind==='S')doubleLock(g,s,t);
    else if(kind==='P')wormhole(g,0,0,20,false,t);
    else if(kind==='R')gearIcon(g,0,0,21,TEAM[2],t);
    else star(g,0,0,13,TEAM[2]);
    g.restore();text(g,str,164,y,24,'#e0ecff','left');
  }
  text(g,'通关得一星，不复位、少转动各加一星',360,700,24,'#ffe279');
  text(g,'目标 '+(s.par+4)+' 次以内 · 已操作 '+s.turns+' 次 · 提示免费',360,746,23,'#ffd69d');
  round(g,165,794,390,65,29,'#ffe29a');text(g,'轻触返回',360,827,27,'#322550');
}
function celebrate(g,s,fx,t){
  const stop=rest(s),done=last(s);
  g.fillStyle='#070b23b5';g.fillRect(0,0,720,1000);
  round(g,72,245,576,stop?438:300,36,gradient(g,245,420,'#313d74','#191d43'),'#ffdc89',3);
  for(let j=0;j<3;j++)star(g,275+85*j,325+Math.abs(j-1)*8,40+Math.sin(t*3+j)*3,j<+s.album.at(-1)?'#ffdb71':'#626c9c',5);
  text(g,done?'星河因你们而闪耀':'合力点亮 · '+ATLAS[s.stage][1],360,406,33,'#fff1bc');
  text(g,'本关 '+s.turns+' 次 · 累计 '+stars(s)+' / 36 星',360,459,25,'#cee7ff');
  if(!done)text(g,'下一关 · '+ATLAS[s.stage+1][1],360,503,24,TEAM[0]);
  if(!stop)return;
  for(let j=0;j<2;j++){
    const mine=s.vote[fx.seat]===j,other=s.vote[1-fx.seat]===j,x=232+256*j;
    round(g,x-118,535,236,88,22,j?'#723f63':'#24657a',mine?'#ffe469':'#b2caff',3);
    text(g,j?'存档收工':'继续航行',x,562,27,'#fff6cd');
    text(g,mine&&other?'双方已确认':mine?'我已选':other?'同伴已选':j?'从下一关续玩':'确认后出发',x,600,21,'#fff');
  }
  text(g,Math.ceil(s.clear)+' 秒后继续，双方都选收工即保存',360,651,21,'#e3e2ff');
}
