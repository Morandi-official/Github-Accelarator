import {create,input,step,bot,view,save,restore,saveLabel,isStart,campaign,radius,costs,PICK_TIME,sequence} from './bastion/rules.js'
import {board,path} from './bastion/roads.js'
import {backdrop} from './bastion/land.js'
import {platform,creature} from './bastion/actors.js'
import {bright,line,shortName} from './bastion/paint.js'
import {rangeRing,beams,sigilBursts,impact,portalAlert,omen} from './bastion/effects.js'
import {draftPanel,buffStrip,equipped} from './bastion/cards.js'
import {quickStatus,campaignHUD,libraryTouch,library} from './bastion/hud.js'

function touch(s,e,fx){
  if(e.type!=='down'||s.result||!Number.isFinite(e.x)||!Number.isFinite(e.y))return
  const i=fx.seat,m=fx.mem,{x,y}=e
  const note=(text)=>{m.note={text,until:fx.now+1.35};fx.sound('tick')}
  if(x<0||x>720||y<0||y>1000)return
  const long=campaign(s),{plots}=board(s)
  const send=action=>long?{...action,stage:s.stage}:action
  const focus=id=>{
    if(s.until[i]-s.tick>112)return
    m.note=null;m.inspect=null;m.book=false
    m.cursor=[id,fx.now]
    fx.sound('select');fx.buzz(8)
    return send({t:'aim',id})
  }
  if(s.draft){
    const d=s.draft
    if(d.picks[i]>=0||d.left>PICK_TIME-10||x<30||x>690)return
    const k=Math.floor((y-202)/201)
    if(k<0||k>2||y>202+201*k+189)return
    m.pickPress=[sequence(s),k,fx.now]
    m.note=null;m.inspect=null;m.detail=null
    fx.sound('select');fx.buzz(14)
    return send({t:'pick',k,wave:sequence(s)})
  }
  if(long&&m.book&&!s.boss?.warn){
    libraryTouch(s,x,y,fx)
    return
  }
  if(s.boss?.warn&&y<=85)return focus(s.boss.id)
  if(y<80){
    if(i===0&&x>518&&isStart(s)){
      if(m.quickUntil>fx.now){fx.buzz(20);fx.sound('start');return send({t:'quick'})}
      m.quickUntil=fx.now+2.35;m.note=null;fx.sound('select')
    }
    return
  }
  m.quickUntil=0
  if(!long&&y<149&&(x<248||x>470)){
    const who=x<248?i:1-i,ids=equipped(s,who)
    if(ids.length){
      const index=Math.min(ids.length-1,Math.max(0,Math.round((x-(who===i?76:532))/37)))
      m.detail={who,id:ids[index],until:fx.now+2.4}
      fx.sound('tick')
      return
    }
  }
  m.detail=null
  if(y>857){
    if(!s.units.length)return note('魔物出现后才能施法')
    if(long&&x>=254&&x<466){
      if(s.link<100)return note('联手集火或冰火连击可积蓄能量')
      if(s.armed===i)return note('已邀请，等队友回应')
      m.press=[2,fx.now];m.note=null
      fx.sound('select');fx.buzz(15)
      return send({t:'duo'})
    }
    const k=x>=360?1:0
    if(s.cooldown[i][k]>s.tick)return note('法术正在冷却')
    m.press=[k,fx.now]
    m.note=null
    fx.buzz(k?24:10)
    return send({t:'cast',k})
  }
  if(y>780){
    if(long&&!s.boss?.warn){
      const who=x<360?i:1-i
      m.book={who,id:Math.max(0,s.perks[who].findIndex(n=>n>0))}
      fx.sound('select')
    }
    return
  }
  let id=null,dist=46**2
  for(const u of s.units){
    const [a,b]=path(s,u[4]/30),large=u[1]===3
    const d=((a-x)**2+(b+(u[0]%3-1)*10-(large?34:13)-y)**2)*(large?.55:1)
    if(u[2]>0&&d<dist){id=u[0];dist=d}
  }
  let k=-1,near=65**2
  for(let j=0;j<8;j++){
    const [a,b]=plots[j],d=Math.min((a-x)**2+(b-y)**2,s.towers[j]?(a-x)**2+(b-34-y)**2:Infinity)
    if(d<=near){near=d;k=j}
  }
  if(id!==null&&dist<near)return focus(id)
  if(k<0)return
  const tower=s.towers[k], level=tower?tower[1]:0
  m.inspect={k,until:fx.now+1.2}
  if(tower&&tower[0]!==i)return note('队友的'+shortName[1-i]+' · '+level+' 级')
  if(!tower&&s.count[i]>=4)return note('已建满 4 座塔，点自己的塔升级')
  if(level>=3)return note('这座塔已满级')
  if(s.cash[i]<costs[level])return note('还差 '+(costs[level]-s.cash[i])+' 金币')
  m.note=null
  fx.buzz(10)
  fx.sound('select')
  return send({t:'build',k})
}
function draw(g,s,fx){
  const t=fx.reduceMotion?0:fx.now,m=fx.mem
  g.lineJoin='round';g.lineCap='round'
  const {plots}=board(s),long=campaign(s)
  backdrop(g,s,m,t,fx.quality==='low')
  if(m.inspect?.until>fx.now){
    const k=m.inspect.k,w=s.towers[k],seat=w?w[0]:fx.seat
    rangeRing(g,s,k,seat,radius(s,seat,w?w[1]:1),t)
  }
  for(let k=0;k<plots.length;k++)platform(g,s,k,fx,t)
  portalAlert(g,s,t)
  omen(g,s,fx,t)
  const prev=fx.prev?.stage===s.stage&&fx.prev.mode===s.mode?fx.prev.units:null
  for(const u of s.units){
    const older=prev?.find(v=>v[0]===u[0])
    const d=older?older[4]+(fx.alpha??1)*(u[4]-older[4]):u[4]
    const [x,y]=path(s,d/30)
    const py=y+(u[0]%3-1)*10
    creature(g,u,x,py,s,t,fx)
    for(const i of [0,1]){
      const tapped=i===fx.seat&&m.cursor?.[0]===u[0]&&fx.now-m.cursor[1]<.2
      if(!tapped&&(s.aim[i]!==u[0]||s.until[i]<=s.tick))continue
      g.save();g.translate(x,py-(u[1]===3?34:10));g.rotate(t*.8+i*Math.PI/4)
      const r=(u[1]===3?51:33)+(tapped?5:0)
      for(let k=0;k<4;k++){
        g.rotate(Math.PI/2)
        const a=[r,-10,r,0,r-6,6]
        line(g,a,'#283349',7);line(g,a,bright[i],4)
      }
      g.restore()
    }
  }
  beams(g,s,fx,t)
  sigilBursts(g,s,fx)
  impact(g,s,fx)
  if(long){
    if(s.boss?.warn||s.draft||s.result)m.book=false
    campaignHUD(g,s,fx,t)
    if(m.book)library(g,s,fx,t)
  }else{
    quickStatus(g,s,fx,t)
    if(!s.draft)buffStrip(g,s,fx)
  }
  if(s.draft)draftPanel(g,s,fx)
}

export default {
  id:'bastion',name:'双人守塔',genre:'塔防',coop:true,accent:'#58c69e',
  duration:'约 12–16 分钟',tagline:'冰火合击，远征八座城堡',
  rules:[
    '协力守住八座城堡，每关三波。水晶生命归零则失败。进度保存在每关起点，房主可在开场切换六波速战。',
    '点 ＋ 建塔，再点升级。每人最多四座、每塔三级。冰火塔相邻能增伤，焰塔攻击结霜魔物额外增伤 45%。',
    '点怪集火，点下方施法。能量满后两人先后点合击，冰封全场。首领蓄力时，两人各点一次红条打断。',
    '每波三选一，符文可叠三级。过关再选职业专精，成长随远征保留。点头像查看成长，个人分为总伤害。'
  ],hint:'点塔升级 · 点怪集火 · 两人点红条打断首领',
  create,input,step,bot,touch,draw,view,save,restore,saveLabel
}
