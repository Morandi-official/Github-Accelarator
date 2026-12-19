// Little stage company of the lantern coast. Pixel positions are authored at world resolution.
// The atlas is assembled in memory, once per pose, and evicted in least-recently-used order.
const {round,min,max,abs,floor,sqrt,sin,cos,PI}=Math
const W=76,H=68,X=38,Y=62,TAU=2*PI
const I='#211a36',K='#392341',B='#523040',S='#9b513e',A='#ff9450',G='#ffd364',Yw='#fff6b0',Wht='#fff9dc'
const red='#e3393b',fiery='#ff6a38',coral='#ff9276',darkRed='#921e38',navy='#272844',water='#2d6596',cyan='#83edff'
const teal='#179185',jade='#55eed5',silver='#afcfe2',pink='#ffb8ca',violet='#9c79dd',skin='#ffd898',rose='#ed936c'
const wave=[0,1,2,1,0,-1,-2,-1]
class Pixels {
  constructor(){this.a=new Array(W*H);this.x=this.y=0;this.dir=1}
  dot(x,y,c){
    x=X+this.x+round(x)*this.dir;y=Y+this.y+round(y)
    if(x>=0&&x<W&&y>=0&&y<H)this.a[y*W+x]=c
  }
  box(x,y,w,h,c){
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.dot(x+i,y+j,c)
  }
  h(x,y,n,c){this.box(x,y,n,1,c)}
  v(x,y,n,c){this.box(x,y,1,n,c)}
  line(c,...path){
    for(let j=2;j<path.length;j+=2){
      const x=path[j-2],y=path[j-1],dx=path[j]-x,dy=path[j+1]-y,n=max(abs(dx),abs(dy),1)
      for(let k=0;k<=n;k++)this.dot(x+k*dx/n,y+k*dy/n,c)
    }
  }
  fat(c,r,...path){
    for(let j=2;j<path.length;j+=2){
      const x=path[j-2],y=path[j-1],dx=path[j]-x,dy=path[j+1]-y,n=max(abs(dx),abs(dy),1)
      for(let k=0;k<=n;k++)this.oval(x+k*dx/n,y+k*dy/n,r,r,c)
    }
  }
  oval(x,y,w,h,c){
    if(!h)return this.h(x-w,y,w*2+1,c)
    for(let j=-h;j<=h;j++){
      const dx=floor((w+.4)*sqrt(1-(j/(h+.25))**2))
      this.h(x-dx,y+j,dx*2+1,c)
    }
  }
  poly(c,...xy){
    let low=H,high=-H
    for(let j=1;j<xy.length;j+=2){low=min(low,xy[j]);high=max(high,xy[j])}
    for(let y=low;y<=high;y++){
      const row=[]
      for(let j=0;j<xy.length;j+=2){
        const k=(j+2)%xy.length,x0=xy[j],y0=xy[j+1],x1=xy[k],y1=xy[k+1]
        if((y0<=y&&y<y1)||(y1<=y&&y<y0))row.push(round(x0+(x1-x0)*(y-y0)/(y1-y0)))
      }
      row.sort((a,b)=>a-b)
      for(let j=0;j<row.length-1;j+=2)this.h(row[j],y,row[j+1]-row[j]+1,c)
    }
    this.line(c,...xy,xy[0],xy[1])
  }
  tile(x,y,rows,palette){
    for(let j=0;j<rows.length;j++)for(let k=0;k<rows[j].length;k++){
      const c=palette[rows[j][k]];if(c)this.dot(x+k,y+j,c)
    }
  }
  both(fn){fn(1);this.dir*=-1;fn(-1);this.dir*=-1}
  at(x,y,fn){
    const ox=this.x,oy=this.y
    this.x+=round(x)*this.dir;this.y+=round(y);fn();this.x=ox;this.y=oy
  }
}
function gleam(p,x,y,c=Yw,r=1){
  p.h(x-r,y,2*r+1,c);p.v(x,y-r,r*2+1,c);p.dot(x,y,Wht)
}
function blossom(p,x,y,c=pink){
  p.oval(x,y,2,2,darkRed);p.h(x-1,y-1,3,c);p.h(x-1,y+1,3,c);p.h(x-2,y,5,c);p.dot(x,y,G)
}
function bell(p,x,y,r=2){
  p.oval(x,y,r,r,B);p.oval(x,y-1,r-1,r-1,'#e38828')
  p.h(x-r+1,y,r*2-1,G);p.dot(x-1,y-1,Yw);p.dot(x,y+1,S);p.dot(x,y+2,G)
}
const front=[
  '...dd....dd....',
  '..dhhddddhhdd..',
  '..dHHhhhhhhhhd.',
  '.dhhhHHhhhhhhhd',
  'dhhHhhhHHhhhdhd',
  'ddhhhhdhhdhdhdd',
  '.dhhdhdmhdmmdd.',
  '.dddsmssmssssd.',
  '.mdsssssWssssd.',
  '.sdssWsssssWsd.',
  '.mmsrsssssssrm.',
  '..dmmsssssssm..',
  '....dmmsssmmd..',
  '......ddddd....'
]
const shrine=[
  '.....dddddd....',
  '...dhhhHHhhd...',
  '..dhHhhhhhhhhd.',
  '.dhhhhHHhhhhhhd',
  '.dhHhhdhhhdhhhd',
  '.dhhhdmddhhhdhd',
  '.dhhdmssmdhhddd',
  '.ddhmsWssssmdhd',
  '.sdsssssssssdds',
  '.mdssssssWssdmm',
  '.ddrrssssssrrd.',
  '.ddmmsssssssmd.',
  '.d.ddmmsssmmd..',
  '......ddddd....'
]
const sideHair=[
  '.....dd.dd.....',
  '..dddhhdhhddd..',
  '..dhHhhhHHhhhd.',
  '.dhhhhHhhhhhhhd',
  'dhhHhhhhhHhhdhd',
  '.dhhhdhhdhhddd.',
  'dhdddhhhdhdmmd.',
  'ddhhddmmddsssd.',
  '.ddhhdssdsssss.',
  '.dhdddmmsWssssd',
  'ddhdhddsssssrm.',
  '.dddddmmssssm..',
  '.....ddmmssmd..',
  '.......ddddd...'
]
const backHair=[
  '....dd...dd....',
  '..ddhhdddhhdd..',
  '..dhhhhHHhhhhd.',
  '.dhHhhhhhhHhhd.',
  'dhhhhHHhhhhhhd.',
  '.dhhdhhhhhdhhdd',
  '.dhhhhdhhdhhdd.',
  '.dddhhhddhhhdhd',
  '.dhdddhhhdhhdd.',
  '.ddhdddddhddhd.',
  '..ddhddhdddhdd.',
  '..dddddddhddd..',
  '....dd.ddddd...'
]
const palettes=[
  ['#151b36', '#313b5d','#5b7892',teal,jade,'#155968'],
  [B,'#933947','#cf6345',red,'#ff9c58','#911d3c'],
  ['#55526c','#a8a3bd','#f4e7d3','#895888','#e997bd','#4a355d'],
  ['#38293e','#6f4a45','#ad754a','#326bad','#75d8da','#233c6a'],
  ['#603448','#9c5238','#d28e51','#eda727','#ffdf5e','#bd4a2d'],
  ['#754445','#d88b56','#f7bf80','#ae4935','#ffb739','#5e2e43'],
  ['#3e2c44','#613347','#994247','#7e4579','#fc899b','#4b2c59'],
  ['#2f253a','#5d394a','#995065','#de5460','#ffb98f','#803765'],
  ['#241b35','#52323f','#884641','#386877','#94c48c','#284459'],
  ['#252344','#43345f','#785386','#5262a2','#87ddd8','#32365e']
]
function faceDots(p,u,idx){
  const maiden=idx===1||idx===7
  const eyes=idx===0?teal:idx===1?red:'#885553'
  const side=u.side
  for(const xx of side?[4]:[-3,3]){
    const x=xx
    if(u.blink||idx===2||idx===5){
      p.h(x-1,-4,3,B)
      if(idx===2||idx===5)p.dot(x,-5,B)
    }else{
      p.box(x-1,-5,2,3,I)
      p.dot(x,-3,eyes)
      p.dot(x-1,-5,Wht)
      if(maiden)p.dot(x+(xx<0?-2:1),-5,I)
      if(idx===8)p.h(x-1,-6,3,I)
    }
  }
  if(!side){
    p.h(-1,-2,2,idx===2||idx===5?B:'#b25543')
    if(idx===3||idx===6||idx===8){
      p.h(-3,-2,7,B);p.h(-2,-1,5,B);p.dot(0,-2,rose)
    }
    if(idx===2){
      for(const x of [-3,3]){
        p.h(x-1,-5,3,'#796074');p.h(x-1,-3,3,'#796074')
        p.v(x-2,-4,1,G);p.v(x+2,-4,1,G)
      }
    }
  }
}
function head(p,u,idx){
  const [d,h,H]=palettes[idx],hero=idx<2,maiden=idx===1
  const palette={d,h,H,s:idx===3||idx===8?'#f4b170':skin,m:rose,r:'#eb7864',W:'#ffe8bb'}
  const turn=u.side?1:0
  if(idx===2||maiden){
    p.oval(-2,-13,3,2,d);p.oval(-3,-14,2,1,H)
    p.h(-6,-12,7,G)
  }
  if(idx===7)for(const x of [-6,6])p.oval(x,-10,2,3,d)
  let tile=u.back?backHair:u.side?sideHair:maiden||idx===2||idx===7?shrine:front
  p.tile(-7+turn,-13,tile,palette)
  if(!hero){
    p.h(-3,-13,7,h);p.h(-1,-12,4,H)
    if(idx===5){
      p.oval(0,-9,6,5,'#df8c5c');p.oval(-1,-10,5,4,'#f7bc83');p.h(-3,-13,4,'#fff0ad')
      if(u.back)p.oval(0,-6,6,5,'#ce8167')
      else {
        p.oval(0,-7,5,3,skin)
        p.h(-4,-6,3,B);p.h(2,-6,3,B);p.dot(0,-8,darkRed)
      }
    }
  }
  if(!u.back)faceDots(p,u,idx)
  if(idx===0){
    if(!u.back){
      p.v(-6+turn,-9,3,G);p.dot(-5+turn,-8,Yw);p.dot(-6+turn,-4,jade)
    }else{p.h(-4,-8,9,'#425875');p.h(2,-9,4,'#607994')}
  }
  if(idx===1){
    const tx=u.back?0:-4+turn
    p.at(tx,-12,()=>{
      p.both(()=>{p.poly(darkRed,0,0,5,-2,5,3,1,2);p.h(2,0,3,red);p.dot(4,-1,coral)})
      p.box(-1,0,3,2,G);p.dot(-1,0,Yw);p.dot(1,1,'#c13d29')
    })
    if(!u.back){p.h(-6+turn,-7,3,G);p.dot(-5+turn,-6,red);p.dot(-5+turn,-3,Yw)}
  }
  if(idx===2){p.line(G,-7,-13,-2,-11);p.dot(-7,-13,pink)}
  if(idx===3||idx===9){
    p.poly(idx===3?'#936035':'#9d573e',-9,-9,-2,-15,2,-15,9,-9)
    p.poly('#db8c43',-8,-10,0,-15,5,-10)
    p.line('#ffcf69',-8,-10,0,-15,-2,-10)
    p.h(-9,-9,19,idx===3?teal:'#572e48')
    p.h(-8,-8,17,S);p.dot(-6,-7,G)
    if(idx===9){p.line(red,5,-9,8,-5,7,0);p.dot(7,-1,G)}
  }
  if(idx===4){p.v(-3,-15,3,h);p.h(-3,-15,3,H)}
  if(idx===6){
    p.oval(0,-11,6,3,'#884780');p.h(-5,-12,11,'#d76886')
    p.h(-7,-9,14,'#713555');p.h(-5,-10,10,G);bell(p,2,-9,2)
  }
  if(idx===7)blossom(p,-5,-8,'#ff9c91')
  if(idx===8){p.h(-6,-9,13,Wht);p.h(-6,-8,13,red);p.line(red,-6,-8,-9,-6,-9,-3)}
}
function prayerFan(p,x,y){
  p.at(x,y,()=>{
    p.poly(S,-5,-5,-3,-8,1,-9,5,-8,7,-5,0,1)
    p.poly(Wht,-4,-5,-3,-7,0,-8,4,-7,6,-5,0,0)
    p.line(coral,-4,-5,-1,-8,4,-7,6,-5)
    p.line(G,0,1,-3,-5,0,1,1,-7,0,1,4,-5);p.oval(1,-5,1,1,red)
    p.v(0,0,3,B)
  })
}
function shortSword(p,x,y,angle){
  const ax=sin(angle),ay=-cos(angle)
  const tx=x+round(ax*11),ty=y+round(ay*11)
  p.line(silver,x,y,tx,ty);p.line(Wht,x+1,y,tx+1,ty)
  p.dot(tx+1,ty,cyan)
  p.line(G,x+round(ay*2),y-round(ax*2),x-round(ay*2),y+round(ax*2))
  p.dot(x,y,brassRed);p.line(B,x,y,x-round(ax*3),y-round(ay*3))
}
const brassRed='#bd5b27'
function human(p,u,idx){
  const hero=idx<2,maiden=idx===1,kid=idx===4
  const [,hair,shine,coat,light,low]=palettes[idx]
  const l=hero?-12:kid?-6:-9,dx=u.side?1:0
  const sway=wave[u.k],lift=u.walk?abs(sway)>1?-1:0:0
  const stride=u.walk?sway:0
  // Split legs and exposed sandal caps.
  for(let j of [-1,1]){
    const x=u.side?j*(1+stride):j*2,y=u.down?-2:j*stride>0?-1:0
    p.box(x-1,l+4,3,abs(l+4)+y,navy);p.h(x-1,y-3,3,maiden?Wht:silver);p.h(x-1,y-2,3,B)
    p.h(x-1,y-1,4,idx===0?'#78433b':darkRed);p.h(x+1,y-1,2,G)
  }
  const tilt=u.atk?1:u.hurt?-1:0
  p.at(tilt,l+lift+u.bob,()=>{
    if(maiden){
      const tail=u.back?-1:-6
      p.at(tail,-9,()=>{
        p.poly(B,0,-2,-3,-3,-5,0,-6,8,-9-u.sw,12,-5,14,-1,10,1,3)
        p.line(hair,-2,-1,-4,6,-5,10,-8-u.sw,12)
        p.line(shine,-3,0,-4,4)
        p.line(red,-2,-1,-7,2,-10-u.sw,1)
      })
    }
    if(idx===0){
      p.poly(darkRed,-4,-2,-8,0,-11-u.sw,-2,-10,2,-12,4,-7,4,-2,2)
      p.line(coral,-5,-1,-8,1,-11-u.sw,-1);p.h(-10,2,5,red)
    }
    const bottom=hero?8:kid?4:6
    p.poly(low,-4,-2,3,-2,5,bottom,-5,bottom)
    p.poly(coat,-4,-1,2,-1,4,bottom-1,-5,bottom-1)
    p.box(-3,0,3,bottom-1,light)
    if(!u.back){
      p.poly(hero&&!maiden?navy:Wht,-3,-1,3,-1,1,5,-1,5)
      p.line(low,-2,0,0,3,2,0)
    }
    if(maiden){
      p.poly(red,-3,3,3,3,6,8,-6,8)
      p.h(-6,8,13,darkRed);p.v(-3,4,4,coral);p.v(1,5,3,darkRed)
    }
    p.h(-4,3,9,B);p.h(-3,3,6,idx===0?'#af6740':G);p.dot(1,3,Yw)
    if(!maiden&&hero){p.h(-2,5,5,navy);p.h(-3,6,1,Wht);p.dot(3,6,jade)}
    if(u.back&&idx===0){
      p.box(-3,0,7,6,S);p.h(-3,1,7,'#f5a949');p.h(-2,3,5,B);p.dot(0,3,G)
    }
    for(let j of [-1,1]){
      const x=j*(hero?5:4)+dx*stride*j
      const y=hero?3-j*stride:3
      const col=maiden?Wht:coat
      p.fat(col,1,j*4,1,x,y);p.h(x-1,y,3,low);p.h(x-1,y-1,3,maiden?coral:light)
      p.h(x-1,y+1,3,skin);p.dot(x+1,y+1,rose)
    }
    head(p,u,idx)
    if(idx===0){
      p.h(-5,-1,10,red);p.h(-3,0,6,darkRed);p.h(-3,-1,6,coral);p.dot(-4,0,G)
    }else if(idx===5)for(let j=-3;j<4;j++)p.dot(j,2-round(abs(j)*.5),j%2?S:brassRed)
    const east=u.atk?9:6+dx*stride
    if(hero&&!u.down){
      const lift=u.atk?-1+round(sway*.8):4-stride
      if(u.atk)p.fat(maiden?Wht:teal,1,4,1,east,lift)
      if(maiden)prayerFan(p,east+2,lift+(u.atk?0:2))
      else shortSword(p,east,lift,u.atk?.6+u.k*.25:1.12+.07*stride)
      p.h(east-1,lift,maiden?4:2,skin)
    }
    if(idx===2){p.v(6,1,8,B);p.h(5,1,3,G)}
    if(idx===3)p.line('#bc7838',5,7,9,-8)
    if(idx===5){p.v(7,-6,14,S);bell(p,7,-7)}
    if(idx===6){p.box(4,0,4,4,'#ad643c');p.h(4,1,4,G)}
    if(idx===8){p.line(S,5,4,8,-3);p.box(6,-4,5,2,navy);p.h(6,-4,4,silver)}
    if(idx===9){p.line(G,-5,4,6,-1);for(let j=0;j<3;j++)p.dot(j*2,2-j,B)}
  })
}
function fox(p,u){
  const lift=u.walk?abs(wave[u.k]):0
  for(const j of [-1,1]){
    p.box(j*3-1,-4,2,4-(u.walk&&wave[u.k]*j>0?1:0),Wht)
  }
  p.at(0,-lift+u.bob,()=>{
    const tail=u.sw
    p.poly(silver,-2,-4,-6,-4,-9,-7,-9,-12-tail,-6,-10-tail,-6,-8,-2,-8)
    p.line(Wht,-9,-11-tail,-7,-8,-7,-6,-4,-5)
    p.line(coral,-9,-11-tail,-8,-9-tail,-6,-9-tail)
    p.oval(0,-4,4,2,Wht)
    p.h(-3,-4,7,red);bell(p,0,-3,1)
    p.at(u.side?2:0,-8,()=>{
      p.both(()=>{
        p.poly(Wht,1,-2,5,-7,5,0)
        p.line(coral,3,-2,4,-4,4,-1)
      })
      p.oval(0,0,5,3,Wht)
      p.h(-3,3,7,'#d1d2e1')
      if(!u.back){
        p.both(j=>{
          p.dot(4,0,red);p.dot(4,1,coral)
          if(!u.side||j===1){
            p.h(2,0,2,I);p.dot(2,1,u.blink?Wht:B)
          }
        })
        p.dot(u.side?4:0,2,K);p.v(0,-3,2,red);p.dot(0,-1,G)
      }
    })
  })
}
const atlas=new Map()
function recolor(c,flash) {
  if(!flash||c===I)return c
  const n=parseInt(c.slice(1),16)
  return 'rgb(255,'+(125+(n>>9&127))+','+(105+(n>>1&127))+')'
}
function makeFrame(kind,f,a,k,tone){
  const p=new Pixels(),walk=a==='walk',atk=a==='attack',hurt=a==='hurt',down=a==='down'
  const u={k,walk,atk,hurt,down,blink:k===7&&!walk||hurt||down,sw:round(wave[k]*.5),
    side:f===1||f===2,back:f===3,bob:walk||down?0:k===2||k===3?-1:0}
  if(kind==='sora'||kind==='aka'||kind==='npc'){
    human(p,u,kind==='sora'?0:kind==='aka'?1:2+tone)
  }else if(kind==='fox')fox(p,u)
  else if(kind.startsWith('boss'))boss(p,u,Number(kind[4]))
  else creature(p,u,kind)
  const spans=[]
  for(let y=1;y<H-1;y++){
    let prev=null,x0=0
    for(let x=1;x<W-1;x++){
      const n=x+y*W
      let c=p.a[n]
      if(!c&&(p.a[n-W]||p.a[n+W]||p.a[n-1]||p.a[n+1]))c=I
      if(c!==prev){
        if(prev)spans.push([x0,y,x-x0,recolor(prev,hurt&&k%2===0)])
        prev=c;x0=x
      }
    }
  }
  if(typeof document==='undefined')return {spans}
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d')
  if(!ctx)return {spans}
  for(const [x,y,w,c] of spans){ctx.fillStyle=c;ctx.fillRect(x,y,w,1)}
  return {canvas}
}
function get(kind,f,a,k,tone){
  const key=kind+'/'+(f===1?2:f)+'/'+a+'/'+k+'/'+tone
  let entry=atlas.get(key)
  if(entry)atlas.delete(key)
  else entry=makeFrame(kind,f,a,k,tone)
  if(atlas.size>=300)atlas.delete(atlas.keys().next().value)
  atlas.set(key,entry)
  return entry
}
function paint(g,frame){
  if(frame.canvas)g.drawImage(frame.canvas,-X,-Y)
  else for(const [x,y,w,c] of frame.spans){g.fillStyle=c;g.fillRect(x-X,y-Y,w,1)}
}
export function sprite(g,kind,x,y,face=0,action='idle',t=0,tone=0){
  const k=action==='down'?0:floor(t*(action==='walk'?12:action==='idle'?3.8:18))&7
  const frame=get(kind,face,action,k,kind==='npc'?tone&7:0)
  g.save();g.imageSmoothingEnabled=false
  g.translate(round(x),round(y))
  if(face===1)g.scale(-1,1)
  if(action==='down'){
    g.translate(kind==='fox'?-7:-12,kind==='fox'?-6:-8)
    g.rotate(PI/2)
  }
  paint(g,frame)
  g.restore()
}
export function portrait(g,kind,x,y,t=0,tone=0){
  const idx=kind==='sora'?0:kind==='aka'?1:2+(tone&7)
  const z=kind==='fox'?-8:idx<2?-12:idx===4?-6:-9
  const frame=get(kind,0,'idle',1,kind==='npc'?tone&7:0)
  g.save();g.translate(round(x),round(y))
  g.beginPath();g.rect(0,0,40,40);g.clip();g.imageSmoothingEnabled=false
  if(kind==='fox'){
    g.translate(18,46);g.scale(3,3);paint(g,frame)
  }else{
    g.save();g.translate(19,29-2*z);g.scale(2,2);paint(g,frame);g.restore()
    if(idx===0||idx===1||idx===4||idx===7){
      g.fillStyle=skin;g.fillRect(17,24,5,3)
      g.fillStyle='#da725b';g.fillRect(17,26,5,1)
      g.fillStyle='#9d483d';g.fillRect(18,26,3,1)
      g.fillStyle=coral;g.fillRect(9,24,3,1);g.fillRect(28,24,3,1)
      g.fillStyle='#ffeed0';g.fillRect(18,23,2,1)
    }
    const blink=(floor(t*6)&15)===15
    if(idx!==2&&idx!==5){
      for(const xx of [13,25]){
        g.fillStyle=I;g.fillRect(xx-2,19,4,6)
        g.fillRect(xx-2,18,5,1)
        if(idx===1||idx===7)g.fillRect(xx+(xx<20?-3:2),18,2,2)
        g.fillStyle='#fff6cd';g.fillRect(xx+2,20,1,4)
        g.fillStyle=idx===0?teal:idx===1?red:'#8c5943'
        g.fillRect(xx-1,23,3,2)
        g.fillStyle=Wht;g.fillRect(xx-1,19,2,2);g.fillRect(xx+1,23,1,1)
        if(blink){
          g.fillStyle=idx===3||idx===8?'#f4b170':skin;g.fillRect(xx-2,19,4,6)
          g.fillStyle=B;g.fillRect(xx-3,22,6,1)
        }
      }
    }
  }
  g.restore()
}

