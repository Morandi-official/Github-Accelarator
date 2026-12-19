// P / Q are tide and thorn pressure plates and p / q their bridges.
// The otter swims through w. Only the fox can clear brambles (r).
const BASE=[
  [
    ['~..#..~','.1..b..','.A.#...','#....B2','..#....','.a..#..','~..#..~'],
    ['~~...#~','..a..2.','..#.B..','.......','..A.#b.','.1.....','~#...~~'],
    ['~..#..~','.1...b.','.A.#...','.....B.','.#.a.2.','...#...','~.....~']
  ],[
    ['~.....~','.b1Aa..','....#w#','~p~~~P~','...#.##','.B.....','.2...#~'],
    ['~....#~','b..Aa1.','...#.w#','~~p~~P~','#..#.##','.2B....','~.....~'],
    ['#....1~','.b.Aa..','....#w#','~p~~~P~','...#.##','...B2..','~...#.~']
  ],[
    ['~....1~','...A...','..#....','~Q~~q~~','#r#....','b..B2.a','~..#..~'],
    ['#...1.~','.....A.','..#....','~Q~~~q~','#r#....','.b.B..a','~..2..~'],
    ['~.1...~','.A.....','...#...','~~q~~Q~','....#r#','a..B2.b','~..#..~']
  ],[
    ['...1...','....Ab.','..#.#..','~qQ~Pp~','..r.w..','.a.B...','...2...'],
    ['...1...','..A..b.','..#.#..','~qQ~Pp~','..r.w..','.a..B..','.2.....'],
    ['...2...','...B.a.','..#.#..','~pP~Qq~','..w.r..','.b.A...','...1...']
  ]
];
// Portal flowers (u) move explorers, never crates. Ice (I) carries a pushed
// crate to the next dry tile. L / M doors open on delivery of A / B.
const MAPS=[
  BASE[0],BASE[1],BASE[2],
  [
    ['~.....~','.2.A.a.','..#..##','~u~~~~~','##..#..','.u.1B.b','~.....~'],
    ['~....2~','.a.A...','##....#','~~~~~u~','..#..##','b.B1.u.','~.....~']
  ],[
    ['~..u..~','.b.Aa..','....#w#','~p~~~P~','...#.#u','.B.1...','.2...#~']
  ],[
    ['~2...1~','.u.A...','..#....','~Q~~q~~','#r#....','b..B..a','~u.#..~']
  ],[
    ['~....#~','.1AI...','..#..a#','~~.~~.~','#b.#...','...IB2.','~.....~']
  ],[
    ['~.....~','.b.Aa1.','....#w#','~p~~~P~','.I.#.##','..IB2..','~....#~']
  ],[
    ['~...1..','...b...','.a..A..','~~~L~~~','...I...','..B...2','~.....~']
  ],
  BASE[3],
  [
    ['u..1..2','....Ab.','..#.#..','~qQ~Pp~','..r.w..','.a.B...','...u...']
  ],[
    ['...1...','..I.Ab.','..#.#..','~qQ~Pp~','..r.wL.','.a.BI..','...2...']
  ]
];
const TITLES=['青藤小径','潮汐浅湾','荆棘庭院','海葵双岛','月牙海岬','珊瑚环礁',
  '琥珀冰溪','霜叶渡口','双印石门','双桥神殿','月影花园','星夜祭坛'];
