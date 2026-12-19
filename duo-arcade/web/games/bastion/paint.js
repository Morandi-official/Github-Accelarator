export const TAU=2*Math.PI
export const theme=['#ff995d','#59e7ff'],bright=['#ffe393','#c8faff'],deep=['#c34331','#2864c2']
export const shortName=['焰塔','冰塔']
export function paint(g,c,l,w=2){
  if(c){g.fillStyle=c;g.fill()}
  if(l){g.strokeStyle=l;g.lineWidth=w;g.stroke()}
}
export function oval(g,x,y,rx,ry,c,l,w,r=0){
  g.beginPath();g.ellipse(x,y,rx,ry,r,0,TAU);paint(g,c,l,w)
}
export function box(g,x,y,w,h,r,c,stroke,b){
  g.beginPath();g.roundRect(x,y,w,h,r);paint(g,c,stroke,b)
}
export function poly(g,a,c,l,w){
  g.beginPath()
  for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1])
  g.closePath();paint(g,c,l,w)
}
export function mark(g,str,x,y,size,color='#fff8df',align='center',weight=800){
  g.fillStyle=color;g.font=weight+' '+size+'px system-ui,sans-serif'
  g.textAlign=align;g.textBaseline='middle';g.fillText(str,x,y)
}
export function gradient(p,colors){colors.forEach((c,k)=>p.addColorStop(k/(colors.length-1),c));return p}
export function grad(g,y,h,...colors){return gradient(g.createLinearGradient(0,y,0,y+h),colors)}
export function glow(g,x,y,r,color){
  const p=gradient(g.createRadialGradient(x,y,0,x,y,r),[color,color.slice(0,7)+'00'])
  g.fillStyle=p;g.fillRect(x-r,y-r,2*r,2*r)
}
export function diamond(g,x,y,a,c,l,w){poly(g,[x,y-a,x+a*.75,y,x,y+a,x-a*.75,y],c,l,w)}
export function star(g,x,y,r,c){
  poly(g,[x,y-r,x+.22*r,y-.22*r,x+.8*r,y,x+.22*r,y+.22*r,x,y+r,x-.22*r,y+.22*r,x-.8*r,y,x-.22*r,y-.22*r],c)
}
export function line(g,a,c,w){
  g.beginPath()
  for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1])
  paint(g,null,c,w)
}
export function evergreen(g,x,y,s,i){
  g.save();g.translate(x,y);g.scale(s,s)
  oval(g,4,1,44,12,'#1339357f')
  box(g,-8,-36,16,37,4,'#774331','#263833',3)
  const shades=i?['#103f43','#165b50','#278968','#46a871','#87cc81']:['#193c44','#1b5555','#257577','#389b87','#70c6a2']
  for(let k=0;k<3;k++){
    const a=46-k*8,h=-9-k*26,b=h-69
    poly(g,[0,b,-a,h-10,-a*.5,h-12,-a*.63,h+2,-a*.2,h-5,0,h+4,a*.35,h-6,a*.7,h,a*.6,h-12,a,h-10],grad(g,b,68,shades[k+2],shades[k]),'#163e42',3)
    poly(g,[0,b,-a,h-10,-a*.4,h-30,-a*.46,h-16,2,h-36,14,h-28],shades[k+2])
  }
  g.restore()
}
export function bush(g,x,y,s,variant){
  g.save();g.translate(x,y);g.scale(s,s)
  oval(g,3,0,29,8,'#154c47aa')
  for(let j=0;j<5;j++){
    const a=(j-2)*.54
    oval(g,Math.sin(a)*14,-Math.cos(a)*13,8,17,variant?['#409567','#69b96f','#97cc65'][j%3]:['#1b735f','#3a9e72','#66b768'][j%3],'#22674b',1.2,a)
  }
  g.restore()
}
export function mushroom(g,x,y,s){
  g.save();g.translate(x,y);g.scale(s,s)
  oval(g,2,2,15,4,'#123d3ca6')
  box(g,-5,-20,10,21,4,'#ffebad','#723c37',2)
  g.beginPath();g.moveTo(-16,-11);g.bezierCurveTo(-21,-19,-8,-32,0,-31);g.bezierCurveTo(9,-32,21,-20,15,-11);g.quadraticCurveTo(0,-5,-16,-11)
  paint(g,grad(g,-31,23,'#ffbb76','#f15748','#b13843'),'#733b37',2)
  oval(g,-6,-22,4,3,'#fff8cf');oval(g,6,-17,3,3,'#fff8cf')
  g.restore()
}
export function gem(g,x,y,r,i){
  diamond(g,x,y,r,deep[i],'#242d4b',4)
  poly(g,[x,y-r,x,y+r*.3,x-r*.75,y],theme[i])
  poly(g,[x,y-r,x+r*.75,y,x,y+r*.3],bright[i])
  diamond(g,x-r*.18,y-r*.36,r*.27,'#fff')
}
export function flame(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/28,r/28)
  g.beginPath();g.moveTo(-18,-12);g.bezierCurveTo(-27,1,-27,20,-7,24)
  g.bezierCurveTo(17,29,31,9,18,-11);g.lineTo(13,-1);g.quadraticCurveTo(14,-23,-6,-32)
  g.quadraticCurveTo(0,-19,-12,-5);g.closePath()
  paint(g,grad(g,-27,52,'#fff376','#ff9738','#fa4636'),'#9c3527',3)
  g.beginPath();g.moveTo(-3,-10);g.bezierCurveTo(-5,0,-17,18,-4,22);g.bezierCurveTo(10,25,17,11,9,5);g.lineTo(6,10);g.closePath()
  paint(g,'#fffeb1')
  g.restore()
}
export function rune(g,x,y,r,i){
  if(!i)flame(g,x,y,r)
  else gem(g,x,y,r,i)
}
export function coin(g,x,y,r){
  oval(g,x,y+1,r,r,'#cf791c','#623b29',2)
  oval(g,x,y-1,r,r,'#ffe867')
  oval(g,x,y-1,r*.68,r*.68,'#ffa929')
  diamond(g,x,y-1,r*.55,'#ffe986')
}

const shapes=new Map()
export function art(g,d,c,l,w=2){
  let p=shapes.get(d)
  if(!p){p=new Path2D(d);shapes.set(d,p)}
  if(c){g.fillStyle=c;g.fill(p)}
  if(l){g.lineWidth=w;g.strokeStyle=l;g.stroke(p)}
}
export function at(g,x,y,k=1,a=0,sy=k){
  g.save();g.translate(x,y);if(a)g.rotate(a);g.scale(k,sy)
}
export function arc(g,x,y,r,a,b,c,w=3){
  g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke()
}
export function bounded(g,str,x,y,size,c,limit,align='center',weight=700){
  g.fillStyle=c;g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle'
  g.fillText(str,x,y,limit)
}