// The smaller spirits share only a few marks: every silhouette has its own moving parts.
function glare(p,x,y,c=G){
  p.at(x,y,()=>{
    p.both(()=>{
      p.line(I,1,1,4,-1,5,-1,5,1,3,2,2,2)
      p.h(2,1,3,c);p.dot(4,0,c);p.dot(2,1,Yw)
    })
  })
}
function plate(p,x,y,r,d,c,h){
  p.oval(x,y,r,r,d);p.oval(x-1,y-1,r-1,r-1,c)
  if(r>=3){p.h(x-2,y-r+1,3,h);p.dot(x-r+1,y-2,h)}
  else p.dot(x-1,y-1,h)
}
function flame(p,x,y,w,b,c,h,t){
  p.at(x,y,()=>{
    const r=max(1,round(w*.45))
    p.oval(0,-r,r,r,b)
    p.poly(c,-r,-r,-r,-w-1,0,-w+1,t,-w*2, r,-r)
    p.line(h,0,-1,1,-r-1,0,-w)
  })
}
function bugLegs(p,n,y,w,step,c=K){
  p.both(j=>{
    for(let a=0;a<n;a++){
      const x=w-a*3,h=y-a*2,dy=step*j*(a%2?-1:1)
      p.line(c,2,h,x-2,h-1,x,h+1+dy,x-2,h+3+dy)
    }
  })
}
function creature(p,u,kind){
  const {k,atk,sw}=u,step=u.walk?sw:0,a=atk?2:0
  const side=u.side?2:0
  if(kind==='wisp'){
    p.at(0,-11+sw,()=>{
      p.line('#6738a1',-3,5,-6,9,-1,8,1,10,4,7)
      p.line('#c580ff',0,7,-3,8,1,9)
      p.oval(0,0,6,7,'#8e2b55')
      p.oval(-1,-1,5,5,red);p.oval(-2,-2,3,4,fiery)
      for(const y of [-4,-2,3])p.h(-5,y,11,'#b63047')
      p.box(-4,-7,9,2,navy);p.h(-3,-7,7,G)
      p.h(-4,6,9,navy);p.h(-3,5,7,G)
      if(u.back){
        p.box(-2,-5,5,10,Yw);p.v(0,-3,6,red);p.h(-1,-2,3,red);p.h(-1,1,3,red)
      }else{
        p.oval(side,0,4,3,I);p.oval(side-1,-1,3,2,'#493368')
        p.v(side,-2,3,cyan);p.dot(side,0,Wht);p.dot(side,2,red)
      }
      p.both(j=>flame(p,7,6+sw*j,3+a,'#8048be','#42b7eb',cyan,sw))
      p.line(S,-2,-8,-1,-10,1,-10,2,-8)
    })
  }else if(kind==='moth'){
    p.at(0,-12+sw,()=>{
      p.both(()=>{
        const w=10+wave[k]+a
        p.poly('#39375f',1,-1,4,-6,w,-10,w-1,-5,w,0,7,2,w-1,6,6,9,2,5)
        p.poly('#5585bd',2,-1,5,-6,w-1,-8,w-2,-4,w-1,-2,6,2,3,2)
        p.poly('#9fdfed',3,0,w-2,-7,w-3,-3,w-1,-2,5,1)
        p.poly('#8f68b7',2,3,7,2,w-2,6,6,7,3,5)
        p.line(cyan,3,3,6,3,8,6);p.dot(6,4,whitePixel)
        plate(p,w-4,-2,2,K,G,Yw)
        p.line(G,1,-2,2,-6,4,-8);p.dot(4,-8,Wht)
      })
      p.oval(0,1,2,6,K);p.v(0,0,6,G)
      p.oval(0,-1,2,2,'#9e5acc')
      if(u.back){
        p.h(-1,-2,3,violet);p.h(-1,0,3,navy);p.h(-1,2,3,navy);gleam(p,0,-1,cyan)
      }else{
        p.h(-1,-1,3,navy);p.dot(0,-1,Wht);p.dot(0,3,I)
      }
    })
  }else if(kind==='boar'){
    p.both(j=>{
      p.box(4,-5+step*j,3,4,'#6c3d4d');p.h(4,-2+step*j,3,I)
    })
    p.at(0,-9+u.bob,()=>{
      p.both(()=>{
        p.poly('#64324d',3,-5,8,-8,7,0)
        p.line('#cb5e50',4,-5,7,-6,6,-3)
      })
      p.oval(0,0,8,6,'#703d4c');p.oval(-1,-1,7,5,'#9f5049')
      p.at(side,0,()=>{
        p.poly('#31455d',-8,0,-7,-6,-2,-8,3,-8,7,-5,8,0,1,-2,0,2,-2,-2)
        p.poly('#4d858c',-7,-2,-6,-6,-3,-7,3,-7,6,-4,0,-3)
        p.line('#88d3b2',-6,-4,-3,-6,2,-6)
        p.line(G,-7,-2,-3,-4,0,-1,3,-4,7,-2)
        p.dot(0,-5,Yw)
        if(u.back){
          p.line(G,-5,-2,0,1,5,-2);p.line(B,0,4,2,3,2,2,1,2);p.dot(1,3,coral)
          return
        }
        glare(p,0,0)
        p.both(()=>{
          p.poly(silver,4,5,6,4,8,-1-a,8,5,5,6)
          p.line(Wht,6,5,8,0-a)
        })
        p.oval(0,4,4,2,'#bf6959');p.h(-2,3,5,coral)
        p.dot(-2,4,I);p.dot(2,4,I)
      })
    })
  }else if(kind==='crab'){
    bugLegs(p,3,-4,10,step,'#b14137')
    p.oval(0,-8,8,5,'#982938');p.oval(-1,-9,6,4,'#ff7643')
    p.h(-5,-7,11,'#fcbe62');p.h(-4,-6,9,'#e47d34')
    p.both(j=>{
      p.at(3,-12,()=>{p.v(0,-2,4,darkRed);plate(p,0,-2,2,navy,Wht,G);p.dot(0,-2,I)})
      const y=-10+sw*j-a*2
      p.line('#cb4536',5,-7,9,-7,10,y)
      p.oval(10,y,3,3,'#bf3431')
      p.poly(fiery,7,y,6,y-5,10,y-2,13,y-6,13,y+1,9,y+2)
      p.line('#ffb05b',8,y-2,9,y,12,y-3)
      p.dot(11,y,Yw)
    })
    if(u.back){
      p.oval(0,-9,5,4,red);p.line(A,-5,-9,0,-6,5,-9);p.line(G,-3,-10,0,-8,3,-10)
    }else{
      p.h(-2,-7,5,I);p.dot(-1,-7,Wht);p.dot(2,-7,Wht)
    }
  }else if(kind==='crow'){
    p.at(0,-10+sw,()=>{
      p.both(j=>{
        const y=-5-wave[k]*2-a
        p.poly(I,2,0,8,y,13,y-3,12,y+2,10,y+4,12,y+5,7,y+8,5,6,2,4)
        p.line('#575f94',4,0,8,y+1,12,y-1)
        p.line('#394775',6,2,10,y+3)
        p.line(G,2,3,3,6,4,7+j*step)
      })
      p.oval(0,1,4,5,'#4d2949')
      p.poly('#353250',-6,-3,-4,-8,0,-10,5,-8,6,-2,3,1,-4,0)
      if(u.back){
        p.h(-4,-5,9,'#55518c');p.line(violet,-4,-3,0,-1,4,-3)
      }else p.at(side,-3,()=>{
        p.poly(red,-5,-2,0,-3,5,-2,4,1,0,4,-5,1)
        glare(p,0,-2,cyan)
        p.poly('#e78024',-2,0,1,0,2+side,2,0,4)
        p.line(Yw,0,0,1+side,2)
      })
      p.box(-2,-10,5,2,darkRed);p.h(-2,-10,5,A)
      p.h(-4,2,8,Wht);bell(p,0,4,2)
    })
  }else if(kind==='doll'){
    p.at(0,-9+u.bob,()=>{
      p.both(j=>{
        p.line(S,3,2,5,4,4,7+step*j);p.h(3,7+step*j,3,darkRed)
        const dy=2+sw*j-a*3
        p.fat('#7c403e',1,4,-1,8,-2,9,dy);p.dot(7,-2,G)
        p.oval(9,dy,1,1,Wht)
      })
      p.poly('#8f233f',-3,-1,3,-1,5,5,-5,5)
      p.h(-3,1,7,red);p.h(-4,3,9,G);p.dot(0,2,Yw)
      p.line(G,-5,-2,-8,-6,-9,-8)
      p.oval(-9,-9,2,2,G);p.oval(-9,-9,1,1,B);p.dot(-10,-10,Yw)
      p.oval(0,-6,6,5,navy)
      p.box(-4,-7,9,6,'#f9d7ad');p.h(-2,-1,5,rose)
      p.h(-4,-8,9,I);p.v(-3,-6,2,K);p.v(2,-6,2,K)
      p.dot(-4,-4,red);p.dot(4,-4,red);p.h(-1,-3,2,red)
      p.both(()=>{p.box(4,-10,3,5,'#443057');p.v(5,-6,3,G);p.dot(5,-3,red)})
      if(u.back){
        p.box(-5,-8,11,8,navy);p.h(-3,-6,7,'#484367');p.h(-2,-5,5,'#565580')
        p.box(-4,0,9,3,darkRed);p.h(-3,0,7,red);p.dot(0,1,G)
      }
      p.line(G,-5,-10,0,-9,5,-10);blossom(p,4,-10)
    })
  }else if(kind==='shade'){
    p.at(0,-10+sw,()=>{
      p.both(j=>{
        p.line('#6c4189',4,-2,8,2,10,-2+sw*j-a)
        p.dot(10,-3+sw*j-a,pink)
      })
      p.poly('#382251',-7,5,-6,-6,-2,-10,4,-8,6,-5,5,2,9,6,5,5,4,8,1,5,-3,8,-5,5,-9,6)
      p.poly('#733e91',-6,3,-5,-6,-1,-9,3,-7,-1,-4,-2,1,0,5,-5,2)
      p.line('#b288ce',-5,-6,1,-7,5,-6)
      if(u.back)p.line('#c7a4d6',-4,-3,0,-1,4,-3)
      else p.at(side,-3,()=>{p.oval(0,0,5,3,I);glare(p,0,-1,'#ff64ad')})
      p.line(violet,-5,-1,3,1,5,-1)
      p.line('#a282be',-6,1,2,3,5,2);p.line('#c7a4d6',-4,5,4,3)
      p.dot(-4,0,cyan);p.dot(2,5,cyan)
    })
  }else{
    p.at(0,-10+sw,()=>{
      p.both(()=>{
        p.poly('#4585bc',1,-5,7,-11,7,-6,10,-7,7,1,9,6,4,4,2,8)
        p.line(cyan,3,-4,6,-8,6,0,8,-2)
        gleam(p,8+a,3-a,Yw)
      })
      p.oval(0,0,6,6,'#75b1dc')
      p.oval(-1,-1,5,5,Wht)
      p.poly('#a4e1ff',-5,-3,0,-10,4,-4)
      p.h(-3,2,7,water);p.h(-2,3,4,cyan)
      if(u.back){p.oval(0,-1,3,3,water);gleam(p,0,-1,cyan,2)}
      else glare(p,side,-3,cyan)
      p.poly(Wht,-4,2,0,4,4,2,0,8)
    })
  }
}
const whitePixel='#ffffff'

