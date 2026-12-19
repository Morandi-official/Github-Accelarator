import {courtTouch} from './court-view.js'
import {max,min,abs,ceil,hypot,round,dist,role,at,chapter,clamp,closest,canAfford,tone,types} from './lib.js'
import {sceneAt,chapterAt} from './script.js'
import {extra,tracked,errands} from './side.js'
import {runePosition,bite} from './journey.js'

export const names=['叶澄','朱音']
export const joy=[147,566,98],strike=[1145,563,94],evade=[1038,431,61],art=[956,603,65]
export const book=[1108,47,59],guide=[965,47,57]
export const miniKeys=[401,640,879],choices=[416,864]
export const tabs=['舆图','锻造','手记','招式']
export const combatMode=s=>s.g.m==='fight'||s.g.m==='recover'||s.g.m==='rest'
export const isMini=s=>s.g.m==='mini'||s.g.m==='choice'||s.g.m==='court'
export const near=(a,b,r=24)=>a&&b&&dist(a,b)<=r
export const focus=(s,a,i)=>{
  const g=s.g,p=s.p[i],mate=s.p[1-i]
  if(s.seal){
    if(s.seal.bits&(1<<i))return
    return {...runePosition(a,i,s.seal),c:tone(i),kind:'seal'}
  }
  if(g.m==='fight'){
    if(mate.dead>0)return {...mate,c:tone(1-i),kind:'mate'}
    const foe=closest(p,s.en.map(q=>at(q[2],q[3])))
    if(foe)return {...foe,c:'#ff7777',kind:'enemy'}
    return
  }
  if(g.m==='recover'||g.m==='travel'&&g.k!=='boat')return {x:g.base[0],y:g.base[1],c:'#ffe29a',kind:'base'}
  if(g.m==='field'&&(g.b&(1<<i)))return
  const q=g.q.find(q=>q[2]===-1||q[2]===i)
  if(q)return {x:q[0],y:q[1],c:q[2]===-1?'#ffdf76':tone(i),kind:g.k}
  if(g.m==='field'&&g.q.length)return {x:g.q[0][0],y:g.q[0][1],c:tone(1-i),kind:'mategoal'}
}
export const activeSide=(s,m,i)=>{
  const a=m.land?.a
  if(!a||m.land.idx!==s.scene)return null
  return extra(s,a,i)
}
export const beside=(s,m,i)=>{
  const q=activeSide(s,m,i)
  return q&&near(q,s.p[i],27)?q:null
}
export const labelFor=(s,i)=>{
  if(s.seal)return '解印'
  if(s.g.m==='fight'||s.g.m==='rest')return i?'扇击':'连斩'
  if(s.g.m==='recover')return '修复'
  if(s.g.m==='travel')return '护送'
  return ({meet:'交谈',gather:'采集',duet:'长按',defend:'补灯',fish:'下钩',rescue:'营救',echo:'奏乐',hunt:'追萤',brew:'调制',
    relay:'点灯',race:'穿行',choice:'拾取',ruin:'解谜',treasure:'寻宝'})[s.g.k]||'互动'
}
export function mission(s,i){
  const g=s.g,p=s.p[i],mate=s.p[1-i],item=sceneAt(s.scene).item
  if(p.dead)return mate.dead?'稍候，灯丸会唤醒你':'同伴靠近可加快苏醒'
  if(s.seal)return s.seal.bits&(1<<i)?'已破印，等待同伴':'靠近同色法阵，长按解印'
  if(g.m==='recover')return '靠近守护目标，长按修复'
  if(g.m==='fight'){
    if(mate.dead)return '靠近同伴，停留一秒救起'
    if(g.base)return '守护'+(g.k==='boat'?'河灯':g.k==='escort'?'行人':'灯台')+'，击退雾怪'
    if(g.k==='boss')return chapterAt(s.scene).boss+' · 留意红圈'
    if(g.k==='duel'&&g.n>0)return '两名守卫擅长交叉进攻'
    if(g.k==='elite'&&g.n>0)return '躲开蓄力，合击强敌'
    return '靠近敌人，长按'+(i?'扇击':'连斩')
  }
  if(g.m==='travel'){
    if(!g.base[4])return g.k==='boat'?'沿岸靠近河灯，它会前进':'靠近行人，陪他赶路'
    return g.k==='boat'?'沿岸跟随河灯，留意伏击':g.k==='rescue'?'陪获救的村民走到安全处':'跟住行人，留意伏击'
  }
  if(g.m==='rest')return '歇一歇，下一波约 '+ceil(g.w)+' 秒'
  if(g.b&(1<<i))return '已完成，等同伴赶到标记'
  if(g.q[0]&&g.q.length===1&&g.q[0][2]===1-i)return '轮到'+names[1-i]+'，跟上同伴'
  return ({
    meet:'两人靠近村民，分别交谈',defend:'前往同色灯座，长按补灯',gather:'各往同色标记采集'+item,duet:'靠近同色法阵，长按蓄力',fish:'到岸边，两人分别下钩',
    rescue:'靠近求救者，发起营救',echo:'到同色钟边，一起奏乐',hunt:'各自追上同色的萤光',
    brew:'各自找到原料，合作调制',relay:'各自点亮同色灯龛',race:'两人都要穿过金色门环',
    choice:'各自寻回'+item+'，再商量',ruin:'找到同色石盘，合力解谜',treasure:'沿同色箭头寻找'+item
  })[g.k]||types[g.k]
}
const actionAt=(e,button,extra=0)=>hypot(e.x-button[0],e.y-button[1])<button[2]+extra
const inside=(e,x,y,w,h)=>e.x>=x&&e.x<=x+w&&e.y>=y&&e.y<=y+h
const menu=(s,f,v)=>{
  const m=f.mem
  m.gallery=false;m.clean=false
  m.tab=v;m.open=v>=0;m.chapter=chapter(s.scene)
  m.moving=null;m.striking=null;m.stick=[0,0];m.changed=f.now
  f.sound(v<0?'tap':'select')
  return {k:'pad',x:0,y:0,hit:false}
}
export function toast(f,text,duration=2){
  f.mem.tip=text;f.mem.tipEnd=f.now+duration
}
function panelTouch(s,e,f){
  const m=f.mem,p=s.p[f.seat]
  if(m.gallery){
    if(!m.clean&&e.y<126&&e.x<300)m.gallery=false
    else if(!m.clean&&e.y>=566&&e.x<=293&&m.chapter>0)m.chapter--
    else if(!m.clean&&e.y>=566&&e.x>=987&&m.chapter<chapter(s.scene))m.chapter++
    else m.clean=!m.clean
    f.sound('tap');return
  }
  if(inside(e,1056,59,113,97)||!inside(e,115,72,1050,592))return menu(s,f,-1)
  if(e.y<162){
    const n=clamp(Math.floor((e.x-151)/218),0,3)
    m.tab=n;f.sound('tap');return
  }
  if(m.tab===1){
    const j=Math.floor((e.y-196)/108)
    if(j<0||j>=4||e.x<871)return
    if(canAfford(p,j)){f.sound('tap');return {k:'buy',v:j}}
    toast(f,p.gear[j]>=12?'已经锻造到顶级':'铜钱不够，完成委托后再来')
  }else if(m.tab===2){
    if(inside(e,923,156,195,72)){m.gallery=true;m.clean=false;f.sound('bell');return}
    if(e.x<=412){
      const j=Math.floor((e.y-174)/57)
      if(j<0||j>7)return
      if(j<=chapter(s.scene)){m.chapter=j;f.sound('tap')}
      else toast(f,'抵达该章后解锁')
      return
    }
    if(inside(e,867,529,255,105)){
      const v=m.chapter
      if(s.errands[v]>=3)return
      if(s.g.m!=='field'){toast(f,'在走访、采集等探索场景中可跟随');return}
      menu(s,f,-1);return {k:'track',v}
    }
  }else if(m.tab===0){
    if(inside(e,847,510,267,111)){
      menu(s,f,-1);return {k:'guide'}
    }
  }
}
function miniTouch(s,e,f){
  if(s.g.m==='court')return courtTouch(s,e,f)
  const g=s.g,i=f.seat
  let v=-1
  if(g.m==='choice'){
    if(e.y>=326&&e.y<=570)for(let j=0;j<2;j++)if(abs(e.x-choices[j])<207)v=j
  }else{
    if(g.b&(1<<i))return
    const m=g.mini
    if(m.play>.05||m.linger>.08)return
    if(g.k==='fish'){
      if(inside(e,446,418,388,148))v=0
    }else{
      if(g.k!=='ruin'&&i!==(m.turn+m.progress)%2)return
      if(e.y>=388&&e.y<577)for(let j=0;j<3;j++)if(abs(e.x-miniKeys[j])<111)v=j
    }
  }
  if(v<0)return
  f.mem.key=v;f.mem.keyTime=f.now;f.sound('tap');f.buzz(7)
  return {k:'answer',v}
}
export function touch(s,e,f){
  if(s.result||e.id==null)return
  const m=f.mem,i=f.seat,down=e.type==='down'
  if(e.type==='up'||e.type==='cancel'){
    if(e.id===m.moving){
      m.moving=null;m.stick=[0,0];m.changed=f.now
      return {k:'pad',x:0,y:0}
    }
    if(e.id===m.striking){
      m.striking=null
      return {k:'pad',hit:false}
    }
    return
  }
  if(!Number.isFinite(e.x)||!Number.isFinite(e.y))return
  if(s.dialog){
    if(!down||s.dialog.bits&(1<<i))return
    f.sound('tap');return {k:'advance'}
  }
  if(isMini(s))return down?miniTouch(s,e,f):undefined
  if(m.open)return down?panelTouch(s,e,f):undefined
  if(down){
    if(actionAt(e,book,8))return menu(s,f,0)
    if(actionAt(e,guide,9)){
      f.sound('tap');m.guide=f.now
      if(s.g.m==='rest'||s.p[i].dead)return
      return {k:'guide'}
    }
    if(s.p[i].dead)return
    if(inside(e,1045,242,202,103)&&beside(s,m,i)){
      f.sound('tap');f.buzz(10);return {k:'help'}
    }
    if(actionAt(e,strike,9)){
      if(m.striking!=null)return
      if(['hunt','race'].includes(s.g.k)||s.g.m==='travel'){
        f.sound('tap');return {k:'guide'}
      }
      m.striking=e.id;m.hitAt=f.now;f.sound('tap');f.buzz(6)
      return {k:'pad',hit:true}
    }
    if(actionAt(e,art,13)){
      if(s.seal||s.g.m==='recover'){toast(f,'先完成长按蓄力');return}
      if(s.p[i].spell>0)return
      f.sound('bell');m.spell=f.now;f.buzz(10)
      return {k:'pad',cast:true}
    }
    if(actionAt(e,evade,11)){
      if(s.seal||s.p[i].roll>0)return
      m.dodge=f.now;f.sound('dash')
      return {k:'pad',roll:true}
    }
    if(e.x>380||e.y<345||m.moving!=null)return
    m.moving=e.id;f.buzz(5)
  }
  if(e.id===m.moving){
    const dx=e.x-joy[0],dy=e.y-joy[1],k=hypot(dx,dy)
    const r=k<11?0:1/max(57,k)
    const x=round(dx*r*100)/100,y=round(dy*r*100)/100
    m.stick=[x,y];m.changed=f.now
    return {k:'pad',x,y}
  }
}
export function pulse(s,f){
  const m=f.mem
  if(s.dialog||isMini(s)||s.result||m.open||s.p[f.seat].dead)return
  if(m.moving==null&&m.striking==null)return
  const a={k:'pad',keep:true}
  if(m.moving!=null){a.x=m.stick[0];a.y=m.stick[1]}
  if(m.striking!=null)a.hit=true
  return a
}
export function feedback(s,f){
  const m=f.mem,z=chapter(s.scene)
  const mood=isMini(s)?'quiet':s.dialog?(s.dialog.len>1?'quiet':'explore'):s.g.k==='boss'?'boss':combatMode(s)?'battle':'explore'
  m.environment='lantern:'+z+':'+mood
  if(m.scene!==s.scene){
    m.gallery=false;m.scene=s.scene;m.open=false;m.tipEnd=0;m.dawn=f.now
    m.self=null;m.fox=null;m.camera=null;m.listen=-1
    m.stick=[0,0];m.moving=m.striking=null
  }
  if(s.dialog||isMini(s)||s.p[f.seat].dead){
    m.moving=m.striking=null;m.stick=[0,0]
    if(!s.p[f.seat].dead)m.open=false
  }
  if(s.g.m==='mini'&&s.g.k==='echo'){
    const k=s.g.mini,cur=Math.floor((k.notes.length*.64+.17-k.play)/.64)
    if(cur!==m.listen&&cur>=0&&cur<k.notes.length&&k.play>0){
      m.listen=cur;f.sound('note'+(2+k.notes[cur]*2))
    }
  }else m.listen=-1
  for(const [id,k,x,y,v,at] of s.fx){
    if(id<=(m.seen||0))continue
    m.seen=id
    if(s.tick-at>15)continue
    if(k==='tone')f.sound('note'+(2+v*2))
    else{
      const sound={forge:'coin',miss:'bad',seal:'bell',hook:'bell',clear:'good',reward:'good',favor:'coin',jade:'boom',flare:'bell',
        link:'good',crit:'hit',fall:'pop',ouch:'bad',return:'coin',spawn:'bounce',phase:'boom',slash:'shoot',fan:'shoot'}[k]
      if(sound&&(k!=='spawn'||f.now-(m.spawn||0)>.25)){f.sound(sound);if(k==='spawn')m.spawn=f.now}
    }
    if(k==='favor'){
      const c=Math.floor(v/3),n=v%3,d=errands[c]
      toast(f,[d.ask,d.found,d.end+'  铜钱 +9'][n],4.8)
    }
    if(k==='link'){m.shake=f.now;f.buzz(23)}
    if(k==='ouch'&&near(s.p[f.seat],{x,y},12)){m.shake=f.now;f.buzz(16)}
    if(k==='forge'){m.smith=f.now;m.bought=v}
  }
}
