import {stage,days,boosts,kitchenIndex,requests} from './campaign.js'

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const sq=(x,y)=>x*x+y*y
export const needsKnife=(s,k)=>k>=0&&k<4&&!!(stage(s).cut&(1<<k))
export const rinse=(s,p)=>p.hand>=0&&p.hand<4&&!(p.prep&1)&&!!(stage(s).rinse&(1<<p.hand))
export const dress=(s,p)=>p.hand>=8&&!(p.prep&2)&&!!(stage(s).dress&(1<<index(p.hand)))
export const course=s=>s.boss?s.today-stage(s).n+stage(s).vip+1:0
export const trade=s=>course(s)>=2
export const isDraft=s=>s.break>0
export const canRead=s=>isDraft(s)&&s.pause!=='retry'&&(!s.bookUntil||s.t<s.bookUntil)
export const reading=(s,i)=>canRead(s)&&!!(s.readers&(1<<i))
export const bookTime=s=>s.bookUntil?Math.ceil((s.bookUntil-s.t)/30):120
export const wait=s=>s.intro>s.t
export const movable=s=>!s.result&&!isDraft(s)&&!wait(s)
export const bonusTime=s=>s.fever>s.t
export const synergy=(s,i)=>s.day>=2&&s.p[i].tool<=s.t?
  Math.max(0,(i?s.fire-90:s.chill-120)-s.t):0
