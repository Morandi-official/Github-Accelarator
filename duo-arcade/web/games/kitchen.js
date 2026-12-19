// 双厨巡游 · eight towns, twenty-four services. All simulation runs at 30 Hz.
import {stage,food,raw,kitchenIndex,requests} from './kitchen/campaign.js'
import {awardsArt,ribbons} from './kitchen/awards.js'
import {journalTouch,journalArt} from './kitchen/journal.js'
import {journeyArt} from './kitchen/journey.js'
import {cookbook} from './kitchen/specials.js'
import {regionArt} from './kitchen/regions.js'
import {create,input,step,view,bot,save,saveLabel,restore,fixtures,fixture,near,waypoint,aim,job,
  isDraft,canRead,reading,synergy,earned,movable,wait,course,trade,needsKnife,rinse,dress,side,index,place,cooked,canTrade,operation,
  shouldRescue,firstSide,pace,dashTime,toolTime,bonusTime,chainSpan} from './kitchen/engine.js'
const TAU=2*Math.PI
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const sq=(x,y)=>x*x+y*y
const color=['#f05c42','#0eac9f'],edge=['#ad3b2e','#06746d'],light=['#fff0db','#d8fff2']
const ink='#57322c',cream='#fff6d8',gold='#ffca55'

const span=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const recipes=(s,k)=>stage(s).menu[k%4]
const name=(s,k)=>k<0?'':(k>=8?food:raw)[recipes(s,k)]
const special=cookbook({paint,oval,box,poly,line,grad,star,heart})
const awards=awardsArt({paint,oval,line,poly,box,star,spark,grad,heart})
const scenes=regionArt({paint,oval,box,poly,line,grad,star,heart,txt,spark})
const joy={x:142,y:573,r:99}
const buttons={action:[1169,614,86],dash:[969,620,62],pass:[1094,486,48],tool:[1210,484,45]}
const cardX=(n,k)=>640+(k-(n-1)/2)*324
function direction(m){
  const joy=m.stick
  return {x:joy?.dx||0,y:joy?.dy||0}
}
function steer(m,e){
  const b=m.stick
  const x=e.x-b.x,y=e.y-b.y,d=Math.hypot(x,y)
  if(d<=10||!Number.isFinite(d)){b.dx=0;b.dy=0}
  else{
    const f=100/Math.max(66,d)
    b.dx=Math.round(x*f);b.dy=Math.round(y*f)
  }
  return {t:'move',...direction(m)}
}
function fulfill(s,fx,k){
  const m=fx.mem
  m.pending=null;m.note=null;m.pressed={key:'action',time:fx.now}
  fx.sound('tap');fx.buzz(10)
  return {t:'act',k,at:s.t,day:s.day}
}
function pulse(s,fx){
  const m=fx.mem
  if(!movable(s))return
  if(m.pending){
    if(m.pending.until<=fx.now)m.pending=null
    else if(operation(s,fx.seat,m.pending.k))return fulfill(s,fx,m.pending.k)
  }
  if(m.stick)return {t:'move',...direction(m)}
}
function touch(s,e,fx){
  if(!e||s.result||!Number.isFinite(e.x)||!Number.isFinite(e.y))return
  const {x,y,id}=e,i=fx.seat,p=s.p[i],m=fx.mem
  if(e.type==='cancel'||e.type==='up'){
    if(e.type==='cancel')m.pending=null
    if(m.stick&&m.stick.id===id){
      m.stick=null
      return {t:'move',x:0,y:0}
    }
    return
  }
  if(isDraft(s)){
    if(e.type!=='down')return
    if(reading(s,i))return journalTouch(s,e,fx)
    if(canRead(s)&&x>=881&&x<=1146&&y>=57&&y<=151){
      m.folio={day:s.day,area:stage(s).place,tab:0,part:stage(s).part}
      fx.buzz(12);fx.sound('select')
      return {t:'book',day:s.day,k:1}
    }
    if(s.pause==='honors'){
      if(y>=551&&y<=660&&x>=423&&x<=857)return {t:'honors',day:s.day,k:0}
      return
    }
    if(s.pause!=='pick'){
      if(y<525||y>634)return
      const k=x>=263&&x<=611?0:x>=669&&x<=1017?1:-1
      if(k>=0){fx.buzz(13);fx.sound('select');return {t:s.pause,day:s.day,k}}
      return
    }
    if(s.vote[i]>=0||y<211||y>519)return
    const k=s.cards.findIndex((_,j)=>Math.abs(x-cardX(s.cards.length,j))<153)
    if(k>=0){
      fx.sound('select');fx.buzz(15)
      return {t:'pick',k,day:s.day}
    }
    return
  }
  if(!movable(s))return
  if(e.type==='move'){
    if(m.stick&&m.stick.id===id)return steer(m,e)
    return
  }
  if(e.type!=='down'||x<0||y<0||x>1280||y>720)return
  if(x<432&&y>=289&&!m.stick){
    const fixed=sq(x-joy.x,y-joy.y)<132**2
    m.stick={id,x:fixed?joy.x:clamp(x,101,319),y:fixed?joy.y:clamp(y,385,614)}
    return steer(m,e)
  }
  const key=Object.keys(buttons).find(k=>{
    const [a,b,r]=buttons[k]
    return sq(x-a,y-b)<=(r+15)**2
  })
  if(!key)return
  m.pressed={key,time:fx.now}
  const note=label=>{m.note={label,till:fx.now+1.15};fx.sound('tick')}
  if(key==='tool'){
    if(s.day<2)return
    if(p.tool>s.t)return note('绝技还要 '+Math.ceil((p.tool-s.t)/30)+' 秒')
    m.note={label:i?'茶铃 · 耐心加 9 秒，解除故障':'烈火 · 立即出餐，持续加速 8 秒',till:fx.now+1.45}
    fx.sound('bell');fx.buzz(16)
    return {t:'tool',day:s.day}
  }
  if(p.work>s.t)return note('备餐中，马上就好')
  m.pending=null
  if(key==='dash'){
    if(p.cd>s.t)return note('冲刺正在冷却')
    fx.sound('dash');fx.buzz(13)
    return {t:'dash',...direction(m)}
  }
  if(key==='pass'){
    if(!canTrade(s,i)){
      return note(trade(s)?'两人各拿一份成品，再按互换':p.hand<0?'手上还没有食材或餐点':'等队友空手，就能递过去')
    }
    fx.sound('select');fx.buzz(10)
    return {t:'pass',day:s.day}
  }
  const k=aim(s,i)
  if(k>=0)return fulfill(s,fx,k)
  const task=job(s,i)
  if(task>=0)m.pending={k:task,until:fx.now+.65}
  if(task===-2)return note('贵宾要双厨合作，拿齐后按互换')
  if((task===4||task===5)&&near(s,p,task)&&s.stoves[task-4])return note('等进度条满了再取餐')
  return note(task<0?'等下一位客人到店':'用左摇杆靠近金色箭头')
}

