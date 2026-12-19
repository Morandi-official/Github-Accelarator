import {max,min,sin,cos,PI,TAU,abs,rand} from './world.js'
import {halo,ellipse,circle,gradient,box,curve,line,polygon,diamond,sparkle,whale,wheel} from './sky.js'

// Layered plumage, bronze bearings and visible axial motion, all built from
// the same etched metal and reflected light as the platforms.
export function tideKeeper(g,x,y,t,c,d){
  g.save();g.translate(x+sin(t*.47)*51,y+sin(t*1.4)*12)
  const scale=.74+d*.135
  g.scale(scale,scale)
  for(let i=0;i<3;i++){
    const q=53+i*16
    circle(g,73,-20,q,c.shine+(i?'55':'a6'),i===0?3:1.6,PI*.74,PI*1.95)
  }
  for(let i=0;i<22;i++){
    const a=PI*(.84+i*.054)+sin(t)*.07
    diamond(g,73+cos(a)*87,-20+sin(a)*87,2,3.8,c.shine)
  }
  whale(g,0,0,1,t,c)
  curve(g,77,-40,85,-75,119,-63,152,-44,c.metal,4)
  curve(g,77,-32,127,-56,182,-17,162,14,c.shine,3)
  curve(g,77,-32,53,8,109,44,153,25,c.metal,2)
  for(let j=0;j<4;j++){
    const a=j/3*1.8+2.4
    diamond(g,113+cos(a)*47,-8+sin(a)*41,3,7,c.shine)
  }
  for(let i=0;i<27;i++){
    const a=(i*.124+t*.46)%1
    const u=sin(i*2)*235,v=26+sin(i*3.7)*22+53*a
    g.save();g.globalAlpha=1-a
    circle(g,u,v,1+4*rand(17,i),c.light,1.4)
    g.restore()
  }
  g.restore()
}
function quill(g,x,y,length,width,angle,color,rib){
  g.save();g.translate(x,y);g.rotate(angle)
  g.beginPath();g.moveTo(0,0)
  g.bezierCurveTo(.24*length,-width*.88,.72*length,-width*.36,length,-width*.91)
  g.bezierCurveTo(.87*length,-width*.11,.5*length,width*.59,0,width*.3)
  g.closePath();g.fillStyle=color;g.fill()
  curve(g,0,0,length*.34,-width*.42,length*.68,-width*.07,length,-width*.91,rib,1.6)
  g.restore()
}
export function nightWatch(g,x,y,t,c,d){
  g.save();g.translate(x,y+sin(t*2)*5)
  const bronze='#b46a3e',shadow='#482445',light='#ffda82',ivory='#fff1b7',dark='#211633'
  const tilt=.07*sin(t*2.5)
  const glow=.5+.31*sin(t*4)
  wheel(g,0,-50,113,c.metal+'a6',t*.21,36)
  circle(g,0,-50,95,c.shine,1.1)
  circle(g,0,-50,117,c.metal+'80',2)
  for(const side of [-1,1]){
    g.save();g.scale(side,1)
    const flap=.08*sin(t*3.1+1)
    for(let j=0;j<12;j++){
      const a=.86-.117*j+flap
      const l=108+j*(7+d*1.5)
      quill(g,46,-22,l,48,a,j%2?shadow:'#703651',j%2?bronze:light)
    }
    for(let j=0;j<7;j++){
      const a=.74-j*.2+flap
      quill(g,35,-29,78+j*9,36,a,j%2?'#a35642':'#cc7945',light)
    }
    wheel(g,58,-21,36,bronze,t*.61,18)
    ellipse(g,58,-21,20,20,dark)
    circle(g,58,-21,17,light,2)
    diamond(g,58,-21,7,14,light)
    for(let j=0;j<3;j++){
      const x1=25+j*11,b=96-j*4
      line(g,bronze,1.7,x1,1,x1,b)
      diamond(g,x1,b,3,8,light)
    }
    g.restore()
  }
  polygon(g,dark,-59,-27,-45,40,0,109,45,40,59,-27)
  for(let j=0;j<5;j++)line(g,bronze,3,-38+j*5,32+j*11,0,57+j*11,38-j*5,32+j*11)
  wheel(g,0,28,47,light,t*.38,24)
  ellipse(g,0,28,36,36,dark);circle(g,0,28,31,light,1.8)
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    line(g,light,2,cos(a)*25,28+sin(a)*25,cos(a)*30,28+sin(a)*30)
  }
  line(g,ivory,3,cos(t)*24,28+sin(t)*24,0,28,16,17)
  diamond(g,0,28,4,6,light)
  g.translate(0,-61);g.rotate(tilt)
  ellipse(g,0,0,65,53,shadow)
  for(const side of [-1,1]){
    g.save();g.scale(side,1)
    polygon(g,bronze,3,-25,13,-38,51,-50,88,-78,77,-30,53,3)
    polygon(g,dark,3,-21,36,-31,79,-65,68,-34,48,-4)
    ellipse(g,30,1,34,31,dark)
    circle(g,30,1,30,light,2)
    ellipse(g,30,0,20,20,'#975133')
    ellipse(g,30,0,13,17,'#ffba55')
    ellipse(g,30,1,7,12,'#321833')
    sparkle(g,27,-6,5,ivory)
    halo(g,30,0,25,light,glow*.52)
    line(g,ivory,4,1,-9,34,-23,60,-25,80,-47)
    line(g,bronze,3,10,34,33,42,69,15)
    g.restore()
  }
  polygon(g,light,-11,10,0,2,11,10,0,34)
  polygon(g,bronze,0,2,11,10,0,34)
  diamond(g,0,-24,12,28,light);diamond(g,0,-24,7,21,dark)
  sparkle(g,0,-25,10,c.light)
  g.restore()
}
export function frostBird(g,x,y,t,c,d){
  g.save();g.translate(x,y+sin(t*2.6)*13)
  const snow='#effffe',ice='#a3fdff',lilac='#d3beff',navy='#254781',dew='#62dfd9'
  halo(g,0,0,158,c.light,.31)
  for(const side of [-1,1]){
    g.save();g.scale(side,1)
    const phase=sin(t*2.6)
    for(let j=0;j<5;j++){
      const k=146+j*16,xx=19+sin(t*2+j*.27)*26
      curve(g,4,9,4+j*21,76,xx+51,106,xx,k,j%2?ice+'a0':lilac+'82',7-j*.9)
      diamond(g,xx,k,4,10,j%2?ice:lilac)
    }
    for(let j=0;j<13;j++){
      const a=.24-.063*j+.29*phase
      const l=115+9*j+d*14
      quill(g,12,-6,l,57,a,['#749de6','#7edce7','#9ccdf9'][j%3],snow)
      const u=12+cos(a)*l,v=-6+sin(a)*l
      if(j%3===0)sparkle(g,u-6,v-33,5+3*phase,snow)
    }
    for(let j=0;j<8;j++)quill(g,7,-7,82+11*j,44,.47-.116*j+.22*phase,j%2?navy:'#298db0',ice)
    for(let j=0;j<6;j++)quill(g,5,-10,50+9*j,34,.42-.18*j+.17*phase,j%2?snow:ice,lilac)
    g.restore()
  }
  polygon(g,snow,0,94,-31,4,-13,-37,10,-54,30,2)
  polygon(g,ice,0,94,21,6,10,-54,30,2)
  diamond(g,0,8,16,38,navy);diamond(g,0,10,11,24,dew);diamond(g,0,8,4,11,snow)
  curve(g,-2,-15,-33,-47,-11,-73,15,-73,snow,19)
  ellipse(g,16,-74,17,13,snow)
  polygon(g,'#ffd79a',27,-78,65,-62,21,-68)
  ellipse(g,18,-75,5,4,navy);ellipse(g,19,-76,1.6,1.6,snow)
  for(let j=0;j<3;j++)quill(g,4,-83,32+j*12,11,PI+j*.27,ice,snow)
  g.restore()
}
export function orbitDrake(g,x,y,t,col,side){
  g.save();g.translate(x,y);g.scale(side,1)
  const base='#171741',lit=col.hot
  for(let j=37;j>=0;j--){
    const a=j/37,xx=-80*a+32*sin(11*a+t*1.3),yy=12+a*325
    const r=4+24*(1-a)
    ellipse(g,xx,yy,r*1.17,r,base)
    circle(g,xx,yy,r,lit+'bd',1.6,PI*.68,PI*1.22)
    if(j%2===0)quill(g,xx-r*.3,yy,37+r,18,PI*.84,col.edge,lit)
    diamond(g,xx+7,yy,r*.35,r*.48,lit+'cf')
  }
  g.translate(32*sin(t*1.3),0)
  for(let j=0;j<7;j++)quill(g,-7,5,55+j*6,29,PI+.19*j,col.edge,j%2?lit:col.light)
  for(let j=0;j<2;j++){
    const b=j*9
    curve(g,-5+b,-14,-37,-39,-19,-66,-46+b,-77,lit,5-j*2)
    line(g,lit,3,-18,-52,-36,-61)
  }
  polygon(g,base,-22,7,-15,-19,10,-26,35,-16,43,1,80,8,71,29,29,28)
  line(g,lit,4,-22,7,-15,-19,10,-26,35,-16,43,1,80,8)
  line(g,col.light,2,16,21,70,29,77,21)
  ellipse(g,27,-6,8,6,lit)
  sparkle(g,30,-7,5,col.light)
  curve(g,58,14,102,23,110,-24,129,-9+sin(t*3)*12,lit,2)
  curve(g,58,15,88,58,22,44,54,92+cos(t*3)*12,col.light,2)
  g.restore()
}