export const earned=(s,j=stage(s).place)=>!!(s.seals&(1<<j))
function request(s,station,value){
  if(stage(s).place!==station||earned(s,station))return
  const goal=requests[station][1]
  s.errand=Math.min(goal,Math.max(s.errand,value??s.errand+1))
  if(s.errand===goal){
    s.seals|=1<<station
    s.points[0]+=120;s.points[1]+=120
    event(s,'seal',0,0,station)
  }
}
export const chainSpan=s=>450+90*s.perks[8]
export const toolTime=s=>30*(36-s.perks[10]*4)
export const dashTime=s=>65-9*s.perks[4]
export const firstSide=(o,h)=>o.first==null||o.first<0||o.bits!==0||o.first===side(h)
export const fixtures=[
  [145,264,265,270],[145,379,265,380],[1135,264,1015,270],[1135,379,1015,380],
  [428,442,428,359],[852,442,852,359],[640,442,640,359],[640,595,640,551],
  [376,195,376,269],[640,195,640,269],[904,195,904,269],
  [428,546,428,550],[852,546,852,550]
]
const bounds=[242,251,1038,598]
const blocks=[[352,390,504,494],[572,390,708,494],[776,390,928,494]]
const slot=(s,k)=>k===11&&s.imp?11+s.imp.side:kitchenIndex(s,k)
export const fixture=(s,k)=>fixtures[slot(s,k)]
export function near(s,p,k){
  if(k<0||k>11)return false
  const [x,y]=fixture(s,k),dx=Math.abs(p.x-x),dy=Math.abs(p.y-y),extra=8*s.perks[5]
  if(k<4)return dx<=157+extra&&dy<=66+extra*.55
  if(k<7)return sq(dx/((x===640?115:128)+extra),dy/(108+extra))<=1
  if(k===7)return dx<110+extra&&dy<90+extra
  if(k===11)return sq(dx,dy)<=(135+extra)**2
  return dx<=126+extra&&p.y<=304+extra
}
function random(s,n){
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
  return Math.floor(n*s.seed/4294967296)
}
function actor(i){
  return {x:i?936:344,y:351,vx:0,vy:0,mx:0,my:0,until:0,face:i?-1:1,
    dash:0,cd:0,dx:0,dy:0,hand:-1,work:0,wk:'',prep:0,pass:0,stamp:false,use:0,tool:0}
}
function event(s,kind,i,k,id=0){
  s.fx.push([++s.seq,s.t,kind,i,k,id])
  if(s.fx.length>9)s.fx.shift()
}
export const index=k=>k%4
export const side=k=>Math.floor(index(k)/2)
export const wants=(o,k)=>!o.end&&!(o.bits&(1<<side(k)))&&o.r[side(k)]===index(k)
const need=(s,k)=>s.orders.some(o=>wants(o,k))
export const cooked=(s,station)=>station&&station.due<=s.t
function newTicket(s,lane){
  const serial=++s.serial,d=stage(s),round=course(s)
  if(s.boss)lane=d.roam?[1,2,0,1,2][round-1]:1
  const hot=s.boss?Math.floor((round-1)/2)%2:s.today===0?lane%2:random(s,2)
  let cold=s.boss?(round-1)%2:random(s,2)
  if(s.today===0&&lane===0)cold=0
  if(!s.boss){
    for(let n=0;n<4;n++){
      const a=(hot+(n>>1))%2,b=2+(cold+n)%2
      if(!s.orders.some(o=>!o.end&&o.r[0]===a&&o.r[1]===b))return make(a,b)
    }
  }
  return make(hot,2+cold)
  function make(a,b){
    const single=!s.boss&&d.single&&serial%d.single===0?random(s,2):-1
    const rush=!s.boss&&s.day>=2&&s.today>0&&serial%4===0
    const span=(rush?27+s.perks[12]*7:42+lane*4)+s.perks[2]*5+(s.day>=7?5:0)
    const end=s.boss?s.deadline:s.t+span*30
    const first=single>=0?-1:s.boss&&d.vip>=4&&round%2===0?round%4===0?1:0:d.first??-1
    return {id:serial,lane,pet:!s.boss?(lane*2+random(s,2))%6:d.pet,
      r:[a,b],bits:single<0?0:1<<(1-single),first,single,start:s.t,due:end,end:0,rush}
  }
}
function startShift(s){
  const d=stage(s)
  s.break=0;s.intro=0;s.alarm=null;s.bucket=-1;s.imp=null
  s.nextAlarm=d.hazard?s.t+30*(s.boss?13:19):0
  s.nextImp=d.bandit?s.t+30*((s.boss?18:12)+6*s.perks[16]):0
  s.stoves=[null,null];s.p=[actor(0),actor(1)];s.fx=[];s.orders=[]
  if(kitchenIndex(s,0)>=2&&kitchenIndex(s,2)<2){
    s.p[0].x=936;s.p[1].x=344;s.p[0].face=-1;s.p[1].face=1
  }
  if(s.boss)s.orders.push(newTicket(s,1))
  else for(let k=0;k<3;k++)s.orders.push(newTicket(s,k))
}
function checkpoint(s){
  return {seals:s.seals,errand:s.errand,seed:s.seed,total:s.total,points:s.points.slice(),best:s.best,miss:s.miss,serial:s.serial}
}
function beginDay(s){
  const d=stage(s)
  if(!d.part)s.errand=0
  s.checkpoint=checkpoint(s)
  s.boss=false;s.pause='';s.bookUntil=0;s.readers=0;s.vote=[-1,-1];s.cards=[];s.today=0;s.combo=0;s.chain=0
  s.started=s.t;s.fire=0;s.chill=0;s.fever=0;s.meter=0;s.bestDay=0
  s.deadline=s.t+30*(d.time+s.perks[3]*8+Math.min(70,s.attempt*25))
  startShift(s)
}
export function create(seed){
  const s={seed:seed>>>0,t:0,day:1,total:0,points:[0,0],best:0,miss:0,
    serial:0,seq:0,errand:0,seals:0,perks:boosts.map(()=>0),album:'',attempt:0,result:null}
  beginDay(s)
  return s
}
function nextDay(s){
  if(s.legacy)delete s.legacy
  s.day++;s.attempt=0;beginDay(s)
}
function retry(s){
  const cp=s.checkpoint
  Object.assign(s,cp,{points:cp.points.slice()})
  s.attempt++;beginDay(s)
}
function finish(s,outcome){
  let text=outcome==='done'?'八站巡游圆满，合送 '+s.total+' 单':
    outcome==='stop'?'餐车已停靠，送出 '+s.total+' 单':
    '第 '+s.day+' 天休整，合送 '+s.total+' 单'
  s.result={winner:outcome==='loss'?'loss':'both',text,score:s.points.slice()}
  if(outcome==='stop')s.stopped=true
}
function cards(s){
  const open=[]
  for(let i=0;i<boosts.length;i++){
    if(s.perks[i]>2||boosts[i][3]>stage(s).place+1)continue
    open.push(i)
  }
  const options=[]
  while(options.length<3&&open.length){
    const j=options.length===0&&s.day===1?0:random(s,open.length)
    options.push(open.splice(j,1)[0])
  }
  return options
}
function closeDay(s){
  const d=stage(s),stars=1+Number(s.miss===s.checkpoint.miss)+Number(s.bestDay>=Math.min(6,d.n))
  s.album+=stars
  s.pause=s.day===days.length?'honors':d.part===2?'map':'pick'
  s.break=s.t+30*(s.pause==='map'?32:s.pause==='honors'?17:18)
  s.vote=[-1,-1];s.cards=s.pause==='pick'?cards(s):[]
}
function reward(s,o){
  const d=stage(s)
  s.combo++;s.total++;s.today++
  s.best=Math.max(s.best,s.combo);s.bestDay=Math.max(s.bestDay,s.combo)
  request(s,6,s.bestDay)
  s.chain=s.t+chainSpan(s)
  const bonus=(10+Math.min(15,3*(s.combo-1))+(o.rush?10:0)+(s.boss?25:0)+s.perks[7]*4+
    (s.combo>=2?s.perks[17]*4:0))*(bonusTime(s)?2:1)
  s.points[0]+=bonus;s.points[1]+=bonus
  event(s,'coin',0,o.lane,bonus)
  o.end=s.t+41
  if(!bonusTime(s)){
    s.meter+=Math.round((17+(s.combo>1?5:0)+(o.rush?9:0))*(1+s.perks[15]*.25))
    if(s.meter>=100){
      s.fever=s.t+30*(10+3*s.perks[11]);s.meter=0
      event(s,'feast',0,0)
    }
  }
  if(s.today>=d.n)return closeDay(s)
  if(d.vip&&s.today===d.n-d.vip){
    s.boss=true;s.intro=s.t+150;s.deadline+=150
    s.deadline=Math.max(s.deadline,s.intro+30*d.vip*16)
    s.orders=[o];s.alarm=null;s.bucket=-1;s.imp=null
  }else if(d.swap&&s.today===Math.floor(d.n/2))event(s,'swap',0,0)
}
function endPause(s){
  if(s.pause==='honors')return finish(s,'done')
  if(s.pause==='retry'){
    if(s.vote.some(n=>n===0))return retry(s)
    return finish(s,'loss')
  }
  if(s.pause==='map'){
    if(s.vote.every(n=>n===1))return finish(s,'stop')
  }else for(let i=0;i<2;i++){
    const k=s.cards[s.vote[i]<0?i:s.vote[i]]
    if(k!=null)s.perks[k]=Math.min(4,s.perks[k]+1)
  }
  nextDay(s)
}