// Vector illustration tools
function paint(g,c,l,w=2){
  if(c){g.fillStyle=c;g.fill()}
  if(l){g.strokeStyle=l;g.lineWidth=w;g.stroke()}
}
function oval(g,x,y,rx,ry,c,l,w,a=0){
  g.beginPath();g.ellipse(x,y,rx,ry,a,0,TAU);paint(g,c,l,w)
}
function box(g,x,y,w,h,r,c,l,b){
  g.beginPath();g.roundRect(x,y,w,h,r);paint(g,c,l,b)
}
function poly(g,a,c,l,w){
  g.beginPath()
  for(let j=0;j<a.length;j+=2)g.lineTo(a[j],a[j+1])
  g.closePath();paint(g,c,l,w)
}
function line(g,a,c,w){
  g.beginPath()
  for(let j=0;j<a.length;j+=2)g.lineTo(a[j],a[j+1])
  paint(g,null,c,w)
}
function txt(g,s,x,y,n=24,c=ink,align='center',weight=800){
  g.fillStyle=c;g.font=weight+' '+n+'px system-ui,sans-serif'
  g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y)
}
function grad(g,y,h,...colors){
  const p=g.createLinearGradient(0,y,0,y+h)
  colors.forEach((c,k)=>p.addColorStop(k/(colors.length-1),c))
  return p
}
function star(g,x,y,r,c,l){
  const a=[]
  for(let k=0;k<10;k++){
    const v=k*Math.PI/5,b=k%2?r*.53:r
    a.push(x+Math.sin(v)*b,y-Math.cos(v)*b)
  }
  poly(g,a,c,l,2)
}
function spark(g,x,y,r,c){
  poly(g,[x,y-r,x+r*.24,y-r*.22,x+r,y,x+r*.23,y+r*.22,x,y+r,x-r*.23,y+r*.22,x-r,y,x-r*.24,y-r*.22],c)
}
function dip(g,x,y,r,c,l,w=2){
  g.beginPath();g.arc(x,y,r,0,Math.PI);paint(g,c,l,w)
}
function heart(g,x,y,r,c){
  g.save();g.translate(x,y);g.scale(r,r)
  g.beginPath();g.moveTo(0,1);g.bezierCurveTo(-.5,.55,-1.3,-.04,-.87,-.63)
  g.bezierCurveTo(-.65,-.94,-.21,-.93,0,-.55)
  g.bezierCurveTo(.21,-.93,.65,-.94,.87,-.63)
  g.bezierCurveTo(1.3,-.04,.5,.55,0,1);paint(g,c);g.restore()
}
function check(g,x,y,r){
  oval(g,x,y,r,r,'#279676','#fffdeb',3)
  line(g,[x-r*.48,y,x-r*.12,y+r*.35,x+r*.54,y-r*.4],'#fff',r*.26)
}
// Counter menu illustrations are drawn in an approximately 96 x 96 square.
function burger(g){
  box(g,-39,10,78,25,12,grad(g,10,25,'#ffda73','#dd7c36'),ink,3)
  box(g,-42,5,84,16,8,'#834431',ink,3)
  line(g,[-28,15,-11,15],'#ba6c42',4)
  poly(g,[-43,3,-22,17,1,9,23,16,42,1,39,-9,-38,-9],'#ffe254','#a95020',2)
  box(g,-41,-12,82,15,7,'#ed5139','#a73d28',3)
  g.beginPath();g.moveTo(-38,-15)
  g.bezierCurveTo(-56,0,-42,8,-31,2);g.bezierCurveTo(-20,-6,-14,13,-4,1)
  g.bezierCurveTo(9,-9,17,11,26,3);g.bezierCurveTo(39,-6,45,11,46,-4)
  g.lineTo(36,-17);g.closePath();paint(g,'#94c952','#487d39',3)
  g.beginPath();g.moveTo(-40,-10);g.bezierCurveTo(-47,-51,46,-51,40,-10)
  g.quadraticCurveTo(-2,-6,-40,-10);paint(g,grad(g,-39,34,'#ffe797','#f79d3b','#cf6029'),ink,3)
  for(let j=0;j<7;j++)oval(g,-25+j*8,-19-(j%3)*5,3,1.6,'#fff6ca',null,0,j%2?.6:-.35)
}
function fish(g){
  oval(g,0,17,48,20,'#daede9','#496071',3)
  oval(g,0,13,43,16,'#fffaf0','#6bacc2',2)
  poly(g,[-43,11,11,25,35,16,28,7,7,-1,-34,0],'#63a052','#548445',2)
  g.save();g.rotate(-.19)
  poly(g,[15,1,43,-19,40,-1,44,13,17,8],'#7ab1c0','#3b495c',3)
  poly(g,[-17,-13,-4,-28,9,-25,15,-13],'#53889d','#3c4d61',3)
  oval(g,-8,0,34,21,grad(g,-20,40,'#3f87a7','#8ad1dc','#fff2c4'),'#34495b',3)
  oval(g,-28,-4,4,4,ink)
  oval(g,-29,-5,1.5,1.5,'#fff')
  for(let j=0;j<3;j++)line(g,[-10+j*10,-10,-5+j*10,4],'#aa623d',4)
  g.restore()
  wedge(g,23,17,12)
}
function wedge(g,x,y,r){
  oval(g,x,y,r,r,'#fffab0','#eca42a',3)
  for(let j=0;j<6;j++)line(g,[x,y,x+Math.sin(j*TAU/6)*r*.87,y+Math.cos(j*TAU/6)*r*.87],'#ffdd3d',2)
}
function cup(g,i){
  const tea=!i,outline=tea?'#753e28':'#28768a'
  line(g,[1,-6,13,-39,27,-46],outline,10)
  line(g,[1,-6,13,-39,27,-46],tea?'#ed8a79':'#ffca58',5)
  poly(g,[-30,-24,30,-24,23,35,16,40,-16,40,-23,35],'#fffce9',outline,3)
  poly(g,[-26,-16,26,-16,20,33,16,36,-16,36,-20,33],
    tea?grad(g,-16,53,'#ffe8b1','#d38d57','#b2613b'):grad(g,-16,53,'#fffbb1','#6fe4d5','#3bbdb9'))
  if(tea)for(let j=0;j<8;j++){
    const x=-15+(j%4)*10,y=16+Math.floor(j/4)*11+(j%2)*3
    oval(g,x,y,4.7,4.7,'#552d31');oval(g,x-1,y-2,1.5,1,'#d59576')
  }
  else{
    wedge(g,5,9,13)
    for(let j=0;j<4;j++)oval(g,-11+j*8,24+(j%2)*6,2,2,'#edfff1')
  }
  line(g,[-19,-9,-17,8],'#ffffffad',5)
  box(g,-33,-29,66,11,5,tea?'#fff1cc':'#e4fafa',outline,3)
  if(!tea){wedge(g,-23,-25,15);oval(g,-9,-35,11,5,'#5eaf48',null,0,-.5)}
}
function sundae(g,k){
  const mint=k===3,c=mint?'#55782e':'#b5344b',a=mint?'#98cf55':'#ff8ba7'
  box(g,-7,19,14,20,3,'#d9eeea','#587e8a',3)
  oval(g,0,39,23,6,'#d9eeea','#587e8a',3)
  dip(g,0,-10,33,'#e3f7fd','#587e8a',3)
  g.beginPath();g.moveTo(-33,-10);g.lineTo(33,-10);paint(g,null,'#587e8a',3)
  dip(g,0,-10,28,grad(g,-10,27,'#fff1ca',a))
  line(g,[-21,0,-14,10],'#fffbea',4)
  g.save();g.rotate(.51)
  box(g,5,-46,13,39,2,'#f7bd6f','#9a642f',2)
  for(let j=0;j<3;j++)line(g,[7,-39+j*9,16,-35+j*9],'#af7440',2)
  g.restore()
  for(const [x,y,r] of [[-14,-14,17],[14,-14,17],[0,-27,16]]){
    oval(g,x,y,r,r,grad(g,y-r,2*r,'#fff9ce',a),c,2)
    oval(g,x-4,y-7,5,2,'#ffffffb2',null,0,-.4)
  }
  if(!mint){
    oval(g,0,-36,10,11,'#ee4c51','#ad2638',2)
    star(g,0,-45,7,'#60a84b')
    for(let j=0;j<3;j++)oval(g,j*5-5,-36+(j%2)*5,1.3,1.8,'#ffecab')
  }else{
    oval(g,-3,-36,10,5,'#458c48',null,0,.45)
    oval(g,9,-39,9,5,'#74ba51',null,0,-.6)
  }
}
function skewer(g){
  g.rotate(.65)
  for(const j of [-1,1]){
    g.save();g.translate(15*j,j*5)
    line(g,[0,-42,0,45],ink,7);line(g,[0,-42,0,45],'#e6a449',4)
    for(let k=0;k<3;k++){
      const y=-29+k*22
      box(g,-12,y+6,24,8,4,'#53aa4c','#587634',2)
      oval(g,0,y,15,11,grad(g,y-10,20,'#ffcd83','#eb5530'),'#8a331a',3)
      line(g,[-5,y-6,3,y+6],'#ffe4a3',4)
    }
    g.restore()
  }
}
function onigiri(g){
  g.beginPath();g.moveTo(-41,14)
  g.lineTo(-18,-24);g.quadraticCurveTo(0,-53,18,-24);g.lineTo(41,14)
  g.quadraticCurveTo(54,38,22,38);g.lineTo(-23,38);g.quadraticCurveTo(-54,38,-41,14)
  paint(g,grad(g,-33,70,'#ffffff','#fff9df','#ecc291'),ink,3)
  box(g,-18,3,36,36,4,'#284e45','#303630',3)
  for(let x of [-10,1,11])line(g,[x,9,x-2,30],'#487956',3)
  for(let j=0;j<7;j++)oval(g,Math.sin(j*9)*(12+j*3),-20+j*6,2,3,'#d8ae78')
  oval(g,0,-23,13,10,'#ed6451','#ab4138',2)
  oval(g,-4,-26,5,2,'#ffad88')
}
function bowl(g,bean){
  box(g,-22,25,44,12,6,'#f1c28f',ink,3)
  dip(g,0,-6,42,grad(g,-9,44,'#fff6d5',bean?'#74c0bf':'#ed7262'),ink,3)
  oval(g,0,-8,44,20,'#fff3d2',ink,3)
  oval(g,0,-7,39,16,bean?'#863742':'#ecaa40')
  if(bean){
    for(let j=0;j<7;j++)oval(g,Math.sin(j*8)*29,Math.cos(j*9)*8,6,4,'#b65259','#6b2630',1)
    for(const a of [-1,0,1])oval(g,a*18,-12-(a===0?8:0),10,10,grad(g,-20,18,'#fffbf0','#ffdfb4'),'#854032',2)
  }else{
    for(let j=0;j<5;j++)line(g,[-21,-14+j*4,-10,-18+j*4,3,-12+j*4,17,-16+j*4],'#ffdf72',3)
    line(g,[13,-2,26,-38],'#8c411e',4)
    line(g,[16,-1,39,-34],'#8c411e',4)
    oval(g,-15,-11,15,12,'#fff9db','#c56530',2)
    oval(g,-13,-11,8,7,'#ffac25')
    for(let j=0;j<5;j++)oval(g,18+Math.sin(j*2)*8,-6+Math.cos(j*3)*6,4,3,'#6fbd51','#498735',1)
  }
  for(let d of [-1,0,1])line(g,[d*16-5,20,d*16,25,d*16+5,20],'#fff4cc',3)
}
function sweetPotato(g){
  oval(g,-6,4,22,42,grad(g,-37,72,'#a9516e','#702b50'),ink,3,.94)
  for(let k=0;k<5;k++)oval(g,-24+k*8,10-k*7,3,1.6,'#ce7388')
  oval(g,7,11,21,39,'#bb4263',ink,3,.91)
  oval(g,10,7,17,35,grad(g,-22,56,'#ffdd7b','#ffbc30','#ffe68d'),'#9f5936',2,.91)
  box(g,1,-3,20,16,3,'#fff287','#c58629',2)
}
function coconut(g){
  oval(g,0,9,36,33,grad(g,-22,62,'#bbe96e','#73b94b','#33884a'),'#305d3b',3)
  oval(g,0,-12,32,15,'#fff4c4','#589442',3)
  oval(g,0,-12,20,9,'#724123')
  line(g,[-3,-11,3,-37,22,-42],ink,8)
  line(g,[-3,-11,3,-37,22,-42],'#ee7763',4)
  wedge(g,-23,-20,13)
  oval(g,-16,13,4,9,'#e2fa9d',null,0,-.44)
  for(let a=0;a<5;a++)oval(g,28+9*Math.cos(a*TAU/5),-7+9*Math.sin(a*TAU/5),6,6,'#ff8890','#b54443',1)
  oval(g,28,-7,6,6,'#fcef78')
}
function pudding(g){
  oval(g,0,23,46,14,'#fff4e0','#8f634f',3)
  poly(g,[-36,20,-27,-18,27,-18,36,20,22,26,-23,26],grad(g,-17,44,'#ffe598','#f9a814','#ed6f0a'),ink,3)
  oval(g,0,-16,28,11,'#ffb122','#b8621d',2)
  for(let j=0;j<3;j++)box(g,-25+j*16,-27-(j%2)*8,18,18,5,'#ffe479','#c88516',2)
  oval(g,14,-32,11,5,'#71b954','#519539',2,-.64)
  line(g,[-21,-4,-24,13],'#ffeeba',5)
}
function cocoa(g){
  oval(g,29,3,16,17,null,ink,11);oval(g,29,3,16,17,null,'#ff9c76',6)
  box(g,-34,-18,62,55,17,grad(g,-13,51,'#ffb591','#db4e45'),ink,3)
  oval(g,-3,-14,31,14,'#fffad9',ink,3)
  oval(g,-3,-13,26,10,'#713734')
  for(let j=0;j<3;j++)box(g,-24+j*14,-19-j%2*7,15,13,5,'#fffbea','#b66950',2)
  heart(g,-5,16,10,'#fff6de')
  for(let x of [-12,6])line(g,[x,-30,x+4,-36,x,-42],'#cf8866',3)
}
function plateArt(g,id,x,y,r){
  g.save();g.translate(x,y);g.scale(r/48,r/48)
  if(id>=12){special.plate(g,id);g.restore();return}
  const a=[burger,fish,skewer,onigiri,g=>bowl(g,false),sweetPotato,g=>cup(g,0),
    g=>sundae(g,1),coconut,pudding,cocoa,g=>bowl(g,true)]
  a[id](g)
  g.restore()
}
const fur=['#fff8e5','#ffd593','#faf0dc','#fffaf1','#d08b59','#ffe283']
const dark=['#f7cfc5','#f2984b','#8b583e','#413138','#a96849','#f7b54b']
function face(g,x,y,r,p,expression,t,asChef=false){
  g.save();g.translate(x,y);g.scale(r/60,r/60)
  const coat=fur[p],spot=dark[p],blink=t%4.2>4.03
  // Different ears, coats and markings for all six regulars.
  for(const sign of [-1,1]){
    g.save();g.scale(sign,1)
    if(p===0){
      oval(g,29,-42,14,32,coat,ink,4,.24)
      oval(g,30,-46,7,21,spot,null,0,.24)
    }else if(p===1){
      g.beginPath();g.moveTo(20,-35);g.lineTo(45,-59);g.quadraticCurveTo(54,-58,51,-12);g.closePath()
      paint(g,spot,ink,4)
      poly(g,[31,-37,44,-50,46,-27],'#ffa2a0')
    }else if(p===2){
      oval(g,52,-12,16,30,spot,ink,4,-.25*sign)
    }else if(p===3||p===4){
      oval(g,41,-33,18,17,spot,ink,4)
      oval(g,41,-33,11,11,p===3?'#755963':'#eea887')
    }
    g.restore()
  }
  if(p===5)for(let j=0;j<3;j++)oval(g,j*8-8,-38,6,14,spot,ink,2,(j-1)*.5)
  g.beginPath();g.moveTo(0,-42)
  g.bezierCurveTo(-40,-43,-58,-19,-58,6)
  g.bezierCurveTo(-60,39,-30,46,0,46)
  g.bezierCurveTo(32,46,60,39,58,6)
  g.bezierCurveTo(58,-19,40,-43,0,-42)
  paint(g,grad(g,-42,90,'#fffdf0',coat,coat),ink,4)
  if(p===1){
    for(let j=-1;j<=1;j++)oval(g,j*13,-31,4,j?7:10,spot,null,0,j*.28)
    oval(g,0,26,29,16,'#fff4da')
  }
  if(p===2)oval(g,-22,-2,20,23,'#cd8655',null,0,.24)
  if(p===4)oval(g,0,21,39,22,'#ffe5bd')
  for(let sign of [-1,1]){
    const a=sign*21
    if(p===3)oval(g,a,0,15,18,spot,null,0,-sign*.43)
    oval(g,sign*36,13,10,6,'#fd9384b0')
    if(p===1)for(let k=0;k<2;k++)line(g,[sign*44,k*8+5,sign*56,k*11+3],spot,3)
    if(expression===1||blink){
      g.beginPath();g.arc(a,4,7,Math.PI,TAU);paint(g,null,ink,4)
    }else{
      oval(g,a,2,6.5,8.5,'#37232a')
      oval(g,a-2,-1,2.4,2.6,'#fff')
    }
    if(expression===-1)line(g,[a-sign*8,-14,a+sign*5,-7],ink,3)
  }
  if(p===5)oval(g,0,13,13,6,'#ff9d3a','#a54b24',2)
  else{
    oval(g,0,9,5,3.5,p===0?'#ec877b':ink)
    if(expression===1){
      dip(g,0,16,10,'#ff8883',ink,3);line(g,[-10,16,10,16],ink,3)
    }else if(expression===-1){
      g.beginPath();g.arc(0,24,7,Math.PI,TAU);paint(g,null,ink,3)
      oval(g,39,-16,4,8,'#7dcce5','#fff',2)
    }else{
      for(let sign of [-1,1])dip(g,sign*5,13,5,null,ink,2.5)
    }
  }
  if(!asChef){
    if(p===0||p===3){
      for(let sign of [-1,1])oval(g,36+sign*9,-31,10,8,'#ef6f68','#964139',2,sign*.42)
      oval(g,36,-31,6,6,'#ffc859','#964139',2)
    }
    if(p===2||p===4){
      oval(g,0,-39,36,13,p===4?'#50ac9b':'#f38754',ink,3)
      oval(g,-9,-33,36,6,p===4?'#268582':'#d35441',ink,3)
      oval(g,0,-52,6,4,'#ffdf84',ink,2)
    }
    if(p===1)star(g,36,-29,11,'#ffd44e','#b57a32')
  }
  g.restore()
}
function cap(g,i){
  const c=grad(g,-79,45,'#fffffc','#fbf2df')
  g.beginPath();g.moveTo(-33,-34);g.lineTo(-35,-47)
  g.bezierCurveTo(-56,-47,-51,-82,-26,-73)
  g.bezierCurveTo(-16,-94,16,-94,24,-73)
  g.bezierCurveTo(51,-83,54,-48,34,-47)
  g.lineTo(32,-34);g.closePath();paint(g,c,ink,3)
  for(let x of [-14,13])line(g,[x,-45,x*1.3,-56],'#dbd0c0',3)
  box(g,-36,-43,72,14,6,color[i],ink,2)
  heart(g,0,-36,7,'#fff0c6')
}

