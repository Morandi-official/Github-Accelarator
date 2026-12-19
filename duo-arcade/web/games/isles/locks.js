// Paper mechanisms are synchronized as small arrays. The layout and solution
// tables stay local to each client and the server; no bitmap travels in a save.
import {rand} from './world.js';
const cache=new Map();
const D=[[1,0],[0,1],[-1,0],[0,-1]];
const spin=(a,n)=>((a<<n)|(a>>(4-n)))&15;
export const turn=(mask,n=1)=>spin(mask,n&3);
export function gridStep(id,k,w,h) {
  const x=id%w+D[k][0],y=(id/w|0)+D[k][1];
  return x<0||x>=w||y<0||y>=h?-1:y*w+x;
}
const pipePlans=[
  [5,3,[0,1,6,5,10,11,12,7,2,3,8,9,14]],
  [6,4,[0,1,7,6,12,18,19,13,14,8,2,3,4,10,9,15,21,22,16,17,23]],
  [6,5,[0,6,12,18,24,25,19,13,7,1,2,8,9,3,4,5,11,10,16,15,14,20,26,27,21,22,28,29]],
  [6,5,[0,1,2,8,7,6,12,18,24,25,19,13,14,20,26,27,21,15,9,3,4,5,11,10,16,17,23,22,28,29]]
];
function makePipe(level,r){
 const [w,h,path]=pipePlans[level%pipePlans.length];
 const a=Array(w*h).fill(0);a[0]=4;a[w*h-1]=1;
 for(let j=1;j<path.length;j++){
   const x=path[j-1],y=path[j],k=D.findIndex((_,d)=>gridStep(x,d,w,h)===y);
   a[x]|=1<<k;a[y]|=1<<((k+2)%4);
 }
 const owner=a.map((v,j)=>(j%w+(j/w|0)+level)&1);
 const seals=path.filter((_,i)=>i>0&&i<path.length-1&&i%5===3);
 const start=a.map(v=>turn(v||3,1+(r()*3|0)));
 if(start[0]===a[0])start[0]=turn(start[0]);
 return {a,w,h,start,owner,seals};
}
export function water(m,b){
 const lit=Array(b.length).fill(0),queue=[];
 if(b[0]&4){lit[0]=1;queue.push(0)}
 for(let j=0;j<queue.length;j++){
   const p=queue[j];
   for(let k=0;k<4;k++)if(b[p]&(1<<k)){
     const n=gridStep(p,k,m.w,m.h);
     if(n>=0&&!lit[n]&&(b[n]&(1<<((k+2)%4)))){queue.push(n);lit[n]=1}
   }
 }
 return lit;
}
// The two skaters can stop against each other. Reverse breadth-first search
// gives a cooperative route even after a player picks an unexpected direction.
const iceMaps=[
 ['...#....','.#...#..','...#...#','..#...#.','....#...','.#......'],
 ['....#...','.#....#.','...#....','#....#..','..#....#','.....#..'],
 ['...#..#.','.#...#..','....#...','..#....#','.#...#..','...#....'],
 ['..#.....','....#.#.','.#.#....','.....#..','#.#....#','....#...']
];
export function skate(m,b,h,k){
 let i=b[h],n=i;
 for(;;){
   n=gridStep(i,k,m.w,m.h);
   if(n<0||m.wall[n]||n===b[1-h])return i;
   i=n;
 }
}
const iceKey=b=>b[0]+b[1]*48;
function makeIce(level,r){
 const wall=iceMaps[level%iceMaps.length].join('').split('').map(v=>v==='#'?1:0);
 const m={w:8,h:6,wall,start:[0,47]},n=48*48;
 const prev=Array.from({length:n},()=>[]),seen=new Int16Array(n).fill(-1);
 const q=[m.start];seen[iceKey(m.start)]=0;
 let far=0;
 for(let j=0;j<q.length;j++){
   const b=q[j],old=iceKey(b);
   for(let h=0;h<=1;h++)for(let k=0;k<4;k++){
     const pos=skate(m,b,h,k);if(b[h]===pos)continue;
     const next=b.slice();next[h]=pos;
     const p=iceKey(next);prev[p].push([old,h,k]);
     if(seen[p]===-1){seen[p]=seen[old]+1;far=Math.max(far,seen[p]);q.push(next)}
   }
 }
 const need=Math.min(far-1,8+level*3);
 const candidates=q.filter(b=>seen[iceKey(b)]===need&&b[0]!==0&&b[1]!==47);
 m.a=candidates.length?candidates[r()*candidates.length|0]:q[q.length-1];
 const dist=new Int16Array(n).fill(-1),best=[],to=[iceKey(m.a)];
 dist[to[0]]=0;
 for(let j=0;j<to.length;j++){
   const i=to[j];
   for(const [n,h,d] of prev[i])if(dist[n]<0){
     dist[n]=dist[i]+1;to.push(n);best[n]=[h,d];
   }
 }
 m.dist=dist;m.best=best;return m;
}
export function iceCost(m,b){return m.dist[iceKey(b)]}
const songs=[
 [0,1,3,2,1,0],
 [1,3,4,3,2,0,2,1],
 [3,1,2,0,3,2,4,1,3,1],
 [2,3,1,3,4,2,0,1,4,2,3,2]
];
function makeSong(level){
 const a=songs[level%songs.length],owner=a.map((_,j)=>(level+j+(j/4|0))&1);
 return {a,owner,start:[0]};
}
const layouts=[
 ['AABBCC','AABBCC','DDDEFF','DEEEFF'],
 ['AABBCC','ABBCCD','AEEFFD','EEFFDD'],
 ['AAABCC','ADDBBC','DDEBFC','EEEFFF']
];
// Each cargo stamp is represented by the cell under its gold handle and a
// clockwise turn. A handle may be inside the bounding box of an L or a T.
function makeCargo(level,r){
 const rows=layouts[level%layouts.length],w=6,h=4;
 const pieces=[],a=[],pattern=rows.join('');
 const flip=r()<.5;
 for(let j=0;j<6;j++){
   const cells=[];
   for(let i=0;i<w*h;i++)if(pattern[i]==='ABCDEF'[j])cells.push([flip?w-1-i%w:i%w,i/w|0]);
   const handle=cells[1],shape=cells.map(([x,y])=>[x-handle[0],y-handle[1]]);
   const rot=r()*4|0;
   pieces.push(shape.map(([x,y])=>rotate(x,y,rot)));
   a.push(handle[0]+handle[1]*6+((4-rot)&3)*24);
 }
 return {w,h,pieces,a,owner:a.map((_,i)=>(i+level)&1),start:a.map(()=>-1)};
}
function rotate(x,y,d){
 return d===0?[x,y]:d===1?[-y,x]:d===2?[-x,-y]:[y,-x];
}
export const stampShape=(m,j,d)=>m.pieces[j].map(([x,y])=>rotate(x,y,d));
export function cargoCells(m,j,id){
 if(id<0)return [];
 const x=id%6,y=(id%24)/6|0,d=id/24|0;
 return m.pieces[j].map(([a,b])=>{
   const [u,v]=rotate(a,b,d),i=u+x,k=v+y;
   return i<0||k<0||i>=6||k>=4?-1:i+6*k;
 });
}
export function parcels(m,b){
 const cells=Array.from({length:24},()=>[]);
 for(let i=0;i<b.length;i++)for(const j of cargoCells(m,i,b[i]))if(j>=0)cells[j].push(i);
 return cells;
}
// Brass dials. Each key also winds the gear connected to it by the chain.
// Targets are generated by actually turning the mechanisms, never by chance.
export function gear(m,b,i){
 const a=b.slice();a[i]=(a[i]+1)%4;
 for(const j of m.follow[i])a[j]=(a[j]+1)%4;
 return a;
}
function dialKey(b){
 let a=0;for(let j=b.length-1;j>=0;j--)a=a*4+b[j];return a;
}
function makeGear(level,r){
 const follow=[
   [[1],[2],[3],[]],
   [[1],[2],[0,3],[4],[1]],
   [[1,3],[2],[4],[2],[5],[1,3]]
 ][level%3];
 const n=follow.length,owner=follow.map((_,j)=>(j+level)&1);
 const start=follow.map(()=>r()*4|0),m={n,owner,start,follow};
 let target=start;
 for(let j=0;j<n;j++){
   const k=1+(r()*3|0);
   for(let i=0;i<k;i++)target=gear(m,target,j);
 }
 if(dialKey(target)===dialKey(start))target=gear(m,target,0);
 const q=[target],best=new Int8Array(4**n).fill(-1);
 best[dialKey(target)]=-2;
 for(let j=0;j<q.length;j++){
   const b=q[j];
   for(let k=0;k<n;k++){
     const p=b.slice();p[k]=(p[k]+3)%4;
     for(const u of follow[k])p[u]=(p[u]+3)%4;
     const key=dialKey(p);
     if(best[key]===-1){best[key]=k;q.push(p)}
   }
 }
 return {...m,a:target,best};
}
// Each witness knows only one detail. Two seals are required, one per player.
const depositions=[
 {
  scene:'蜂房里的假邮差',question:['谁带走了空信袋？','信袋送往哪一座岛？'],
  choices:[['刺芽','礁蟹','萤蛾'],['春日谷','雾雪台','月牙湾']],a:[1,1],
  notes:['守门蜂说，来客没有翅膀，横着走。','袋里有一块化了一半的雪。','它问我，哪条海路最靠近松林？'],
 },
 {
  scene:'潮湿的值班簿',question:['哪一班船没有遇险？','它从哪座灯塔离港？'],
  choices:[['晨雾号','午茶号','星夜号'],['月牙湾','落日岛','夜明礁']],a:[1,0],
  notes:['天亮前和入夜后，两艘船都抛了锚。','平安的船从弯月形的港口离开。','船票背面还有泡芙船长的茶渍。'],
 },
 {
  scene:'熔炉失窃案',question:['是谁留下爪印？','它为什么钻进炉膛？'],
  choices:[['飞龙','霜狼','金甲虫'],['想偷走铁矿','想烤干信笺','想找鸟蛋']],a:[0,1],
  notes:['爪痕旁有金红的鳞和半截烧焦的羽毛。','炉里的矿石一块也没少。','架上晾满了浸过海水的邮票。'],
 },
 {
  scene:'被划掉的地址',question:['第十三处地址在哪里？','这封信要寄给谁？'],
  choices:[['一座孤岛','鲸的背上','海底礁石'],['船长泡芙','灯塔长阿榆','送信的人']],a:[1,2],
  notes:['地址会浮出水面，背上还会喷泉。','每一张邮票，都有白鸟的脚印。','落款写着，跑了十二站的你也该收信了。'],
 },
];
function makeLetters(level,r){
 const e=depositions[level%depositions.length],a=[],choices=[];
 for(let h=0;h<2;h++){
   const k=r()*3|0;
   choices.push(e.choices[h].map((v,i)=>e.choices[h][(i+k)%3]));
   a[h]=(e.a[h]+3-k)%3;
 }
 return {...e,choices,a,start:[-1,-1]};
}
const builders={pipe:makePipe,ice:makeIce,song:makeSong,cargo:makeCargo,gear:makeGear,letter:makeLetters};
export const LOCK_NAMES={pipe:'折光回路',ice:'浮冰棋',song:'回声风铃',cargo:'船舱拼图',gear:'星轨仪',letter:'邮局推理'};
export function lockMeta(code,seed){
 const key=code+'/'+(seed>>>0);if(cache.has(key))return cache.get(key);
 const [kind,k]=code.split(':'),level=+k;
 const m=builders[kind](level,rand(seed^Math.imul(138281,level+1)));
 m.kind=kind;m.level=level;
 if(cache.size>=100)cache.delete(cache.keys().next().value);
 cache.set(key,m);return m;
}
export function newLock(code,seed){
 const m=lockMeta(code,seed);
 return {b:m.start.slice(),moves:0,wrong:0,last:0,light:0,helper:0};
}
export function solved(m,b){
 switch(m.kind){
 case 'pipe':{
   const lit=water(m,b),last=b.length-1;
   return !!((b[last]&1)&&lit[last]&&m.seals.every(i=>lit[i]));
 }
 case 'song':return b[0]===m.a.length;
 case 'cargo':return parcels(m,b).every(c=>c.length===1);
 default:return b.every((v,i)=>v===m.a[i]);
 }
}
// Returns an ordinary legal move. Used for progressive hints and for both
// members of a practice pair, so assistance never bypasses a puzzle.
export function recommendation(m,b,seat=-1){
 let i=-1,h=-1,d=0;
 switch(m.kind){
 case 'ice':{
   const next=m.best[iceKey(b)];if(!next)return;
   [h,i]=next;break;
 }
 case 'song':i=m.a[b[0]];h=m.owner[b[0]];break;
 case 'gear':i=m.best[dialKey(b)];h=m.owner[i];break;
 case 'letter':
   h=seat<0?(b[0]===m.a[0]?1:0):seat;
   if(b[h]===m.a[h])return;
   i=m.a[h];break;
 default:{
   i=m.a.findIndex((v,j)=>v!==0&&v!==b[j]&&(seat<0||m.owner[j]===seat));
   if(m.kind==='cargo'){
     i=m.a.findIndex((v,j)=>v!==b[j]&&(seat<0||m.owner[j]===seat));
     d=m.a[i];
   }
   if(i<0)return;
   h=m.owner[i];
 }
 }
 if(h==null||h<0||i<0||seat>=0&&seat!==h)return;
 return {h,i,d};
}
// Status values: ignored, changed, try another move, or finished.
export function tryLock(m,l,h,i,d=0){
 if(!Number.isInteger(i)||!Number.isInteger(d)||i<0||i>36)return 0;
 const b=l.b;let wrong=false;
 if(m.kind==='ice'){
   if(i>3)return 0;
   const end=skate(m,b,h,i);
   if(b[h]===end)return 0;
   const next=b.slice();next[h]=end;
   if(iceCost(m,next)<0)wrong=true;
   else l.b=next;
 }else if(m.kind==='song'){
   if(i>4||m.owner[b[0]]!==h)return 0;
   if(i===m.a[b[0]])b[0]++;
   else {wrong=true;b[0]-=b[0]%4}
 }else if(m.kind==='letter'){
   if(i>2||b[h]===m.a[h])return 0;
   if(i!==m.a[h])wrong=true;else b[h]=i;
 }else{
   if(m.owner[i]!==h)return 0;
   if(m.kind==='gear')l.b=gear(m,b,i);
   if(m.kind==='pipe')b[i]=turn(b[i]);
   if(m.kind==='cargo'){
     if(d< -1||d>95||d===b[i]||cargoCells(m,i,d).includes(-1))return 0;
     b[i]=d;
   }
 }
 l.moves++;l.last=h+1;l.light=i;l.wrong=wrong?h+1:0;
 if(wrong)return 2;
 return solved(m,l.b)?3:1;
}
