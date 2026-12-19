import {TAU,round} from './flight.js'
export function paint(g,c,stroke,width=1) {
  if(c){g.fillStyle=c;g.fill();}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke();}
}
export function path(g,d,c,stroke,width=1) {
  const shape=new Path2D(d);
  if(c){g.fillStyle=c;g.fill(shape);}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(shape);}
}
export function poly(g,points,c,stroke,width=1) {
  g.beginPath();g.moveTo(points[0],points[1]);
  for(let j=2;j<points.length;j+=2)g.lineTo(points[j],points[j+1]);
  if(c)g.closePath();paint(g,c,stroke,width);
}
export function line(g,points,c,width=1){poly(g,points,null,c,width);}
export function oval(g,x,y,rx,ry,c,stroke,width=1,angle=0) {
  g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);paint(g,c,stroke,width);
}
export function dot(g,x,y,r,c,stroke,width=1){oval(g,x,y,r,r,c,stroke,width);}
export function arc(g,x,y,r,start,end,c,width=2){
  g.beginPath();g.arc(x,y,r,start,end);paint(g,null,c,width);
}
export function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
export function box(g,x,y,w,h,r,c,stroke,width=1) {
  g.beginPath();g.roundRect(x,y,w,h,r);paint(g,c,stroke,width);
}
export function linear(g,x,y,u,v,colors) {
  const a=g.createLinearGradient(x,y,u,v);
  colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
}
export function vertical(g,y,h,...c){return linear(g,0,y,0,y+h,c);}
export function radial(g,x,y,r,...c) {
  const a=g.createRadialGradient(x,y,0,x,y,r);
  c.forEach((k,i)=>a.addColorStop(i/(c.length-1),k));return a;
}
export function glow(g,x,y,r,c) {
  rect(g,x-r,y-r,2*r,2*r,radial(g,x,y,r,c,c.slice(0,7)+'00'));
}
export function star(g,x,y,r,c,n=4,k=.34,stroke='',width=1,angle=0) {
  const points=[];
  for(let j=0;j<n*2;j++){
    const a=angle+j*Math.PI/n-Math.PI/2,m=j%2?r*k:r;
    points.push(x+Math.cos(a)*m,y+Math.sin(a)*m);
  }
  poly(g,points,c,stroke,width);
}
export function label(g,text,x,y,size,c,align='center',weight=750,stroke=null) {
  g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';
  if(stroke){g.strokeStyle=stroke;g.lineWidth=4;g.strokeText(text,x,y);}
  g.fillStyle=c;g.fillText(text,x,y);
}
export function layer(g,w,h,make) {
  const canvas=g.canvas.ownerDocument.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');c.lineCap=c.lineJoin='round';make(c);return canvas;
}
export function rng(seed) {
  let n=seed;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
export function sprite(g,m,key,w,h,fn) {
  if(!m.sprites)m.sprites={};
  if(!m.sprites[key]){
    // Draw small lacquer details at native device scale once. Leave wide
    // scenery sheets at logical resolution to bound per-stage memory use.
    const a=m.detail??1,W=Math.ceil(w*a),H=Math.ceil(h*a);
    m.sprites[key]=layer(g,W,H,c=>{c.scale(W/w,H/h);c.translate(w/2,h/2);fn(c);});
  }
  g.drawImage(m.sprites[key],-w/2,-h/2,w,h);
}
export function mirror(g,fn) {
  for(const sign of [-1,1]){g.save();g.scale(1,sign);fn(sign);g.restore();}
}
export function cog(g,x,y,r,n,c,inner,stroke) {
  const pts=[];
  for(let j=0;j<n*4;j++){
    const a=(j+.5)*TAU/(n*4),q=j%4<2?r:r*.89;
    pts.push(x+Math.cos(a)*q,y+Math.sin(a)*q);
  }
  poly(g,pts,c,stroke,1.8);dot(g,x,y,r*.72,inner,stroke,1.5);
}
export function jewel(g,x,y,r,c,inner='#fff'){
  dot(g,x,y,r,'#131833','#241332',2);
  dot(g,x,y,r*.86,radial(g,x-r*.26,y-r*.3,r,inner,c,'#2f1748'),c,1);
  star(g,x-r*.19,y-r*.22,r*.56,inner);
}
export function turbine(g,x,y,r,t,c) {
  g.save();g.translate(x,y);g.rotate(t);
  dot(g,0,0,r,'#242242','#140f2c',3);
  for(let j=0;j<8;j++){
    g.rotate(TAU/8);
    poly(g,[r*.1,0,r*.8,-r*.22,r*.94,.1,r*.6,r*.23],c);
  }
  dot(g,0,0,r*.54,'#322547',c,2.5);
  jewel(g,0,0,r*.34,'#ff485b');
  g.restore();
}
export function diamond(g,x,y,r,c,stroke,w=1) {
  poly(g,[x,y-r,x+r,y,x,y+r,x-r,y],c,stroke,w);
}
