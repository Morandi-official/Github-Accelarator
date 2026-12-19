import {min,max,round,floor,ceil,sin,cos,abs,hypot,atan2,PI,TAU,clamp,dist,chapter,tone,vitality,cooldown,types,canAfford} from './lib.js'
import {chapterAt,sceneAt} from './script.js'
import {box} from './tiles.js'
import {navy,panel,deep,gold,edge,inner,paper,pale,lilac,muted,label,prose,frame,chip,progress,disk,gauge,path,kite,flower,head,numberWord,smallCoin,icon} from './ui.js'
import {names,joy,strike,evade,art,book,guide,beside,activeSide,mission,labelFor,near} from './controls.js'

function status(g,s,f){
  const i=f.seat,p=s.p[i],q=s.g,z=chapter(s.scene)
  frame(g,103,10,316,92,'#211e35e8','#bc935f')
  for(let a=0;a<2;a++){
    const j=a?1-i:i,u=s.p[j],y=37+a*38
    const n=names[j]
    label(g,120,y,n,23,tone(j),'left',750)
    if(!a)label(g,174,y,'我',19,paper,'left')
    const hp=u.hp/vitality(s,u)
    progress(g,205,y-8,132,16,hp,tone(j))
    label(g,400,y,u.dead?ceil(u.dead)+'s':u.hp,21,paper,'right',650)
  }
  frame(g,428,10,467,92,'#211e35ed','#cb9a5d')
  const n=s.seal?s.seal.round:q.n,N=s.seal?s.seal.count:q.N
  label(g,449,36,sceneAt(s.scene).title,26,gold,'left',740,213,true)
  label(g,873,36,(s.seal?'破印':types[q.k])+'  '+n+' / '+N,23,pale,'right')
  label(g,660,75,mission(s,i),24,paper,'center',600,427)
  for(let j=0;j<2;j++){
    const [x,y]=j?book:guide
    const auto=!j&&p.auto
    frame(g,x-62,10,123,79,auto?'#275252':'#211e35e8',auto?tone(i):'#bc935f')
    icon(g,j?'book':'guide',x-30,y+1,auto?tone(i):gold,.78)
    label(g,x+18,y+1,j?'卷册':auto?'停下':'引路',24,paper)
    if(j&&[0,1,2,3].some(k=>canAfford(p,k)))kite(g,x+54,y-25,8,9,'#ffab5d')
  }
  if(s.g.k==='boss'||s.g.k==='elite'||s.g.k==='duel'){
    const en=s.en.filter(v=>v[6]!==0)
    if(en.length){
      const width=en.length===1?420:205
      for(let j=0;j<en.length;j++)progress(g,450+j*214,111,width,15,en[j][4]/100,j?'#ec7ea3':'#f28b57')
    }
  }else if(q.base){
    frame(g,452,107,416,49,'#201f39db',edge)
    label(g,472,131,q.k==='boat'?'河灯':q.k==='escort'||q.k==='rescue'?'行人':'灯台',21,gold,'left')
    progress(g,540,124,235,13,q.base[2]/100,gold)
    label(g,846,131,q.base[2]+'%',21,paper,'right')
  }
  if(s.combo>0)label(g,620,618,'双灯合击',30,gold,'center',760,324,true,5)
}
function joystick(g,m,i){
  const [x,y,r]=joy,stick=m.stick||[0,0],c=tone(i)
  disk(g,x,y,r,'#17152e76','#f1e1aeac',4)
  disk(g,x,y,r-11,'#311c3d22','#22172c9a',3)
  disk(g,x,y,57,null,'#fff7c84c',2)
  for(let j=0;j<4;j++){
    g.save();g.translate(x,y);g.rotate(j*PI/2)
    path(g,[-10,-68,0,-79,10,-68],m.moving!=null?c:paper,4);g.restore()
  }
  const u=x+stick[0]*56,v=y+stick[1]*56
  disk(g,u,v+4,40,'#1c17369e')
  disk(g,u,v,39,'#252238dd',m.moving!=null?c:'#e5ce96',3)
  disk(g,u,v,31,'#3b3851',edge,2)
  kite(g,u,v,13,16,c);kite(g,u,v,6,8,inner)
}
function button(g,button,c,k,title,pressed,cool=0,left=0,active=false){
  const [x,v,r]=button,y=v+(pressed?4:0),big=r>80
  disk(g,x,v+5,r+2,'#1a132969')
  disk(g,x,y,r,'#181532cb',pressed||active?c:'#dfbc88',4)
  disk(g,x,y,r-8,pressed?c:active?'#454046d9':'#27243aba',c,2)
  if(cool>0){
    disk(g,x,y,r-7,'#170f24a3')
    gauge(g,x,y,r-4,1-cool,c,6)
  }
  if(cool>0)label(g,x,y-14,(ceil(left*10)/10).toFixed(1),25,c)
  else icon(g,k,x,y-(big?21:15),pressed?navy:c,big?1.63:1)
  label(g,x,y+(big?30:19),title,big?32:23,pressed?navy:paper,'center',780)
}
function controls(g,s,f,v){
  const m=f.mem,i=f.seat,p=s.p[i],c=tone(i),a=s.g
  joystick(g,m,i)
  const attack=m.striking!=null||f.now-m.hitAt<.13
  const close=a.m==='fight'?near(v.task,p,i?119:39):near(v.task,p,25)
  const held=s.seal?s.seal.hold[i]/1.2:a.m==='recover'?a.held[0]/1.3:(a.k==='duet'||a.k==='defend')&&a.held?a.held[i]/1.55:0
  button(g,strike,close||held?c:gold,s.seal?'sign':a.m==='fight'?i?'fan':'knife':a.k==='gather'?'leaf':'sign',labelFor(s,i),attack,0,0,close)
  if(held>0)gauge(g,strike[0],strike[1],strike[2]+5,held,c,10)
  button(g,evade,paper,'dash','翻滚',f.now-m.dodge<.16,p.roll/(1.27-.13*floor(p.gear[2]/4)),p.roll)
  const ready=s.p[1-i].spell>=cooldown(s.p[1-i])-1.56&&p.spell<=0
  button(g,art,c,i?'heal':'flower',i?'花祈':'青岚',f.now-m.spell<.19,p.spell/cooldown(p),p.spell,ready)
  if(ready&&!s.seal)label(g,art[0],art[1]-90,'合击！',26,gold,'center',750,140,false,5)
  const q=beside(s,m,i)
  if(q)chip(g,1052,255,190,74,q.n===1?'拾取':q.n===2?'交还':'帮忙',true,lilac,25)
}
function compass(g,s,f,v){
  const {local:p,cx,cy,task,scale,offset}=v
  const i=f.seat,mate=v.heroes[1-i]
  function compassPin(q,c,hint,leader,close=24){
    if(!q||dist(q,p)<close)return
    const x=(q.x-cx)*scale+offset,y=(q.y-cy)*scale
    const px=(p.x-cx)*scale+offset,py=(p.y-cy)*scale-13
    const dx=x-px,dy=y-py,angle=atan2(dy,dx)
    if(x>55&&x<1225&&y>178&&y<614){
      if(leader&&dist(q,p)>45){
        const length=hypot(x-px,y-py)
        for(let j=82+floor(f.now*54)%31;j<length-57;j+=31){
          const u=px+cos(angle)*j,z=py+sin(angle)*j
          kite(g,u,z,5,5,'#1d193a8c');kite(g,u,z,3,3,c)
        }
      }
      return
    }
    const r=min(1,1/max(.001,abs(dx)/343,abs(dy)/183))
    const z=clamp(py+dy*r,175,501),u=clamp(px+dx*r,z>357?300:115,z>330?879:1135)
    g.save();g.translate(u,z);g.rotate(angle)
    disk(g,0,0,24,'#1e1a36d9',c,3)
    path(g,[17,0,-9,-11,-4,0,-9,11],c,2,true);g.restore()
    if(leader){
      label(g,u,z+40,hint,22,c,'center',750,142,false,5)
    }
  }
  if(!task||dist(mate,task)>38)compassPin(mate,tone(1-i),'',false,28)
  if(p.auto&&p.extra)compassPin(task,lilac,'旅人心愿',true)
  else if(task){
    const text=task.kind==='enemy'?'雾怪':task.kind==='mate'?'援助':task.kind==='mategoal'?names[1-i]:labelFor(s,i)
    compassPin(task,task.c||gold,text,true,task.kind==='enemy'&&i?99:24)
  }
  if(mate.dead)label(g,(mate.x-cx)*scale+offset,(mate.y-cy-27)*scale,'救助 '+ceil(mate.dead),24,tone(1-i),'center',760,164,false,5)
}
function numbers(g,s,f,v){
  for(const [id,k,x,y,n,at] of s.fx){
    if(!['cut','crit','heal','ouch'].includes(k))continue
    const d=(s.tick-at)/30
    if(d>.58)continue
    const c=k==='heal'?tone(0):k==='ouch'?'#ff8c81':k==='crit'?'#ffde75':'#fff2d7'
    const u=(x-v.cx)*v.scale+v.offset+(id%3-1)*23,b=(y-v.cy)*v.scale-93-d*80
    if(u<10||u>1270||b<120||b>700)continue
    g.save();g.globalAlpha=clamp(2.3-d*4,0,1)
    label(g,u,b,(k==='heal'?'+':'−')+n,k==='crit'?31:24,c,'center',770,122,false,4)
    g.restore()
  }
}
export function hud(g,s,f,v){
  numbers(g,s,f,v);compass(g,s,f,v);status(g,s,f)
  const p=s.p[f.seat]
  if(p.dead){
    frame(g,384,542,512,88,panel,edge)
    label(g,640,587,'灯丸正在唤醒你　'+ceil(p.dead)+' 秒',30,paper)
    return
  }
  controls(g,s,f,v)
  if(s.scene===0&&s.age<15&&s.g.n===0&&!p.auto){
    frame(g,314,591,540,81,'#241e35e5',edge)
    label(g,584,616,'左手移动，或轻触右上角的「引路」',24,paper)
    label(g,584,650,'到达村民身旁后，两人都点「交谈」',22,gold)
  }else if(s.g.k==='battle'&&s.g.n===0&&s.scene<20&&s.age<10){
    label(g,575,663,'按住攻击，红圈出现时翻滚躲开',25,paper,'center',750,500,false,5)
  }
  if(p.auto){
    label(g,574,676,p.extra?'正在追踪旅人的心愿':'引路中，拖动摇杆可取消',23,paper,'center',670,510,false,5)
  }
}
export function tips(g,f){
  const m=f.mem
  if(m.tipEnd>f.now){
    const width=clamp(m.tip.length*25+65,340,1050)
    frame(g,640-width/2,157,width,65,panel,lilac)
    label(g,640,189,m.tip,24,paper,'center',600,width-32)
  }
}
