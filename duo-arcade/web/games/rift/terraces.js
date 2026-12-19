// Small hand-drawn landscape elements are baked only as they enter the view.
// At most 16 ledges are kept, irrespective of the length of the journey.
import {TAU,PI,sin,cos,max,floor,anchor,rand} from './world.js'
import {gradient,box,ellipse,circle,halo,line,curve,diamond,polygon,sparkle,wheel} from './sky.js'

function petal(g,x,y,k,t,c){
  g.save();g.translate(x,y);g.rotate(t);g.scale(k,k)
  for(let j=0;j<5;j++){
    g.rotate(TAU/5)
    ellipse(g,0,-4.5,2.2,4.1,j%2?c.shine:c.fog,.24)
  }
  ellipse(g,0,0,2.7,2.7,c.metal);ellipse(g,0,-1,1.7,1.7,'#fffbde')
  g.restore()
}
function nacre(g,x,y,c){
  line(g,c.metal,1.5,x,13,x,y)
  ellipse(g,x,y-12,2,2,c.shine)
  diamond(g,x,y-2,5,7,c.metal)
  polygon(g,c.ink,x-7,y-1,x+7,y-1,x+5,y+12,x,y+15,x-5,y+12)
  halo(g,x,y+6,22,c.light,.57)
  diamond(g,x,y+6,5,8,c.light)
  polygon(g,c.shine,x-3,y+5,x,y-1,x+1,y+10)
  line(g,c.metal,1.5,x-8,y-1,x+8,y-1)
  ellipse(g,x,y+17,1.9,2.6,c.shine)
  for(const d of [-1,1])line(g,c.metal,1.2,x+d*6,y-1,x+d*4,y+10,x,y+14)
}
function garden(g,x,y,c,flip,n){
  const u=x+flip*5
  curve(g,x,14,x+5,23,u-5,y-14,u,y,c.grass,1.5)
  for(let j=20;j<y;j+=8){
    const d=floor(j/8)%2?flip:-flip
    const h=j>32?u:x,tip=h+d*11
    polygon(g,j%3?c.grass:c.light,h,j,tip-d*2,j+1,tip,j+8,h+3*d,j+6)
    line(g,c.stone+'9d',.9,h,j,tip,j+7)
  }
  if(n%3===0){
    halo(g,u,y,16,c.shine,.42);petal(g,u,y,.78,n,c)
  }else ellipse(g,u,y,2,4,c.light)
}
function prism(g,x,y,c,w){
  polygon(g,c.mid,x-w,13,x+w,13,x+w*.77,y*.7,x-1,y,x-w*.51,y*.62)
  polygon(g,c.light,x-w,15,x+w*.14,18,x-1,y,x-w*.56,y*.52)
  polygon(g,'#e5ffff',x-w,19,x-1,y,x-w*.7,y*.53)
  polygon(g,c.fog+'9e',x+w*.07,19,x+w*.69,y*.64,x-1,y)
  line(g,c.shine+'af',1,x+w,16,x+w*.73,y*.67,x-1,y)
}
function moon(g,x,y,c,i){
  line(g,c.metal,1.1,x,14,x,y)
  diamond(g,x,y-9,1.5,3.1,c.shine)
  halo(g,x,y,21,c.light,.42)
  if(i%2){
    circle(g,x,y,7,c.metal,2.3,-PI*.1,PI*1.21)
    sparkle(g,x+1,y-1,6,c.shine)
  }else{
    diamond(g,x,y,4.5,9,c.metal);diamond(g,x,y,3,5,c.light)
    sparkle(g,x,y+1,5,c.shine)
  }
  diamond(g,x,y+13,1.7,3.7,c.shine)
}
function islands(g,w,c,seed,z,deep,moving){
  const d=deep?63:41,phases=w>290?15:w>221?10:8
  const r=w*.5
  for(let j=0;j<phases;j++){
    const n=rand(seed,401+j),k=13+rand(seed,80+j)*13
    const x=(j/(phases-1)-.5)*(w-46),y=14+d*(.18+sin(j*PI/(phases-1))*.73)*(.44+n*.55)
    polygon(g,j%2?c.stone:c.ink,x-k,9,x+k,9,x+k*.74,y*.78,x-k*.3,y,x-k*.76,y*.68)
    polygon(g,c.fog+'3d',x+k,10,x+k*.74,y*.78,x-k*.3,y,x+k*.23,y*.56)
    polygon(g,c.ink+'c1',x-k,10,x-k*.76,y*.68,x-k*.3,y,x-k*.24,y*.56)
    line(g,c.mid,1.4,x-k*.4,15,x-k*.1,y*.71,x+k*.55,y*.62)
    if(j%2)line(g,c.metal+'63',1.1,x-k*.3,y-2,x+k*.73,y*.76,x+k*.9,y*.6)
  }
  const amount=w>290?11:6
  for(let j=0;j<amount;j++){
    const x=(j+rand(seed,48+j)*.55+.25)*((w-29)/amount)-r+14
    const y=26+rand(seed,61+j)*(deep?39:29)
    if(z===2)prism(g,x,y+7,c,5+rand(seed,j+23)*6)
    else if(z===1||moving){
      line(g,c.metal+'9a',1.4,x,11,x,y)
      diamond(g,x,y,2.5,5,c.metal)
      for(let k=24;k<y-7;k+=8)ellipse(g,x,k,1.85,2.5,c.metal+'c3')
    }else if(z===3){
      if(j%2===1)moon(g,x,y,c,j%3)
      else line(g,c.light+'88',1,x,11,x,y)
    }else garden(g,x,y,c,j%2?1:-1,j)
  }
  if(!moving){
    for(const side of [-1,1]){
      const x=side*(r-29),mid=r*.48*side
      if(deep||z===1||z===3){
        curve(g,x,15,x,54,mid,46,mid,17,c.metal+'b8',1.3)
        diamond(g,(mid+x)/2,42,2,4,c.shine)
      }
      if(z===1)nacre(g,x,34,c)
      else if(z===3&&deep)moon(g,x,41,c,1)
      else if(z===0&&deep)nacre(g,x,36,c)
    }
  }
}
function crown(g,x,d,c,hue,deep){
  g.save();g.translate(x,0);g.scale(d,1)
  polygon(g,c.ink,-6,0,17,1,26,16,15,24,5,16)
  polygon(g,hue,-6,0,5,0,19,12,26,9,19,17,13,17)
  line(g,c.shine,1.5,-5,0,6,4,19,13,26,9)
  diamond(g,0,2,6,8,hue);diamond(g,0,2,3.5,5,c.ink);diamond(g,0,1,2,3.6,c.shine)
  if(deep){
    polygon(g,hue,21,20,29,9,54,9,43,13,31,13)
    diamond(g,34,10,4.5,4.5,c.shine)
  }
  g.restore()
}
function foliage(g,r,c,z,seed,deep){
  for(const d of [-1,1]){
    const x=d*(r-16),v=rand(seed,d+90)*4
    if(z===1){
      if(deep){
        wheel(g,x-d*12,1,13,c.metal,.4,10)
        line(g,c.metal,1,x,1,x,-13);diamond(g,x,-13,2.5,4,c.shine)
      }
    }else if(z===2){
      for(let j=0;j<3;j++){
        const u=x-d*j*7,y=(j===1?-12:-8)-rand(seed,79+j)*6
        polygon(g,c.light,u-6,-1,u+2,y,u+5,-1)
        polygon(g,c.shine,u+2,y,u+5,-1,u,-1)
      }
    }else{
      const len=deep?6:4
      for(let j=0;j<len;j++){
        const u=x-d*j*6,h=-6-sin(j*PI/len)*v
        line(g,c.grass,1.5,u,1,u+d*6,h)
        ellipse(g,u+d*6,h*.68,6.1,2.3,j%2?c.light:c.grass,-d*.83)
        ellipse(g,u-d*2,h*.61,5,1.9,c.grass,d*.94)
        if(j===1||deep&&j===4)petal(g,u+d*6,h-2,.62,v,c)
      }
    }
  }
}
function terrace(g,f,c,seed,z){
  const w=f.w,r=w*.5,moving=f.a==='m',deep=anchor(f)||f.n===0||f.gate
  const hue=moving?'#ffac59':f.a==='f'?'#a1f6ff':c.metal
  islands(g,w,c,seed,z,deep,moving)
  if(f.a!=='p'&&!moving&&f.a!=='f')foliage(g,r,c,z,seed,deep)
  polygon(g,c.ink,-r,0,r,0,r-7,18,r-19,22,-r+14,22,-r+6,17)
  box(g,-r+6,5,w-12,12,gradient(g,5,12,c.mid,c.stone,c.ink))
  line(g,hue,2,-r+2,5,r-3,5)
  line(g,hue+'b5',1.35,-r+14,17,r-15,17)
  const count=max(2,floor((w-40)/33)),stride=(w-42)/count
  for(let j=0;j<count;j++){
    const u=-r+21+j*stride
    polygon(g,c.fog+'30',u,10,u+stride*.5,7,u+stride,10,u+stride*.5,15)
    line(g,hue+'71',1,u,10,u+stride*.5,15,u+stride,10)
    diamond(g,u+stride*.5,11,2.5,3.2,c.shine)
  }
  box(g,-r,-2,w,7,hue,2)
  box(g,-r+1,-2,w-2,2.5,c.shine,2)
  for(const d of [-1,1])crown(g,-d*r,d,c,hue,deep)
  if(deep){
    halo(g,0,21,40,c.light,.31)
    for(const d of [-1,1]){
      polygon(g,hue,0,9,d*55,9,d*19,26,d*4,29)
      polygon(g,c.stone,0,11,d*48,11,d*16,23,d*3,26)
      line(g,c.shine,1.2,d*50,9,d*34,14,d*24,14)
    }
    diamond(g,0,20,19,20,c.ink)
    diamond(g,0,20,16,17,hue)
    diamond(g,0,20,13,14,c.stone)
    diamond(g,0,20,9,10,c.light)
    polygon(g,c.shine,-9,20,0,10,0,19,9,20,0,22,0,30)
    sparkle(g,0,20,7,'#ffffff')
  }
  if(f.a==='f'){
    for(const d of [-23,21])line(g,c.ink,3,d,-2,d+7,5,d-2,10,d+1,18)
    box(g,-r,-4,w,4,'#d9ffff')
  }
}
function paint(g,f,c,seed,z,m){
  const doc=g.canvas?.ownerDocument
  if(!m||!doc){terrace(g,f,c,seed,z);return}
  const cache=m.terraces??=new Map(),key=[z,seed,f.n,f.w,f.a,f.gate?1:0].join(':')
  let image=cache.get(key)
  if(!image){
    image=doc.createElement('canvas')
    image.width=Math.ceil(f.w/2)*2+40;image.height=114
    const ctx=image.getContext('2d')
    ctx.translate(image.width/2,26);ctx.lineJoin=ctx.lineCap='round'
    terrace(ctx,f,c,seed,z)
    if(cache.size>=16)cache.delete(cache.keys().next().value)
    cache.set(key,image)
  }
  g.drawImage(image,-image.width/2,-26)
}
export function turf(g,f,x,y,c,seed,z,t,m){
  g.save();g.translate(x,y)
  paint(g,f,c,seed,z,m)
  if(f.a==='m'){
    ellipse(g,0,27,23,23,c.ink)
    wheel(g,0,27,21,c.metal,t*.6,15)
    sparkle(g,0,27,9,c.shine)
  }
  if(f.a==='w'){
    for(let j=0;j<3;j++){
      const a=cos(t*1.3+f.ph+j*.2)*34
      curve(g,a-33,27+j*6,a-12,33+j*6,a+22,16+j*6,a+37,29+j*6,'#b3faffcf',2)
    }
  }
  if(f.a!=='p'){
    const v=(t*.32+rand(seed,722))%1,x=(v-.5)*f.w
    const glow=sin(v*PI)
    if(glow>.4){
      ellipse(g,x,0,13*glow,2.5,'#fffbd9a0')
      sparkle(g,x,0,8.4*glow,'#fffff1')
    }
    if(anchor(f)||f.n===0||f.gate){
      const pulse=.5+.5*sin(t*3+seed%19)
      sparkle(g,0,20,9+pulse*3,'#ffffe9')
    }
  }
  g.restore()
}