const X=[0,1,0,-1], Y=[-1,0,1,0], N=7, LIMIT=14100;
const NEXT=Array.from({length:49},(_,p)=>X.map((dx,d)=>{
  const x=p%7+dx,y=Math.floor(p/7)+Y[d];return x<0||x>=N||y<0||y>=N?-1:x+y*7;
}));
const names=['青獭','橙狐'];
const COL=['#28e8ff','#ff9656'];
const TOP=101, LEFT=45, UNIT=90;
function random(s,n) {
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
  return Math.floor(s.seed*n/4294967296);
}
function walkable(s,p) {return p>=0 && s.map[p]!=='~' && s.map[p]!=='#';}
function role(c) {return 'pPwL'.includes(c)?0:1;}
function allowed(s,p,i) {
  const c=s.map[p];
  return walkable(s,p) && (i===0 ? c!=='r' && c!=='Q' : c!=='w' && c!=='P');
}
function cargo(s,p,i) {return p>=0 && (i===0?'.qLM':'.pLM').includes(s.map[p]);}
function arrival(s,p) {
  return s.map[p]==='u'?s.flowers[0]===p?s.flowers[1]:s.flowers[0]:p;
}
function slide(s,k,d,v) {
  let to=NEXT[k][d];
  while(to>=0&&s.map[to]==='I') {
    if(v?.includes(to))return -1;
    to=NEXT[to][d];
  }
  return to;
}
function reversePush(s,goal,i) {
  // Ignore the other cargo to cheaply eliminate irreversible corner pushes.
  const dis=new Array(49).fill(-1),q=[goal];
  dis[goal]=0;
  for(let h=0;h<q.length;h++) for(let d=0;d<4;d++) {
    const p=slide(s,q[h],d);
    if(cargo(s,p,i) && dis[p]<0 && allowed(s,NEXT[p][d],i)) {
      dis[p]=dis[q[h]]+1;q.push(p);
    }
  }
  return dis;
}
function start(s) {
  s.seed=(s.origin^Math.imul(s.stage,0x9e3779b1))>>>0;
  const cards=MAPS[s.stage],card=random(s,cards.length), raw=cards[card].join('');
  const mirror=random(s,2), rot=random(s,4), swap=s.stage===0?random(s,2):0;
  const cells=[],v=[],goals=[],pads=[],gates=[],flowers=[],doors=[];
  for(let j=0;j<49;j++) {
    let x=j%7,y=Math.floor(j/7);
    if(mirror)x=6-x;
    for(let i=0;i<rot;i++) [x,y]=[6-y,x];
    const k=x+7*y, ch=raw[j], pos='12ABab'.indexOf(ch);
    if(pos>=0) {
      if(pos<4)v[pos^swap]=k;
      else goals[(pos-4)^swap]=k;
    }
    if(ch==='P' || ch==='Q')pads.push(k);
    if(ch==='u')flowers.push(k);
    if(ch==='L'||ch==='M')doors.push(k);
    if(ch==='p' || ch==='q')gates.push(k);
    cells[k]=pos>=0?'.':ch;
  }
  const face=[0,1].map(i=>{
    const d=NEXT[v[i]].indexOf(v[2+i]);return d<0?2:d;
  });
  Object.assign(s,{map:cells.join(''),goals,pads,gates,flowers,doors,v,face,initial:v.slice(),initialFace:face.slice(),
    clear:0,vote:[-1,-1],pushes:0,reset:false,praise:null,ping:0,history:[],route:[[],[]],delay:[0,0],hint:null,plan:null,
    feedback:[null,null],pace:[.54,.83],wait:0});
  s.dist=goals.map((k,i)=>reversePush(s,k,i));
  s.par=s.dist[0][v[2]]+s.dist[1][v[3]];
  s.guides=s.dist.map((dist,i)=>dist.map((cost,k)=>{
    const from=[];
    for(let d=0;d<4;d++) {
      const q=NEXT[k][d],to=slide(s,k,d^2);
      if(cost>0 && allowed(s,q,i) && dist[to]===cost-1)from.push([q,to]);
    }
    return from;
  }));
  s.approach=[0,1].map(i=>cells.map((_,origin)=>{
    const dis=new Array(49).fill(25),q=[origin];
    dis[origin]=0;
    for(let h=0;h<q.length;h++)for(const nx of NEXT[q[h]]) {
      const end=arrival(s,nx);
      if(allowed(s,nx,i) && dis[end]===25 && !gates.includes(nx)) {
        dis[end]=dis[q[h]]+1;q.push(end);
      }
    }
    return dis;
  }));
  s.plate=[0,1].map(i=>pads.find(k=>role(cells[k])===i)??-1);
}
function create(seed) {
  const s={stage:0,count:[0,0],time:LIMIT,idle:0,album:'',result:null,seq:0,origin:seed>>>0};
  start(s);
  return s;
}
function bridgeOpen(s,v,p) {
  const c=s.map[p];
  if(c==='L'||c==='M')return v[2+role(c)]===s.goals[role(c)];
  return c!=='p' && c!=='q' || s.map[v[role(c)]]===c.toUpperCase() || v.includes(p);
}
function filled(s,v) {return Number(v[2]===s.goals[0])+Number(v[3]===s.goals[1]);}
// All controls, route finding, hints and computer moves use the same rules.
// Return destination, pushed cargo destination or a negative reason code.
function possible(s,v,i,d) {
  const k=NEXT[v[i]][d];
  if(!walkable(s,k) || k===v[1-i])return -1;
  if(!allowed(s,k,i))return -7;
  if(!bridgeOpen(s,v,k))return s.doors.includes(k)?-9:-2;
  if(s.map[k]==='u') {
    const exit=arrival(s,k);
    return v.includes(exit)?-8:exit;
  }
  if(k===v[3-i])return -3;
  if(k!==v[2+i])return k;
  if(k===s.goals[i])return -4;
  const to=slide(s,k,d,v);
  if(!cargo(s,to,i) || v.includes(to))return -1;
  if(!bridgeOpen(s,v,to))return s.doors.includes(to)?-9:-2;
  if(s.dist[i][to]===-1)return -5;
  return to+49;
}
function nextState(v,i,d,dest) {
  const w=v.slice();
  w[i]=dest>=49?NEXT[v[i]][d]:dest;
  if(dest>=49)w[i+2]=dest-49;
  return w;
}
function key(v) {return ((v[0]*49+v[1])*49+v[2])*49+v[3];}
function priority(s,v) {
  let score=0,walk=0;
  for(let i=0;i<2;i++) {
    const box=v[i+2],cost=s.dist[i][box];
    if(!cost)continue;
    const other=1-i,helper=s.plate[other],distance=s.approach[other][v[other]][helper];
    let best=30;
    for(const [from,to] of s.guides[i][box]) {
      const extra=bridgeOpen(s,v,to)?0:distance;
      const steps=s.approach[i][v[i]][from]+extra;
      if(steps<best)best=steps;
    }
    // A second crossing only becomes possible after the first player lands.
    // Until then prefer walking the helper to the currently reachable switch.
    if(helper>=0 && s.approach[i][box][s.goals[i]]>=25 && distance>=25) {
      score+=10*cost;continue;
    }
    score+=10*cost;
    walk+=Math.min(12,best);
  }
  return score+3*walk;
}
function heapAdd(heap,node) {
  let k=heap.length;
  while(k>0) {
    const parent=(k-1)>>1;
    if(heap[parent].f<=node.f)break;
    heap[k]=heap[parent];k=parent;
  }
  heap[k]=node;
}
function heapTake(heap) {
  const item=heap[0],last=heap.pop();
  if(heap.length) {
    let k=0;
    while(k*2+1<heap.length) {
      const left=k*2+1,child=left+1<heap.length && heap[left+1].f<heap[left].f ? left+1:left;
      if(last.f<=heap[child].f)break;
      heap[k]=heap[child];k=child;
    }
    heap[k]=last;
  }
  return item;
}
// Bounded joint search, shared by the optional hint and the practice partner.
// One node includes both players and both crates. Cache a route until a player
// deviates, including when the correct action is to stand still on a plate.
function plan(s) {
  if(s.plan!==null)return s.plan;
  const heap=[{v:s.v,g:0,f:0}], best=new Map([[key(s.v),0]]);
  s.plan=[];
  for(let limit=0;heap.length && limit<6000;limit++) {
    const node=heapTake(heap);
    if(node.g>best.get(key(node.v)))continue;
    if(filled(s,node.v)===2) {
      for(let k=node;k.prev;k=k.prev)s.plan.push(k.a);
      s.plan.reverse();break;
    }
    for(let i=0;i<2;i++)for(let d=0;d<4;d++) {
      const dest=possible(s,node.v,i,d);
      if(dest<0)continue;
      const w=nextState(node.v,i,d,dest),code=key(w),g=node.g+1;
      if((best.get(code)??Infinity)<=g)continue;
      best.set(code,g);
      heapAdd(heap,{v:w,g,f:g+priority(s,w),prev:node,a:4*i+d});
    }
  }
  return s.plan;
}
function walkTo(s,i,target) {
  target=arrival(s,target);
  const q=[s.v[i]],back=new Array(49).fill(-1),from=[],v=s.v.slice();
  back[v[i]]=4;
  for(let idx=0;idx<q.length;idx++) {
    v[i]=q[idx];
    if(v[i]===target) {
      const steps=[];
      for(let k=target;back[k]!==4;k=from[k])steps.push(back[k]);
      return steps.reverse();
    }
    for(let d=0;d<4;d++) {
      const to=possible(s,v,i,d);
      if(to>=0 && to<49 && back[to]===-1) {back[to]=d;from[to]=v[i];q.push(to);}
    }
  }
  return [];
}
function blocked(s,i,reason) {
  s.route[i]=[];
  s.feedback[i]={seq:++s.seq,reason};
}
function move(s,i,d,walking=false) {
  const dest=possible(s,s.v,i,d);
  if(dest<0 || walking && dest>=49) {
    blocked(s,i,walking?-1:dest);return;
  }
  if(s.history.length>=240)s.history.shift();
  s.history.push({v:s.v,face:s.face.slice()});
  s.v=nextState(s.v,i,d,dest);
  s.face[i]=d;
  if(s.plan?.[0]===4*i+d)s.plan.shift();
  else s.plan=null;
  s.hint=null;
  s.idle=0;s.count[i]++;
  if(dest>=49)s.pushes++;
  s.delay[i]=.15;
  s.feedback[i]={seq:++s.seq,reason:dest>=49 ? 1 : 0};
  if(filled(s,s.v)===2) {
    s.album+=1+Number(!s.reset)+Number(s.pushes<=s.par+2);
    s.clear=breakTime(s);s.route=[[],[]];s.vote=[-1,-1];s.hint=null;
  }
}
function input(s,i,a) {
  if((i!==0 && i!==1)||!a||typeof a!=='object'||Array.isArray(a)||s.result||a.level!==s.stage)return;
  if(s.clear){vote(s,i,a);return;}
  if(a.type==='heart'){
    if(!s.ping){s.praise={i,seq:++s.seq};s.ping=2.4;}
    return;
  }
  if(a.type==='move') {
    if(!Number.isInteger(a.d) || a.d<0 || a.d>=4 || a.from!=null&&a.from!==s.v[i])return;
    s.route[i]=[];move(s,i,a.d);
  } else if(a.type==='walk') {
    const k=a.p;
    if(!Number.isInteger(k) || k<0 || k>=49)return;
    s.route[i]=[];
    if(k===s.v[i])return;
    const adjacent=NEXT[s.v[i]].indexOf(k);
    if(adjacent>=0) {move(s,i,adjacent);return;}
    if(walkable(s,k) && !allowed(s,k,i)) {blocked(s,i,-7);return;}
    if(k===s.v[2+i]) {blocked(s,i,-6);return;}
    if(k===s.v[3-i]) {blocked(s,i,-3);return;}
    const path=walkTo(s,i,k);
    if(!path.length) {blocked(s,i,bridgeOpen(s,s.v,k)?-1:-2);return;}
    s.route[i]=path;move(s,i,path.shift(),true);
  } else if(a.type==='undo' || a.type==='reset') {
    if(!s.history.length)return;
    if(a.type==='undo') {
      const last=s.history.pop();
      s.v=last.v;s.face=last.face;
    } else {
      s.history=[];s.v=s.initial.slice();s.face=s.initialFace.slice();s.reset=true;
    }
    s.plan=null;s.hint=null;s.route=[[],[]];s.wait=1.25;s.idle=0;
    s.feedback[i]={seq:++s.seq,reason:a.type==='undo'?2:3};
  } else if(a.type==='hint') {
    if(s.hint)return;
    s.route=[[],[]];
    s.hint={a:plan(s)[0]??-1,until:s.time-12};s.idle=0;
  }
}
const last=s=>s.stage===MAPS.length-1;
const rest=s=>!last(s)&&s.stage%3===2;
const breakTime=s=>last(s)?5:rest(s)?15:2.75;
const stars=s=>Array.from(s.album,Number).reduce((n,a)=>n+a,0);
function vote(s,i,a){
  if(a.type!=='next'||!rest(s)||![0,1].includes(a.k)||s.vote[i]===a.k)return;
  s.vote[i]=a.k;
  s.clear=s.vote[0]===s.vote[1]?Math.min(1,s.clear):Math.max(3.5,s.clear);
}
function step(s,dt) {
  if(s.result)return;
  if(s.clear) {
    s.clear=Math.max(0,s.clear-dt);
    if(!s.clear) {
      if(last(s))s.result={winner:'both',text:'24 只宝箱归位，收集 '+stars(s)+' 颗星',score:s.count.slice()};
      else if(s.vote.every(k=>k===1)){
        s.stopped=true;s.result={winner:'both',text:'营地已保存，送达 '+(s.stage+1)*2+' 只宝箱',score:s.count.slice()};
      }
      else {s.stage++;start(s);}
    }
    return;
  }
  s.time=Math.max(0,s.time-dt);
  s.idle+=dt;s.ping=Math.max(0,s.ping-dt);if(!s.ping)s.praise=null;
  if(!s.time||s.idle>=900) {s.result={winner:'loss',text:'本次探险已送达 '+(s.stage*2+filled(s,s.v))+' 只宝箱',score:s.count.slice()};return;}
  s.wait=Math.max(0,s.wait-dt);
  if(s.hint && s.time<=s.hint.until)s.hint=null;
  for(let i=0;i<2;i++) {
    s.delay[i]=Math.max(0,s.delay[i]-dt);
    if(s.delay[i]===0 && s.route[i].length)move(s,i,s.route[i].shift(),true);
  }
}
function view(s,i) {
  return {stage:s.stage,map:s.map,v:s.v.slice(),goals:s.goals,pads:s.pads,gates:s.gates,doors:s.doors,
    flowers:s.flowers,album:s.album,pushes:s.pushes,par:s.par,reset:s.reset,praise:s.praise,vote:s.vote.slice(),idle:Math.floor(s.idle),
    face:s.face.slice(),time:Math.ceil(s.time),clear:s.clear,hint:s.hint,canUndo:s.history.length>0,
    stuck:!s.clear && s.plan?.length===0,
    feedback:s.feedback.slice(),route:s.route[i].slice(),result:s.result};
}
function bot(s,i,dt) {
  if(s.result)return;
  if(s.clear){
    if(rest(s)&&s.clear<11){
      const k=Math.max(0,s.vote[1-i]);
      if(s.vote[i]!==k)return {type:'next',k,level:s.stage};
    }
    return;
  }
  if(s.wait||(s.pace[i]-=dt)>0)return;
  s.pace[i]=.16;
  if(s.route[1-i].length)return;
  const route=plan(s), idx=route.findIndex(a=>Math.floor(a/4)===i);
  if(idx<0)return;
  const a=route[idx];
  if(idx>0) {
    // Walk in parallel with a human when the next two actions commute.
    // Never vacate a switch early or block a planned human move.
    let original=s.v,parallel=s.v;
    for(let step=0;step<=idx;step++) {
      const ordered=route[step],first=step===0?a:route[step-1];
      const j=ordered>>2,k=first>>2;
      const dest=possible(s,original,j,ordered%4),alt=possible(s,parallel,k,first%4);
      if(dest<0 || alt<0)return;
      original=nextState(original,j,ordered%4,dest);
      parallel=nextState(parallel,k,first%4,alt);
    }
    if(key(original)!==key(parallel))return;
    route.splice(idx,1);route.unshift(a);
  }
  s.pace[i]=.38+((s.count[i]*3+i)%5)*.045;
  return {type:'move',d:a%4,level:s.stage,from:s.v[i]};
}
// Store just a seed, solved seals and reversible positions. Rebuild the
// search tables on load. A pause between islands opens the next puzzle.
function save(s){
  if(s.result&&!s.stopped)return null;
  const stage=s.stage+Number(!!s.clear||!!s.stopped);
  if(stage>=MAPS.length)return null;
  const pack={v:1,origin:s.origin,stage,album:s.album,count:s.count.slice()};
  if(stage===s.stage)Object.assign(pack,{moves:s.history.map(q=>q.v.concat(q.face)),now:s.v.concat(s.face),
    pushes:s.pushes,reset:s.reset});
  return pack;
}
function saveLabel(s){
  const chapter=s.stage+Number(!!s.clear||!!s.stopped);
  return chapter>=12?'遗迹全部点亮':'第 '+(chapter+1)+' 关 · '+TITLES[chapter]+' · '+stars(s)+' 星';
}
function restore(a){
  const good=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  if(!a||a.v!==1||!good(a.origin,0xffffffff)||!good(a.stage,11)||
    typeof a.album!=='string'||a.album.length!==a.stage||/[^123]/.test(a.album)||
    !Array.isArray(a.count)||a.count.length!==2||!a.count.every(n=>good(n,10000000)))return null;
  const s=create(a.origin);
  s.count=a.count.slice();s.album=a.album;
  if(a.stage){s.stage=a.stage;start(s);}
  if(a.moves==null)return a.now==null?s:null;
  const valid=q=>Array.isArray(q)&&q.length===6&&q.every((p,k)=>good(p,k<4?48:3))&&
    new Set(q.slice(0,4)).size===4&&allowed(s,q[0],0)&&allowed(s,q[1],1)&&
    s.dist[0][q[2]]>=0&&s.dist[1][q[3]]>=0&&filled(s,q)<2;
  if(!valid(a.now)||!Array.isArray(a.moves)||a.moves.length>240||!a.moves.every(valid)||
     !good(a.pushes,10000000)||typeof a.reset!=='boolean')return null;
  s.history=a.moves.map(q=>({v:q.slice(0,4),face:q.slice(4)}));s.v=a.now.slice(0,4);s.face=a.now.slice(4);
  s.pushes=a.pushes;s.reset=a.reset;
  return s;
}
export default {
  id:'crates',name:'双人推箱',tagline:'踩下机关，送回雨林里的宝箱',genre:'益智',coop:true,
  duration:'8–20 分钟',accent:'#ffbf66',
  rules:[
    '青獭推水滴箱，橙狐推火苗箱。把两只宝箱推到对应方印，一起穿越 12 座遗迹。',
    '点空地自动走，滑动或按方向键走一步。贴着自己的箱子往前推。点右上「玩法」看本关图解。',
    '踩住圆盘帮对方架桥。传送花只送人，冰面让箱子滑行。撤回与重置对两人都生效。',
    '提示不扣星。每过三关可以收工续玩，通关显示各自步数。点队友头像送爱心。'
  ],
  hint:'点地面走，贴箱向前推。点玩法看本关图解',
  create,input,step,view,bot,touch,draw,save,saveLabel,restore
};