export const canTrade=(s,i)=>{
  const a=s.p[i],b=s.p[1-i]
  if(a.hand<0||a.pass>s.t||a.work>s.t||b.work>s.t||b.pass>s.t)return false
  if(trade(s))return !a.stamp&&!b.stamp&&a.hand>=8&&b.hand>=8&&!dress(s,a)&&!dress(s,b)&&
    side(a.hand)!==side(b.hand)&&need(s,a.hand)&&need(s,b.hand)
  return b.hand<0||(a.hand>=8&&b.hand>=8&&a.hand!==b.hand)
}
function orderPriority(s,i,o){
  const other=s.p[1-i].hand,st=s.stoves[1-i]
  const together=other>=0&&wants(o,other)||st&&wants(o,st.k)
  return o.due-(o.bits&&o.single<0?480:together?290:0)
}
function bestTicket(s,i,ok){
  let pick=null,score=Infinity
  for(const o of s.orders){
    if(o.end||!ok(o))continue
    const value=orderPriority(s,i,o)
    if(value<score){pick=o;score=value}
  }
  return pick
}
export function shouldRescue(s,i){
  if(!s.alarm)return false
  if(s.bucket!==-1)return s.bucket===i
  return s.alarm.side===i||s.t-s.alarm.at>160
}
function obsolete(s,i){
  const h=s.p[i].hand,other=s.p[1-i].hand
  if(h<0)return false
  if(!need(s,h))return true
  if(s.p[i].stamp)return false
  const m=side(h)
  if(other>=0&&side(other)===m&&m!==i&&(trade(s)||index(h)===index(other)||
    !bestTicket(s,i,o=>wants(o,h)&&firstSide(o,h))))return true
  return false
}
export function job(s,i){
  const p=s.p[i],h=p.hand
  if(shouldRescue(s,i))return s.bucket===i?4+s.alarm.side:7
  if(s.imp&&(i===s.imp.side||s.imp.due-s.t<140)&&(!p.stamp||s.imp.due-s.t<130))return 11
  if(h>=0){
    if(obsolete(s,i))return 7
    if(h>=8){
      if(dress(s,p))return 6
      if(trade(s)&&!p.stamp&&!s.orders[0].bits)return -2
      const o=bestTicket(s,i,o=>wants(o,h)&&firstSide(o,h))||bestTicket(s,i,o=>wants(o,h))
      return o?8+o.lane:7
    }
    if(rinse(s,p))return 7
    if(needsKnife(s,h))return 6
    return 4+side(h)
  }
  const other=s.p[1-i]
  for(const role of [i,1-i]){
    const st=s.stoves[role]
    if(st&&st.owner===i&&need(s,st.k))return 4+role
    if(role!==i&&other.hand>=0&&side(other.hand)===role)continue
    const o=bestTicket(s,i,o=>!(o.bits&(1<<role))&&
      !(other.hand>=0&&wants(o,other.hand)&&side(other.hand)===role))
    if(!o)continue
    if(st)return 4+role
    return o.r[role]
  }
  for(let k=0;k<2;k++)if(s.stoves[k]&&need(s,s.stoves[k].k))return 4+k
  return -1
}
export function operation(s,i,k,at){
  const p=s.p[i],h=p.hand
  if(!movable(s)||p.work>s.t||k<0||k>11)return ''
  if(!near(s,p,k)){
    const when=Number.isInteger(at)&&at<=s.t&&s.t-at<=8?p.trail?.find(q=>q[0]===at):null
    if(!when||!near(s,{x:when[1],y:when[2]},k))return ''
  }
  if(k===11)return s.imp?'shoo':''
  if(k<4){
    // A two-plate exchange needs the two different courses. Keep both
    // chefs from filling their hands with the same dish in a single round.
    const other=s.p[1-i].hand
    return h<0&&need(s,k)&&(!trade(s)||other<0||index(other)!==k)?'take':''
  }
  if(k<=5){
    const m=k-4,b=s.stoves[m]
    if(s.alarm?.side===m)return s.bucket===i?'repair':''
    const fits=h>=0&&h<8&&side(h)===m&&!needsKnife(s,h)&&!rinse(s,p)
    if(b){
      if(!cooked(s,b))return ''
      if(b.turn)return 'flip'
      return h===-1||fits?'collect':''
    }
    return fits?'cook':''
  }
  if(k===6)return needsKnife(s,h)&&!rinse(s,p)?'chop':dress(s,p)?'garnish':''
  if(k===7){
    if(s.alarm&&s.bucket===-1)return s.alarm.black?'reset':'bucket'
    if(obsolete(s,i))return 'drop'
    if(rinse(s,p))return 'wash'
    const other=s.p[1-i].hand
    const duplicate=h>=0&&other>=0&&index(other)===index(h)
    return h>=0&&!p.stamp&&s.bucket!==i&&duplicate?'drop':''
  }
  const o=s.orders.find(o=>o.lane===k-8)
  return o&&h>=8&&wants(o,h)&&!dress(s,p)&&firstSide(o,h)&&(!trade(s)||p.stamp||o.bits!==0)?'serve':''
}
export function aim(s,i){
  const p=s.p[i],suggest=job(s,i)
  if(suggest>=0&&operation(s,i,suggest))return suggest
  if(suggest===-2)return -1
  let best=-1,d=Infinity
  for(let k=0;k<=11;k++){
    if(!operation(s,i,k))continue
    const [x,y]=fixture(s,k),dd=sq(p.x-x,p.y-y)
    if(dd<d){d=dd;best=k}
  }
  return best
}
function machine(s,i,m,k){
  const boost=s.fire>s.t,turn=!boost&&!!(stage(s).turn&(1<<index(k)))
  const duration=Math.max(17,Math.round((m?49:55)*(1-.10*s.perks[1])*(boost?.34:turn?.67:1)))
  s.stoves[m]={owner:i,k:index(k),start:s.t,due:s.t+duration,turn}
  event(s,'cook',i,4+m,k)
}
function repair(s,i,k){
  s.alarm=null;s.bucket=-1;s.points[i]+=12;event(s,'repair',i,k,12);request(s,2)
}
function repel(s,i){
  s.imp=null;s.points[i]+=18;event(s,'shoo',i,0,18);request(s,5)
}
function clearHand(p){p.hand=-1;p.stamp=false;p.prep=0}
function act(s,i,k,at){
  const p=s.p[i],h=p.hand,type=operation(s,i,k,at)
  if(!type||s.t<p.use)return
  p.use=s.t+4
  switch(type){
    case 'take':
      p.hand=k;p.stamp=false;p.prep=0;event(s,'take',i,k,k);break
    case 'garnish':case 'wash':case 'chop':
      p.work=s.t+Math.max(6,Math.round((type==='chop'?24:19)*(1-s.perks[6]*.16)))
      p.wk=type;p.dash=0;event(s,type,i,k,h);break
    case 'cook':
      machine(s,i,k-4,h);clearHand(p);break
    case 'flip':{
      const b=s.stoves[k-4];b.turn=false;b.start=s.t;b.due=s.t+Math.max(10,25-3*s.perks[1])
      event(s,'flip',i,k,b.k);request(s,3);break
    }
    case 'collect':{
      const m=k-4,b=s.stoves[m]
      p.hand=b.k+8;p.stamp=false;p.prep=0;s.stoves[m]=null
      if(h>=0)machine(s,i,m,h)
      event(s,'take',i,k,p.hand);break
    }
    case 'bucket':s.bucket=i;event(s,'bucket',i,7);break
    case 'reset':case 'repair':repair(s,i,k);break
    case 'shoo':repel(s,i);break
    case 'drop':clearHand(p);event(s,'drop',i,7,h);break
    case 'serve':{
      const o=s.orders.find(o=>o.lane===k-8)
      if(p.stamp){
        const tip=5+8*s.perks[14]
        s.points[i]+=tip
        event(s,'relay',i,k,tip);request(s,0)
      }
      o.bits|=1<<side(h);clearHand(p)
      s.points[i]+=10+5*s.perks[9];event(s,'serve',i,k,h)
      if(o.bits===3)reward(s,o)
      break
    }
  }
}
function controls(s,i,x,y){
  if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>100||Math.abs(y)>100)return false
  const p=s.p[i],r=Math.max(100,Math.hypot(x,y))
  p.mx=Math.round(100*x/r);p.my=Math.round(100*y/r)
  p.until=s.t+19
  return true
}
function tool(s,i){
  const p=s.p[i]
  if(s.day<2||p.tool>s.t)return
  const linked=synergy(s,i)>0
  p.tool=s.t+toolTime(s)
  if(!i){
    s.fire=s.t+240
    for(const pot of s.stoves)if(pot){pot.turn=false;pot.due=s.t}
  }else{
    s.chill=s.t+270
    for(const o of s.orders)if(!o.end)o.due+=270
    if(s.alarm)repair(s,i,s.alarm.black?7:4+s.alarm.side)
  }
  event(s,'tool',i,0)
  if(linked){
    const seconds=7+s.perks[11]
    s.fever=Math.max(s.fever,s.t)+seconds*30
    event(s,'duet',i,0,seconds);request(s,7)
  }
}
export function input(s,i,a){
  if(s.result||!a||typeof a!=='object'||Array.isArray(a)||(i!==0&&i!==1))return
  const p=s.p[i],k=a.k
  if(isDraft(s)){
    if(a.day!==s.day||!Number.isInteger(k)||k<0)return
    if(a.t==='book'&&k<=1&&canRead(s)){
      if(k){
        if(!s.bookUntil)s.bookUntil=s.t+3600
        s.readers|=1<<i
      }else s.readers&=~(1<<i)
      return
    }
    if(reading(s,i))return
    if(s.pause==='pick'){
      if(a.t==='pick'&&k<s.cards.length&&s.vote[i]<0){
        s.vote[i]=k
        if(s.vote.every(n=>n>=0))s.break=Math.min(s.break,s.t+48)
      }
    }else if(s.pause==='honors'){
      if(a.t==='honors'&&k===0&&s.vote[i]<0){
        s.vote[i]=0
        if(s.vote.every(n=>n===0))s.break=Math.min(s.break,s.t+30)
      }
    }else if(a.t===s.pause&&k<=1&&s.vote[i]!==k){
      s.vote[i]=k
      if(s.vote[0]===s.vote[1])s.break=s.t+35
      else s.break=Math.max(s.break,s.t+135)
    }
    return
  }
  if(!movable(s)||a.day!=null&&a.day!==s.day)return
  if(a.t==='move'){controls(s,i,a.x,a.y);return}
  if(a.t==='tool'){tool(s,i);return}
  if(p.work>s.t)return
  if(a.t==='act'&&Number.isInteger(k))act(s,i,k,a.at)
  if(a.t==='dash'&&p.cd<=s.t){
    if(!controls(s,i,a.x,a.y))return
    const d=Math.hypot(p.mx,p.my)
    p.dx=d>10?p.mx/d:p.face;p.dy=d>10?p.my/d:0
    p.dash=s.t+7;p.cd=s.t+dashTime(s)
    event(s,'dash',i,0)
  }
  if(a.t==='pass'&&canTrade(s,i)){
    const b=s.p[1-i],h=p.hand,prep=p.prep
    p.hand=b.hand;b.hand=h;p.prep=b.prep;b.prep=prep
    p.pass=b.pass=s.t+17
    // Award the relay tip on delivery, once. A pair cannot earn points
    // by repeatedly swapping a dish without actually serving a customer.
    p.stamp=p.hand>=8;b.stamp=b.hand>=8
    event(s,'pass',i,p.hand,h)
  }
}
export function place(p,x,y){
  x=clamp(x,bounds[0],bounds[2]);y=clamp(y,bounds[1],bounds[3])
  for(const [a,b,c,d] of blocks){
    if(x>a&&x<c&&p.y>b&&p.y<d)x=p.x<=a?a:c
  }
  for(const [a,b,c,d] of blocks){
    if(y>b&&y<d&&x>a&&x<c)y=p.y<=b?b:d
  }
  p.x=x;p.y=y
}
export function flow(s){
  const floor=stage(s).floor
  if(floor==='wind'||floor==='tide')return Math.floor((s.t-s.started)/(floor==='wind'?285:220))%2?1:-1
  if(floor==='belt')return (s.day%2?-1:1)
  return 0
}
export function pace(s,p){
  const area=stage(s).floor
  const fast=area==='bloom'&&p.x>459&&p.x<820
  return 9.3*(1+.08*s.perks[0]+(bonusTime(s)?.14:0)+(fast?.26:0))
}
function move(s,p,i){
  if(p.work>s.t)return
  if(p.work){
    p.work=0
    if(p.wk==='wash'){p.prep|=1;request(s,1)}
    else if(p.wk==='garnish'){p.prep|=2;request(s,4)}
    else if(needsKnife(s,p.hand))p.hand+=4
    p.wk=''
  }
  if(p.until<s.t){p.mx=0;p.my=0}
  const dash=p.dash>=s.t,velocity=pace(s,p)/100,floor=stage(s).floor
  const slip=floor==='ice'?.63:floor==='rain'?.45:.34
  const ride=(floor==='wind'||floor==='belt'&&p.y<384||floor==='tide'&&p.y>294&&p.y<382)
  const drift=ride&&Math.abs(p.mx)>15?flow(s)*(floor==='belt'?3.3:2.1):0
  p.vx=dash?18.5*p.dx:p.vx*slip+(p.mx*velocity+drift)*(1-slip)
  p.vy=dash?18.5*p.dy:p.vy*slip+p.my*velocity*(1-slip)
  if(Math.abs(p.vx)<.12)p.vx=0
  if(Math.abs(p.vy)<.12)p.vy=0
  if(Math.abs(p.vx)>1)p.face=Math.sign(p.vx)
  place(p,p.x+p.vx,p.y+p.vy)
  if(dash&&s.imp&&near(s,p,11))repel(s,i)
}
export function step(s){
  if(s.result)return
  s.t++
  if(s.t>=426000){finish(s,'loss');return}
  if(isDraft(s)){
    if(s.readers&&canRead(s)){s.break++;return}
    s.readers=0
    if(s.t>=s.break)endPause(s)
    return
  }
  if(s.intro){
    if(!wait(s))startShift(s)
    return
  }
  if(s.t>=s.deadline){
    if(!s.today&&!s.attempt&&!s.p.some(p=>p.use))return finish(s,'loss')
    s.pause='retry';s.vote=[-1,-1];s.break=s.t+900;s.cards=[]
    return
  }
  s.fx=s.fx.filter(e=>s.t-e[1]<36)
  if(s.chain<=s.t)s.combo=0
  for(let i=0;i<2;i++)move(s,s.p[i],i)
  const [a,b]=s.p,dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)||.01
  if(d<51){
    const f=Math.min(2.8,(51-d)*.23)
    if(!a.work)place(a,a.x+(dx/d||.5)*f,a.y+dy/d*f)
    if(!b.work)place(b,b.x-(dx/d||.5)*f,b.y-dy/d*f)
  }
  for(const p of s.p){
    // The last eight authoritative positions permit an action at the spot
    // visible to the client. Never trust client-supplied positions.
    if(!p.trail)p.trail=[]
    p.trail.push([s.t,p.x,p.y]);if(p.trail.length>9)p.trail.shift()
  }
  const plan=stage(s)
  if(s.nextAlarm&&s.t>=s.nextAlarm){
    const k=random(s,2)
    s.alarm={side:k,at:s.t,until:s.t+390+s.perks[13]*120,black:plan.hazard===2}
    s.nextAlarm=s.t+1100+random(s,180)
    event(s,'alarm',k,k+4)
  }
  if(s.alarm&&s.t>=s.alarm.until){
    const m=s.alarm.side
    s.stoves[m]=null;s.alarm=null;s.bucket=-1;s.combo=0
    event(s,'spill',m,m+4)
  }
  if(s.nextImp&&s.t>=s.nextImp){
    s.imp={side:random(s,2),at:s.t,due:s.t+(plan.bandit===2?330:430)}
    s.nextImp=s.t+30*(29+6*s.perks[16])+random(s,180)
    event(s,'imp',s.imp.side,11)
  }
  if(s.imp&&s.imp.due<=s.t){
    const lost=s.imp.side
    s.imp=null;s.combo=0
    if(s.stoves[lost])s.stoves[lost]=null
    else s.points[lost]=Math.max(0,s.points[lost]-12)
    event(s,'stolen',lost,lost+4)
  }
  for(let k=0;k<s.orders.length;k++){
    const o=s.orders[k]
    if(!o.end&&s.t>=o.due){
      o.end=-(s.t+30);s.miss++;s.combo=0
      event(s,'late',0,o.lane)
    }else if(o.end&&Math.abs(o.end)<=s.t)s.orders[k]=newTicket(s,o.lane)
  }
}
// Shortest paths around the three kitchen islands. The same landmarks guide
// the practice partner and the small breadcrumb trail on the floor.
function clearLine(a,b){
  for(const [l,t,r,d] of blocks){
    let low=0,high=1
    for(const [u,v,min,max] of [[a.x,b.x,l,r],[a.y,b.y,t,d]]){
      if(u===v){if(u<=min||u>=max){high=-1;break}}
      else{
        const near=(min-u)/(v-u),far=(max-u)/(v-u)
        low=Math.max(low,Math.min(near,far));high=Math.min(high,Math.max(near,far))
      }
    }
    if(low<high)return false
  }
  return true
}
const span=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const nodes=[318,538,742,962].flatMap(x=>[354,521].map(y=>({x,y})))
const dest=fixtures.map((f,k)=>({x:f[2],y:f[3]}))
const cost=dest.map(target=>{
  const path=nodes.map(a=>clearLine(a,target)?span(a,target):Infinity)
  for(let pass=0;pass<nodes.length;pass++)for(const [i,a] of nodes.entries()){
    for(const [j,b] of nodes.entries())if(i!==j&&clearLine(a,b))path[i]=Math.min(path[i],path[j]+span(a,b))
  }
  return path
})
export function waypoint(s,p,key){
  const k=slot(s,key)
  if(clearLine(p,dest[k]))return dest[k]
  let best=Infinity,goal=dest[k]
  for(const [j,node] of nodes.entries()){
    const d=span(p,node)
    if(d<13||d+cost[k][j]>=best||!clearLine(p,node))continue
    goal=node;best=d+cost[k][j]
  }
  return goal
}
function botChoice(s,i){
  let top=-1,k=-1
  for(const [j,id] of s.cards.entries()){
    const weights=[9,10,5,5,4,9,7,5,4,5,7,6,4,4,5,7,4,5]
    const value=weights[id]-s.perks[id]+((s.day*3+id*13+i*17)%11)*.26+(s.vote[1-i]===j?-.6:0)
    if(value>top){top=value;k=j}
  }
  return k
}
export function bot(s,i){
  if(s.result)return
  if(isDraft(s)){
    if(reading(s,i))return {t:'book',k:0,day:s.day}
    if(s.pause==='honors'){
      if(s.t>s.break-285&&s.vote[i]<0)return {t:'honors',k:0,day:s.day}
    }else if(s.pause==='pick'){
      if(s.vote[i]<0&&s.t>s.break-447+20*i)return {t:'pick',k:botChoice(s,i),day:s.day}
    }else{
      const choice=s.vote[1-i]>=0?s.vote[1-i]:s.pause==='retry'&&s.attempt>=2?1:0
      if(s.vote[i]!==choice&&s.t>s.break-768+10*i)return {t:s.pause,k:choice,day:s.day}
    }
    return
  }
  if(!movable(s)||s.orders[0].start>s.t-13&&s.today===0||(s.t+2*i)%4)return
  const p=s.p[i],task=job(s,i)
  if(s.day>=2&&p.tool<=s.t){
    const urgent=s.orders.some(o=>!o.end&&o.due-s.t<480)
    const link=synergy(s,i)
    if(link>0&&link<109&&(!s.nextAlarm||s.nextAlarm-s.t>240||stage(s).place===7))return {t:'tool',day:s.day}
    if(i===0&&s.stoves.some(b=>b&&b.due-s.t>=22)||i===1&&(s.alarm||urgent))return {t:'tool',day:s.day}
  }
  if(p.work>s.t)return
  if(task===-2&&canTrade(s,i))return {t:'pass',day:s.day}
  if(task<0||near(s,p,task)){
    if(p.mx||p.my)return {t:'move',x:0,y:0}
    if(operation(s,i,task))return {t:'act',k:task,at:s.t,day:s.day}
    return
  }
  const target=waypoint(s,p,task)
  const dx=target.x-p.x,dy=target.y-p.y
  const factor=100/Math.max(86,Math.hypot(dx,dy))
  return {t:'move',x:Math.round(dx*factor),y:Math.round(dy*factor)}
}
export function view(s){
  const {seed,serial,p,checkpoint,nextImp,nextAlarm,...v}=s
  v.p=p.map(a=>({x:Math.round(a.x),y:Math.round(a.y),face:a.face,mx:a.mx,my:a.my,
    hand:a.hand,work:a.work,wk:a.wk,prep:a.prep,cd:a.cd,dash:a.dash,stamp:a.stamp,
    pass:a.pass,use:a.use,tool:a.tool}))
  v.gain=s.points[0]+s.points[1]-checkpoint.points[0]-checkpoint.points[1]
  return v
}

