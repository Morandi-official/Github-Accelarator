import {TAU,sin,cos,min,max,abs,floor,round,clamp,mix,rnd,chapter,tone} from './lib.js'
import {box,dot,line,ring,gem,oval,glow,flare,palette,ink,honey,cream} from './tiles.js'
import {lantern} from './scenery.js'
import {sprite} from './people.js'

const riskColors=['#ff4d4d','#ff9039','#6dd3ff','#f879ee']
const dust=['#ffc8d2','#d8f7ae','#ecf7cb','#ffbe3b','#ffb05b','#fffafa','#98fff7','#ffce79']
export function shimmer(g,land,x,y,t){
  const c=palette[land.a.zone]
  let j=0
  for(const [u,v] of land.water){
    j++
    if(u<x-16||u>x+land.W||v<y-16||v>y+land.H)continue
    const l=sin(t*2.4+j*17),r=v+round(8+3*sin(t*1.67+j))
    if(l>.17){
      const q=u+round(7+l*3)
      box(g,q-3,r,5+round(2*l),1,c[13])
      box(g,q+3,r+2,3,1,c[13])
      if(l>.82)box(g,q-1,r,4,1,c[14])
    }
    if(j%11===0&&l<-.8)flare(g,u+6,r+1,c[14],l<-.93?2:1)
  }
}
export function weather(g,s,land,cx,cy,t,simple,front){
  const W=land.W,H=land.H,z=land.a.zone,epic=s.g.k==='boss'
  const dusk=z>=6||epic||s.scene%5===4&&z!==5
  if(!front){
    if(z===4||z===5||land.a.waters)for(let j=0;j<12;j++){
      const x=round(((j*473+sin(.26*t+j)*17-cx*.33)%465+465)%465)-52
      const y=round(((j*73+t*1.8-cy*.34)%214+214)%214)-19
      oval(g,x,y,26+j%4*8,3+j%6,'#fff1de0d')
    }
    if(!dusk){
      g.save();g.globalAlpha=.042+.012*cos(t*.51)
      for(const b of [41,55,192,228,237]){
        const x=round(b+sin(t*.3)*13-cx*.03),w=b%3===0?22:8
        g.fillStyle='#fffed8'
        g.beginPath();g.moveTo(x,0);g.lineTo(x+w,0);g.lineTo(x-47+w,H);g.lineTo(x-52,H);g.fill()
      }
      g.restore()
    }
    return
  }
  const tint=dusk?z===7?'#35113035':z===6?'#14174c39':'#251c5b55':['#fff29c09','#12424219','#9ef4ff0a','#ff7c3811','#ff96420a','#85bfff12'][z]
  if(tint)box(g,0,0,W,H,tint)
  if(dusk||z===4){
    for(const p of land.a.props){
      if(p.x<cx-94||p.x>cx+W+84||p.y<cy-22||p.y>cy+H+64)continue
      const x=p.x-cx,y=p.y-cy,r=22+round(sin(t*4+x))
      if(p.kind==='lantern'||p.kind==='house'||p.kind==='stall'||p.kind==='temple')glow(g,x,y-16,'#ffb54775',r)
      if(p.kind==='line')for(let j=-4;j<=4;j++)glow(g,x+14*j,y-8-round(.4*j*j),'#ff873f52',13)
      if(p.kind==='torii')for(const j of [-36,36])glow(g,x+j,y-27,'#ff8d4777',18)
    }
  }
  if(!simple){
    for(let j=0;j<(z===5?60:31);j++){
      const m=rnd(97321,j),v=rnd(123,j),w=j*.47
      const x=round((((m*(W+18)+t*(4+v*8)+sin(t+w)*7-cx*.46)%(W+18))+(W+18))%(W+18))-9
      const y=round((((v*(H+14)+t*(6+m*8)*(z===4||z>5?-1:1)+cos(t+w)*3-cy*.38)%(H+14))+(H+14))%(H+14))-7
      const a=sin(t*2.1+j*5.6)
      if(z===0||z===3){
        box(g,x,y,2,1,dust[z])
        dot(g,x+(a>0?1:0),y+1,z===0?'#ed8299':'#e75219')
      }else if(z===5){box(g,x,y,j%5===0?2:1,1,dust[z])}
      else if(a>.15){
        if(a>.94)flare(g,x,y,dust[z],1)
        else dot(g,x,y,dust[z])
      }
    }
  }
  g.drawImage(land.shade,0,0)
}
export function objective(g,k,x,y,variant,t,c,complete){
  const d=round(sin(t*2.6+x*.13))
  if(!complete)ring(g,x,y,19,9,c,0,TAU,3)
  oval(g,x,y,10,3,'#2d204856')
  if(k==='meet'||k==='rescue'){
    sprite(g,'npc',x,y,0,'idle',t,variant)
    if(k==='rescue')for(const v of [-10,-4,4,10])box(g,x+v,y-15,1,15,'#784757')
  }else if(k==='gather'||k==='brew'){
    box(g,x-7,y-7,15,7,'#64363b');box(g,x-6,y-6,13,5,'#b87540')
    for(let j=-5;j<6;j+=3)box(g,x+j,y-6,1,5,'#e3a353')
    box(g,x-8,y-8,17,2,'#f0ae55')
    for(let j=-1;j<=1;j++){
      oval(g,x+j*4,y-9-j%2,2,2,j===0?'#ec5140':'#94cc50')
      dot(g,x+j*4-1,y-10-j%2,'#fff0aa')
    }
  }else if(k==='race'){
    ring(g,x,y-11,14,18,'#854641');ring(g,x,y-11,13,17,honey);ring(g,x,y-11,12,16,cream)
    for(const v of [-1,1])box(g,x+v*12-1,y-6,3,8,'#8a4240')
  }else if(k==='fish'){
    line(g,x-3,y,x+6,y-20,woodColor,2)
    line(g,x+7,y-19,x+10,y-10,cream)
    oval(g,x+10,y-8,1,2,'#ff5243');box(g,x+9,y-9,3,1,cream)
    box(g,x-5,y-5,7,5,woodColor);box(g,x-5,y-4,7,1,honey)
  }else if(k==='hunt'){
    glow(g,x,y-10,c+'99',12);gem(g,x,y-10+d,4,6,c);gem(g,x,y-10+d,2,3,'#ffffe9')
    flare(g,x+4,y-16-d,cream,1)
  }else if(k==='echo'){
    box(g,x-11,y-24,3,25,woodColor);box(g,x+8,y-24,3,25,woodColor);box(g,x-13,y-25,27,3,'#8a3a39')
    box(g,x,y-22,1,7,ink);oval(g,x,y-11,6,7,'#6f5742');box(g,x-6,y-11,13,8,'#8a7446');box(g,x-7,y-6,15,2,honey)
    box(g,x-4,y-14,2,5,cream);box(g,x-6,y-12,13,1,honey)
  }else if(k==='relay'){
    box(g,x-4,y-10,9,11,ink);box(g,x-3,y-10,7,10,'#a36d51');lantern(g,x,y-21,1)
  }else if(k==='seal'||k==='duet'||k==='defend'||k==='ruin'){
    oval(g,x,y,16,7,'#292439');oval(g,x,y,14,6,'#655a7d')
    ring(g,x,y,13,5,c);gem(g,x,y,6,3,c);gem(g,x,y,3,1,'#3b3759')
    glow(g,x,y-8,c+'6c',16);gem(g,x,y-12+d,5,7,c);gem(g,x,y-12+d,2,4,'#fffde9')
  }else if(k==='choice'||k==='extra'){
    gem(g,x,y-8,8,7,'#842e46');gem(g,x,y-10,8,7,'#f25849')
    gem(g,x,y-10,4,4,'#ffefba');box(g,x-6,y-15,13,2,woodColor)
    line(g,x,y-17,x,y-21,woodColor)
  }else{
    box(g,x-8,y-10,17,11,'#462839');box(g,x-7,y-11,15,10,'#c74f37')
    box(g,x-6,y-12,13,2,honey);box(g,x-8,y-7,17,2,honey)
    for(const j of [-6,5])box(g,x+j,y-11,2,11,'#eaa84b')
    box(g,x-2,y-7,5,4,cream);dot(g,x,y-5,ink)
  }
  if(!complete){
    const h=['meet','rescue','echo','race'].includes(k)?36:26
    gem(g,x,y-h+d,5,6,ink);gem(g,x,y-h+d,4,5,c);gem(g,x,y-h+d,2,2,cream)
  }
}
const woodColor='#6c3d43'
export function protect(g,k,b,t,v){
  const [x,y,h,f,w]=b
  oval(g,x,y,14,4,'#2c204a55')
  if(k==='escort'||k==='rescue')sprite(g,'npc',x,y,f,w?'walk':'idle',t,v)
  else if(k==='boat'){
    const n=round(sin(t*3))
    ring(g,x,y,17+n,4,'#89ecea')
    box(g,x-11,y-4+n,23,3,'#693545');box(g,x-8,y-1+n,17,2,'#e47f46')
    box(g,x-11,y-5+n,24,2,honey)
    lantern(g,x,y-16+n,1);glow(g,x,y-10+n,'#ffce5eaa',13)
  }else{
    box(g,x-11,y-6,23,7,'#3e2a43');box(g,x-9,y-8,19,5,'#94786a')
    box(g,x-6,y-22,13,14,'#86353b');box(g,x-4,y-22,9,14,'#df4737')
    box(g,x-10,y-24,21,3,ink);box(g,x-9,y-24,19,1,honey)
    lantern(g,x,y-16,1);gem(g,x,y-32+round(sin(t*2)),4,6,cream)
  }
  const by=y-(k==='boat'?27:k==='escort'||k==='rescue'?32:43)
  bar(g,x,by,29,h,'#ffcf5a')
}
export function bar(g,x,y,w,h,c){
  box(g,x-floor(w/2)-1,y-1,w+2,4,'#292036')
  box(g,x-floor(w/2),y,w,2,'#653444')
  box(g,x-floor(w/2),y,round(w*clamp(h/100,0,1)),2,c)
}
export function danger(g,s,t){
  for(const [x,y,r,left,k] of s.risks){
    const c=riskColors[k],l=1-left/100
    oval(g,x,y,r,r,'#ff163d37');ring(g,x,y,r,r,'#ff3755')
    ring(g,x,y,round(r*l),round(r*l),c)
    line(g,x-3,y-3,x+3,y+3,c);line(g,x-3,y+3,x+3,y-3,c)
  }
  for(const [id,,x,y,,,,anim,u,v,cast] of s.en){
    if(anim!==2||!cast)continue
    const f=cast/100
    line(g,x,y,u,v,'#70304678',2)
    line(g,x,y,mix(x,u,1-f),mix(y,v,1-f),'#ff5569')
    ring(g,u,v,round(6+f*7),round(6+f*7),'#ff5054')
    ring(g,u,v,6,6,'#fff1b4',0,TAU,2)
  }
}
export function orbs(g,s,prev,f){
  for(const [id,u,v,k] of s.shots){
    const before=prev?.shots.find(q=>q[0]===id)
    const x=before?mix(before[1],u,f):u,y=before?mix(before[2],v,f):v
    const c=riskColors[k]
    oval(g,x,y,4,4,'#631e50');oval(g,x,y,3,3,c);oval(g,x,y,1,2,cream)
  }
}
export function trail(g,s,t,local){
  for(const [id,k,x,y,v,at] of s.fx){
    const d=(t-at)/30
    if(d<0||d>.74)continue
    g.save()
    if(k==='slash'&&d<.23){
      const a=v/100-1.5+d*11
      for(let l=0;l<4;l++)ring(g,x,y,28-l,23-l,l===0?'#fafbd8':l===1?'#a8ffe5':'#42e3ce',a-.7,a+.5)
      line(g,x,y-9,x+27*cos(a),y+21*sin(a),cream)
    }else if(k==='fan'&&d<.2){
      const q=local[1]
      line(g,q.x,q.y-12,x,y-10,'#ffa078',2);line(g,q.x,q.y-12,x,y-10,cream)
      flare(g,x,y-11,cream,3)
    }else if(['jade','flare','flash','burst','link','phase'].includes(k)&&d<.5){
      const r=k==='burst'?v:k==='flash'?45:k==='link'?111:74
      const c=k==='jade'||k==='flash'&&!v?tone(0):k==='burst'||k==='phase'?'#ff6149':k==='link'?cream:tone(1)
      const radius=round((1-(1-d*2)**2)*r)
      g.globalAlpha=1-d*1.9
      ring(g,x,y,radius,radius*.8,c)
      ring(g,x,y,radius*.92,radius*.74,c,0,TAU,2)
      for(let j=0;j<12;j++){
        const a=j*TAU/12+d
        const a1=x+cos(a)*radius*.83,b1=y+sin(a)*radius*.64
        flare(g,a1,b1,c,2)
      }
    }else if(['spawn','fall','return','heal','favor','seal','clear','crit','cut','ouch'].includes(k)&&d<.53){
      const r=(k==='cut'?12:21)*d*2
      const c=k==='heal'||k==='return'?tone(0):k==='ouch'?'#ff695c':k==='spawn'||k==='fall'?'#d191fb':cream
      g.globalAlpha=min(1,1.62-d*3)
      for(let j=0;j<8;j++){
        const x1=x+cos(j*TAU/8+id)*r,y1=y-10+sin(j*TAU/8+id)*r*.66-d*16
        if(j%3===0)flare(g,x1,y1,c,1)
        else box(g,x1,y1,2,2,c)
      }
    }
    g.restore()
  }
}
