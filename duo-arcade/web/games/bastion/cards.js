import {TAU,theme,bright,paint,box,oval,grad,glow,poly,rune,gem,flame,star,line,diamond,mark,bounded,art,at} from './paint.js'
import {mage} from './actors.js'
import {chapters} from './roads.js'
import {campaign,titleOf,sequence,effects,rank as ward,PICK_TIME} from './rules.js'
const tones=['#81ecc7','#c6a2ff','#ffb580','#ffd86c','#ff9562','#c8ebff','#89eda2','#83c6ff','#ffc969','#e1afff','#91ffeb']

// Illustrated seals and class emblems. The same seal is reused at small scale in the live buff strip.
export const equipped=(s,i)=>s.perks[i].map((n,k)=>n?k:-1).filter(id=>id>=0)
export const hue=(id,i)=>id===4?theme[i]:tones[id]
export function badge(g,id,i,x,y,size){
  const c=hue(id,i),cream='#fff4c8',ink='#202344'
  g.save();g.translate(x,y);g.scale(size/42,size/42)
  oval(g,0,1,42,42,grad(g,-44,88,'#364467','#13183a'),c,2.5)
  if(size>25)glow(g,0,-2,45,c+'4d')
  if(id===8){
    // The smith's iron hammer rests against a gilded half cog.
    for(let j=0;j<5;j++){
      at(g,0,2,1,.7*j+.21)
      box(g,-5,-35,10,13,3,c,ink,1.7);g.restore()
    }
    oval(g,0,1,27,27,'#7e4e54',c,3)
    at(g,0,-1,1,.68)
    box(g,-5,-6,10,41,5,'#ed9955',ink,3)
    line(g,[-3,0,-3,27],cream,2)
    for(let j=0;j<4;j++)line(g,[-4,4+j*5,4,7+j*5],'#873e3b',2.5)
    art(g,'M-23 -23H12L24 -12 13 0H-23Z',grad(g,-23,23,cream,'#ef9558','#b9494d'),ink,2.8)
    box(g,-26,-25,9,27,3,'#f4cb75',ink,2.3)
    diamond(g,-1,-11,8,'#7e4954',cream,1.7)
    g.restore();star(g,-20,-19,8,cream)
  }else if(id===9){
    oval(g,-1,3,29,12,null,cream,2.5,.62)
    oval(g,-1,3,29,12,null,c,2.5,-.62)
    line(g,[-16,27,8,-13],ink,9)
    line(g,[-16,27,8,-13],'#ffdc86',5)
    art(g,'M11 -30L18 -21 28 -20 22 -9 23 2 10 -3 0 3 1 -9 -7 -18 4 -20Z',grad(g,-30,34,'#fff8d5',c,'#7650d4'),ink,2.7)
    diamond(g,11,-13,10,'#9c63de',cream,1.73)
    star(g,11,-13,5,cream);star(g,-19,-14,7,c);star(g,17,24,5,cream)
  }else if(id===10){
    art(g,'M-33 13L-21 4 -8 10 8 8 19 1 31 8 32 20 11 30 -14 28 -31 22Z',grad(g,4,25,'#87e3b7','#3a7c8f','#495091'),ink,3)
    for(let j of [-1,1,0]){
      at(g,j*17,j?8:0,j?.64:1,j*.32)
      art(g,'M-15 -17L-5 -32 10 -26 16 -9 10 11 0 19 -13 8Z',grad(g,-32,52,'#fffddd',c,'#36acbf'),ink,2.6)
      art(g,'M-6 -31L-3 -11 0 17 12 4 15 -9 9 -25Z','#12658b88')
      line(g,[-14,-17,-3,-11,14,-10],cream,2)
      g.restore()
    }
    star(g,-11,-21,9,cream);star(g,21,18,6,cream)
  }else if(id===0){
    for(let j=0;j<8;j++){
      g.rotate(Math.PI/4)
      box(g,-5,-34,10,18,2,'#eca544','#ffeab1',1.8)
    }
    oval(g,0,0,26,26,grad(g,-25,50,'#fff9c8','#ffc862','#d07a38'),ink,2)
    oval(g,0,0,18,18,'#264e56',cream,2)
    for(let j=0;j<3;j++){
      g.rotate(TAU/3)
      poly(g,[0,0,-8,-5,-6,-14,5,-18,1,-11,7,-7],c)
    }
    oval(g,0,0,5,5,cream)
  }else if(id===1){
    g.save();g.rotate(.15)
    for(const sign of [-1,1]){
      g.save();g.scale(sign,1)
      line(g,[24,-19,16,-3,26,-4,18,14],'#c196fd',3.4)
      star(g,26,-18,6,cream);star(g,17,16,5,'#f6daff')
      g.restore()
    }
    poly(g,[-10,-31,10,-31,1,-7,15,-7,-7,33,-4,5,-17,6],grad(g,-28,57,'#fff7bb','#fbbefb','#9a73fa'),ink,3)
    line(g,[-10,-29,-16,5,-4,4,-7,27],'#fff9cd',2)
    g.restore()
  }else if(id===2){
    oval(g,0,0,26,26,'#762846',c,3)
    oval(g,0,0,15,15,'#dc593e',cream,4)
    oval(g,0,0,7,7,'#ffdb6b')
    for(let j=0;j<4;j++){
      g.rotate(TAU/4)
      poly(g,[0,-35,4,-25,0,-17,-4,-25],cream)
    }
    line(g,[0,0,23,-23],ink,7)
    line(g,[0,0,23,-23],'#ffdf94',3)
    poly(g,[15,-12,18,-26,27,-31,26,-22,34,-22,28,-15],c)
  }else if(id===3){
    poly(g,[-20,-22,20,-22,14,-9,5,0,14,9,20,22,-20,22,-14,9,-5,0,-14,-9],grad(g,-25,50,'#68d7f1','#265486','#70abec'),cream,2.6)
    poly(g,[-13,-15,13,-15,0,0],c)
    poly(g,[-16,21,0,11,16,21],c)
    line(g,[0,-3,0,12],c,2)
    for(const y of [-29,22])box(g,-25,y,50,7,3,'#e09036',cream,2)
    star(g,20,-11,8,cream)
  }else if(id===4){
    oval(g,0,15,30,12,null,c,3)
    for(let j=0;j<6;j++){
      const a=j*TAU/6
      star(g,Math.cos(a)*29,Math.sin(a)*23,5,cream)
    }
    rune(g,0,-2,23,i)
  }else if(id===5){
    oval(g,0,0,34,16,null,cream,2,.48)
    flame(g,-12,-4,22)
    gem(g,12,3,22,1)
    star(g,0,-22,9,'#fff')
    star(g,-21,21,6,'#fff')
  }else if(id===6){
    poly(g,[0,30,-27,1,-27,-18,-15,-26,0,-17,15,-26,27,-18,27,1],grad(g,-24,53,'#f3fd9e','#5cd978','#197b67'),cream,2.5)
    poly(g,[0,30,0,-17,15,-26,26,0],'#28a66c')
    line(g,[0,-11,0,11],cream,7);line(g,[-11,0,11,0],cream,7)
    star(g,-21,-21,7,cream)
  }else{
    g.save();g.rotate(.52)
    poly(g,[-11,-23,0,-35,11,-23,11,10,0,30,-11,10],grad(g,-22,44,'#d5ffff','#68bdf2','#4664bd'),cream,2)
    poly(g,[0,-33,0,30,11,10,11,-23],'#406be0')
    line(g,[-9,-21,0,-12,9,-21],'#c3f5ff',2)
    g.restore()
    oval(g,0,4,34,10,null,'#e7eaff',2,-.18)
    star(g,-24,-11,8,'#fff')
  }
  g.restore()
}
export function draftPanel(g,s,fx){
  const d=s.draft,m=fx.mem,i=fx.seat,now=fx.now
  const ready=d.picks[i]>=0,ally=d.picks[1-i]>=0
  const hand=d.hand||d.hands[i]
  if(m.waveDraft!==sequence(s)){
    m.waveDraft=sequence(s);m.appear=now;m.pickTime=null
    m.detail=null;m.note=null;m.inspect=null;m.book=false
    fx.sound('bell')
  }
  if(ready&&m.pickTime===null){
    m.pickTime=now
    fx.sound('good');fx.buzz(20)
  }
  const t=fx.reduceMotion?0:now
  const left=d.left/30
  const gold='#ffe398'
  g.fillStyle=grad(g,0,1000,'#101833','#0e1436ed','#0f1535de','#0f1535f8','#101833');g.fillRect(0,0,720,1000)
  glow(g,360,235,438,theme[i]+'43')
  glow(g,360,890,314,'#4b66b03b')
  for(let k=0;k<24;k++){
    const x=(k*163+61)%720,y=(k*359+39)%997
    star(g,x,y+4*Math.sin(t+k),3+2*Math.sin(k*3+t),k%3===1?'#ffe594ab':'#c1e9ff70')
  }
  mark(g,d.job?'第 '+(s.stage+1)+' 关告捷':'第 '+(s.wave+1)+' 波守住了',360,43,24,gold)
  for(const dir of [-1,1]){
    line(g,[360+dir*102,44,360+dir*212,44],'#cfab7066',2)
    diamond(g,360+dir*110,44,5,gold)
  }
  oval(g,92,104,43,43,'#182642',theme[i],3)
  glow(g,92,104,48,theme[i]+'66')
  mage(g,92,104,44,i,s.stage+1,t)
  mark(g,ready?d.job?'专精已提升':'符文已装备':d.job?'选择职业专精':'选择你的符文',360,105,47,'#fff8d9')
  mark(g,d.job?'保留专精和符文，下一关重新布阵':(i?'冰塔':'焰塔')+'  ·  三选一  ·  同名最多升至 3 级',360,164,23,'#e1e9ff')
  const timerCol=left<=3&&!d.reveal?'#ff8d73':gold
  oval(g,627,104,41,41,'#16203e','#637092',4)
  g.beginPath();g.arc(627,104,41,-Math.PI/2,-Math.PI/2+TAU*(d.reveal?1:d.left/PICK_TIME))
  paint(g,null,timerCol,5)
  if(d.reveal)line(g,[610,104,622,114,644,93],timerCol,6)
  else mark(g,Math.ceil(left)+'秒',627,103,26,timerCol)
  for(let k=0;k<3;k++){
    const id=hand[k],selected=d.picks[i]===id,c=hue(id,i),dim=ready&&!selected
    const press=m.pickPress?.[0]===sequence(s)&&m.pickPress[1]===k&&now-m.pickPress[2]<.14
    const n=ward(s,i,id)+(selected?0:1),detail=effects(id,i,n),upgrade=n>1
    const enter=fx.reduceMotion?1:Math.min(1,Math.max(0,(now-m.appear-.033*k)*5.1))
    const y=202+k*201+(1-enter)*23+(press?4:0),x=34,w=652,h=184
    g.save();g.globalAlpha=(dim?.55:1)*enter
    const stroke=selected?gold:upgrade?'#f7c968':c
    if(selected)glow(g,360,y+88,330,'#ffd26a4c')
    box(g,x,y+8,w,h,25,'#070f2bd9')
    box(g,x,y,w,h,25,grad(g,y,h,...(selected?['#685031','#392d33']:['#344463','#202a49'])),stroke,selected?5:3)
    box(g,x+7,y+7,w-14,h-14,19,null,selected?'#ffed9b66':'#ffffff18',2)
    glow(g,119,y+91,90,c+'2d')
    for(let j=0;j<8;j++){
      const a=j*TAU/8
      const r=70+2*Math.sin(t*2+j)
      diamond(g,120+r*Math.cos(a),y+92+r*Math.sin(a),j%2?3:6,c)
    }
    badge(g,id,i,120,y+92,59)
    mark(g,titleOf(id,i),206,y+45,34,selected?gold:'#fff8e8','left')
    const tag=selected?'已选 · '+n+' 级':upgrade?(n-1)+' 级 → '+n+' 级':d.job?'新专精 · 1 级':'新符文 · 1 级'
    const labelFill=selected||upgrade?gold:c
    box(g,490,y+23,166,43,19,labelFill)
    mark(g,tag,573,y+44,22,'#18213d')
    line(g,[205,y+77,651,y+77],'#dbe8ff35',2)
    bounded(g,detail[0],206,y+106,25,'#f3f7ff',450,'left',650)
    bounded(g,detail[1],206,y+144,24,selected?gold:c,450,'left',700)
    if(selected&&!fx.reduceMotion){
      const dt=Math.min(1,(now-m.pickTime)/.94)
      for(let j=0;j<13;j++){
        const a=j*TAU/13+.6,r=51+dt*73
        star(g,120+r*Math.cos(a),y+92+r*Math.sin(a),10*Math.sin(dt*Math.PI),j%2?'#fff':gold)
      }
    }
    g.restore()
  }
  const buddy=ally?'队友已选 · '+titleOf(d.picks[1-i],1-i)+' '+ward(s,1-i,d.picks[1-i])+' 级':d.job?'队友正在选择专精':'队友正在挑选符文'
  box(g,74,830,572,68,29,'#111b39bc','#a8b6de52',2)
  rune(g,126,864,19,1-i)
  mark(g,buddy,374,864,25,ally?bright[1-i]:'#c7d1eb')
  if(ally)line(g,[584,865,592,872,608,854],bright[1-i],4)
  mark(g,d.reveal?(d.job?'前往第 '+(s.stage+2)+' 关 · '+chapters[s.stage+1].name:'强化完成，下一波即将开始'):ready?'已锁定，等待队友选择':d.job?'点选一门专精，超时自动选第一项':'点选一张符文，超时自动选第一张',360,942,25,gold)
}
export function buffStrip(g,s,fx){
  if(!s.wave)return
  const m=fx.mem,i=fx.seat
  for(let side=0;side<2;side++){
    const who=side^i,ids=equipped(s,who),x=side?470:14
    if(!ids.length)continue
    const width=48+37*ids.length
    box(g,x,90,width,53,19,'#172742e8',theme[who],1.8)
    mark(g,side?'友':'我',x+23,116,21,bright[who])
    for(let j=0;j<ids.length;j++){
      const id=ids[j],n=ward(s,who,id),xx=x+62+37*j
      badge(g,id,who,xx,111,15.8)
      for(let a=0;a<n;a++)diamond(g,xx+(a-(n-1)/2)*8,133,3.7,'#ffe788')
    }
  }
  if(m.detail?.until>fx.now){
    const {id,who}=m.detail,n=ward(s,who,id),desc=effects(id,who,n)
    box(g,65,144,590,118,20,'#15213ff5',hue(id,who),2)
    badge(g,id,who,129,202,38)
    mark(g,titleOf(id,who)+' · '+n+' 级',184,170,25,hue(id,who),'left')
    mark(g,desc[0],184,204,22,'#fff8e6','left',600)
    mark(g,desc[1],184,235,22,'#fff8e6','left',600)
  }
}
