import {TAU,PI,abs,min,max,sin,cos,round,floor,rand,mix,exp,clamp} from './world.js'
import {aim,close,upper,tolerance,beat,rate,powers,names,patterns,stories} from './chimes.js'
import {gradient,box,ellipse,halo,circle,polygon,line,curve,diamond,sparkle,label,wheel,HERO,SKY} from './sky.js'
import {figure} from './stage.js'
import {tideKeeper,nightWatch,frostBird,orbitDrake} from './guardians.js'
const centers=[418,862]
const hit=(q,j)=>!!(q.bits&(1<<j))
function haloDot(g,x,y,c,r){
  halo(g,x,y,r*3.1,c,.39)
  diamond(g,x,y,r*.9,r*1.23,'#17162d')
  diamond(g,x,y,r*.72,r,c)
  sparkle(g,x,y,r*.61,'#ffffed')
}
function jewel(g,x,y,r,c,t){
  g.save();g.translate(x,y);g.rotate(t*.44)
  circle(g,0,0,r,c+'c8',2)
  for(let i=0;i<6;i++){
    g.rotate(PI/3)
    diamond(g,r,0,6,3,c)
  }
  g.restore()
}
function sky(g,c,t,q){
  box(g,0,0,1280,720,gradient(g,0,720,c.zenith,c.sky,c.sky2,c.horizon))
  const y=150+sin(t*.25)*14
  halo(g,640,y,412,c.light,.38)
  for(let i=0;i<88;i++){
    const x=rand(2181,i)*1280,h=(rand(q.id+5,i)*890+9*t)%890-115
    sparkle(g,x,h,2+1.5*sin(t+i),i%4?c.fog+'ab':c.shine)
  }
  for(let i=0;i<6;i++){
    const y=378+42*i,c1=i%2?c.mid:c.stone
    if(q.z===0){
      const h=17+5*i
      g.beginPath();g.moveTo(-100,720)
      for(let n=-6;n<=74;n++){
        const x=n*20
        g.lineTo(x,y+sin(t*.82+i+x*.017)*h+sin(t*.4+x*.023)*8)
      }
      g.lineTo(1420,720);g.closePath();g.fillStyle=c1+'69';g.fill()
    }else if(q.z===2){
      for(let n=0;n<7;n++){
        const x=n*236-62,y0=y+rand(88,i*7+n)*111
        polygon(g,c1+'7e',x-200,720,x,y0-71,x+190,720)
        polygon(g,c.fog+'5a',x,y0-71,x+57,y0+24,x-12,y0+8,x-46,y0+12)
      }
    }
  }
  if(q.z===1)for(const a of [-1,1]){
    const x=640+610*a
    wheel(g,x,351,262,c.metal+'50',.06*t*a,42)
    wheel(g,x-70*a,596,105,c.metal+'5f',-.18*t*a,24)
    for(const k of [73,120,281])line(g,c.ink+'80',4,x-a*k,0,x-a*k,720)
  }
  if(q.z===3){
    for(let k=0;k<5;k++)circle(g,640,343,215+k*40,c.metal+'3e',1.3)
  }
  box(g,0,0,1280,720,gradient(g,0,720,c.ink+'75',c.ink+'31',c.ink+'bf',c.ink+'e8'))
}
function pilot(g,x,y,i,f,s,k=.68){
  const q=s.trial
  g.save();g.translate(x,y)
  g.scale(k,k)
  figure(g,{u:q.v[i]*90,v:0,ground:true,face:i===0?1:-1},i,0,0,f.reduceMotion?0:f.now,i===f.seat,f.reduceMotion,f.mem)
  g.restore()
}
function tide(g,s,f,t,c){
  const q=s.trial
  tideKeeper(g,640,214,t,c,q.style)
  for(let i=0;i<2;i++){
    const h=HERO[i],cx=centers[i],x=cx+q.x[i]*158
    const a=aim(q,i),u=cx+a*158,b=beat(q,i),lit=hit(q,i)
    const y=477+sin(t*2+i)*4
    const py=lit?y-65:mix(228,y-58,b)
    line(g,h.hot+'78',2,u,257,u,y)
    for(let n=0;n<4;n++){
      const r=113+n*21,b0=sin(t+n)*4
      curve(g,cx-r,y+16+n*8,cx-r*.61,y+1+n*8+b0,cx+r*.31,y+25+n*8,cx+r,y+15+n*8,h.hot+(n?'43':'bb'),2)
    }
    ellipse(g,u,y+1,33,5,h.hot+'73')
    ellipse(g,u,y,26,2.8,h.light)
    if(q.hold[i]>0||lit){
      const r=1-q.hold[i]/.62
      halo(g,x,y-43,61,h.hot,.53)
      circle(g,x,y-46,43+13*r,h.hot,1.9)
    }
    polygon(g,c.ink,x-45,y-4,x+45,y-4,x+28,y+12,x-26,y+12)
    line(g,h.hot,4,x-46,y-5,x-21,y+2,x+17,y+2,x+46,y-5)
    pilot(g,x,y-4,i,f,s,.73)
    if(!lit){
      const xx=u+(1-b)*cos(b*6.28+i)*33
      jewel(g,xx,py,23,h.hot,t)
      haloDot(g,xx,py,h.hot,14)
      if(b>.71)line(g,h.hot,3,u-19,y-3,u+19,y-3)
    }else sparkle(g,x,y-74,14,h.light)
  }
}
function clocks(g,s,f,t,c){
  const q=s.trial
  nightWatch(g,640,261,t,c,q.style)
  for(let i=0;i<2;i++){
    const h=HERO[i],x=i?919:361,y=353,a=aim(q,i),d=q.x[i]
    const angle=d*2.19-PI/2,target=a*2.19-PI/2
    const z=hit(q,i),ok=z||close(q,i)
    halo(g,x,y,193,h.hot,ok?.35:.14)
    ellipse(g,x,y,154,154,'#15132ce8')
    circle(g,x,y,154,c.metal,3)
    circle(g,x,y,146,h.hot+'92',1.5)
    wheel(g,x,y,83,c.metal+'6c',-.34*t,27)
    for(let n=-10;n<=10;n++){
      const v=n*.219-PI/2,amp=n%2?118:109
      line(g,n%2?c.metal:c.shine,n%2?2:3,x+cos(v)*amp,y+sin(v)*amp,x+cos(v)*138,y+sin(v)*138)
    }
    const da=2.19*tolerance(q)
    circle(g,x,y,126,h.hot+'a8',23,target-da,target+da)
    circle(g,x,y,126,h.light,2.7,target-da,target+da)
    haloDot(g,x+cos(target)*134,y+sin(target)*134,h.hot,11)
    const u=x+cos(angle)*120,v=y+sin(angle)*120
    line(g,c.ink,11,x,y,u,v)
    line(g,ok?h.hot:c.shine,5,x,y,u,v)
    ellipse(g,u,v,9,9,h.light);circle(g,u,v,15,h.hot,2)
    ellipse(g,x,y,21,21,c.ink);diamond(g,x,y,8,13,h.hot)
    const sign=a>d?1:-1
    if(!ok)line(g,c.shine,4,x+sign*47,y+89,x+sign*63,y+89,x+sign*55,y+81)
    pilot(g,x,482,i,f,s,.69)
    if(z)jewel(g,x,y,160,h.hot,t)
  }
}
function wind(g,s,f,t,c){
  const q=s.trial
  g.save();g.translate(640,238);g.scale(.85,.85);frostBird(g,0,0,t,c,q.style);g.restore()
  for(let i=0;i<2;i++){
    const h=HERO[i],x=centers[i],a=aim(q,i),destination=x+a*139,y=upper(q,i)?353:476
    const ready=hit(q,i),b=beat(q,i)
    const u=x+q.x[i]*139,v=476-q.lift[i]*123
    for(const lineY of [353,476]){
      const c1=lineY===y?h.hot+'9b':'#b3caeb38'
      for(let j=0;j<13;j++){
        const px=x+(j-6)*23
        line(g,c1,2,px-7,lineY,px+7,lineY)
      }
    }
    ellipse(g,destination,y,36,10,h.hot+'48')
    line(g,h.hot+'ba',2,destination,y-8,destination,y+8)
    const r=18+b*34
    const u0=mix(640+(i?15:-15),destination,b),v0=mix(251,y-28,b)
    if(!ready){
      curve(g,640,247,x,265,destination,y-99,destination,y-24,h.light+'63',2)
      circle(g,u0,v0,r,'#293157',8);circle(g,u0,v0,r,h.hot,5)
      circle(g,u0,v0,r-6,h.light,1.5)
      for(let k=0;k<5;k++){
        const a=t*.53+k*TAU/5
        sparkle(g,u0+r*cos(a),v0+r*sin(a),6,h.light)
      }
    }else halo(g,u,v-26,82,h.hot,.46)
    for(const z of [-1,1]){
      line(g,h.hot,3,u,v,u+z*43,v-9,u+z*56,v-22)
      line(g,h.light,2,u,v+5,u+z*31,v+1)
    }
    pilot(g,u,v,i,f,s,.78)
    label(g,upper(q,i)?'上层':'下层',x,290,23,h.light)
  }
}
function constellation(g,s,f,t,c){
  const q=s.trial,pts=patterns[q.style]
  const px=v=>640+v*267,py=v=>348+v*181
  for(const side of [-1,1])orbitDrake(g,640-482*side,198,t+(side+1)*1.45,HERO[side<0?1:0],side)
  box(g,333,143,614,404,'#101438bb',36)
  for(let i=-4;i<=4;i++){
    const x=px(i*.25),y=py(i*.25)
    line(g,c.light+'22',1,x,168,x,530)
    line(g,c.light+'22',1,373,y,907,y)
  }
  for(let j=0;j<pts.length;j++){
    const a=pts[j],x=px(a[0]),y=py(a[1]),lit=j<q.n||j===q.n&&q.bits===3
    if(j){
      const b=pts[j-1]
      line(g,lit?c.shine:c.fog+'47',lit?3:1.5,px(b[0]),py(b[1]),x,y)
    }
    if(lit)sparkle(g,x,y,9,c.shine)
    else ellipse(g,x,y,3,3,c.fog+'94')
  }
  const a=px(aim(q,0)),b=py(aim(q,1))
  const x=px(q.x[0]),y=py(q.x[1])
  const h0=HERO[0].hot,h1=HERO[1].hot
  box(g,a-267*tolerance(q),153,534*tolerance(q),395,h0+'16')
  box(g,333,b-181*tolerance(q),614,362*tolerance(q),h1+'18')
  line(g,h0+'90',2,a,153,a,550);line(g,h1+'90',2,333,b,947,b)
  line(g,h0,hit(q,0)?5:2,x,152,x,556)
  line(g,h1,hit(q,1)?5:2,316,y,955,y)
  haloDot(g,x,y,c.light,10)
  jewel(g,a,b,24,c.shine,t)
  sparkle(g,a,b,13,c.shine)
  pilot(g,x,585,0,f,s,.68)
  pilot(g,982,y+21,1,f,s,.68)
  if(hit(q,0)&&hit(q,1))halo(g,a,b,61,c.shine,.61)
}
function predict(s,f){
  const m=f.mem,i=f.seat,q=s.trial
  if(!m.instrument||m.instrument.id!==q.id){
    m.instrument={id:q.id,round:q.n,x:q.x[i]}
    m.pad=m.jump=null;m.changed=-100
  }
  const h=m.instrument
  if(h.round!==q.n||hit(q,i)){h.round=q.n;h.x=q.x[i]}
  else if(m.pad!=null&&!s.p[i].auto&&f.now-m.changed<.74){
    const v=rate(q)*m.dir,dt=clamp(f.dt,.001,.08)
    const aim=clamp(q.x[i]+v*min(.16,(f.age||0)+(f.rtt||0)*.57),-1,1)
    h.x=clamp(mix(h.x+dt*v,aim,1-exp(-dt*13)),-1,1)
  }else h.x=q.x[i]
  const a={...q,x:[...q.x]}
  a.x[i]=h.x
  return {...s,trial:a}
}
export function trialStage(g,s,f){
  const v=predict(s,f),q=v.trial,c=SKY[q.z],i=f.seat,k=HERO[i],t=f.reduceMotion?0:f.now
  sky(g,c,t,q)
  ;[tide,clocks,wind,constellation][q.z](g,v,f,t,c)
  if(q.z!==3){
    for(let j=0;j<2;j++){
      const xx=q.z===1?(j?919:361):centers[j]
      const col=HERO[j].hot
      const txt=hit(q,j)?'已点亮':q.bad[j]>0?'再试一次':j===i?'我':'队友'
      box(g,xx-70,524,140,44,'#15162dcd',22)
      label(g,txt,xx,546,22,col)
    }
  }
  box(g,0,0,1280,129,gradient(g,0,129,'#111128f5','#0c123600'))
  label(g,names[q.id],116,43,30,'#fff4c2','left')
  for(let n=0;n<q.N;n++){
    const x=638+(n-(q.N-1)/2)*29
    diamond(g,x,43,8,11,n<=q.n?c.shine:'#897797')
    if(n>=q.n&&!(n===q.n&&q.bits===3))diamond(g,x,43,5,7,'#282041')
  }
  const cc=i?'金旅人':'蓝旅人'
  label(g,cc+' · 我',934,44,24,k.hot)
  if(q.age<2.8&&q.n===0){
    const text=stories[q.z],w=text.length*22+52
    box(g,640-w/2,79,w,47,'#141830cc',23)
    label(g,text,640,103,22,'#fff1c6')
  }
  if(q.bits===3&&q.n===q.N-1){
    box(g,424,103,432,62,'#151632ec',30)
    label(g,q.errors?'钟声响起':'无失误 · 各得一颗星砂',640,134,29,'#ffecab')
  }
}
export function trialHint(s,i){
  const q=s.trial
  if(q.bits===3)return q.n===q.N-1?'这一刻的钟声，要传向下一座岛了':'双灯亮起'
  if(hit(q,i))return '已点亮，等队友完成另一半'
  if(s.p[i].auto)return '正在引路，手动操作可接管'
  if(q.z===2){
    if(upper(q,i)!==q.upper[i])return '点换层，飞到'+(upper(q,i)?'上层':'下层')+'，再左右对准圆环'
    return '左右飞到光环下方，光环到达便能穿过'
  }
  if(q.z===0)return close(q,i)?'光球靠近时，点「引潮」接住它':'左右移动接近光球，再点「引潮」'
  if(close(q,i))return '已对齐，轻点「'+powers[q.z]+'」'
  if(q.z===1)return '左右转动指针，进入同色弧后扣合'
  return i?'上下移动金线，对齐亮星后定星':'左右移动蓝线，对齐亮星后定星'
}
