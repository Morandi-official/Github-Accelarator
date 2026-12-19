import {TAU,clamp,rand} from './world.js';
export function ell(g,x,y,rx,ry,c,s,w=1){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);if(c){g.fillStyle=c;g.fill()}if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke()}
}
export function disk(g,x,y,r,c,s,w){ell(g,x,y,r,r,c,s,w)}
export function line(g,x,y,u,v,c,b=2){
 g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=b;g.lineCap='round';g.stroke()
}
export function poly(g,pts,c,s,w=2){
 g.beginPath();for(let i=0;i<pts.length;i+=2)i?g.lineTo(pts[i],pts[i+1]):g.moveTo(pts[i],pts[i+1]);
 g.closePath();if(c){g.fillStyle=c;g.fill()}if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke()}
}
export function rect(g,x,y,w,h,r,c,b,t=1){
 g.beginPath();g.roundRect(x,y,w,h,r);
 if(c){g.fillStyle=c;g.fill()}if(b){g.strokeStyle=b;g.lineWidth=t;g.stroke()}
}
export function grad(g,y,h,c,...rest){
 const z=g.createLinearGradient(0,y,0,y+h);z.addColorStop(0,c);rest.forEach((v,i)=>z.addColorStop((i+1)/rest.length,v));return z
}
export function glow(g,x,y,r,c){
 const z=g.createRadialGradient(x,y,0,x,y,r);z.addColorStop(0,c);z.addColorStop(1,'rgba(255,255,240,0)');disk(g,x,y,r,z)
}
export function star(g,x,y,r,c='#fffacd',s){
 const pts=[];for(let j=0;j<8;j++){
   const v=r*(j%2?.32:1);pts.push(x+Math.cos(j*TAU/8)*v*.8,y+Math.sin(j*TAU/8)*v)
 }poly(g,pts,c,s,1.3)
}
export function txt(g,text,x,y,size=23,c='#fff',align='center',b=730,stroke=null,limit=1280){
 g.font=b+' '+size+'px system-ui, sans-serif';g.textAlign=align;g.textBaseline='middle';g.lineJoin='round';
 if(stroke){g.lineWidth=4.2;g.strokeStyle=stroke;g.strokeText(text,x,y,limit)}g.fillStyle=c;g.fillText(text,x,y,limit)
}
export function arc(g,x,y,r,t,c,w=5,start=-Math.PI/2){
 g.beginPath();g.arc(x,y,r,start,start+clamp(t,0,1)*TAU);g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.stroke()
}
export function pill(g,x,y,name,w,fg='#fffcda',size=21,bg='#162938d9'){
 rect(g,x-w/2,y-size*.8,w,size*1.6,size*.8,bg);txt(g,name,x,y+1,size,fg,'center',670,null,w-10)
}
export const teal='#5ff2d9',orange='#ffbe5d',ink='#152d40',paper='#fff7dc',pcolors=[teal,orange];
