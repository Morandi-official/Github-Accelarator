// One optional two-player light circuit per hour. Each row is the entrance
// height followed by the exit height in each of seven columns. Successive
// bends are separated so the beam can never bypass a tile or reach a fork.
const PATH=[
  '11222111','22001122','02220033',
  '30033002','01113300','33002200',
  '20033111','03322003','31100223',
  '00221133','13300220','30033003'
]
export const SPIRITS=['潮汐鲸','琉璃蛾','雪羽雀','月牙猫']
const mod=(n,m)=>(n%m+m)%m
const hour=s=>Math.floor(s.room/3)
const version=1
function toss(seed,k){
  let b=Math.imul(seed^(k+43),0x21f0aaad)
  b=Math.imul(b^b>>>15,0x735a2d97)
  return (b^b>>>15)>>>0
}
export function circuit(s){
  const id=hour(s),h=toss(s.seed,id)
  const rows=Array.from(PATH[id],n=>h&1?3-Number(n):Number(n))
  if(h&2)rows.reverse()
  const route=[]
  for(let x=0;x<7;x++){
    const delta=Math.sign(rows[x+1]-rows[x])
    for(let y=rows[x];;y+=delta){
      const a=y===rows[x]?2:delta>0?3:1
      const b=y===rows[x+1]?0:delta>0?1:3
      const size=Math.abs(a-b)===2?2:4
      route.push({x,y,a,b,size,side:(route.length+(h>>>2))%2,relay:false})
      if(y===rows[x+1])break
    }
  }
  // The brass, frost and night chapters introduce prisms which pass from
  // one traveler to the other on every quarter-turn.
  const n=Math.floor(id/3)
  const elbows=route.filter(tile=>tile.size===4)
  for(let j=0;j<n;j++){
    const left=Math.floor(j*elbows.length/n),right=Math.floor((j+1)*elbows.length/n)
    elbows[left+toss(h,j)%(right-left)].relay=true
  }
  return route
}
export function owner(q,tile,j){
  return tile.side^(tile.relay?q.turn[j]&1:0)
}
export function canWeave(s){
  if(s.ride||s.trial||s.knot||s.walk||s.anim||s.result||s.sigils&1<<hour(s))return false
  const [a,b]=s.p
  // Every player must be standing on the same closed altar. Caller checks
  // the altar type before presenting the action or accepting the packet.
  return a.ground&&b.ground&&a.n===b.n&&s.open<a.n
}
export function invite(s,i,a){
  if(!canWeave(s)||a.r!==s.room||a.n!==s.p[i].n)return
  if(!s.offer){
    if(a.cancel)return
    s.offer={by:i,until:s.t+9}
  }else if(s.offer.by===i){
    if(a.cancel===true)s.offer=null
  }else if(!a.cancel){
    const route=circuit(s),h=toss(s.seed,hour(s)+13)
    const turn=route.map((f,j)=>f.relay?1+(toss(h,j)%2):toss(h,j)%f.size)
    for(const side of [0,1]){
      const j=route.findIndex(f=>!f.relay&&f.side===side)
      if(j!==-1)turn[j]=route[j].size-1
    }
    s.knot={v:version,id:++s.seq,turn,steps:[0,0],ideal:route.reduce((n,f,j)=>n+mod(-turn[j],f.size),0),
      auto:0,next:[s.t+.46,s.t+.46],finish:0}
    s.offer=null;s.fx=[]
    for(const p of s.p){p.auto=false;p.dir=p.jump=p.run=p.u=p.buffer=p.tap=0}
  }
}
function act(s,i,route,j){
  const q=s.knot,f=route[j]
  if(!f||owner(q,f,j)!==i)return
  q.turn[j]=(q.turn[j]+1)%f.size
  q.steps[i]++
  q.next[i]=s.t+.39
  if(!q.turn.some(Boolean)){
    const bit=1<<hour(s)
    q.finish=s.t+2.3
    s.sigils|=bit
    if(q.steps[0]+q.steps[1]===q.ideal)s.flawless|=bit
  }
}
export function knotInput(s,i,a){
  const q=s.knot
  if(q.finish||a.id!==q.id)return
  if(a.k==='leave'){s.knot=null;return}
  if(a.k==='guide'){
    q.auto^=1<<i
    q.next[i]=s.t+.25
  }else if(a.k==='turn'&&Number.isInteger(a.j)&&a.j>=0&&a.j<q.turn.length){
    const route=circuit(s)
    if(owner(q,route[a.j],a.j)!==i)return
    q.auto&=~(1<<i)
    act(s,i,route,a.j)
  }
}
function nextTurn(s,i){
  const q=s.knot,route=circuit(s)
  for(let n=0;n<route.length;n++){
    const j=i?route.length-1-n:n
    if(q.turn[j]&&owner(q,route[j],j)===i)return {route,j}
  }
}
export function knotBot(s,i){
  const q=s.knot
  if(q.finish||q.auto&1<<i||q.next[i]>s.t)return
  const next=nextTurn(s,i)
  if(next)return {k:'turn',id:q.id,j:next.j}
}
export function advanceKnot(s){
  const q=s.knot
  if(q.finish){
    if(q.finish<=s.t)s.knot=null
    return
  }
  for(const i of [0,1])if((q.auto&1<<i)&&q.next[i]<=s.t){
    const next=nextTurn(s,i)
    if(next)act(s,i,next.route,next.j)
    q.next[i]=s.t+.4
  }
}
export function knotView(q){
  if(!q)return undefined
  const {id,turn,steps,ideal,auto,finish}=q
  return {id,turn:turn.slice(),steps:steps.slice(),ideal,auto,finish}
}
export function restoreKnot(s){
  s.offer=null;s.sigils=(s.sigils|0)&4095;s.flawless=(s.flawless|0)&s.sigils
  const q=s.knot
  if(!q)return
  const route=circuit(s)
  if(q.v!==version||s.trial||s.walk||s.ride||s.anim||!Array.isArray(q.turn)||q.turn.length!==route.length||
    route.some((f,j)=>!Number.isInteger(q.turn[j])||q.turn[j]<0||q.turn[j]>=f.size)||!Array.isArray(q.steps)||q.steps.length!==2){
    s.knot=null;return
  }
  q.next=[s.t+.46,s.t+.46]
  q.auto=0
}