function rawArt(g,id,x,y,r){
  g.save();g.translate(x,y);g.scale(r/44,r/44)
  if(id>=12){special.raw(g,id);g.restore();return}
  switch(id){
    case 0:{
      g.beginPath();g.moveTo(-38,1)
      g.bezierCurveTo(-38,-24,-12,-39,8,-34)
      g.bezierCurveTo(40,-29,46,3,35,15);g.bezierCurveTo(23,27,15,15,2,24)
      g.bezierCurveTo(-20,41,-42,31,-38,1)
      paint(g,'#ffd1ad','#853b32',4)
      g.beginPath();g.moveTo(-31,0);g.bezierCurveTo(-22,-28,21,-42,31,-2)
      g.bezierCurveTo(35,13,10,6,-3,16);g.bezierCurveTo(-26,29,-36,18,-31,0)
      paint(g,grad(g,-28,52,'#ff8064','#d23c46'))
      oval(g,11,-9,10,10,'#fff0cf','#c23c3d',2);oval(g,11,-9,5,5,'#db6357')
      line(g,[-26,0,-16,4,-6,-5],'#ffa992',4)
      break
    }
    case 1:
      poly(g,[-21,0,-42,-17,-37,1,-43,19,-16,11],'#66adc1','#345269',3)
      poly(g,[-11,-14,1,-29,14,-27,23,-13],'#4f8399','#3c536f',3)
      oval(g,6,1,33,22,grad(g,-22,46,'#438cb6','#73d0dd','#fcf3b8'),'#36526a',4)
      for(let j=0;j<3;j++)line(g,[-16+9*j,-10,-12+9*j,0],'#2b88a6',3)
      oval(g,23,-3,6,6,ink);oval(g,21,-5,2,2,'#fff')
      break
    case 2:
      poly(g,[12,16,38,9,31,24,30,38,6,24],'#e7543c','#883223',3)
      g.beginPath();g.arc(0,0,25,.4,5.8);paint(g,null,'#8f3627',26)
      g.beginPath();g.arc(0,0,25,.4,5.8);paint(g,null,'#fd8b5c',20)
      for(let j=0;j<4;j++){const a=1.6+j*.76;line(g,[Math.cos(a)*16,Math.sin(a)*16,Math.cos(a)*32,Math.sin(a)*32],'#ffe4ba',4)}
      oval(g,14,-19,18,12,'#f96d50','#933428',3,.23)
      oval(g,23,-21,4,4,ink)
      break
    case 3:
      g.rotate(-.26)
      box(g,-36,-27,60,69,4,'#79a953',ink,3)
      box(g,-21,-36,59,69,4,'#255d52',ink,3)
      for(let j=0;j<4;j++)line(g,[-12,-27+j*14,26,-23+j*14],'#4f8060',4)
      break
    case 4:
      g.rotate(.65)
      for(let d of [-1,0,1])box(g,d*13-5,-40+d*4,10,78,5,grad(g,-40,78,'#3a803c','#70c558','#fff4c5'),'#478946',2)
      box(g,-22,0,44,9,4,'#f3775e','#bd553f',2)
      break
    case 5:
      oval(g,-12,0,16,38,'#a74167',ink,3,.69)
      oval(g,12,5,17,37,'#c25379',ink,3,.69)
      for(let j=0;j<6;j++)oval(g,-27+j*10,j%2?12:-11,3,2,'#ee9b88')
      break
    case 6:
      box(g,-15,-34,30,21,3,'#f5ffef',ink,3)
      box(g,-20,-39,40,11,4,'#84cfe2',ink,3)
      box(g,-27,-20,54,60,10,'#fffff6',ink,3)
      box(g,-25,-8,50,33,4,'#6cbaca')
      heart(g,0,9,10,'#fffffc')
      break
    case 7:
      g.beginPath();g.moveTo(-30,0);g.bezierCurveTo(-48,-35,33,-50,34,-9)
      g.bezierCurveTo(36,11,9,39,-1,38);g.quadraticCurveTo(-17,30,-30,0)
      paint(g,grad(g,-38,74,'#ff9775','#f43c4d','#ce2541'),'#9d2a32',4)
      for(let j=-1;j<=1;j++)oval(g,j*15,-28,8,17,'#77b950','#438438',2,j*.78)
      for(let j=0;j<8;j++)oval(g,Math.sin(j*5)*19,-11+j*4,2,3,'#ffed9a')
      break
    case 8:
      oval(g,0,3,35,35,grad(g,-26,60,'#c79658','#8c4f32'),ink,3)
      oval(g,0,-6,35,28,'#fff9d8','#88552d',4)
      oval(g,0,-6,22,16,'#ebd19d')
      oval(g,-22,-24,18,7,'#6ba245','#497a42',2,.66)
      break
    case 9:
      oval(g,0,0,26,37,grad(g,-27,50,'#dc4f34','#ffad30','#ffe164'),'#a14a1f',3,.53)
      oval(g,10,-32,17,7,'#64a946','#367d39',2,-.36)
      oval(g,-10,-9,5,10,'#ffea9b',null,0,.42)
      break
    case 10:
      g.rotate(.28)
      box(g,-28,-36,56,73,5,'#6d3525',ink,3)
      for(let j=0;j<6;j++)box(g,-24+j%2*25,-32+Math.floor(j/2)*22,22,20,3,grad(g,-32+Math.floor(j/2)*22,20,'#cd8050','#833924'),ink,2)
      poly(g,[-31,10,31,-2,31,41,-31,41],'#dd4145',ink,3)
      star(g,0,20,12,'#ffe66b')
      break
    case 11:
      dip(g,0,-1,39,'#e4e8c8','#557f75',3)
      oval(g,0,-1,39,16,'#fcecdc','#557f75',3)
      for(let j=0;j<7;j++){
        const a=(j%3-1)*19,b=j<3?-14:0
        oval(g,a,b,9,13,'#ae3653','#672332',2,.52)
        oval(g,a-3,b-5,3,4,'#f19991',null,0,.35)
      }
  }
  g.restore()
}
function item(g,s,k,x,y,r){
  if(k<0)return
  if(s.art){
    const d=r*56/48
    g.drawImage(s.art,index(k)*112,k>=8?112:0,112,112,x-d,y-d,d*2,d*2)
  }else if(k>=8)plateArt(g,recipes(s,k),x,y,r)
  else rawArt(g,recipes(s,k),x,y,r)
  if(k>=4&&k<8)check(g,x+r*.65,y+r*.53,r*.36)
}
function knife(g,x,y,size){
  g.save();g.translate(x,y);g.scale(size/35,size/35);g.rotate(-.86)
  box(g,-34,-12,44,25,5,'#b0d6d7','#546d6c',3)
  line(g,[-30,7,7,7],'#fff',4)
  box(g,8,-11,32,14,6,'#96533b',ink,3)
  oval(g,17,-4,2,2,'#ffd572');oval(g,30,-4,2,2,'#ffd572')
  g.restore()
}
function bucket(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/40,r/40)
  poly(g,[-34,-15,34,-15,24,33,-24,33],grad(g,-10,42,'#6fceed','#4287bc'),'#2e5368',4)
  oval(g,0,-15,34,12,'#d2faff','#355575',4)
  oval(g,0,-13,28,8,'#67cde2')
  g.beginPath();g.arc(0,-8,29,Math.PI,TAU);paint(g,null,'#e5dccd',5)
  heart(g,0,13,11,'#fff')
  g.restore()
}
function fire(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/40,r/40)
  g.beginPath();g.moveTo(-32,-12);g.bezierCurveTo(-43,23,-20,40,2,38)
  g.bezierCurveTo(37,36,46,7,30,-19)
  g.lineTo(18,-3);g.quadraticCurveTo(18,-29,-9,-45)
  g.quadraticCurveTo(-4,-22,-21,0);g.closePath()
  paint(g,grad(g,-39,75,'#fff37a','#ff9735','#ed3637'),'#a5422b',4)
  g.beginPath();g.moveTo(-4,-10);g.bezierCurveTo(-11,8,-22,26,-5,33)
  g.bezierCurveTo(10,41,22,20,12,1);g.lineTo(8,9);g.closePath()
  paint(g,'#fffcc2');g.restore()
}
function crystal(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/40,r/40)
  for(let j=0;j<3;j++){
    g.save();g.rotate((j-1)*.7)
    poly(g,[-17,10,-14,-28,0,-43,14,-28,17,10,0,20],'#95e9ff','#348bc5',3)
    poly(g,[-14,-28,0,-43,0,12],'#dfffff')
    g.restore()
  }
  g.restore()
}

