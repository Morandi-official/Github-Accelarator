import {TAU,PI,sin,cos,floor} from './world.js'
import {HERO,SKY,gradient,ellipse,halo,circle,line,curve,sparkle,diamond,polygon} from './sky.js'

const gild='#ffe8a8',star='#fffbec',night='#171838'
function whale(g,k,c,t){
  const v=-6+sin(t*5)*7
  g.save();g.translate(-18,v);g.rotate(sin(t*5)*.38)
  polygon(g,k.edge,-15,-9,-4,-5,0,2,0,11,-9,12,-5,2)
  line(g,k.hot,1.8,-15,-9,-4,-5,0,2,-5,9);g.restore()
  g.beginPath();g.moveTo(-19,v);g.bezierCurveTo(-7,-6,-7,-18,11,-14)
  g.bezierCurveTo(26,-11,25,7,14,10);g.bezierCurveTo(-4,16,-16,6,-19,v)
  g.fillStyle=gradient(g,-15,28,k.hot,k.main,k.dark);g.fill()
  curve(g,-18,v,-13,-1,-2,-23,15,-12,k.light,1.8)
  curve(g,-13,4,-4,10,13,15,21,3,k.light,4)
  curve(g,-6,6,3,8,11,13,20,4,gild,1)
  polygon(g,k.edge,2,1,-10,19,-9,4)
  line(g,gild,1.6,-10,19,2,1)
  ellipse(g,12,-3,4.2,4,night);ellipse(g,13,-4,1.8,1.8,star)
  for(let i=0;i<3;i++)diamond(g,-8+i*5,-4-sin(i)*2,1.4,2.3,gild)
  sparkle(g,4,-13,5,c.shine)
}
function moth(g,k,c,t){
  const flap=.74+.25*sin(t*9)
  for(const d of [-1,1]){
    g.save();g.scale(d*flap,1)
    polygon(g,k.dark,0,3,9,-15,29,-22,24,-6,17,2,23,11,17,17,13,14,8,20)
    polygon(g,k.main,0,3,12,-14,27,-20,21,-6,15,2,22,10,18,15,13,12,8,18)
    polygon(g,k.hot,0,3,15,-11,27,-20,19,-6)
    line(g,gild,1.5,0,1,11,-15,29,-22,24,-6,14,2,0,3,12,10,8,19)
    ellipse(g,16,-8,5,4,c.ink,-.6);diamond(g,16,-8,2.3,3.2,k.light)
    diamond(g,15,7,3.1,4.4,gild)
    curve(g,8,17,17,25,21,15,26,12+sin(t*5)*5,k.hot,1.35)
    curve(g,0,-5,4,-14,4,-17,10,-22,gild,1.5)
    g.restore()
  }
  diamond(g,0,3,5.3,14,night);ellipse(g,0,-4,6.4,6.7,night)
  for(const d of [-1,1])ellipse(g,d*2.6,-5,1.3,2,gild)
  diamond(g,0,5,2.7,5,k.hot)
}
function bird(g,k,c,t){
  const a=sin(t*8)
  for(let j=0;j<3;j++){
    const h=6+j*4+sin(t*5+j)*2
    curve(g,-6,3,-20,4,-21,h-1,-36+j*4,h,k.hot,3-j*.7)
    diamond(g,-36+j*4,h,1.7,2.7,star)
  }
  polygon(g,gild,14,-11,25,-6,11,-4)
  ellipse(g,0,0,15,12,k.main)
  ellipse(g,6,-2,12,12,star,-.3)
  polygon(g,star,4,-6,-1,-17,6,-13,1,-20,15,-11)
  line(g,k.edge,2,13,-9,2,-6,-5,-8)
  ellipse(g,11,-8,2.7,2.7,night);ellipse(g,12,-9,1,1,star)
  g.save();g.translate(-4,2);g.rotate(.25+a*.9)
  for(let j=0;j<4;j++){
    ellipse(g,-10+j*2,-4+j*3,14-j,4.5,j%2?k.light:k.hot,.41)
    line(g,gild,1.2,-19+j*3,-5+j*3,-4,1+j*2)
  }
  ellipse(g,0,0,7,7,k.main);sparkle(g,0,0,5,gild);g.restore()
}
function cat(g,k,c,t){
  const v=sin(t*4)*4
  curve(g,-9,9,-33,17,-34,-11+v,-22,-14+v,k.dark,7)
  curve(g,-29,v,-29,-9+v,-28,-12+v,-22,-14+v,k.hot,6)
  diamond(g,-21,-15+v,3.1,5,gild)
  ellipse(g,-5,5,13,10,k.edge)
  for(let j=0;j<2;j++)ellipse(g,1+10*j,11+j*3,4,4.5,k.light)
  ellipse(g,6,1,14,10,k.main)
  for(const d of [-1,1]){
    polygon(g,k.main,6+d*12,-2,6+d*14,-20,6+d*3,-8)
    polygon(g,k.hot,6+d*11,-6,6+d*12,-15,6+d*5,-7)
  }
  ellipse(g,6,-3,13,10,night)
  for(const d of [-1,1]){
    ellipse(g,6+d*6,-3,2.2,3.3,k.hot);ellipse(g,6+d*6.5,-4,1,1.2,star)
    line(g,gild,1,6+d*8,1,6+d*17,-2)
  }
  circle(g,6,-10,4,gild,2,-.43,PI+.43);ellipse(g,5,7,3,3,gild)
  sparkle(g,6,-15,3.4,star)
}
const silhouettes=[whale,moth,bird,cat]
export function spirit(g,z,i,x,y,t,scale=1,dir=1){
  const c=SKY[z],k=HERO[i]
  g.save();g.translate(x,y);g.scale(dir*scale,scale)
  halo(g,0,0,44,k.hot,.42)
  g.rotate(.09*sin(3*t))
  silhouettes[z](g,k,c,t)
  g.restore()
}
export function follow(g,s,p,i,x,y,t){
  if(!s.sigils)return
  const z=floor((31-Math.clz32(s.sigils))/3)
  const u=x-p.face*(58+4*sin(t*3)),v=y-77+sin(t*3.5)*5
  spirit(g,z,i,u,v,t,.81,p.face)
  const stars=(s.sigils>>(3*z))&7
  for(let j=0;j<3;j++)if(stars&(1<<j)){
    const a=j*TAU/3+t*1.7
    sparkle(g,u+cos(a)*26,v+sin(a)*12,3.7,'#fff1b9')
  }
}
