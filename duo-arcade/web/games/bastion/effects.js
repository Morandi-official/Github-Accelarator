import {board,path} from './roads.js'
import {TAU,oval,box,grad,glow,diamond,star,line,rune,gem,coin,arc,mark,art,at,theme,deep,bright} from './paint.js'
import {campaign,breach,paired,period,recharge,earnings,novaSize} from './rules.js'
const {sin,cos,max,min,round,PI}=Math
const digits=(g,text,x,y,size,c)=>{
  g.font='800 '+size+'px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle'
  g.lineWidth=4;g.strokeStyle='#231735d1';g.strokeText(text,x,y)
  g.fillStyle=c;g.fillText(text,x,y)
}
export function rangeRing(g,s,k,seat,r,t){
  const [x,y]=board(s).plots[k]
  const tint=theme[seat]
  oval(g,x,y,r,r,tint+'2b',tint,3)
  if(!campaign(s))return
  for(let j of board(s).neighbours[k]){
    if(!s.towers[j]||s.towers[j][0]===seat)continue
    const [u,v]=board(s).plots[j]
    line(g,[x,y,u,v],'#21436796',11)
    line(g,[x,y,u,v],'#ffc574',5.1)
    const f=(t*1.94)%1
    star(g,x+(u-x)*f,y+(v-y)*f,12,'#fffbbf')
  }
}
export function beams(g,s,fx,t){
  for(let k=0;k<s.towers.length;k++){
    const w=s.towers[k]
    if(!w||w[3]<0)continue
    const elapsed=s.tick-(w[2]-period(s,w[0]))+fx.alpha
    if(elapsed>8||elapsed<0)continue
    const [x,y]=board(s).plots[k],[b,c]=path(s,w[3]),i=w[0]
    const u=fx.reduceMotion?1:min(1,.29+elapsed/5.7),lift=i?12:23
    const pt=f=>[x+(b-x)*f,y-41+(c-y+31)*f-lift*f*(1-f)*4]
    const now=pt(u),a=pt(max(0,u-.24)),z=pt(max(0,u-.74))
    const tail=[...z,...a,...now]
    g.save();g.globalAlpha=1-.087*elapsed
    line(g,tail,deep[i],9);line(g,tail,theme[i],6);line(g,[...a,...now],bright[i],3)
    if(!fx.reduceMotion){
      at(g,now[0],now[1],.64,Math.atan2(now[1]-a[1],now[0]-a[0])+PI*.5)
      if(i)diamond(g,0,0,16,'#e9ffff',theme[i],3)
      else art(g,'M0 -17Q13 -1 4 7L1 18 -3 9Q-14 -2 0 -17Z','#ffed86','#ff853d',3)
      g.restore()
    }
    if(u>.83)star(g,b,c-10,20-(elapsed-4)*2,bright[i])
    g.restore()
  }
  for(const i of [0,1])for(const k of [0,1]){
    const dt=s.tick-s.cooldown[i][k]+recharge(s,i,k)
    const p=dt/(k?24:14)
    if(p<0||p>=1||s.cooldown[i][k]<recharge(s,i,k))continue
    g.save();g.globalAlpha=min(1,1.44-p*1.41)
    if(k){
      for(const u of s.units){
        const [x,y]=path(s,u[4]/30)
        oval(g,x,y-10,15+28*p,17+30*p,null,bright[i],4)
        if(!fx.reduceMotion){
          line(g,[x+14*(1-p),y-118+79*p,x,y-65+59*p],theme[i]+'b8',12)
          rune(g,x,y-66+59*p,25,i)
        }
      }
    }else{
      const [x,y]=path(s,s.target[i])
      line(g,[x+38,y-110,x,y],theme[i],13)
      line(g,[x+38,y-110,x,y],bright[i],6)
      star(g,x,y-12,36,bright[i])
    }
    g.restore()
  }
}
export function impact(g,s,fx){
  const m=fx.mem,t=fx.now
  if(m.frame!==s.tick){
    const last=m.last
    if(last){
      if(s.hp<last.hp){fx.sound('bad');fx.buzz(35);m.damage=t}
      if(s.kills>last.kills)fx.sound('coin')
      const hit=[null,null]
      for(const old of last.units){
        const u=s.units.find(v=>v[0]===old[0])
        if(!u){
          const killed=old[4]/30<board(s).end-9
          m.bursts.push([...path(s,old[4]/30),t,killed?old[1]:-1])
        }else if(old[2]>u[2]){
          const i=u[8],loss=old[2]-u[2]
          if(!hit[i]||loss>hit[i][0])hit[i]=[loss,u]
        }
      }
      if(s.wave>last.wave)fx.sound('bell')
      for(const p of [0,1]){
        if(s.chain[p][0]!==last.chain[p][0]&&p===fx.seat)fx.sound('hit')
        if(s.wave===last.wave&&s.cooldown[p][1]!==last.cooldown[p][1])fx.sound(p?'dash':'boom')
        else if(s.wave===last.wave&&p===fx.seat&&s.cooldown[p][0]!==last.cooldown[p][0])fx.sound('shoot')
        if(hit[p]&&t-(m['hit'+p]??-21)>.195){
          const [n,u]=hit[p]
          m['hit'+p]=t;m.hitList.push([n,p,...path(s,u[4]/30),t,u[1]===3])
        }
      }
      for(let k=0;k<8;k++)if(s.towers[k]&&s.towers[k][1]!==last.levels[k]){
        const [owner,level]=s.towers[k]
        m.bursts.push([...board(s).plots[k],t,4,owner,level,paired(s,k)])
        if(owner===fx.seat)fx.sound(level>1?'good':'wood')
      }
      if(campaign(s)){
        if(s.boss?.warn&&!last.warn)fx.sound('bell')
        if(s.boss?.broken>-1&&last.broken!==s.boss.broken){fx.sound('good');fx.buzz(21)}
        if(s.boss?.pulse>-1&&last.pulse!==s.boss.pulse)fx.sound('bad')
        if((s.link===100&&last.link<100)||(s.armed>=0&&s.armed!==last.armed))fx.sound('bell')
        if(s.burst>0&&s.burst!==last.burst){fx.sound('boom');fx.buzz(42)}
      }
    }
    m.frame=s.tick
    m.last={hp:s.hp,wave:s.wave,kills:s.kills,units:s.units.map(u=>u.slice(0,5)),chain:s.chain,
      levels:s.towers.map(w=>w?.[1]),cooldown:s.cooldown.map(a=>a.slice()),link:s.link,burst:s.burst,
      armed:s.armed,warn:s.boss?.warn,broken:s.boss?.broken,pulse:s.boss?.pulse}
  }
  m.bursts=m.bursts.filter(b=>t-b[2]<.68).slice(-21)
  for(const [x,y,b,type,i,level,link] of m.bursts){
    const f=(t-b)/.68,dy=fx.reduceMotion?0:f*39
    if(f<0)continue
    g.save();g.globalAlpha=1-f*f
    if(type===4){
      const h=10+f*48
      oval(g,x,y+4,h,h*.58,null,'#ffef8f',5)
      if(!fx.reduceMotion)for(let j=0;j<10;j++){
        const a=TAU*j/10+f*.5
        star(g,x+cos(a)*h,y-30+sin(a)*h-dy,9*(1-f),bright[i])
      }
      digits(g,link?'冰火相邻':level+' 级',x,y-69-dy,21,bright[i])
    }else if(type===-1){
      digits(g,'失守',x,y-56-dy,23,'#ffc4ad')
    }else{
      if(!fx.reduceMotion)for(let j=0;j<6;j++){
        const a=TAU*j/6,r=15+f*27
        star(g,x+cos(a)*r,y-20+sin(a)*r,8*(1-f),'#fff7bb')
      }
      coin(g,x-16,y-20-dy,10)
      digits(g,'+'+earnings(s,type),x+12,y-20-dy,20,'#ffe887')
    }
    g.restore()
  }
  m.hitList=m.hitList.filter(a=>t-a[4]<.53)
  for(const [loss,p,x,y,start,boss] of m.hitList){
    const f=(t-start)/.53
    g.save();g.globalAlpha=min(1,2-f*2)
    digits(g,'−'+loss,x+(p?25:-25),y-(boss?67:40)-(fx.reduceMotion?0:f*43),boss?26:21,bright[p])
    g.restore()
  }
  if(fx.now-m.damage<.3&&!fx.reduceMotion){
    g.fillStyle='#ff4e5436';g.fillRect(0,75,720,705)
  }
  if(!campaign(s))return
  const f=(s.tick-s.burst)/35
  if(f>=0&&f<1){
    g.save();g.globalAlpha=min(1,1.75-1.75*f)
    if(!fx.reduceMotion)for(const i of [0,1]){
      const r=54+470*f
      g.beginPath();g.arc(360,465,r,PI*i+f*3,PI*(i+1)+f*3)
      g.strokeStyle=theme[i]+'70';g.lineWidth=61;g.stroke()
      g.strokeStyle=bright[i];g.lineWidth=5;g.stroke()
      star(g,360+cos(PI*i+f*3)*r,465+sin(PI*i+f*3)*r,37,bright[i])
    }
    digits(g,'冰 焰 合 击',360,445-(fx.reduceMotion?0:f*35),45,'#fff2af')
    g.restore()
  }
}


