import {TAU,PI,sin,cos,abs,min,max,clamp} from './world.js'
import {gradient,ellipse,halo,circle,polygon,line,curve,diamond,sparkle,HERO} from './sky.js'

const ivory='#fff6dd',metal='#f7bf76',night='#161937'
function leg(g,k,hip,knee,foot,front){
  const [x,y]=knee,[u,v]=foot
  line(g,k.dark,11,hip,-29,x,y,u,v-3)
  line(g,front?'#cec8db':k.edge,5,hip,-28,x,y)
  line(g,front?k.main:k.dark,7,x,y,u,v-5)
  line(g,metal,2.6,x-4,y+1,x+4,y+2)
  line(g,night,7,u,v-4,u+6,v-2)
  line(g,front?ivory:metal,1.8,u-3,v-1,u+9,v-1)
  polygon(g,metal,u+4,v-2,u+10,v-7,u+9,v-2)
}
function cape(g,k,i,lift,flow){
  g.beginPath();g.moveTo(0,-53)
  g.bezierCurveTo(-28,-51,-31,-20-lift,-63-flow,-26-lift)
  g.quadraticCurveTo(-49,-11-lift,-34,-17-lift*.55)
  g.quadraticCurveTo(-18,-2,-5,-18)
  g.lineTo(6,-44);g.closePath()
  g.fillStyle=gradient(g,-58,46,k.main,k.edge,k.dark);g.fill()
  curve(g,-6,-49,-21,-38,-35,-12-lift,-56-flow,-23-lift,k.hot,2.1)
  curve(g,-11,-51,-24,-42,-29,-22-lift,-47-flow,-25-lift,k.light+'a0',1.3)
  curve(g,-6,-40,-17,-21,-18,-12,-34,-17-lift*.55,metal,1.3)
  polygon(g,k.edge,-11,-44,-16,-21,-33,-21-lift*.73,-22,-29)
  diamond(g,-34,-23-lift*.62,3,6,'#ffe09a')
  if(i)circle(g,-23,-28-lift*.5,5,k.hot,2,-1.45,2.7)
  else sparkle(g,-23,-28-lift*.5,6,k.light)
  curve(g,-7,-44,-19,-31,-20,-19,-29,-18-lift*.43,k.main,2.3)
  line(g,k.light,1.3,-53-flow,-24-lift,-59-flow,-26-lift)
}
function mask(g,k,i,blink){
  ellipse(g,-1,-63,20.5,19,k.dark)
  ellipse(g,-2,-66,18,16,k.edge)
  // Engraved crescent visor. The warm traveler has a camellia clasp,
  // the cool one wears a split feather that follows the shape of a comet.
  g.beginPath();g.moveTo(-9,-73)
  g.quadraticCurveTo(6,-89,24,-73)
  g.lineTo(22,-57);g.quadraticCurveTo(10,-48,-5,-47)
  g.quadraticCurveTo(-9,-53,-9,-73)
  g.fillStyle=gradient(g,-82,35,'#fffdf1','#fbefdc','#cfae9d');g.fill()
  g.strokeStyle='#362453';g.lineWidth=1.1;g.stroke()
  line(g,'#fffbd5',1.6,-5,-48,13,-53,22,-59)
  line(g,'#ecb458',1.9,-5,-71,1,-68,6,-73,15,-74,22,-72)
  line(g,k.main,1.5,-4,-70,1,-67,6,-72,16,-73)
  polygon(g,k.main,1,-61,8,-71,20,-69,11,-61,4,-59)
  if(blink){
    polygon(g,ivory,0,-60,8,-70,21,-70,11,-60)
    line(g,night,2.6,3,-62,11,-62,19,-67)
  }else{
    polygon(g,night,1,-62,9,-69,21,-69,13,-62,5,-59)
    line(g,k.hot,2.3,7,-62,15,-66)
    ellipse(g,12,-65,1.35,1.45,'#ffffff')
  }
  line(g,k.main,1.5,4,-56,10,-57,15,-60)
  diamond(g,1,-54,1.8,2.6,'#ce7844')
  line(g,ivory,1.5,-4,-75,5,-79,13,-78)
  for(let j=0;j<3;j++)line(g,k.hot,1.6,-12-j*2,-61,-7,-56-j*2)
  if(i){
    for(let j=0;j<3;j++){
      const x=-19-j*4,y=-72-j*5
      line(g,metal,1.5,-10,-67,x-4,y)
      ellipse(g,x-5,y,2.4,2.4,k.hot)
    }
    for(let j=0;j<6;j++)ellipse(g,-15+cos(j*TAU/6)*6,-73+sin(j*TAU/6)*6,5,3.9,j%2?'#ff9055':'#ed3945',j*TAU/6)
    ellipse(g,-15,-73,3.8,3.8,'#ffc95a');sparkle(g,-15,-73,4.3,ivory)
    circle(g,-1,-80,5,metal,2.3,-.5,PI+.5)
    diamond(g,-1,-83,2.2,4.5,k.hot)
  }else{
    polygon(g,'#46c9f7',-10,-73,-30,-87,-17,-85,-3,-74)
    polygon(g,'#c5fbff',-10,-73,-23,-94,-14,-88,-5,-74)
    line(g,k.hot,1.6,-10,-73,-19,-91)
    line(g,metal,1.6,-11,-72,-23,-85)
    diamond(g,-18,-79,2.5,4.5,ivory)
  }
  circle(g,-10,-67,6,'#f9cc72',2)
  diamond(g,-10,-67,3,5,i?k.main:k.hot)
}
// Two immutable expressions per seat; cache the detailed linework at 2×.
function visor(g,m,i,blink){
  const doc=g.canvas?.ownerDocument
  if(!m||!doc)return mask(g,HERO[i],i,blink)
  const cache=m.visors??=[],n=i*2+Number(blink)
  if(!cache[n]){
    const c=doc.createElement('canvas');c.width=136;c.height=110
    const pen=c.getContext('2d')
    pen.scale(2,2);pen.translate(36,98);pen.lineJoin=pen.lineCap='round'
    mask(pen,HERO[i],i,blink)
    cache[n]=c
  }
  g.drawImage(cache[n],-36,-98,68,55)
}
function shoulder(g,k,stride,lit,flying,t){
  const u=lit?26:flying?23:18-4*abs(stride)
  const v=lit?-56:flying?-48:-35-stride*12
  line(g,k.dark,9,-5,-44,7,-35-stride*4,u,v)
  line(g,k.edge,6,-6,-46,7,-38-stride*4,u-3,v)
  line(g,metal,2.3,u-6,v-3,u-3,v+4)
  ellipse(g,u,v,4.5,4.3,k.dark)
  diamond(g,u+1,v-1,2.5,3.5,k.light)
  ellipse(g,-3,-43,6,7,k.main)
  line(g,metal,1.9,-8,-41,-3,-37,3,-41)
  if(lit){
    const x=u+7,y=v-11+sin(t*5)*2
    halo(g,x,y,23,k.hot,.65)
    diamond(g,x,y,6,9,k.hot)
    sparkle(g,x,y,6.4,ivory)
    circle(g,x,y,12,k.light+'b4',1.2)
  }
}
function plume(g,k,i,lift,t){
  for(let j=0;j<4;j++){
    const dy=sin(t*3+j)*4-j*4-lift*.24
    g.beginPath();g.moveTo(5,-70)
    g.bezierCurveTo(-13,-80-j*2,-25,-54+dy,-40+j*3,-74+dy)
    g.quadraticCurveTo(-33,-66+dy,-17,-79+dy)
    g.quadraticCurveTo(-6,-84,5,-70)
    g.fillStyle=j%2?'#f2e9da':'#a2b5ce';g.fill()
  }
  curve(g,-9,-68,-40,-60,-25,-80-lift*.39,-48,-72-lift*.47,k.light,1.1)
  const d=-30-lift*.35,b=-48+sin(t*4)*4-lift*.43
  curve(g,-15,-70,-22,-65,-23,-51-lift*.4,d,b,metal,1.7)
  diamond(g,d,b,2.9,5,k.hot)
  if(i){
    line(g,metal,1.25,-15,-71,-21,-54-lift*.34)
    diamond(g,-21,-53-lift*.34,2,4,ivory)
  }
}
export function figure(g,p,i,x,y,t,own,still,m){
  const k=HERO[i],run=min(1,abs(p.u)/280),phase=t*15+i*PI
  const stride=still?0:run*sin(phase),lit=p.ground&&p.n>0&&p.lit===p.n
  const lift=clamp(-p.v*.031,-9,21)+run*9+sin(t*3+i)*3
  if(p.ground){
    ellipse(g,x,y+2,27,6,'#0e123f66')
    if(own)ellipse(g,x,y,24,3,k.light)
  }
  halo(g,x,y-40,61,k.hot,.24)
  g.save();g.translate(x,y);g.scale(p.face*.89,.89)
  const bob=p.ground?abs(stride)*2+sin(t*3)*.95:0
  g.translate(0,-bob)
  if(!still){
    for(let j=0;j<2;j++){
      const d=j*16
      const end=-91-32*run-d,tail=sin(t*4+j)*10-lift-d*.52
      curve(g,-7,-49,-38,-32-lift,-68,-62+tail,end,-39+tail,k.tail+'62',j?3:8)
      curve(g,-7,-49,-38,-32-lift,-68,-62+tail,end,-39+tail,k.hot+'d7',j?1:2)
      if(p.air||run>.35)sparkle(g,end,-39+tail,j?3.5:6,k.light)
    }
  }
  cape(g,k,i,lift,sin(t*5)*3)
  const a=p.ground?[-9-stride*6,-15]:[-6,-21]
  const b=p.ground?[-12-stride*14,-2-max(0,stride)*5]:[-22,-15]
  leg(g,k,-6,a,b,false)
  const c=p.ground?[7+stride*10,-15]:[16,-27]
  const d=p.ground?[8+stride*15,-2-max(0,-stride)*5]:[11,-11]
  leg(g,k,4,c,d,true)
  g.translate(0,-29)
  g.rotate(run*.066+clamp(p.v*.000081,-.052,.05));g.translate(0,29)
  polygon(g,k.edge,-12,-49,5,-55,12,-36,20,-24,1,-27,-19,-17,-13,-31)
  polygon(g,i?'#fff0ce':'#ccd1e1',-14,-32,8,-36,19,-24,9,-26,1,-23,-17,-16)
  polygon(g,k.main,-12,-45,-2,-51,10,-35,4,-28,-23,-19)
  line(g,metal,1.8,-20,-20,3,-28,11,-34)
  diamond(g,-9,-26,2.4,3.7,k.light)
  line(g,k.dark,5,-13,-31,7,-36)
  line(g,metal,2.4,-12,-31,7,-36)
  diamond(g,-5,-32,3.2,4.5,k.hot)
  shoulder(g,k,stride,lit,!p.ground,t)
  line(g,k.collar,9,-11,-49,0,-46,12,-51)
  line(g,k.hot,1.8,-12,-46,-1,-42,10,-47)
  diamond(g,3,-45,3,6,'#ffe597')
  const tilt=lit?-.11:clamp(-p.v*.00017,-.085,.078)
  g.translate(0,-54);g.rotate(tilt+sin(2.1*t+i*.4)*.026);g.translate(0,54)
  plume(g,k,i,lift,t)
  visor(g,m,i,!still&&((t+i*1.56)%4.88>4.73))
  g.restore()
}