// Eight guardians of the river route
function boss(p,u,n){
  const q=wave[u.k],a=u.atk?1:0,w=u.walk?q:0
  p.at(u.side?2:0,0,()=>{
    switch(n){
      case 0:stag(p,q,a,w);break
      case 1:warrior(p,q,a,w);break
      case 2:tortoise(p,q,a,w);break
      case 3:phoenix(p,q,a);break
      case 4:spider(p,q,a,w);break
      case 5:crane(p,q,a);break
      case 6:whale(p,q,a);break
      case 7:guardian(p,q,a);break
    }
  })
}
function stag(p,q,a,w){
  const copper='#b95f36',pale='#fbc979'
  p.both(j=>{
    const dy=min(0,w*j)
    p.poly('#70333a',4,-15,10,-17,11,-12,9,-7,9,-2+dy,4,-2+dy,6,-7)
    p.v(7,-10,7,copper);p.box(4,-3+dy,6,2,K);p.h(5,-5+dy,4,G)
    p.v(3,-13,8,S);p.h(1,-5,4,K)
  })
  p.at(0,-22+round(q*.5)+a*3,()=>{
    p.oval(0,6,9,8,'#744340')
    p.oval(-1,5,8,7,copper)
    p.poly(Wht,-6,6,0,0,6,6,2,13,0,15,-3,12)
    p.both(j=>{
      p.oval(7,7,3,4,'#ae5838')
      p.h(7,6,2,Wht);p.dot(8,8,pale)
      // Ear and bell-flower antlers
      const r=q*j
      p.poly(copper,6,-4,15,-8,15,-4,10,1,7,1)
      p.line(Wht,9,-2,14,-6,13,-4,10,-2)
      p.fat(B,1,5,-7,8,-14,15,-16,18,-23)
      p.fat(B,1,9,-14,6,-19,7,-23)
      p.fat(B,1,15,-16,21,-15,24,-18)
      p.line(A,6,-7,8,-14,15,-17,18,-23)
      p.line(G,9,-14,6,-19,7,-23)
      p.line(G,15,-17,21,-16,24,-18)
      p.line(pale,10,-15,13,-19,13,-22)
      p.line(pale,18,-20,23,-22)
      p.v(20,-15,6,G);bell(p,20,-8+r,2)
      p.poly(teal,10,-18,10,-22,13,-19)
      p.poly(jade,14,-18,15,-22,19,-20)
      blossom(p,18,-23,j>0?pink:'#ff9aae')
      blossom(p,10,-17,coral);blossom(p,23,-17)
      p.dot(5,-23,pink);p.dot(13,-22,Wht)
    })
    p.oval(0,-2,9,9,'#803443');p.oval(-1,-3,8,8,'#e88846')
    p.both(()=>{
      p.poly('#ffd18d',8,-4,5,-5,2,-1,0,7,6,5,10,2)
      p.poly(B,2,-2,8,-5,6,-1,3,1)
      p.line(a?red:teal,3,0,6,-2);p.dot(5,-1,Yw)
      p.line(G,1,-6,5,-9,7,-8)
      p.line('#c83f39',5,2,8,1)
    })
    p.poly(Wht,-3,-9,0,-6,3,-9,1,-1,3,4,-3,4,-1,-1)
    p.oval(0,5,4,3,milkWhite);p.h(-1,4,3,K);p.dot(0,5,K)
    p.dot(0,-5,red);p.dot(0,-4,G)
    p.line(darkRed,-7,6,-4,8,0,9,6,7)
    bell(p,0,11,3);gleam(p,-1,10)
  })
}
const milkWhite='#fff6d6'
function warrior(p,q,a,w){
  const leaf='#397350',shine='#96d251'
  p.both(j=>{
    p.box(4,-9,5,8+min(0,w*j),navy);p.h(3,-2+min(0,w*j),8,I)
    p.h(4,-5,4,G);p.h(4,-8,4,teal)
  })
  p.at(0,-21+round(q*.45),()=>{
    p.poly('#193c4a',-10,-7,9,-7,15,12,7,14,0,12,-11,14,-16,11)
    p.poly(leaf,-6,-8,6,-8,11,9,0,14,-11,9)
    p.line(G,-8,2,0,6,8,2);p.line(G,-12,10,0,14,13,10)
    p.h(-6,4,13,red);bell(p,0,5)
    for(let i=-2;i<3;i++)p.v(i*4,7,4,teal)
    // Wind-blown sash and stacked bamboo pauldrons
    p.poly(red,-6,-7,-15,-9,-23,-5+q,-28,-7+q,-24,-2,-15,-4,-8,1)
    p.line(coral,-8,-7,-14,-8,-22,-4+q)
    p.both(j=>{
      for(let k=0;k<3;k++){
        p.poly('#19494b',5,-6+k*3,14,-6+k*3,17,-2+k*3,8,-1+k*3)
        p.h(8,-5+k*3,7,shine);p.h(9,-4+k*3,6,leaf)
        p.dot(11,-4+k*3,G)
      }
      p.box(12,1,5,7,I);p.h(12,4,5,G)
      p.oval(14,8,3,2,'#7f6043')
    })
    p.oval(0,-6,9,9,I)
    p.poly('#899d58',-8,-8,7,-9,6,0,1,4,-2,4,-7,0)
    p.poly('#f4d696',-7,-7,6,-8,5,-1,2,2,-2,2,-6,-1)
    p.line('#aa723e',0,-8,-2,0,1,0)
    glare(p,0,-5,red)
    p.line(K,-4,-1,-1,1,1,1,4,-1);p.dot(-2,1,Wht);p.dot(2,1,Wht)
    p.both(()=>{p.poly(G,5,-8,8,-16,9,-7);p.v(7,-4,4,red)})
    // Conical hat with a split bamboo crest
    p.poly('#15374a',-15,-10,0,-19,15,-10,8,-8,-8,-8)
    p.poly(leaf,-14,-11,0,-20,13,-11)
    for(let j=-3;j<=3;j++)p.line('#85b859',0,-19,j*4,-11)
    p.h(-13,-10,27,G)
    p.poly('#4f944e',-1,-17,-3,-25,1,-23,1,-18,7,-24,6,-20,2,-16)
    p.line(shine,-2,-24,0,-16,5,-22)
    gleam(p,0,-11,G,2)
    // Katana responds to the active attack phase
    const xx=a?29:21,yy=a?-7+q*4:-16+q
    p.line(I,14,7,xx,yy);p.line(silver,15,7,xx+1,yy);p.line(Wht,16,7,xx+2,yy)
    p.line(G,12,5,19,8);p.line(B,11,12,15,7);p.dot(15,8,Yw)
    p.line(S,-14,6,-21,12,-23,14);p.line(G,-18,8,-19,10)
  })
}
function tortoise(p,q,a,w){
  const sea='#157678',lit='#45c797',shell='#283e61'
  p.both(j=>{
    const dy=min(0,j*w)
    p.poly(sea,7,-15,18,-15,24,-7+dy,20,-2+dy,12,-5+dy)
    p.line(lit,12,-12,17,-13,21,-9+dy)
    for(let k=0;k<3;k++)p.line(Wht,17+k*3,-6+dy,16+k*3,-3+dy)
  })
  p.at(0,-19+round(q*.5),()=>{
    p.poly(shell,-23,6,-18,-6,-10,-12,-1,-14,10,-12,18,-6,23,6,12,11,-13,11)
    for(let j=-2;j<3;j++){
      p.at(j*8,abs(j)*3-6,()=>{
        p.poly('#24666c',-5,-3,-1,-6,5,-3,5,2,0,5,-5,3)
        p.poly('#389d89',-4,-2,0,-5,4,-2,1,2,-3,2)
        p.line('#85d087',-4,-2,0,-5,3,-3)
        p.line(shell,-4,2,0,4,4,2)
      })
    }
    p.both(j=>{
      p.poly('#366398',10,0,17,-12,22,-12,24,-8,20,-10,19,-6,27,-7,23,-1,20,2)
      p.line(cyan,10,-1,17,-10,22,-11,24,-8,20,-9,18,-5,26,-7)
      p.line(Wht,12,-2,17,-6,17,-8,21,-11)
      p.line('#5dc5ec',13,1,19,-2,22,-2)
      p.dot(25,-10+q,Wht);p.dot(21,-15-q,Wht)
      p.line('#e59641',0,0,12,-3,18,2,23,2)
      for(let k=2;k<=20;k+=3){
        const yy=round(-3+abs(k-11)*.53)
        p.line(G,k,yy+1,k+2,yy-1);p.dot(k,yy,Yw)
      }
      p.poly(Wht,13,0,16,1,13,4,16,5,14,8,11,5)
      p.h(12,2,4,red)
    })
    p.both(()=>{
      p.line('#84c268',3,-11,5,-15,9,-18)
      p.poly('#43885e',2,-13,4,-21,8,-15,10,-18,13,-14)
      p.h(3,-16,7,'#82d765')
    })
    p.poly(red,-5,-16,-5,-20,5,-20,5,-16,3,-16,3,-18,-3,-18,-3,-16)
    p.h(-7,-21,15,K);p.h(-6,-20,13,fiery)
    p.at(0,7+a*3,()=>{
      p.oval(0,0,10,8,shell);p.oval(0,-1,9,6,sea)
      p.poly(lit,-8,-2,-5,-6,0,-4,5,-6,8,-2,5,1,0,3,-5,1)
      glare(p,0,-2,G)
      p.oval(0,3,5,3,'#ade6a5');p.h(-4,3,9,shell)
      p.dot(-2,2,sea);p.dot(2,2,sea)
      p.line(G,-4,-6,0,-4,4,-6);p.dot(0,-5,Wht)
    })
  })
}
function phoenix(p,q,a){
  p.at(0,-22+q,()=>{
    const heat='#9c2344',fire='#f63529'
    for(const j of [-1,0,1]){
      p.poly(heat,j*4,0,j*10+q,10,j*14+q,12,j*10,17,j*5,14)
      p.line(fiery,j*4,1,j*10+q,13,j*12+q,13)
      p.line(G,j*3,7,j*8+q,14)
    }
    p.both(j=>{
      const dy=q*3-5*a
      p.poly(heat,1,-4,10,-7,18,-14+dy,27,-18+dy,25,-7+dy,29,-9+dy,25,1,20,4,21,8,11,5,6,8)
      p.poly(fire,3,-3,9,-7,16,-10+dy,25,-16+dy,21,-3+dy,26,-6+dy,20,3,12,2,8,6)
      for(let n=0;n<4;n++){
        const x=25-3*n,y=-14+dy+n*5
        p.line(fiery,5,-2+n*2,13,-4+n*2,x,y)
        p.line(G,9,-1+n,15,-6+n*3,x-1,y+1)
      }
      p.line(Yw,5,-3,9,-4,13,-7,17,-6+dy,22,-12+dy)
      p.poly('#d12432',12,5,16,1,18,3,19,-3,22,0,26,-2,23,4,27,5,21,6,22,10,18,7,14,8)
      p.line(A,14,6,20,4,22,0)
      if(a)flame(p,24,7+q*j,5,darkRed,fiery,G,q)
    })
    p.oval(0,2,6,9,'#ab2339')
    p.poly(fiery,-5,-3,0,-9,5,-2,3,6,0,11,-4,5)
    p.poly(G,-4,-1,0,-5,4,-1,0,7)
    p.both(j=>{
      p.line(A,3,8,4,11,6,13);p.h(5,12,3,G)
      p.poly(red,1,-8,4,-17+j*q,5,-12,8,-14,7,-8)
      p.line(G,2,-9,4,-13,5,-11,7,-12)
    })
    flame(p,0,-11,5,red,fiery,G,q)
    p.oval(0,-6,6,5,red)
    p.both(()=>p.poly(Wht,1,-4,6,-7,8,-8,5,-4,3,-2))
    glare(p,0,-7,cyan)
    p.poly(G,-2,-4,0,-6,2,-4,0,0);p.dot(0,-4,Wht)
    gleam(p,0,1,Wht)
  })
}
function gear(p,x,y,r,phase=0){
  p.at(x,y,()=>{
    p.oval(0,0,r,r,I)
    for(let k=0;k<8;k++){
      const a=k*PI/4+phase*.1
      p.box(round(cos(a)*r)-1,round(sin(a)*r)-1,3,3,'#b76c41')
    }
    plate(p,0,0,r,'#79504d','#d38643',G)
    p.oval(0,0,max(1,r-2),max(1,r-2),I)
    p.dot(0,0,G)
  })
}
function spider(p,q,a,w){
  const steel='#58374f',bronze='#c06c38',light='#ffb64c'
  p.both(j=>{
    for(let leg=0;leg<4;leg++){
      const n=leg%2?1:-1,t=n*w*j
      const elbowX=15+(leg%3)*4,elbowY=-31+leg*6+n*q-a*2
      const x=16+leg*4,y=-4-3*leg+t-a*(leg===3?8:1)
      p.fat(I,2,6,-21,elbowX,elbowY,x,y)
      p.fat(steel,1,6,-21,elbowX,elbowY,x,y)
      p.line(bronze,6,-22,elbowX,elbowY-1,x,y-1)
      p.line(light,elbowX,elbowY-2,elbowX+1,elbowY)
      plate(p,elbowX,elbowY,2,S,bronze,light)
      p.poly(steel,x-1,y,x+1,y,x-2,y+5)
      p.line(G,x,y-1,x-2,y+3)
    }
  })
  p.at(0,-22+round(q*.5),()=>{
    gear(p,0,-10,9,q)
    for(let j=0;j<8;j++){
      const a=j*PI/4+q*.1
      p.line('#a65634',0,-10,round(7*cos(a)),-10+round(7*sin(a)))
    }
    p.oval(0,-10,3,3,G);p.dot(0,-10,red)
    p.oval(0,0,13,11,navy);p.oval(-1,-2,11,9,'#79444f')
    p.both(()=>{
      p.poly('#ad5939',4,-6,9,-9,12,-3,10,1,5,3)
      p.line(G,5,-5,9,-7,10,-4)
      gear(p,10,0,4,q)
      p.poly(bronze,5,6,10,7,10,12+a*2,6,15+a*2,7,10)
      p.line(G,9,9,7,13+a*2)
    })
    p.oval(0,-3,7,6,I);p.oval(0,-3,5,5,darkRed)
    p.line(fiery,-4,-2,-1,-6,-2,-4,0,-2,2,-7,4,-1)
    p.oval(0,-2,3,3,fiery);p.oval(0,-1,2,2,G);gleam(p,0,-1,Yw)
    p.h(-6,3,13,S);p.h(-5,3,11,G)
    p.oval(0,7,8,4,'#38304b')
    glare(p,0,6,red)
    p.both(()=>{
      p.dot(6,6,fiery);p.dot(6,8,fiery);p.v(3,10,3,Wht)
    })
    p.dot(0,8,Yw)
  })
}
function crane(p,q,a){
  const plum='#5d4b94',mid='#79a7dc',frost='#e0ffff'
  p.both(j=>{
    p.line(plum,2,-17,4,-10,4+q*j,-3,7+q*j,-1)
    p.h(3+q*j,-2,5,G)
  })
  p.at(0,-22+q,()=>{
    p.both(j=>{
      const s=q*2-3*a
      p.poly(plum,0,-3,9,-10,16,-13+s,24,-23+s,23,-12+s,27,-15+s,22,-5+s,25,-7+s,22,1+s,18,6+s,11,8,8,5,4,11)
      for(let i=0;i<5;i++){
        const x=23-i,y=-20+i*5+s
        p.poly(mid,2,-4+i*2,x-8,y+6,x,y,x-2,y+7,9,6)
        p.poly(frost,3,-3+i*2,x-7,y+7,x,y,x-4,y+6,10,(i-2)*3)
        p.line(cyan,x-1,y+2,x-5,y+6,x-9,y+8)
      }
      p.line(Wht,3,-3,12,-9+s,17,-11+s)
      p.line('#9b93d2',5,-11,12,-5+s,17,2+s,20,9+q*j)
      p.line(frost,5,-11,12,-6+s,18,1+s,21,8+q*j)
      gleam(p,21,9+q*j,cyan)
    })
    p.oval(0,3,7,9,'#5c84be');p.oval(0,2,5,8,silver)
    p.poly(frost,-6,1,0,-2,6,1,4,10,1,15,-1,11,-4,14)
    p.line(plum,-5,3,0,7,5,3);p.line(mid,-4,7,0,10,4,7)
    p.fat(plum,4,2,1,4,-6,-1,-12)
    p.fat(Wht,3,1,1,3,-6,-2,-13)
    p.oval(-1,-14,6,4,frost);p.oval(-1,-16,4,3,red)
    p.line(G,-6,-15,-1,-14,4,-15)
    p.both(()=>{
      p.line(mid,4,-15,7,-10,6,-4,9,1,9,8)
      p.line(frost,5,-15,8,-10,7,-4,10,0,10,7)
      gleam(p,9,9,G)
    })
    p.at(-1,-13,()=>glare(p,0,0,cyan))
    p.poly('#e99255',-2,-11,1,-11,-2,-3)
    p.line(Yw,-2,-11,-2,-5)
    p.line(rose,-4,-2,2,0,6,-3);bell(p,1,0)
  })
}
function whale(p,q,a){
  const night='#262b66',deep='#294a96',sea='#4f80cc',mist='#a6e6f5'
  p.at(-2,-21+q,()=>{
    const lift=q*2-5*a
    p.poly(night,-9,-4,-17,-3,-23,-6,-28,-13+lift,-24,-10+lift,-16,-16+lift,-15,-9+lift,-10,-7)
    p.line(sea,-23,-8,-26,-11+lift,-22,-10+lift,-19,-10+lift,-16,-14+lift)
    p.poly(sea,-6,-9,-2,-19,4,-22,3,-16,10,-12)
    p.line(mist,-3,-17,3,-21,2,-14)
    p.oval(2,-1,18,13,night);p.oval(2,-2,17,11,deep)
    p.poly(sea,-14,-4,-9,-11,0,-14,12,-11,17,-7,6,-8,-5,-6)
    p.line('#7bb7e3',-14,-4,-8,-10,2,-12,10,-11)
    p.both(j=>{
      const dy=lift*j
      p.poly(night,9,2,16,-1,24,2+dy,29,0+dy,28,6+dy,24,11+dy,19,12+dy,13,8)
      p.poly('#4a58ab',13,2,22,5+dy,27,3+dy,21,9+dy,16,7)
      p.line(cyan,14,5,22,9+dy,26,7+dy)
      gleam(p,20,7+dy,Yw)
    })
    p.oval(1,6,13,6,'#648ac6');p.oval(1,5,12,5,mist)
    for(let j=-3;j<=3;j++)p.line('#6581c3',j*3,4,j*3+1,9-abs(j))
    p.oval(1,3,14,2+a*3,I)
    if(a)p.oval(1,5,10,2,'#d768a6')
    p.h(-7,2-a,16,'#869fd4')
    p.both(()=>{
      p.line(G,4,-3,8,-1,13,-4,14,-6)
      p.oval(9,-1,3,2,I);p.h(8,0,3,cyan);p.dot(8,-1,Yw);p.dot(10,-1,Wht)
    })
    p.line('#af95dc',-14,-3,-8,-6,-5,-5,1,-9,7,-6,12,-8)
    for(const [x,y] of [[-14,-3],[-8,-6],[-5,-5],[1,-9],[7,-6],[12,-8]])gleam(p,x,y,G,x===1?2:1)
    p.dot(0,-3,Wht);p.dot(4,-5,Wht);p.dot(-10,-9,Wht);p.line('#9baee6',-4,-1,1,0,4,-1)
    p.line('#f6c887',-21,-17+lift,-24,-11+lift,-21,-7)
    gleam(p,-20,-10+lift,Yw)
    if(a){gleam(p,1,4,cyan,3);gleam(p,-8,5,Wht)}
  })
}
function guardian(p,q,a){
  const dusk='#543366',cream='#fff4cf',lilac='#d0b8db'
  p.at(0,-23+round(q*.5),()=>{
    // Twin fans of tails unfold clear of the eclipse.
    p.both(j=>{
      for(let n=0;n<3;n++){
        const x=[18,27,26][n]+a,y=[-17,-5,9][n]+j*q-a*2
        const dx=13+n*2
        p.poly(dusk,3,12,dx-2,0,x-5,y+3,x,y-4,x+1,y+3,x-2,y+10,dx,16,6,16)
        p.poly(lilac,5,12,dx,1,x-4,y+3,x,y-2,x,y+3,x-3,y+9,dx,14)
        p.poly(cream,6,11,dx-1,3,x-3,y+3,x,y-1,x-1,y+6,dx+2,9)
        p.line(coral,x-5,y+6,x-3,y+6,x,y+4)
        p.line(red,x-4,y+7,x-1,y+6)
        p.dot(x-3,y+2,Wht)
      }
    })
    p.oval(0,-13,10,10,'#c34438');p.oval(0,-13,9,9,G)
    p.oval(0,-13,8,8,'#1b1939');p.oval(1,-14,6,6,'#352758')
    p.line('#a05576',-5,-10,-3,-7,1,-6,5,-9)
    p.line('#78456d',-1,-13,0,-15,1,-13,3,-12,1,-12,0,-10,-1,-12,-3,-12,-1,-13)
    if(a)gleam(p,0,-13,Yw,2)
    gleam(p,-6,-20,Yw,2);gleam(p,9,-16,G)
    p.oval(0,10,10,9,dusk)
    p.both(j=>{
      const y=a?-3*j:0
      p.poly(lilac,1,8,8,8,10,15+y,9,21+y,3,21+y)
      p.poly(Wht,3,12,8,10,7,16+y,8,20+y,4,20+y)
      p.line(red,3,16+y,8,15+y);p.line(G,3,17+y,8,16+y)
      p.poly(cream,4,3,13,-14,13,-3,16,1,12,4,16,7,7,9)
      p.poly(red,7,0,12,-10,12,-2,10,1)
    })
    p.poly(cream,-11,-2,-4,-6,4,-6,11,-2,12,6,8,9,0,14,-8,9,-12,6)
    p.both(j=>{
      p.poly(coral,3,4,11,0,9,3,6,6)
      p.poly(I,2,4,8,2,6,5,4,6)
      p.line(a?red:G,4,4,7,3)
      p.line(red,7,7,13,4);p.dot(11,7,fiery)
      p.line(dusk,9,-1,13,-3)
      p.line(red,1,12,7,11,11,8,14,13+j*q)
      bell(p,14,14+j*q,2)
    })
    p.h(-2,8,5,I);p.h(-1,9,3,B);p.dot(0,8,red)
    p.poly('#c92e3b',0,-5,2,-1,0,4,-2,-1);gleam(p,0,-1,Yw)
    p.line(G,-6,-4,-4,-8,0,-5,4,-8,6,-4)
    p.line(darkRed,-7,10,0,13,7,10);bell(p,0,15,3)
  })
}
