import {min,max,round,clamp,ceil,PI,TAU,cos,sin} from './lib.js'
import {sheet,box,gem} from './tiles.js'
import {portrait} from './people.js'

export const navy='#16152b',paper='#fff2cd',pale='#d4c9b4',gold='#f4c776',lilac='#c3b4ff',muted='#9792aa'
export const panel='#201e36f5',inner='#37304b',edge='#8d6c58',deep='#0f1023'
export function label(g,x,y,str,size=26,c=paper,align='center',weight=650,maxWidth=1100,serif=false,stroke=0){
  g.font=weight+' '+size+'px '+(serif?'"Noto Serif CJK SC","Songti SC",serif':'"Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif')
  g.textAlign=align;g.textBaseline='middle'
  if(stroke){g.lineJoin='round';g.strokeStyle='#1c1830';g.lineWidth=stroke;g.strokeText(str,x,y,maxWidth)}
  g.fillStyle=c;g.fillText(str,x,y,maxWidth)
}
export function prose(g,x,y,str,size,c,chars,line=1.48,weight=500){
  const arr=Array.from(str),bad='，。！？、“：」…；）'
  let t=0
  while(arr.length){
    const n=arr.length>chars&&bad.includes(arr[chars])?chars+1:chars
    label(g,x,y+t*size*line,arr.splice(0,n).join(''),size,c,'left',weight,(chars+1)*size)
    t++
  }
}
function bevel(g,x,y,w,h,c,d=7){
  box(g,x+d,y,w-d*2,h,c)
  box(g,x,y+d,d,h-2*d,c)
  box(g,x+w-d,y+d,d,h-2*d,c)
  if(d>=6){
    const k=round(d/2)
    for(const i of [0,1])for(const j of [0,1])box(g,x+(i?w-d:k),y+(j?h-d:k),k,k,c)
  }
}
export function frame(g,x,y,w,h,c=panel,b=edge,ornate=false){
  bevel(g,x,y+4,w,h,'#100b1d61',10)
  bevel(g,x,y,w,h,deep,10)
  bevel(g,x+3,y+3,w-6,h-6,b,8)
  bevel(g,x+5,y+5,w-10,h-10,c,7)
  if(ornate){
    for(const i of [-1,1])for(const j of [-1,1]){
      const xx=i===1?x+11:x+w-11,yy=j===1?y+11:y+h-11
      box(g,xx+(i<0?-22:0),yy,23,2,b)
      box(g,xx,yy+(j<0?-22:0),2,23,b)
      gem(g,xx+i*6,yy+j*6,3,3,gold)
    }
  }
}
export function chip(g,x,y,w,h,str,on=false,c=gold,sz=24){
  bevel(g,x,y+3,w,h,'#0f0e21',6)
  bevel(g,x,y,w,h,on?c:edge,6)
  bevel(g,x+2,y+2,w-4,h-4,on?c:inner,5)
  label(g,x+w/2,y+h/2-1,str,sz,on?navy:paper,'center',750,w-12)
}
export function progress(g,x,y,w,h,f,c){
  box(g,x,y,w,h,deep)
  box(g,x+2,y+2,w-4,h-4,'#544056')
  const width=round((w-4)*clamp(f,0,1))
  box(g,x+2,y+2,width,h-4,c)
  if(h>=10)box(g,x+2,y+2,width,2,'#ffffff52')
}
export function disk(g,x,y,r,c,edge=null,w=2){
  g.beginPath();g.arc(x,y,r,0,TAU)
  if(c){g.fillStyle=c;g.fill()}
  if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke()}
}
export function gauge(g,x,y,r,f,c,w=5){
  g.beginPath();g.arc(x,y,r,-PI/2,-PI/2+TAU*clamp(f,0,1));g.lineWidth=w;g.strokeStyle=c;g.stroke()
}
export function path(g,pts,c,w=3,fill=false){
  g.beginPath();g.moveTo(pts[0],pts[1])
  for(let j=2;j<pts.length;j+=2)g.lineTo(pts[j],pts[j+1])
  if(fill){g.closePath();g.fillStyle=c;g.fill()}
  else{g.lineJoin='round';g.strokeStyle=c;g.lineWidth=w;g.stroke()}
}
export function kite(g,x,y,w,h,c){
  path(g,[x-w,y,x,y-h,x+w,y,x,y+h],c,1,true)
}
export function flower(g,x,y,r,c){
  for(let j=0;j<5;j++){
    const a=j*TAU/5-PI/2
    kite(g,x+cos(a)*r*.64,y+sin(a)*r*.64,r*.34,r*.4,c)
  }
  disk(g,x,y,r*.18,c)
}
export function head(g,f,n,x,y,w){
  const m=f.mem
  m.face??=sheet(40,40)
  const q=m.face
  q.clearRect(0,0,40,40)
  portrait(q,n===-1?'sora':n===-2?'aka':n===-3?'fox':'npc',0,0,f.now,n<0?0:n)
  g.drawImage(q.canvas,x,y,w,w)
}
export const numberWord=n=>'一二三四五六七八九十'[n-1]||n
export function divider(g,x,y,w,c=edge){
  box(g,x,y,w,2,c)
  kite(g,x+w/2,y+1,8,4,gold)
}
export function smallCoin(g,x,y,r=11){
  disk(g,x,y,r,'#a56435',navy,2)
  disk(g,x,y-2,r-2,'#f2b754','#ffe594',2)
  box(g,x-3,y-4,6,6,'#76432f')
}
export function icon(g,k,x,y,c,r=1){
  g.save();g.translate(x,y);g.scale(r,r)
  if(k==='book'){
    path(g,[-17,-12,-10,-13,0,-9,10,-13,17,-12,17,10,8,10,0,14,-8,10,-17,10,-17,-12],c,3)
    path(g,[0,-9,0,13],c,3);path(g,[5,-5,12,-7],c,2);path(g,[5,1,12,-1],c,2)
  }else if(k==='guide'){
    path(g,[-15,-4,15,-15,4,15,0,1,-15,-4],c,3)
    path(g,[0,1,13,-13],c,2)
  }else if(k==='dash'){
    for(const a of [-7,3])path(g,[a-5,-10,a+4,0,a-5,10],c,4)
    path(g,[-18,0,-10,0],c,3)
  }else if(k==='knife'){
    path(g,[-14,13,10,-11,16,-15,13,-6,-9,15],c,2,true)
    path(g,[-15,1,-2,14],c,4);path(g,[-9,9,-17,17],c,4)
  }else if(k==='fan'){
    path(g,[0,11,-18,-4,-9,-13,0,-16,9,-13,18,-4,0,11],c,2,true)
    for(const a of [-8,0,8])path(g,[0,11,a,-10],navy,2)
    path(g,[0,10,0,17],c,4)
  }else if(k==='sign'){
    kite(g,0,0,14,17,c);kite(g,0,0,9,11,navy);kite(g,0,0,5,6,c)
  }else if(k==='shield'){
    path(g,[0,-15,14,-9,10,5,0,15,-10,5,-14,-9,0,-15],c,3)
    kite(g,0,-1,5,9,c)
  }else if(k==='leaf'){
    path(g,[-13,13,-7,-4,12,-14,12,2,2,9,-13,13],c,3)
    path(g,[-16,16,8,-6],c,2)
  }else if(k==='heal'){
    box(g,-4,-15,8,30,c);box(g,-15,-4,30,8,c)
  }else if(k==='close'){
    path(g,[-12,-12,12,12],c,4);path(g,[-12,12,12,-12],c,4)
  }else flower(g,0,0,16,c)
  g.restore()
}
