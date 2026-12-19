import {dt,min,max,abs,TAU,PI,cos,sin,round,floor,ceil,clamp,chapter,at,role,dist,unit,closest,event,chance,
  power,cooldown,vitality,speed,direction,ahead} from './lib.js'
import {nearFloor,clear,direct,move,walk,around} from './atlas.js'

// Eight regional enemy families. A team can focus damage or synchronize its
// two unique skills to light a protective corridor and interrupt hostile fire.
const families=[[0,1,2],[1,4,6],[3,3,0],[1,4,2],[5,5,6],[7,7,0],[4,7,1],[6,5,0]]
const patternTypes=['rush','swirl','bubble','fire','web','ice','tide','sun']
const speedScale=[.93,1.1,.85,.75,1.26,.78,1.17,.82]
export const maxScale=(s)=>1+chapter(s.scene)*.34+(s.scene%20)*.009
export function hurt(s,p,amount,origin=null){
  if(p.dead||p.inv>0)return
  const dmg=max(1,round(amount*(1-.018*p.gear[1])))
  p.hp=max(0,p.hp-dmg);p.inv=.63;p.blink=.19
  if(origin){
    const [u,v]=unit(origin,p)
    p.u=u*62;p.v=v*62
  }
  event(s,p,'ouch',dmg)
  if(!p.hp){p.dead=9;p.combo=p.swing=p.lunge=p.attack=p.edge=p.spell=0;event(s,p,'down')}
}
export function heal(s,p,n){
  if(p.dead)return
  const amount=min(vitality(s,p)-p.hp,round(n))
  if(amount>0){p.hp+=amount;event(s,p,'heal',amount)}
}
function recover(s,p){
  p.dead=0;p.hp=ceil(vitality(s,p)*.68);p.inv=3;p.rescue=0;p.spell=0
  event(s,p,'return')
}
export function tremor(s,p,x,y,r,dmg,t,k=0){
  if(s.risks.length>=14)return
  s.risks.push({x,y,r,dmg,t,total:t,k})
}
export function spawn(s,a,mode,wave=0,base=null){
  const c=chapter(s.scene),epic=mode==='boss',elite=mode==='elite'||mode==='duel',twin=mode==='duel'
  const n=epic||mode==='elite'?1:twin?2:mode==='guard'?3:4+((wave+c)%2)
  const origin=base||a.loc[0]
  for(let j=0;j<n;j++){
    const idx=wave*617+j*23+183
    const kind=epic?8+c:elite?(c+(twin?j:0))%8:families[c][floor(chance(s,idx)*3)]
    const theta=-PI*.5+j*TAU/n+wave*.72
    const r=epic?47:mode==='guard'?43:86+chance(s,idx+1)*23
    const pos=nearFloor(a,origin.x+r*cos(theta),origin.y+r*sin(theta))
    const hp=round((epic?4420:twin?1090:elite?1810:[65,61,86,83,58,90,69,72][kind])*maxScale(s))
    s.en.push({...pos,id:++s.seq,k:kind,hp,max:hp,elite,epic,face:0,cast:0,plan:0,turn:0,blink:0,
      step:0,cd:.72+j*.27,wake:.55,phase:0,charge:0,run:false,root:0})
    event(s,pos,'spawn',kind)
  }
}
function damage(s,e,n,i,crit=false){
  if(e.hp<=0||e.wake>0||s.seal)return
  const v=max(1,round(n))
  e.hp=max(0,e.hp-v);e.blink=.14
  event(s,e,crit?'crit':'cut',v)
  if(!e.hp){
    event(s,e,'fall',e.k)
    s.kills++
    s.p[i].kills++
    if((s.kills%8)===0)for(const p of s.p)p.gold++
  }else if(e.epic&&e.phase<2&&e.hp/e.max<(.69-e.phase*.34)){
    e.phase++;e.charge=e.cast=0;e.cd=1.66;e.run=false
    s.seal={bits:0,phase:e.phase,round:0,hold:[0,0],count:e.phase+(chapter(s.scene)>=3?2:1)};s.shots=[];s.risks=[]
    event(s,e,'phase',e.phase)
  }
}
function attack(s,p,i){
  if(p.swing>0||!(p.attack||p.edge)||s.seal||s.g.mode!=='fight')return
  const target=closest(p,s.en,e=>e.hp>0&&!e.wake)
  if(!target)return
  const d=dist(target,p),r=target.epic?9:target.elite?6:0
  const [u,v]=unit(p,target)
  const hit=power(s,p)*(i?12.4:16.5)
  if(d>(i?117:36)+r)return
  p.combo=(p.combo+1)%3;p.swing=i?.5:.44;p.lunge=.2
  p.face=direction(u,v);p.aim=round(Math.atan2(v,u)*100)
  const heavy=p.combo===0
  if(!i){
    event(s,p,'slash',p.aim)
    for(const e of s.en){
      const reach=dist(e,p)
      if(e.hp<=0||reach>41+(e.epic?9:0))continue
      const dot=(e.x-p.x)*u+(e.y-p.y)*v
      if(heavy||dot>-.15*reach)damage(s,e,hit*(heavy?1.52:1),i,heavy)
    }
  }else{
    event(s,target,'fan',i)
    damage(s,target,hit*(heavy?1.76:1),i,heavy)
    if(heavy)for(const e of s.en)if(e!==target&&dist(e,target)<34)damage(s,e,hit*.82,i)
  }
  if(heavy&&p.gear[0]>=4){
    const center=i?target:p
    event(s,center,'flash',i)
    for(const e of s.en)if(dist(e,center)<50+p.gear[0]*1.8)damage(s,e,hit*(.16+p.gear[0]*.025),i)
  }
}
export function cast(s,i){
  const p=s.p[i],mate=s.p[1-i]
  if(p.dead||p.spell||s.seal||s.g.mode==='recover')return
  const factor=power(s,p)
  const together=mate.spell>0&&s.t-mate.at<1.65&&dist(p,mate)<210&&!mate.dead
  p.spell=cooldown(p);p.at=s.t;p.lunge=.27;p.inv=max(p.inv,.69)
  const t=closest(p,s.en,e=>e.hp>0)
  if(i===0){
    p.guard=2.5
    event(s,p,'jade',i)
    for(const e of s.en)if(dist(e,p)<88)damage(s,e,factor*45,i,true)
    s.shots=s.shots.filter(q=>dist(q,p)>90)
  }else{
    const center=t&&dist(t,p)<135?t:p
    event(s,center,'flare',i)
    for(const hero of s.p)if(dist(hero,p)<171)heal(s,hero,vitality(s,hero)*.19)
    for(const e of s.en)if(dist(e,center)<71)damage(s,e,factor*30,i,true)
  }
  if(together){
    event(s,at((p.x+mate.x)/2,(p.y+mate.y)/2),'link')
    s.combo=2.5;s.shots=[];s.risks=[]
    for(const hero of s.p)hero.inv=1.45
    for(const e of s.en)if(min(dist(e,p),dist(e,mate))<143){
      damage(s,e,factor*40,i,true)
      if(!e.epic)e.root=.84
    }
  }
}
export function evade(s,i){
  const p=s.p[i]
  if(p.dead||p.roll||s.seal)return
  let u=p.mx,v=p.my
  if(abs(u)+abs(v)<.12){
    const e=closest(p,s.en)
    if(e&&dist(p,e)<68)[u,v]=unit(e,p)
    else [u,v]=ahead(p.face)
  }
  const r=max(.1,Math.hypot(u,v))
  p.ru=u/r;p.rv=v/r;p.dodge=.245;p.roll=1.27-.13*floor(p.gear[2]/4);p.inv=max(.39,p.inv)
  if(p.gear[1]>=4)p.guard=max(p.guard,.63+p.gear[1]*.026)
  event(s,p,'dodge',i)
}
export function moveHeroes(s,a){
  s.combo=max(0,s.combo-dt)
  for(const p of s.p){
    for(const key of ['inv','blink','hold','dodge','roll','attack','swing','guard','lunge','spell','edge','slow'])p[key]=max(0,p[key]-dt)
    if(!p.hold)p.mx=p.my=0
    if(p.dead){
      p.dead=max(0,p.dead-dt)
      const mate=s.p[1-p.i]
      if(!mate.dead&&dist(p,mate)<26)p.rescue+=dt
      else p.rescue=max(0,p.rescue-dt)
      if(!p.dead||p.rescue>1.1)recover(s,p)
      p.u=p.v=0
      continue
    }
    const v=speed(p)*(p.slow?.64:1)
    p.u+=clamp(v*p.mx-p.u,-680*dt,680*dt)
    p.v+=clamp(v*p.my-p.v,-680*dt,680*dt)
    if(p.dodge){p.u=158*p.ru;p.v=158*p.rv}
    move(a,p,p.u*dt,p.v*dt)
    if(abs(p.u)+abs(p.v)>3&&!p.lunge)p.face=direction(p.u,p.v)
    if(s.en.length)attack(s,p,p.i)
  }
  s.foxCD=max(0,s.foxCD-dt)
  if(!s.foxCD&&s.p.some(p=>!p.dead&&p.hp<vitality(s,p)*.72)){
    for(const p of s.p)heal(s,p,16+s.lv*.62+p.gear[3]*2+floor(p.gear[3]/4)*7)
    s.foxCD=13-(s.p[0].gear[3]+s.p[1].gear[3])*.27
  }
}
function bullet(s,e,a,speed,damage,key){
  if(s.shots.length>=20)return
  s.shots.push({id:++s.seq,x:e.x,y:e.y,vx:cos(a)*speed,vy:sin(a)*speed,t:2.8,dmg:damage,k:key})
}
function strike(s,e,a){
  const c=chapter(s.scene),p=e.phase,N=e.turn,epic=e.epic
  const amount=(epic?23:e.elite?18:12)*(1+c*.136)
  const aim=Math.atan2(e.ty-e.y,e.tx-e.x)
  const spread=(n,arc,v=63,k=0)=>{
    for(let j=0;j<n;j++)bullet(s,e,aim+(j-(n-1)/2)*arc,v,amount,k)
  }
  const nova=(n,v,k)=>{
    for(let j=0;j<n;j++)bullet(s,e,TAU*j/n+N*.27,v,amount,k)
  }
  const burst=(x,y,r,delay=.74,k=1)=>tremor(s,e,x,y,r,amount,delay,k)
  const rush=()=>{e.charge=.54;e.du=cos(aim);e.dv=sin(aim);e.amount=amount}
  if(epic){
    switch(patternTypes[c]){
      case 'rush':
        if(N%3!==0)rush()
        else nova(8+p*2,63,1)
        break
      case 'swirl':
        if(N%2){burst(e.x,e.y,58+p*5,.49);nova(6+p*3,58,1)}
        else rush()
        break
      case 'bubble':
        spread(5+p,.36,54,2)
        for(const hero of s.p)burst(hero.x,hero.y,23,.9,2)
        break
      case 'fire':
        for(const hero of s.p)for(let j=-1;j<=1;j++)burst(hero.x+j*32,hero.y,20,.58+.13*(j+1))
        spread(3+p,.32,73,1)
        break
      case 'web':
        nova(9+p*3,47,3)
        if(N%2===0)for(let j=0;j<5;j++)burst(e.tx+cos(j*1.26)*37,e.ty+sin(j*1.26)*37,17,.83,3)
        break
      case 'ice':
        for(let j=-2;j<=2;j++)burst(e.tx,e.ty+33*j,21,.7+.1*j,2)
        spread(3+p,.25,85,2)
        break
      case 'tide':
        if(N%2)rush()
        else for(let j=-3;j<=3;j++)burst(e.tx+25*j,e.ty+sin(j)*9,25,.76+.07*j,2)
        nova(6+p,50,2)
        break
      default:
        nova(8+p*3,67,3);burst(e.tx,e.ty,36,.64,3)
        if(N%3===0)rush()
    }
  }else if(e.elite){
    if(N%3===0)rush()
    else if(N%2)spread(4,.41)
    else burst(e.tx,e.ty,32,.43)
  }else if(e.k===0||e.k===4)spread(1,.3,71)
  else if(e.k===1||e.k===7)spread(3,.39,56,e.k===7?2:1)
  else if(e.k===2||e.k===6)rush()
  else burst(e.tx,e.ty,23,.27)
  e.turn++;e.cd=(epic?1.06-.1*p:e.elite?1.45:2.04)+chance(s,e.id+N)*.35
}
function harm(s,p,n,q){
  if(p===s.g.base){p.hp=max(1,p.hp-n);return}
  hurt(s,p,n*(p.guard?.36:1),q)
}
function think(s,a,e){
  for(const key of ['wake','blink','cd','root'])e[key]=max(0,e[key]-dt)
  if(e.wake||e.root||e.hp<=0)return
  const c=chapter(s.scene)
  const fort=s.g.base
  let goal=closest(e,s.p,p=>!p.dead)
  if(fort&&(!goal||dist(e,goal)>dist(e,fort)+8))goal=fort
  if(!goal)return
  const d=dist(e,goal)
  if(e.charge>0){
    e.charge=max(0,e.charge-dt)
    move(a,e,e.du*dt*169,e.dv*dt*169)
    for(const p of s.p)if(dist(p,e)<(e.epic?22:15))harm(s,p,e.amount,e)
    return
  }
  if(e.cast>0){
    e.cast=max(0,e.cast-dt)
    if(!e.cast)strike(s,e,a)
    return
  }
  const ranged=e.epic||e.elite||[0,1,4,7].includes(e.k)
  if(d<(ranged?128:e.k===2||e.k===6?57:22)&&!e.cd){
    e.tx=goal.x;e.ty=goal.y;e.cast=e.epic?.82:e.elite?.65:.49
    e.full=e.cast;e.run=false;e.face=direction(goal.x-e.x,goal.y-e.y)
    return
  }
  if(d>(ranged?e.epic?43:57:13)){
    if(e.step--<=0){
      const [x,y]=walk(a,e,goal,4)
      e.vx=x;e.vy=y;e.face=direction(x,y);e.step=4
    }
    const v=(e.epic?19+e.phase*4:(17.9+c*.68)*(speedScale[e.k]||1))*(e.elite?1.22:1)
    move(a,e,e.vx*dt*v,e.vy*dt*v)
    e.run=true
  }else e.run=false
}
export function combat(s,a){
  s.en=s.en.filter(e=>e.hp>0)
  if(s.seal){
    for(const e of s.en)e.blink=0
    return
  }
  const elite=s.en.find(e=>e.elite&&e.hp<=e.max*.52&&!e.reinforced)
  if(elite&&s.g.k==='elite'){
    elite.reinforced=true
    spawn(s,a,'guard',7,elite)
    event(s,elite,'phase',1)
  }
  for(const e of s.en)think(s,a,e)
  const targets=s.g.base?[...s.p,s.g.base]:s.p
  s.risks=s.risks.filter(q=>{
    q.t-=dt
    if(q.t>0)return true
    for(const p of targets)if(dist(p,q)<q.r+4){
      harm(s,p,q.dmg,q)
      if((q.k===2||q.k===3)&&p!==s.g.base&&!p.dodge)p.slow=1.4
    }
    event(s,q,'burst',q.r)
    return false
  })
  s.shots=s.shots.filter(q=>{
    q.t-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt
    if(q.t<=0||q.x<3||q.x>a.W-3||q.y<3||q.y>a.H-3)return false
    for(const p of targets)if(!p.dead&&dist(p,q)<9){
      harm(s,p,q.dmg,q)
      if(q.k===3&&!p.dodge&&p!==s.g.base)p.slow=1.1
      return false
    }
    return true
  })
}
export function enemyView(e){
  return [e.id,e.k,round(e.x),round(e.y),ceil(e.hp/e.max*100),e.face,e.epic?2:e.elite?1:0,
    e.wake?5:e.blink?3:e.charge?4:e.cast?2:e.run?1:0,e.cast?round(e.tx):0,e.cast?round(e.ty):0,e.cast?ceil(e.cast/e.full*100):0,e.phase]
}
export function fighterAction(s,i){
  const p=s.p[i],mate=s.p[1-i]
  const enemy=closest(p,s.en,e=>e.hp>0)
  if(!enemy)return null
  if(mate.dead&&mate.dead>2&&dist(p,mate)<97)return {d:mate,r:14,attack:true}
  const d=dist(p,enemy)
  const danger=s.risks.find(q=>q.t<.36&&dist(p,q)<q.r+8)
  if(danger&&!p.roll&&!p.inv){
    const [x,y]=unit(danger,p)
    return {x,y,attack:true,dodge:true}
  }
  const base=s.g.base
  if(base&&base.hp<base.max*.67&&i===1&&p.spell<.6)return {d:base,r:24,attack:true,cast:dist(p,base)<36}
  const spell=p.spell===0&&d<(i?121:78)
  return {d:enemy,r:i?71:22,attack:true,cast:spell}
}