// Stage painting. The windows, floor, shelves and bar are cached independently
// of the moving figures so the same artwork works on smaller phone screens.
const palettes=[
  ['#77cee2','#fff5bb','#e96c50','#f5dcab','#ffecca','#f3b988'],
  ['#46bed8','#ffedb4','#218f93','#b2d9c9','#d5ebd7','#88c6b3'],
  ['#5e7fb6','#c5e3f0','#4f789d','#cbccd0','#e5e1d4','#9eb5c2'],
  ['#383068','#be6190','#b93654','#eeb78c','#ffdaaa','#e49c77'],
  ['#89b7e8','#fff0b3','#bc5727','#f4c87f','#f6de95','#be9258'],
  ['#41888d','#c4e9cb','#587d57','#b9cca7','#d7e2bf','#99b390'],
  ['#d97668','#ffd691','#bc3240','#ffb772','#ffc484','#de8061'],
  ['#93b8ec','#ffd9dd','#c94474','#ffcad0','#ffe4dc','#e5a1aa']
]
function lamp(g,x,y,r,c='#ea5740'){
  g.save();g.translate(x,y);g.scale(r/28,r/28)
  box(g,-14,-34,28,10,4,'#8b3a28',ink,2)
  oval(g,0,0,29,27,grad(g,-27,54,c,'#ffbd64',c),'#922c29',3)
  for(let a of [-18,-9,9,18])oval(g,a*0.3,0,Math.abs(a)*1.15,26,null,'#d9503e',1.5)
  box(g,-16,24,32,8,3,'#793a28',ink,2)
  line(g,[0,32,0,44],'#fcd57b',4)
  poly(g,[0,34,-7,53,7,53],'#e14536')
  g.restore()
}
function plant(g,x,y,r,flower=false){
  g.save();g.translate(x,y);g.scale(r/50,r/50)
  oval(g,2,23,40,10,'#62372c55')
  for(let j=0;j<8;j++){
    g.save();g.rotate((j-3.5)*.36)
    const h=50+16*(j%3)
    oval(g,0,-h*.48,13,h*.5,j%2?'#489859':'#77bc50','#397344',2)
    line(g,[0,-15,0,-h+10],j%2?'#8ac56b':'#b3da78',2)
    g.restore()
  }
  if(flower)for(let j=0;j<3;j++){
    const a=j*27-28,b=-41-(j%2)*18
    for(let u=0;u<6;u++)oval(g,a+9*Math.cos(TAU*u/6),b+9*Math.sin(TAU*u/6),7,7,'#ff886b','#cf6451',1)
    oval(g,a,b,7,7,'#ffc94d')
  }
  poly(g,[-32,-13,32,-13,24,25,-24,25],grad(g,-13,42,'#dc7841','#ad4a32'),ink,3)
  box(g,-37,-19,74,17,5,'#f6a359',ink,3)
  line(g,[-29,-13,20,-13],'#ffcc87',3)
  g.restore()
}
function windowPaint(g,day){
  const [a,b,c]=palettes[day-1]
  g.fillStyle=grad(g,0,226,a,b);g.fillRect(0,0,1280,229)
  if(day===4){
    for(let j=0;j<92;j++)spark(g,j*227%1280,48+j*59%120,2+j%4,'#ffeeb9')
    oval(g,1124,133,37,37,'#ffefaa')
  }else{
    for(let k=0;k<12;k++){
      const x=k*114+30,y=90+k*49%61
      for(let j=0;j<3;j++)oval(g,x+j*21,y-(j%2)*9,26,13,'#fffeed92')
    }
  }
  if(day>=5)scenes.vista(g,day)
  else if(day===2){
    g.fillStyle=grad(g,141,78,'#58d8da','#268fb8','#ffe5a1')
    g.fillRect(0,141,1280,85)
    for(let j=0;j<120;j++)line(g,[j*61%1280,145+j*111%58,j*61%1280+17,145+j*111%58],'#dcfcff99',3)
    for(const x of [111,735,1191]){
      poly(g,[x-24,158,x+29,158,x+16,166,x-14,166],'#b66642')
      poly(g,[x,155,x,104,x-22,155],'#fffbe4','#db9342',2)
      poly(g,[x+6,155,x+6,115,x+23,155],'#ffb151')
    }
  }else if(day===3){
    for(let j=0;j<9;j++){
      const x=j*165-20,y=96+j%3*16
      poly(g,[x-112,226,x,y,x+120,226],'#7a99b4')
      poly(g,[x-65,y+72,x,y,x+48,y+52,x+25,y+45,x+9,y+54,x-9,y+34],'#fbffff')
    }
  }else{
    for(let j=0;j<11;j++){
      const x=j*122,y=156+j*27%38
      oval(g,x,y+42,148,69,day===1?'#91bd75':'#644784')
      box(g,x,y,64,66,5,day===1?'#ffdc98':'#583f71')
      poly(g,[x-6,y+4,x+31,y-24,x+69,y+4],day===1?'#ce7357':'#453358')
      for(let k=0;k<3;k++)box(g,x+9+k*17,y+10,12,18,2,day===1?'#8bc2c7':'#ffd782')
    }
  }
  for(let x of [4,231,510,770,1049,1275]){
    box(g,x-11,0,22,222,3,'#a75b3d','#683a33',4)
    line(g,[x-5,53,x-5,207],'#ffb772',5)
  }
  for(let k=0;k<20;k++){
    const x=k*64
    box(g,x,-30,64,109,21,'#4b243e40')
    box(g,x,-32,64,103,20,k%2?grad(g,-15,91,'#fff7c7','#fff6d4','#f9d893'):grad(g,-12,86,c,c,'#ffaf78',c),'#884532',2)
    box(g,x+11,57,32,5,3,'#ffffff66')
  }
  for(let x of [43,1237])plant(g,x,197,63,day!==3)
  for(let x of [209,1071])plant(g,x,197,40,true)
}
function floorPaint(g,day){
  const pal=palettes[day-1]
  g.fillStyle=pal[5];g.fillRect(0,200,1280,520)
  for(let y=202,n=0;y<666;y+=68,n++){
    for(let k=0;k<14;k++){
      const x=k*93-7,c=pal[3+(n+k)%2]
      box(g,x,y,93,68,5,c,'#925b4436',2)
      line(g,[x+4,y+60,x+4,y+6,x+84,y+6],'#ffffff40',3)
      line(g,[x+9,y+65,x+90,y+65,x+90,y+6],'#8f513924',3)
      if((k+n*3)%4===1){
        oval(g,x+35,y+23,2,2,'#7454392d');oval(g,x+42,y+27,3,1,'#7454392d')
      }
    }
  }
  for(let j=0;j<5;j++){
    const x=41+258*j
    poly(g,[x,221,x+166,221,x+400,623,x+110,623],day===4?'#fff29e12':'#ffffff26')
  }
  for(let i=0;i<2;i++){
    g.save();if(i){g.translate(1280,0);g.scale(-1,1)}
    box(g,-55,187,280,269,26,'#5d334341')
    box(g,-39,194,244,241,19,'#925039',ink,4)
    for(let k=0;k<9;k++){
      box(g,3+k*23,199,22,228,3,k%2?'#b76646':'#ca865b')
      for(let j=0;j<4;j++)box(g,10+k*23,201+51*j,5,28,2,'#f0ac694f')
    }
    box(g,-14,206,69,230,9,grad(g,202,239,'#b86c44','#875335'),'#623c2d',4)
    for(let k=0;k<3;k++){
      const y=223+k*68
      box(g,0,y,47,59,6,'#653f31','#d28a51',3)
      oval(g,21,y+29,15,20,k%2?'#d2c272':'#85b854',ink,2)
      oval(g,16,y+25,5,9,'#ffffab70')
    }
    plant(g,27,477,52,i===0)
    g.restore()
  }
  for(let k=0;k<14;k++){
    const x=k*94-8
    box(g,x,628,94,100,4,k%2?'#b36a46':'#bd754a','#8e4e37',2)
    line(g,[x+14,652,x+14,706],'#89483850',3)
    line(g,[x+57,667,x+57,718],'#ffb56345',5)
  }
  box(g,-5,621,1290,24,6,'#dd975c','#995538',4)
  line(g,[0,626,1280,626],'#ffcf85',5)
  for(const x of [30,230,898,1264])plant(g,x,713,61,true)
}
function serviceBar(g,s){
  const j=stage(s).place
  box(g,223,180,834,72,22,'#6c332349')
  box(g,231,170,818,68,14,'#a85a36',ink,4)
  for(let j=0;j<18;j++){
    const x=240+j*44.6
    box(g,x,199,42,37,5,j%2?'#b7623d':'#d9894c')
    line(g,[x+8,205,x+8,231],'#f1ac64',3)
  }
  box(g,217,171,846,52,12,'#915135',ink,4)
  box(g,217,165,846,49,12,grad(g,166,49,'#fdd490','#eb9a56'),'#84422f',3)
  line(g,[232,171,1048,171],'#fff2b6',4)
  for(const x of [242,508,772,1038])awards.seal(g,j,x,190,17,earned(s,j))
  for(let k=0;k<3;k++){
    const x=fixtures[8+k][0]
    box(g,x-113,173,226,41,12,'#fff1c6','#ca8e5d',2)
    for(let sign of [-1,1])oval(g,x+sign*50,194,40,15,'#fff9ed','#caab92',2)
    box(g,x-26,195,52,38,10,ribbons[j],'#ffd882',3)
    txt(g,String(k+1),x,215,24,'#ffe692')
  }
}
function scenery(g,s){
  g.lineCap='round';g.lineJoin='round'
  windowPaint(g,stage(s).scene)
  floorPaint(g,stage(s).scene)
  serviceBar(g,s)
  for(let k=0;k<4;k++)supply(g,s,k,false)
}
function atlas(s){
  const el=document.createElement('canvas')
  el.width=448;el.height=224
  const g=el.getContext('2d')
  if(!g)return null
  g.lineJoin='round';g.lineCap='round'
  for(let k=0;k<4;k++){
    rawArt(g,recipes(s,k),56+112*k,56,48)
    plateArt(g,recipes(s,k),56+112*k,168,48)
  }
  return el
}
function background(g,s,fx,t){
  const m=fx.mem
  const section=s.day*10+kitchenIndex(s,0)+(s.legacy?1000:0)+(earned(s)?2000:0)
  if((!m.bg||m.day!==section)&&typeof document!=='undefined'){
    const el=document.createElement('canvas')
    el.width=1600;el.height=900
    const bg=el.getContext('2d')
    if(bg){bg.scale(1.25,1.25);scenery(bg,s);m.bg=el;m.day=section;m.art=atlas(s)}
  }
  if(m.bg)g.drawImage(m.bg,0,0,1280,720)
  else scenery(g,s)
  scenes.atmosphere(g,stage(s),t)
  scenes.floor(g,s,t)
  if(stage(s).scene===3){
    g.beginPath()
    for(let k=0;k<77;k++){
      const x=(k*181+241+7*Math.sin(t+k))%1280,y=74+((k*17+t*(22+k%9))%96),r=2+k%2
      g.moveTo(x+r,y);g.arc(x,y,r,0,TAU)
    }
    paint(g,'#ffffffe8')
  }else if(stage(s).scene===4){
    for(let k=0;k<4;k++){
      const x=[127,491,789,1169][k],phase=(t*.43+k*.27)%1,y=129+Math.sin(k*7)*21
      g.save();g.globalAlpha=1-phase*phase
      for(let j=0;j<13;j++){
        const a=j*TAU/13
        line(g,[x+42*phase*Math.cos(a),y+42*phase*Math.sin(a),x+51*phase*Math.cos(a),y+51*phase*Math.sin(a)],j%2?'#ffb874':'#fff07e',3)
      }
      g.restore()
    }
    for(const x of [197,524,756,1083]){
      g.save();g.translate(x,67);g.rotate(Math.cos(t*2+x)*.08);line(g,[0,0,0,30],'#672737',4);lamp(g,0,54,20);g.restore()
    }
  }else for(let k=0;k<3;k++){
    const x=(t*(24+4*k)+k*411)%1300-10,y=108+13*Math.sin(t*2+k)
    line(g,[x-11,y+4*Math.sin(t*5),x,y+4,x+11,y+4*Math.sin(t*5)],'#235772a0',2.5)
  }
}

