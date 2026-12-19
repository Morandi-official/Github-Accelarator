// The second mirror of every hour opens onto a continuous horizontal route.
// Each route has a hand-written profile. The seed changes the spans, motion
// phases and hidden objects, without changing the story or checkpoint order.
const {min,max,sin,cos,abs,sqrt,round,floor,sign,PI}=Math
const clamp=(v,a,b)=>min(b,max(a,v)),role=i=>i?1:-1
const TAU=2*PI
export const RUN=398,HOP=646,DOWN=1680,SAIL=854
// Dot = shelf, u = rise, d = drop, m = ferry, p = live wire, f = frost,
// w = updraft, s = separate routes, r = redirection, b/g/a = blue/gold/pair,
// J = fragment, e = exit. The turnstiles are persistent checkpoints.
export const CROSSINGS=[
 ['退潮小径','潮痕里，有一道第三个人的脚印。','..u.dJ..b..m.d..g.uJ.md..a..u..Jd.me'],
 ['鲸骨礁','鲸落下的鳞片，是一扇扇蓝窗。','.m.uJmd.g.m.d.b.mws.d..a.Jmd.mbg..Jm.e'],
 ['灯塔的倒影','守塔人一整夜都在数同一颗星。','.uJdm.b.s..mJ..g.m.w.dm.a.m.s.dJm.b.me'],
 ['棘轮栈道','钟匠在旧齿轮上刻了一只小鲸。','.pu..Jm.g..p.d.pb.w.mp.Ja..mu.pd..J.g..e'],
 ['摆锤工坊','落在工坊的雨，比海水还咸。','.Jm.rd..b.pu.m..g.pt.s.m.a.mJ.p.rd.g.mpJe'],
 ['钟楼外沿','墙上有两行字，笔迹相同，时间相反。','..rs.Jmp.a.pmd.w.b.tmJ.u.d.g.r.smp.Ja.pme'],
 ['风蚀雪径','北风的口袋里装着一盏尚温的灯。','.wf.Jd..b.fs.mfg..wJ.fdm.a.s..wf.Jg.fm.e'],
 ['落雪松街','有人用雪堆了两只一样高的沙漏。','.fu.Jfd.g.mf.rd.b.w.ftJ.m.a.s.fwg..Jf.s.me'],
 ['极光渡口','冰面映出了另一片天空。','.w.fJ.s.a.tmf.rd.g.fw..Jpf.b.m.s.dfa..Jw.m.e'],
 ['失重街市','昨夜、今日和明日，只隔着一排摊位。','.Jt.wud.b.rmf.sg..w.pJda.tu.d.mf.b.s..tJ.pe'],
 ['日蚀断层','日蚀遮住了钟面，却遮不住两道光。','.prJ.mfa..s.tf.b.wu.dJrm.g.st..p.fa.w.Jp.me'],
 ['最后的长桥','纸船穿过十二座桥，抵达它启航的地方。','..sm.Jda.pft.w.g.rmd.pJb.s..mp.w.a..frtJ.g.s.me']
]
export const memories=[
 '那脚印属于年幼的钟匠。她在海边，第一次画下了圆。',
 '画里的鲸从不回头，钟匠怕它找不到回家的路。',
 '她把航标放进表盘，设计了能随船远行的灯塔。',
 '第一枚齿轮由两面组成。背对背，才咬得住时间。',
 '那年潮水涌进城里。钟匠第一次让指针停下。',
 '“等我回来。”另一行写着，“我在这里。”',
 '到北方时，钟匠的提灯只剩下两粒火星。',
 '一只沙漏往下落，一只往上走。她很喜欢这个游戏。',
 '冰裂开时，两粒火星落进了两面镜子。',
 '后来镜子里有了风、海、长桥，还有你们。',
 '停下的钟护住了一座城，却也留住了漫长的雨。',
 '纸船靠岸了。年轻的钟匠站在岸边，伸出了双手。'
]
export function routeNumber(s){return floor(s.room/3)}
function pick(seed,i){
  let v=(seed+Math.imul(i,0x9e3779b9))|0
  v=Math.imul(v^(v>>>16),0x7feb352d)
  v=Math.imul(v^(v>>>15),0x846ca68b)
  return ((v^(v>>>16))>>>0)/4294967296
}
const gate=k=>k==='b'||k==='g'||k==='a'||k==='e'
export const gateRole=k=>k==='b'?0:k==='g'?1:-1
export const shut=(s,f)=>f.gate&&f.n>s.walk.open
export const active=(f,t)=>f.k!=='p'||((t+f.phase)%3.25)>1.02
export const stepX=(f,i,t)=>f.x+(f.k==='m'?sin(t*1.42+f.phase)*32:f.k==='s'?role(1-i)*55:0)
export const stepY=(f,i,t)=>f.y+(f.k==='m'?cos(t*1.31+f.phase)*12:f.k==='s'&&i===1?131:0)
export const landing=(f,i,t)=>stepX(f,i,t)+(f.gate?role(i)*69:0)
export const launch=f=>f.k==='w'?SAIL:HOP
function makeRoute(seed,j){
  const a=CROSSINGS[j][2],list=[],members=seed^Math.imul(j+7,376287)
  let bells=0,pearl=0,level=0
  function add(x,k,y,w){
    const n=list.length,v=pick(members,n+817)
    list.push({n,x,y,w,k,phase:v*3.25,gate:gate(k),bell:gate(k)?++bells:0,
      collect:k==='J'?pearl++:-1,delta:v>.5?91:-79})
  }
  add(220,'h',0,382)
  for(let n=0;n<a.length;n++){
    const k=a[n],p=list[list.length-1],r=pick(members,n+63)
    const shelf=k==='J',lift=p.k==='w',jump=k==='s'
    let width=gate(k)?306:shelf?255:k==='m'?169:k==='f'?149:k==='s'?176:165+floor(r*22)
    let offset=k==='u'?61:k==='d'?-55:round((r-.5)*86)
    if(p.y>57&&offset>0)offset=-28
    if(p.y< -32&&offset<0)offset=35
    if(p.y>104)offset=-83
    if(lift)offset=jump?8:146
    if(jump&&!lift)offset=2
    if(p.k==='s')offset=-58
    level=clamp(p.y+offset,-32,191)
    const span=jump?334:p.k==='s'?242:lift?255:gate(k)&&p.gate?377:gate(k)||p.gate||shelf||p.k==='J'||!p.n?286:213+floor(37*r)
    add(p.x+span,k,level,width)
  }
  return list
}
const routes=new Map()
export function crossing(s){
  const j=routeNumber(s),key=s.seed+':'+j
  if(routes.has(key))return routes.get(key)
  if(routes.size>=32)routes.delete(routes.keys().next().value)
  const data=makeRoute(s.seed,j)
  for(const f of data)if(f.collect>=0){
    f.high=[1,2].map(v=>({k:'h',n:f.n,extra:v,x:f.x+(v===1?-80:65),w:120,y:f.y+v*83,phase:0}))
  }
  routes.set(key,data)
  return data
}
export const footing=(f,p)=>p.extra&&f.high?f.high[p.extra-1]:f
function fx(s,p,tag,i){
  s.fx.push([++s.seq,tag,i,round(p.x),round(p.y),round(s.t*100)])
  if(s.fx.length>8)s.fx.shift()
}
export function startCrossing(s){
  s.walk={open:0,key:0,mask:0,bell:0,notice:0}
  s.fx=[];s.link=0;s.age=0;s.mask=0;s.open=0
  for(let i=0;i<2;i++){
    const p=s.p[i]
    Object.assign(p,{n:0,x:220+role(i)*65,y:0,u:0,v:0,safe:0,face:1,ground:true,auto:false,lit:-1,
      run:0,dir:0,jump:0,tap:0,time:0,buffer:0,grace:.14,air:false,accel:0,extra:0})
  }
}
export function stepTogether(s){
  const i=Number(s.p[1].n>s.p[0].n),a=s.p[i],b=s.p[1-i]
  return !s.link&&a.ground&&a.n>=b.n+2?i:-1
}
function restart(s,p,i,f,kind){
  Object.assign(p,{n:f.n,extra:f.extra||0,x:landing(f,i,s.age),y:stepY(f,i,s.age),u:0,v:0,face:1,ground:true,safe:1.22,
    jump:0,dir:0,run:0,tap:0,buffer:0,accel:0,grace:.13,air:false,time:0})
  if(kind==='recover')p.fall++
  if(kind)fx(s,p,kind,i)
}
export function freezeCrossing(s){
  const r=crossing(s)
  for(let i=0;i<2;i++){restart(s,s.p[i],i,footing(r[s.p[i].n],s.p[i]),null);s.p[i].auto=false}
}
function unlock(s,i,f){
  const p=s.p[i],j=gateRole(f.k)
  if(!p.ground||p.lit===f.n||j>=0&&i!==j||abs(p.x-landing(f,i,s.age))>54)return
  p.jump=p.dir=p.run=p.buffer=p.u=0
  p.lit=f.n;p.auto=false;p.x=landing(f,i,s.age)
  fx(s,p,'lit',i)
  if(j>=0||s.p[1-i].lit===f.n){
    s.open=s.walk.open=f.n;s.walk.bell=f.bell
    fx(s,p,'open',i)
    if(f.k==='e'){
      s.anim=1.65
      if(s.walk.mask===7)s.memories=(s.memories||0)|(1<<routeNumber(s))
    }
  }
}
function activate(s,i,f){
  const p=s.p[i]
  if(shut(s,f)){unlock(s,i,f);return}
  if(p.ground||p.air)return
  p.air=true
  if(i===0){
    p.accel=.24;p.face=sign(p.dir||p.face||1);p.v=max(p.v,185)
  }else p.v=max(p.v,514)
  fx(s,p,'boost',i)
}
function press(s,i,a,F){
  const p=s.p[i]
  if(a.k==='cast'){activate(s,i,F[p.n]);return}
  if(a.d!==undefined){
    if(a.d===0&&p.dir&&p.tap)p.run=p.tap
    else{
      if(a.d&&sign(a.d)!==sign(p.dir))p.tap=.07
      p.dir=a.d;p.run=.72
      if(a.d&&!p.accel)p.face=sign(a.d)
    }
  }
  if(a.j!==undefined){
    if(a.j&&a.k!=='keep')p.buffer=.18
    p.jump=a.j?.72:0
  }
}
export function crossingInput(s,i,a){
  const p=s.p[i],r=crossing(s)
  if(a.k==='call'){
    const lead=stepTogether(s)
    if(lead>=0){
      restart(s,s.p[1-lead],1-lead,r[s.p[lead].n],'join');s.link=3.2
    }
  }else if(a.k==='guide'){
    p.auto=!p.auto;p.run=p.jump=p.buffer=p.dir=0
  }else if(a.k==='cast'){p.auto=false;activate(s,i,r[p.n])}
  else if(a.k==='go'||a.k==='keep'){
    if(a.d!==undefined&&(!Number.isFinite(a.d)||abs(a.d)>1))return
    if(a.j!==undefined&&typeof a.j!=='boolean')return
    if(a.k==='keep'&&p.auto)return
    if(a.d||a.j)p.auto=false
    press(s,i,a,r)
  }
}
const steer=(v,cut=10)=>v>cut?1:v< -cut?-1:0
function flight(v,delta){
  return clamp((v+sqrt(max(0,v*v-2*DOWN*delta)))/DOWN,0,1.2)
}
export function trailBot(s,i){
  const F=crossing(s),p=s.p[i],f=footing(F[p.n],p),to=F[p.n+1]
  const go=(d,j=false)=>({k:'go',d,j})
  if(shut(s,f)){
    const dx=landing(f,i,s.age)-p.x,who=gateRole(f.k)
    if((who<0||who===i)&&abs(dx)<32&&p.time>.2&&p.lit!==f.n)return {k:'cast'}
    return go(steer(dx-p.u*.055))
  }
  if(!to)return go(0)
  if(!p.ground&&to.k==='s'&&!p.air&&p.time>.28&&p.v> -165)return {k:'cast'}
  const v=p.ground?launch(f):p.v,eta=flight(v,stepY(to,i,s.age)-p.y)
  const dest=stepX(to,i,s.age+eta),dx=dest-p.x
  if(p.ground){
    const x=stepX(f,i,s.age)
    const cap=x+f.w*.414
    const edge=to.k==='s'?x+f.w*.31:min(cap,max(x+12,dest-eta*RUN*.76))
    const live=active(to,s.age+eta)
    if(!live)return go(steer(x-p.x-p.u*.053,19))
    if(p.x>edge-14&&p.time>.126)return go(1,true)
    return go(steer(edge-p.x-p.u*.05,8))
  }
  return go(steer(dx-p.u*.05))
}
function land(s,i,p,f){
  p.n=f.n;p.extra=f.extra||0;p.y=stepY(f,i,s.age);p.ground=true;p.time=p.v=p.accel=0;p.air=false;p.grace=.13
  if(shut(s,f))p.run=p.dir=p.jump=p.buffer=0
  fx(s,p,'land',i)
}
const surge=(f,t)=>f.k==='t'?cos(2.1*t+f.phase)*124:f.k==='r'?-94:0
function advance(s,i,p,F,dt){
  const base=F[p.n],f=footing(base,p),to=F[p.n+1],locked=shut(s,f)
  for(const key of ['tap','run','jump','buffer','grace','accel','safe'])p[key]=max(0,p[key]-dt)
  p.time+=dt
  if(!p.run)p.dir=0
  if(locked&&p.lit===f.n){
    p.x=landing(f,i,s.age);p.u=p.jump=p.buffer=p.dir=0;return
  }
  if(p.ground){
    p.x+=stepX(f,i,s.age)-stepX(f,i,s.age-dt);p.y=stepY(f,i,s.age);p.grace=.13
    if(f.k==='f'&&p.time>2.3&&!p.safe){restart(s,p,i,F[p.n-1],'recover');return}
  }
  if(!locked&&p.grace&&(p.buffer||p.ground&&p.time>.17&&p.jump)){
    p.ground=false;p.v=launch(f);p.grace=p.buffer=p.time=0
    fx(s,p,f.k==='w'?'lift':'jump',i)
  }
  const x=stepX(f,i,s.age)
  let u=p.accel?p.face*710:p.dir*RUN+(p.ground?0:surge(to||f,s.age))
  if(!p.ground&&to&&!p.accel&&p.v<56){
    const d=stepX(to,i,s.age)-p.x
    if(d*u<0&&abs(d)<to.w*.47)u*=.28
  }
  p.u+=clamp(u-p.u,-dt*5020,dt*5020)
  p.x=max(46,p.x+p.u*dt)
  if(locked||!to)p.x=clamp(p.x,x-f.w/2+8,x+f.w/2-8)
  if(p.ground&&abs(p.x-x)>f.w/2+4){p.v=0;p.ground=false;p.time=0}
  if(!p.ground){
    const old=p.y
    p.y+=p.v*dt-.5*DOWN*dt*dt;p.v-=DOWN*dt
    if(p.v<=0){
      const options=base.high?[to,base.high[1],base.high[0],base]:[to,f]
      if(p.dir<0&&p.n>s.walk.open)options.push(F[p.n-1])
      for(const q of options){
        if(!q)continue
        if(old<stepY(q,i,s.age-dt)-.8||p.y>stepY(q,i,s.age))continue
        if(abs(p.x-stepX(q,i,s.age))>q.w/2+5)continue
        if(q===to&&(!active(q,s.age)||q.k==='s'&&!p.air))restart(s,p,i,f,'recover')
        else land(s,i,p,q)
        break
      }
      if(!p.ground&&p.y<min(f.y,to?.y??f.y)-83)restart(s,p,i,f,'recover')
    }
  }
  const h=F[p.n]
  if(h.collect>=0&&!(s.walk.mask&(1<<h.collect))&&p.extra===2&&p.ground){
    p.found++;s.walk.mask|=1<<h.collect
    s.walk.notice=4.7
    if(s.walk.mask===7)s.memories=(s.memories||0)|(1<<routeNumber(s))
    fx(s,p,'gem',i)
  }
}
export function stepCrossing(s,dt){
  const F=crossing(s)
  s.walk.notice=max(0,s.walk.notice-dt)
  for(let i=0;i<2;i++){
    const p=s.p[i]
    if(p.auto)press(s,i,trailBot(s,i),F)
    advance(s,i,p,F,dt)
  }
}
