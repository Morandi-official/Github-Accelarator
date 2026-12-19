import {TAU,PI,sin,cos,abs,max,clamp,rand,hour,region,role} from './world.js'
import {SKY,HERO,gradient,halo,box,ellipse,circle,line,curve,polygon,sparkle,diamond,label} from './sky.js'
import {circuit,owner,SPIRITS} from './weave.js'
import {spirit} from './spirits.js'

const X=316,Y=190,SPAN=108
const cx=f=>X+SPAN*f.x,cy=f=>Y+SPAN*f.y
const glyphs=['浅湾','水镜','群岛','桨影','摆渡','长街','初霜','飞瀑','溯风','流星','朔望','天河']
function cache(s,f){
  const q=s.knot,m=f.mem
  if(m.loom?.id!==q.id){
    m.pad=m.jump=null;m.dir=0;m.album=null
    m.loom={id:q.id,route:circuit(s),shots:[],turn:q.turn.slice(),steps:q.steps.slice(),flash:{},tipUntil:-1,finish:false}
  }
  return m.loom
}
// Socket turns are predicted immediately on the local board, then reconciled
// against this seat's accepted move count. Late packets cannot replay a turn.
function predict(q,f,b){
  const i=f.seat
  b.shots=b.shots.filter(a=>q.steps[i]<a.mark&&f.now-a.at<max(.8,(f.rtt||0)*4))
  if(!b.shots.length||q.finish)return q
  const state={turn:q.turn.slice()}
  for(const a of b.shots){
    const j=a.j,tile=b.route[j]
    if(owner(state,tile,j)===i)state.turn[j]=(state.turn[j]+1)%tile.size
  }
  return state
}
export function loomTouch(s,e,f){
  const q=s.knot
  if(q.finish||e.type!=='down')return
  const {x,y}=e,id=q.id,i=f.seat,b=cache(s,f)
  if(y<=103){
    if(x>=95&&x<277){f.buzz(7);f.sound('tap');return {k:'leave',id}}
    if(x>=997&&x<1186){f.buzz(7);f.sound('select');return {k:'guide',id}}
    return
  }
  const j=b.route.findIndex(tile=>abs(x-cx(tile))<54&&abs(y-cy(tile))<54)
  if(j<0)return
  const state=predict(q,f,b),tile=b.route[j]
  if(owner(state,tile,j)!==i){
    b.tip=tile.relay?'双色棱镜每转一次换人，轮到队友了':'这是队友的星盘，轻点自己颜色的星盘'
    b.tipUntil=f.now+1.4;f.sound('tick')
    return
  }
  b.tipUntil=-1
  b.shots.push({j,mark:q.steps[i]+b.shots.length+1,at:f.now})
  f.buzz(8);f.sound('note'+((j*2+i)%8))
  return {k:'turn',j,id}
}
function sockets(g,tile,own,ours,angle,lit,seam,flash,t){
  const k=HERO[own],c=k.hot
  const radius=46
  g.save();g.translate(cx(tile),cy(tile))
  if(lit)halo(g,0,0,75,k.hot,.36)
  if(ours)circle(g,0,0,radius+3,c+'99',1.5)
  ellipse(g,0,0,radius,radius,lit?k.edge:'#131837')
  circle(g,0,0,radius,c,ours?3:2)
  circle(g,0,0,40,ours?k.light+'9a':c+'66',1.4)
  // Gold pins mark the two target edges on every socket. The inner band
  // passes over them only when the tile has the right orientation.
  for(let d=0;d<4;d++){
    const x=cos(d*PI/2),y=sin(d*PI/2)
    if(tile.a===d||tile.b===d){
      diamond(g,x*45,y*45,6.5,6.5,'#ffe5a5')
    }else ellipse(g,x*37,y*37,2.5,2.5,c+'80')
  }
  g.rotate(angle*PI/2)
  const a=tile.a*PI/2,b=tile.b*PI/2,ax=cos(a)*48,ay=sin(a)*48,bx=cos(b)*48,by=sin(b)*48
  for(let j=0;j<3;j++){
    const col=j===0?'#11142e':j===1?lit?k.hot:k.main:lit?'#fff8dc':k.light+'d0'
    const w=j===0?19:j===1?14:4
    if(tile.size===2)line(g,col,w,ax,ay,bx,by)
    else curve(g,ax,ay,-ax*.2,-ay*.2,-bx*.2,-by*.2,bx,by,col,w)
  }
  g.rotate(-angle*PI/2)
  if(tile.relay){
    diamond(g,0,0,19,19,'#121638')
    polygon(g,HERO[0].hot,0,-15,-15,0,0,15)
    polygon(g,HERO[1].hot,0,-15,15,0,0,15)
    diamond(g,0,0,7,7,'#213154')
    sparkle(g,0,0,5.8,k.light)
  }else{
    ellipse(g,0,0,10,10,'#161635')
    if(seam)sparkle(g,0,0,9,k.light)
    else{
      circle(g,0,0,6,c,1.7,-PI*.67,PI*.43)
      polygon(g,c,-3,2,5,6,-2,9)
    }
  }
  if(lit&&ours)sparkle(g,25,-32,4.4+1.3*sin(t*3),k.light)
  if(flash>0){
    g.globalAlpha*=flash
    circle(g,0,0,50+(1-flash)*13,k.light,2.5)
  }
  g.restore()
}
function header(g,s,f,c){
  const i=f.seat,q=s.knot,h=hour(s),auto=q.auto&(1<<i)
  box(g,106,17,154,68,c.metal,28)
  box(g,108,19,150,64,c.ink,26)
  line(g,c.shine,3,149,41,139,51,149,61)
  label(g,'返回',196,53,27,c.shine)
  box(g,1020,17,154,68,auto?HERO[i].hot:c.metal,28)
  box(g,1022,19,150,64,auto?HERO[i].edge:c.ink,26)
  label(g,auto?'停下':'引路',1097,53,27,auto?HERO[i].hot:c.shine)
  label(g,'缀星 · '+glyphs[h],640,46,36,'#fff6d6')
  for(const d of [-1,1]){
    line(g,c.metal+'a8',2,640+d*137,46,640+d*211,46)
    diamond(g,640+d*137,46,4,7,c.shine)
    sparkle(g,640+d*225,46,9,c.shine)
  }
  const count=q.steps[0]+q.steps[1]
  label(g,'已转 '+count+' 次　·　'+q.ideal+' 次内点亮可获金星',640,99,22,'#ffedba')
}
function portal(g,z,d,f,t,lit){
  const i=d<0?0:1,k=HERO[i],x=640+d*480,y=cy(f),u=640+d*372
  line(g,k.hot,7,x,y,u,y)
  line(g,k.light,2,x,y,u,y)
  halo(g,x,y,105,k.hot,.45)
  ellipse(g,x,y,69,69,k.dark)
  circle(g,x,y,76,k.hot,1.4)
  circle(g,x,y,65,k.light,2.1)
  for(let j=0;j<8;j++){
    const a=j*PI/4+t*.25
    diamond(g,x+cos(a)*76,y+sin(a)*76,3,6,k.light)
  }
  spirit(g,z,i,x,y+sin(t*2)*4,t,1.61,-d)
  if(lit)sparkle(g,x-d*78,y,12,k.light)
}
function award(g,s,f,b,c,t){
  const q=s.knot,z=region(s),h=hour(s),d=s.t+2.3-q.finish
  const gold=s.flawless&1<<h
  if(!b.finish){b.finish=true;f.sound('bell');f.buzz(23)}
  g.save()
  g.globalAlpha=clamp((d-.11)*3.8,0,1)
  box(g,0,0,1280,720,'#090d26ef')
  const a=f.reduceMotion?1:1-(1-clamp(d*1.6,0,1))**3
  for(let j=0;j<2;j++){
    const r=role(j),k=HERO[j]
    const x=640+r*(92+(1-a)*406),y=308
    curve(g,x,y,640+r*224,502,640+r*331,67,640+r*693,337,k.hot+'55',12)
    curve(g,x,y,640+r*224,502,640+r*331,67,640+r*693,337,k.light,2)
    halo(g,x,y,184,k.hot,.35)
    spirit(g,z,j,x,y+sin(t*2+j)*8,t,2.12,-r)
    for(let l=0;l<21;l++){
      const b=l*2.4+(.2*t),w=181+rand(77+j,l)*468
      sparkle(g,640+abs(cos(b))*w*r,308+sin(b)*w*.48,3+rand(l,j)*7,k.light)
    }
  }
  circle(g,640,308,173,c.metal+'99',2)
  circle(g,640,308,182,c.metal+'99',1)
  sparkle(g,640,308,49*a,gold?'#ffe69d':'#cef8ff')
  label(g,(gold?'金星 · ':'星灵 · ')+SPIRITS[z],640,545,39,'#fff1be')
  label(g,'双星相连，'+SPIRITS[z]+'将伴你们同行。',640,607,26,c.fog)
  g.restore()
}
export function loom(g,s,f){
  const q=s.knot,b=cache(s,f),i=f.seat,z=region(s),h=hour(s),c=SKY[z]
  const route=b.route,state=predict(q,f,b),t=f.reduceMotion?0:s.t
  const col=HERO[i].hot
  box(g,0,0,1280,720,gradient(g,0,720,c.ink,c.sky,c.ink))
  halo(g,640,334,495,c.fog,.27)
  for(let n=0;n<84;n++)sparkle(g,rand(h,n)*1280,rand(h,110+n)*720,1+rand(n,3)*4,c.shine+'76')
  for(let j=0;j<4;j++)circle(g,640,353,241+j*83,c.shine+'2d',1.5)
  for(let j=0;j<12;j++){
    const a=j*PI/6+PI/12
    line(g,c.shine+'36',1,640+cos(a)*241,353+sin(a)*241,640+cos(a)*486,353+sin(a)*486)
  }
  if(q.steps[1-i]!==b.steps[1-i])f.sound(i?'note2':'note5')
  else if(q.steps[i]!==b.steps[i]&&q.auto&1<<i)f.sound(i?'note4':'note1')
  b.steps=q.steps.slice()
  let left=0,right=route.length-1
  while(left<route.length&&!state.turn[left])left++
  while(right>=0&&!state.turn[right])right--
  for(let j=0;j<route.length-1;j++){
    const a=route[j],e=route[j+1]
    const lit=j<left||j>=right,ink=j<left?HERO[0].hot:HERO[1].hot
    line(g,c.ink+'dd',18,cx(a),cy(a),cx(e),cy(e))
    line(g,lit?ink:c.shine+'97',lit?8:4,cx(a),cy(a),cx(e),cy(e))
    if(lit)line(g,'#fffde7',2,cx(a),cy(a),cx(e),cy(e))
  }
  portal(g,z,-1,route[0],t,left>0)
  portal(g,z,1,route.at(-1),t,right<route.length-1)
  let mine=0
  for(let j=0;j<route.length;j++){
    const tile=route[j],cur=state.turn[j],seat=owner(state,tile,j)
    if(cur&&seat===i)mine++
    if(b.turn[j]!==cur){
      b.flash[j]=f.now;b.turn[j]=cur
    }
    const flash=f.reduceMotion?0:clamp(1-(f.now-(b.flash[j]??-3))/.22,0,1)
    sockets(g,tile,seat,seat===i,cur-flash**3,j<left||j>right,!cur,flash,t)
  }
  box(g,0,0,1280,131,gradient(g,0,131,c.ink,c.ink+'cc',c.ink+'00'))
  box(g,0,575,1280,145,gradient(g,575,145,c.ink+'00',c.ink+'cf',c.ink))
  header(g,s,f,c)
  const hint=q.auto&(1<<i)?'引路中 · 轻点星盘即可接管':!mine?'已点亮自己的一侧，等队友接力':'轻点'+(i?'金':'蓝')+'色星盘顺时针旋转，让光路连通'
  label(g,f.now<b.tipUntil?b.tip:hint,640,616,28,col)
  label(g,z?'金色刻点标出光路　·　双色棱镜每转一次换人':'对齐两端的金色刻点　·　每个亮起的星盘都会点亮下一段',640,669,23,'#fff0c2')
  if(q.finish)award(g,s,f,b,c,t)
}
