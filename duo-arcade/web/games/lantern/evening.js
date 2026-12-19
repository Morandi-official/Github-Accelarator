// A different river-light panorama closes each chapter. The sky, distant
// roofs and mountains are painted once. Ripples, lanterns, travelling stars
// and the figures on the bridge animate on the nearest-neighbour layer.
import {min,max,abs,floor,round,cos,sin,sqrt,clamp,mix,TAU,chapter,rnd} from './lib.js'
import {sheet,box,dot,oval,ring,line,gem,glow,flare,ink,honey,cream,stream} from './tiles.js'
import {stamp,lantern} from './scenery.js'
import {sprite} from './people.js'

const palettes=[
 ['#31214f','#76588e','#f4a18a','#a35e8a','#744574','#4c315b','#422454','#ffc0c0'],
 ['#112847','#245779','#7dbeae','#31777f','#295670','#233a55','#19304e','#d9ffab'],
 ['#191851','#794994','#ff9577','#b65e8a','#6b3879','#432959','#231b56','#ffca7b'],
 ['#401c46','#ac445d','#ffb755','#ca594f','#853354','#542248','#361638','#ffc143'],
 ['#271b3c','#6a334a','#f98746','#b04d4d','#732f42','#4c2941','#291c37','#ffb45c'],
 ['#192960','#466eaa','#c8e9ed','#7ca3ca','#4f6da3','#334779','#17275c','#dbfbff'],
 ['#121440','#41367f','#bd82e8','#5b52a5','#3a337d','#28245b','#13113e','#a1fcff'],
 ['#243968','#e97889','#ffd294','#ec846b','#a45268','#6a3f62','#3d2761','#ffdaa2']
]
function pagoda(g,x,y,k,c,l){
  for(let j=0;j<4;j++){
    const w=k-j*2
    box(g,x-w+5,y-j*9-7,w*2-9,8,c)
    for(let n=-w+7;n<w-6;n+=3)box(g,x+n,y-j*9-6,2,3,l)
    for(let b=-w;b<=w;b++){
      const r=abs(b)/w
      box(g,x+b,y-j*9-10-round((1-r)*2+r**6*3),1,4,c)
    }
  }
  box(g,x,y-52,1,16,c);box(g,x-2,y-46,5,2,c);box(g,x-1,y-49,3,1,c)
  dot(g,x,y-52,l)
}
function backdrop(z){
  const g=sheet(320,180),r=stream(9001+z*172),p=palettes[z],moon=z===7?160:204+round(cos(z*1.8)*28)
  const sky=g.createLinearGradient(0,0,0,74)
  sky.addColorStop(0,p[0]);sky.addColorStop(.51,p[1]);sky.addColorStop(1,p[2])
  box(g,0,0,320,90,sky)
  for(let j=0;j<96;j++){
    const x=floor(r()*320),y=floor(r()*48)
    dot(g,x,y,y<24?'#fff5cb9f':'#ffc59c65')
  }
  glow(g,moon,36,p[7]+'96',47);oval(g,moon,36,13,13,'#fff1bc');oval(g,moon-1,35,11,12,'#fffbd3')
  if(z===1||z===6)oval(g,moon-6,32,12,12,p[1])
  for(let j=0;j<20;j++){
    const x=round(r()*300),y=round(r()*34)+19,n=round(r()*25)+4
    box(g,x,y,n,1,'#ffddb37e');box(g,x+3,y+1,n*.6,1,'#ffefb35c')
    box(g,x-6,y+2,n*.5,1,'#fbf0cc4a')
  }
  for(let layer=0;layer<3;layer++)for(let x=0;x<320;x++){
    const base=54+layer*7,v=x*.054+z*1.22+layer*1.02
    const y=round(base+sin(v)*4+cos(v*.55)*6+sin(v*3.7)*1.5+r()*2)
    box(g,x,y,1,88-y,p[layer+3])
    if(layer===2&&x%3===1){
      const k=round(r()*5)
      for(let j=0;j<k;j++)box(g,x-round(j/3),y-k+j,round(j/3)*2+1,1,p[5])
    }
    if(z===5&&layer===0&&y<49)box(g,x,y,1,51-y,'#d0ecffc3')
  }
  if(z===6){
    for(let j=0;j<3;j++){
      const x=59+j*103,y=28+j*6
      for(let k=0;k<11;k++)box(g,x-14+k,y+k,28-k*2,1,p[4])
      box(g,x-13,y,26,2,p[7]);box(g,x+4,y+5,1,11,p[7])
    }
  }
  for(let j=0;j<32;j++){
    const x=round(j*10+r()*9),y=66+round(r()*7),w=6+floor(r()*8)
    box(g,x-w,y,w*2,10,p[6])
    for(let n=0;n<w;n+=4)box(g,x-w+1+n*2,y+2,2,3,r()<.32?'#ffd679':'#eb8e58')
    for(let b=-w-2;b<=w+2;b++)box(g,x+b,y-3-round((1-abs(b)/(w+2))*4),1,5,p[6])
  }
  pagoda(g,75+6*(z%3),69,15,p[6],honey)
  const water=g.createLinearGradient(0,75,0,127)
  water.addColorStop(0,p[4]);water.addColorStop(.47,p[6]);water.addColorStop(1,p[0])
  box(g,0,74,320,106,water)
  box(g,0,74,320,1,p[2])
  for(let j=0;j<480;j++){
    const x=round(r()*319),y=round(75+r()*75)
    box(g,x,y,round(r()*7)+1,1,r()>.55?'#36173d56':'#feebd629')
    if(j<85)box(g,moon+round((r()-.5)*(y-54)),y,round(r()*6)+1,1,p[7]+'74')
    if(j<115)box(g,x,round(75+r()*8),1+r()*5,1,'#fca07170')
  }
  return g.canvas
}
function bridge(g,z,t){
  const p=palettes[z]
  const deck=x=>105+round(((x-160)/146)**2*10)
  for(let x=2;x<318;x++){
    const y=deck(x)
    box(g,x,y,1,8,'#643245');box(g,x,y,1,3,'#ba5743')
    if(x%4!==0)box(g,x,y,1,2,'#eb9357')
    box(g,x,y-7,1,2,'#70273b');box(g,x,y-12,1,2,'#8f2937')
    dot(g,x,y-13,'#f59048')
    box(g,x,y+10,1,1,'#ab4744')
    if(x%26===4){
      box(g,x-2,y-15,5,16,'#722137');box(g,x-1,y-15,2,16,'#eb4d37')
      box(g,x-2,y-17,5,3,ink);gem(g,x,y-18,2,2,honey)
      box(g,x-2,y+6,5,35,'#421b37');box(g,x-1,y+6,1,35,'#8b3641')
    }
  }
  for(const x of [42,104,216,278]){
    const y=deck(x)
    box(g,x-2,y-38,4,41,'#601f33');box(g,x-1,y-38,1,41,'#ed5131')
    box(g,x-4,y-40,9,3,ink);box(g,x-2,y-41,5,1,honey)
    lantern(g,x,y-37,1);glow(g,x,y-32,'#ffbc5066',13)
  }
  sprite(g,'sora',141,106,2,'idle',t)
  sprite(g,'aka',179,106,1,'idle',t+.3)
  sprite(g,'fox',160,108,0,'idle',t+.1)
  for(const x of [54,80,239,265])sprite(g,'npc',x,deck(x)+1,x<160?2:1,'idle',t+x*.2,(x+z)%8)
  for(let x=2;x<318;x++){
    const y=deck(x)+6
    box(g,x,y,1,3,'#631734');dot(g,x,y,'#ec5733')
    if(x%26===4)box(g,x-1,y-2,4,5,'#c6372d')
  }
}
function fireworks(g,x,y,t,c){
  const u=t%4.8
  if(u<.62){line(g,x,y+25-u*41,x,y+31-u*41,cream);return}
  if(u>2.42)return
  const v=(u-.62)/1.8,r=19*(1-(1-v)**3)
  g.save();g.globalAlpha=1-v
  for(let j=0;j<16;j++){
    const a=j*TAU/16,q=x+cos(a)*r,p=y+sin(a)*r*.79+v*v*13
    line(g,q,p,q-cos(a)*2,p-sin(a)*2,c)
    dot(g,q,p,cream)
    if(j%2===0)dot(g,x+cos(a)*r*.53,y+sin(a)*r*.43+v*v*12,c)
  }
  g.restore()
}
export function evening(g,s,f){
  const z=chapter(s.scene),p=palettes[z],m=f.mem,t=f.now
  if(m.festival?.idx!==z){
    m.festival={idx:z,base:backdrop(z),canvas:sheet(320,180),trees:[0,3,4,2].map(v=>stamp({kind:'tree',v},z))}
  }
  const q=m.festival.canvas
  q.drawImage(m.festival.base,0,0)
  if(!f.reduceMotion){
    fireworks(q,123,43,t,p[7]);fireworks(q,249,34,t+2.6,'#ffbd80')
    if(z===6||z===7){
      const k=(t*.34)%1
      line(q,194-65*k,16+27*k,204-65*k,12+27*k,'#f5ebff')
      flare(q,194-65*k,16+27*k,cream,2)
    }
  }
  for(let j=0;j<42;j++){
    const x=round((j*57+t*4.7)%344)-12,y=round(76+(j*11%37)*.45+sin(t*1.6+j))
    box(q,x-3,y,7,1,'#733641');box(q,x-1,y-4,3,4,honey)
    box(q,x,y-3,1,2,cream);box(q,x-1,y+2,4,1,'#f8b86f72')
    if(j%3===0)glow(q,x,y-1,'#ffce603e',7)
  }
  bridge(q,z,t)
  for(let j=0;j<4;j++){
    const r=m.festival.trees[j],x=j<2?j*23:316-(j-2)*17,y=111+j%2*8
    q.drawImage(r.pic,x-r.x,y-r.y)
  }
  for(let j=0;j<22;j++){
    const x=(rnd(z,j)*337+8*t)%337-8,y=(rnd(2*z+3,j)*131+6*t)%131-6
    dot(q,x,y,p[7]);if(j%3===1)dot(q,x+1,y+1,honey)
  }
  g.imageSmoothingEnabled=false;g.drawImage(q.canvas,0,0,1280,720)
}