export function sigilBursts(g,s,fx){
  if(!s.wave||s.draft)return
  for(const i of [0,1]){
    const arc=s.chain[i],nova=s.nova[i],crit=s.focusHit[i]
    const a=(s.tick-arc[0])/14,b=(s.tick-nova[0])/13,c=(s.tick-crit[0])/18
    if(a<1){
      g.save();g.globalAlpha=1-a
      let prev
      for(const dist of arc.slice(1)){
        const [x,y]=path(s,dist)
        if(!prev)prev=[x+23,y-91]
        const [x0,y0]=prev,pts=[x0,y0]
        for(let k=1;k<6;k++)pts.push(x0+(x-x0)*k/6+Math.sin(k*17)*9,y0+(y-12-y0)*k/6+Math.cos(k*5)*9)
        pts.push(x,y-12)
        line(g,pts,'#754fea',10);line(g,pts,'#f7e7ff',4)
        star(g,x,y-12,26*(1-a)+4,'#fff8b1')
        prev=[x,y-12]
      }
      g.restore()
    }
    if(b<1){
      const [x,y]=path(s,nova[1]),r=18+(fx.reduceMotion?24:b*novaSize(s,i)*.63)
      g.save();g.globalAlpha=.88*(1-b)
      oval(g,x,y,r,r*.56,theme[i]+'30',bright[i],4)
      if(!fx.reduceMotion)for(let k=0;k<7;k++)diamond(g,x+Math.cos(k*TAU/7)*r,y+Math.sin(k*TAU/7)*r*.56-5,8*(1-b),theme[i])
      g.restore()
    }
    if(c<1){
      const [x,y]=path(s,crit[1])
      g.save();g.globalAlpha=1-c
      const yy=y-56-(fx.reduceMotion?0:c*20)
      star(g,x-25,yy,11,'#ffdc5b')
      mark(g,'猎印',x+3,yy+2,21,'#532044')
      mark(g,'猎印',x+3,yy,21,'#ffea88')
      g.restore()
    }
  }
}

