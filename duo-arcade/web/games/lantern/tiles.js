// All world marks are integer pixels. The native 320 by 180 viewport is scaled
// once, nearest-neighbour, so thin details stay sharp while the camera moves.
import {min,max,cos,sin,TAU,sqrt,abs,round,floor,clamp,rnd} from './lib.js'
import {PATH,PAVING,WATER,BRIDGE,EDGE,CROPS,SAND} from './atlas.js'
export function sheet(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const g=c.getContext('2d')
  g.imageSmoothingEnabled=false
  return g
}
export function box(g,x,y,w,h,c){
  g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h))
}
export function dot(g,x,y,c){
  g.fillStyle=c;g.fillRect(round(x),round(y),1,1)
}
export function line(g,x,y,u,v,c,w=1){
  x=round(x);y=round(y);u=round(u);v=round(v)
  const a=abs(u-x),b=-abs(v-y),sx=x<u?1:-1,sy=y<v?1:-1
  let err=a+b
  g.fillStyle=c
  for(;;){
    g.fillRect(x,y,w,w)
    if(x===u&&y===v)break
    const k=err*2
    if(k>=b){err+=b;x+=sx}
    if(k<=a){err+=a;y+=sy}
  }
}
export function oval(g,x,y,rx,ry,c){
  x=round(x);y=round(y);rx=round(rx);ry=max(1,round(ry))
  g.fillStyle=c
  for(let j=-ry;j<=ry;j++){const h=round(rx*sqrt(1-(j*j)/((ry+.23)**2)));g.fillRect(x-h,j+y,h*2+1,1)}
}
export function ring(g,x,y,rx,ry,c,start=0,end=TAU,step=1){
  const L=max(8,round((end-start)*max(rx,ry)*1.1))
  x=round(x);y=round(y);g.fillStyle=c
  for(let n=0;n<L;n+=step){
    const t=start+n/L*(end-start)
    g.fillRect(round(x+rx*cos(t)),round(y+ry*sin(t)),1,1)
  }
}
export function gem(g,x,y,w,h,c){
  for(let j=-h;j<=h;j++){const q=round(w*(1-abs(j)/h));box(g,x-q,y+j,2*q+1,1,c)}
}
export function flare(g,x,y,c,r=2){
  box(g,x-r,y,r*2+1,1,c);box(g,x,y-r,1,r*2+1,c);dot(g,x,y,'#fffde3')
}
export function glow(g,x,y,c,r){
  const v=g.createRadialGradient(x,y,0,x,y,r)
  v.addColorStop(0,c);v.addColorStop(1,'#fbe4ba00')
  box(g,x-r,y-r,2*r,2*r,v)
}
export const ink='#222034',wood='#5a3233',red='#ba3436',honey='#efb454',cream='#fff3bc'
export const palette=[
 // grass 4, trail 3, stone 3, shadow, water 4, foliage/flower tint
 ['43764f 66904d 89b958 afce63 d59966 eabb7c fad894 838080 b4aca0 dbccac 29244244 1d5572 257d91 39a8b0 8ce4d0 ffcacb'],
 ['1e5a54 31765f 50936b 71b86b 978453 b3a26b d3bb7c 537265 758e81 9eb591 18123c56 143c53 155e6e 238b8d 83dbb6 d5ed92'],
 ['378877 60af7d 95cf87 bde392 d19962 e9c27e fcd79a 868684 b4ada1 e4d0ae 23255547 0a5188 0f83ae 1db9c6 97f5d8 ffe096'],
 ['814846 b96944 cd883d e79f45 bd714b e09c60 ebb977 8d6a67 b4907e d7b097 44143052 354569 4b7390 699a9b bbe3c9 ffdb60'],
 ['3c3d49 665556 866a53 9d8459 81514a a06b51 c9905e 675061 876e72 a28c7e 1b122459 253d50 355c72 62918d a8dbb1 ff984a'],
 ['5f80a2 8fb1cb b7d2df d4e8ee 7493b5 98b4cc b9d0d8 587494 778ead 9daec6 27386c42 1e3765 325d85 5a9dc9 b5f0ff f7feff'],
 ['263458 384b80 4768a4 667fbb 48578a 5a6aa0 7286b2 454674 5e6395 7983ad 110f3469 111739 192951 324581 9cbbff a2f8eb'],
 ['332341 4d345a 634472 805085 55354f 7b4a60 a56a74 493048 624261 875473 0f08266c 19162e 2f2046 583461 b78acc ffbe83']
].map(([line])=>line.split(' ').map(c=>'#'+c))
export const stream=(seed)=>{let n=0;return ()=>rnd(seed,n++)}
function block(g,x,y,w,h,c){
  box(g,x,y+1,w,h-2,c);box(g,x+1,y,w-2,h,c)
}
function tileStamp(g,k,v,c,zone){
  const r=stream((k*11177+v*987221+zone*3443)>>>0)
  const n=a=>floor(r()*a)
  if(k===WATER){
    box(g,0,0,16,16,c[12])
    for(let j=0;j<14;j++){
      const x=n(16),y=n(16)
      box(g,x,y,2+n(10),1+n(2),r()>.3?'#0d285918':'#b2fbea14')
      if(n(6)===0)box(g,x+2,y+1,1+n(4),1,'#aff7fa3d')
    }
  }else if(k===BRIDGE){
    box(g,0,0,16,16,'#4f3a41')
    for(let j=0;j<16;j+=4){
      box(g,j,0,3,16,'#b86b48');box(g,j,0,1,15,'#e59f5c')
      box(g,j+1,n(11),1,3,'#e7a766');dot(g,j+2,2,'#593c46')
    }
    box(g,0,15,16,1,'#392239aa')
  }else if(k===PAVING){
    box(g,0,0,16,16,c[7])
    for(let y=0;y<16;y+=8)for(let x=y?0:-8;x<16;x+=16){
      block(g,x,y,15,7,c[8]);box(g,x+1,y,13,1,c[9]);dot(g,x,y+1,c[9])
      box(g,x+1+n(8),y+2+n(4),n(4),1,'#35224620')
      if(n(5)===0)box(g,x+9,y+3,3,1,'#fff2ce27')
    }
  }else if(k===PATH||k===SAND){
    box(g,0,0,16,16,k===SAND?'#f4d394':c[5])
    for(let j=0;j<22;j++){
      const x=n(16),y=n(16)
      box(g,x,y,1+n(4),1+n(2),r()>.5?'#90506712':'#fff2c61b')
      if(n(11)===0)box(g,x,y,2+n(2),1,n(3)===0?c[4]:c[6])
    }
    if(n(5)===0){
      const x=n(8),y=n(9)
      block(g,x,y,7,4,c[4]);block(g,x,y,7,3,c[6])
      box(g,x+7,y+4,3,1,c[4]);box(g,x+7,y+3,3,1,c[6])
    }
  }else if(k===CROPS){
    box(g,0,0,16,16,c[0]);box(g,0,4,16,3,c[12])
    for(let j=0;j<16;j+=8)for(let x=0;x<16;x+=4){
      const y=6+j+n(2)
      line(g,x,y,x-3,y-3,c[1],2)
      line(g,x+1,y-1,x+3,y-5,c[3])
      line(g,x,y-1,x,y-6,c[15])
      line(g,x,y-1,x-2,y-4,c[2])
    }
  }else{
    box(g,0,0,16,16,k===EDGE?c[0]:c[2])
    for(let j=0;j<33;j++)box(g,n(16),n(16),1+n(5),1+n(3),r()<.5?'#1a20400f':'#fbffd618')
    for(let j=0;j<7;j++){
      const x=n(15),y=1+n(15)
      const b=k===EDGE?1:3
      box(g,x-1,y,4,1,'#18294f24')
      box(g,x,y-2,1,2,c[b]);dot(g,x-1,y-1,c[b]);dot(g,x+2,y-1,c[b])
    }
    if(n(5)===0&&k!==EDGE){
      for(let j=0;j<4;j++){
        const x=1+n(13),y=3+n(13)
        box(g,x-1,y,3,1,c[1]);dot(g,x,y-1,c[0]);box(g,x-1,y-2,3,1,j%2?c[15]:cream)
        dot(g,x,y-3,j%2?c[15]:cream);dot(g,x,y-2,'#ff9456')
      }
    }
  }
}
function coast(g,a,x,y,c,r){
  const k=y*a.w+x,px=x*16,py=y*16
  for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
    if(x+dx<0||y+dy<0||x+dx>=a.w||y+dy>=a.h)continue
    const q=a.ground[k+dx+dy*a.w]
    if(q===WATER)continue
    const ox=dx>0?15:0,oy=dy>0?15:0
    const stripe=(d,j,l,h,c)=>box(g,px+ox+(dx===0?j:-dx*d-(dx>0?h-1:0)),py+oy+(dy===0?j:-dy*d-(dy>0?h-1:0)),dx===0?l:h,dy===0?l:h,c)
    if(q===BRIDGE){stripe(0,0,16,5,c[10]);continue}
    stripe(0,0,16,7,c[13]);stripe(0,0,16,5,c[11])
    stripe(0,0,16,4,dy<0?'#704751':c[0])
    stripe(0,0,16,2,q===PATH?c[4]:c[1])
    for(let j=0;j<16;j+=3){
      const d=floor(r()*2)
      stripe(0,j,3,1+d,q===PATH?c[5]:c[2])
      if(r()>.35)stripe(4+d,j,2+floor(r()*3),1,c[14])
      if(r()>.66&&q!==PATH)stripe(d,j,1,2,c[3])
    }
  }
}
function verge(g,a,x,y,c,r){
  const k=y*a.w+x,px=x*16,py=y*16
  const bridge=a.ground[k]===BRIDGE
  for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
    const n=a.ground[k+dx+dy*a.w]
    if(bridge){
      if(n!==WATER)continue
      const h=!dx,x=px+(dx>0?14:0),y=py+(dy>0?14:0)
      box(g,x,y,h?16:2,h?2:16,wood);box(g,x,y,h?16:1,h?1:16,'#ffbc6b')
      box(g,x-1,y-3,4,5,wood);box(g,x,y-3,2,4,'#a85c44');box(g,x-1,y-3,4,1,honey)
      continue
    }
    if(n!==0&&n!==CROPS)continue
    for(let j=0;j<16;j+=2){
      const w=floor(r()*4),ox=px+(dx===0?j:dx>0?15:0),oy=py+(dy===0?j:dy>0?15:0)
      line(g,ox,oy,ox-dx*(w+1),oy-dy*(w+1),c[1],2)
      line(g,ox,oy,ox-dx*w,oy-dy*w,c[2],2)
      if(r()<.29)dot(g,ox-dx*w,oy-dy*w-1,c[3])
    }
  }
}
function emblem(g,x,y,c,z){
  ring(g,x,y,90,70,c[7]);ring(g,x,y,88,68,c[7]);ring(g,x,y,85,65,c[9],0,TAU,2)
  ring(g,x,y,49,38,c[7]);ring(g,x,y,46,35,c[9])
  for(let j=0;j<8;j++){
    const angle=TAU*j/8+z*.12
    let a=round(x+74*cos(angle)),b=round(y+56*sin(angle))
    gem(g,a,b,12,8,c[7]);gem(g,a,b,10,6,c[9]);gem(g,a,b,8,5,c[8]);gem(g,a,b,3,2,c[7])
    const xx=x+20*cos(angle),yy=y+15*sin(angle)
    line(g,xx,yy,x+36*cos(angle-.28),y+28*sin(angle-.28),c[9])
    line(g,xx,yy,x+36*cos(angle+.28),y+28*sin(angle+.28),c[7])
  }
}
export function paintFloor(a,stamps=new Map()){
  const g=sheet(a.W,a.H),z=a.zone,c=palette[z],r=stream(a.seed)
  const used=[]
  // One atlas per climate. Finish drawing all needed rows before sampling,
  // avoiding an offscreen canvas and texture switch per tile variant.
  let atlas=stamps.get('atlas')
  if(!atlas){atlas=sheet(240,144);stamps.set('atlas',atlas)}
  for(const k of new Set(a.ground)){
    if(stamps.has(k))continue
    for(let v=0;v<15;v++){
      atlas.save()
      atlas.translate(v*16,k*16)
      atlas.beginPath();atlas.rect(0,0,16,16);atlas.clip()
      tileStamp(atlas,k,v,c,z)
      atlas.restore()
    }
    stamps.set(k,true)
  }
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){
    const k=a.ground[x+y*a.w],v=floor(r()*15)
    g.drawImage(atlas.canvas,v*16,k*16,16,16,x*16,y*16,16,16)
    if(k===WATER)used.push([x*16,y*16])
  }
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){
    const k=a.ground[x+y*a.w]
    if(k===WATER)coast(g,a,x,y,c,r)
    else if(k===PATH||k===PAVING||k===BRIDGE)verge(g,a,x,y,c,r)
  }
  if(a.small)emblem(g,a.loc[0].x,a.loc[0].y,c,z)
  const n=a.w*a.h
  for(let j=0;j<n*.4;j++){
    const x=floor(r()*a.W),y=floor(r()*a.H)
    if(a.ground[(y>>4)*a.w+(x>>4)]===WATER)continue
    const b=r()
    if(b<.29)box(g,x,y,2,1,c[15])
    else{
      const radius=6+r()*18
      oval(g,x,y,radius,radius*(.23+r()*.4),r()>.45?'#ffebac13':'#44385710')
    }
  }
  for(const p of a.props){
    const {x,y,kind}=p
    if(kind==='house'||kind==='temple'||kind==='stall')oval(g,x+3,y-3,kind==='stall'?30:49,11,c[10])
    else if(kind==='tree'){oval(g,x+5,y-2,20,7,c[10]);oval(g,x+1,y,11,4,c[10])}
    else if(kind!=='line'&&kind!=='torii')oval(g,x+2,y,kind==='rock'?10:7,3,c[10])
  }
  // Place the water cells on the small client cache, never in any snapshot.
  return {floor:g.canvas,water:used}
}
