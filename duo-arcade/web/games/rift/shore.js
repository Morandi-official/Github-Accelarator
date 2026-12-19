import {follow} from './spirits.js'
import {sin,cos,abs,max,min,round,floor,clamp,mix,PI,TAU,rand,region,role,hour,exp} from './world.js'
import {gradient,halo,box,ellipse,circle,line,curve,polygon,sparkle,diamond,label,whale,wheel,SKY,HERO} from './sky.js'
import {turf} from './terraces.js'
import {figure,motes,shard} from './stage.js'
import {RUN,HOP,DOWN,launch,CROSSINGS,memories,crossing,landing,shut,gateRole,active,stepX,stepY,footing,stepTogether} from './crossing.js'

function lighthouse(g,x,y,d,c){
  g.save();g.translate(x,y);g.scale(d,d)
  polygon(g,c.stone,-24,0,-10,-109,10,-109,24,0)
  polygon(g,c.mid,0,-108,10,-108,24,0,4,0)
  for(let j=0;j<3;j++){
    const r=17+j*3
    polygon(g,c.far,-r,-90+j*30,r,-77+j*30,r,-64+j*30,-r,-77+j*30)
  }
  ellipse(g,0,-107,21,6,c.ink)
  box(g,-10,-134,20,24,c.horizon)
  box(g,-4,-130,8,15,c.shine)
  for(const a of [-1,1])box(g,a*11-2,-134,4,26,c.ink)
  polygon(g,c.stone,-22,-133,0,-153,22,-133)
  sparkle(g,0,-122,13,c.shine);halo(g,0,-122,42,c.shine,.58)
  g.restore()
}
function skiff(g,x,y,c,t,j){
  g.save();g.translate(x,y+sin(t+j)*3);g.rotate(.035*sin(t+j*1.37))
  const k=.63+rand(192,j)*.46
  g.scale(k,k)
  polygon(g,c.ink,-95,-20,-29,-12,86,-20,62,2,-69,2)
  line(g,c.metal,2,-93,-20,-44,-15,9,-14,86,-21)
  for(let i=0;i<5;i++)ellipse(g,-46+i*21,-8,2.4,1.6,c.shine)
  line(g,c.ink,4,-7,-12,-7,-113)
  const bend=8*sin(t*2+j)
  g.beginPath();g.moveTo(-16,-99);g.quadraticCurveTo(-39,-64,-79,-32)
  g.quadraticCurveTo(-39,-23,-14,-27);g.quadraticCurveTo(-24+bend,-60,-16,-99)
  g.fillStyle=gradient(g,-112,77,c.horizon,c.sky2);g.fill()
  g.beginPath();g.moveTo(-2,-103);g.quadraticCurveTo(12,-72,48,-30)
  g.quadraticCurveTo(17,-22,-1,-28);g.quadraticCurveTo(18+bend,-54,-2,-103)
  g.fillStyle=gradient(g,-102,76,c.shine,c.horizon);g.fill()
  line(g,c.stone,1,-7,-107,78,-18)
  polygon(g,c.shine,-6,-111,27,-106+bend*.3,-6,-103)
  line(g,c.shine+'6f',2,-61,7,64,7)
  for(let a=0;a<8;a++){
    const xx=sin(a+j)*57
    line(g,c.horizon+'a9',1.3,xx,13+a*4,xx+7+cos(t+a)*11,13+a*4)
  }
  g.restore()
}
function panorama(g,s,c,z,t,pan,oy){
  const h=hour(s),seed=s.seed+h*791
  box(g,0,0,1280,720,gradient(g,0,693,c.zenith,c.sky,c.sky2,c.horizon,c.fog))
  const sun=918-126*(h%3),horizon=353+oy*.07
  halo(g,sun,181,318,c.horizon,.63)
  const radius=z===3?95:78
  ellipse(g,sun,181,radius,radius,c.shine)
  if(z===3){
    ellipse(g,sun-8,173,92,92,c.zenith)
    for(let k=0;k<4;k++)circle(g,sun,180,111+k*18,c.light+'68',1.5)
  }else if(z===2){
    const aurora=gradient(g,0,265,c.light+'00',c.light+'48',c.grass+'45',c.light+'00')
    for(let k=0;k<111;k++){
      const x=k*13-83,y=68+sin(.01*x+.42*t)*44+cos(.02*x)*12
      polygon(g,aurora,x-26,0,x-13,0,x+46,y+128,x+32,y+136)
      if(k%3===0)line(g,c.shine+'1f',1.25,x,18,x+28,y+133)
    }
  }
  for(let j=0;j<74;j++){
    const x=(rand(seed,j)*1390+25000-pan*.014)%1390-55,y=rand(seed+921,j)*288
    sparkle(g,x,y,1.2+1.65*(1+sin(j*12+t)),j%7===0?c.shine:c.fog+'a0')
  }
  for(let j=0;j<13;j++){
    const x=((rand(seed,j+32)*1860+16000-pan*.041+t*3)%1860)-240,y=126+rand(seed,j+75)*235
    const w=73+rand(seed+410,j)*139
    for(let k=0;k<4;k++)ellipse(g,x+w*(k*.25-.41),y+5*sin(k*1.24),w*(.15+rand(k,j)*.18),4+rand(seed+j,k)*13,c.fog+'18')
  }
  if(!z){
    g.save();g.globalAlpha=.84
    whale(g,((t*19+19193-pan*.07)%2011)-340,195+21*sin(t*.72),.73,t,c);g.restore()
  }
  for(let k=0;k<3;k++){
    const dx=pan*(.06+k*.052),start=floor(dx/215),color=[c.far,c.mid,c.stone][k]
    for(let j=start-1;j<=start+7;j++){
      const x=j*215-dx,y=horizon+k*48,h=55+rand(seed+k,j+11)*103
      if(z===0||z===2){
        polygon(g,color,x-160,y+14,x-82,y-h*.54,x-63,y-h*.49,x-18,y-h,x+17,y-h*.81,x+29,y-h*.84,x+142,y-16,x+149,y+260,x-166,y+260)
        if(z===2)polygon(g,c.fog+'a2',x-70,y-h*.59,x-18,y-h,x+17,y-h*.81,x+29,y-h*.84,x+62,y-h*.61,x+11,y-h*.65,x-3,y-h*.58,x-13,y-h*.71)
        if(z===0&&k===1&&j%4===1)lighthouse(g,x-18,y-h+3,.65,c)
        if(z===2&&k===2){
          for(let a=0;a<5;a++){
            const u=x+a*29-58,v=y-h*.12-32*sin(a)
            for(let b=0;b<3;b++)polygon(g,color,u,v-96+b*20,u-15-b*4,v-55+b*22,u+15+b*4,v-55+b*22)
            box(g,u-4,v-26,8,75,color)
          }
        }
      }else{
        const r=24+rand(seed+j,k)*42
        box(g,x-r,y-h,2*r,h+285,color)
        box(g,x-r-6,y-h+6,2*r+12,6,c.ink+'96')
        polygon(g,color,x-r-8,y-h,x,y-h-r*.9,x+r+8,y-h)
        for(let u=0;u<3;u++)for(let v=0;v<5;v++){
          if(rand(seed+j,u*9+v)>.5)box(g,x-r*.72+u*r*.6,y-h+21+v*16,4,9,c.horizon+'83')
        }
        if(k===1&&z===1)wheel(g,x+75,y-h+33,68,c.metal+'70',.25*t+j,21)
        if(z===3){
          line(g,c.light+'8f',1.6,x-r-8,y-h,x,y-h-r*.9,x+r+8,y-h)
          line(g,c.fog+'99',2,x,y-h-r*.9,x,y-h-r*1.41)
          diamond(g,x,y-h-r*1.3,3,9,c.shine)
          for(let n=0;n<3;n++)line(g,c.metal+'66',1,x-r,y-h+5+n*36,x+r,y-h+5+n*36)
        }
        if(k===1&&z===3){
          const a=x+112,b=y-h-39+sin(j+t)*11
          diamond(g,a,b,20,48,c.light+'80');diamond(g,a,b,15,41,c.ink)
          sparkle(g,a,b,11,c.shine)
          line(g,c.shine+'6c',1,a,b+46,a,b+201)
        }
      }
    }
  }
  const water=z===0||z===2
  if(water)box(g,0,452,1280,288,gradient(g,452,288,c.horizon,c.sky2,c.sky,c.ink))
  else box(g,0,335,1280,385,gradient(g,335,385,c.horizon+'00',c.mid,c.ink))
  for(let n=0;n<97;n++){
    const y=452+rand(seed+944,n)*261
    const x=(rand(seed+72,n)*1490+19999-pan*.33+n%4+sin(t*1.3+n)*4)%1490-50
    if(water){
      const l=5+rand(seed+88,n)*40
      line(g,n%4?c.fog+'68':c.shine+'9c',1.2,x,y,x+l,y)
    }else if(n%9===0)diamond(g,x,y,2,4,c.shine+'bd')
  }
  for(let j=0;j<6;j++){
    const x=(j*350+32000-pan*.41)%2100-333,y=420+sin(j*4)*67
    if(z===0){
      if(j%2===1)skiff(g,x,493+j*19,c,t,j)
    }else if(z===1){
      line(g,c.ink+'cf',5,x,0,x,y)
      line(g,c.metal+'86',1.4,x+2,0,x+2,y)
      for(let v=0;v<y;v+=27)diamond(g,x,v,4,7,c.metal+'67')
      wheel(g,x,y,44+10*(j%3),c.metal+'96',j+(j%2?.5:-.5)*t,21)
      ellipse(g,x,y,12,12,c.shine)
    }else if(z===3)line(g,c.light+'4c',2,x,y-350,x,y+210)
  }
  if(z===2)for(let j=0;j<73;j++){
    const x=(rand(seed,j)*1370+32000-pan*.68+t*26)%1370-54
    const y=(rand(seed+588,j)*690+t*31)%690
    ellipse(g,x,y,1.4,1.4,c.shine+'a9')
  }
  box(g,0,0,1280,720,gradient(g,0,720,c.ink+'4a',c.ink+'05',c.ink+'1f',c.ink+'92'))
}
function turnstile(g,s,f,x,y,c,t){
  const open=!shut(s,f),which=gateRole(f.k),col=which<0?c.shine:HERO[which].hot
  const tall=f.k==='e'
  const h=tall?208:116
  if(!open){
    halo(g,x,y-h*.59,82,col,.43)
    for(let n=0;n<7;n++){
      const y1=y-((n*.16+t*.28)%1)*h
      diamond(g,x+sin(n)*7,y1,3,6,col+'a9')
    }
  }
  for(const d of [-1,1]){
    const u=x+d*(tall?119:101)
    line(g,c.ink,11,u,y,u,y-h*.68)
    line(g,c.metal,3,u,y,u,y-h*.68)
    diamond(g,u,y-h*.68,9,16,c.metal);diamond(g,u,y-h*.68,5,10,col)
    curve(g,u,y-h*.68,u,y-h,x+d*45,y-h,x,y-h,c.ink,10)
    curve(g,u,y-h*.68,u,y-h,x+d*45,y-h,x,y-h,col,2)
  }
  const b=y-h-10
  circle(g,x,b,33,c.ink,11)
  circle(g,x,b,34,col,3)
  ellipse(g,x,b,30,30,c.ink)
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    line(g,col,2,x+cos(a)*24,b+sin(a)*24,x+cos(a)*30,b+sin(a)*30)
  }
  diamond(g,x,b,10,16,col)
  diamond(g,x,b,5,9,c.ink)
  if(tall&&!open)wheel(g,x,y-94,66,c.metal+'bb',t*.21,21)
  if(open){
    for(let v=0;v<3;v++)line(g,c.shine,2.4,x+v*10-14,y-42,x+v*10-7,y-34,x+v*10-14,y-26)
    return
  }
  for(let i=0;i<2;i++){
    if(which>=0&&i!==which)continue
    const x1=x+role(i)*69,k=HERO[i],lit=s.p[i].lit===f.n
    halo(g,x1,y-8,38,k.hot,.56)
    ellipse(g,x1,y,36,7,k.hot);ellipse(g,x1,y,30,4,lit?k.light:c.ink)
    if(!lit){
      diamond(g,x1,y-29+sin(t*3)*4,12,16,k.hot)
      diamond(g,x1,y-29+sin(t*3)*4,6,10,c.ink)
    }else line(g,k.hot,2,x1,y,x,b)
  }
}
function ledge(g,s,f,x,y,c,z,t,m){
  const id=s.seed+f.n*241
  if(f.k==='s'||f.extra){
    const i=f.extra?-1:f.seat,col=i<0?c.shine:HERO[i].hot
    const w=f.w/2
    polygon(g,gradient(g,y,46,col+'bc',col+'00'),x-w,y,x+w,y,x+w-19,y+43,x-w+19,y+43)
    line(g,col,4,x-w,y,x+w,y)
    line(g,'#fffff3',2,x-w+1,y-2,x+w-1,y-2)
    for(let j=x-w+10;j<x+w;j+=17)diamond(g,j,y+5,4,7,col)
    return
  }
  turf(g,{...f,a:f.k,ph:f.phase},x,y,c,id,z,t,m)
  if(f.gate)turnstile(g,s,f,x,y,c,t)
  if(f.k==='p'){
    const hue=active(f,s.age)?(f.phase+s.age)%3.25>2.74?'#ffc664':'#68ffab':'#ff626b'
    line(g,hue,8,x-f.w*.49,y,x+f.w*.49,y)
    for(let j=-3;j<=3;j++){
      const x1=x+j*19,b=y-10
      if(!active(f,s.age))polygon(g,hue,x1-7,b+7,x1,b-11,x1+6,b+7)
      else ellipse(g,x1,b,3,3,hue)
    }
  }
  if(f.k==='t'||f.k==='r'){
    const dir=f.k==='t'?Math.sign(cos(2.1*s.age+f.phase)):-1
    for(let n=0;n<5;n++){
      const u=x+dir*((t*.72+n*.24)%1-.5)*145,v=y+35+n%3*10
      line(g,'#d3ffffb3',2,u-dir*21,v,u,v,u-dir*6,v-4)
    }
  }
  if(f.k==='w')for(let j=0;j<12;j++){
    const v=(j*.09+t*.92)%1,u=x+cos(j)*62
    line(g,c.shine+'74',1.5,u,y-v*145,u,y-v*145-14)
    if(v<.8)diamond(g,u,y-v*145,2.5,5,c.light)
  }
}
function predict(s,f,i,F,cache){
  const p=s.p[i],a={...p}
  if(f.prev?.walk){
    const b=f.prev.p[i]
    if(abs(b.x-p.x)<94&&abs(b.y-p.y)<93){
      a.x=mix(b.x,p.x,f.alpha);a.y=mix(b.y,p.y,f.alpha)
    }
  }
  if(i!==f.seat||s.anim)return a
  const m=f.mem,h=clamp((f.rtt||0)*.7+(f.age||0)+.025,.025,.2),dt=clamp(f.dt,.001,.08)
  const held=m.pad!=null&&f.now-m.changed<.7
  const cur=footing(F[p.n],p)
  if(!p.auto&&(held||f.now-m.changed<.24)){
    if(cache.x==null||abs(cache.x-p.x)>102)cache.x=a.x
    const v=held?m.dir*RUN:0
    if(held)cache.x=mix(cache.x+dt*v,p.x+v*h,1-exp(-dt*13))
    else if(f.now-m.changed>h)cache.x=mix(cache.x,p.x,1-exp(-dt*17))
    if(shut(s,cur))cache.x=clamp(cache.x,cur.x-cur.w*.5+8,cur.x+cur.w*.5-8)
    a.x=cache.x
    if(v){a.face=Math.sign(v);a.u=v}
  }else cache.x=p.x
  if(!p.auto&&!shut(s,cur)&&p.safe<.45&&f.now-m.jAt<h+.15){
    const t=f.now-m.jAt
    if(p.ground||p.v>0){
      const y=stepY(cur,i,s.age)+launch(cur)*t-DOWN*t*t*.5
      if(y>a.y){a.y=mix(y,a.y,clamp((t-h)/.15,0,1));a.ground=false}
    }
  }
  return a
}
export function shoreHint(s,i,F,f){
  const p=s.p[i],a=F[p.n],b=F[p.n+1],who=gateRole(a.k)
  if(s.anim)return '镜岸尽头，下一刻正在苏醒'
  if(f.mem.tipUntil>f.now)return f.mem.tip
  if(p.auto)return '引路中 · 手动操作即可接管'
  if(shut(s,a)){
    if(who>=0&&who!==i)return '等'+(who?'金':'蓝')+'旅人点灯，也可牵手相迎'
    if(p.lit===a.n)return '已经点亮，等同伴共鸣'
    const d=landing(a,i,s.age)-p.x
    return abs(d)>54?(d>0?'向右':'向左')+'走到同色光环，再点亮机关':'点击发光技能，点亮'+(i?'金':'蓝')+'色机关'
  }
  if(stepTogether(s)===1-i)return '同伴在前方，点牵手可立即会合'
  if(a.k==='J'&&!(s.walk.mask&(1<<a.collect)))return p.extra?'向右跳上第二层，取回忆光':'左上隐藏忆光，向右可继续旅途'
  if(b?.k==='s')return p.ground?'走到右边缘起跳，再用空中技能':i?'现在点风跃，再升一段':'现在点星移，向右冲刺'
  if(a.k==='w')return '借气流向右跳，跃上高台'
  if(b?.k==='p')return '红刺危险，变绿后再落脚'
  if(a.k==='f')return '薄冰要碎了，向右跳'
  if(b?.k==='t'||b?.k==='r')return '横风会推开你，注意修正方向'
  if(p.safe>.1)return '回到上一处落脚点，卡住时可点引路'
  return p.ground?'沿发光小径向右跳，寻找三枚忆光':i?'空中轻点风跃能再跳一次':'空中轻点星移能向前冲刺'
}
export function shore(g,s,f,F){
  const i=f.seat,z=region(s),c=SKY[z],m=f.mem,t=f.reduceMotion?0:s.t
  if(m.cross?.room!==s.room){
    m.pad=m.jump=null;m.jAt=m.changed=-100;m.cross={room:s.room}
  }
  const b=m.cross,pair=[predict(s,f,0,F,b),predict(s,f,1,F,b)],p=pair[i]
  const maxX=F[F.length-1].x
  const toX=clamp(p.x-436+clamp(p.u*.15,-57,75),-160,maxX-833)
  const toY=457+max(0,p.y*.74)
  const ease=1-exp(-clamp(f.dt,.001,.08)*10)
  b.pan=b.pan==null||abs(b.pan-toX)>670||f.reduceMotion?toX:mix(b.pan,toX,ease)
  b.oy=b.oy==null||f.reduceMotion?toY:mix(b.oy,toY,ease)
  const pan=b.pan,oy=clamp(b.oy,p.y+244,p.y+491)
  panorama(g,s,c,z,t,pan,oy)
  for(const q of F){
    if(q.x<pan-229||q.x>pan+1510)continue
    const x=stepX(q,i,s.age)-pan,y=oy-stepY(q,i,s.age)
    if(q.k==='s'){
      for(let j=0;j<2;j++){
        g.save()
        if(i!==j)g.globalAlpha=.47
        ledge(g,s,{...q,seat:j},stepX(q,j,s.age)-pan,oy-stepY(q,j,s.age),c,z,t,m);g.restore()
      }
    }else ledge(g,s,q,x,y,c,z,t,m)
    if(q.high){
      const found=s.walk.mask&(1<<q.collect)
      g.save();g.globalAlpha=found?.45:.91
      for(const v of q.high)ledge(g,s,v,v.x-pan,oy-v.y,c,z,t,m)
      if(!found){
        const u=q.high[1].x-pan,v=oy-q.high[1].y-43+4*sin(t*3)
        ringOfLight(g,u,v,c,t)
        shard(g,u,v,1.19,t)
      }
      g.restore()
    }
    if(q.k==='f'){
      const time=max(...s.p.map(a=>a.n===q.n&&a.ground?a.time:0))
      if(time>0)line(g,'#ff9272',4,x-q.w*.4,y+11,x-q.w*.4+q.w*.8*min(1,time/2.3),y+11)
    }
  }
  if(!s.anim&&p.ground){
    const q=F[p.n],next=F[p.n+1],locked=shut(s,q)
    const target=locked?q:p.extra===1&&q.high&&!(s.walk.mask&(1<<q.collect))?q.high[1]:next
    if(target){
      const x=p.x-pan,y=oy-p.y,u=locked?landing(q,i,s.age)-pan:stepX(target,i,s.age)-pan,v=oy-stepY(target,i,s.age)
      const col=active(target,s.age)?HERO[i].hot:'#ff6269'
      if(!locked||abs(u-x)>57)for(let n=0;n<8;n++){
        const a=(n+(t*1.9)%1)/8
        const xx=mix(x,u,a),yy=mix(y-15,v-15,a)-sin(PI*a)*(locked?0:72)
        ellipse(g,xx,yy,4.1,4.1,c.ink+'91');ellipse(g,xx,yy,2.7,2.7,col)
      }
    }
  }
  for(const j of [1-i,i]){
    const a=pair[j]
    let x=a.x-pan,y=oy-a.y
    if(j!==i&&(x<90||x>1190||y<130)){
      const u=clamp(x,152,1115)
      box(g,u-67,210,134,49,'#141735d8',22)
      label(g,(x<90?'‹  ':'')+'同伴'+(x>1190?'  ›':''),u,233,23,HERO[j].hot)
      continue
    }
    if(j!==i&&abs(a.x-p.x)<56&&abs(a.y-p.y)<51)x+=role(j)*(56-abs(a.x-p.x))
    if(j===i)follow(g,s,a,i,x,y,t)
    figure(g,a,j,x,y,t,j===i,f.reduceMotion,m)
    if(j===i){
      const c=HERO[j].hot
      box(g,x-22,y-127,44,30,'#191836cf',11)
      label(g,'我',x,y-112,21,c);diamond(g,x,y-91,5,5,c)
    }
  }
  motes(g,s,oy,pan,f.reduceMotion)
  if(s.walk.notice>0){
    const all=s.walk.mask===7
    const text=all?memories[hour(s)]:'拾得忆光 · 集齐三枚可读出钟匠的往事'
    const w=text.length*25+52
    box(g,640-w*.5,145,w,53,'#151734db',23)
    label(g,text,640,171,24,all?'#fff3b4':'#ffdb8f')
  }
}
function ringOfLight(g,x,y,c,t){
  for(let j=0;j<5;j++){
    const a=t*.8+j*TAU/5
    sparkle(g,x+cos(a)*27,y+sin(a)*24,3,c.shine)
  }
  circle(g,x,y,27,c.shine+'7f',1.8)
}