function dropArt(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/20,r/20)
  g.beginPath();g.moveTo(0,-21);g.bezierCurveTo(-38,20,-3,26,10,16)
  g.quadraticCurveTo(26,5,0,-21);paint(g,'#60cdff','#27567c',3)
  oval(g,-6,6,4,6,'#e6fcff');g.restore()
}
function spatula(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/21,r/21);g.rotate(.5)
  box(g,-4,-3,8,25,4,'#b16a37',ink,2.6)
  box(g,-13,-20,26,22,6,'#c1dce6','#4b4657',2.6)
  for(const d of [-1,0,1])line(g,[d*6,-14,d*6,-5],'#425476',2.4)
  g.restore()
}
function supply(g,s,k,glow){
  const [x,y]=fixture(s,k)
  g.save();g.translate(x,y)
  const c=k<2?0:1
  oval(g,0,39,86,20,'#7b38334f')
  box(g,-78,-40,156,91,16,'#b26d3b',ink,4)
  for(let j=0;j<6;j++)box(g,-70+j*24,3,21,39,4,'#e09350')
  box(g,-82,-47,164,76,15,grad(g,-47,80,'#ffe6ae','#f0a25e'),glow?'#fffb86':ink,glow?6:4)
  box(g,-74,-39,148,59,11,grad(g,-38,64,'#724c38','#c0894f'),'#b4734a',3)
  for(let q of [-1,1]){
    g.save();g.translate(q*38,-8);g.rotate(q*.38)
    rawArt(g,recipes(s,k),0,0,30)
    g.restore()
  }
  rawArt(g,recipes(s,k),0,-11,43)
  box(g,-81,17,162,36,15,glow?'#ffeb7e':light[c],glow?'#b77123':edge[c],3)
  txt(g,name(s,k)+' › '+food[recipes(s,k)],0,35,21,glow?'#804721':edge[c])
  const d=stage(s),mask=1<<k
  let cx=62
  const badge=(draw,c)=>{oval(g,cx,-37,19,19,c,'#8c4c33',2.5);draw(g,cx,-37,14.5);cx-=36}
  if(d.rinse&mask)badge(dropArt,'#dbffff')
  if(needsKnife(s,k))badge(knife,'#fff0a5')
  if(d.turn&mask)badge(spatula,'#ffdf93')
  if(d.dress&mask)badge(scenes.bloom,'#fff3d9')
  g.restore()
}
function cabinet(g,w,c,active){
  oval(g,4,30,w*.61,27,'#67352242')
  box(g,-w/2,-20,w,66,12,grad(g,-11,55,c,'#8a4737'),ink,4)
  box(g,-w/2+7,8,w-14,30,6,c,'#67332d',2)
  for(const d of [-1,1])oval(g,d*(w/2-13),23,3,3,'#ffe7ab')
  box(g,-w/2-6,-44,w+12,63,13,'#9f5137',ink,4)
  box(g,-w/2-7,-54,w+14,66,13,grad(g,-53,65,'#ffdfad','#ffb973'),active?'#fff275':ink,active?6:4)
  line(g,[-w/2+5,-48,w/2-4,-48],'#fff3c3',3)
}
function skillet(g,busy,t){
  oval(g,0,-15,53,24,'#42424b','#632c2b',4)
  if(busy)for(let j=-1;j<=1;j++)fire(g,j*23,-16,13+Math.sin(t*11+j)*3)
  line(g,[-28,-37,-72,-61],ink,17)
  line(g,[-28,-40,-72,-64],'#b7713c',10)
  oval(g,0,-31,53,22,'#625764','#3e3031',4)
  oval(g,0,-39,52,22,'#403947','#a69787',4)
  g.beginPath();g.ellipse(0,-39,45,15,0,.75,2.75);paint(g,null,'#84777a',4)
  if(!busy){
    line(g,[29,-40,36,-41],'#aa9284',3)
    oval(g,-5,-39,16,8,'#89869a77')
  }
}
function mixer(g,busy,t){
  g.save()
  if(busy)g.translate(Math.cos(19*t)*2,0)
  box(g,-38,-43,76,47,12,'#4aafa4','#52524a',4)
  box(g,-26,-29,52,23,10,'#ebffed','#417871',3)
  oval(g,0,-17,7,7,busy?'#ffac4a':'#5daaa3')
  box(g,17,-78,32,38,12,null,'#347878',8)
  box(g,17,-78,32,38,12,null,'#baf1e3',4)
  poly(g,[-34,-88,34,-88,26,-36,-26,-36],grad(g,-88,58,'#fbffef','#acf0e7','#51c0ca'),'#397379',4)
  if(busy){
    poly(g,[-28,-68,28,-61,24,-39,-24,-39],'#ffbda3')
    for(let j=0;j<4;j++)oval(g,16*Math.sin(t*9+j*3),-48-j*7,4,4,'#ffecbe')
  }
  line(g,[-21,-77,-18,-53],'#fff',5)
  box(g,-38,-97,76,16,7,'#3ca9a5','#31575a',3)
  box(g,-15,-105,30,9,3,'#86d5c1','#31575a',3)
  g.restore()
}
function island(g,s,k,t,selected){
  const [x,y]=fixture(s,k),m=k-4,b=s.stoves[m],ok=cooked(s,b),d=s.alarm
  g.save();g.translate(x,y)
  cabinet(g,m===2?129:151,m===2?'#d5884c':color[m],selected)
  let label=m===2?'切配':m===0?'炉灶':'甜品机',c=selected?'#ffe566':cream
  if(m===2){
    if(!stage(s).cut&&!stage(s).dress){
      plant(g,-28,-30,31,true);plant(g,22,-32,27,false)
      label='香草园'
    }else{
      box(g,-54,-45,109,49,7,'#bf7335',ink,3)
      box(g,-54,-50,109,46,7,'#f5bd71','#ab6234',3)
      for(let j=0;j<3;j++)line(g,[-44+j*6,-41+j*11,42-j*5,-41+j*11],'#c1633850',2)
      const chopping=s.p.find(p=>p.work>s.t&&p.wk!=='wash')
      if(chopping)item(g,s,chopping.hand,-17,-34,29)
      if(chopping?.wk==='garnish')scenes.bloom(g,3,-48+Math.sin(t*13)*5,17)
      else knife(g,10,-34+(chopping?Math.sin(t*32)*9:0),39)
      if(stage(s).dress&&!chopping)scenes.bloom(g,-32,-37,14)
      label=chopping?chopping.wk==='garnish'?'装饰中':'切配中':stage(s).dress?'切配装饰':'砧板'
    }
  }else{
    if(m===0)skillet(g,!!b,t)
    else mixer(g,b&&!ok,t)
    if(d?.side===m){
      const a=42+Math.sin(t*10)*4
      if(d.black)star(g,0,-46,a,'#ffcf55',ink)
      else if(m)crystal(g,0,-38,a)
      else fire(g,0,-42,a)
      label=(d.black?'断电 ':m?'除冰 ':'灭火 ')+Math.ceil((d.until-s.t)/30)
      c='#ffe561'
      for(const j of [-1,1])line(g,[j*47,-69,j*57,-84+Math.sin(t*11)*4],'#e2493d',6)
    }else if(b){
      if(ok&&b.turn){
        rawArt(g,recipes(s,b.k),5,-56+Math.sin(t*9)*5,31)
        spatula(g,35,-68,28);label='翻面';c='#ffcb47'
      }else if(ok){
        oval(g,0,-39,54,22,'#fff7d4',ink,3)
        item(g,s,b.k+8,0,-62+Math.sin(t*4)*3,45)
        label='取餐';c='#bdf793'
        for(let j=0;j<4;j++)spark(g,(j%2===0?-1:1)*(43+j*3),-75+j*13,7+Math.sin(t*6+j)*3,'#fffca0')
      }else{
        if(!m)rawArt(g,recipes(s,b.k),3,-51,31)
        const f=clamp((s.t-b.start)/(b.due-b.start),0,1)
        box(g,-57,-5,114,13,6,ink)
        box(g,-54,-2,108*f,7,4,'#8cf49d')
        label=(Math.ceil((b.due-s.t)/3)/10).toFixed(1)+' 秒'
        for(let j=-1;j<=1;j++){
          const a=j*25,h=(m?-108:-84)+Math.sin(t*7+j)*4
          if(!m){
            g.beginPath();g.moveTo(a,h);g.bezierCurveTo(a-14,h-9,a+12,h-19,a,h-33)
            paint(g,null,'#fff8e9db',6)
          }else oval(g,a,h,4+j,4+j,'#dffff7','#fff',2)
        }
      }
    }
  }
  box(g,-55,10,110,34,14,c,'#864831',3)
  txt(g,label,0,28,22,ink)
  g.restore()
}
function utility(g,s,selected){
  const [x,y]=fixtures[7]
  g.save();g.translate(x,y)
  box(g,-87,-31,174,73,12,'#88b5b3',ink,4)
  box(g,-93,-41,186,58,13,grad(g,-40,58,'#fff8cd','#c2ebe8'),selected?'#ffea63':'#405954',4)
  box(g,-70,-33,140,41,12,'#568a93','#425e69',4)
  box(g,-67,-25,134,30,10,'#87cece')
  line(g,[-40,-33,-40,-56,-14,-56,-14,-46],'#38707a',13)
  line(g,[-40,-33,-40,-56,-14,-56,-14,-46],'#bde6df',7)
  if(s.alarm?.black){
    box(g,-26,-49,62,57,9,'#523963',ink,3)
    poly(g,[6,-47,-16,-19,3,-19,-2,4,25,-29,6,-29],'#ffdf45')
  }else if(s.alarm&&s.bucket===-1)bucket(g,10,-24,41)
  else{
    for(let j=0;j<4;j++)oval(g,-27+18*j,-8,6,4,'#d4f8fa')
  }
  box(g,-65,10,130,35,16,s.alarm?'#ffe677':'#d4f3e9','#425f65',3)
  txt(g,s.alarm?.black?'重启灯闸':s.alarm?'取水桶':stage(s).rinse?'冲洗回收':'回收台',0,28,21,'#2d5b67')
  g.restore()
}
function lion(g,x,y,r,t,happy=false){
  g.save();g.translate(x,y);g.scale(r/60,r/60)
  for(let j=0;j<12;j++){
    const a=j*TAU/12+t*.12
    oval(g,Math.cos(a)*51,Math.sin(a)*43,20,19,j%2?'#cd5a24':'#ee8336','#8e3c23',3)
  }
  oval(g,0,0,53,43,'#ffcf70','#9e4624',3)
  for(let d of [-1,1]){
    oval(g,d*42,-28,13,13,'#ffd484','#9d4f32',3)
    oval(g,d*42,-28,7,7,'#e27955')
    oval(g,d*22,-2,6,8,'#492827')
    oval(g,d*22-2,-5,2,2,'#fff')
    line(g,[d*13,-12,d*29,-19],ink,4)
    oval(g,d*12,17,18,14,'#fff0b8')
    oval(g,d*34,12,8,5,'#ee8770')
  }
  poly(g,[-10,7,10,7,0,16],ink)
  if(happy)dip(g,0,20,9,'#f35d55',ink,3)
  else line(g,[-7,21,0,18,7,21],ink,3)
  poly(g,[-28,-30,-35,-57,-13,-46,0,-69,13,-46,35,-57,28,-30],grad(g,-63,36,'#fff5a2','#f6a72b'),'#975016',3)
  box(g,-31,-36,62,10,4,'#ffe36b','#995227',3)
  oval(g,0,-43,7,8,'#e94850','#fff5b4',3)
  g.restore()
}
function customers(g,s,t){
  if(s.boss){
    for(let lane of [0,1,2]){
      if(lane===s.orders[0].lane)continue
      const x=fixtures[lane+8][0]
      face(g,x,147,41,lane===0?3:0,1,t+lane)
      for(let d of [-1,1])spark(g,x+d*62,139,9+Math.sin(t*5*lane)*2,'#fff394')
    }
  }
  for(const o of s.orders){
    const x=fixtures[o.lane+8][0],happy=o.end>0,late=o.end<0||!o.end&&o.due-s.t<225
    const h=o.end?clamp(1-(Math.abs(o.end)-s.t)/12,0,1):clamp(1-(s.t-o.start)/10,0,1)
    const y=143+Math.sin(t*3+o.pet)*2+(s.t>10?h*20:0)
    g.save()
    if(s.t>10)g.globalAlpha=1-h
    if(s.boss&&stage(s).pet===6)lion(g,x,y,49,t,happy)
    else face(g,x,y,48,o.pet,happy?1:late?-1:0,t+o.pet*.72)
    for(let d of [-1,1]){
      oval(g,x+d*40,173,12,8,s.boss?'#ffd572':fur[o.pet],ink,2)
      if(happy)heart(g,x+63*d,116+Math.sin(t*8)*5,12,'#f85a5a')
      else if(late)line(g,[x+d*57,144,x+d*69,132],'#ea4534',5)
    }
    for(let r=0;r<2;r++)if(o.bits&(1<<r)&&(o.single<0||r===o.single)){
      const q=x+(r?49:-49)
      item(g,s,o.r[r]+8,q,184,24)
      check(g,q+22,197,11)
    }
    g.restore()
  }
}

