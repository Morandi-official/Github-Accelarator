// 灯庭 • the two couriers enter a little garden between reflections. Each
// closed moon bridge must be crossed while the other stands on a gold ring.
// Once lit, that bridge stays open. The rules have no irreversible dead ends.
import {chapter,dt,floor,round,min,max,clamp,event,at} from './lib.js'
const layouts=[
 ['茶亭','x..#..#.y','.##..1.#.','..G.o.G..','..#0..#..','y.#...#.x'],
 ['纸伞','x...#.y..','.#..#..#.','##G###G##','..0.o.1..','y..#.#..x'],
 ['斜月','x.#..0#y.','..G.#.G..','###.o.###','..G.#.G..','.y#1..#.x'],

 ['听雨','y.#.x.#.x','..##G##..','#.G0o1G.#','..##.##..','x.#.y.#.y'],
 ['青石','x.##.##.y','..G..0G..','y.#.o.#.x','###1..###','x.G...G.y'],
 ['新笋','x..#1.G.y','.#.#.o#.#','y#.G.##.x','.#.#0oG..','..y#..#.x'],

 ['贝床','x#...#..y','.#.0.#.#.','..G.o.G..','.##.1.##.','y.#...#.x'],
 ['沙洲','y..#x.#.x','.#.##G##.','x#G.0o.Gy','.#.##1##.','..y#..#.x'],
 ['渔火','x..G0..#y','.#.#o#.#.','.#.###G#.','.#.#1..#.','y#xG.o.Gx'],

 ['秋扇','xG..0..Gy','.#.###.#.','x#.o.o.#y','.#.#1#.#.','y#.G.G.#x'],
 ['朱砂','x#.y.#x..','.#.#G#.#.','..G0o1G..','.#.#G#.#.','y#.x.#y..'],
 ['雨廊','xG.0##y..','.#.o.G.#.','y###.###x','.#.G.o.#.','..x##1.Gy'],

 ['铸钟','x.#.x.#.y','.##G#G##.','..G0o1G..','y##.#.##x','..#.y.#..'],
 ['风箱','x.#y..#.x','..#.#G#..','#.G0o1G.#','..#G#.#..','y.#..x#.y'],
 ['千轮','x.G0o.G.y','.#.##G#.#','x#..#..Gy','.#G##.#.#','y.#.o1G.x'],

 ['霜林','y..#x..#x','##.##G##.','..G0o1G..','.##G##.##','x#..y#..y'],
 ['雪灯','x.G...G.y','.#.#0#.#.','.#y#o#x#.','.#.#1#.#.','y.G...G.x'],
 ['冻湖','x.#.y.G.x','..##G##.#','y.G0o1G.y','.#.##G#..','x..#..#.x'],

 ['天弦','y..#x.#.x','##G#G##..','..0.o1.Gy','x##.#.###','..G...G.y'],
 ['流萤','x#y.G.0#y','.#.##o.#.','...#.#G..','.##.o1##.','y..G.#x.x'],
 ['织星','y.#x..#.x','.#.#G#.#.','..G0o1G..','.#G#.#G#.','x#.y.#y.x'],

 ['初影','xG..#.y#x','.#.0#G##.','y#.o.o.G.','.#G1#.#..','x#..#.G.y'],
 ['照水','x..G..Gy.','.#.##0#.#','y#G.o.G#x','.#1##.#..','..#x.G.y.'],
 ['归舟','x..#y.#.y','.#G##G#..','x#0.o.1Gx','.#.##G##.','y..#x..Gy']
]
const W=9,H=5,L=W*H
export const dirs=[-W,1,W,-1]
export const coord=n=>[n%W,floor(n/W)]
export const adjacent=(p,d)=>d===1&&p%W===W-1||d===3&&p%W===0?-1:p+dirs[d]
export const courts=layouts.map(([name,...rows],j)=>{
  if(rows.some(q=>q.length!==W))throw Error('庭院宽度 '+j)
  const map=rows.join(''),gates=[],lights=[],pads=[]
  for(let k=0;k<L;k++){
    if(map[k]==='G')gates.push(k)
    if(map[k]==='x'||map[k]==='y')lights.push([k,map[k]==='y'?1:0])
    if(map[k]==='o')pads.push(k)
  }
  return {name,map,gates,lights,pads,start:[map.indexOf('0'),map.indexOf('1')]}
})
export const inside=(z,j)=>j>=0&&j<L&&z.map[j]!=='#'
export const shut=(z,m,k)=>z.map[k]==='G'&&!(m.open&(1<<z.gates.indexOf(k)))
export const onPad=(z,m,i)=>z.map[m.pos[i]]==='o'
export const needed=(z,m,i)=>z.lights.filter(([k,v],j)=>v===i&&!(m.keys&(1<<j))).map(([k])=>k)
export function enterCourt(s,tier){
  const g=s.g,id=chapter(s.scene)*3+tier,z=courts[id]
  g.mode='court';g.elapsed=0;g.bits=0;g.points=[]
  g.court={id,pos:[...z.start],keys:0,open:0,lead:tier%2,cool:[0,0],steps:0,signal:-1,request:0}
  s.shots=[];s.risks=[]
  for(const p of s.p){p.attack=p.hold=p.mx=p.my=p.u=p.v=0;p.extra=p.auto=false}
  event(s,s.p[0],'open')
}
// Find the next useful move without teleporting the player. Waiting on an open
// gate or backtracking never blocks the search. A bot can be the helper or lead.
function route(z,m,from,to,locked){
  if(!to.length)return null
  if(to.includes(from))return []
  const came=new Int8Array(L).fill(-1),q=[from]
  came[from]=4
  for(let n=0;n<q.length;n++){
    const k=q[n]
    for(let d=0;d<4;d++){
      const t=adjacent(k,d)
      if(!inside(z,t)||came[t]!==-1||locked&&shut(z,m,t))continue
      came[t]=d
      if(to.includes(t)){
        const path=[]
        for(let v=t;v!==from;v-=dirs[came[v]])path.unshift([came[v],v])
        return path
      }
      q.push(t)
    }
  }
  return null
}
export function plan(m){
  const z=courts[m.id],paths=[0,1].map(i=>{
    const goals=needed(z,m,i)
    if(!goals.length)return []
    return route(z,m,m.pos[i],goals,true)??route(z,m,m.pos[i],goals,false)??[]
  })
  const locked=paths.map(p=>p.some(([,k])=>shut(z,m,k)))
  let lead=locked[m.lead]?m.lead:locked[1-m.lead]?1-m.lead:-1
  if(m.request>0&&m.signal>=0)lead=m.signal
  const helper=lead<0?-1:1-lead
  if(helper>=0){
    const p=route(z,m,m.pos[helper],z.pads,true)
    if(p)paths[helper]=p
  }
  return paths.map((q,i)=>{
    const step=q[0],wait=step&&shut(z,m,step[1])&&!onPad(z,m,1-i)
    const dir=!step||wait?-1:step[0]
    return {d:dir,next:dir<0?-1:step[1],helper:helper===i,hold:helper===i&&onPad(z,m,i),wait:!!wait,goal:q.length?q[q.length-1][1]:-1}
  })
}
export function courtMove(s,i,d){
  const g=s.g,m=g.court,z=courts[m.id]
  if(m.cool[i]||g.elapsed<.18)return
  if(d===4)d=plan(m)[i].d
  if(d<0)return
  const v=adjacent(m.pos[i],d)
  if(!inside(z,v))return
  if(shut(z,m,v)){
    if(!onPad(z,m,1-i)){
      m.signal=i;m.request=1.65
      m.cool[i]=.12;event(s,s.p[i],'miss',i)
      return
    }
    m.open|=1<<z.gates.indexOf(v)
    m.lead=1-i;m.signal=-1;m.request=0
    event(s,s.p[i],'seal',i)
  }
  m.cool[i]=.15
  m.pos[i]=v;m.steps++
  const t=z.lights.findIndex(([k,j])=>v===k&&i===j)
  if(t>=0&&!(m.keys&(1<<t))){
    m.keys|=1<<t
    event(s,s.p[i],'hook',i)
    if(m.keys===(1<<z.lights.length)-1){g.bits=3;g.wait=.7}
  }
}
export function courtTick(s){
  const g=s.g,m=g.court
  for(let i=0;i<2;i++)m.cool[i]=max(0,m.cool[i]-dt)
  m.request=max(0,m.request-dt)
  if(m.request<=0)m.signal=-1
  if(g.bits===3&&g.wait<=0){
    g.merit++;g.bits=0;g.court=null;g.elapsed=0
    event(s,s.p[0],'link')
    if(s.seal){
      s.seal=null;g.mode='fight'
      for(const p of s.p){p.inv=2.5;p.spell=0}
    }else{
      g.mode='rest';g.wait=1.5
    }
  }
}
export function courtBot(s,i){
  if(s.g.bits===3||s.g.elapsed<1.9||s.tick%16!==(i?8:0))return
  const d=plan(s.g.court)[i].d
  if(d>=0)return {k:'garden',v:d}
}