// A portal appears at an actual spawn point, not on a separate minigame UI.
// An amber needle counts down on its rim, and the same crest marks the flanker.
export function portalAlert(g,s,t){
  if(!campaign(s)||s.draft)return
  const dist=breach(s)
  if(!dist)return
  const [x,y]=path(s,dist)
  const rem=s.spawn-s.tick,phase=min(1,(42-rem)/13)
  if(phase<=0)return
  at(g,x,y,.79+.21*phase)
  g.globalAlpha=phase
  oval(g,0,0,41,29,'#291e39bb','#3d1c47',4)
  glow(g,0,-1,58,'#ff528995')
  oval(g,0,-2,36,28,'#4a1b41','#ffe797',2)
  oval(g,0,-3,26,18,'#231442','#e65d9d',3)
  for(let j=0;j<3;j++){
    const a=t*4+j*TAU/3
    arc(g,0,-3,13,a,a+1.29,'#ffab9d',3.5)
    diamond(g,36*cos(a),26*sin(a)-3,5,'#fff49b')
  }
  arc(g,0,-2,32,-PI*.5,-PI*.5+TAU*max(.01,1-rem/40),'#fff09b',5)
  const rise=-42-sin(t*8)*2
  line(g,[-9,rise+2,0,rise+11,9,rise+2],'#5e2a43',8)
  line(g,[-9,rise+2,0,rise+11,9,rise+2],'#ffda73',4)
  box(g,-34,rise-29,68,28,10,'#631e42','#ffc665',2)
  mark(g,'伏兵',0,rise-15,20,'#fff6cf')
  g.restore()
}
const pulseColor=['#b4ff73','#87fcff','#ffd164','#b4edff','#f6c2ff','#ff9272','#b9c5ff']
function bolt(g,x0,y0,x,y,f,c,t){
  const dx=x-x0,dy=y-y0,r=max(1,Math.hypot(dx,dy))
  const pts=[x0,y0]
  for(let j=1;j<7;j++){
    const u=j/7,k=sin(j*7.2+t*22)*9
    pts.push(x0+dx*u+dy/r*k,y0+dy*u-dx/r*k)
  }
  pts.push(x,y)
  line(g,pts,'#53274d70',10)
  line(g,pts,c,4.5)
  star(g,x0+dx*f,y0+dy*f,13,'white')
}
export function omen(g,s,fx,t){
  const b=s.boss
  if(!b)return
  const monster=s.units.find(u=>u[0]===b.id)
  if(!monster)return
  const [x,y]=path(s,monster[4]/30),p=b.power,c=pulseColor[p]
  if(b.warn){
    const v=max(.01,1-(b.warn-s.tick)/(s.stage===7?88:108))
    at(g,x,y-3,1,0,.72)
    oval(g,0,0,72,72,'#630f330f','#351a4057',7)
    arc(g,0,0,72,-PI/2,-PI/2+TAU*v,c,4)
    glow(g,0,0,83,c+'73')
    for(let j=0;j<8;j++){
      const a=j*TAU/8+t*1.2
      at(g,72*cos(a),72*sin(a),1,a+1.57)
      diamond(g,0,0,j%2===0?10:6,c,'#582844',2)
      g.restore()
    }
    g.restore()
    return
  }
  if(fx.reduceMotion||s.tick-b.pulse>26)return
  const f=max(0,(s.tick-b.pulse)/26)
  g.save();g.globalAlpha=min(1,(1-f)*1.58)
  if(p===2||p===6){
    if(p===6){
      bolt(g,x,y-28,360,797,f,c,t)
      glow(g,360,764,107,'#cb7cff7f')
    }else for(let k=0;k<8;k++)if(s.jam&1<<k){
      const [a,h]=board(s).plots[k]
      bolt(g,x,y-16,a,h-26,f,c,t)
    }
  }
  if(p===5){
    const [a,h]=board(s).keep
    const dx=x+(a-x)*f,dy=y-34+(h-y)*f-297*f*(1-f)
    bolt(g,x,y-5,dx,dy,f,c,t)
    glow(g,dx,dy,61,'#ff8d49f3')
    rune(g,dx,dy,30,0)
    glow(g,a,h-32,104,'#ff966a99')
  }
  if(p===0||p===1||p===3||p===4){
    const r=20+180*f
    oval(g,x,y,r,r*.67,c+'1e',c,4)
    oval(g,x,y-6,r*.75,r*.5,null,c+'ab',3)
    for(let j=0;j<15;j++){
      const a=j*TAU/15+f,d=r*(1+.31*sin(a*3))
      at(g,x+cos(a)*d,y-13+.73*sin(a)*d,1,a)
      if(p===1)line(g,[-8,10,3,0,-8,-10],c,4)
      else if(p===0)art(g,'M-8 6Q-15 -7 7 -8L14 0Q7 10 -8 6Z',c,'#215147',2)
      else if(p===4)oval(g,0,0,7,7,'#fa8fff',c,2)
      else gem(g,0,0,11,1)
      g.restore()
    }
  }
  g.restore()
}