function interpolated(s,fx){
  const m=fx.mem
  if(!m.loc||fx.reduceMotion||isDraft(s)||wait(s))m.loc=s.p.map(p=>({x:p.x,y:p.y}))
  return s.p.map((p,i)=>{
    const own=fx.seat===i,pos=m.loc[i],old=fx.prev?.p?.[i]
    let x=p.x,y=p.y
    if(old&&!own&&Math.hypot(old.x-x,old.y-y)<95){
      x=old.x+(x-old.x)*fx.alpha;y=old.y+(y-old.y)*fx.alpha
    }
    if(own&&!fx.reduceMotion&&m.stick&&p.work<=s.t&&movable(s)){
      const lead=clamp((fx.age||0)+(fx.rtt||.05)*.5,0,.095)
      const prediction={x,y}
      place(prediction,x+lead*pace(s,p)*.3*m.stick.dx,y+lead*pace(s,p)*.3*m.stick.dy)
      x=prediction.x;y=prediction.y
    }
    const fraction=fx.reduceMotion||span(pos,{x,y})>120?1:clamp(fx.dt*(own?26:22),.18,1)
    pos.x+=(x-pos.x)*fraction;pos.y+=(y-pos.y)*fraction
    return {...p,i,x:pos.x,y:pos.y}
  })
}
function chefArt(g,s,p,t,seat){
  const i=p.i,me=seat===i,cat=!i,pet=cat?1:0
  const moving=p.mx||p.my,dash=p.dash>s.t,working=p.work>s.t
  const bob=moving&&!working?Math.sin(t*17+i)*4:Math.sin(t*4+i)*1.7
  const step=moving&&!working?Math.sin(t*18+i)*9:0,tip=working?Math.sin(t*21)*.1:moving?.055:0
  const gift=s.fx.find(e=>e[2]==='coin'&&s.t-e[1]<19)
  const hop=gift&&t?Math.sin((s.t-gift[1])*Math.PI/19)*6:0
  const flying=t&&s.fx.some(e=>e[2]==='pass'&&s.t-e[1]<12)
  const dir=p.face
  g.save();g.translate(p.x,p.y)
  if((i?s.chill:s.fire)>s.t){
    const c=i?'#8ae6f9':'#ffb452'
    oval(g,1,-22,48,39,c+'55')
    for(let j=0;j<5;j++){
      const a=j*1.32+t*4
      const x=51*Math.sin(a),y=-20+13*Math.cos(a)-((t*40+j*11)%55)
      if(i)spark(g,x,y,8,'#a3effa')
      else oval(g,x,y,4,7,'#ffab3a','#ffec90',2,j*.5)
    }
  }
  if(dash){
    for(let j=0;j<3;j++)line(g,[-dir*(30+j*8),-34+j*12,-dir*(80+j%2*28),-34+j*12],'#fffddcce',6)
  }
  oval(g,0,1,42,15,'#672e335c')
  oval(g,0,1,43,15,color[i]+'55',me?'#fffcbb':color[i],me?5:3)
  oval(g,0,-1,38,12,null,color[i],3)
  g.save();g.scale(dir,1)
  if(cat){
    g.beginPath();g.moveTo(-15,-23);g.quadraticCurveTo(-46,-12,-39,-39+step)
    paint(g,null,ink,14);paint(g,null,'#ee9f4c',9)
  }else oval(g,-28,-21,13,12,'#fff6e7',ink,3)
  for(let d of [-1,1]){
    oval(g,d*13+step*d,-7+Math.min(0,step*d),12,8,'#612f2c',ink,3)
    oval(g,d*13+step*d,-9+Math.min(0,step*d),10,5,'#bf6643')
  }
  g.translate(0,bob-(dash?6:0)-hop);g.rotate(tip)
  box(g,-26,-51,52,42,14,'#fffbe8',ink,3)
  box(g,-18,-41,38,31,7,color[i],edge[i],3)
  line(g,[-17,-24,18,-24],light[i],2)
  heart(g,2,-25,7,'#fff3b8')
  oval(g,-24,-30-step,10,11,fur[pet],ink,3)
  oval(g,26,-31+step,10,11,fur[pet],ink,3)
  face(g,1,-61,35,pet,working||gift?1:0,t+2*i,true)
  g.save();g.translate(1,-61);g.scale(.68,.68);cap(g,i);g.restore()
  if(working){
    const draw=p.wk==='garnish'?scenes.bloom:p.wk==='wash'?dropArt:knife
    draw(g,32,-25+Math.sin(t*34)*9,21)
  }
  g.restore()
  const carry=s.bucket===i?12:p.hand
  if(carry>=0&&(!flying||carry===12)){
    const x=dir*43,y=-45+bob*.65-hop
    oval(g,x,y+19,28,9,'#fff4da',ink,3)
    oval(g,x,y+16,27,7,'#fff',edge[i],2)
    if(carry===12)bucket(g,x,y-7,26)
    else item(g,s,carry,x,y-8,31)
    if(p.stamp)star(g,x-18,y-25,10,'#fff34f','#bd7725')
    if(carry!==12&&(p.prep&2))scenes.bloom(g,x+16,y-22,11)
  }
  const label=me?'我':'队友'
  const y=-90,w=me?47:70
  const tag=p.x<316?1:p.x>964?-1:me?-dir:(i?1:-1)
  const tx=tag*(me?58:69)
  box(g,tx-w/2,y-16,w,32,14,edge[i],'#fffbdb',2.5)
  txt(g,label,tx,y,21,'#fffef0')
  g.restore()
}
function pointer(g,s,p,k,t){
  if(k<0)return
  const [x,y]=fixture(s,k),ok=near(s,p,k)
  const [cx,cy]=k<4?[x,y-54]:k<7?[x,y-(s.stoves[k-4]?99:71)]:k===7?[x,y-57]:k===11?[x,y-76]:[x,y+46]
  g.save();g.translate(cx,cy+Math.sin(t*5)*4)
  if(k>=8&&k<=10)g.rotate(Math.PI)
  const tone=ok?'#affe6c':'#ffe244'
  poly(g,[-21,-16,-10,-16,-10,-31,10,-31,10,-16,21,-16,0,7],tone,'#783e24',4)
  line(g,[-6,-26,6,-26],'#fffce5',3)
  g.restore()
}
function trail(g,s,p,k,t){
  if(k<0||near(s,p,k))return
  const goal=waypoint(s,p,k),angle=Math.atan2(goal.y-p.y,goal.x-p.x)
  const d=span(p,goal)
  g.save();g.translate(p.x,p.y);g.rotate(angle)
  for(let n=53+(t*25)%26;n<d-12;n+=26){
    line(g,[n-5,-6,n+2,0,n-5,6],'#b1612970',7)
    line(g,[n-5,-7,n+2,-1,n-5,5],'#fff5af',5)
  }
  g.restore()
}
function juice(g,s,fx,pp){
  const m=fx.mem
  if(m.sequence!==s.seq){
    const local=s.fx.filter(e=>e[0]>(m.sequence??s.seq))
    m.sequence=s.seq
    const e=local.find(e=>e[2]==='duet'||e[2]==='seal')||local.find(e=>e[2]==='coin'||e[2]==='alarm'||e[2]==='repair')||local.find(e=>e[3]===fx.seat)
    if(e){
      const sound={take:'select',cook:'pop',chop:'hit',repair:'good',serve:'coin',pass:'dash',
        alarm:'bell',coin:'good',spill:'bad',late:'bad',bucket:'select',drop:'pop',garnish:'good',
        wash:'pop',flip:'bounce',imp:'bell',shoo:'good',stolen:'bad',feast:'bell',tool:'good',swap:'select',seal:'bell',duet:'bell'}[e[2]]
      if(sound)fx.sound(sound)
      if(e[2]==='coin'||e[2]==='repair')fx.buzz(19)
      if(e[2]==='seal'||e[2]==='duet')fx.buzz(35)
    }
  }
  for(const [id,tick,type,i,k,v] of s.fx){
    const f=(s.t-tick+fx.alpha)/30
    if(f>=1)continue
    const p=pp[i]
    g.save();g.globalAlpha=1-f*f
    if(type==='coin'||type==='repair'){
      const x=type==='coin'?fixtures[k+8][0]:fixture(s,k)[0],y=(type==='coin'?205:394)-f*72
      box(g,x-81,y-19,162,39,18,'#885121','#ffe761',3)
      txt(g,(type==='coin'?'每人小费':'救场')+' +'+v,x,y,22,'#fff3a6')
      if(!fx.reduceMotion)awards.flurry(g,stage(s).place,x,y,f)
    }else if(type==='seal'){
      const r=34+(fx.reduceMotion?0:10*Math.sin(f*Math.PI)),y=552
      box(g,429,y-31,422,62,24,ribbons[v],'#fff3af',4)
      awards.seal(g,v,459,y,r)
      txt(g,requests[v][3]+'章 · 委托达成，每人 +120',662,y,23,cream)
    }else if(type==='duet'){
      const y=598
      box(g,393,y-24,494,48,24,'#862f58','#ffdf66',4)
      txt(g,'双厨合技 · 庆典 +'+v+' 秒，小费翻倍',640,y,24,'#fff7c9')
      if(!fx.reduceMotion)for(let j=0;j<14;j++){
        const side=j%2?1:-1,x=640+side*(215+97*f)+j%3*9
        spark(g,x,y-48*Math.sin(f*4+j),11,j%2?'#ffee70':'#b5fff9')
      }
    }else if(type==='late'||type==='spill'||type==='stolen'){
      const x=type==='late'?fixtures[k+8][0]:fixture(s,k)[0],y=(type==='late'?195:409)-f*48
      box(g,x-67,y-20,134,40,18,'#b53530','#ffebae',3)
      txt(g,type==='late'?'客人离开':type==='spill'?'餐品损坏':'面团偷吃',x,y,22,cream)
    }else if(type==='shoo'||type==='tool'||type==='feast'||type==='swap'){
      const text=type==='shoo'?'驱赶 +18':type==='tool'?i?'茶铃 · 加时':'烈火 · 加速':type==='swap'?'食材架换位':'庆典 · 小费翻倍'
      const x=type==='shoo'||type==='tool'?p.x:640,y=(type==='shoo'||type==='tool'?p.y-107:327)-32*f
      box(g,x-104,y-20,208,40,17,type==='tool'&&i?'#087d81':'#a04b20','#ffe280',3)
      txt(g,text,x,y,23,'#fff6c6')
      if(!fx.reduceMotion)for(let j=0;j<12;j++){
        const a=j*TAU/12+f,r=45+66*f
        star(g,x+Math.cos(a)*1.2*r,y+Math.sin(a)*r,10-4*f,'#fff197','#de8124')
      }
    }else if(type==='relay'){
      const y=p.y-127-f*68
      box(g,p.x-68,y-17,136,34,16,'#814489','#fee9a8',3)
      txt(g,'接力 +'+v,p.x,y,21,'#fff0a6')
    }else if(type==='serve'&&f>=.47){
      const x=p.x+(i?45:-45),y=p.y-58-(f-.47)*76
      box(g,x-29,y-16,58,33,16,'#855124','#ffdda4',2)
      txt(g,'+'+(10+5*s.perks[9]),x,y,21,'#fff297')
    }else if(!fx.reduceMotion&&f<.47){
      const u=f/.47
      if(type==='pass'){
        const q=pp[1-i]
        item(g,s,v,p.x+(q.x-p.x)*u,p.y+(q.y-p.y)*u-55-Math.sin(Math.PI*u)*118,36)
        if(k>=0)item(g,s,k,q.x+(p.x-q.x)*u,q.y+(p.y-q.y)*u-47-Math.sin(Math.PI*u)*54,36)
      }else if(type==='serve'||type==='cook'){
        const [x,y]=fixture(s,k)
        item(g,s,v,p.x+(x-p.x)*u,p.y+(y-p.y)*u-41-Math.sin(Math.PI*u)*52,31)
      }else if(type==='take'){
        for(let j=0;j<5;j++){
          const a=j*TAU/5,r=29+u*27
          spark(g,p.x+Math.cos(a)*r,p.y-48+Math.sin(a)*r,9*(1-u),'#fff295')
        }
      }
    }
    g.restore()
  }
}

