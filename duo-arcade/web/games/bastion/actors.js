import {board} from './roads.js'
import {TAU,oval,box,poly,grad,glow,diamond,star,line,gem,rune,coin,mark,art,at,theme,deep,bright} from './paint.js'
import {campaign,paired,jammed,costs,rank,period,guard} from './rules.js'

const {min,max,sin,cos,PI}=Math
const ink='#2a2141',gold='#ffbf59',sun='#fff1a2',cream='#fffce1',brass='#9d543f'
const red='#fa5433',cyan='#64eaff'
export function mage(g,x,y,size,i,level,t){
  at(g,x,y,size/47)
  const base=i?'#3652ab':'#b03530',shadow=i?'#252357':'#742347',light=i?'#b1faff':'#ffce64'
  const blink=cos((t+i*1.1)*2)>.997
  oval(g,0,0,47,47,grad(g,-47,94,shadow,base,theme[i]),ink,4)
  glow(g,3,4,46,theme[i]+'87')
  g.save();g.beginPath();g.arc(0,0,45,0,TAU);g.clip()
  if(i){
    art(g,'M-30 26Q-47 -16 -16 -35Q5 -46 25 -29Q40 -12 29 27Z',grad(g,-37,65,'#98fcff',base,shadow),ink,3)
    art(g,'M-23 13Q-21 -31 2 -32Q27 -29 27 16L35 35H-35Z','#292852')
  }else{
    art(g,'M-31 22Q-44 -4 -32 -28L-27 -15Q-14 -28 -21 -44Q0 -39 4 -28L16 -44Q36 -30 30 -18L39 -26Q45 5 28 19Z',
      grad(g,-41,65,'#ffdf68','#ff7022','#7c2343'),ink,3.2)
  }
  art(g,'M-42 47Q-26 13 0 13Q29 14 42 47Z',grad(g,20,27,base,shadow),ink,3)
  for(const s of [-1,1]){
    at(g,0,0,s,0,1)
    art(g,'M15 19L33 12 37 19 31 33 15 36Z',base,ink,2.6)
    line(g,[17,24,31,18,35,21],gold,3)
    g.restore()
  }
  oval(g,0,0,23.1,25,grad(g,-24,50,'#d78567','#ffd6a3','#ffbb83'),ink,2.6)
  for(const d of [-1,1]){
    oval(g,d*9,4,4.2,blink?1:6.1,ink)
    if(!blink)oval(g,d*9-1.35,1.21,1.61,1.81,cream)
    oval(g,d*13,11,3.8,1.96,'#ed8173')
    line(g,[d*5,-4,d*12,-6],ink,2.46)
  }
  art(g,'M-3 12Q0 15 3 12',null,'#9d4042',1.79)
  if(i){
    art(g,'M-24 12Q-32 -25 -7 -28Q20 -34 26 -5L25 18 19 8 14 -13 6 -5 8 -16 -5 -7 -5 -17 -19 -1Z',
      grad(g,-25,33,'#feffef','#b8edff','#7773c6'),ink,2.45)
    art(g,'M-22 -24L-9 -21 0 -33 9 -21 22 -24 0 -13Z',light,ink,2)
  }else{
    art(g,'M-23 10L-31 -10 -28 -24 -20 -19 -16 -32 -9 -27 -6 -35 9 -28 23 -34 22 -22 32 -23 25 8 19 -11 10 -16 4 -6 1 -15 -10 -6 -9 -17 -18 -9Z',
      grad(g,-37,37,'#ac4b30','#70223c','#361c39'),ink,2.58)
    art(g,'M-27 -22Q-8 -30 26 -21L22 -14Q0 -20 -22 -15Z',red,brass,1.8)
  }
  diamond(g,0,-21,10,gold,ink,2.2);diamond(g,0,-22,6.3,theme[i]);star(g,-1,-24,3.6,cream)
  art(g,'M-23 18L1 25 25 15 26 27 2 40 -25 28Z',base,ink,2)
  line(g,[-17,27,2,34,20,24],light,3);diamond(g,1,33,7,gold,ink,1.8)
  g.restore()
  oval(g,0,0,46.5,46.5,null,level>=4?gold:theme[i],3.7)
  if(level>1)for(const side of [-1,1]){
    at(g,0,0,side,0,1)
    art(g,'M31 -21Q25 -31 36 -42L42 -33 53 -36 48 -19 39 -13Z',grad(g,-43,26,cream,gold,'#c47145'),ink,2.4)
    diamond(g,39,-27,6,level>5?light:theme[i],brass,1.9);g.restore()
  }
  if(level>5){diamond(g,0,-46,11,gold,ink,2.4);diamond(g,0,-46,6,light)}
  g.restore()
}
function linked(g){
  at(g,29,13,1,-.52)
  oval(g,0,0,12,11,'#292744',gold,1.7)
  for(let j of [-1,1])oval(g,j*3.5,0,5.5,3.78,null,j===1?cyan:'#ff9373',2.46)
  g.restore()
}
function turret(g,i,l,t,pop,job){
  // A masonry foundation, two hinged wings and a different raised crown on
  // the final tier. The glowing core dips as the next shot is released.
  const base=i?'#345a95':'#8c3a3b',shade=i?'#163567':'#691e3d'
  const high=i?'#c6ffff':'#ffdd7a',edge=i?'#73cbf5':'#ef8a49'
  const top=-19-6*l
  art(g,'M-29 12L-21 -28H21L29 12 0 21Z',grad(g,-28,50,'#835867','#e1c6aa','#9b8290'),ink,3.8)
  art(g,'M1 20L1 -20 21 -23 28 11Z','#432e5f6e')
  art(g,'M-26 12L-20 -28 -8 -25 -11 6Z','#fff2c937')
  for(const d of [-1,1]){
    line(g,[d*12,-5,d*22,-8],'#775268',2.6)
    line(g,[d*9,-14,d*18,-17],'#fff9ce',1.7)
    line(g,[d*12,4,d*24,0],'#b68963',2.7)
  }
  box(g,-6,-14,12,23,5,shade,cream,2.31)
  diamond(g,0,-4,5.3,high)
  at(g,0,top)
  art(g,'M-28 3L-22 12 0 18 22 12 28 3 26 -8 -26 -8Z',grad(g,-7,23,edge,base,shade),ink,3.4)
  art(g,'M-28 0L-22 7 0 13 22 7 28 0',null,gold,3)
  oval(g,0,-6,30,10,base,ink,3)
  oval(g,0,-10,29,9,grad(g,-18,15,high,base),gold,2.53)
  for(const d of [-1,1]){
    at(g,0,0,d,0,1)
    if(l>=2){
      const pl=i?'M17 0L28 -24 40 -31 39 -12 30 3 21 7Z':'M18 1Q33 -8 34 -29Q48 -4 30 5L20 9Z'
      art(g,pl,grad(g,-26,32,high,edge,shade),ink,2.9)
      line(g,[24,0,32,-9,36,-18],cream,2)
    }
    if(l===3){
      art(g,'M18 6L34 1 46 -11 42 4 26 15 22 18Z',grad(g,-12,28,cream,gold,brass),ink,2.76)
      diamond(g,32,5,6,theme[i],ink,2)
    }
    g.restore()
  }
  const rise=-18-l*2.3+sin(t*3)*2+pop*5
  glow(g,0,rise,37+4*l,theme[i]+'cf')
  if(l===3||job>=4){
    oval(g,0,rise,27,11,null,high+'bb',1.7,t*1.8)
    star(g,cos(t*1.8)*27,rise+sin(t*1.8)*27,5,cream)
  }
  rune(g,0,rise,17+2.26*l+pop*1.8,i)
  art(g,'M-21 -9L-13 -3 0 -8 13 -3 21 -9 17 1 0 9 -17 1Z',grad(g,-7,15,sun,gold,'#ce643b'),ink,2.2)
  diamond(g,0,-2,7.8,edge,ink,1.8);star(g,0,-2,4,cream)
  g.restore()
  for(let j=0;j<l;j++)diamond(g,(j-(l-1)*.5)*13.4,13,7,'#ffec7c','#6c4639',2)
}
export function platform(g,s,k,fx,t){
  const tower=s.towers[k],seat=fx.seat,[x,y]=board(s).plots[k]
  const owner=tower?tower[0]:seat,l=tower?tower[1]:0,price=costs[l]
  const avail=owner===seat&&price&&(l>0||s.count[seat]<4)&&s.cash[seat]>=price
  const inactive=l===0&&s.count[seat]>=4
  const held=fx.mem.inspect?.k===k&&fx.mem.inspect.until>fx.now+1.04
  at(g,x,y,(y<155?.78:.926)*(held?.953:1))
  if(inactive)g.globalAlpha=.61
  oval(g,3,13,55,30,'#0e21355d')
  oval(g,0,6,48,31,'#605b60','#342f43',4)
  oval(g,0,0,48,31,grad(g,-30,60,'#fff4cb','#be9b7a'),'#604b47',3)
  oval(g,0,-1,38,23,l?deep[owner]:avail?'#487960':'#79626a','#f8e6b5',3)
  if(avail)oval(g,0,-1,50+2*sin(t*4),33+1.5*sin(t*4),null,'#fff798',3)
  if(!tower){
    if(!inactive){
      line(g,[-12,-2,12,-2],cream,7);line(g,[0,-14,0,10],cream,7)
    }
  }else{
    const rem=(tower[2]-s.tick)/period(s,owner)
    turret(g,owner,l,t+k,tower[3]>=0?max(0,1-(1-rem)*4):0,campaign(s)?rank(s,owner,8):0)
    if(paired(s,k))linked(g)
    if(jammed(s,k)){
      oval(g,0,-23,42,42,'#38213ab9','#ffd878',3)
      line(g,[-19,-43,19,-4],red,8);line(g,[19,-43,-19,-4],red,8)
      mark(g,Math.ceil((s.storm-s.tick)/30)+'s',0,-21,24,cream)
    }
  }
  if(owner===seat&&price&&!inactive){
    const w=l?91:76
    box(g,-w/2,22,w,33,15,avail?'#25314b':'#485062','#ffdd88',avail?2:1.4)
    coin(g,l?-15:-21,38,10)
    if(l)line(g,[-37,40,-31,33,-25,40],'#ffde7c',4)
    mark(g,price,l?15:10,38,22,avail?'#ffe68d':'#d7e0e6')
  }
  g.restore()
}


