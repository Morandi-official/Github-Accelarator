import {min,max,abs,round,ceil,floor,cos,sin,hypot,exp,mix,clamp,TAU,PI,dist,closest,chapter,role,tone,direction,speed,vitality,enemySprites} from './lib.js'
import {randomAtlas,move,clear} from './atlas.js'
import {sceneAt} from './script.js'
import {sheet,box,dot,oval,ring,gem,line,glow,flare,ink,honey,cream,palette,stream} from './tiles.js'
import {stamp} from './scenery.js'
import {paintFloor} from './tiles.js'
import {sprite} from './people.js'
import {shimmer,weather,objective,protect,bar,danger,orbs,trail} from './effects.js'
import {activeSide,focus,isMini} from './controls.js'
import {runePosition} from './journey.js'
import {extra} from './side.js'

// The walkable border is set back from a dark continuation of the forest
// or sea. This lets the camera follow all the way to an edge without ever
// placing the player under a thumb control.
function margin(a){
  const g=sheet(128,128),z=a.zone,p=palette[z],r=stream(a.seed)
  const sea=z===2||a.waters
  box(g,0,0,128,128,sea?p[11]:p[0])
  if(sea){
    for(let j=0;j<130;j++)box(g,round(r()*126),round(r()*126),round(r()*9),1,r()<.75?'#c5ecf51c':'#0c235054')
  }else{
    const trees=[0,3,6].map(v=>stamp({kind:'tree',v},z))
    for(let y=0;y<=192;y+=22)for(let x=-1;x<=5;x++){
      const q=trees[floor(r()*3)]
      g.drawImage(q.pic,x*28-q.x,y-q.y)
    }
  }
  box(g,0,0,128,128,sea?'#14163d44':'#16132991')
  return g.canvas
}
function landscape(s,fx){
  const m=fx.mem
  if(!m.land||m.land.idx!==s.scene||m.land.seed!==s.seed){
    const a=randomAtlas(s.seed,s.scene,sceneAt(s.scene))
    const W=a.small?428:320,H=a.small?240:180,scale=a.small?3:4
    const world=sheet(W,H),vignette=sheet(W,H)
    const d=vignette.createRadialGradient(W/2,H/2,44,W/2,H/2,W*.6)
    d.addColorStop(0,'#251d4200');d.addColorStop(.6,'#2016380c');d.addColorStop(1,'#13082480')
    box(vignette,0,0,W,H,d)
    if(m.palette?.zone!==a.zone)m.palette={zone:a.zone,tiles:new Map(),arts:new Map()}
    m.land={idx:s.scene,seed:s.seed,a,world,W,H,scale,offset:(1280-W*scale)/2,arts:m.palette.arts,shade:vignette.canvas,...paintFloor(a,m.palette.tiles)}
  }
  return m.land
}
function interpolate(p,b,v){
  return b?{...p,x:mix(b.x,p.x,v),y:mix(b.y,p.y,v)}:{...p}
}
// Integrate the local stick immediately against exactly the same collision mask
// as the authority. Gradually absorb drift, and snap on scene changes or warps.
function predict(s,fx,land){
  const m=fx.mem,i=fx.seat,p=s.p[i],q=m.self
  const delta=clamp(fx.dt||1/60,.001,.067)
  if(!q||s.dialog||p.dead||isMini(s)||dist(q,p)>34)return m.self={...p}
  const live=m.moving!=null&&!p.auto&&!p.dodge
  const stopped=m.moving==null&&fx.now-m.changed<min(.23,(fx.rtt||0)+.05)&&!p.auto&&!p.dodge
  const x=live?m.stick[0]*speed(p):stopped?0:p.u
  const y=live?m.stick[1]*speed(p):stopped?0:p.v
  const age=clamp((fx.age||0)+(live?(fx.rtt||0)*.7:0),0,.16)
  const a={x:q.x,y:q.y},target={x:p.x,y:p.y}
  move(land.a,a,x*delta,y*delta)
  for(let j=0;j<3;j++)move(land.a,target,x*age/3,y*age/3)
  const u=stopped?0:1-exp(-(p.dodge?29:13)*delta)
  const next={...p,x:mix(a.x,target.x,u),y:mix(a.y,target.y,u)}
  if(live){
    next.u=x;next.v=y
    if(!p.lunge&&abs(x)+abs(y)>2)next.face=direction(x,y)
  }
  m.self=next
  return next
}
function trackCamera(s,fx,land,p){
  const m=fx.mem,{W,H,a}=land
  const target=a.small&&s.g.m==='fight'&&!s.seal&&!s.dialog?closest(p,s.en.map(e=>({x:e[2],y:e[3],boss:e[6]===2}))):null
  let dx=clamp(p.u*.19,-16,16),dy=clamp(p.v*.12,-8,8)
  if(target){
    const weight=target.boss?.61:.36
    dx=clamp((target.x-p.x)*weight,-51,51);dy=clamp((target.y-p.y)*weight,-54,36)
  }
  const toX=p.x-W/2+dx,toY=p.y-(a.small?139:94)+dy
  if(!m.camera||s.dialog||fx.reduceMotion)m.camera={x:toX,y:toY}
  const cam=m.camera,u=1-exp(-(target?6.5:10)*clamp(fx.dt,.001,.09))
  cam.x=mix(cam.x,toX,u);cam.y=mix(cam.y,toY,u)
  if(abs(cam.x-toX)>.47*W||abs(cam.y-toY)>.58*H){cam.x=toX;cam.y=toY}
  const kick=!fx.reduceMotion&&fx.now-(m.shake??-10)<.13?sin(fx.now*101)*1.8:0
  return [round(cam.x+kick),round(cam.y-kick*.5)]
}
function pet(f,p,t,i){
  const m=f.mem,r=role(i)
  const aim={x:p.x-r*17+sin(t*1.8)*2,y:p.y+9+cos(t)*2}
  if(!m.fox||dist(m.fox,aim)>90)m.fox={...aim,face:0}
  const u=1-exp(-4*clamp(f.dt,.001,.1))
  const q=m.fox,d=dist(q,aim)
  if(d>8)q.face=direction(aim.x-q.x,aim.y-q.y)
  else if(d<4)q.face=0
  q.x=mix(q.x,aim.x,u);q.y=mix(q.y,aim.y,u);q.run=d>6
  return q
}
function drawHero(g,s,p,t,i,self,quiet){
  const {x,y,face}=p,c=tone(i)
  const anim=p.dead?'down':p.blink?'hurt':p.lunge?'attack':abs(p.u)+abs(p.v)>4?'walk':'idle'
  oval(g,x,y-1,10,3,'#20163262')
  if(!quiet){
    ring(g,x,y-1,10,4,c)
    if(p.guard||s.combo>0){
      ring(g,x,y-11,15,18,s.combo>0?cream:c,0,TAU,2)
      for(let j=0;j<3;j++)flare(g,x+14*cos(j*TAU/3+t*4),y-11+18*sin(j*TAU/3+t*4),c,1)
    }
  }
  g.save()
  if(p.dodge){
    g.globalAlpha=.33
    sprite(g,i?'aka':'sora',x-p.u*.058,y-p.v*.058,face,'walk',t)
    g.globalAlpha=.86
  }else if(p.inv&&!p.blink&&!p.dead&&floor(t*14)%2)g.globalAlpha=.71
  sprite(g,i?'aka':'sora',x,y,face,anim,t);g.restore()
  if(!quiet){
    const h=p.dead?16:34
    if(self){
      const b=round(y-h+sin(t*3.4))
      for(let j=0;j<5;j++)box(g,x-4+j,b-5+j,9-2*j,1,ink)
      for(let j=0;j<3;j++)box(g,x-2+j,b-4+j,5-2*j,1,c)
    }
    if(p.hp<vitality(s,p)||p.dead)bar(g,x,y+5,23,p.dead?100-p.dead/9*100:p.hp/vitality(s,p)*100,c)
  }
}
function foe(g,e,t,prev,k){
  const [id,kind,u,v,h,face,rank,anim]=e
  const b=prev?.en.find(q=>q[0]===id)
  const x=b?mix(b[2],u,k):u,y=b?mix(b[3],v,k):v,boss=rank===2
  const name=boss?'boss'+(kind-8):enemySprites[kind]
  const action=['idle','walk','attack','hurt','attack','idle'][anim]
  oval(g,x,y-1,boss?19:rank?14:9,boss?5:3,'#24173666')
  if(rank===1||boss)ring(g,x,y,boss?20:14,boss?6:5,'#ffaf56',0,TAU,2)
  if(anim===5||anim===2)glow(g,x,y-10,anim===2?'#ff5b51aa':'#cca4ff88',boss?35:21)
  g.save()
  if(anim===5)g.globalAlpha=.56
  if(rank===1){
    g.translate(round(x),round(y));g.scale(1.3,1.3)
    sprite(g,name,0,0,face,action,t)
  }else sprite(g,name,x,y,face,action,t)
  g.restore()
  if(boss)bar(g,x,y+7,44,h,'#f4ab5b')
  else bar(g,x,y-(rank?39:30),rank?29:18,h,rank?'#f8ae5a':'#ff695e')
}
function questRows(s,fx,a,t,rows){
  const q=s.g,m=q.m
  if(s.seal){
    for(let j=0;j<2;j++){
      const r=runePosition(a,j,s.seal)
      rows.push({...r,paint:g=>objective(g,'seal',r.x,r.y,j,t,tone(j),s.seal.bits&(1<<j))})
    }
  }
  if(q.base){
    const [x,y]=q.base,n=sceneAt(s.scene).speaker
    rows.push({x,y,paint:g=>protect(g,q.k,q.base,t,n<0?(chapter(s.scene)+3)%8:n)})
  }
  if(s.dialog||m!=='field')return
  for(const [x,y,i,v] of q.q){
    const c=i<0?'#ffdf72':tone(i)
    const done=i<0?q.b===3:q.b&(1<<i)
    rows.push({x,y,paint:g=>objective(g,q.k,x,y,v,t,c,done)})
  }
  const favors=[]
  for(const seat of [fx.seat,1-fx.seat]){
    const q1=extra(s,a,seat)
    if(!q1||favors.includes(q1.c))continue
    favors.push(q1.c)
    const {x,y,n,desc}=q1
    rows.push({x,y,paint:g=>{
      if(n===1)objective(g,'extra',x,y,0,t,'#a4a2ff',false)
      else{
        oval(g,x,y,9,3,'#2d16495e')
        sprite(g,'npc',x,y,0,'idle',t,desc.face)
        gem(g,x,y-32,5,5,'#382d64');flare(g,x,y-32,'#cec1ff',4)
      }
    }})
  }
}
function props(g,land,cx,cy,rows,obstacles){
  const a=land.a
  for(const p of a.props){
    if(p.y<cy-5)continue
    if(p.y>cy+land.H+96)break
    if(p.x<cx-81||p.x>cx+land.W+81)continue
    const id=p.kind+p.v
    if(!land.arts.has(id))land.arts.set(id,stamp(p,a.zone))
    const st=land.arts.get(id)
    if((p.kind==='house'||p.kind==='stall'||p.kind==='temple')&&p.v!==3){
      const x=p.x+11*(p.v%2?1:-1),y=p.y+16
      if(clear(a,x,y)&&dist(a.loc[0],{x,y})>60&&!obstacles.some(q=>abs(q.x-x)<25&&abs(q.y-y)<26)){
        const phase=land.time*.65+p.x
        rows.push({x,y,paint:g=>{
          oval(g,x,y,7,2,'#301d4250')
          sprite(g,'npc',x+round(sin(phase)*2),y,cos(phase)>.45?2:cos(phase)<-.45?1:0,'idle',land.time+p.y,(floor(p.x/16)+p.v)%8)
        }})
      }
    }
    const fade=st.obstacle&&obstacles.some(q=>q.y<=p.y&&p.y-q.y<st.obstacle[1]&&abs(q.x-p.x)<st.obstacle[0]+6)
    rows.push({x:p.x,y:p.y,paint:g=>{
      if(fade)g.globalAlpha=.27
      g.drawImage(st.pic,p.x-st.x,p.y-st.y)
      if(fade)g.globalAlpha=1
    }})
  }
}
export function drawField(g,s,fx){
  const {mem:m,seat:i}=fx
  const land=landscape(s,fx),{a,W,H,scale,offset}=land,b=land.world
  // Modal games suspend world simulation. Reuse the native field frame below
  // their veil; the menu and normal dialogues still show live surroundings.
  const still=isMini(s)?s.g.m:null
  if(still&&land.freeze===still){
    g.imageSmoothingEnabled=false
    g.drawImage(b.canvas,offset,0,W*scale,H*scale)
    return null
  }
  land.freeze=still
  const prev=fx.prev?.scene===s.scene?fx.prev:null,k=fx.alpha??1
  const heroes=s.p.map((p,j)=>j===i?predict(s,fx,land):interpolate(p,prev?.p[j],k))
  const local=heroes[i],quiet=s.dialog||isMini(s)||m.open
  const [cx,cy]=trackCamera(s,fx,land,local)
  const t=fx.now,fox=pet(fx,local,t,i)
  land.time=t
  if(cx<0||cy<0||cx+W>a.W||cy+H>a.H){
    land.margin??=b.createPattern(margin(a),'repeat')
    b.save();b.translate(-cx,-cy)
    box(b,cx,cy,W,H,land.margin);b.restore()
  }
  b.drawImage(land.floor,-cx,-cy)
  b.save();b.translate(-cx,-cy)
  shimmer(b,land,cx,cy,t)
  b.restore()
  weather(b,s,land,cx,cy,t,fx.reduceMotion,false)
  b.save();b.translate(-cx,-cy)
  danger(b,s,t)
  const rows=[]
  questRows(s,fx,a,t,rows)
  for(const e of s.en)rows.push({x:e[2],y:e[3],paint:g=>foe(g,e,t,prev,k)})
  rows.push({x:fox.x,y:fox.y,paint:g=>{
    oval(g,fox.x,fox.y,6,2,'#271e3d55')
    sprite(g,'fox',fox.x,fox.y,fox.face,fox.run?'walk':'idle',t)
  }})
  heroes.forEach((p,j)=>rows.push({x:p.x,y:p.y,paint:g=>drawHero(g,s,p,t,j,j===i,quiet)}))
  const obstacles=rows.slice()
  props(b,land,cx,cy,rows,obstacles)
  rows.sort((p,q)=>p.y-q.y)
  for(const r of rows)if(r.x>=cx-86&&r.y>=cy-8&&r.x<=cx+W+86&&r.y<=cy+H+98)r.paint(b)
  orbs(b,s,prev,k)
  trail(b,s,s.tick+clamp((fx.age||0)*30,0,2),heroes)
  b.restore()
  weather(b,s,land,cx,cy,t,fx.reduceMotion,true)
  g.imageSmoothingEnabled=false
  g.drawImage(b.canvas,offset,0,W*scale,H*scale)
  const task=local.auto&&local.extra?activeSide(s,m,i):focus(s,a,i)
  if(task&&typeof task.c!=='string')task.color='#c7b3ff'
  return {land,a,heroes,cx,cy,local,task,scale,offset}
}