// One snapshot for the live shift, one tiny checkpoint for reopening a day.
// A voluntary stop at a town stores the next kitchen before its clock starts.
const clone=x=>JSON.parse(JSON.stringify(x))
export function save(s){
  if(s.result&&!s.stopped)return null
  const a=clone(s)
  if(a.stopped){
    a.result=null;delete a.stopped;nextDay(a)
  }
  // A resumed timeout should allow a fresh choice even if the snapshot
  // was taken at the last tick of the retry screen.
  if(a.pause==='retry')a.break=Math.max(a.break,a.t+450)
  a.readers=0;a.bookUntil=0
  for(const p of a.p)delete p.trail
  return {v:3,data:a}
}
const integer=(n,a=0,b=10000000)=>Number.isInteger(n)&&n>=a&&n<=b
const arr=(a,n,ok)=>Array.isArray(a)&&a.length===n&&a.every(ok)
const points=a=>arr(a,2,x=>integer(x))
const timer=n=>integer(n,0,450000)
function validEvent(e){
  if(!Array.isArray(e)||e.length!==6)return false
  const [seq,at,kind,i,k,v]=e
  if(!integer(seq)||!timer(at)||!integer(i,0,1)||!integer(k,-1,11)||!integer(v,-1,1000))return false
  switch(kind){
    case 'seal':return integer(v,0,7)
    case 'late':case 'coin':return integer(k,0,2)
    case 'cook':case 'serve':return k>=0&&integer(v,0,11)
    case 'pass':return integer(v,-1,11)
    case 'spill':case 'stolen':case 'repair':return k>=0
    default:return typeof kind==='string'&&kind.length<=20
  }
}
function validate(a){
  if(!a||a.result||a.stopped||!integer(a.day,1,a.legacy?4:days.length))return false
  const d=stage(a)
  if(!integer(a.seed,0,0xffffffff)||!integer(a.t,0,425999)||!integer(a.serial)||!integer(a.seq)||
    !integer(a.today,0,d.n)||!integer(a.total,0,260)||!integer(a.attempt,0,5000)||
    !points(a.points)||!['','pick','map','retry','honors'].includes(a.pause)||
    typeof a.boss!=='boolean'||!!a.pause!==!!a.break||a.boss&&!d.vip||
    a.pause==='map'&&d.part!==2||a.pause==='pick'&&d.part===2&&!a.legacy||
    !!a.pause&&a.pause!=='retry'&&a.today!==d.n||
    (a.pause==='map'||a.pause==='pick')&&a.day===days.length||
    a.pause==='honors'&&(a.day!==days.length||a.today!==d.n)||
    !timer(a.bookUntil)||!integer(a.readers,0,3)||
    ![a.fever,a.meter,a.started,a.fire,a.chill,a.break,a.intro,a.deadline,a.chain,a.nextAlarm,a.nextImp].every(timer)||
    !integer(a.seals,0,255)||!integer(a.errand,0,6)||!integer(a.meter,0,99)||!integer(a.best)||!integer(a.bestDay)||!integer(a.combo)||!integer(a.miss)||!integer(a.bucket,-1,1)||
    !arr(a.perks,boosts.length,n=>integer(n,0,4))||a.perks.reduce((x,y)=>x+y,0)>36||!arr(a.vote,2,n=>integer(n,-1,2))||
    !Array.isArray(a.cards)||a.cards.length>3||!a.cards.every(k=>integer(k,0,boosts.length-1))||
    a.pause==='pick'&&(a.cards.length<2||new Set(a.cards).size!==a.cards.length)||typeof a.album!=='string'||!/^[123]{0,24}$/.test(a.album))return false
  if(!a.checkpoint||!integer(a.checkpoint.errand,0,6)||!integer(a.checkpoint.seals,0,255)||!points(a.checkpoint.points)||!integer(a.checkpoint.seed,0,0xffffffff)||
     !integer(a.checkpoint.best)||!integer(a.checkpoint.serial)||!integer(a.checkpoint.total,0,260)||!integer(a.checkpoint.miss))return false
  if(!arr(a.p,2,p=>p&&integer(p.hand,-1,11)&&integer(p.prep,0,3)&&typeof p.stamp==='boolean'&&
      ['','wash','chop','garnish'].includes(p.wk)&&[-1,1].includes(p.face)&&
      typeof p.x==='number'&&typeof p.y==='number'&&p.x>=bounds[0]&&p.x<=bounds[2]&&p.y>=bounds[1]&&p.y<=bounds[3]&&
      !blocks.some(([x,y,b,d])=>p.x>x&&p.x<b&&p.y>y&&p.y<d)&&
      [p.work,p.cd,p.pass,p.tool,p.use].every(timer)))return false
  if(!arr(a.stoves,2,(b,i)=>b===null||b&&integer(b.k,2*i,2*i+1)&&integer(b.owner,0,1)&&timer(b.start)&&timer(b.due)))return false
  if(!arr(a.orders,a.boss?1:3,o=>o&&integer(o.lane,0,2)&&integer(o.bits,0,3)&&integer(o.pet,0,6)&&
      integer(o.single,-1,1)&&integer(o.first,-1,1)&&arr(o.r,2,(k,i)=>integer(k,2*i,2*i+1))&&
      timer(o.start)&&timer(o.due)&&integer(o.end,-450000,450000)))return false
  if(!a.boss&&new Set(a.orders.map(o=>o.lane)).size!==3)return false
  if(a.alarm&&(!integer(a.alarm.side,0,1)||!timer(a.alarm.at)||!timer(a.alarm.until)))return false
  if(a.imp&&(!integer(a.imp.side,0,1)||!timer(a.imp.at)||!timer(a.imp.due)))return false
  if(!Array.isArray(a.fx)||a.fx.length>9||!a.fx.every(validEvent))return false
  return true
}
function migrate(old){
  if(!old||old.result||!integer(old.day,1,4)||!integer(old.t,0,16189)||
     !arr(old.perks,4,n=>integer(n,0,6))||!points(old.points)||!arr(old.p,2,p=>!!p)||
     !Array.isArray(old.orders)||!old.orders.every(Boolean))return null
  const s={...create(old.seed),...old,legacy:true}
  s.perks=boosts.map((_,i)=>Math.min(4,old.perks[i]||0))
  s.p=s.p.map(p=>({...p,stamp:!!p.stamp,wk:p.work?'chop':'',prep:0,tool:0}))
  s.orders=s.orders.map(o=>({...o,single:-1,first:-1}))
  s.album='2'.repeat(s.day-1+Number(s.break>0))
  s.pause=s.break?'pick':''
  s.boss=!!s.boss
  if(s.break&&s.cards?.length>3){
    s.cards=s.cards.slice(0,3)
    s.vote=s.vote.map(n=>n>=3?-1:n)
  }
  s.started=s.t;s.checkpoint=checkpoint(s);s.checkpoint.total=Math.max(0,s.total-s.today)
  return s
}
export function restore(src){
  if(!src||!src.data||(src.v!==3&&src.v!==2))return null
  try{
    const a=src.v===2?migrate(src.data):src.data
    if(!validate(a))return null
    const s=clone(a)
    for(const p of s.p){delete p.trail;p.mx=p.my=p.dx=p.dy=p.vx=p.vy=p.until=p.dash=0}
    return s
  }catch{return null}
}
export function saveLabel(s){
  if(s.result&&!s.stopped)return '八站巡游通关'
  const day=s.day+(s.stopped?1:0)
  const d=s.stopped?days[day-1]:stage(s)
  const phase=s.pause==='honors'?'庆功宴':s.stopped?'开店':s.pause==='pick'?'升级':s.pause==='map'?'路书':s.pause==='retry'?'重新开店':
    s.boss?d.host+'品鉴':s.today+'/'+d.n+' 单'
  return '第 '+day+' 天 · '+d.name+' · '+phase
}
