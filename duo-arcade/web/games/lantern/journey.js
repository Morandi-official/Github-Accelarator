import {enterCourt,courtTick,courtMove,courtBot} from './court.js'
import {extra} from './side.js'
import {dt,floor,ceil,round,min,max,clamp,abs,dist,role,at,compact,unit,chapter,act,kindOf,closest,TAU,cos,sin,chance,rnd,event,num,vitality} from './lib.js'
import {walk,nearFloor,clear,direct,move,around,river} from './atlas.js'
import {spawn,heal,combat,cast,evade,moveHeroes,tremor,fighterAction} from './combat.js'
import {sceneAt} from './script.js'

const lengths={meet:4,gather:6,battle:5,duet:4,fish:5,rescue:3,echo:3,hunt:6,elite:2,escort:6,brew:3,relay:9,race:12,choice:3,boat:6,ruin:3,defend:5,duel:2,treasure:5,boss:1}
const simultaneous=['gather','duet','echo','ruin','brew','treasure','choice']
const immediate=['battle','elite','defend','duel','boss']
export const picks=['fish','echo','ruin','brew']
const dual=k=>simultaneous.includes(k)
const home=i=>((i+12)%12)+1
const blip=(p,t,i=-1,v=0)=>({...p,t,i,v})
function pair(a,g,j){
  const p=a.loc[g.route[j]],q=a.loc[g.route[j+7]]
  return [blip(p,g.k,0),blip(q,g.k,1)]
}
function station(g,s,a){
  const j=g.done,k=g.k
  g.bits=0;g.held=[0,0];g.elapsed=0;g.mode='field';g.wait=.41;g.hint=0
  if(dual(k)){
    g.points=pair(a,g,j)
    if(k==='treasure'){
      const offsets=[-1,1]
      g.points.forEach((p,i)=>{
        const pos=nearFloor(a,p.x+offsets[i]*34,p.y-23)
        p.x=pos.x;p.y=pos.y
      })
    }
  }else if(k==='fish'){
    g.points=[blip(a.bank[(j+chapter(s.scene))%6],'fish')]
  }else if(k==='hunt'){
    const p=a.loc[g.route[j]]
    g.mark=compact(p)
    g.points=[blip(p,k,j%2),blip(a.loc[g.route[j+5]],k,1-j%2)]
  }else if(k==='relay'){
    g.points=[blip(a.loc[g.route[j]],k,j%2),blip(a.loc[g.route[j+1]],k,1-j%2)]
  }else if(k==='escort'||k==='boat'){
    g.mode='travel'
    const next=k==='boat'?a.bank[j]:a.loc[g.route[j]]
    g.points=[blip(next,k)]
    g.path=0
  }else if(k==='race'){
    g.points=[blip(a.loc[g.route[j]],k)]
    g.traps=[]
    for(let i=0;i<2;i++){
      const p=s.p[i],d=g.points[0]
      const q=nearFloor(a,(p.x+d.x)/2,(p.y+d.y)/2)
      g.traps.push(q)
    }
  }else g.points=[blip(a.loc[g.route[j]],k,-1,(j+chapter(s.scene))%8)]
}
function wave(g,s,a){
  const k=g.k,j=g.done
  g.mode='fight';g.points=[];g.elapsed=0
  if(k==='rescue')spawn(s,a,'guard',j,a.loc[g.route[j]])
  else if(k==='escort'||k==='boat')spawn(s,a,'guard',j,g.base)
  else if(k==='elite'&&j===0||k==='duel'&&j===0)spawn(s,a,'battle',j)
  else spawn(s,a,k,j)
}
export function startGoal(s,a){
  const k=sceneAt(s.scene).kind
  const route=[]
  const offset=floor(chance(s,62)*12),dir=chance(s,132)>.5?1:-1
  const order=['escort','race','relay','hunt'].includes(k)?[0,1,2,3,4,5,6,7,8,9,10,11]:[0,3,5,9,7,1,10,6,4,8,2,11]
  for(let j=0;j<24;j++)route.push(home(offset+order[j%12]*dir))
  const g=s.g={k,mode:'field',done:0,total:lengths[k],route,points:[],bits:0,held:[0,0],elapsed:0,wait:0,hint:0,
    base:null,miss:0,merit:0,clock:0}
  if(['escort','boat','defend'].includes(k)){
    const hp=round((k==='defend'?298:192)*(1+chapter(s.scene)*.18))
    g.base={...a.loc[0],hp,max:hp,face:0,run:false,kind:k}
    if(k==='boat')Object.assign(g.base,river(a,6))
  }
  if(immediate.includes(k))wave(g,s,a)
  else station(g,s,a)
}
function advance(g,s,a){
  g.done++;g.bits=0
  event(s,g.base??s.p[g.done%2],'clear',g.done)
  if(g.done>=g.total){
    g.mode='done';g.points=[]
    return
  }
  if(g.k==='defend'&&g.done%2===0){
    g.mode='field';g.wait=.32;g.held=[0,0];g.elapsed=0
    g.points=pair(a,g,g.done)
    for(const p of s.p)p.auto=false
    return
  }
  if(g.done===1&&['elite','duel'].includes(g.k)){
    enterCourt(s,g.k==='elite'?0:1)
    return
  }
  if(immediate.includes(g.k)){
    g.mode='rest';g.wait=2.8;g.elapsed=0
    for(const p of s.p)heal(s,p,vitality(s,p)*.11)
  }else station(g,s,a)
}
function objective(g,i){
  return g.points.find(p=>p.i===i||p.i===-1)??null
}
export function runePosition(a,i,r){
  const b=a.loc[0],v=(r.phase-1)*1.2+r.round*2.35+a.zone*.31
  return at(round(b.x+role(i)*75*cos(v)),round(b.y+role(i)*58*sin(v))+9)
}
function clearSeal(s,a){
  const r=s.seal
  if(r.phase===2){enterCourt(s,2);return}
  for(let i=0;i<2;i++){
    const p=s.p[i],pad=runePosition(a,i,r)
    if(r.bits&(1<<i)||p.dead)continue
    const active=dist(p,pad)<24&&(p.attack||p.edge)
    r.hold[i]=clamp(r.hold[i]+(active?1:-.2)*dt,0,1.2)
    if(r.hold[i]>=1.19){
      r.bits|=1<<i;p.auto=false
      event(s,pad,'seal',i)
    }
  }
  if(r.bits===3){
    r.round++
    if(r.round<r.count){
      r.bits=0;r.hold=[0,0]
      event(s,a.loc[0],'open')
      return
    }
    s.seal=null
    spawn(s,a,'guard',5,a.loc[0])
    for(const p of s.p){heal(s,p,vitality(s,p)*.19);p.inv=1.7}
    event(s,a.loc[0],'link')
  }
}
export function aim(s,i,a){
  const g=s.g
  if(s.seal)return runePosition(a,i,s.seal)
  if(g.mode==='fight'){
    const mate=s.p[1-i]
    if(mate.dead)return mate
    return closest(s.p[i],s.en)??a.loc[0]
  }
  if(g.mode==='recover'||g.mode==='travel'&&g.k!=='boat')return g.base
  if(g.mode==='travel'&&g.k==='boat')return nearFloor(a,g.base.x+role(i)*53,g.base.y)
  if(g.mode==='field'){
    if(g.bits&(1<<i))return objective(g,1-i)??objective(g,i)
    return objective(g,i)??g.points[0]
  }
  return null
}
function exercise(g,s){
  g.mode='mini';g.points=[];g.elapsed=0;g.hint=0;g.bits=0
  const n=g.done+1,L=4+floor(chapter(s.scene)/3)+n%2
  g.mini={notes:Array.from({length:L},(_,j)=>floor(chance(s,312+n*80+j)*3)),turn:n%2,progress:0,
    play:g.k==='echo'?L*.64+.42:.36,fail:0,linger:0,assist:false,
    target:[1+floor(chance(s,n+271)*7),1+floor(chance(s,n+379)*7)],dial:[0,0]}
  for(const p of s.p){p.attack=p.hold=p.mx=p.my=p.u=p.v=0;p.auto=false}
  event(s,s.p[0],'open')
}
export function bite(g,i){
  const wave=abs((g.elapsed*(.67+.045*g.done)+i*.51)%2-1)
  const center=.2+((g.done*43+i*31)%60)*.01
  const spread=.12+min(.22,g.mini.fail*.034)
  return {wave,center,spread,ok:abs(wave-center)<spread}
}
function answer(g,s,i,v){
  if(g.mode==='choice'){
    if(v!==0&&v!==1)return
    if(g.votes[i]===v)return
    g.votes[i]=v;g.decide=.82;event(s,s.p[i],'choice',i)
    return
  }
  if(g.mode!=='mini')return
  const m=g.mini
  if(m.play>0||m.linger>0||m.progress>=m.notes.length)return
  if(g.k==='fish'){
    if(g.bits&(1<<i))return
    if(bite(g,i).ok){g.bits|=(1<<i);event(s,s.p[i],'hook',i)}
    else{m.fail++;m.linger=.26;event(s,s.p[i],'miss',i)}
  }else if(g.k==='ruin'){
    if(g.bits&(1<<i))return
    m.dial[i]=(m.dial[i]+v+1)%8
    if(m.dial[i]===m.target[i]){
      g.bits|=1<<i;event(s,s.p[i],'hook',i)
    }else event(s,s.p[i],'tone',v)
  }else{
    if(i!==(m.turn+m.progress)%2)return
    if(m.notes[m.progress]===v){
      event(s,s.p[i],'tone',v);m.progress++;m.linger=.25
      if(m.progress===m.notes.length)g.bits=3
    }else{
      m.fail++;m.linger=.36;m.assist=true
      event(s,s.p[i],'miss',i)
    }
  }
}
function miniStep(g,s,a){
  const m=g.mini
  m.play=max(0,m.play-dt);m.linger=max(0,m.linger-dt)
  if(g.bits===3&&!m.linger){
    g.merit+=m.fail===0?1:0
    g.mini=null;advance(g,s,a)
  }
}
function field(g,s,a){
  if(g.k==='hunt'){
    const [x,y]=g.mark
    const q=g.points[0],period=g.elapsed*(1.31+.07*chapter(s.scene))
    const u=x+sin(period)*27,v=y+cos(period*1.5)*24
    if(clear(a,u,v)){q.x=u;q.y=v}
  }else if(g.k==='race'){
    for(const q of g.traps){
      if(g.elapsed>1&&s.tick%79===0)tremor(s,null,q.x,q.y,34,7,.94,2)
    }
  }
  if(g.wait>0)return
  for(let i=0;i<2;i++){
    const p=s.p[i],q=objective(g,i)
    if(!q||p.dead||g.bits&(1<<i))continue
    const reach=g.k==='hunt'||g.k==='race'?29:24
    const close=dist(q,p)<reach
    const active=close&&(p.edge||p.attack||g.k==='race'||g.k==='hunt')
    if(g.k==='duet'||g.k==='defend'){
      g.held[i]=clamp(g.held[i]+dt*(active?1:-.2),0,1.55)
      if(g.held[i]<1.54)continue
    }else if(!active)continue
    if(g.k==='rescue'){wave(g,s,a);return}
    g.bits|=1<<i;event(s,q,'seal',i)
    p.auto=false
  }
  if(g.bits!==3)return
  if(g.k==='defend'){
    g.base.hp=g.base.max;g.mode='rest';g.bits=0;g.wait=1.6;g.points=[]
    event(s,g.base,'heal',g.base.max)
  }
  else if(picks.includes(g.k))exercise(g,s)
  else if(g.k==='choice'&&g.done===g.total-1){
    g.mode='choice';g.elapsed=0;g.votes=[-1,-1];g.points=[]
    for(const p of s.p){p.attack=p.mx=p.my=p.hold=p.u=p.v=0;p.auto=false}
  }else advance(g,s,a)
}
function travel(g,s,a){
  const p=g.base,boat=g.k==='boat'
  const near=s.p.some(hero=>!hero.dead&&dist(hero,p)<111)
  p.run=near
  if(!near)return
  const goal=g.points[0],dest=boat?river(a,floor(goal.y/16)):goal
  const [x,y]=boat?unit(p,dest):walk(a,p,dest)
  if(dist(p,dest)<11){
    p.run=false
    if(g.k==='rescue'){
      event(s,p,'return')
      g.base=null
      advance(g,s,a)
      return
    }
    if(g.done%2===1)wave(g,s,a)
    else advance(g,s,a)
    return
  }
  if(boat){
    p.y+=Math.sign(dest.y-p.y)*dt*23
    const center=river(a,floor(p.y/16)).x
    p.x+=clamp(center-p.x,-43*dt,43*dt)
    if(abs(p.y-dest.y)<8)p.x+=clamp(dest.x-p.x,-42*dt,42*dt)
  }else{
    const v=g.k==='rescue'?35:26
    move(a,p,x*v*dt,y*v*dt)
    p.face=abs(x)>abs(y)?(x>0?2:1):y>0?0:3
  }
}
function play(s,a){
  const g=s.g
  g.elapsed+=dt;g.wait=max(0,g.wait-dt)
  if(g.mode==='court'){
    courtTick(s)
    if(g.mode==='fight'&&g.k==='boss')spawn(s,a,'guard',6,a.loc[0])
    return
  }
  if(g.mode==='mini'){miniStep(g,s,a);return}
  if(g.mode==='choice'){
    g.decide=max(0,(g.decide||0)-dt)
    if(g.votes.every(v=>v>=0)&&g.elapsed>=.55&&!g.decide){
      const key=chapter(s.scene)
      const choice=g.votes[key%2]
      s.choices[key]=choice;s.bless[choice]++
      advance(g,s,a)
    }
    return
  }
  for(let i=0;i<2;i++)if(s.p[i].auto){
    const p=s.p[i],to=p.extra?extra(s,a,i):aim(s,i,a)
    if(g.mode==='travel'&&to&&dist(p,to)<16&&!p.dead){
      p.mx=p.my=p.hold=0
    }else if(!to||dist(p,to)<15||p.dead){
      p.auto=p.extra=false;p.mx=p.my=p.hold=0
    }else{
      const [x,y]=walk(a,p,to)
      p.mx=x;p.my=y;p.hold=.3
    }
  }
  moveHeroes(s,a)
  if(s.seal){clearSeal(s,a);return}
  combat(s,a)
  if(g.base){
    if(g.base.hp<=1&&g.mode!=='recover'){
      g.previous=g.mode;g.mode='recover';g.miss++
      g.held=[0,0];s.shots=[];s.risks=[]
      event(s,g.base,'down')
    }
    if(g.mode==='recover'){
      let power=0
      for(const p of s.p)if(!p.dead&&dist(p,g.base)<(g.k==='boat'?63:32)&&p.attack)power++
      g.held[0]+=dt*power
      if(g.held[0]>1.3){
        g.base.hp=g.base.max;g.mode=g.previous;g.held=[0,0];event(s,g.base,'heal',g.base.max)
      }
      return
    }
  }
  if(g.mode==='field')field(g,s,a)
  else if(g.mode==='travel')travel(g,s,a)
  else if(g.mode==='fight'&&!s.en.length){
    s.shots=[];s.risks=[]
    if(g.k==='rescue'){
      const k=g.route[g.done]
      g.base={...a.loc[k],hp:100,max:100,face:0,run:false,kind:'rescue'}
      g.points=[blip(a.loc[(k+1+chapter(s.scene)%2)%12+1],'escort')]
      g.mode='travel';g.elapsed=0;g.bits=0
      for(const p of s.p){p.auto=false;p.attack=0}
      event(s,g.base,'return')
    }else advance(g,s,a)
  }else if(g.mode==='rest'&&!g.wait)wave(g,s,a)
}
function drive(p,x,y){
  const k=max(1,Math.hypot(x,y))
  p.mx=x/k;p.my=y/k;p.hold=.74
}
export function implement(s,i,a){
  const p=s.p[i],g=s.g
  if(g.mode==='court'){
    if(a.k==='garden'&&g.bits!==3)courtMove(s,i,a.v)
    return
  }
  if(p.dead&&g.mode!=='mini'&&g.mode!=='choice')return
  if(a.k==='answer'){answer(g,s,i,a.v);return}
  if(g.mode==='mini'||g.mode==='choice')return
  if(a.k==='guide'){
    p.auto=p.extra||!p.auto;p.extra=false
    drive(p,0,0)
  }else if(a.k==='pad'){
    if(a.x!==undefined){
      if(a.x||a.y)p.auto=p.extra=false
      drive(p,a.x,a.y)
    }
    if(a.hit!==undefined){
      p.attack=a.hit?.78:0
      if(a.hit&&!a.keep)p.edge=.19
    }
    if(a.cast){
      if(g.base&&p.spell===0&&dist(p,g.base)<53&&i===1)g.base.hp=min(g.base.max,g.base.hp+g.base.max*.24)
      cast(s,i)
    }
    if(a.roll)evade(s,i)
  }
}
export function guideAction(s,i,a){
  const g=s.g,p=s.p[i]
  if(g.mode==='court')return courtBot(s,i)
  if(g.mode==='choice'){
    const other=g.votes[1-i]
    if(g.elapsed<1.1||other<0&&g.elapsed<6||g.votes[i]>=0&&(other===g.votes[i]||other<0))return
    return {k:'answer',v:other>=0?other:chapter(s.scene)%2}
  }
  if(g.mode==='mini'){
    const m=g.mini
    if(m.play>0||m.linger>0||g.bits&(1<<i)||g.elapsed<.89)return
    if(g.k==='fish')return bite(g,i).ok?{k:'answer',v:0}:undefined
    if(s.tick%10)return
    if(g.k==='ruin'){
      const notches=(m.target[i]-m.dial[i]+8)%8
      return {k:'answer',v:min(notches,3)-1}
    }
    if(i===(m.turn+m.progress)%2&&m.progress<m.notes.length)return {k:'answer',v:m.notes[m.progress]}
    return
  }
  if(p.dead||s.tick%4)return
  const act={k:'pad',x:0,y:0,hit:false}
  const toward=(d,r=12)=>{
    if(!d)return
    const [u,v]=walk(a,p,d,r)
    act.x=u;act.y=v
  }
  if(s.seal||g.mode==='recover'){
    const d=s.seal?runePosition(a,i,s.seal):g.base
    toward(d,g.k==='boat'?46:14);act.hit=true
  }else if(g.mode==='fight'){
    const a1=fighterAction(s,i)
    if(!a1)return
    if(a1.d)toward(a1.d,a1.r)
    else{act.x=a1.x;act.y=a1.y}
    act.hit=true
    if(a1.cast)act.cast=true
    if(a1.dodge)act.roll=true
  }else if(g.mode==='travel'){
    if(g.k==='boat'){
      const d=nearFloor(a,g.base.x+role(i)*53,g.base.y)
      toward(d,18)
    }else toward(g.base,32)
  }else if(g.mode==='field'){
    const d=objective(g,i)
    if(d&&!(g.bits&(1<<i))){toward(d);act.hit=true}
    
  }
  return act
}
export function goalView(g){
  const o={k:g.k,m:g.mode,n:g.done,N:g.total,b:g.bits,w:num(g.wait),
    q:g.points.map(q=>[round(q.x),round(q.y),q.i,q.v])}
  if(g.mode==='mini'){o.mini={...g.mini,play:round(g.mini.play*100)/100,linger:round(g.mini.linger*100)/100};o.elapsed=round(g.elapsed*100)/100}
  if(g.mode==='choice')o.votes=g.votes
  if(g.mode==='court')o.court={...g.court,cool:g.court.cool.map(num),request:num(g.court.request)}
  if(g.k==='duet'||g.k==='defend'&&g.mode==='field'||g.mode==='recover')o.held=g.held.map(num)
  if(g.base)o.base=[round(g.base.x),round(g.base.y),ceil(g.base.hp*100/g.base.max),g.base.face,g.base.run?1:0]
  return o
}
export {play}