function chip(g,x,y,w,h,fill,outline=ink){
  box(g,x,y+5,w,h,18,'#5c2b2d88')
  box(g,x,y,w,h,18,fill,outline,3)
}
function ticket(g,s,o,t){
  const x=fixtures[o.lane+8][0]
  g.save();g.translate(x,5)
  const low=o.due-s.t<225
  chip(g,-121,0,242,87,grad(g,0,90,'#fffef1','#ffedca'),low?'#e44b37':'#964c32')
  if(o.end){
    if(o.end>0){
      check(g,-71,44,22)
      txt(g,'已送达',23,43,26,'#277f62')
    }else txt(g,'下一位',0,44,25,'#a45436')
    g.restore();return
  }
  const c=o.rush?'#d74831':o.single>=0?'#548157':'#a05835'
  box(g,-113,9,41,56,14,c)
  txt(g,o.rush?'急':o.single>=0?'单':String(o.lane+1),-92,37,25,'#fff4be')
  for(let i=0;i<2;i++){
    if(o.single>=0&&o.single!==i)continue
    const xx=o.single>=0?23:i?67:-22
    const k=o.r[i],ok=!!(o.bits&(1<<i))
    box(g,xx-39,6,78,64,11,i?'#dbf4e7':'#ffe5c6',i?'#3f9d8c':'#dc7756',2)
    g.save();if(ok)g.globalAlpha=.39
    item(g,s,k+8,xx,26,21)
    txt(g,food[recipes(s,k)],xx,57,20,edge[i])
    g.restore()
    if(ok)check(g,xx,35,20)
    else if(o.first===i&&!o.bits){
      oval(g,xx-26,18,15,15,'#e5472e','#fff8c0',2);txt(g,'先',xx-26,18,20,cream)
    }
  }
  const f=clamp((o.due-s.t)/(o.due-o.start),0,1)
  box(g,-108,75,216,7,4,'#d9b98d')
  box(g,-108,75,216*f,7,4,low?'#e05140':o.rush?'#eb9f32':'#47a787')
  g.restore()
}
function header(g,s,t){
  const seconds=Math.ceil((s.deadline-s.t)/30),clock=Math.max(0,seconds)
  const d=stage(s)
  chip(g,100,7,141,82,'#fff0c8')
  txt(g,d.name,170,30,23,'#985332')
  txt(g,Math.floor(clock/60)+':'+String(clock%60).padStart(2,'0'),170,61,29,clock<=16?'#c73230':ink)
  box(g,109,95,122,32,14,'#753729ed','#ffe69c',2)
  txt(g,'第 '+s.day+' 天',170,111,20,'#fff0c8')
  const [target,count,,mark]=requests[d.place],unlocked=earned(s)
  box(g,100,132,141,36,16,ribbons[d.place],'#fff0bc',2)
  awards.seal(g,d.place,117,150,19,unlocked)
  txt(g,unlocked?mark+'章':target+' '+s.errand+'/'+count,185,150,20,cream)
  chip(g,1039,7,141,82,'#fff0c8')
  txt(g,'送 '+s.today+' / '+stage(s).n,1109,30,23,ink)
  star(g,1071,62,13,'#ffc52f','#ab631e')
  txt(g,s.points[0]+s.points[1],1126,62,23,'#a15126')
  const active=bonusTime(s)
  box(g,1049,95,121,32,14,active?'#c04326':'#79352e','#ffe69c',2)
  txt(g,active?'庆典 '+Math.ceil((s.fever-s.t)/30)+' 秒':'庆典 '+s.meter+'%',1109,111,19,active?'#fff486':'#ffe7b2')
  for(const o of s.orders)ticket(g,s,o,t)
  if(s.boss){
    const [x,y]=[0,1,2].filter(j=>j!==s.orders[0].lane).map(j=>fixtures[j+8][0])
    chip(g,x-113,9,226,76,'#713451','#ffcc77')
    txt(g,d.host+'品鉴',x,31,25,'#ffe394')
    for(let k=0;k<d.vip;k++)star(g,x+(k-(d.vip-1)*.5)*34,62,14,k<course(s)-1?'#ffe462':'#99516d','#fff0b8')
    chip(g,y-113,9,226,76,'#713451','#ffcc77')
    txt(g,'第 '+Math.min(course(s),d.vip)+' 道',y,31,24,'#fff8d9')
    txt(g,trade(s)?'先互换 · 再上菜':'一热一甜',y,62,21,'#ffe38b')
  }
}
const taskName=(s,k)=>k<4?raw[recipes(s,k)]:k===4?'炉灶':k===5?'甜品机':k===6?'砧板':k===7?'水池':(k-7)+' 号客人'
function actText(s,i,k){
  const op=operation(s,i,k)
  return {take:'拿取',chop:'切配',cook:k===4?'下锅':'制作',collect:'取餐',serve:'上菜',drop:'回收',
    repair:'抢修',bucket:'取水',flip:'翻面',garnish:'装饰',wash:'冲洗',shoo:'驱赶',reset:'开灯'}[op]||'操作'
}
function instruction(s,i,k,a){
  const p=s.p[i],h=p.hand
  if(p.work>s.t)return p.wk==='garnish'?'装饰中，马上就能上菜':p.wk==='wash'?'冲洗中，留意下个金箭头':'切配中，准备送去'+(side(h)?'甜品机':'炉灶')
  if(k===-2){
    if(canTrade(s,i))return '两份都好啦，按互换'
    return '等队友拿成品，互换后再上菜'
  }
  if(k<0)return '等队友上菜，留意新订单'
  if(k===11)return a===11?'按「驱赶」阻止面团精偷吃':'冲向面团精！靠近驱赶或冲刺撞散'
  if(shouldRescue(s,i)){
    const sec=Math.ceil((s.alarm.until-s.t)/30)
    if(s.alarm.black)return '断电！到水池按开灯，或摇茶铃 '+sec+'秒'
    return (s.bucket===i?'带水桶去'+taskName(s,k)+'抢修':'机器报警！先到下方取水桶')+' '+sec+'秒'
  }
  if(a>=0&&a<4)return '按「拿取」拿'+name(s,a)+'，做'+food[recipes(s,a)]
  if(a===k){
    const label=actText(s,i,a)
    if(a>=8)return '按「上菜」送给 '+(a-7)+' 号客人'
    if(a===7)return label==='冲洗'?'按「冲洗」洗净'+name(s,h):label==='取水'?'取水桶去抢修':'手上的菜暂时没人要，按回收'
    if(label==='翻面')return '按「翻面」，让两面都煎香'
    if(label==='装饰')return '按「装饰」，给成品添上花朵'
    return '按「'+label+'」'+(a===6?'处理'+name(s,h):'使用'+taskName(s,a))
  }
  if(k>=8){
    const o=s.orders.find(o=>o.lane===k-8)
    if(o&&!firstSide(o,h))return '这桌要先上'+(o.first?'甜点':'热菜')+'，请等队友送达'
    return '把'+name(s,h)+'送给 '+(k-7)+' 号客人'
  }
  if(k===6)return dress(s,p)?'到砧板装饰'+name(s,h)+'，再上菜':'去砧板，先切配'+name(s,h)
  if(k===7)return rinse(s,p)?'水滴食材要先去下方水池冲洗':'多做的餐品，可以在下方回收'
  if(k<4)return '跟金箭头走，取'+name(s,k)+'做'+food[recipes(s,k)]
  if(s.stoves[k-4]){
    if(near(s,p,k))return '等进度条满，按「取餐」'
    return '到'+taskName(s,k)+'取成品'
  }
  return '带'+name(s,h)+'去'+taskName(s,k)
}
function guide(g,s,fx,k,a){
  const i=fx.seat,p=s.p[i],m=fx.mem
  let label=instruction(s,i,k,a)
  const note=m.note?.till>fx.now
  if(!note&&synergy(s,i)>0&&!shouldRescue(s,i))label='趁现在按「合技」，小费翻倍！'
  if(note)label=m.note.label
  const duty=shouldRescue(s,i),c=note||duty?'#9b372b':edge[i]
  box(g,272,651,627,61,25,'#6532259c')
  box(g,272,645,627,61,25,c,'#ffe3a2',3)
  oval(g,308,675,24,24,'#fff8e2')
  if(s.bucket===i)bucket(g,308,674,22)
  else if(p.hand>=0)item(g,s,p.hand,308,674,23)
  else face(g,308,675,19,i?0:1,0,0,true)
  txt(g,label,560,676,label.length>17?21:23,'#fff9df')
  box(g,788,655,101,41,18,'#fff5cd')
  txt(g,s.combo>1?'连送 ×'+s.combo:(i?'冷厨':'热厨'),839,676,21,edge[i])
  if(s.combo>1)box(g,801,688,74*clamp((s.chain-s.t)/chainSpan(s),0,1),4,2,'#f89246')
}
function thumb(g,fx){
  const m=fx.mem,b=m.stick||joy,active=!!m.stick
  const c=color[fx.seat]
  g.save();g.translate(b.x,b.y)
  oval(g,0,10,103,103,'#4627224f')
  oval(g,0,0,104,104,'#47282ac2','#ffe8b8',5)
  oval(g,0,0,95,95,'#fffbec2e','#f1c488',3)
  for(let k=0;k<4;k++){
    g.rotate(Math.PI/2)
    poly(g,[-12,-69,0,-83,12,-69],'#fff0c5')
  }
  const x=(b.dx||0)*.55,y=(b.dy||0)*.55
  g.translate(x,y)
  oval(g,0,6,51,51,edge[fx.seat],ink,4)
  oval(g,0,-2,51,51,grad(g,-53,107,light[fx.seat],c,c),'#fff5d9',4)
  oval(g,0,-4,39,39,null,'#ffffff89',3)
  if(!active)txt(g,'移动',0,-3,23,'#fff')
  else oval(g,0,-4,20,20,'#fff7dd99')
  g.restore()
}
function glove(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/38,r/38);g.rotate(.2)
  g.beginPath();g.moveTo(-23,20);g.quadraticCurveTo(-32,12,-39,-3)
  g.bezierCurveTo(-45,-15,-34,-21,-24,-10);g.lineTo(-19,-5);g.lineTo(-19,-24)
  g.bezierCurveTo(-19,-49,24,-49,26,-24);g.quadraticCurveTo(32,13,18,20)
  g.closePath();paint(g,'#fff7d8','#723925',4)
  heart(g,3,-9,13,'#f67346')
  box(g,-24,15,47,17,6,'#ffce64','#733d21',4)
  g.restore()
}
function actionPad(g,s,fx,k){
  const i=fx.seat,p=s.p[i],m=fx.mem
  const link=synergy(s,i)
  for(const [key,[x,y,r]] of Object.entries(buttons)){
    if(key==='tool'&&s.day<2)continue
    const down=m.pressed?.key===key&&fx.now-m.pressed.time<.14
    const act=key==='action',dash=key==='dash',tool=key==='tool'
    const enabled=act?k>=0:dash?p.cd<=s.t:tool?p.tool<=s.t:canTrade(s,i)
    const colors=enabled?act?['#ffeb8d','#ff8f35','#d54f23']:dash?['#fff394','#f6b638','#dd7426']:
      tool?i?['#bfffff','#35bec5','#267494']:['#ffc077','#ee5a3e','#b42524']:['#d5baff','#a679dc','#6c409e']:
      act?['#edb47a','#b77652','#9a5643']:['#b59b92','#896f6e','#715354']
    g.save();g.translate(x,y+(down?7:0))
    if(tool&&link>0){
      const flash=fx.reduceMotion?1:Math.sin(fx.now*8)
      oval(g,0,4,r+10+flash*3,r+10+flash*3,'#ffdf5c','#fffbd2',4)
      for(let j=0;j<5;j++){
        const a=j*TAU/5+flash
        spark(g,58*Math.cos(a),58*Math.sin(a),9,'#fffdec')
      }
    }
    oval(g,0,8,r,r,'#6c342d',ink,4)
    oval(g,0,0,r,r,grad(g,-r,2*r,...colors),'#fff1c0',5)
    oval(g,0,-2,r-9,r-9,null,'#ffffff7a',3)
    if(act){
      glove(g,0,-24,40)
      txt(g,actText(s,i,k),0,34,32,'#fffaf0')
    }else if(dash){
      poly(g,[2,-46,-20,-13,-3,-13,-8,8,21,-26,5,-26,14,-46],'#fff9c1','#a35524',3)
      txt(g,enabled?'冲刺':((p.cd-s.t)/30).toFixed(1),0,25,23,'#fff')
      if(!enabled){
        g.beginPath();g.arc(0,0,r-3,-Math.PI/2,-Math.PI/2+TAU*(p.cd-s.t)/dashTime(s))
        paint(g,null,'#ffe054',6)
      }
    }else if(tool){
      if(i){
        oval(g,0,2,6,6,'#fbe779',ink,2)
        g.beginPath();g.moveTo(-20,0);g.bezierCurveTo(-12,-6,-18,-30,0,-30)
        g.bezierCurveTo(18,-30,12,-6,20,0);g.closePath()
        paint(g,'#ffe787',ink,2.5)
        line(g,[-16,-5,16,-5],'#e88b31',3)
        oval(g,0,-30,4,4,'#fff3aa',ink,2)
      }else fire(g,0,-13,20)
      txt(g,link?'合技'+Math.ceil(link/30):enabled?i?'茶铃':'烈火':Math.ceil((p.tool-s.t)/30)+'秒',0,20,20,'#fff')
      if(!enabled){
        g.beginPath();g.arc(0,0,r-3,-Math.PI/2,-Math.PI/2+TAU*(p.tool-s.t)/toolTime(s))
        paint(g,null,i?'#acfefe':'#ffbf6e',5)
      }
    }else{
      for(let k=0;k<2;k++){
        g.save();g.translate(0,-15);g.rotate(k*Math.PI)
        line(g,[-19,-7,19,-7,11,-15],'#fff6ce',6)
        g.restore()
      }
      txt(g,trade(s)||s.p[1-i].hand>=8&&p.hand>=8?'互换':'递菜',0,20,21,'#fff')
    }
    g.restore()
  }
}

