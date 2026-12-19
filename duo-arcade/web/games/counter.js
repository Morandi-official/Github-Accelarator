// 森林小店 — two counters sharing a ticket rail. All rule times are 30 Hz ticks.
const limit=30*125, target=24, goal=[6,14,target], shifts=['早市','午市','晚市']
const menu=[['汉堡','烤鱼','披萨','蛋包饭'],['奶茶','草莓杯','柠檬水','抹茶冰']]
const itemName=(s,i,k)=>menu[i][k]
const serveable=(s,j)=>j&&s.tick>=j.ready
const boost=['翻锅','摇匀'], role=['热厨','冷饮'], extra=['加酱','加冰']
const front=[127,360,593], chef=[126,594]
const color=['#e96549','#178c87'], edge=['#a33b2b','#12635e'], light=['#ffdec5','#cbf4e4']
const ink='#57322c', oatmeal='#fff4d9', TAU=Math.PI*2
const clamp=(x,a,b)=>x<a?a:x>b?b:x
const stage=s=>s.served>=14?2:s.served>=6?1:0
const slots=s=>stage(s)?4:3
const active=o=>o.end===0
const need=(s,i,k)=>s.orders.some(o=>active(o)&&!o.done[i]&&o.dish[i]===k)
const canBoost=(s,j)=>j&&!j.flip&&s.tick>=j.start+22&&s.tick<j.ready-3
function roll(s,max){
  s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0
  return Math.floor(s.seed*max/4294967296)
}
function order(s,lane){
  const st=stage(s), id=++s.next, first=id<=3
  const fast=st===2&&id%3===1
  let garnish=st===0?0:st===2&&id%3===0?3:st===2||id%3!==0?1+roll(s,2):0
  const patience=(first?22+lane*4:fast?12:[22,19,17][st])*30
  const dish=[0,1].map(i=>{
    // Keep each item unique in the active queue, including newly unlocked recipes.
    let k=st===1&&s.served===6?3:roll(s,slots(s))
    for(let a=0;a<slots(s);a++){
      if(!s.orders.some(o=>active(o)&&o.dish[i]===k))break
      k=(k+1)%slots(s)
    }
    return k
  })
  let pet=roll(s,6)
  while(s.orders.some(o=>active(o)&&o.pet===pet))pet=(pet+1)%6
  const born=s.tick
  return {id,pet,dish,done:[0,0],fast,garnish,born,due:born+patience,end:0}
}
function create(seed){
  const s={seed:seed>>>0,tick:0,next:0,score:[0,0],combo:0,best:0,until:0,fever:0,
    served:0,miss:0,shift:0,orders:[],jobs:[null,null],seq:0,events:[],result:null,
  }
  for(let k=0;k<3;k++)s.orders.push(order(s,k))
  return s
}
function event(s,kind,i,lane,k){
  s.events.push([++s.seq,s.tick,kind,i,lane,k])
  if(s.events.length>8)s.events.shift()
}
function passLane(s,i){
  let k=-1
  for(let j=0;j<s.orders.length;j++){
    const o=s.orders[j]
    if(active(o)&&o.done[1-i]===1&&(k<0||o.due<s.orders[k].due))k=j
  }
  return k
}
function finish(s,ok){
  const text=    ok?'三市收工！最高连送 '+s.best+' 单':'打烊了，合送 '+s.served+' / '+target+' 单'
  s.result={winner:ok?'both':'loss',score:[...s.score],text}
}
function delivered(s,o){
  if(o.done[0]!==2||o.done[1]!==2)return
  o.end=s.tick+48
  s.served++
  s.combo++
  s.until=s.tick+210
  s.best=Math.max(s.combo,s.best)
  const tip=Math.min(10,s.combo-1)+(o.fast?8:0)
  o.tip=tip;o.number=s.served
  s.score[0]+=tip;s.score[1]+=tip
  if(s.combo%5===0){
    s.fever=s.tick+270
    for(const a of s.orders)if(active(a))a.due+=60
  }
  if(s.served===6||s.served===14)s.shift=s.tick
  if(s.served>=target)finish(s,true)
}
function beginCooking(s,j){
  const duration=(s.fever>s.tick?58:83)+[1,4,-3,6][j.k]
  j.start=s.tick;j.ready=s.tick+duration
}
function input(s,i,a){
  if(s.result||!a||typeof a!=='object'||Array.isArray(a)||(i!==0&&i!==1))return
  const own=s.jobs[i],other=s.jobs[1-i],k=a.k
  switch(a.t){
    case 'cook': {
      if(own||!Number.isInteger(k)||k<0||k>=slots(s)||!need(s,i,k))return
      const j={k,start:s.tick,ready:0,flip:false,help:false}
      beginCooking(s,j)
      s.jobs[i]=j
      event(s,'cook',i,-1,k)
      break
    }
    case 'flip':
      if(!canBoost(s,own)||a.start!==own.start)return
      own.flip=true
      own.ready=Math.max(s.tick+3,own.ready-28)
      s.score[i]+=2
      event(s,'flip',i,-1,own.k)
      break
    case 'help':
      if(!other||other.help||other.start!==a.start||other.ready<=s.tick||passLane(s,i)>=0)return
      other.help=true
      other.ready=Math.max(s.tick+1,other.ready-12)
      s.score[i]++
      event(s,'help',i,-1,other.k)
      break
    case 'serve': {
      if(!serveable(s,own)||!Number.isInteger(k)||k<0||k>=s.orders.length)return
      const o=s.orders[k]
      if(o.id!==a.id||!active(o)||o.done[i]||o.dish[i]!==own.k)return
      s.jobs[i]=null
      const handoff=Boolean(o.garnish&(1<<i))
      o.done[i]=handoff?1:2
      event(s,handoff?'pass':'serve',i,k,own.k)
      s.score[i]+=10
      delivered(s,o)
      break
    }
    case 'garnish': {
      if(!Number.isInteger(k)||k<0||k>=s.orders.length)return
      const o=s.orders[k]
      if(o.id!==a.id||!active(o)||o.done[1-i]!==1)return
      o.done[1-i]=2
      s.score[i]+=5
      event(s,'garnish',i,k,o.dish[1-i])
      delivered(s,o)
      break
    }
  }
}
function step(s,dt){
  if(s.result)return
  s.tick++
  if(s.tick>=limit){finish(s,false);return}
  if(s.tick>=s.until)s.combo=0
  s.events=s.events.filter(a=>a[1]+36>s.tick)
  for(let k=0;k<s.orders.length;k++){
    const o=s.orders[k]
    if(active(o)&&o.due<=s.tick){
      o.end=-(s.tick+42);s.miss++;s.combo=0
      for(let i=0;i<2;i++){
        const j=s.jobs[i]
        if(j&&!need(s,i,j.k))s.jobs[i]=null
      }
    }else if(o.end&&Math.abs(o.end)<=s.tick)s.orders[k]=order(s,k)
  }
}
function middle(s,i){
  const other=s.jobs[1-i],p=passLane(s,i)
  if(p>=0)return {t:'garnish',k:p,id:s.orders[p].id}
  if(other&&!other.help&&other.ready>s.tick)return {t:'help',start:other.start}
  return null
}
function bot(s,i,dt){
  if(s.result||s.tick<20||(s.tick+9*i)%20)return
  const own=s.jobs[i],other=s.jobs[1-i],assist=middle(s,i)
  if(assist&&assist.t!=='help')return assist
  {
    const choices=s.orders.map((o,k)=>({o,k})).filter(({o})=>active(o)&&!o.done[i]&&(!own||o.dish[i]===own.k))
    choices.sort((a,b)=>priority(a.o)-priority(b.o))
    function priority(o){
      const selected=other&&other.k===o.dish[1-i]&&!o.done[1-i]
      return o.due-(o.done[1-i]?180:selected?115:0)
    }
    if(choices.length){
      const {o,k}=choices[0]
      if(!own)return {t:'cook',k:o.dish[i]}
      if(serveable(s,own))return {t:'serve',k,id:o.id}
      if(canBoost(s,own)&&((s.tick/20|0)+i)%4!==1)return {t:'flip',start:own.start}
    }
  }
  return assist||undefined
}
const ticket=(s,x)=>clamp(Math.floor((x-10)/233),0,2)
function touch(s,e,fx){
  if(s.result||!Number.isFinite(e.x)||!Number.isFinite(e.y))return
  const i=fx.seat,j=s.jobs[i],other=s.jobs[1-i],m=fx.mem,{x,y}=e
  const show=(label,focus=-1)=>{
    m.notice={label,focus,till:fx.now+1.2}
    fx.sound('tick')
  }
  const send=(action,key)=>{
    m.press={key,at:fx.now};m.notice=null
    fx.buzz(10);fx.sound('tap')
    return action
  }
  function serve(k){
    const o=s.orders[k]
    if(!active(o))return
    if(o.done[i]===1)return show('已递给队友，等对方'+extra[i])
    if(o.done[i]===2)return show('这一份已送到，看看其他客人')
    if(!j)return show('先点下方的'+itemName(s,i,o.dish[i]),o.dish[i])
    if(j.k!==o.dish[i])return show('先把'+itemName(s,i,j.k)+'送给点它的客人')
    if(j.ready>s.tick)return show('还差 '+((j.ready-s.tick)/30).toFixed(1)+' 秒')
    return send({t:'serve',k,id:o.id},'o'+k)
  }
  if(e.type==='cancel'||e.type==='up'){
    if(m.drag&&m.drag.id===e.id){
      const started=m.drag.start
      m.drag=null
      if(e.type!=='up'||!j||started!==j.start)return
      if(x>=0&&x<=720&&y>=95&&y<=459)return serve(ticket(s,x))
      if(Math.abs(x-chef[i])<116&&y>=530&&y<748){
        const k=s.orders.findIndex(o=>active(o)&&!o.done[i]&&o.dish[i]===j.k)
        if(k>=0)return serve(k)
      }
    }
    return
  }
  if(e.type==='move'){
    if(m.drag&&m.drag.id===e.id){m.drag.x=x;m.drag.y=y}
    return
  }
  if(e.type!=='down'||x<0||x>720||y<0||y>1000)return
  if(y<95)return
  if(y<459)return serve(ticket(s,x))
  if(y>=802){
    const k=clamp(Math.floor((x-11)*slots(s)/698),0,slots(s)-1)
    if(j){
      if(j.ready<=s.tick)return show('点亮起的订单送出'+itemName(s,i,j.k))
      return show('正在做'+itemName(s,i,j.k)+'，稍等一下')
    }
    if(!need(s,i,k))return show('暂时没有人要'+itemName(s,i,k))
    return send({t:'cook',k},'c'+k)
  }
  if(y>752)return
  if(Math.abs(x-360)<119){
    const act=middle(s,i)
    if(act)return send(act,'p')
    return show('队友备餐时，可以点铃帮忙加速')
  }
  if(Math.abs(x-chef[i])<132){
    if(!j)return show('点下方菜单开始备餐')
    if(j.ready<=s.tick){
      m.drag={id:e.id,x,y,start:j.start}
      m.notice=null
      fx.sound('select')
      return
    }
    if(canBoost(s,j))return send({t:'flip',start:j.start},'f')
    if(!j.flip)return show('稍等，亮起后点这里'+boost[i])
    return show('已经加速，马上就好')
  }
  return show('中间的餐铃可以帮队友')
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
function pizza(g){
  poly(g,[-31,-35,42,-9,-11,41],grad(g,-36,73,'#ffb034','#ffdf5a'),'#813821',4)
  line(g,[-21,-10,-13,23],'#ffe895',3)
  g.beginPath();g.moveTo(-35,-29);g.quadraticCurveTo(-12,-47,43,-14)
  g.bezierCurveTo(51,-9,43,2,36,-2);g.quadraticCurveTo(0,-24,-30,-16)
  g.quadraticCurveTo(-41,-18,-35,-29)
  paint(g,grad(g,-34,27,'#ffdc8b','#dc7a34'),'#8d401f',3)
  line(g,[-27,-29,-13,-30,-1,-28],'#ffe0a1',3)
  for(const [x,y] of [[-11,-7],[14,-4],[-4,16]]){
    oval(g,x,y,8,8,'#ed573b','#b8372c',2)
    oval(g,x-2,y-3,3,1.5,'#ffac79')
  }
  oval(g,4,6,6,3,'#6fa942',null,0,.47)
  oval(g,-18,5,3,5,'#74ba5f',null,0,-.71)
}
function omelet(g){
  oval(g,0,11,47,24,'#eed5c7',ink,3)
  oval(g,0,8,46,23,'#fffdf4','#b48c72',2)
  for(let i=0;i<4;i++)oval(g,28+i*3,-7-i*3,7,13,i%2?'#78bc48':'#5c9f3e','#547534',2,i*.4)
  oval(g,-8,-3,35,23,grad(g,-26,48,'#ffe985','#ffc739','#f59332'),'#a35b2b',3)
  line(g,[-29,-5,-18,-14,-17,4,-5,-16,-3,5,9,-12,12,-1],'#e44628',5)
  oval(g,29,9,10,9,'#e75534','#b53b23',2)
  oval(g,27,6,4,2,'#fff5b6')
  star(g,33,1,6,'#629e4a')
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
function dish(g,s,i,slot,x,y,r){
  const k=slot
  g.save();g.translate(x,y);g.scale(r/48,r/48)
  if(!i)[burger,fish,pizza,omelet][k](g)
  else if(k%2)sundae(g,k)
  else cup(g,k)
  g.restore()
}
// Café window and tiled kitchen. The lighting changes at each shift.
function scenery(g,st){
  g.lineCap='round';g.lineJoin='round'
  const sky=[['#85deda','#fff5be'],['#78cbea','#d9f1df'],['#524987','#faaa84']][st]
  g.fillStyle=grad(g,80,212,...sky);g.fillRect(0,0,720,500)
  if(st===2){
    for(let k=0;k<19;k++)spark(g,(k*177)%720,109+(k*111)%108,3+k%4,'#fff6bd')
    oval(g,526,148,20,20,'#fff7cb')
  }else{
    for(let k=0;k<4;k++){
      const x=4+196*k,y=147+k%2*32
      for(let j=0;j<3;j++)oval(g,x+j*30,y-(j%2)*12,32,15,'#ffffffb3')
    }
  }
  for(let k=-1;k<12;k++){
    const x=k*65,y=191+(k*57)%45
    box(g,x,y,67,160,6,st===2?'#927499':k%2?'#fff0c7':'#ffce91')
    poly(g,[x-5,y+6,x+28,y-21,x+73,y+6],st===2?'#544f81':k%2?'#e98d71':'#699da1')
    for(let j=0;j<3;j++)box(g,x+9+j*17,y+18,12,20,3,st===2?'#fff394':'#79b7b8')
  }
  for(let x of [11,243,477,707]){
    box(g,x-7,105,14,155,4,'#c37955','#89563f',3)
    line(g,[x-3,118,x-3,226],'#ffc487',3)
    for(let k=0;k<5;k++)oval(g,x+Math.sin(k*3)*22,231-k*6,16,25,k%2?'#3d9377':'#89bb5d','#468054',2,(k-2)*.55)
  }
  const red=st===2?'#b84958':'#ea614e'
  for(let i=0;i<13;i++){
    const x=i*56-4
    box(g,x,62,56,65,18,'#77463955')
    box(g,x,52,56,68,18,grad(g,75,48,...(i%2?['#fffbda','#ffe5aa']:[red,'#fc8c64',red])),'#ac553f',2)
    box(g,x+9,105,26,5,3,'#fff4d66e')
    if(st===2){
      box(g,x+24,117,8,8,2,'#6f4337')
      oval(g,x+28,129,6,6,'#ffed8b','#d58b41',2)
      oval(g,x+28,129,12,12,'#fff27544')
    }
  }
  g.fillStyle='#e8aa68';g.fillRect(0,237,720,226)
  for(let j=0;j<3;j++){
    g.fillStyle='#d38b50';g.fillRect(0,291+j*70,720,3)
  }
  for(let y=447;y<633;y+=53)for(let x=-1;x<14;x++){
    box(g,53*x+(y%2)*27,y,53,53,4,(x+y)%3?'#a5daca':'#bbe4d4','#e3f2da',3)
    line(g,[53*x+6+(y%2)*27,y+12,53*x+6+(y%2)*27,y+5,53*x+34+(y%2)*27,y+5],'#ffffff6b',3)
  }
  box(g,-4,442,728,18,3,'#a85c3b',ink,3)
  line(g,[0,447,720,447],'#ffc97f',5)
  // Hanging utensils, herbs and spice jars.
  for(const x of [24,212,511,692]){
    line(g,[x,463,x,534],ink,7)
    line(g,[x,467,x,534],'#f7b866',4)
    if(x===24||x===511){
      oval(g,x,538,13,18,'#c7e4dd','#547474',3)
      oval(g,x+3,541,7,11,'#91bfb9')
    }else{
      box(g,x-13,521,26,34,6,'#ccddd7','#547474',3)
      for(let j=0;j<3;j++)line(g,[x-7+j*7,532,x-7+j*7,547],'#799a9b',3)
    }
  }
  for(let x of [16,220,499,700]){
    const c=x>360?'#559f87':'#e47948'
    box(g,x-17,577,34,46,8,'#ffe5ac',ink,3)
    box(g,x-19,573,38,12,4,c,ink,3)
    box(g,x-13,592,26,20,4,'#fff5dc')
    heart(g,x,602,8,c)
  }
  for(let j=0;j<10;j++)box(g,-9,617+j*49,738,49,3,j%2?'#e99d60':'#efab6e','#b87549',2)
  line(g,[0,626,720,626],'#ffce8e',5)
  for(let j=0;j<48;j++)line(g,[(j*157)%680,635+(j*133)%364,(j*157)%680+18+(j*13)%26,635+(j*133)%364],j%2?'#ffcf9391':'#ad643740',3)
  // Tablecloth
  g.fillStyle='#ffe8ba';g.fillRect(0,777,720,223)
  for(let j=0;j<16;j++){
    g.fillStyle='#ed866d33';g.fillRect(j*46,777,23,223)
    g.fillRect(0,791+j*46,720,23)
  }
}
function backdrop(g,m,st){
  if((!m.bg||m.st!==st)&&typeof document!=='undefined'){
    const el=document.createElement('canvas')
    el.width=900;el.height=1250
    const p=el.getContext('2d')
    if(p){p.scale(1.25,1.25);scenery(p,st);m.bg=el;m.st=st}
  }
  if(m.bg)g.drawImage(m.bg,0,0,720,1000)
  else scenery(g,st)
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
function guest(g,o,k,t,s){
  const x=front[k],age=s.tick-o.born
  const worry=o.end<0||!o.end&&o.due-s.tick<135
  const f=clamp((Math.abs(o.end)-s.tick)/12,0,1)
  const y=191+Math.sin(t*3+k)*2+(o.end?1-f:1-clamp(age/10,0,1))*(s.tick<10?0:58)
  face(g,x,y,66,o.pet,o.end>0?1:worry?-1:0,t+k*1.6)
  if(o.end>0)for(const d of [-1,1])heart(g,x+d*78,162+Math.sin(t*5)*6,12,'#ee5061')
  if(worry)for(let d of [-1,1])line(g,[x+d*69,173,x+d*81,167],'#f4634f',5)
  if(o.fast&&!o.end){
    box(g,x-106,144,45,45,22,'#e95143','#fff3be',3)
    txt(g,'急',x-83,167,24,'#fff')
  }
}
function pressed(fx,key){return fx.mem.press?.key===key&&fx.now-fx.mem.press.at<.15}
function receipt(g,o,k,s,fx,t){
  const i=fx.seat,j=s.jobs[i],x=front[k],ok=active(o),done=o.done[i]
  const waiting=ok&&j&&o.dish[i]===j.k&&!done,ready=waiting&&serveable(s,j)
  const special=o.garnish&(1<<i),urgent=o.due-s.tick<135
  const focused=ready||fx.mem.drag&&ticket(s,fx.mem.drag.x)===k&&fx.mem.drag.y<455
  const y=pressed(fx,'o'+k)?240:235
  g.save();g.translate(x,y)
  box(g,-107,5,214,201,19,'#93512f99')
  box(g,-107,0,214,201,19,grad(g,0,201,'#fffcef','#fff0cc'),focused?color[i]:'#8c5231',focused?6:3)
  if(focused)box(g,-101,6,202,189,14,null,'#ffd456',4)
  for(let sign of [-1,1]){
    const x=sign*83
    oval(g,x,-2,15,11,fur[o.pet],ink,3)
    for(let h of [-3,3])line(g,[x+h,1,x+h,6],dark[o.pet],2)
  }
  if(!ok){
    if(o.end>0){
      check(g,0,73,33)
      for(let sign of [-1,1])spark(g,sign*53,53,12,'#f7b335')
      txt(g,'谢谢你！',0,134,26,'#148165')
      txt(g,o.tip?'小费 +'+o.tip:'第 '+o.number+' 单',0,169,21,'#995129')
    }else{
      txt(g,'已离开',0,79,28,'#b56652')
      txt(g,'等待下一位',0,130,22,'#8c644d')
    }
    g.restore();return
  }
  const timerColor=urgent?'#db4735':o.fast?'#e79322':'#3e9b7f'
  const rest=clamp((o.due-s.tick)/(o.due-o.born),0,1)
  box(g,-94,20,125,12,6,'#efdfbf')
  box(g,-94,20,125*rest,12,6,timerColor)
  txt(g,Math.ceil((o.due-s.tick)/30)+'秒',64,26,20,urgent?'#c9302b':ink)
  for(const p of [0,1]){
    const x=(2*p-1)*48,mark=o.done[p],k=o.dish[p]
    const highlight=waiting&&p===i
    box(g,x-44,44,88,105,15,highlight?light[p]:p===i?'#fff6de':'#f1e7cd',p===i?color[p]:'#dfcdab',p===i?3:1.5)
    g.save()
    if(mark)g.globalAlpha=.36
    else if(p!==i)g.globalAlpha=.78
    dish(g,s,p,k,x,83,37)
    g.restore()
    if(!mark){
      if(o.garnish&(1<<p)){
        star(g,x+28,58,13,'#ffdc57','#ac601c')
      }
      txt(g,itemName(s,p,k),x,131,21,p===i?edge[p]:'#86654e')
    }else{
      if(mark===2)check(g,x,82,21)
      else{
        oval(g,x,83,22,22,'#f5ad38','#fff6cf',3)
        line(g,[x,71,x,83,x+8,86],ink,3)
      }
      txt(g,mark===2?'送达':'待'+extra[p],x,131,20,mark===2?'#207a60':'#954c15')
    }
  }
  const label=done===2?'已送出':done===1?'等队友'+extra[i]:ready?special?'递给队友':'点击送餐':waiting?'备餐中':'做'+itemName(s,i,o.dish[i])
  const fill=done===2?'#d6ebcb':done===1?'#fbd991':ready?color[i]:light[i]
  box(g,-93,155,186,36,15,fill)
  txt(g,label,0,173,22,ready?'#fff':done===2?'#297360':done===1?'#8e4f1b':edge[i])
  if(ready)for(let sign of [-1,1])spark(g,sign*80,174,6+2*Math.sin(t*6),'#fff7ad')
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
function cook(g,i,s,t,fx){
  const x=chef[i],job=s.jobs[i],mine=fx.seat===i,p=mine?'我':'队友'
  const busy=job&&job.ready>s.tick,ready=serveable(s,job),can=canBoost(s,job)
  const turn=busy?Math.sin(10*t):Math.sin(3*t+4*i)
  const jump=s.events.find(e=>e[2]==='flip'&&e[3]===i&&s.tick-e[1]<15)
  const toss=jump&&!fx.reduceMotion?Math.sin(Math.PI*(s.tick-jump[1])/15):0
  const pet=i?0:1
  g.save();g.translate(x,569)
  // White uniform, apron, chef hat and moving paws.
  box(g,-60,11,120,61,27,'#fbf4d8',ink,3)
  box(g,-40,23,80,46,14,color[i],edge[i],3)
  heart(g,0,46,11,'#fff4bf')
  g.save();g.translate(turn*(busy?5:2),turn*3)
  g.rotate(turn*(busy?.075:.025))
  face(g,0,0,54,pet,ready?1:0,t+i,true);cap(g,i)
  g.restore()
  for(let a of [-1,1]){
    const y=42+a*turn*(busy?10:2)
    if(busy&&a===(i?-1:1)){
      g.save();g.translate(a*55,y);g.rotate(.45*turn)
      line(g,[0,-32,0,35],ink,10);line(g,[0,-32,0,35],'#f4bc68',6)
      oval(g,0,-32,7,14,'#f8ce81',ink,3)
      g.restore()
    }
    oval(g,a*54,y,15,13,fur[pet],ink,3)
  }
  box(g,-87,-104,174,35,16,mine?color[i]:'#fff0c9',mine?edge[i]:'#aa6a46',2)
  txt(g,p+' · '+role[i],0,-86,22,mine?'#fff':edge[i])
  // The pan and the chilled tray are also large in-world controls.
  const bump=mine&&pressed(fx,'f')?5:0
  g.translate(0,90+bump)
  oval(g,0,7,99,29,'#90542b64')
  if(!i){
    line(g,[-54,0,-102,-12],ink,21)
    line(g,[-54,-2,-101,-14],'#865f49',13)
    oval(g,0,1,79,28,'#3c3940',ink,4)
    oval(g,0,-5,79,25,'#7e6d64','#ffdea1',4)
    oval(g,0,-3,68,20,'#473c40')
    line(g,[-58,6,-42,10,-26,12],'#948174',3)
  }else{
    oval(g,0,5,86,26,'#579590','#356a68',4)
    oval(g,0,-3,86,26,'#c8f3dd','#fffbe7',4)
    oval(g,0,-4,71,19,'#78c7c4','#4caaa7',3)
    for(let j=0;j<3;j++){
      g.save();g.translate(-45+j*43,j%2?2:-7);g.rotate(-.3+j*.3)
      box(g,-10,-8,20,15,4,'#d5faffb3','#e5ffff',2);g.restore()
    }
  }
  if(job){
    g.save();g.translate(busy?turn*7:0,-23-47*toss)
    g.rotate(toss*TAU*(i?.11:1))
    dish(g,s,i,job.k,0,0,43)
    g.restore()
    if(can||ready){
      for(let k=0;k<4;k++){
        const r=6+Math.sin(t*5+k*3)*3
        spark(g,(k%2?1:-1)*(48+(k%3)*8),-50+12*k+turn*3,r,'#fff887')
      }
    }else if(busy&&!i)for(let j=0;j<3;j++){
      g.beginPath();const q=-38+j*37,h=-53+turn*6
      g.moveTo(q,h);g.bezierCurveTo(q-13,h-8,q+12,h-17,q,h-27)
      paint(g,null,'#fffdecbb',5)
    }
    if(busy&&i)for(let k=0;k<5;k++)oval(g,Math.cos(k*5)*57,-14-(k*10+t*30)%46,4,4,'#cffffb99','#fff',1)
  }
  if(busy){
    const f=clamp((s.tick-job.start)/(job.ready-job.start),0,1)
    box(g,-86,22,172,13,6,'#723d36')
    box(g,-83,25,166*f,7,3,can?'#ffe858':'#98efbb')
  }
  const act=ready?(mine?'出餐':'已做好'):busy?(mine&&can?'点我'+boost[i]:job.flip?'加速中':'制作中'):'待备餐'
  box(g,-92,40,184,43,19,can&&mine?'#ffe35d':ready?color[i]:'#fff2ce',can&&mine?'#b4731d':edge[i],3)
  txt(g,act,0,62,24,ready?'#fff':edge[i])
  if(!job&&mine)for(const a of [-1,1])spark(g,a*67,60,6,edge[i])
  g.restore()
}
function sauce(g,i){
  if(!i){
    box(g,-24,-20,48,65,14,'#f6743f',ink,3)
    box(g,-18,-33,36,18,6,'#ffc448',ink,3)
    poly(g,[-9,-33,-5,-51,5,-51,9,-33],'#ffdb66',ink,3)
    box(g,-22,-7,44,34,3,'#fff4c1')
    heart(g,0,9,12,'#dc4238')
  }else{
    for(let j=0;j<3;j++){
      g.save();g.translate(j===2?0:j===1?20:-18,j===2?-20:11);g.rotate((j-1)*.27)
      box(g,-20,-20,40,42,7,'#58c6d4','#2d738d',3)
      box(g,-20,-20,40,32,7,'#a4ecf4','#2d738d',3)
      line(g,[-12,-2,-2,-12],'#fff',6)
      g.restore()
    }
  }
}
function bell(g,s,fx,t){
  const i=fx.seat,other=s.jobs[1-i],k=passLane(s,i)
  const assist=other&&!other.help&&other.ready>s.tick
  const y=pressed(fx,'p')?8:0
  g.save();g.translate(360,602+y)
  box(g,-100,-120,200,203,60,'#b6714d',ink,4)
  box(g,-94,-113,188,189,56,grad(g,-113,177,'#653e3a','#795047'),'#efb575',3)
  const tag=k>=0?'队友递来':assist?'可帮忙':'协作铃'
  txt(g,tag,0,-84,24,'#ffefc3')
  for(const j of [-1,1])star(g,j*67,-84,8,'#ffcf69')
  oval(g,0,56,95,26,'#68412180')
  oval(g,0,48,91,25,'#60352c',ink,3)
  oval(g,0,42,91,24,'#fdc655',ink,3)
  if(k>=0){
    if(!fx.reduceMotion)g.rotate(.035*Math.sin(9*t))
    dish(g,s,1-i,s.orders[k].dish[1-i],-44,3,36)
    line(g,[-7,0,7,0],'#ffefb6',4);line(g,[0,-7,0,7],'#ffefb6',4)
    g.save();g.translate(43,2);g.scale(.73,.73);sauce(g,1-i);g.restore()
    for(let j=0;j<4;j++)spark(g,(j%2?1:-1)*(49+8*(j%3)),j*20-39,7+Math.sin(5*t+j)*2,'#fff193')
  }else{
    g.translate(0,assist?2*Math.sin(t*10):0)
    box(g,-6,-35,12,29,5,'#ffae3a',ink,3)
    oval(g,0,-36,23,9,'#ffd477',ink,3)
    g.beginPath();g.moveTo(-69,35);g.bezierCurveTo(-69,-42,69,-42,69,35)
    g.quadraticCurveTo(0,56,-69,35)
    paint(g,grad(g,-23,76,'#ffec8a','#ffc642','#dc791f'),ink,4)
    oval(g,-35,2,19,6,'#fff5c1',null,0,-.65)
    heart(g,0,17,13,'#e27635')
    if(assist)for(let a of [-1,1])for(let j=0;j<2;j++)line(g,[a*(53+9*j),-33+j*17,a*(64+12*j),-43+j*21],'#fff181',5)
  }
  g.restore()
  const activeButton=k>=0||assist
  box(g,254,685+y,212,58,22,activeButton?'#b4681f':'#8e533c',ink,3)
  box(g,254,680+y,212,58,22,activeButton?'#ffdc53':'#ffe4b0',ink,3)
  txt(g,k>=0?'点我'+extra[1-i]:assist?'帮队友加速':'等队友备餐',360,709+y,24,ink)
}
function controls(g,s,fx,t){
  const i=fx.seat,j=s.jobs[i],r=passLane(s,i),m=fx.mem
  const notice=m.notice?.till>fx.now?m.notice:null
  const guide=notice?notice.label:r>=0?'队友递来餐点！点中间的餐铃'+extra[1-i]:
    j?j.ready<=s.tick?'点上方亮起的订单，也能拖餐点过去':canBoost(s,j)?'点自己的厨师'+boost[i]+'，加快备餐':'正在制作'+itemName(s,i,j.k)+'，也可以点铃帮队友':
    s.shift&&s.tick-s.shift<105?(stage(s)===2?'晚市有加急单，优先照顾带急字的客人':'星标餐点要递给队友，点铃完成加料'):'看订单，点下面的'+(i?'饮品':'餐点')+'开始制作'
  box(g,0,753,720,50,0,notice?'#984c37':r>=0?'#96511b':edge[i])
  txt(g,guide,360,778,23,'#fff9db')
  const n=slots(s),space=698/n
  for(let k=0;k<n;k++){
    const x=11+space*(k+.5),y=822+(pressed(fx,'c'+k)?6:0),w=space-15
    const selected=j&&j.k===k,ok=need(s,i,k)
    const focus=notice?.focus===k
    g.save();g.translate(x,y)
    if(!ok)g.globalAlpha=.62
    box(g,-w/2,7,w,151,24,selected?edge[i]:'#bf7948',ink,2)
    box(g,-w/2,0,w,151,24,grad(g,0,150,'#fffef1',selected?light[i]:'#ffeaba'),selected?color[i]:'#a96740',selected?5:3)
    if(focus||selected)box(g,-w/2+6,6,w-12,139,18,null,focus?'#ffad28':color[i],3)
    oval(g,0,91,50,11,'#9f5b3f33')
    dish(g,s,i,k,0,55,52)
    box(g,-w/2+13,106,w-26,36,17,selected?color[i]:ok?light[i]:'#f3d29f')
    txt(g,itemName(s,i,k),0,125,24,selected?'#fff':edge[i])
    if(focus)star(g,w/2-24,23,13+Math.sin(t*5)*2,'#ffe057','#bd6021')
    if(k===3&&s.served<9&&s.tick-s.shift<190){
      box(g,w/2-49,-7,46,31,12,'#e7513b','#fff7d4',2)
      txt(g,'新',w/2-26,9,20,'#fff')
    }
    g.restore()
  }
}
function header(g,s,t){
  const left=Math.ceil((limit-s.tick)/30),hot=s.fever>s.tick
  g.fillStyle=grad(g,0,82,'#fffde7','#fff0c6');g.fillRect(0,0,720,82)
  line(g,[0,82,720,82],'#8e4936',4)
  oval(g,42,42,23,23,'#fffdf5',left<=15?'#d13f35':ink,4)
  line(g,[42,28,42,42,51,47],ink,4)
  txt(g,Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),125,43,31,left<=15?'#d13f35':ink)
  txt(g,shifts[stage(s)]+'   '+s.served+' / '+target+' 单',360,29,26)
  for(let k=0;k<3;k++){
    const a=k===0?0:goal[k-1],w=(goal[k]-a)*10-4,x=242+10*a
    box(g,x,54,w,11,5,'#dec89e')
    const f=clamp((s.served-a)/(goal[k]-a),0,1)
    if(f)box(g,x,54,w*f,11,5,k===0?'#e88846':k===1?'#1d9d83':'#93589c')
  }
  const right=hot?'加速 '+Math.ceil((s.fever-s.tick)/30)+'秒':'连送 ×'+s.combo
  txt(g,right,613,31,25,hot?'#d73d35':'#a94b33')
  box(g,539,54,148,11,5,'#dec89e')
  const n=hot?(s.fever-s.tick)/270:s.combo?(s.until-s.tick)/210:0
  if(n>0)box(g,539,54,148*n,11,5,hot?'#e95840':'#f3a52e')
  if(hot)star(g,518,33,11+Math.sin(t*4)*2,'#ffcc24','#cf5724')
}
function motion(g,s,fx){
  const m=fx.mem,i=fx.seat
  if(m.prevTick!==s.tick){
    if(m.prevTick!==undefined){
      if(s.miss>m.miss)fx.sound('bad')
      else if(s.served>m.completed){fx.sound(s.combo%5===0?'bell':'good');fx.buzz(18)}
      else if(s.seq>m.seq){
        const e=s.events[s.events.length-1]
        if(e&&e[3]===i)fx.sound(({serve:'coin',flip:'pop',pass:'dash',garnish:'coin',help:'bell',cook:'select'})[e[2]])
        else if(e&&e[2]==='pass')fx.sound('bell')
      }else if(s.jobs[i]&&m.prevTick<s.jobs[i].ready&&s.tick>=s.jobs[i].ready)fx.sound('note3')
    }
    m.prevTick=s.tick;m.seq=s.seq;m.miss=s.miss;m.completed=s.served
  }
  if(!fx.reduceMotion)for(const [id,born,kind,p,k,d] of s.events){
    const f=(s.tick-born+fx.alpha)/13
    if(f>=1||kind==='flip')continue
    let x1=chef[p],y1=625,x2=k>=0?front[k]+(p?48:-48):360,y2=319
    if(kind==='cook'){
      const w=698/slots(s)
      x1=11+w*(d+.5);y1=865;x2=chef[p];y2=627
    }else if(kind==='pass'){x2=360;y2=604}
    else if(kind==='help'){x1=360;y1=601;x2=chef[1-p];y2=608}
    else if(kind==='garnish'){x1=360;y1=606;x2=front[k]+(p?-48:48)}
    const x=x1+(x2-x1)*f,y=y1+(y2-y1)*f-69*Math.sin(Math.PI*f)
    g.save();g.translate(x,y)
    if(kind==='help')heart(g,0,0,21,'#ff6b60')
    else if(kind==='garnish'){g.scale(.64,.64);sauce(g,1-p)}
    else dish(g,s,p,d,0,0,39)
    for(const a of [-1,1])spark(g,a*39,-16+f*24,8,'#fff7b0')
    g.restore()
  }
  if(m.drag&&s.jobs[i]?.start===m.drag.start) dish(g,s,i,s.jobs[i].k,m.drag.x,m.drag.y,54)
  else m.drag=null
}
function draw(g,s,fx){
  const t=fx.reduceMotion?0:fx.now
  g.lineJoin='round';g.lineCap='round'
  backdrop(g,fx.mem,stage(s))
  for(let k=0;k<3;k++){
    guest(g,s.orders[k],k,t,s)
    receipt(g,s.orders[k],k,s,fx,t)
  }
  for(let p=0;p<2;p++)cook(g,p,s,t,fx)
  bell(g,s,fx,t)
  controls(g,s,fx,t)
  header(g,s,t)
  motion(g,s,fx)
}
export default {
  id:'counter',name:'森林小店',genre:'合作',coop:true,accent:'#f07a53',duration:'1–2 分钟',
  tagline:'一起开小店，三市连送二十四单',
  rules:[
    '一人负责热厨，一人负责冷饮。125 秒内送齐 24 单，早、午、晚市各有新挑战。',
    '点底部菜品制作，点亮起的厨师加速。做好后点对应订单或把餐点拖过去，两份都送达才算一单。',
    '点中间餐铃可以帮队友加速。午市起星标菜要递给队友，由对方点餐铃加酱或加冰。',
    '7 秒内接连送齐，每连送 5 单全队加速。超时离店会断连，个人分包括送餐、协助和小费。'
  ],hint:'点菜品备餐，做好点订单。点餐铃帮队友。',
  create,input,step,bot,touch,draw,view(s){const {seed,next,...snap}=s;return snap}
}
