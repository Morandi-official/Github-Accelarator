// Coordinates are local to the current archive. While underground both players
// share one physical floor. Nothing is streamed or rebuilt as they walk a hall.
import {sq,rand,clamp} from './world.js';
export const CELL=131, VX=6040,VY=6560;
const defs=[
 {
  name:'苔钟苗圃',i:1,theme:'root',icon:'叶',hazard:'刺藤',
  floor:['#23555b','#436d65','#44776a'],wall:['#488e68','#246056','#193d4a'],glow:'#baf679',ink:'#132f3e',
  rooms:{S:[17,24,3,2],L:[5,20,3,3],R:[29,20,3,3],A:[17,14,4,3],B:[7,6,4,3],C:[26,5,3,3],T:[2,12,1,1],U:[32,11,1,1]},
  lines:[
   ['S',10,24,10,20,'L'],['S',24,24,24,20,'R'],['L',5,14,'A'],['R',29,14,'A'],
   ['A',17,6,'B'],['B',7,10,13,10,13,14,'A'],['A',21,14,21,5,'C'],
   ['B',17,6,17,2,26,2,'C'],['L',2,20,'T'],['R',32,20,'U']
  ],
  traps:[[10,22],[24,21],[5,15],[29,16],[17,9],[21,10],[13,10],[17,3],[14,6],[32,14]]
 },
 {
  name:'沉歌剧院',i:2,theme:'reef',icon:'潮',hazard:'潮泡',
  floor:['#244a76','#345e88','#3a6790'],wall:['#779cd9','#4b629a','#33396b'],glow:'#78f7ee',ink:'#152546',
  rooms:{S:[4,14,3,3],L:[11,5,3,3],R:[11,23,3,3],A:[19,14,4,3],B:[28,6,4,3],C:[31,21,4,4],T:[21,3,1,1],U:[22,24,2,1]},
  lines:[
   ['S',4,5,'L'],['S',4,23,'R'],['L',11,10,19,10,'A'],['R',11,18,19,18,'A'],
   ['L',15,5,15,3,'T'],['R',16,23,16,24,'U'],['A',24,14,24,6,'B'],
   ['A',24,14,24,21,'C'],['B',32,6,32,14,31,14,'C'],['S',11,14,11,10,'L']
  ],
  traps:[[4,9],[4,19],[8,5],[14,10],[14,18],[16,4],[11,14],[24,12],[24,18],[32,11],[31,15],[18,24],[26,21]]
 },
 {
  name:'灰烬天梯',i:3,theme:'forge',icon:'焰',hazard:'喷火口',
  floor:['#654549','#79574e','#825f50'],wall:['#bc8050','#805356','#563847'],glow:'#ffc566',ink:'#352338',
  rooms:{S:[5,24,3,2],L:[16,25,3,2],R:[6,15,3,3],A:[17,13,4,3],B:[28,19,4,4],C:[27,5,4,3],T:[6,5,2,2],U:[34,11,1,2]},
  lines:[
   ['S',11,24,11,25,'L'],['S',5,20,6,20,'R'],['L',16,19,17,19,'A'],['R',11,15,11,13,'A'],
   ['A',22,13,22,19,'B'],['B',28,11,27,11,'C'],['B',32,19,34,19,'U'],['R',6,9,6,5,'T'],
   ['T',15,5,15,13,'A'],['A',17,5,'C'],['L',23,25,23,19,'B']
  ],
  traps:[[10,24],[6,19],[13,25],[16,21],[11,14],[6,9],[10,5],[17,8],[20,5],[22,16],[28,13],[27,9],[34,15],[19,25]]
 },
 {
  name:'鲸腹邮局',i:0,theme:'whale',icon:'信',hazard:'墨涡',
  floor:['#413e72','#504b82','#5c538b'],wall:['#a685c0','#665698','#363560'],glow:'#ffcfec',ink:'#201d48',
  rooms:{S:[18,26,3,2],L:[5,23,3,3],R:[31,23,3,3],A:[18,16,4,3],B:[6,8,4,3],C:[30,8,4,3],E:[18,5,4,3],T:[2,15,1,2],U:[34,15,1,2]},
  lines:[
   ['S',12,26,12,23,'L'],['S',24,26,24,23,'R'],['L',5,16,'A'],['R',31,16,'A'],
   ['A',11,16,11,8,'B'],['A',25,16,25,8,'C'],['B',6,5,'E'],['C',30,5,'E'],
   ['L',2,23,'T'],['R',34,23,'U'],['B',2,8,'T'],['C',34,8,'U'],['A','E']
  ],
  traps:[[12,25],[24,25],[9,23],[27,23],[5,18],[31,18],[9,16],[27,16],[11,11],[25,11],[18,10],[12,5],[24,5],[34,19],[2,12]]
 }
];
function construct(d,n){
 const w=38,h=30,tiles=new Uint8Array(w*h),sites={};
 const tile=(x,y)=>tiles[y*w+x]=1;
 function pave(x,y,v=1){
   for(let i=-v;i<=v;i++)for(let j=-v;j<=v;j++)if(x+i>0&&y+j>0&&x+i<w-1&&y+j<h-1)tile(x+i,y+j);
 }
 for(const [id,[x,y,a,b]] of Object.entries(d.rooms)){
   for(let i=x-a;i<=x+a;i++)for(let j=y-b;j<=y+b;j++){
     if((a<3||Math.abs(x-i)+Math.abs(y-j)<a+b)&&i>0&&j>0&&i<w-1&&j<h-1)tile(i,j);
   }
   sites[id]={x:VX+x*CELL,y:VY+y*CELL,i:d.i};
 }
 for(const line of d.lines){
   let [x,y]=d.rooms[line[0]];
   for(let j=1;j<line.length;j++){
     const knot=line[j];
     const [a,b]=typeof knot==='string'?d.rooms[knot]:[knot,line[++j]];
     while(x!==a||y!==b){
       if(x!==a)x+=Math.sign(a-x);else y+=Math.sign(b-y);
       pave(x,y,1);
     }
   }
 }
 const neighbors=Array.from(tiles,(open,k)=>open?[k+1,k+w,k-1,k-w].filter(i=>tiles[i]):[]);
 const map={...d,n,w,h,tiles,sites,neighbors,paths:new Map()};
 map.traps=d.traps.map(([x,y],k)=>({x:VX+x*CELL,y:VY+y*CELL,start:(k*39+n*11)%130}));
 return map;
}
export const VAULTS=defs.map(construct);
export const activeVault=s=>s.dive>=0?VAULTS[s.dive]:null;
export function cell(m,p){return Math.round((p.x-VX)/CELL)+Math.round((p.y-VY)/CELL)*m.w}
export function center(m,k){return {x:VX+(k%m.w)*CELL,y:VY+(k/m.w|0)*CELL,i:m.i}}
function free(m,x,y,r=21){
 const a=Math.round((x-r-VX)/CELL),b=Math.round((x+r-VX)/CELL);
 const c=Math.round((y-r-VY)/CELL),d=Math.round((y+r-VY)/CELL);
 return m.tiles[a+c*m.w]&&m.tiles[a+d*m.w]&&m.tiles[b+c*m.w]&&m.tiles[b+d*m.w];
}
export function vaultMove(m,o,dx,dy,r){
 if(free(m,o.x+dx,o.y,r))o.x+=dx;
 if(free(m,o.x,o.y+dy,r))o.y+=dy;
}
export function clearLine(m,a,b,r=16){
 const d=Math.ceil(Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))/35);
 for(let j=1;j<d;j++)if(!free(m,a.x+(b.x-a.x)*j/d,a.y+(b.y-a.y)*j/d,r))return false;
 return true;
}
function routes(m,dest){
 if(m.paths.has(dest))return m.paths.get(dest);
 const next=new Int16Array(m.w*m.h).fill(-1),q=[dest];next[dest]=dest;
 for(let j=0;j<q.length;j++){
   const k=q[j];
   for(const i of m.neighbors[k]||[])if(next[i]===-1){next[i]=k;q.push(i)}
 }
 if(m.paths.size>=36)m.paths.delete(m.paths.keys().next().value);
 m.paths.set(dest,next);return next;
}
export function hallPath(m,p,goal,steps=75){
 const end=cell(m,goal),next=routes(m,end),a=[];
 for(let k=cell(m,p);k!==end&&a.length<steps;){
   k=next[k];if(k==null||k<0)return [];
   a.push(k===end?goal:center(m,k));
 }
 return a;
}
export function hallTurn(m,p,goal){
 if(sq(p,goal)<460**2&&clearLine(m,p,goal,30))return goal;
 const path=hallPath(m,p,goal,6);
 for(let j=path.length-1;j>=0;j--)if(clearLine(m,p,path[j],28))return path[j];
 return center(m,cell(m,p));
}
export const trapBeat=(s,o)=>(s.t+o.start)%130;
