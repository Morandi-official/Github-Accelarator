import {turf} from './terraces.js'
import {TAU,PI,sin,cos,abs,min,max,round,floor,clamp,rand,mix,role,region,anchor,raised,ready,center,target,live,rise,songX} from './world.js'
import {gradient,box,ellipse,halo,circle,polygon,line,curve,diamond,sparkle,label,SKY,HERO,whale,wheel} from './sky.js'

export function shard(g,x,y,k,t){
  g.save();g.translate(x,y);g.scale(k,k);g.rotate(.17*sin(t))
  halo(g,0,0,31,'#ffd477',.77)
  diamond(g,0,0,10,17,'#ffbf47')
  polygon(g,'#ffffe2',-10,0,0,-17,-1,-2,10,0,-1,4,0,17)
  line(g,'#ffffdf',1.5,0,-17,10,0,0,17,-10,0,0,-17)
  sparkle(g,6,-9,5+2*sin(t*2),'#fff9d8')
  g.restore()
}
function arch(g,f,x,y,c,s,anim){
  const open=ready(s,f),progress=open?1:0
  g.save();g.translate(x,y)
  const r=f.a==='E'?95:53,k=f.a==='G'?1:0,h=f.a==='E'?110:71
  const a=HERO[k].hot
  if(f.a==='E'){
    box(g,-r+8,-h,2*r-16,h,gradient(g,-h,h,'#171a4fba','#5149906e','#97d5ff00'))
    g.beginPath();g.arc(0,-h,r-6,PI,TAU);g.fillStyle='#211938aa';g.fill()
    halo(g,0,-92,111,open?'#fffacf':'#6cdaff',.6)
    for(let j=0;j<5;j++)line(g,c.shine+'4f',2,-48+j*24,-130,-48+j*24,0)
    for(let j=0;j<12;j++){
      const a=j*TAU/12
      line(g,c.metal,2,cos(a)*43,-h+sin(a)*43,cos(a)*50,-h+sin(a)*50)
    }
    circle(g,0,-h,55,c.metal,2)
    circle(g,0,-h,37,c.shine+'c3')
    const angle=(floor(s.room/3)+1)/12*TAU-PI/2
    line(g,c.shine,3,40*cos(angle),-h+40*sin(angle),0,-h)
    diamond(g,0,-h,5,8,c.shine)
    for(let i=0;i<2;i++){
      const x=role(i)*(r-4)
      box(g,x-7,-h,14,h,c.ink)
      box(g,x-2,-h,4,h,c.metal)
      box(g,x-13,-10,26,10,c.stone)
      box(g,x-14,-h,28,7,c.metal)
      if(s.p[i].lit===f.n)line(g,HERO[i].hot,3,x,0,x,-h)
    }
    circle(g,0,-h,r-4,c.ink,16,PI,TAU)
    circle(g,0,-h,r-4,c.metal,4,PI,TAU)
    for(let j=0;j<=12;j++){
      const a=PI+j*PI/12
      diamond(g,(r-4)*cos(a),-h+(r-4)*sin(a),4,j===6?16:7,c.shine)
    }
    sparkle(g,0,-h-r+3,18,c.shine)
  }else if(f.a!=='A'){
    const off=open?.4:1
    g.globalAlpha*=off
    halo(g,0,-42,48,a,.5)
    diamond(g,0,-40,24,33,c.ink)
    diamond(g,0,-40,21,29,a)
    diamond(g,0,-40,18,25,c.stone)
    if(k){
      for(let j=0;j<2;j++)line(g,a,3,-10,-42+j*10,0,-51+j*10,10,-42+j*10)
    }else{
      line(g,a,3,-13,-36,13,-36)
      circle(g,0,-33,10,a,2.5,PI,TAU)
      diamond(g,0,-50,3,5,a)
    }
  }
  g.restore()
  if(!open){
    for(let i=0;i<2;i++){
      const u=x+role(i)*92,col=HERO[i].hot,lit=s.p[i].lit===f.n
      halo(g,u,y-11,49,col,lit?.8:.4)
      ellipse(g,u,y-2,37,6,col)
      ellipse(g,u,y-3,29,3,lit?'#fff':c.ink)
      if(!lit){
        const bob=sin(anim*3+i)*3
        diamond(g,u,y-29+bob,13,18,c.ink)
        diamond(g,u,y-29+bob,10,15,col)
        diamond(g,u,y-29+bob,5,9,c.ink)
      }else{
        line(g,col,2,u,y-2,x,y-24)
        sparkle(g,u,y-18,8,col)
      }
    }
  }else if(raised(s,f)){
    for(let j=0;j<10;j++){
      const d=(anim*1.1+j*.13)%1
      const u=x+sin(8*j)*81+sin(d*4)*13
      line(g,'#ffe78888',2,u+6,y-27-164*d,u,y-164*d)
    }
  }
}
function carrier(g,s,f,x,y,t,c,key){
  if(key===0)whale(g,x,y+44,1.05,t,c)
  else if(key===1){
    wheel(g,x,y+47,91,c.metal,t*.65,27)
    wheel(g,x-133,y+50,50,c.metal,-t*1.16,18)
    wheel(g,x+133,y+50,50,c.metal,-t*1.16,18)
    for(const z of [-1,1])line(g,c.metal+'88',4,x+z*179,y,x+z*179,-100)
  }else{
    for(const z of [-1,1]){
      const hue=HERO[z===-1?0:1].hot
      for(let j=0;j<8;j++){
        const w=z*(233-j*14),h=sin(t*2)*26+j*10
        polygon(g,hue+'a6',x,y+10,x+w-11*z,y+h-21,x+w,y+h+20,x,y+59)
      }
    }
    diamond(g,x,y+47,49,84,c.metal)
    diamond(g,x,y+47,39,72,c.ink)
    diamond(g,x,y+47,23,51,c.light)
    halo(g,x,y+47,73,c.light,.56)
  }
  box(g,x-205,y-2,410,10,c.ink,5)
  line(g,c.shine,3,x-204,y,x+204,y)
  for(const j of [-1,1])line(g,HERO[j<0?0:1].hot,4,x+j*28,y+5,x+j*173,y+5)
  if(!s.ride)return
  for(let j=0;j<5;j++)for(let i=0;i<2;i++){
    const d=(j+1)*1.6-s.ride
    if(d<0||d>4.61)continue
    const u=songX(f,i,j),v=y-40-d*132,k=HERO[i].hot
    line(g,k+'63',1.6,u,v,u,y)
    diamond(g,u,v,16,24,k);diamond(g,u,v,11,19,c.stone)
    sparkle(g,u,v,11,k);halo(g,u,v,38,k,.36)
  }
}
export function ledges(g,s,F,oy,pan,t,m){
  const key=region(s),c=SKY[key]
  for(let j=F.length-1;j>=0;j--){
    const f=F[j],riding=s.ride&&j===s.p[0].n
    if(f.a==='A'&&j<=s.open&&!riding||f.a==='R'&&j>s.open&&s.ride)continue
    const y=oy-f.h-(riding?rise(s):0)
    if(y>872||y< -109)continue
    const x=center(f,0,s.age)-pan
    const seed=s.seed+s.room*173+j*53
    if(f.a==='A'){
      carrier(g,s,f,x,y,t,c,key)
      if(!riding)arch(g,f,x,y,c,s,t)
      continue
    }
    if(f.dual||f.spectral){
      for(let i=0;i<(f.dual?2:1);i++){
        const u=center(f,i,s.age)-pan,w=f.w,r=w*.5,k=HERO[i].hot
        const dim=f.spectral&&f.n-1>s.open
        g.save();g.globalAlpha*=dim?.33:1
        if(!dim){
          polygon(g,gradient(g,y,44,k+'bb',k+'00'),u-r,y,u+r,y,u+r-24,y+38,u-r+19,y+38)
          line(g,k,4,u-r,y,u+r,y)
        }
        for(let a=u-r+8;a<u+r;a+=17)diamond(g,a,y+4,6,8,k)
        line(g,'#fff',1.5,u-r,y-2,u+r,y-2)
        g.restore()
      }
    }else{
      turf(g,f,x,y,c,seed,key,t,m)
      if(anchor(f))arch(g,f,x,y,c,s,t)
      if(f.a==='p'){
        const hot=!live(f,s.age),warning=(s.age+f.ph)%3.6>3.06
        const edge=hot?'#ff637b':warning?'#ffb454':'#8dfabe'
        box(g,x-f.w/2,y-5,f.w,6,edge,3)
        for(let a=x-f.w/2+9;a<x+f.w/2;a+=18){
          if(hot)polygon(g,edge,a-6,y-4,a,y-22,a+6,y-4)
          else if(warning)diamond(g,a,y-10,5,9,edge)
        }
      }
    }
    if(f.crystal>=0&&!(s.mask&(1<<f.crystal)))shard(g,x+f.gemSide,y-31+sin(t*2+j)*4,.92,t)
  }
}
export {figure} from './travelers.js'
export function motes(g,s,oy,pan,still){
  if(still)return
  for(const [id,kind,i,wx,wy,at] of s.fx){
    const t=clamp((s.t-at/100)/.73,0,1),x=wx-pan,y=oy-wy,k=HERO[i]
    const big=['join','lift','lit','open','duet','recover'].includes(kind)
    const ink=kind==='gem'?'#ffe68c':kind==='open'||kind==='duet'?'#fff9db':k.hot
    g.save();g.globalAlpha=(1-t)**1.6
    if(kind==='duet'){
      for(let side=0;side<2;side++){
        const d=role(side),c=HERO[side]
        const u=x+92*d,v=y-13
        curve(g,u,v,x+43*d,v-33-138*t,x-42*d,v+12-148*t,x-85*d,v-43,c.hot,5)
        curve(g,u,v,x+43*d,v-33-138*t,x-42*d,v+12-148*t,x-85*d,v-43,c.light,1.7)
      }
      sparkle(g,x,y-37-90*t,25,ink)
    }
    if(big){
      circle(g,x,y-39,15+t*85,ink,3*(1-t)+.25)
      halo(g,x,y-39,138*t+7,ink,.42)
    }
    for(let j=0;j<(big?20:8);j++){
      const a=j*2.399,r=13+rand(id,j)*(big?111:58)*t
      const u=x+cos(a)*r,v=y-8-64*t+sin(a)*r*.62
      sparkle(g,u,v,rand(id,j+7)*6+2,ink)
    }
    g.restore()
  }
}
