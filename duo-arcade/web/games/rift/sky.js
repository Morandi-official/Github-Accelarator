import {TAU,PI,sqrt,sin,cos,abs,min,max,clamp,rand,round,floor,region} from './world.js'

// Four palettes for the same city, seen from different sides of the clock.
export const SKY=[
  {zenith:'#0b1134',sky:'#313384',sky2:'#996aae',horizon:'#ffb998',fog:'#c2b4ff',light:'#8efaff',shine:'#fff2b6',far:'#4d5296',mid:'#323577',stone:'#202355',ink:'#101632',metal:'#deab75',grass:'#56c6ba'},
  {zenith:'#271632',sky:'#603662',sky2:'#d4656a',horizon:'#ffd48d',fog:'#ffa98d',light:'#ffbd7b',shine:'#ffeb9b',far:'#8b496a',mid:'#5c3154',stone:'#321e43',ink:'#180f28',metal:'#f9aa51',grass:'#f69d58'},
  {zenith:'#091f40',sky:'#15527e',sky2:'#4dbab9',horizon:'#caf2cf',fog:'#a8f5ed',light:'#77ffe0',shine:'#f6ffff',far:'#487fbb',mid:'#285493',stone:'#17335e',ink:'#0b1c42',metal:'#deb3e2',grass:'#a8f4fc'},
  {zenith:'#090e28',sky:'#211957',sky2:'#693499',horizon:'#f49794',fog:'#e3acf9',light:'#cf8dff',shine:'#fff298',far:'#542e80',mid:'#301d5c',stone:'#19153e',ink:'#0b0e2b',metal:'#eab667',grass:'#a881ec'}
]
export const HERO=[
  {hot:'#49f5ff',light:'#d8ffff',main:'#3069ce',edge:'#143b96',dark:'#152555',tail:'#18caff',collar:'#1d94b6'},
  {hot:'#ffcc65',light:'#fff3ac',main:'#df593e',edge:'#a12039',dark:'#531b41',tail:'#ff9b33',collar:'#ee8542'}
]
export function gradient(g,y,h,...colors){
  const fill=g.createLinearGradient(0,y,0,y+h)
  colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c))
  return fill
}
export function box(g,x,y,w,h,c,r=0){
  g.fillStyle=c
  if(r){g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}else g.fillRect(x,y,w,h)
}
export function ellipse(g,x,y,rx,ry,c,a=0){
  g.beginPath();g.ellipse(x,y,rx,ry,a,0,TAU);g.fillStyle=c;g.fill()
}
export function halo(g,x,y,r,c,opacity=1){
  const glow=g.createRadialGradient(x,y,0,x,y,r)
  glow.addColorStop(0,c);glow.addColorStop(.38,c+'74');glow.addColorStop(1,c+'00')
  g.save();g.globalAlpha*=opacity;ellipse(g,x,y,r,r,glow);g.restore()
}
export function circle(g,x,y,r,c,w=1,start=0,end=TAU){
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,r,start,end);g.stroke()
}
export function polygon(g,c,...a){
  g.beginPath();g.moveTo(a[0],a[1])
  for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1])
  g.closePath();g.fillStyle=c;g.fill()
}
export function line(g,c,w,...a){
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(a[0],a[1])
  for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1])
  g.stroke()
}
export function curve(g,x,y,x1,y1,x2,y2,x3,y3,c,width=1){
  g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x1,y1,x2,y2,x3,y3)
  g.strokeStyle=c;g.lineWidth=width;g.stroke()
}
export function diamond(g,x,y,w,h,c){
  polygon(g,c,x,y-h,x+w,y,x,y+h,x-w,y)
}
export function sparkle(g,x,y,r,c){
  polygon(g,c,x,y-r,x+r*.16,y-r*.16,x+r*.72,y,x+r*.16,y+r*.16,x,y+r,x-r*.16,y+r*.16,x-r*.72,y,x-r*.16,y-r*.16)
}
export function label(g,t,x,y,size,c,align='center',kind='bold'){
  g.fillStyle=c;g.textAlign=align;g.textBaseline='middle'
  g.font=kind+' '+size+'px system-ui,sans-serif';g.fillText(t,x,y)
}
function mist(g,x,y,width,height,seed,c){
  for(let i=0;i<110;i++){
    const u=rand(seed,520+i),v=rand(seed,920+i)
    const px=x+u*width,py=y+(sin(u*12)*.24+(v-.6)*.45)*height
    const r=height*(.06+rand(seed,1200+i)*.44)*(1-abs(u-.5)*1.1)
    halo(g,px,py,r*1.45,c,.105)
  }
}
function moon(g,x,y,r,c,key){
  halo(g,x,y,r*3.6,key===2?c.light:c.shine,.38)
  halo(g,x,y,r*1.53,c.shine,.55)
  ellipse(g,x,y,r,r,gradient(g,y-r,2*r,'#fffbdc',c.shine,c.horizon))
  if(key===3){
    ellipse(g,x-2,y-6,r*.98,r*.98,gradient(g,y-r,2*r,c.zenith,c.sky))
    circle(g,x,y,r+7,c.shine,2.2,-.3,2.2)
    sparkle(g,x+r*.56,y+r*.78,42,'#ffffff')
    halo(g,x+r*.56,y+r*.78,53,c.shine,.71)
  }else{
    g.save();g.beginPath();g.arc(x,y,r,0,TAU);g.clip()
    for(let i=0;i<46;i++){
      const u=x+(rand(23,i)-.5)*r*2,v=y+(rand(33,i)-.5)*r*2
      ellipse(g,u,v,r*rand(45,i)*.27,r*rand(45,i)*.27,c.horizon+'30')
    }
    g.restore()
  }
  circle(g,x,y,r+2,'#ffffcc9a',1.8)
  circle(g,x,y,r+14,'#ffe6b28f',1)
  circle(g,x,y,r+24,'#ffe7b6a8',1.2,.19,PI*1.36)
  for(let k=0;k<12;k++){
    const a=k*PI/6,u=x+cos(a)*(r+14),v=y+sin(a)*(r+14)
    diamond(g,u,v,k%3?2.5:4,k%3?4:9,c.shine)
  }
}
function skyLayer(g,c,key,seed){
  box(g,0,0,960,1010,gradient(g,0,935,c.zenith,c.sky,c.sky2,c.horizon,c.mid))
  for(let i=0;i<68;i++){
    const x=rand(seed,i)*960,y=430-x*.43+rand(seed,i+703)*187
    halo(g,x,y,35+rand(seed,i+328)*120,i%2?c.fog:c.light,.067)
  }
  for(let i=0;i<420;i++){
    const x=rand(789,i+3)*960,y=rand(seed,2003+i)*513,r=rand(seed,592+i)
    ellipse(g,x,y,r*1.57,r*1.57,r>.8?'#fffadada':'#fffef088')
    if(r>.96){sparkle(g,x,y,r*6,c.shine);halo(g,x,y,13,c.light,.38)}
  }
  if(key===2||key===3){
    g.save()
    for(let j=0;j<2;j++){
      for(let i=0;i<480;i++){
        const x=i*2,y=280+sin(x*.009)*34+cos(x*.017)*27-x*.11+j*90
        const h=90+sin(x*.015)*70+rand(seed,i)*38
        const a=j?'#878aff':'#65ffe0'
        g.globalAlpha=.5+.24*cos(x*.114)
        box(g,x,y-h,2,h,gradient(g,y-h,h,a+'00',a+'33',a+'66',a+'00'))
      }
    }
    g.restore()
  }
  moon(g,636,318,key===3?112:92,c,key)
  mist(g,600,365,415,74,344,c.shine)
  mist(g,-130,270,564,99,594,c.fog)
  for(let j=0;j<7;j++){
    const x=rand(seed,j+88)*1110
    line(g,c.shine+'3d',1.3,x,128,x-242,286)
    sparkle(g,x-242,286,6,c.shine+'aa')
  }
  for(let l=0;l<2;l++){
    const ink=l===0?c.far:c.mid
    for(let n=-1;n<13;n++){
      const x=n*90+rand(seed,n+l*144)*58,h=(119+rand(seed,77+n+l)*124)*(1-min(.5,abs(x-650)/1650))
      const y=610+l*92
      polygon(g,ink+'9c',x-178,y,x-46,y-h*.64,x-25,y-h*.78,x,y-h,x+86,y-h*.24,x+154,y)
      polygon(g,c.fog+'47',x,y-h,x+86,y-h*.24,x+35,y-h*.52,x+33,y-h*.43,x+19,y-h*.58)
      if(key===2)polygon(g,'#d9ffffae',x-36,y-h*.73,x,y-h,x+28,y-h*.76,x+10,y-h*.78,x+6,y-h*.68,x-3,y-h*.83)
    }
    box(g,0,610+l*92,970,300,ink+'9c')
    mist(g,-20,591+l*87,1070,148,388+l,c.horizon)
  }
}
function tower(g,x,y,w,h,c,ink,seed,detail){
  box(g,x-w/2,y-h,w,h,ink)
  box(g,x+w*.2,y-h,w*.29,h,c.fog+'25')
  box(g,x-w*.58,y-h-2,w*1.16,6,ink)
  polygon(g,ink,x-w*.65,y-h,x-w*.3,y-h-w*.54,x,y-h-w*1.81,x+w*.32,y-h-w*.54,x+w*.65,y-h)
  polygon(g,c.shine+'63',x,y-h-w*1.81,x+w*.32,y-h-w*.54,x+w*.65,y-h,x+w*.18,y-h)
  line(g,c.shine+'ad',1.5,x,y-h-w*1.79,x,y-h-w*2.35)
  diamond(g,x,y-h-w*2.35,2,4,c.shine)
  if(detail){
    for(let j=0;j<h-12;j+=17){
      for(const k of [-1,0,1])if(rand(seed,j+k+58)>.38){
        const a=x+k*w*.24,b=y-h+j+8
        box(g,a-1.5,b,3,8,c.shine+'bc',1.4)
        if(j===0)halo(g,a,b+5,12,c.shine,.32)
      }
    }
  }
}
function bridge(g,x,y,w,count,h,c,ink){
  const k=w/count
  g.save()
  box(g,x,y,w,17,ink)
  line(g,c.shine+'9c',2,x,y,x+w,y)
  for(let j=0;j<count;j++){
    const a=x+j*k
    g.beginPath();g.moveTo(a,y+13);g.lineTo(a+k,y+13);g.lineTo(a+k,y+h)
    g.lineTo(a+k-8,y+h);g.lineTo(a+k-8,y+k*.74)
    g.bezierCurveTo(a+k-8,y+3,a+8,y+3,a+8,y+k*.74)
    g.lineTo(a+8,y+h);g.lineTo(a,y+h);g.closePath();g.fillStyle=ink;g.fill()
    line(g,c.metal+'66',2,a+4,y+k*.32,a+4,y+h)
    box(g,a-7,y+k*.66,18,6,c.metal+'4a')
    box(g,a-2,y-17,5,17,ink)
    diamond(g,a,y-18,3,6,c.shine)
    halo(g,a,y-17,22,c.shine,.34)
    for(let p=18;p<k;p+=15)box(g,a+p,y-9,3,9,ink)
    if(j%2===1){
      polygon(g,c.metal+'a6',a-11,y+8,a+11,y+8,a+9,y+65,a,y+78,a-9,y+65)
      diamond(g,a,y+43,5,13,ink)
    }
  }
  g.restore()
}
function island(g,x,y,w,h,c,ink,seed,falls){
  if(falls)for(let j=0;j<4;j++){
    const a=x+(rand(seed,260+j)-.5)*w*.7
    box(g,a,y,7+rand(seed,377+j)*24,h*2,gradient(g,y,h*2,c.light+'9c',c.light+'4a',c.light+'00'))
    box(g,a,y,3,h*1.74,gradient(g,y,h*1.74,'#ffffffb5','#ffffff00'))
  }
  for(let j=0;j<11;j++){
    const a=x+(j/10-.5)*w
    const r=h*(.22+.78*sin(j*PI/10))*(.56+rand(seed,200+j)*.47)
    polygon(g,ink,a-w/15,y,a+w/15,y,a+w/24,y+r*.67,a,y+r,a-w/20,y+r*.53)
    polygon(g,c.fog+'2d',a+w/15,y,a+w/24,y+r*.65,a,y+r,a+w/55,y+r*.44)
    box(g,a-w/14,y-2,w/6,3,c.grass+'b0')
    if(j%3===0)line(g,c.grass+'89',2,a,y,a+1,y+r*.32)
  }
  for(let k=0;k<4;k++)tower(g,x+(k/3-.5)*w*.77,y,8+rand(seed,k+73)*11,9+rand(seed,k+53)*44,c,ink,seed+k,true)
}
function cityLayer(g,c,key,seed){
  if(key===2){
    for(let j=0;j<19;j++){
      const x=j*62-45,h=111+rand(seed,j)*202
      polygon(g,c.far+'b8',x-68,651,x-20,574-h*.36,x,599-h,x+31,544-h*.51,x+79,680)
      polygon(g,'#b1ffff52',x-20,574-h*.36,x,599-h,x+10,561-h*.36,x+24,619-h*.3)
      polygon(g,c.light+'c7',x-6,584-h*.75,x,599-h,x+11,574-h*.78,x+6,578-h*.84)
    }
    mist(g,-110,604,1200,216,57,c.horizon)
  }
  if(key!==2)for(let i=0;i<12;i++){
    const x=i*93+rand(seed,i)*30,y=605+76*sin(i)
    tower(g,x,y,32+rand(seed,i+89)*28,34+160*rand(seed,89-i),c,c.far,seed+i,true)
  }
  for(let i=0;i<(key===2?2:4);i++){
    const x=rand(seed,i+8)*910,y=326+rand(seed,i+193)*190
    island(g,x,y,60+rand(seed,i+67)*58,35+rand(seed,48-i)*104,c,c.mid,seed+i,key!==1)
  }
  if(key!==2)bridge(g,-25,580,1050,11,435,c,c.mid)
  for(let i=0;i<9;i++){
    const x=i*130,y=581
    if(i>1&&i<6||key===2)continue
    tower(g,x,y,45,100+123*rand(seed,i+86),c,c.mid,seed+i,true)
    tower(g,x+35,y,25,140*rand(seed,i+302),c,c.mid,seed+i,true)
  }
  box(g,0,533,984,490,gradient(g,533,490,c.fog+'00',c.fog+'45',c.mid+'ed'))
  mist(g,-35,660,1080,175,102,c.horizon)
  bridge(g,-20,780,580,4,260,c,c.stone)
  island(g,743,687,180,155,c,c.stone,223,true)
  for(let j=0;j<3;j++)mist(g,rand(seed,72+j)*500-100,787+j*94,720,193,j+13,c.fog)
}
export function wheel(g,x,y,r,c,turn=0,teeth=24){
  g.save();g.translate(x,y);g.scale(r/100,r/100);g.rotate(turn)
  circle(g,0,0,86,c,12);circle(g,0,0,74,c,2.3)
  circle(g,0,0,25,c,6);circle(g,0,0,16,c,2)
  for(let i=0;i<teeth;i++){
    g.rotate(TAU/teeth)
    polygon(g,c,-6,-91,-5,-100,6,-100,7,-91)
    if(i%3===0)polygon(g,c,-4,-25,-9,-81,9,-81,4,-25)
    else line(g,c,2,0,-73,0,-67)
  }
  g.restore()
}
function archLayer(g,c,key,seed){
  for(const side of [-1,1]){
    g.save();g.translate(side<0?138:881,0);g.scale(-side,1)
    const ink=c.stone
    box(g,-103,286,85,790,ink)
    box(g,-29,288,11,822,c.metal+'70')
    box(g,-13,367,6,670,ink)
    for(let j=0;j<6;j++){
      const y=j*139+321
      box(g,-78,y,77,12,ink)
      line(g,c.metal+'ad',2,-90,y,2,y)
      diamond(g,-8,y+27,6,12,c.metal)
      if(j%2===0&&key===1)wheel(g,8,y+37,51,c.metal+'88',.5)
    }
    g.beginPath();g.moveTo(-109,390);g.lineTo(3,396)
    g.bezierCurveTo(23,176,211,93,436,49);g.lineTo(435,-1);g.lineTo(-112,-1)
    g.closePath();g.fillStyle=ink;g.fill()
    curve(g,0,368,42,136,264,74,434,34,c.metal+'8d',4)
    for(let i=0;i<29;i++){
      const x=i*11-13,y=346-16*sqrt(i*11)+rand(seed,30+i)*31
      const h=rand(seed,11+i)*117
      line(g,c.ink+'b9',2,x,y,x+sin(i)*4,y+h)
      if(i%6===3){
        diamond(g,x+sin(i)*4,y+h,6,17,c.shine);halo(g,x,y+h,24,c.shine,.33)
      }else for(let j=0;j<5;j++){
        ellipse(g,x+sin(i)*4+(j%2?3:-3),y+h-j*9,9,4,j%2?c.ink:c.stone,j%2?.9:-.9)
      }
    }
    g.restore()
  }
}
function layer(g,m,fn,index,w,h,x,y,c,key,seed){
  const doc=g.canvas?.ownerDocument
  if(!doc){g.save();g.translate(x,y);fn(g,c,key,seed);g.restore();return}
  let asset=m.layers[index]
  if(!asset){
    asset=doc.createElement('canvas');asset.width=w;asset.height=h
    fn(asset.getContext('2d'),c,key,seed)
    m.layers[index]=asset
  }
  g.drawImage(asset,round(x),round(y))
}
// A clockwork whale: midnight nacre, coin-sized eye and a ribbon of starlight.
export function whale(g,x,y,k,t,c){
  g.save();g.translate(x,y);g.scale(k,abs(k));g.rotate(.042*sin(t))
  const flukes=sin(t*2)*19
  for(const side of [-1,1]){
    g.beginPath();g.moveTo(-113,6);g.quadraticCurveTo(-170,-39,-204,-36+flukes)
    g.quadraticCurveTo(-225,-54+side*32,-272,-47+flukes+side*61)
    g.quadraticCurveTo(-271,-8+flukes,-202,-20+flukes)
    g.lineTo(-133,35);g.fillStyle=c.mid;g.fill()
  }
  g.beginPath();g.moveTo(-199,-33+flukes);g.bezierCurveTo(-62,13,-47,-77,131,-37)
  g.bezierCurveTo(195,-20,205,38,126,55)
  g.bezierCurveTo(-17,84,-108,21,-199,-33+flukes)
  g.fillStyle=gradient(g,-50,120,c.mid,c.stone,c.light);g.fill()
  curve(g,-145,0,-23,9,77,74,173,24,c.light+'ba',2)
  curve(g,-145,0,-23,21,83,79,160,37,c.light+'92',2)
  g.beginPath();g.moveTo(-28,14);g.quadraticCurveTo(-70,52,-116,71+flukes)
  g.quadraticCurveTo(-38,70+flukes,27,16);g.fillStyle=gradient(g,14,65,c.stone,c.mid,c.light);g.fill()
  for(let j=0;j<35;j++)sparkle(g,-71+rand(264,j)*164,rand(36,j)*20-11,rand(39,j)*3+1,c.light)
  ellipse(g,111,6,8,6,c.metal);ellipse(g,112,5,5,4,c.shine);halo(g,111,5,21,c.shine,.71)
  curve(g,-171,-12+flukes,-67,3,14,-80,142,-33,c.light+'ae',3)
  g.restore()
}
export function backdrop(g,s,m,cam,pan,t){
  const key=region(s),c=SKY[key],seed=s.seed+floor(s.room/3)*54
  if(m.cache!==seed){m.cache=seed;m.layers=[]}
  g.save();g.scale(1.55,1.55)
  layer(g,m,skyLayer,0,960,1010,-54-pan*.065,-181+cam*.018,c,key,seed)
  g.save()
  const x=582-pan*.065,y=137+cam*.018
  if(key===1||key===3){
    g.globalAlpha=.64
    wheel(g,x,y,167,c.metal,t*.045,36)
    wheel(g,x+176,y+122,63,c.metal,-t*.115,18)
    g.globalAlpha=1
    circle(g,x,y,106,c.shine+'ab',1.5)
    const a=s.room/36*TAU-PI/2
    line(g,c.shine,2.3,x,y,x+94*cos(a),y+94*sin(a))
    diamond(g,x,y,6,9,c.shine)
  }
  g.restore()
  if(key===0||key===2){
    g.save();g.globalAlpha=.77
    whale(g,((t*22+514)%1250)-210,133+cam*.029+32*sin(t*.44),.49,t,c)
    g.restore()
  }
  layer(g,m,cityLayer,1,982,1030,-74-pan*.142,-274+cam*.041,c,key,seed)
  for(let j=0;j<5;j++){
    const sx=531+j*29,sy=210+cam*.048
    polygon(g,c.shine+'0c',sx,sy,sx+6,sy,sx-114-(j*26),816,sx-176-(j*19),816)
  }
  layer(g,m,archLayer,2,1020,1090,-90-pan*.193,-224+cam*.061,c,key,seed)
  g.restore()
  box(g,0,0,1280,823,gradient(g,0,823,c.ink+'80',c.ink+'11',c.ink+'16',c.ink+'95'))
  for(let j=0;j<51;j++){
    const x=((rand(seed,j+70)*1370+t*(key===2?14:2.5))%1370)-45
    const y=(rand(seed,j+102)*900+cam*.22+t*(key===2?37:7))%900
    sparkle(g,x,y,1+2*(1+cos(t*2+j)),j%3===0?c.shine+'bc':c.light+'cb')
  }
}