const TAU=2*Math.PI;

const PAD=[[166,791],[257,872],[166,951],[75,872]];
const BTNS=[386,508,630];
function touch(s,e,fx) {
  const {x,y,id}=e,m=fx.mem,level=s.stage;
  if(s.result||!Number.isFinite(x)||!Number.isFinite(y))return;
  if(s.clear){
    m.help=false;m.pointer=null;
    if(rest(s)&&e.type==='down'&&y>=515&&y<=636&&x>=104&&x<=616){
      fx.sound('select');return {type:'next',k:Number(x>360),level};
    }
    return;
  }
  if(m.help){
    if(e.type==='down'){m.help=false;fx.sound('tap');}
    return;
  }
  if(e.type==='cancel'){m.pointer=null;return;}
  function direct(d) {
    m.d={at:fx.now,d};m.confirm=0;m.tip=null;
    return {type:'move',d,level};
  }
  if(e.type==='down') {
    if(x>=523&&x<=706&&y>=1&&y<=90){
      m.help=true;m.pointer=null;fx.sound('select');return;
    }
    if(x>=484&&x<=701&&y>=744&&y<=822){
      if(!s.praise){fx.sound('tap');fx.buzz(12);return {type:'heart',level};}
      return;
    }
    if(y>740 && x<317) {
      let best=2250,dir=-1;
      PAD.forEach(([cx,cy],d)=>{
        const r=(x-cx)**2+(y-cy)**2;
        if(r<best){best=r;dir=d;}
      });
      if(dir>=0)return direct(dir);
    }
    if(y>=858 && y<=980 && x>325) {
      const b=BTNS.findIndex(cx=>Math.abs(cx-x)<=58);
      if(b<0)return;
      m.btn={at:fx.now,b};
      fx.sound('tap');
      if(b<2 && !s.canUndo) {m.tip={text:'还没有移动',until:fx.now+1.2};return;}
      if(b===1 && !(m.confirm>fx.now)) {
        m.confirm=fx.now+2.5;m.tip={text:'再点一次重置本关',until:m.confirm};return;
      }
      m.confirm=0;m.tip=null;
      return {type:['undo','reset','hint'][b],level};
    }
    if(y>80 && y<744) {
      m.pointer={x,y,id,at:fx.now,moved:false};
      m.confirm=0;m.tip=null;
    }
    return;
  }
  if(!m.pointer || m.pointer.id!==id)return;
  const down=m.pointer, dx=x-down.x,dy=y-down.y;
  if(e.type==='up')m.pointer=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))>(down.moved?78:42)) {
    down.moved=true;down.x=x;down.y=y;
    return direct(Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy>0?2:0);
  }
  if(e.type==='up' && !down.moved) {
    const a=Math.floor((x-LEFT)/UNIT),b=Math.floor((y-TOP)/UNIT);
    if(a<0 || a>6 || b<0 || b>6)return;
    const p=a+7*b;
    m.tap={at:fx.now,p};
    return {type:'walk',p,level};
  }
}
function xy(p) {return [LEFT+UNIT*(p%7+.5),TOP+UNIT*(Math.floor(p/7)+.5)];}
function label(g,str,x,y,n,c,weight=700,align='center') {
  g.font=weight+' '+n+'px system-ui,sans-serif';g.textBaseline='middle';g.textAlign=align;
  g.fillStyle=c;g.fillText(str,x,y);
}
function shape(g,fill,stroke,w) {
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke) {g.lineWidth=w;g.strokeStyle=stroke;g.stroke();}
}
function box(g,x,y,w,h,r,c,stroke,sw=1) {
  g.beginPath();g.roundRect(x,y,w,h,r);shape(g,c,stroke,sw);
}
function oval(g,x,y,a,b,c,stroke,sw=1,angle=0) {
  g.beginPath();g.ellipse(x,y,a,b,angle,0,TAU);shape(g,c,stroke,sw);
}
function dot(g,x,y,r,c,stroke,w=1) {oval(g,x,y,r,r,c,stroke,w);}
function poly(g,pts,c,stroke,w=1) {
  g.beginPath();g.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
  if(c)g.closePath();
  shape(g,c,stroke,w);
}
function line(g,coords,c,w) {poly(g,coords,null,c,w);}
function grad(g,y,h,a,b) {
  const l=g.createLinearGradient(0,y,0,y+h);l.addColorStop(0,a);l.addColorStop(1,b);return l;
}
function aura(g,x,y,r,c) {
  const l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,c);l.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=l;g.fillRect(x-r,y-r,r*2,r*2);
}
function glint(g,x,y,r,c) {
  const a=r*.27;
  poly(g,[x,y-r,x+a,y-a,x+r,y,x+a,y+a,x,y+r,x-a,y+a,x-r,y,x-a,y-a],c);
}
function leaf(g,x,y,r,a,c,c2) {
  g.save();g.translate(x,y);g.rotate(a);
  g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-r*.73,-r*.42,0,-r);
  g.quadraticCurveTo(r*.66,-r*.22,0,0);shape(g,grad(g,-r,r,c,c2));
  line(g,[0,0,0,-r*.82],'#ffffff45',Math.max(1,r*.045));g.restore();
}
const LEAVES=[
  ['#52b748','#96df58','#13733f','#ff7169'],
  ['#1eb6a7','#77e494','#146e64','#ffbc48'],
  ['#ce602b','#ffc150','#833e30','#fff0b5'],
  ['#5874c9','#8c9cff','#314683','#ff76ce']
];
function bush(g,x,y,l,rot,flower=false,stage=0) {
  const greens=LEAVES[stage];
  g.save();g.translate(x,y);g.rotate(rot);
  for(let j=-2;j<=2;j++)leaf(g,0,0,l*(1-Math.abs(j)*.08),j*.57,greens[Math.abs(j)%2],greens[2]);
  if(flower){
    g.save();g.translate(-l*.17,-l*.33);
    for(let j=0;j<5;j++){
      g.rotate(TAU/5);oval(g,0,-l*.19,l*.115,l*.18,greens[3],'#ad3f49',1.2);
    }
    dot(g,0,0,l*.13,'#ffeb76');g.restore();
  }
  g.restore();
}
function floor(g,p,stage) {
  const hue=(p*17+p*p*31)%7;
  box(g,-45,10,90,47,10,'#594e3b');
  box(g,-44,3,88,51,10,grad(g,3,51,'#9c9159','#826b40'));
  box(g,-44,-44,88,89,11,'#a89158','#74643d',2);
  const top=['#f2e5ac','#d9edd0','#ffe0af','#d1cff0'][stage];
  const tan=[
    ['#e3d496','#dcd196','#e0ce87','#e5d694','#dfd092','#e5d59a','#d6c882'],
    ['#a8c5b2','#b8cdae','#a4cbbc','#b7d5be','#abc6b0','#add4b8','#a9cbb2'],
    ['#e4b27d','#eec17c','#dcb184','#e9b679','#e1b07c','#dbae74','#e5b972'],
    ['#a8a6c6','#aca8c6','#acb2cd','#b4aeca','#b0afc6','#b9b0cf','#afb0c7']
  ][stage][hue];
  box(g,-44,-44,88,84,11,grad(g,-44,84,top,tan),top,1.3);
  if(stage===3) {
    box(g,-44,40,88,8,4,'#555070');
    box(g,-37,35,74,3,1,'#f6efff65');
  }
  line(g,[-36,-37,-22,-37],'#fff4ca',3);
  line(g,[34,33,18,33],'#bcac7366',2.3);
  if(hue%3===0) {
    line(g,[42,4,29,9,32,17,23,21],'#ac9d6077',2);
    line(g,[25,22,33,18],'#fff0bb',1.6);
  }
  for(let k=0;k<3;k++) {
    const x=(p*41+17*k)%66-32,y=(p*73+39*k)%68-31;
    oval(g,x,y,2.5+k,1.8,k===2?'#fdf0b29e':'#967d472b',null,1,Math.PI*.13);
  }
  if((p*3)%5===0) {
    oval(g,-31,30,13,6,'#aeb566');
    leaf(g,-35,30,13,-.4,'#b6d951','#839b3f');leaf(g,-35,30,15,.87,'#b6d951','#839b3f');
  }
}
function pillar(g,p,stage) {
  oval(g,0,22,46,24,'#3f542f70');
  box(g,-41,-27,82,64,10,'#34513b','#273b2d',3);
  box(g,-39,-30,78,57,10,grad(g,-30,57,'#839363','#5b7952'));
  for(let i=-1;i<=1;i++){
    box(g,i*20-5,-4,11,30,4,'#364e39');
    box(g,i*20-4,-4,9,25,4,'#516b48');
  }
  box(g,-43,-47,86,51,12,grad(g,-46,51,'#a0af72','#6d8a56'),'#354e39',3);
  box(g,-42,-48,84,39,10,grad(g,-47,39,'#cbd984','#899f62'),'#e0e6a3',1.7);
  poly(g,[-19,-29,0,-39,19,-29,0,-19],'#718d52');
  poly(g,[-11,-29,0,-34,11,-29,0,-24],'#b3c97c');
  bush(g,-22,-16,28,-.82,p%2===0,stage);
  bush(g,31,12,31,.72,p%2!==0,stage);
  leaf(g,32,-36,21,.37,'#bada73','#507535');
}
function terrain(g,s) {
  const stage=Math.floor(s.stage/3);
  g.lineCap='round';g.lineJoin='round';
  g.fillStyle=grad(g,0,1000,'#0b3d3b','#081f38');g.fillRect(0,0,720,1000);
  aura(g,360,333,520,['#117e80','#147c91','#783941','#533886'][stage]);
  aura(g,570,580,260,['#115b85','#145b8b','#732a38','#5d4490'][stage]);
  for(let j=1;j<151;j++) {
    const x=(j*421)%730-5,y=(j*j*617+j*143)%690+74;
    oval(g,x,y,6+j%23,1.2+j%3,'#80f9d91a');
  }
  for(let j=0;j<12;j++) {
    const y=95+j*57;
    bush(g,j%2?-17:-7,y,32+j%4*8,1+j%3*.38,j%4===0,stage);
    bush(g,j%2?736:727,762-j*57,33+j%5*6,-1-j%3*.38,j%4===1,stage);
  }
  for(let p=0;p<49;p++) {
    const [x,y]=xy(p),c=s.map[p];
    if(c==='~'||c==='p'||c==='q'||c==='w')continue;
    g.save();g.translate(x,y);floor(g,p,stage);g.restore();
  }
  for(let p=0;p<49;p++) {
    const [x,y]=xy(p),c=s.map[p];
    g.save();g.translate(x,y);
    if(c==='#')pillar(g,p,stage);
    if(c==='~'&&stage>0){
      const mirror=p%2?1:-1;
      g.scale(mirror,1);
      if(stage===1){
        if(p%3===0) {
          for(let j=0;j<3;j++){
            const x=j*18-17;
            const pts=[x,22,x-7,-5,x-1,-22];
            line(g,pts,'#6f3b42',11);line(g,pts,'#f9856e',7);
            line(g,[x-6,-3,x-17,-8,x-18,-14],'#ffad82',5);
          }
          oval(g,0,23,38,9,'#dfaf7a');
        }else{
          g.save();g.rotate(-.3);sun(g,0,5,20,'#ffad6f','#773d24');
          dot(g,0,4,6,'#ffe5ae');g.restore();
        }
      }else if(stage===2){
        oval(g,2,15,34,14,'#3b2b384f');
        poly(g,[-33,9,-23,-17,10,-20,34,0,11,17,-11,20],'#93d1e1','#c4f6ff',2);
        poly(g,[-33,9,-23,-17,10,-20,-7,4],'#d4f4ff');
        glint(g,-10,-15,9,'#fff');
      }else{
        g.save();g.rotate(-.18);
        for(let j=0;j<2;j++){
          if(j){g.translate(21,14);g.scale(.65,.65);}
          box(g,-8,-6,16,28,6,'#b9c2ee','#442c6c',2);
          g.beginPath();g.ellipse(0,-3,24,21,0,Math.PI,TAU);
          shape(g,grad(g,-24,26,'#e889ee','#7e49c8'),'#482165',2.3);
          oval(g,0,-3,24,6,'#ffdae7','#804099',2);
          for(let k=0;k<3;k++)dot(g,k*11-13,k%2?-18:-12,3,'#fff9a0');
        }
        g.restore();
      }
    }else if(c==='~' && p%7!==3) {
      oval(g,6,8,24,15,'#062e35');
      g.beginPath();g.moveTo(7,4);g.ellipse(6,3,24,15,.13,.47,TAU-.15);
      g.closePath();shape(g,'#25975a','#54bc6b',1.4);
      if(p%2===0)bush(g,-3,5,22,-.1,true,stage);
    }
    if(c==='I')ice(g);
    if(c==='w') {
      box(g,-43,-43,86,86,14,grad(g,-43,86,'#009db9','#53e3eb'),'#84ffff',3);
      for(let j=0;j<5;j++) {
        const x=13+j*27%55-31;
        oval(g,x,14*j-31,13,2,'#acffff7a');
      }
    }
    if(c==='r') {
      box(g,-43,-43,86,86,14,grad(g,-43,86,'#824026','#b3652f'),'#ffb04e',3);
      for(let j=0;j<3;j++) {
        const y=j*25-27;
        g.beginPath();g.moveTo(-40,y+5);g.bezierCurveTo(-20,y-31,20,y+23,40,y-6);shape(g,null,'#612e22',12);
        shape(g,null,'#df6435',7);
        for(let k=-1;k<=1;k++) {
          const x=k*25;
          poly(g,[x-5,y-4,x+5,y-2,x+7,y-17],'#ffba60','#873e26',1.2);
        }
      }
    }
    g.restore();
  }
  // Give the board a lush, irregular silhouette along its outer edge.
  for(let j=0;j<7;j++) {
    if(s.map[j]==='~')bush(g,90+j*90,83,47,Math.PI,j%2===0,stage);
    if(s.map[42+j]==='~')bush(g,90+j*90,757,49,0,j%2===1,stage);
  }
}
function staticArt(g,s,m) {
  const doc=g.canvas?.ownerDocument;
  if(!doc){terrain(g,s);return;}
  if(!m.bg || m.bg.key!==s.map+s.stage) {
    const canvas=doc.createElement('canvas');canvas.width=720;canvas.height=1000;
    terrain(canvas.getContext('2d'),s);m.bg={key:s.map+s.stage,canvas};
  }
  g.drawImage(m.bg.canvas,0,0);
}
function rune(g,i,r,color) {
  g.save();g.scale(r/20,r/20);
  if(i===0) {
    g.beginPath();g.moveTo(0,-20);g.bezierCurveTo(-7,-9,-15,-4,-15,5);
    g.bezierCurveTo(-15,24,15,24,15,5);g.quadraticCurveTo(15,-4,0,-20);shape(g,color);
    line(g,[-8,6,-6,10,-2,12],'#ffffffad',3.1);
  } else {
    g.beginPath();g.moveTo(0,-21);g.bezierCurveTo(11,-12,3,-8,8,-5);g.lineTo(13,-12);
    g.bezierCurveTo(31,23,-18,31,-17,4);g.quadraticCurveTo(-16,-4,-10,-10);
    g.lineTo(-8,-2);g.quadraticCurveTo(0,-8,0,-21);shape(g,color);
    poly(g,[-6,12,1,0,6,12,0,17],'#fff3bdce');
  }
  g.restore();
}
function bridge(g,s,p,t) {
  const [x,y]=xy(p),i=role(s.map[p]),c=COL[i],raised=bridgeOpen(s,s.v,p);
  g.save();g.translate(x,y);
  const vertical=NEXT[p][0]>=0 && s.map[NEXT[p][0]]==='.';
  if(!vertical)g.rotate(Math.PI*.5);
  if(raised) {
    box(g,-39,-49,78,98,8,'#633927');
    for(let j=0;j<5;j++) {
      const y=-46+j*19;
      box(g,-38,y,76,16,4,grad(g,y,16,'#f9c366','#b96d38'),'#704123',1.4);
      line(g,[-17,y+6,6,y+6],'#ffd695',1.6);
    }
  }
  for(const d of [-1,1]) {
    line(g,[d*35,-46,d*35,46],'#563629',6);
    line(g,[d*35,-46,d*35,46],raised?'#fff2a4':c,2.7);
    for(const k of [-1,1]) {
      dot(g,d*35,k*40,8,'#6b4525','#351f17',2);
      dot(g,d*35,k*40-3,6,'#f3c76a');
    }
  }
  if(!vertical)g.rotate(-Math.PI*.5);
  if(!raised){
    dot(g,0,0,25,'#073042',c,2);
    g.beginPath();g.arc(0,-6,9,Math.PI,TAU);shape(g,null,c,4);
    box(g,-13,-6,26,19,4,c);dot(g,0,2,3.5,'#1d3240');
  } else {
    for(let j=0;j<4;j++)glint(g,Math.sin(t*2+j*25)*31,Math.cos(t*2+j*49)*29,4,'#fff58f');
  }
  g.restore();
}
function plate(g,s,p,t) {
  const [x,y]=xy(p),i=role(s.map[p]),c=COL[i],on=s.v[i]===p;
  g.save();g.translate(x,y);
  aura(g,0,0,59,on?'#ffef54bf':c+'6f');
  dot(g,0,3,39,'#624025','#402c20',2);
  dot(g,0,0,38,'#ffce63','#fff2ac',2);
  dot(g,0,0,32,'#594632','#95632e',2);
  dot(g,0,0,26,on?'#d69e35':'#173740',c,3);
  for(let j=0;j<8;j++) {
    g.save();g.rotate(j*TAU/8+t*.38);dot(g,0,-35,2.3,on?'#fff':'#93612d');g.restore();
  }
  // A footprint distinguishes a pressure plate from the cargo's square seal.
  g.save();g.rotate(.36);
  oval(g,0,4,9,12,'#ffef96');
  for(let j=-1;j<=1;j++)dot(g,j*8,-10+Math.abs(j)*2,3.3,c);
  g.restore();
  g.save();g.translate(23,-25);dot(g,0,0,13,'#122e37','#ffdf78',2);rune(g,i,9,c);g.restore();
  g.restore();
}
function target(g,i,p,t) {
  const [x,y]=xy(p),c=COL[i];
  g.save();g.translate(x,y-1);
  box(g,-36,-34,72,71,19,'#575836','#f5ecc1',2);
  box(g,-34,-35,68,67,17,'#123641',c,5);
  box(g,-26,-27,52,52,13,i?'#64352b':'#08516b',i?'#ffdf93':'#b1ffff',1.8);
  rune(g,i,19,c);
  for(let j=0;j<3;j++)glint(g,Math.sin(t*1.3+2*j)*32,Math.cos(t*1.3+j*2)*32,4,'#fffee0');
  g.restore();
}
function chest(g,i,done) {
  const metal=i?'#ff944b':'#3beaff', shade=i?'#bd4a21':'#057697',ink='#47291b';
  oval(g,0,27,43,16,'#47351e78');
  box(g,-36,-21,72,57,8,'#9f522c',ink,3);
  for(let j=0;j<3;j++) {
    const y=j*13-7;
    box(g,-33,y,66,13,2,grad(g,y,13,'#dd9149','#aa5626'),'#754122',1.3);
    line(g,[-21,y+6,-8,y+5],'#f9c46770',1.7);
  }
  box(g,-37,-37,74,39,10,grad(g,-37,39,'#ffe087','#9e4d27'),ink,3);
  for(let j=0;j<2;j++) {
    const y=-26+12*j;
    line(g,[-33,y,33,y],'#8c451f',2);line(g,[-33,y+2,33,y+2],'#ffe98b8a',1.4);
  }
  for(const side of [-1,1]) {
    const x=side*26;
    box(g,x-6,-37,12,71,4,grad(g,-37,71,metal,shade),ink,1.9);
    box(g,x-6,-37,12,19,4,metal,ink,1.2);
    for(let y=-30;y<32;y+=28)dot(g,x,y,2.1,'#ffefb2');
  }
  box(g,-37,-9,74,11,3,metal,ink,2);
  dot(g,0,-3,18,i?'#6c3322':'#0a4e5d',metal,3);
  if(done) {
    dot(g,0,-3,18,'#207f46','#fff4a0',3);
    line(g,[-9,-4,-2,3,10,-10],'#fffbbb',5);
    glint(g,26,-32,9,'#fff9a5');
  }else rune(g,i,13,metal);
}
// Original explorer mascots, drawn at about 76 px. The water otter has
// round ears, goggles, whiskers and a two-part muzzle. The fox has a white
// tail tip, tall ears, a tuft of hair and a green neckerchief.
function critter(g,i,face,t,bob,mini=false) {
  const ink=i?'#642d22':'#0b3852',fur=i?'#ff8433':'#27badd';
  const cream='#ffefd1',scarf=i?'#2b9956':'#7555bd';
  const blink=(t+i*1.75)%4.4>4.26,dir=face===3?-1:face===1?1:0;
  g.save();
  if(!mini){
    oval(g,0,28,35,12,'#24302160');
    for(const side of [-1,1]) {
      const y=29+side*bob*3;
      oval(g,side*11,y,10,7,'#70442d',ink,2.8);
      oval(g,side*12,y-2,8,4,'#b77942');
    }
    g.translate(0,-bob*5);
    if(i){
      g.save();if(dir<0)g.scale(-1,1);g.rotate(.08*Math.sin(t*4));
      g.beginPath();g.moveTo(-8,18);g.bezierCurveTo(-11,38,-43,27,-41,2);
      g.quadraticCurveTo(-19,4,-8,18);shape(g,fur,ink,2.7);
      poly(g,[-39,4,-27,7,-32,10,-26,14,-36,16],cream);
      g.restore();
    }
    box(g,-19,-1,38,29,11,fur,ink,2.8);
    oval(g,0,16,10,10,cream);
    for(const side of [-1,1])oval(g,side*20,16+side*bob*2,6,9,fur,ink,2.2,side*.47);
    poly(g,[5,9,27,8,34,20,21,17,16,22],scarf,ink,1.9);
    box(g,-20,5,41,10,6,scarf,ink,2);
    dot(g,1,12,4,'#ffda54','#824a24',1.4);
    g.translate(dir*3,0);
  }
  g.translate(0,-10+(mini?0:Math.sin(t*3.25+i)*.85));
  if(i) {
    for(const side of [-1,1]){
      g.save();g.scale(side,1);
      g.beginPath();g.moveTo(8,-13);g.bezierCurveTo(11,-25,23,-32,28,-32);
      g.quadraticCurveTo(35,-22,29,-1);shape(g,fur,ink,3);
      poly(g,[14,-12,26,-26,28,-7],'#934225');
      poly(g,[18,-11,25,-20,26,-8],'#ffbea3');g.restore();
    }
  } else {
    for(const side of [-1,1]) {
      dot(g,side*25,-13,11,'#24b8dd',ink,2.8);dot(g,side*25,-13,6,'#f4b58b');
    }
  }
  const coat=grad(g,-23,43,i?'#ffb24a':'#64e9f5',fur);
  g.beginPath();g.moveTo(-31,2);g.bezierCurveTo(-35,-31,35,-31,31,2);
  g.bezierCurveTo(33,30,-32,30,-31,2);shape(g,coat,ink,3);
  if(i) {
    g.beginPath();g.moveTo(-31,1);g.quadraticCurveTo(-11,0,0,11);
    g.quadraticCurveTo(12,0,31,1);g.quadraticCurveTo(34,17,0,21);
    g.quadraticCurveTo(-31,17,-31,1);shape(g,cream);
    poly(g,[-8,-19,-13,-26,-2,-23,4,-30,8,-22,13,-24,10,-17],fur);
    line(g,[-11,-25,-3,-23,4,-29,8,-22,13,-24],ink,2);
    oval(g,-19,7,6,3,'#ffa18c');oval(g,19,7,6,3,'#ffa18c');
  }else{
    oval(g,0,10,23,11,cream);
    for(const side of [-1,1]) {
      oval(g,side*7,7,10,7,'#fff9da');
      for(let k=0;k<2;k++)line(g,[side*18,7+k*4,side*34,6+k*8],ink,1.7);
    }
    box(g,-25,-22,50,8,4,'#81552e',ink,2);
    for(const side of [-1,1]){
      const x=side*10;
      oval(g,x,-18,11,9,'#fecb49',ink,2);
      oval(g,x,-18,7,6,'#24769a','#fff7ac',1.3);
      line(g,[x-3,-17,x+1,-21],'#b8ffff',2.5);
    }
  }
  for(const side of [-1,1]){
    const x=side*13+dir*2, y=face===0?-3:0;
    if(blink)line(g,[x-3,y,x+3,y],ink,3);
    else {
      oval(g,x,y,4.2,5.9,'#231f22');dot(g,x+1.3,y-2,1.6,'white');
    }
  }
  oval(g,dir,6,4.8,3.2,'#2f2020');
  g.beginPath();g.moveTo(-6,11);g.quadraticCurveTo(-3,14,0,10);
  g.quadraticCurveTo(3,14,6,11);shape(g,null,ink,1.7);
  g.restore();
}
function arrow(g,x,y,d,n,c,ink) {
  g.save();g.translate(x,y);g.rotate(d*Math.PI/2);g.scale(n/20,n/20);
  poly(g,[0,-21,20,0,9,0,9,16,-9,16,-9,0,-20,0],c,ink,2);
  g.restore();
}
function status(s,m,fx) {
  const i=fx.seat;
  if(m.tip?.until>fx.now)return m.tip.text;
  if(s.hint) {
    const a=s.hint.a;
    if(a<0)return '试试撤回或换条路';
    return (Math.floor(a/4)===i?'我':'队友')+'往'+'上右下左'[a%4]+'走一步';
  }
  if(s.stuck)return '试试撤回或换条路';
  if(s.idle>=840)return '即将休息，移动后继续';
  if(s.praise&&s.praise.i!==i)return '队友给你送了颗心！';
  if(s.pads.includes(s.v[i]))return '踩住机关，等队友过桥';
  if(s.pads.includes(s.v[1-i]))return '桥已升起，快推箱过桥';
  if(!s.stage)return i?'推火苗箱到火苗方印':'推水滴箱到水滴方印';
  if(s.doors.length&&!bridgeOpen(s,s.v,s.doors[0])&&s.stage===8)return '水滴箱归位，石门打开';
  return ['','青獭过浅水，踩金盘','橙狐穿荆棘，踩金盘','走上花朵，传到对岸',
    '青獭传送去踩盘架桥','橙狐传送去踩盘架桥','冰面滑箱，落地停住','滑过冰面，等桥升起',
    '穿过石门，推箱归位','先踩火盘，再踩水盘','传到对岸，轮流踩盘','先架桥送水滴箱开门'][s.stage];
}
function hud(g,s,fx,t) {
  const m=fx.mem,seat=fx.seat;
  box(g,17,9,686,74,30,grad(g,9,74,'#194d42','#0a332f'),'#537c56',2.5);
  dot(g,58,46,31,'#996028','#fce28c',2);
  dot(g,58,46,26,'#173a36','#5b3e28',2);
  label(g,String(s.stage+1).padStart(2,'0'),58,46,26,'#ffef9b',900);
  label(g,TITLES[s.stage],99,40,30,'#fff4cd',800,'left');
  for(let k=0;k<12;k++)box(g,101+12*k+Math.floor(k/3)*5,63,9,6,2,k<=s.stage?'#ffdc7d':'#649175');
  for(let b=0;b<2;b++) {
    const x=308+b*66,done=s.v[2+b]===s.goals[b];
    g.save();g.translate(x,47);g.scale(.62,.62);chest(g,b,done);g.restore();
  }
  label(g,filled(s,s.v)+' / 2',449,46,27,'#f1e9bf',800);
  box(g,529,18,156,55,22,'#0d2b2a','#749878',2);
  dot(g,561,45,16,'#debd69','#ffe4a2',2);
  label(g,'?',561,45,26,'#493c24',900);
  label(g,'玩法',626,45,26,'#fff0bb',800);
  box(g,15,749,690,242,38,grad(g,749,242,'#204e44','#0d302e'),'#497961',2);
  dot(g,166,870,90,'#102c2d','#37705e',3);
  dot(g,166,870,39,'#153d36','#75a478',2);
  glint(g,166,870,20,'#c4dfa3');dot(g,166,870,5,'#486547');
  for(let d=0;d<4;d++){
    const [x,cy]=PAD[d],press=m.d?.d===d && fx.now-m.d.at<.135,y=cy+(press?5:0);
    const guided=s.hint?.a===seat*4+d;
    box(g,x-42,cy-34,84,77,21,'#061f22');
    box(g,x-42,y-35,84,72,20,grad(g,y-35,72,guided?'#ffe181':'#458771',guided?'#d9a531':'#285744'),
      guided?'#ffedad':'#76ad83',2.5);
    arrow(g,x,y+2,d,21,guided?'#604919':'#f2f8c3','#274634');
  }
  for(let j=0;j<2;j++) {
    const i=j^seat,x=329+j*174;
    g.save();g.translate(x+20,795);g.scale(.67,.67);critter(g,i,2,t,0,true);g.restore();
    label(g,(j?'队友':'我')+'·'+names[i],x+49,784,24,COL[i],800,'left');
  }
  love(g,673,782,13,'#ff7291');
  label(g,status(s,m,fx),507,830,25,s.hint || m.tip?.until>fx.now?'#ffef8d':'#e3f3c4');
  for(let b=0;b<3;b++) {
    const x=BTNS[b],press=m.btn?.b===b && fx.now-m.btn.at<.18,y=909+(press?5:0);
    const selected=b===2 || b===1 && m.confirm>fx.now;
    const c=selected?'#fff1aa':s.canUndo?'#e4f0c2':'#9cb9a7';
    box(g,x-54,862,108,110,22,'#061e1c');
    box(g,x-54,y-51,108,106,22,grad(g,y-51,106,selected?'#9c7432':'#376550',selected?'#694826':'#234838'),
      selected?'#e5bb62':'#578865',2.4);
    g.save();g.translate(x,y-16);
    if(b===0){
      g.beginPath();g.moveTo(-17,-5);g.lineTo(7,-5);g.bezierCurveTo(25,-5,25,15,6,15);
      g.lineTo(-5,15);shape(g,null,c,4);
      line(g,[-7,-16,-18,-5,-7,6],c,4);
    }else if(b===1){
      g.beginPath();g.arc(0,0,15,-2.6,2.65);shape(g,null,c,4);
      line(g,[-13,-17,-14,-6,-3,-7],c,4);
    }else{
      g.beginPath();g.arc(0,-4,14,Math.PI*.71,Math.PI*2.29);shape(g,null,c,3.5);
      line(g,[-8,7,-6,12,6,12,8,7],c,3.5);line(g,[-4,19,4,19],c,3.2);glint(g,0,-5,7,c);
    }
    g.restore();
    label(g,['撤回',selected?'确认':'重置','提示'][b],x,y+26,25,c);
  }
}
function sync(s,fx) {
  const m=fx.mem,now=fx.now;
  if(m.level!==s.stage) {
    Object.assign(m,{level:s.stage,v:s.v.slice(),feedback:s.feedback.slice(),motion:[],spark:[],
      confirm:0,tip:null,pointer:null,clear:false,open:[false,false],portal:null,
      help:false,heart:null,achieve:null,oldDoors:s.doors.map(p=>bridgeOpen(s,s.v,p))});
  }
  for(let j=0;j<4;j++) {
    if(m.v[j]!==s.v[j]) {
      if(NEXT[m.v[j]].includes(s.v[j]))m.motion[j]={from:m.v[j],at:now};
      else if(j>=2&&Math.abs(s.v[j]-m.v[j])<=14&&(m.v[j]%7===s.v[j]%7||Math.floor(m.v[j]/7)===Math.floor(s.v[j]/7))){
        m.motion[j]={from:m.v[j],at:now,slide:true};fx.sound('dash');
      }else{
        m.motion[j]=null;
        if(j<2&&s.map[s.v[j]]==='u'){m.portal={at:now,p:s.v[j]};fx.sound('bell');}
      }
      if(j>=2 && s.v[j]===s.goals[j-2]) {
        m.spark[j-2]=now;fx.sound('coin');fx.buzz(24);
        m.tip={text:j-2===fx.seat?'送到啦！帮队友看看路':'队友的宝箱到家了！',until:now+1.7};
      }
    }
  }
  for(let i=0;i<2;i++) {
    const b=s.feedback[i];
    if(!b || b.seq===m.feedback[i]?.seq)continue;
    const own=fx.seat===i;
    if(b.reason<0 && own){
      m.bump=now;fx.sound('tick');fx.buzz(13);
      const tips=['','这里走不通','要先踩盘架桥','只能推自己的宝箱','箱子已经归位',
        '这样会把箱子卡住','请先走到箱子旁边',i?'只限青獭通行':'只限橙狐通行','请队友先离开传送花','水滴箱送达才能开门'];
      m.tip={text:tips[-b.reason],until:now+1.65};
    }else if(b.reason===1){fx.sound('pop');if(own)fx.buzz(13);}
    else if(b.reason===0 && own)fx.sound('tap');
    else if(b.reason>=2)m.tip={text:(own?'我':'队友')+(b.reason===2?'撤回了一步':'重置了本关'),until:now+1.4};
  }
  for(const p of s.gates){
    const i=role(s.map[p]),up=bridgeOpen(s,s.v,p);
    if(up && !m.open[i]){fx.sound('good');fx.buzz(18);}
    m.open[i]=up;
  }
  if(s.praise&&s.praise.seq!==m.heart?.seq){
    m.heart={...s.praise,at:now};fx.sound('note6');fx.buzz(12);
  }
  for(const [j,k] of s.doors.entries()){
    const open=bridgeOpen(s,s.v,k);
    if(open&&!m.oldDoors[j]){fx.sound('good');m.tip={text:'石门打开了！',until:now+1.8};}
    m.oldDoors[j]=open;
  }
  if(s.clear && !m.clear){fx.sound('bell');fx.buzz(27);}
  m.clear=!!s.clear;m.feedback=s.feedback.slice();m.v=s.v.slice();
}
function draw(g,s,fx) {
  sync(s,fx);
  const t=fx.reduceMotion?0:fx.now,m=fx.mem,seat=fx.seat;
  g.lineJoin='round';g.lineCap='round';
  staticArt(g,s,m);
  for(let p=0;p<49;p++) {
    const [x,y]=xy(p);
    if(s.map[p]==='~' && p%2===0)glint(g,x+Math.cos(p+t)*19,y-19,3+Math.sin(t*3+p)*2,'#affff790');
    if(s.map[p]==='u'){
      const k=m.portal?.p===p?(fx.now-m.portal.at):1;
      g.save();g.translate(x,y);flower(g,t);
      if(!fx.reduceMotion&&k<.7){g.globalAlpha=1-k/.7;dot(g,0,0,25+60*k,null,'#fff',6);}
      g.restore();
    }
    if(s.doors.includes(p)){g.save();g.translate(x,y);door(g,bridgeOpen(s,s.v,p),t);g.restore();}
    if(s.map[p]==='w' || s.map[p]==='r'){
      const i=role(s.map[p]);g.save();g.translate(x,y);
      dot(g,0,0,22,'#142f36b3',COL[i],2);rune(g,i,15,COL[i]);g.restore();
    }
  }
  for(const k of s.gates) {
    const i=role(s.map[k]),pad=s.pads.find(p=>role(s.map[p])===i);
    const [x,y]=xy(k),[u,v]=xy(pad),on=bridgeOpen(s,s.v,k);
    const color=on?'#fff29d':COL[i];
    g.save();
    line(g,[x,y,u,v],'#063441',7);
    line(g,[x,y,u,v],color+'75',3.5);
    const points=Math.max(1,Math.round(Math.hypot(u-x,v-y)/42));
    for(let j=0;j<points;j++) {
      const progress=(j+((t*1.6)%1))/points;
      dot(g,u+(x-u)*progress,v+(y-v)*progress,on?4:2.9,color);
    }
    g.restore();
    bridge(g,s,k,t);
  }
  for(const k of s.pads)plate(g,s,k,t);
  for(let i=0;i<2;i++)target(g,i,s.goals[i],t);
  let p=s.v[seat];
  for(const d of s.route) {p=arrival(s,NEXT[p][d]);dot(g,...xy(p),5,COL[seat],'#154244',2);}
  if(m.tap && fx.now-m.tap.at<.32) {
    const f=(fx.now-m.tap.at)/.32;
    g.globalAlpha=1-f;dot(g,...xy(m.tap.p),20+f*22,null,'#fff',4);g.globalAlpha=1;
  }
  if(m.pointer)dot(g,m.pointer.x,m.pointer.y,17,'#fffffc36','#fffff48a',2);
  const where=s.v.map((p,j)=>{
    const [x,y]=xy(p),motion=m.motion[j],z=motion && !fx.reduceMotion?Math.min(1,(fx.now-motion.at)/(motion.slide?.27:.14)):1;
    if(z>=1)return [x,y,0];
    const [fromX,fromY]=xy(motion.from),w=(1-z)**2;
    if(motion.slide){
      const xx=x+(fromX-x)*w,yy=y+(fromY-y)*w;
      for(let k=0;k<4;k++)glint(g,xx+(fromX-xx)*k*.2,yy+(fromY-yy)*k*.2+15,8,'#e8fcff');
    }
    return [x+(fromX-x)*w,y+(fromY-y)*w,Math.sin(z*Math.PI)];
  });
  for(const j of [2,3,1-seat,seat]) {
    const [x,y,bob]=where[j],i=j%2;
    g.save();g.translate(x,y);
    if(j>=2){
      g.translate(0,-bob*3);chest(g,i,s.v[j]===s.goals[i]);
      const z=(fx.now-(m.spark[i]??-10))/.95;
      if(z<1 && !fx.reduceMotion) {
        g.globalAlpha=1-z;
        for(let k=0;k<11;k++)glint(g,Math.cos(k*5)*(24+z*48),Math.sin(k*5)*(21+z*50)-23*z,7,'#fffba2');
      }
    }else{
      if(i===seat) {
        oval(g,0,26,35,13,null,'#264334',7);
        oval(g,0,26,35,13,null,'#fff8a1',4);
        if(!fx.reduceMotion && m.bump!==undefined && fx.now-m.bump<.19)g.translate(Math.sin(65*(fx.now-m.bump))*4,0);
      }
      critter(g,i,s.face[i],t,bob);
      if(i===seat) {
        const y=-48+Math.cos(t*5)*2;
        poly(g,[-11,y,11,y,0,y+11],'#fff37b','#3e361e',2.5);
      }
    }
    g.restore();
  }
  if(s.hint && s.hint.a>=0) {
    const i=Math.floor(s.hint.a/4),d=s.hint.a%4,[x,y]=xy(s.v[i]);
    arrow(g,x+X[d]*(42+4*Math.sin(t*6)),y+Y[d]*(42+4*Math.sin(t*6)),d,18,'#ffec61','#563d20');
  }
  for(let j=0;j<16;j++) {
    const y=111+((j*157+t*11)%611),x=(j%2===0?22:698)+Math.sin(j+t*1.3)*11;
    const c=s.stage>=9?'#fcc5ff':'#f4ff8c',shine=1+Math.cos(t*1.7+j*12.4);
    aura(g,x,y,7+5*shine,c+'7a');dot(g,x,y,1+shine,c);
  }
  if(m.heart&&fx.now-m.heart.at<1.62){
    const f=(fx.now-m.heart.at)/1.62,[x,y]=where[1-m.heart.i];
    g.save();g.globalAlpha=Math.min(1,(1-f)*4);
    for(const k of [-1,0,1])love(g,x+k*22,y-46-(fx.reduceMotion?4:42*f)+Math.abs(k)*10,k?9:18,k?'#ffbdd3':'#ff527b');
    g.restore();
  }
  hud(g,s,fx,t);
  if(s.clear)celebrate(g,s,fx,t);
  else if(m.help)guide(g,s,fx,t);
}

