import {max,min,abs,round,floor,clamp,chapter,act,role,dist,tone,vitality,price,canAfford,gears,benefits,power,cooldown} from './lib.js'
import {chapters,chapterAt,actAt,sceneAt} from './script.js'
import {extra,errands,tracked} from './side.js'
import {expFor} from './campaign.js'
import {box,sheet} from './tiles.js'
import {names,mission,tabs} from './controls.js'
import {navy,panel,edge,inner,deep,gold,paper,pale,lilac,muted,label,prose,frame,chip,progress,disk,gauge,path,kite,flower,head,numberWord,divider,smallCoin,icon} from './ui.js'

function map(g,s,f,v){
  const {land,a}=v,stage=sceneAt(s.scene)
  const w=593,h=389,x=166,y=209,scl=min((w-12)/a.W,(h-12)/a.H)
  if(!land.map){
    const q=sheet(a.W,a.H)
    q.drawImage(land.floor,0,0)
    for(const m of a.props){
      if(['tree','house','stall','temple','torii'].includes(m.kind)){
        const tree=m.kind==='tree'
        box(q,m.x-(tree?6:17),m.y-(tree?5:17),tree?13:34,tree?9:17,tree?'#163f4880':'#672d48b6')
      }
    }
    land.map=q.canvas
  }
  const px=x+(w-a.W*scl)/2,py=y+(h-a.H*scl)/2
  frame(g,x,y,w,h,deep,edge)
  g.imageSmoothingEnabled=true;g.drawImage(land.map,px,py,a.W*scl,a.H*scl);g.imageSmoothingEnabled=false
  box(g,px,py,a.W*scl,a.H*scl,'#20153129')
  const pin=(u,b,c,r=9)=>{
    const x1=px+u*scl,y1=py+b*scl
    kite(g,x1,y1,r+3,r+4,navy);kite(g,x1,y1,r,r+1,c)
  }
  for(const q of s.g.q)pin(q[0],q[1],q[2]===-1?gold:tone(q[2]),11)
  for(const q of s.en)pin(q[2],q[3],'#fa6b65',6)
  const favor=extra(s,a,f.seat)
  if(favor)pin(favor.x,favor.y,lilac,9)
  if(s.g.base)pin(s.g.base[0],s.g.base[1],gold,10)
  if(s.seal&&v.task)pin(v.task.x,v.task.y,tone(f.seat),12)
  for(let j=0;j<2;j++){
    const pp=s.p[j],u=px+pp.x*scl,v=py+pp.y*scl
    disk(g,u,v,8,tone(j),navy,3)
    if(j===f.seat)disk(g,u,v,12,null, '#fffade',2)
  }
  label(g,167,181,chapterAt(s.scene).title+'  /  '+actAt(s.scene).title,25,gold,'left')
  label(g,756,181,(s.scene%20+1)+' / 20 幕',23,pale,'right')
  label(g,798,206,stage.title,31,gold,'left',750,280,true)
  label(g,798,260,mission(s,f.seat),23,paper,'left',550,302)
  divider(g,799,292,296)
  for(const [j,[c,n]] of [[tone(f.seat),names[f.seat]+' · 我'],[tone(1-f.seat),names[1-f.seat]+' · 同伴'],[gold,'目标  /  守护对象'],[lilac,'旅人  /  失物'],['#fa6b65','雾怪']].entries()){
    const yy=325+j*38
    if(j<2)disk(g,808,yy,8,c,navy,2)
    else kite(g,808,yy,8,10,c)
    label(g,833,yy,n,23,j<2?c:paper,'left')
  }
  chip(g,847,518,246,74,s.p[f.seat].auto?'停止引路':'前往目标',true,gold,26)
}
const perks=['四级后每三击追加剑气或扇花','四级后翻滚附带短暂护体','每四级缩短一次翻滚冷却','每四级额外提升恢复量']
function workshop(g,s,f){
  const p=s.p[f.seat]
  label(g,170,175,names[f.seat]+'  ·  等级 '+s.lv,27,tone(f.seat),'left')
  progress(g,418,166,265,17,s.xp/expFor(s.lv),tone(f.seat))
  label(g,699,175,'经验 '+s.xp+' / '+expFor(s.lv),21,pale,'left')
  smallCoin(g,976,176,15);label(g,1090,176,p.gold+' 枚',26,gold,'right')
  for(let j=0;j<4;j++){
    const y=200+j*108,n=p.gear[j],ok=canAfford(p,j)
    const flash=f.mem.bought===j&&f.now-f.mem.smith<.4
    frame(g,168,y,945,99,flash?'#634851':inner,flash?gold:'#51415b')
    icon(g,['knife','shield','dash','flower'][j],211,y+48,gold,1.26)
    label(g,251,y+33,gears[j]+'  '+n+' / 12',26,paper,'left')
    for(let b=0;b<12;b++)box(g,250+b*14,y+60,b%4===3?12:10,9,n>b?gold:'#584b64')
    label(g,453,y+32,benefits[j],24,paper,'left',600,380)
    label(g,453,y+67,perks[j],21,n>=4?tone(f.seat):pale,'left',500,380)
    chip(g,870,y+14,223,68,n===12?'已满级':'锻造   '+price(p,j)+' 枚',ok,gold,25)
  }
}
function book(g,s,f){
  const i=f.mem.chapter??chapter(s.scene),c=chapters[i],n=s.errands[i],d=errands[i]
  const here=i===chapter(s.scene),completed=!here||s.scene%20===19&&s.dialog?.step===1
  for(let j=0;j<8;j++){
    const active=j===i,known=j<=chapter(s.scene),y=175+j*57
    chip(g,162,y,232,49,numberWord(j+1)+'   '+(known?chapters[j].title:'尚未抵达'),active,gold,23)
    if(known&&s.errands[j]===3)kite(g,375,y+24,5,7,active?navy:lilac)
  }
  label(g,438,192,completed?c.promise:here?'本章进行中':'未解锁',28,gold,'left',750,280,true)
  const choice=c.acts.flatMap(a=>a.scenes).find(q=>q.kind==='choice').choices[s.choices[i]]
  if(choice)label(g,918,190,'约定 · '+choice.title,22,pale,'right',600,195)
  chip(g,938,161,164,58,'赏画',true,gold,25)
  if(completed){
    prose(g,438,239,c.memory,23,paper,28,1.38,520)
  }else{
    label(g,438,241,'化解本章的迷雾，取回灯中那段旧日回忆。',23,paper,'left',550)
    for(let j=0;j<4;j++){
      const xx=438+(j%2)*330,yy=308+floor(j/2)*52
      label(g,xx,yy,numberWord(j+1)+'  '+c.acts[j].title,23,act(s.scene)===j?tone(f.seat):pale,'left')
      for(let q=0;q<5;q++)kite(g,xx+182+q*21,yy,6,7,j*5+q<s.scene%20?gold:j*5+q===s.scene%20?tone(f.seat):'#51435e')
    }
  }
  divider(g,437,397,661)
  label(g,439,433,'旅人的心愿  ·  '+d.item,25,lilac,'left')
  label(g,1100,433,'已圆满 '+s.stars+' / 8',23,pale,'right')
  const text=n===0?'寻找旅人'+d.who+'，听一听他在为谁奔忙。':n===1?d.ask:n===2?d.found+' 送回给'+d.who+'吧。':d.end
  prose(g,439,476,text,23,paper,27,1.36,500)
  label(g,438,568,n===3?'已送达 · 体力 +3，铜钱 +9':'可选支线，之后的探索场景也能接续。',22,pale,'left',500,390)
  chip(g,863,541,239,64,n===3?'已完成':n===0?'寻找旅人':n===1?'追踪失物':'送还失物',n<3&&s.g.m==='field',lilac,25)
}
function skills(g,s,f){
  for(let i=0;i<2;i++){
    const p=s.p[i],x=168+i*483
    frame(g,x,180,456,251,inner,edge)
    head(g,f,-i-1,x+12,195,110)
    label(g,x+138,220,names[i]+(i===f.seat?'  ·  我':'  ·  同伴'),28,tone(i),'left')
    label(g,x+138,267,'体力 '+vitality(s,p)+'   攻击 '+round(power(s,p)*(i?12.4:16.5)),23,paper,'left')
    label(g,x+24,332,i?'扇击 · 远程锁定，第三击溅射':'连斩 · 近身挥刀，第三击回旋',24,paper,'left')
    label(g,x+24,381,(i?'花祈 · 回复体力并引爆花火':'青岚 · 护体并扫清附近弹幕'),24,gold,'left')
    label(g,x+432,300,'冷却 '+cooldown(p).toFixed(1)+' 秒',20,pale,'right')
  }
  const tips=['近距离相隔不到 1.6 秒使用绝技，可合击清屏并短暂无敌。','按住攻击自动锁定附近敌人。用翻滚躲开红圈，靠近倒下的同伴即可救起。','引路只负责赶路，抵达标记后需要互动。战斗会在手记打开时继续。','约定加成　攻击 '+s.bless[0]+' 次　守护 '+s.bless[1]+' 次　·　灯丸会自动疗伤。']
  for(let i=0;i<tips.length;i++){
    kite(g,181,466+i*44,6,8,i===0?gold:lilac)
    label(g,207,466+i*44,tips[i],23,i===0?gold:paper,'left',520,887)
  }
}
export function journal(g,s,f,v){
  box(g,0,0,1280,720,'#13122bb8')
  frame(g,120,64,1040,593,panel,gold,true)
  for(let j=0;j<tabs.length;j++)chip(g,155+j*218,84,207,63,tabs[j],f.mem.tab===j,gold,27)
  icon(g,'close',1103,116,paper)
  if(f.mem.tab===0)map(g,s,f,v)
  else if(f.mem.tab===1)workshop(g,s,f)
  else if(f.mem.tab===2)book(g,s,f)
  else skills(g,s,f)
}