function upgradeIcon(g,id,x,y,r){
  g.save();g.translate(x,y);g.scale(r/48,r/48)
  if(id===0){
    poly(g,[-34,-26,9,-38,9,-10,18,3,39,10,44,28,-43,28,-35,7],
      grad(g,-26,56,'#ffda74','#f07b46','#dd4639'),ink,4)
    box(g,-45,21,91,14,6,'#fff6db',ink,3)
    for(let k=0;k<3;k++)line(g,[-6+k*8,-9+k*8,6+k*9,-17+k*9],'#fff2bc',5)
    for(let k=0;k<3;k++)line(g,[-56,4-k*10,-42,4-k*10],'#ffa83f',4)
  }else if(id===1)fire(g,0,0,48)
  else if(id===2)plant(g,0,20,43,true)
  else{
    poly(g,[-30,-34,30,-34,7,1,30,36,-30,36,-7,1],'#c7f3ff','#774a27',4)
    poly(g,[-21,-25,21,-25,0,0],'#ffa934')
    poly(g,[-24,31,24,31,2,11],'#ffb03f')
    line(g,[0,0,0,14],'#ffae39',4)
    for(const y of [-37,37])box(g,-38,y-7,76,14,5,'#f49b45',ink,4)
  }
  g.restore()
}
const art={paint,oval,line,poly,txt,box,star,spark,grad,chip,face,lion,cap,plateArt,rawArt,
  knife,glove,heart,check,upgradeIcon,cardX,awards}
const intermission=journeyArt({...art,journal:journalArt(art)})
function draw(g,s,fx){
  const t=fx.reduceMotion?0:fx.now,i=fx.seat,p=s.p[i],m=fx.mem
  m.environment='kitchen:'+stage(s).place+':'+(isDraft(s)||wait(s)?'quiet':'explore')
  g.lineJoin='round';g.lineCap='round'
  if(!movable(s)){m.stick=null;m.pending=null}
  const pp=interpolated(s,fx),goal=job(s,i),focus=aim(s,i)
  background(g,s,fx,t)
  if(m.art)s={...s,art:m.art}
  customers(g,s,t)
  if(goal>=0&&goal<4){
    const [x,y]=fixture(s,goal)
    box(g,x-84,y-48,168,102,16,null,'#fffb86',5)
  }
  trail(g,s,p,goal,t)
  for(const a of pp.filter(p=>p.y<411).sort((a,b)=>a.y-b.y))chefArt(g,s,a,t,i)
  for(let k=4;k<7;k++)island(g,s,k,t,goal===k)
  for(const a of pp.filter(p=>p.y>=411).sort((a,b)=>a.y-b.y))chefArt(g,s,a,t,i)
  utility(g,s,goal===7)
  scenes.bandit(g,s,t)
  scenes.switches(g,s,t)
  pointer(g,s,p,goal,t)
  juice(g,s,fx,pp)
  header(g,s,t)
  if(isDraft(s)||wait(s)){intermission(g,s,fx,t);return}
  thumb(g,fx)
  actionPad(g,s,fx,focus)
  guide(g,s,fx,goal,focus)
}
export default {
  id:'kitchen',name:'协作送餐',genre:'经营',coop:true,landscape:true,accent:'#f07a53',
  duration:'30–60 分钟',tagline:'双厨开餐车，巡游八家风味小店',
  rules:[
    '跟随金箭头备餐。左手移动，右手操作、冲刺、递菜。每站三天，抵达新站前可存档收工。',
    '金边食材看图标，水滴先洗、刀先切、锅铲要翻面、花朵在成品上装饰。按餐牌要求上菜。',
    '第二天解锁绝技。热厨加速加工，冷厨延长耐心并抢修。五秒内接连发动，触发双厨庆典。',
    '庆典小费翻倍。贵宾席按提示互换再上菜。休息时升级全队，手账收录菜谱和店长委托。'
  ],
  hint:'左手移动，右手操作。跟着金箭头备餐上菜。',
  create,input,step,view,bot,touch,pulse,draw,save,saveLabel,restore
}

