import {max,min,abs,hypot,round,floor,sin,cos,PI,TAU,clamp,mix,rnd,chapter,tone} from './lib.js'
import {courts,inside,dirs,adjacent,shut,onPad,coord,needed,plan} from './court.js'
import {sprite} from './people.js'
import {box,dot,line,ring,oval,gem,flare,glow,sheet,palette,ink,cream,honey} from './tiles.js'
import {path,frame,label,disk,kite,flower,chip,divider,icon,gold,navy,pale,paper,panel,muted,inner,deep,edge} from './ui.js'

const tileSize=34,X=334,Y=222,C=68
const dpad=[[182,300],[264,382],[182,464],[100,382]]
export function courtTouch(s,e,f){
  const m=s.g.court,j=f.seat,p=m.pos[j]
  let d=dpad.findIndex(([x,y])=>hypot(e.x-x,e.y-y)<49)
  if(e.x>=988&&e.x<=1226&&e.y>423&&e.y<540)d=4
  if(d<0&&e.x>=X&&e.y>=Y&&e.x<X+9*C&&e.y<Y+5*C){
    const k=floor((e.x-X)/C)+9*floor((e.y-Y)/C)
    d=dirs.findIndex((_,t)=>adjacent(p,t)===k)
  }
  if(d<0||s.g.b===3)return
  f.mem.keyTime=f.now;f.mem.courtKey=d;f.sound('tap');f.buzz(6)
  return {k:'garden',v:d}
}
function stone(g,x,y,k,c){
  box(g,x,y,33,32,c[7]);box(g,x+1,y,31,31,c[8]);box(g,x+2,y+1,29,1,c[9])
  box(g,x,y+31,33,3,'#342743');box(g,x+2,y+29,29,2,c[7])
  for(let j=0;j<6;j++){
    const u=x+round(rnd(k*37,j)*26)+2,v=y+round(rnd(k*61,j)*22)+3
    box(g,u,v,2,1,j%2?c[7]:c[9])
  }
  for(const dx of [3,29])for(const dy of [4,26])dot(g,x+dx,y+dy,c[9])
}
function arch(g,x,y,t,locked,lit){
  const c=locked?lit?'#e19848':'#af3b4f':'#2c8069',d=locked?lit?'#ffed90':'#ff7766':'#6bcf9b'
  for(const v of [-11,10]){
    box(g,x+v-1,y-11,4,22,ink);box(g,x+v,y-9,2,19,c);box(g,x+v,y-9,1,17,d)
    box(g,x+v-2,y+9,6,3,ink)
  }
  box(g,x-14,y-6,29,3,c);box(g,x-12,y-11,25,3,d)
  for(let q=-15;q<=15;q++)box(g,x+q,y-13-round((q/15)**4*2),1,3,ink)
  if(locked){
    box(g,x-8,y-3,17,13,lit?'#f9c97155':'#a42a46a8')
    for(let j=-7;j<8;j+=4)box(g,x+j,y-3,2,14,c)
    gem(g,x,y+1,5,6,ink);gem(g,x,y+1,4,5,d);gem(g,x,y+1,2,3,cream)
    if(lit)glow(g,x,y,'#ffb54288',15)
  }
}
function light(g,x,y,j,t){
  const c=tone(j)
  const u=y+round(sin(t*2.6+x))
  glow(g,x,u,c+'91',16)
  oval(g,x,y+9,7,2,'#3928417a')
  box(g,x-3,u-8,7,17,ink);box(g,x-6,u-6,13,12,ink)
  box(g,x-5,u-5,11,10,c);box(g,x-3,u-6,7,12,c)
  box(g,x-1,u-5,3,11,'#fffce3');box(g,x-3,u-1,7,3,cream)
  box(g,x-3,u-8,7,1,honey);box(g,x,u+8,1,4,c)
  flare(g,x+7,u-8,cream,2)
}
function courtBoard(s,f,z,m,plan1){
  const g=f.mem.garden??=sheet(306,170),t=f.now,c=palette[chapter(s.scene)]
  box(g,0,0,306,170,c[11])
  for(let k=0;k<45;k++){
    const [u,v]=coord(k),x=u*34,y=v*34,type=z.map[k]
    if(type==='#'){
      for(let a=0;a<6;a++){
        const px=x+round(rnd(13+k,a)*20)+2*sin(t*2+k+a),py=y+2+rnd(71+k,a)*28
        box(g,px,py,6,1,c[13]);box(g,px+4,py+1,4,1,c[12])
      }
      if(k%4===0)flare(g,x+15,y+17+round(sin(t+k)*4),c[14],1)
      continue
    }
    stone(g,x,y,k,c)
    if(type==='G')arch(g,x+16,y+15,t,shut(z,m,k),onPad(z,m,0)||onPad(z,m,1))
    else if(type==='o'){
      oval(g,x+16,y+15,13,10,'#63503a');oval(g,x+16,y+15,10,8,'#ad7841')
      ring(g,x+16,y+15,12,9,cream);ring(g,x+16,y+15,10,7,honey)
      gem(g,x+16,y+15,5,6,cream);gem(g,x+16,y+15,3,4,honey)
      glow(g,x+16,y+15,'#ffd49088',17)
    }
  }
  for(let j=0;j<z.lights.length;j++){
    if(m.keys&(1<<j))continue
    const [k,i]=z.lights[j],[x,y]=coord(k)
    light(g,x*34+16,y*34+15,i,t)
  }
  for(const i of [1-f.seat,f.seat]){
    const [x,y]=coord(m.pos[i]),same=m.pos[0]===m.pos[1]
    const px=x*34+16+(same?(i?7:-7):0),py=y*34+28
    oval(g,px,py-1,9,3,'#2d1b435c')
    if(z.map[m.pos[i]]==='o'){
      glow(g,px,py-12,'#ffcc5388',18)
      ring(g,px,py-2,13,4,cream)
    }
    sprite(g,i?'aka':'sora',px,py,0,m.cool[i]>0?'walk':'idle',t)
    box(g,px-6,py,13,2,ink);box(g,px-5,py,11,1,tone(i))
  }
  if(plan1.next>=0){
    const [q,r]=coord(plan1.next),x=q*34,y=r*34,h=tone(f.seat)
    const a=round(sin(t*3))+2
    for(let j=0;j<4;j++){
      const u=x+(j%2===0?1:31),v=y+(j<2?1:29)
      line(g,u,v,u+(j%2===0?1:-1)*(5+a),v,h)
      line(g,u,v,u,v+(j<2?1:-1)*(5+a),h)
    }
  }
  return g.canvas
}
export function courtView(g,s,f){
  const m=s.g.court,z=courts[m.id],i=f.seat,a=plan(m)[i],p=tone(i),t=f.now
  const done=s.g.b===3
  box(g,0,0,1280,720,'#150f2d9e')
  frame(g,37,82,1206,574,panel,gold,true)
  label(g,77,131,'灯庭  ·  '+z.name,31,gold,'left',720,255,true)
  label(g,640,130,'点方向键或邻格，收集自己颜色的灯笼',27,paper)
  label(g,1202,131,(i?'朱音':'叶澄')+'  ·  我',26,p,'right')
  divider(g,80,163,1120)
  label(g,640,192,'一人站在金环上，另一人就能穿过红门。门穿过后常开。',23,gold)
  frame(g,X-8,Y-8,C*9+16,C*5+16,deep,edge)
  g.drawImage(courtBoard(s,f,z,m,a),X,Y,C*9,C*5)
  for(let d=0;d<4;d++){
    const [x,y]=dpad[d],on=f.mem.courtKey===d&&t-f.mem.keyTime<.18
    const next=adjacent(m.pos[i],d),ok=inside(z,next)
    const hint=a.d===d&&f.mem.courtKey===4
    disk(g,x,y,39,on?p:inner,hint?p:ok?gold:'#55435a',3)
    g.save();g.translate(x,y);g.rotate(d*PI/2)
    path(g,[-15,6,0,-10,15,6],on?navy:ok?paper:muted,6);g.restore()
  }
  kite(g,182,382,12,16,p)
  label(g,1101,272,'已点亮',25,pale)
  for(const n of [0,1]){
    const count=z.lights.filter(q=>q[1]===n).length
    label(g,1101,325+n*50,(n?'朱音':'叶澄')+'   '+(count-needed(z,m,n).length)+' / '+count,27,tone(n))
  }
  chip(g,995,433,211,79,'提示一步',f.mem.courtKey===4&&t-f.mem.keyTime<.26,p,26)
  const hint=done?'灯庭已亮，回到战场':a.hold?'保持站位，让同伴先过门':a.wait?'等同伴踩住金环后再过门':a.helper?'去踩金环，帮同伴开门':a.d<0?'你的灯已点亮，留意同伴的开门请求':'沿亮角提示前进，也可自己选择路线'
  label(g,640,608,hint,27,done?gold:p)
}
