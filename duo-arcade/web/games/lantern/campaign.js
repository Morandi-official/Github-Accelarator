import {help} from './side.js'
import {min,round,max,floor,ceil,dt,chapter,act,kindOf,END,price,canAfford,clamp,role,vitality,power,event,num,chance,at} from './lib.js'
import {randomAtlas,clear} from './atlas.js'
import {sceneAt,chapterAt,actAt} from './script.js'
import {startGoal,implement,play,goalView,guideAction} from './journey.js'
import {enemyView} from './combat.js'

// The field is derived entirely from seed, episode and the authored script. It
// is excluded from snapshots, checkpoints and JSON round trips.
function field(s){
  if(s._atlas?.scene!==s.scene){
    const a=randomAtlas(s.seed,s.scene,sceneAt(s.scene));a.scene=s.scene
    Object.defineProperty(s,'_atlas',{enumerable:false,configurable:true,value:a})
  }
  return s._atlas
}
export function scriptLine(s){
  const story=sceneAt(s.scene),d=s.dialog
  if(!d)return null
  if(d.step===0){
    const intro=story.intro||[]
    return d.n<intro.length?intro[d.n]:{speaker:story.speaker,name:story.name,text:story.text}
  }
  const after=typeof story.after==='string'?{speaker:story.speaker,name:story.name,text:story.after}:story.after
  if(story.kind==='choice'&&d.n===0)return story.choices[s.choices[chapter(s.scene)]].reply
  const pages=story.kind==='boss'?[after,...chapterAt(s.scene).ending]:[after]
  return pages[min(d.n,pages.length-1)]
}
function hero(i,old){
  return {i,note:-1,extra:false,gear:old?.gear??[0,0,0,0],gold:old?.gold??4,kills:old?.kills??0,
    x:0,y:0,u:0,v:0,mx:0,my:0,hold:0,attack:0,edge:0,combo:0,face:0,aim:0,inv:0,guard:0,spell:0,
    at:-100,blink:0,swing:0,lunge:0,dodge:0,ru:0,rv:0,roll:0,dead:0,rescue:0,auto:false,slow:0}
}
function begin(s){
  const a=field(s),c=sceneAt(s.scene)
  s.age=0;s.seal=null;s.foxCD=1;s.combo=0;s.fx=[];s.shots=[];s.risks=[];s.en=[];s.gold=0
  s.p=s.p.map((o,i)=>{
    const p=hero(i,o)
    p.x=a.loc[0].x+role(i)*15;p.y=a.loc[0].y+11;p.hp=vitality(s,p)
    return p
  })
  startGoal(s,a)
  s.dialog={step:0,n:0,bits:0,len:(c.intro?.length||0)+1,t:0}
}
export function create(seed){
  const s={seed:seed>>>0,scene:0,t:0,tick:0,age:0,lv:1,xp:0,seq:0,choices:Array(8).fill(-1),
    bless:[0,0],errands:Array(8).fill(0),stars:0,kills:0,combo:0,p:[hero(0),hero(1)],result:null}
  begin(s)
  return s
}
export function startAt(seed,index){
  const s=create(seed)
  s.scene=index;s.lv=1+floor(index/2.8)
  for(const p of s.p)p.gear=[0,1,2,3].map(()=>floor(index/19))
  begin(s);return s
}
export function expFor(lv){return 31+floor(lv*.37)}
function finishScene(s){
  const boss=s.g.k==='boss',choice=s.g.k==='choice'
  const g=s.g
  s.xp+=boss?39:13+min(6,g.merit*2)
  while(s.xp>=expFor(s.lv)){s.xp-=expFor(s.lv);s.lv++}
  s.gold=boss?12:3+min(3,g.merit)+(g.base&&!g.miss?1:0)
  for(const p of s.p){
    p.gold+=s.gold
    p.auto=false;p.attack=p.hold=p.edge=p.u=p.v=p.mx=p.my=p.dead=0
    p.hp=vitality(s,p)
  }
  s.en=[];s.risks=[];s.shots=[]
  s.dialog={step:1,n:0,t:0,len:boss?1+chapterAt(s.scene).ending.length:choice?2:1,bits:0}
  event(s,s.p[0],'reward')
}
function page(s){
  const d=s.dialog
  d.t+=dt
  if(d.t<.3||d.t<9&&d.bits!==3)return
  d.n++;d.bits=0;d.t=0
  if(d.n<d.len)return
  if(d.step&&s.g.k==='boss'&&!d.memory){
    d.n=d.len-1;d.memory=true
    return
  }
  s.dialog=null
  if(!d.step)return
  if(s.scene>=END-1){
    s.result={winner:'both',score:s.p.map(p=>p.kills),text:'八盏灯重归河上，长夜尽头有人等你'}
  }else{s.scene++;begin(s)}
}
export function valid(a){
  if(!a||typeof a!=='object'||Array.isArray(a))return false
  if(['advance','guide','help'].includes(a.k))return true
  if(a.k==='garden')return Number.isInteger(a.v)&&a.v>=0&&a.v<=4
  if(a.k==='track')return Number.isInteger(a.v)&&a.v>=0&&a.v<8
  if(a.k==='buy'||a.k==='answer')return Number.isInteger(a.v)&&a.v>=0&&a.v<=(a.k==='buy'?3:2)
  if(a.k!=='pad')return false
  if(a.x!==undefined||a.y!==undefined){
    if(![a.x,a.y].every(v=>Number.isFinite(v)&&v>=-1&&v<=1))return false
  }
  for(const k of ['hit','cast','roll','keep'])if(a[k]!==undefined&&typeof a[k]!=='boolean')return false
  return a.x!==undefined||a.hit!==undefined||a.cast===true||a.roll===true
}
export function input(s,i,a){
  if(s.result||(i!==0&&i!==1)||!valid(a))return
  const p=s.p[i]
  if(a.k==='buy'&&canAfford(p,a.v)){
    p.gold-=price(p,a.v);p.gear[a.v]++
    if(a.v===1)p.hp=min(vitality(s,p),p.hp+13)
    event(s,p,'forge',a.v)
    return
  }
  if(s.dialog){
    if(a.k==='advance'&&s.dialog.t>.11)s.dialog.bits|=1<<i
    return
  }
  if(a.k==='track'){
    if(a.v<=chapter(s.scene)&&s.g.mode==='field'&&s.errands[a.v]<3&&!p.dead){
      p.note=a.v;p.extra=true;p.auto=true
    }
    return
  }
  if(a.k==='help'){help(s,field(s),i);return}
  implement(s,i,a)
}
export function step(s,delta=dt){
  if(s.result)return
  s.t+=dt;s.tick++
  s.fx=s.fx.filter(e=>s.tick-e[5]<24)
  if(s.dialog){page(s);return}
  s.age+=dt
  play(s,field(s))
  if(s.g.mode==='done')finishScene(s)
}
export function bot(s,i){
  if(s.result||(i!==0&&i!==1))return
  const p=s.p[i]
  if(s.dialog){
    if(s.tick%10)return
    const k=[0,1,2,3].sort((a,b)=>p.gear[a]-p.gear[b])[0]
    if(canAfford(p,k)&&s.dialog.step===1)return {k:'buy',v:k}
    if(s.dialog.t>2.15&&!(s.dialog.bits&(1<<i)))return {k:'advance'}
    return
  }
  return guideAction(s,i,field(s))
}
export function view(s){
  const g=goalView(s.g)
  return {seed:s.seed,scene:s.scene,tick:s.tick,t:num(s.t),age:num(s.age),lv:s.lv,xp:s.xp,choices:s.choices,bless:s.bless,
    stars:s.stars,errands:s.errands,combo:num(s.combo),result:s.result,dialog:s.dialog?{...s.dialog,t:num(s.dialog.t)}:null,gold:s.gold,
    seal:s.seal?{...s.seal,hold:s.seal.hold.map(num)}:null,g,fx:s.fx,
    p:s.p.map(p=>({x:num(p.x),y:num(p.y),u:round(p.u),v:round(p.v),hp:p.hp,face:p.face,aim:p.aim,
      dead:num(p.dead),inv:num(p.inv),guard:num(p.guard),blink:num(p.blink),spell:num(p.spell),lunge:num(p.lunge),dodge:num(p.dodge),
      roll:num(p.roll),auto:p.auto,note:p.note,extra:p.auto&&p.extra,gear:p.gear,gold:p.gold,kills:p.kills})),
    en:s.en.map(enemyView),
    shots:s.shots.map(q=>[q.id,round(q.x),round(q.y),q.k]),
    risks:s.risks.map(q=>[round(q.x),round(q.y),q.r,round(q.t/q.total*100),q.k])}
}
export const saveLabel=s=>'第 '+(chapter(s.scene)+1)+' 章 · '+chapterAt(s.scene).title+' '+(s.scene%20+1)+'/20'
export function save(s){
  if(!s||s.result)return null
  const o=JSON.parse(JSON.stringify(s))
  for(const p of o.p){
    p.auto=false;p.attack=p.edge=p.u=p.v=p.hold=p.mx=p.my=p.dodge=0
    p.inv=max(.9,p.inv)
  }
  if(o.dialog)o.dialog.bits=0
  o.fx=[]
  delete o.result
  return o
}
export function restore(o){
  if(!o||!Number.isInteger(o.scene)||o.scene<0||o.scene>=END||o.p?.length!==2||o.g?.k!==sceneAt(o.scene).kind)throw Error('灯影物语的存档版本不匹配')
  const s={...o,result:null}
  field(s)
  return s
}