const hides=[
  ['#9a55d8','#57358e'],['#43d6c7','#3871a1'],['#e68149','#a33a51'],['#72bbff','#5f58b9'],
  ['#f25f97','#843383'],['#ff8952','#a32c43'],['#9f7cfd','#4b54ac'],['#e05af7','#5b35a0']
]
function gaze(g,c,blink=false){
  for(const d of [-1,1]){
    oval(g,d*9,2,6.8,blink?1.8:5.3,'#201636',null,0,-d*.34)
    oval(g,d*9,2,4,blink?1:3.1,c,null,0,-d*.34)
    if(!blink)oval(g,d*8.2,1,1.31,1.15,cream)
  }
}
function imp(g,j,t,c,low){
  for(const d of [-1,1]){
    oval(g,d*11,14+d*2.4*sin(t),7,5.3,low,ink,2.4)
    at(g,0,0,d,0,1)
    art(g,'M10 -12Q23 -14 24 -22Q31 -12 18 -3Z',j===7?gold:cream,ink,2.3);g.restore()
  }
  art(g,'M-22 6C-25 -15 -11 -14 -3 -27L1 -20Q15 -24 15 -13C30 -2 25 18 0 18Q-20 18 -22 6Z',
    grad(g,-19,38,c,low),ink,2.8)
  oval(g,-7,-11,7,3.6,'#ffffff60',null,0,-.33)
  if(j===0||j===4){
    art(g,'M-3 -18Q-13 -23 -12 -31Q1 -33 2 -21Q8 -33 19 -29Q17 -19 3 -18Z',
        j===4?'#60ffd4':'#99df61',ink,2)
    line(g,[1,-17,1,-13],ink,2)
  }else diamond(g,0,-13,6.8,gold,ink,2)
  gaze(g,bright[j%2],cos(t*.4)>.995)
  art(g,'M-4 11Q0 7 4 11',null,ink,2.4)
}
function bat(g,t,c,low){
  for(const d of [-1,1]){
    at(g,11*d,-3,d,d*sin(t*1.7)*.37,1)
    art(g,'M1 -5Q15 -26 38 -19Q32 -15 35 7Q24 0 18 12Q11 4 2 13Z',grad(g,-20,34,c,low),ink,3.4)
    art(g,'M0 -3Q17 -12 36 -19M16 -11L18 9',null,ink,2)
    g.restore()
  }
  art(g,'M-19 -3L-22 -25 -6 -16Q3 -20 9 -15L20 -25 19 -3Q23 9 14 16L0 22 -15 15Q-24 9 -19 -3Z',
    grad(g,-21,42,c,low),ink,3.1)
  diamond(g,0,-12,6.5,sun,ink,1.9)
  gaze(g,'#fff398')
  art(g,'M-6 10H6L2 16 0 13 -3 17Z',cream,ink,1.4)
}
function ironbug(g,t,c,low){
  for(const d of [-1,1]){
    oval(g,d*12,18+d*2*sin(t),8,5,low,ink,3)
    at(g,0,0,d,0,1)
    art(g,'M9 -4Q23 -13 28 -2L28 8 17 14Z',grad(g,-8,24,c,low),ink,3);g.restore()
  }
  oval(g,0,-1,22,22,grad(g,-24,42,low,'#251c36'),ink,3)
  art(g,'M-22 5L-22 -12 -11 -23 0 -26 12 -23 22 -12 22 5 7 0 0 10 -7 0Z',grad(g,-26,33,gold,c,low),ink,2.8)
  art(g,'M0 -25V9L7 0 22 5 22 -12 12 -22Z','#46154755')
  art(g,'M-22 3L-6 -2 0 5 6 -2 22 3',null,sun,2)
  for(const d of [-1,1])oval(g,d*10,6,5.1,2.4,'#fff890',null,0,-d*.22)
  diamond(g,0,-13,8,gold,ink,2.2);diamond(g,0,-13,4,sun)
  art(g,'M-16 13L0 17 16 13 12 20 0 23 -12 20Z',c,ink,2)
}
function claw(g,d,cycle,c,t){
  at(g,33*d,-19,d,d*(.24*sin(t*5)+cycle*.64),1)
  line(g,[-8,3,8,15,21,0],ink,15);line(g,[-8,3,8,15,21,0],c,10)
  art(g,'M6 -3Q3 -22 19 -31L19 -13 31 -29Q44 -4 23 5Q14 9 6 -3Z',grad(g,-28,35,sun,c,'#982745'),ink,3)
  art(g,'M10 -10Q7 -20 16 -26',null,cream,2.2)
  g.restore()
}
function greatWings(g,d,dragon,t,pulse){
  at(g,20*d,-24,d,d*(sin(t*4)*.14-pulse*.47),1)
  if(dragon){
    art(g,'M-3 3Q10 -47 32 -52Q53 -45 65 -20Q45 -26 44 -4Q23 -9 22 14Q9 6 1 22Z',
      grad(g,-49,67,'#f980ff','#8633b0','#511967'),ink,3.4)
    art(g,'M-1 5L32 -52 61 -25M32 -52L43 -5M31 -50L21 11',null,'#461d62',3.8)
    art(g,'M22 -38L33 -61 33 -51 39 -48Z',sun,ink,1.7)
  }else{
    for(let i=0;i<5;i++){
      at(g,3,-12-i*2,.91,-.28+i*.32)
      art(g,'M-2 -2Q14 -28 50 -31Q48 -14 31 -11L35 -7Q18 -1 8 10Z',grad(g,-31,42,cream,'#abf5fc','#597fe0'),ink,2.6)
      art(g,'M4 0L39 -26 20 -7Z','#ffffffae');g.restore()
    }
  }
  g.restore()
}
function horns(g,d,ice){
  at(g,11*d,-40,d,0,1)
  if(ice){
    const path='M-1 -1Q20 -16 17 -39M10 -18L28 -27 35 -39M21 -24L24 -35M11 -16L8 -31'
    art(g,path,null,ink,7);art(g,path,null,'#b9fbff',4.1)
    diamond(g,17,-40,5,cream)
  }else{
    art(g,'M0 3Q17 -9 30 -32Q34 -11 26 3L11 11Z',grad(g,-27,37,cream,gold,'#b34459'),ink,3)
    line(g,[18,-14,29,-9],brass,1.9);line(g,[12,-6,26,0],brass,2.6)
  }
  g.restore()
}
const bossColors=[
  ['#afe15f','#25594a'],['#ff8356','#a42b4a'],['#f9aa3a','#8c3d3a'],['#aceaff','#3964b3'],
  ['#f583f4','#6c3d98'],['#ed783d','#53273f'],['#fff5cf','#518ace'],['#c05ce4','#502373']
]
function bloom(g,x,y,r){
  at(g,x,y,r/12)
  for(let i=0;i<6;i++){g.rotate(TAU/6);oval(g,0,-6,4.4,6.4,'#ffefb0',brass,1.2)}
  oval(g,0,0,5.4,5.3,'#ff8748',brass,1.7);g.restore()
}
export function monarch(g,j,t,charge=0){
  const [c,shade]=bossColors[j],h=sin(t*4)
  if(j===2){
    for(let n=0;n<7;n++){
      const p=n/6,x=30+20*sin(p*PI)-34*p
      oval(g,x,-25-p*58,10,10,grad(g,-35-p*58,21,gold,shade),ink,3)
    }
    at(g,-6,-80,1,.16*h)
    art(g,'M0 -8Q-23 -14 -33 18L-13 4 -3 9Z',gold,ink,3)
    star(g,-30,16,9,'#fff5ad');g.restore()
  }
  for(const d of [-1,1]){
    if(j===1||j===2)claw(g,d,charge,c,t)
    if(j===6||j===7)greatWings(g,d,j===7,t,charge)
    if(j===3||j===7)horns(g,d,j===3)
    if(j===0||j===5){
      at(g,d*33,-16+d*h*5-charge*14,d,.03,1)
      art(g,'M-10 -18L12 -24 19 -12 17 12 3 17 -9 10Z',grad(g,-22,39,j?gold:c,j?'#726078':'#82603c',shade),ink,3)
      for(let i=0;i<3;i++)line(g,[i*6-4,3,i*6-4,11],ink,2)
      line(g,[-8,-10,15,-13],j?'#ff6133':'#c4f46f',4)
      g.restore()
    }
    oval(g,d*15,-1+d*h*3,11,6,shade,ink,3)
  }
  at(g,0,-26+h*2)
  art(g,'M-26 10Q-36 -12 -19 -25L0 -33 24 -25Q36 -13 26 11Q12 27 0 26Q-20 27 -26 10Z',grad(g,-27,54,c,shade),ink,3.2)
  if(j===0){
    for(let n=-2;n<=2;n++){
      at(g,n*10,-21+2*n*n,1,n*.38)
      art(g,'M0 -21Q-22 -8 0 16Q20 0 0 -21Z','#64b958','#285545',2)
      line(g,[0,-18,0,8],'#cff984',1.9);g.restore()
    }
    bloom(g,-19,-25,9);bloom(g,10,-29,7)
    art(g,'M-16 13L0 23 18 13 11 26 -6 28Z','#c1e969',ink,2)
  }else if(j===1||j===2){
    art(g,'M-27 5L-32 -14 -13 -30 9 -32 31 -19 26 4 12 -5 1 4 -10 -4Z',
      grad(g,-30,31,sun,c,shade),ink,2.5)
    line(g,[-24,-11,-3,-18,22,-13],cream,2)
    if(j===1){
      for(let i=-1;i<=1;i++)oval(g,i*8,-22+Math.abs(i)*4,6,6,'#fff6f5','#ab5d68',1.5)
    }else diamond(g,0,-16,10,red,ink,2)
  }else if(j===3){
    art(g,'M-34 -13L-40 -25 -16 -20 0 -4 20 -22 39 -25 31 -10 19 -5 8 6 0 20 -8 8 -16 -4Z','#fffce3',ink,2)
    diamond(g,0,-12,10,cyan,ink,2)
  }else if(j===4){
    oval(g,0,-17,46,12,'#72d6b9',ink,3)
    art(g,'M-47 -17Q-36 -48 -15 -53L4 -59Q35 -56 47 -17Q1 -6 -47 -17Z',
      grad(g,-57,47,'#ffb7df','#d550ba','#712b8b'),ink,3)
    for(let n=-2;n<=2;n++)oval(g,n*15,-35+Math.abs(n)*4,6.5,5.5,n%2?'#80f8db':cream)
    line(g,[-36,-17,-5,-13,31,-16],'#f6dbff',2)
    line(g,[28,19,40,-32],ink,7);line(g,[28,19,40,-32],gold,3)
    diamond(g,40,-33,11,'#67ffce',ink,2);glow(g,40,-33,23,'#7cfbff99')
  }else if(j===5){
    art(g,'M-29 8L-32 -20 -17 -38 14 -38 31 -20 28 9 12 22 -12 21Z',grad(g,-38,59,'#ad8c76','#593956','#34273b'),ink,3.4)
    art(g,'M-29 4L-23 -7 -6 -3 0 -14 8 -5 23 -8 28 4 10 13 -9 13Z','#ed4828',ink,2)
    for(let n=-1;n<=1;n++)box(g,n*9-3,-30,6,15,3,'#ff952d',ink,1.6)
    diamond(g,0,18,9,gold,ink,2);glow(g,0,10,27,'#ff663789')
  }else if(j===6){
    art(g,'M-25 -9L-32 -26 -21 -22 -19 -32 -6 -29 1 -37 21 -31 17 -23 30 -27 24 -8 8 -2 0 9 -10 -4Z',
      grad(g,-34,40,cream,'#b3eafe'),ink,2.4)
    art(g,'M-8 10L0 4 11 11 2 22Z',gold,ink,2.5)
  }else{
    art(g,'M-27 -16L-35 -33 -15 -31 0 -44 13 -31 35 -32 27 -14 5 1 -8 -3Z',
      grad(g,-42,48,'#a554e9','#3d245a'),ink,3)
    diamond(g,0,-14,10,'#ed7dd6',ink,2)
    art(g,'M-18 13Q0 6 18 13L11 23 -13 22Z','#763190',ink,2.6)
    for(const d of [-1,1])poly(g,[d*6,14,d*12,14,d*9,19],cream)
  }
  if(j!==4){
    at(g,0,j===5?-37:-29,.81)
    art(g,'M-15 4L-20 -14 -8 -8 0 -21 8 -9 20 -14 15 4Z',grad(g,-20,26,sun,gold,'#d17632'),ink,3)
    diamond(g,0,-4,6,'#da2861',ink,1.6);g.restore()
  }
  at(g,0,j===5?1:2,1.32)
  gaze(g,charge>.2?'#ff584b':'#fff792')
  g.restore()
  if(j!==6&&j!==7)art(g,'M-6 14L-2 11 0 13 3 11 6 14',null,ink,2)
  if(charge>0)glow(g,0,-5,53,'#ff535658')
  g.restore()
}
export function creature(g,u,x,y,s,t,fx){
  const [id,type,hp,maxHp]=u,ice=u[5]>s.tick,frozen=u[6]>s.tick
  const boss=type===3,j=campaign(s)?s.stage:0
  const [base,shade]=hides[j]
  const age=s.tick-u[7],flash=age>=0&&age<4
  const z=boss?1.04:type===2?1.03:type===1?.86:.95
  const time=t*7.11+id*4,hover=frozen?0:sin(time)*2
  const flashScale=flash&&!fx.reduceMotion?.91+age*.023:1
  const warning=boss&&s.boss?.warn
  at(g,x,y+6,z*flashScale)
  oval(g,0,3,boss?38:24,boss?12:8,'#3a1e4490')
  if(s.foam>s.tick)oval(g,0,-15,boss?49:35,boss?51:34,'#57e4944f','#94ffb5',3)
  if(s.sprint>s.tick)for(let k=0;k<3;k++)line(g,[-33,-9-k*9,-56+k*9,-9-k*9],cyan,2.3)
  if(boss){
    if(warning){
      const wave=1+sin(t*9)*.05
      oval(g,0,-4,62*wave,26*wave,'#f5494170','#fff49b',3.4)
    }
    monarch(g,campaign(s)?j:s.wave===5?7:0,t,warning?1-(warning-s.tick)/124:0)
  }else{
    at(g,0,(type===1?-22:-14)+hover)
    if(type===1)bat(g,time,j%2?'#fe7362':'#f37fd6',j%2?'#c43345':'#8e3073')
    else if(type===2)ironbug(g,time,j===5?'#ff8954':'#db6256','#7f2f45')
    else imp(g,j,time,base,shade)
    g.restore()
  }
  if(u[9]){
    // Gilded shoulder knot links the flanker to the portal it emerged from.
    at(g,-21,-15,.72,-.16)
    art(g,'M-10 -12L0 -16 10 -10 7 9 11 19 0 14 -10 19 -7 8Z','#892a4e',ink,2.6)
    diamond(g,0,-4,10,gold,ink,1.8);diamond(g,0,-4,6,'#ff567a');star(g,0,-5,4,cream)
    g.restore()
  }
  if(ice){
    oval(g,0,-17,boss?40:23,boss?41:22,boss?'#4ddefb24':'#42cfff4f',frozen?'#dcffff':'#a3f2ff',1.7)
    for(const x of frozen?[-17,6,18]:[14])diamond(g,x,-4,frozen?13:7,'#adf8ffe0','#ffffff',1.6)
  }
  if(flash){
    star(g,boss?26:12,boss?-11:-16,boss?14:17,bright[u[8]])
    oval(g,0,-17,boss?32:21,boss?28:19,boss?'#fffbd327':'#fffbd34f')
  }
  const bar=boss?-97:type===1?-58:-49,w=boss?91:44
  box(g,-w/2,bar,w,boss?11:7,3,'#382544')
  box(g,-w/2+1,bar+1,(w-2)*hp/maxHp,boss?9:5,2,ice?'#63f3ff':'#ff6b6e')
  if(boss&&guard(s)){
    const safe=guard(s)
    box(g,-w/2+1,bar+1,(w-2)*safe,9,2,'#403b7bc6')
    diamond(g,-w/2+(w-2)*safe,bar+5,7,sun,ink,2)
  }
  if(warning){
    at(g,0,11,.94)
    for(let i=0;i<2;i++){
      oval(g,(i*2-1)*14,0,12,12,ink,theme[i],2)
      if(s.boss.seal&(1<<i))line(g,[(i*2-1)*14-6,0,(i*2-1)*14-2,5,(i*2-1)*14+5,-5],bright[i],3.4)
      else rune(g,(i*2-1)*14,0,7,i)
    }
    g.restore()
  }
  g.restore()
}