function sun(g,x,y,r,c,ink) {
  const pts=[];
  for(let j=0;j<10;j++){
    const d=r*(j%2?.52:1),a=j*Math.PI/5;
    pts.push(x+Math.sin(a)*d,y-Math.cos(a)*d);
  }
  poly(g,pts,c,ink,2.4);
}
function love(g,x,y,r,c) {
  g.beginPath();g.moveTo(x,y+r);
  g.bezierCurveTo(x-2.35*r,y-.48*r,x-.47*r,y-1.52*r,x,y-.68*r);
  g.bezierCurveTo(x+.47*r,y-1.52*r,x+2.35*r,y-.48*r,x,y+r);
  shape(g,c,'#fff5be',1.8);
}
function ice(g){
  box(g,-43,-43,86,86,13,grad(g,-42,83,'#c8fcff','#64c6ef'),'#417991',3);
  poly(g,[-39,-32,0,-40,28,-27,8,-1,-34,26],'#8fdeef');
  line(g,[-32,11,-4,-21],'#f9ffff',5);line(g,[-32,-4,-20,-18],'#fff',4);
  line(g,[20,35,33,21],'#98edfc',4);
  g.save();g.translate(8,8);
  for(let k=0;k<6;k++){
    g.rotate(TAU/6);line(g,[0,0,0,-22],'#26789d',4.5);
    line(g,[-7,-18,0,-11,7,-18],'#26789d',3.6);
  }
  dot(g,0,0,6,'#fff','#317496',2);g.restore();
}
function flower(g,t){
  dot(g,0,3,41,'#3d4556','#754066',2);
  for(let j=0;j<8;j++){
    g.save();g.rotate(j*TAU/8+t*.24);
    oval(g,0,-24,11,18,j%2?'#ffb8bb':'#ff7eab','#9f396e',2);
    line(g,[0,-25,0,-34],'#fff6b8',2.2);g.restore();
  }
  dot(g,0,0,21,'#873587','#fff097',3);
  g.save();g.rotate(-t*1.28);
  g.beginPath();g.arc(0,0,14,.2,5.5);shape(g,null,'#ffedb6',3);
  line(g,[7,-10,12,-7,12,-15],'#ffedb6',3);
  glint(g,0,0,8,'#fff');g.restore();
}
function door(g,open,t){
  for(const d of [-1,1]){
    box(g,d*35-8,-37,16,73,4,grad(g,-37,73,'#c6dead','#5d8771'),'#345449',3);
    box(g,d*35-10,-40,20,15,3,'#d0e6ab','#345449',2);
  }
  if(!open){
    for(let k=-1;k<=1;k++)box(g,k*17-8,-33,16,67,3,grad(g,-32,60,'#b37341','#6e462c'),'#523727',2);
    for(let j of [-22,22])box(g,-31,j-4,62,8,2,'#ffcf62','#654125',2);
  }
  g.save();g.translate(0,open?-29:0);
  if(open)glint(g,Math.sin(t*3)*26,18,7,'#fff6a3');
  dot(g,0,0,18,open?'#187855':'#14404c','#ffdd6b',3);
  if(open)line(g,[-8,-2,-2,5,8,-7],'#f6ffac',4);
  else rune(g,0,13,'#4eedff');
  g.restore();
}
const HELP=[
  ['贴箱往前推','点空地走过去。站到自己箱子后面，','再按方向键，或沿要推的方向滑动。'],
  ['过水帮忙','青獭能走浅水，站上圆盘升桥。','橙狐趁机推箱，把火苗箱送过桥。'],
  ['橙狐探路','这次由橙狐穿过荆棘，站上圆盘。','青獭要推水滴箱过桥。别急着离开。'],
  ['换岸的花','踩上传送花，立刻来到另一朵花上。','两人都要换岸。落地后给对方让路。'],
  ['隔海相助','青獭先用花换岸，穿过浅水踩圆盘。','箱子不能传送，橙狐需要推箱过桥。'],
  ['花间小路','橙狐需要花朵帮忙，才能找到荆棘。','站稳圆盘，等青獭把水滴箱推过桥。'],
  ['一推到底','碰到雪花冰面，箱子会一直滑到陆地。','人可以在冰上停步。给箱子留好路。'],
  ['风霜桥','橙狐会连续滑箱两次。先看好落点。','青獭过水架桥，等橙狐完全通过。'],
  ['箱子是钥匙','把水滴箱送到方印，石门会自动打开。','橙狐对准冰面，把火苗箱推过门。'],
  ['互相架桥','谁先能踩到圆盘，谁先帮忙开路。','过桥后记得回头为搭档架另一座桥。'],
  ['传送与双桥','先借花换岸，让橙狐够到荆棘圆盘。','青獭推箱过桥，再去浅水圆盘接应。'],
  ['终点的约定','先让水滴箱过桥归位，打开石门。','青獭再踩盘，帮橙狐滑箱过桥。']
];
function guide(g,s,fx,t){
  const seat=fx.seat,level=s.stage,chapter=Math.floor(level/3);
  const [title,line1,line2]=HELP[level];
  g.fillStyle='#021925af';g.fillRect(0,0,720,1000);
  box(g,49,111,622,757,38,grad(g,111,757,'#2b6457','#0b2e31'),'#efd184',4);
  label(g,'第 '+(level+1)+' 关 · '+TITLES[level],360,160,30,'#fff6cf',900);
  label(g,'你是'+names[seat]+'，只推'+(seat?'火苗':'水滴')+'箱',360,212,27,COL[seat]);
  box(g,86,249,548,152,23,'#1a403b','#52866c',2);
  const demo=level===1||level===4||level===7?0:level===2||level>=9?1:seat;
  for(let j=0;j<3;j++){
    g.save();g.translate(175+185*j,324);g.scale(1.05,1.05);
    floor(g,j+1,chapter);
    if(!j)critter(g,demo,1,t,0);
    else if(j===1){
      if([3,4,5,10].includes(level))flower(g,t);
      else if([6,7].includes(level))ice(g);
      else if(level===8||level===11)door(g,false,t);
      else if(!level)chest(g,demo,false);
      else{
        dot(g,0,0,36,'#f7c759','#8e642d',3);
        dot(g,0,0,29,'#153d40',COL[demo],3);rune(g,demo,19,COL[demo]);
      }
    }else if([3,4,5,10].includes(level))flower(g,t);
    else if(level===8||level===11)door(g,true,t);
    else if(!level){
      box(g,-34,-34,68,68,15,'#143442',COL[demo],5);
      rune(g,demo,19,COL[demo]);
    }else chest(g,level===6?demo:1-demo,false);
    g.restore();
  }
  for(const x of [267,452])arrow(g,x,323,1,18,'#ffe46e','#734d21');
  label(g,title,360,445,31,'#ffed98',900);
  label(g,line1,360,497,25,'#fffae0');label(g,line2,360,538,25,'#fffae0');
  line(g,[104,576,616,576],'#86aa7c',1.5);
  const desc=['把两只箱子送到方印','全程不重置，撤回不影响',
    '最多推 '+(s.par+2)+' 次，已推 '+s.pushes+' 次'];
  for(let k=0;k<3;k++){
    const ok=k===0?true:k===1?!s.reset:s.pushes<=s.par+2;
    sun(g,147,610+k*44,14,ok?'#ffe26a':'#71947a','#9c693a');
    label(g,desc[k],182,610+k*44,24,ok?'#fff0ad':'#9ebbb4',700,'left');
  }
  label(g,'提示不扣星，撤回和重置影响双方',360,754,23,'#bce7cd');
  box(g,171,783,378,59,26,'#f6d376','#fff5b2',2.5);
  label(g,'轻触返回',360,812,26,'#614228',900);
}
function celebrate(g,s,fx,t){
  const n=+s.album.at(-1),stop=rest(s),done=last(s);
  const h=stop?432:332,y=stop?239:287;
  g.save();g.fillStyle='#0b223482';g.fillRect(0,0,720,1000);
  box(g,74,y,572,h,36,grad(g,y,h,'#205850','#123433'),'#ffe483',3);
  for(let k=0;k<25;k++){
    const a=(k*151)%554+82,b=y-15+((k*147+t*27)%h);
    if(a<130||a>590)glint(g,a,b,k%2?5:9,k%3?'#ffef8d':'#93fff5');
  }
  for(let j=0;j<3;j++){
    const r=(j===1?38:31)+Math.sin(4*t+j)*2;
    sun(g,283+77*j,y+55-Math.abs(j-1)*-7,r,j<n?'#ffdd55':'#587670',j<n?'#fff19b':'#8fb29d');
  }
  const title=done?'遗迹都亮起来了！':stop?'到达新的营地！':['两只宝箱都到家了','这座桥是你们搭的！','好默契，一起出发！'][s.stage%3];
  label(g,title,360,y+134,33,'#fff5cb',900);
  label(g,'推箱 '+s.pushes+' 次    ·    已收集 '+stars(s)+' / 36 星',360,y+183,25,'#d5edc1');
  if(stop){
    label(g,'下一关 · '+TITLES[s.stage+1],360,y+238,26,'#fff1a4',800);
    for(let i=0;i<2;i++){
      const x=232+i*256,mine=s.vote[fx.seat]===i,partner=s.vote[1-fx.seat]===i;
      box(g,x-117,521,234,99,24,i?'#74462f':'#268364',mine?'#ffe774':'#afc385',3);
      label(g,i?'存档收工':'继续探险',x,554,28,'#fff6c2');
      label(g,mine&&partner?'两人已确认':mine?'我确认了':partner?'队友确认了':i?'从下一关续玩':'两人确认即出发',x,594,21,'#fff');
    }
    label(g,Math.ceil(s.clear)+' 秒后继续，双方都选收工即保存',360,644,21,'#ccf1cf');
  }else{
    for(let i=0;i<2;i++){
      g.save();g.translate(163+394*i,y+262);g.scale(.77,.77);critter(g,i,i?3:1,t,0);g.restore();
    }
    label(g,done?'送达全部 24 只宝箱':'下一关 · '+TITLES[s.stage+1],360,y+253,25,'#ffe782');
    label(g,done?'感谢你一路相伴':'马上出发',360,y+294,22,'#bce8de');
  }
  g.restore();
}
