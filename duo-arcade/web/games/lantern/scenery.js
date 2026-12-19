import {landmark} from './objects.js'
import {min,max,cos,sin,abs,TAU,sqrt,round,floor,clamp} from './lib.js'
import {sheet,box,dot,oval,gem,ring,glow,line,flare,wood,red,cream,honey,ink,palette,stream} from './tiles.js'

// Six tones from ink edge through half-light to petals in direct sun.
const leaves=[
 '283956 414b6d 486d55 6e9342 95bb50 d2e274',
 '1b3743 1d5a46 34794c 5ba552 94c74b e0e879',
 '174556 16615f 218871 57ac64 88d364 dbec8b',
 '543347 913543 b64235 de562a f58c2c fbc747',
 '302a43 473850 644554 955248 b57546 e49b41',
 '233957 34648a 598ab1 7fb0cd b0dbed f2f7fe',
 '1d224b 233064 35448a 5369b2 7088c7 aea7eb',
 '261933 42204a 6d2a55 a7355a d75462 f18463',
 '653a56 974465 c85072 eb7e91 ffabac ffebd4',
 '25304f 324963 38556a 397867 599568 8bb870',
 '252254 403a7d 6451a5 9362c3 c57aca ffa2da',
 '6d3c43 9e653c cc8532 e9a035 ffc04d fde184'
].map(s=>s.split(' ').map(c=>'#'+c))
const flags=[['#882639','#cc3840','#fa5a45'],['#173a49','#226370','#4fa5a5'],['#734344','#c17c37','#f2b54f'],['#2c284d','#544473','#825699'],['#3a4443','#687644','#93a757'],['#593850','#ce5476','#f0828d']]
const bark=['#2e2339','#543141','#7b473c','#b76a44','#ce8a58']
function shadowPine(g,x,y,h,b,c,r,z){
  for(let v=0;v<4;v++){
    const w=b-v*3,t=y-v*9
    for(let j=-w;j<=w;j++){
      const f=abs(j)/w,xx=x+j,dy=round(10*f),base=t+round(f*3)+round(1.75*sin(1.4*j))
      const top=t-16+dy
      box(g,xx,top,1,base-top+1,c[0])
      box(g,xx,top+1,1,base-top-2,c[j<0?2:1])
      box(g,xx,top,1,base-top-4,c[j<0?3:2])
      if(z===5){
        box(g,xx,top,1,base-top-6,c[4])
        box(g,xx,top,1,max(1,base-top-7),c[5])
      }else if(j%3===0||j%5===0)box(g,xx,top,1,max(1,base-top-6),c[j<0?4:3])
    }
    for(let j=0;j<15;j++){
      const a=r()*2-1,l=round(x+a*w)
      const p=t-9+round(abs(a)*7+r()*2)
      box(g,l,p,2,2,c[z===5?5:a<0?4:3])
      if(r()<.4)dot(g,l,p+2,c[5])
    }
  }
}
function canopy(g,c,x,y,w,h,r,grade=0){
  const points=[]
  for(let j=0;j<11;j++){
    const a=j*TAU/11+(r()-.5)*.31,t=.55+r()*.42
    const k=round(x+w*t*cos(a)),l=round(y+h*t*sin(a))
    const rw=3+floor(r()*4),rh=2+floor(r()*4)
    oval(g,k,l+2,rw+1,rh+1,c[0])
    points.push([k,l,rw,rh])
  }
  oval(g,x,y,w,h,c[1])
  for(const [k,l,b,d] of points){
    const b1=clamp(2+grade+(k<x?1:0)+(l>y+3?-1:0),1,4)
    oval(g,k,l,b,d,c[b1])
    oval(g,k-1,l-2,b-1,d-1,c[min(5,b1+1)])
  }
  for(let j=0;j<45;j++){
    const a=r()*TAU,t=sqrt(r()),u=cos(a)*t,v=sin(a)*t
    const px=round(x+u*(w+3)),py=round(y+v*(h+3)),b=clamp(3+grade+round(r()-v-u*.47-.47),1,5)
    box(g,px-1,py,2+floor(r()*2),1,c[b])
    if(r()>.28)box(g,px,py-1,2,1,c[min(5,b+1)])
    if(r()<.38)dot(g,px+2,py-2,c[min(5,b+1)])
  }
}
function bamboo(g,x,y,r){
  for(let j=0;j<6;j++){
    const b=x-10+j*4+round(r()*3),dx=floor(r()*14)-7,h=38+floor(r()*31),o=j%2
    for(let t=0;t<h;t++){
      const a=b+round(dx*t/h)
      box(g,a,y-t,3,1,'#164e42');dot(g,a,y-t,o?'#6aaf56':'#58935b')
      if(t%8===0){box(g,a-1,y-t,5,1,'#3c6842');box(g,a,y-t-1,3,1,'#c6d075')}
    }
    for(let l=0;l<4;l++){
      const z=r()>.5?1:-1,s=floor(y-h*(.4+r()*.56)),px=b+round(dx*(y-s)/h)
      line(g,px,s,px+z*6,s-5,'#285735')
      for(let u=0;u<6;u++){
        const xx=px+z*(2+floor(r()*5)),yy=s-5+floor(r()*3),a=round(r()*12)-5
        const c=leaves[1][2+floor(r()*4)]
        line(g,xx,yy,xx+z*(6+o),yy+a,c)
        line(g,xx+z,yy-1,xx+z*4,yy+round(a*.5)-1,c)
      }
    }
  }
}
function tree(g,x,y,z,v,r){
  const cherry=(z===0&&v!==3&&v!==5)||(z===7&&v===3)
  if(z===1&&v!==2&&v!==6){bamboo(g,x,y,r);return}
  const pine=(z===5&&v!==3)||(z===4&&v%2===0)||(z!==0&&v===6)
  const c=leaves[cherry?8:z===0&&v===5?9:z===6&&v%2?10:z===3&&v===1?11:z]
  const h=18+floor(r()*7),twist=(v%3-1)*3
  line(g,x-9,y,x+1,y-8,bark[0],2)
  line(g,x+8,y-1,x+1,y-7,bark[0],2)
  line(g,x-2,y-5,x-3+twist,y-h-9,bark[0],7)
  line(g,x-2,y-4,x-3+twist,y-h-9,bark[2],4)
  line(g,x-2,y-3,x-3+twist,y-h,bark[4])
  line(g,x,y-2,x+2,y-h,bark[1],2)
  line(g,x-5,y,x-1,y-9,bark[2],2);line(g,x+6,y,x+1,y-7,bark[1],2)
  if(pine){shadowPine(g,x,y-10,h,16,c,r,z);return}
  for(const j of [-1,1]){
    line(g,x,y-h+6,x+j*11,y-h-1,bark[0],4)
    line(g,x,y-h+6,x+j*11,y-h-2,bark[2],2)
    line(g,x+j*11,y-h-1,x+j*16,y-h-12,bark[0],3)
  }
  canopy(g,c,x-13,y-h-5,9,7,r,-1)
  canopy(g,c,x+13,y-h-5,10,7,r,-1)
  canopy(g,c,x+2,y-h-7,10,8,r,0)
  canopy(g,c,x+9,y-h-16,10,7,r,0)
  canopy(g,c,x-8,y-h-15,11,7,r,0)
  canopy(g,c,x+twist-2,y-h-23,10,6,r,1)
  for(let j=0;j<27;j++){
    const b=x+floor(r()*54)-27,t=y-h-floor(r()*22)
    box(g,b,t,2,1,c[2+floor(r()*4)])
    if(cherry&&r()>.66)dot(g,b+1,t+3,c[5])
  }
  if(z===5)for(let j=0;j<23;j++)box(g,x-18+r()*35,y-h-r()*20,4,2,c[5])
}
function boulder(g,x,y,z,r){
  const c=palette[z],w=8+floor(r()*6),h=7+floor(r()*7)
  for(let j=0;j<h;j++){
    const k=round(w*(1-(j/h)**3)),a=x-k
    box(g,a,y-j,k*2,1,c[7]);box(g,a+1,y-j,1+floor(k*1.35),1,c[8])
    if(j>h*.6)box(g,a+1,y-j,k+2,1,z===5?'#e7fafc':c[9])
  }
  for(let l=0;l<7;l++)box(g,x-6+r()*12,y-1-r()*4,3,1,c[7])
  box(g,x-3,y-5,2,3,c[7])
  if(z!==5)for(let j=0;j<6;j++){const m=x-w+2+r()*6,v=y-4-r()*4;box(g,m,v,4,2,c[1]);box(g,m+1,v,2,1,c[3])}
}
export function lantern(g,x,y,style=0){
  const c=style===0?['#721f33','#d83731','#fa6140','#ffc47a']:style===1?['#793648','#d66c39','#f8b557','#fff6b7']:['#2a2752','#59476e','#cb7396','#fccda9']
  box(g,x-2,y-1,5,13,ink);box(g,x-3,y,7,10,c[0]);box(g,x-4,y+2,9,6,c[0])
  box(g,x-3,y+2,7,6,c[1]);box(g,x-2,y+1,5,8,c[1]);box(g,x-2,y+1,4,7,c[2])
  box(g,x-2,y+2,2,5,c[3]);box(g,x-4,y+3,9,1,'#8c233930');box(g,x-4,y+6,9,1,'#8c233943')
  box(g,x-2,y-1,5,1,honey);box(g,x,y+12,1,3,c[1]);dot(g,x,y+12,honey)
}
function paperLine(g,x,y,z){
  for(const dir of [-1,1]){
    const b=x+dir*70
    box(g,b-1,y-28,3,29,wood);box(g,b-1,y-24,1,24,'#d4824d')
    box(g,b-2,y-29,5,4,ink);box(g,b-1,y-29,3,1,honey)
  }
  for(let i=-70;i<71;i++){
    const yy=y-16-round(10*(i/70)**2)
    dot(g,x+i,yy,ink)
    if(i%14===0){
      box(g,x+i,yy,1,4,ink)
      lantern(g,x+i,yy+4,i%28===0?0:1)
    }
  }
}
function lampPost(g,x,y,z,v){
  if(v%2){
    box(g,x-3,y-3,7,4,'#493947');box(g,x-1,y-15,3,13,'#766374')
    box(g,x-6,y-15,13,3,'#544b57');box(g,x-5,y-22,11,8,'#463d4a')
    box(g,x-4,y-22,9,7,'#d67942');box(g,x-3,y-21,5,6,'#ffe695')
    box(g,x-1,y-22,1,7,'#974b37')
    for(let j=0;j<6;j++)box(g,x-8+j,y-23-j,17-2*j,1,j===0?'#2e2834':'#615570')
    box(g,x-8,y-24,15,1,'#a48474');box(g,x-1,y-31,3,4,'#514056')
  }else{
    box(g,x-2,y-23,4,24,wood);box(g,x-2,y-21,1,19,'#c16e39')
    box(g,x-5,y-24,15,3,wood);box(g,x-5,y-24,15,1,honey)
    box(g,x-4,y-3,8,4,ink);box(g,x-3,y-3,5,1,'#96746a')
    lantern(g,x+6,y-20,z===6?2:0)
  }
}
function standard(g,x,y,z){
  const f=flags[z%flags.length]
  box(g,x-6,y-41,2,42,wood);box(g,x-8,y-40,18,2,wood)
  box(g,x-4,y-38,13,27,f[0]);box(g,x-3,y-38,10,25,f[1])
  box(g,x-4,y-34,12,1,honey);box(g,x-4,y-16,12,1,honey)
  gem(g,x+2,y-25,4,6,cream);gem(g,x+2,y-25,2,3,f[1])
  box(g,x-7,y-44,4,4,ink);gem(g,x-5,y-45,2,2,honey)
}
function sign(g,x,y){
  box(g,x-1,y-16,3,17,wood);box(g,x-1,y-9,1,9,'#c1814d')
  box(g,x-8,y-18,16,10,wood);box(g,x-7,y-17,14,7,'#d99457')
  box(g,x-7,y-17,14,1,'#ffce77')
  line(g,x,y-16,x+3,y-14,wood);line(g,x,y-12,x+3,y-14,wood);box(g,x-5,y-14,8,1,wood)
}
function torii(g,x,y,z){
  for(const d of [-1,1]){
    const xx=x+26*d
    box(g,xx-4,y-52,8,53,'#7e2231');box(g,xx-3,y-50,5,51,red);box(g,xx-3,y-47,2,43,'#f96541')
    box(g,xx-4,y-10,8,10,ink);box(g,xx-5,y-4,10,5,'#57475c')
    box(g,xx-3,y-3,5,2,'#806275');box(g,xx-4,y-11,8,1,honey)
    box(g,xx-6,y-49,12,4,'#802138');box(g,xx-5,y-47,10,1,honey)
    lantern(g,xx+10*d,y-34)
  }
  box(g,x-39,y-39,79,5,'#702339');box(g,x-39,y-39,79,3,'#e34931')
  box(g,x-35,y-53,71,5,red)
  for(let i=-43;i<44;i++){
    const j=round((i/43)**4*6)
    box(g,x+i,y-56-j,1,5,ink);dot(g,x+i,y-56-j,z===5?'#daeeff':'#7d6767')
    dot(g,x+i,y-51-j,honey);dot(g,x+i,y-50-j,'#e64831')
    if(abs(i)<=26){
      const yy=y-26-round((i/26)**2*6)
      box(g,x+i,yy,1,2,'#c38a4e');dot(g,x+i,yy,cream)
      if(i%10===0){box(g,x+i,yy+2,2,3,cream);box(g,x+i-1,yy+4,2,3,'#faf1d4');box(g,x+i,yy+6,2,2,cream)}
    }
  }
  box(g,x-5,y-51,11,17,honey);box(g,x-4,y-50,9,15,ink)
  gem(g,x,y-43,3,5,honey);gem(g,x,y-43,1,3,red)
}
function roof(g,x,y,w,h,z,v){
  const c=[
    ['#252034','#383349','#53516a','#716987','#a39494'],
    ['#2b1e33','#542d3b','#863c41','#b35146','#e88456'],
    ['#1b2938','#263d52','#39546b','#52728a','#85a0a4'],
    ['#3c2737','#603535','#914e37','#b57241','#ddaa61']
  ][v%4]
  for(let j=0;j<=h;j++){
    const f=j/h,extent=w-round(13*((1-f)**1.25))
    for(let i=-extent;i<=extent;i++){
      const bend=round((abs(i)/w)**4*5)
      const edge=abs(i)===extent
      const tile=(i+2*w+round(i*(1-f)*.13))%5,course=j%5
      const s=edge||j===h?0:tile===0||course===4?1:tile===1&&course<4?3:course===0?3:2
      dot(g,x+i,y-h+j-bend,c[s])
      if(j===h){
        dot(g,x+i,y+1-bend,tile===1?c[4]:c[1]);dot(g,x+i,y+2-bend,c[0])
      }else if(z===5&&(j<3||j>h-4&&j<h-1||tile===0&&j<6))dot(g,x+i,y-h+j-bend,'#dbe7ef')
    }
  }
  box(g,x-w+9,y-h-3,w*2-17,4,c[0]);box(g,x-w+10,y-h-2,w*2-19,2,c[3])
  box(g,x-w+10,y-h-3,w*2-19,1,z===5?'#ecf7fa':c[4])
  for(const d of [-1,1]){
    const xx=x+d*(w-10)
    box(g,xx-2,y-h-5,5,7,c[0]);box(g,xx-1,y-h-4,3,4,c[3]);dot(g,xx,y-h-4,c[4])
    gem(g,x+d*(w-1),y-5,2,3,c[0]);dot(g,x+d*(w-1),y-5,c[4])
  }
}
function curtain(g,x,y,w,f){
  box(g,x-w/2-2,y-2,w+4,2,wood)
  for(let j=0;j<w/5;j++){
    const k=x-w/2+5*j
    box(g,k,y,5,13,f[0]);box(g,k,y+1,4,10,f[1]);box(g,k+2,y+1,1,9,f[2])
    box(g,k,y+9,4,1,cream)
  }
  gem(g,x,y+5,3,3,cream);gem(g,x,y+5,1,1,f[1])
}
function house(g,x,y,z,v,temple=false){
  const f=flags[v%6],timber=temple?'#842338':'#60363d',panel=temple?'#d04332':'#a76045',light=temple?'#ec7448':'#db9062'
  const roofStyle=temple?0:v
  box(g,x-39,y-41,78,41,ink);box(g,x-37,y-37,74,32,timber)
  for(let j=0;j<5;j++)box(g,x-36,y-34+j*6,72,4,panel)
  box(g,x-39,y-31,78,3,timber);box(g,x-39,y-29,78,1,light)
  for(const d of [-1,1]){
    const a=x+d*24-9
    box(g,a-2,y-28,22,19,wood);box(g,a-1,y-27,20,17,'#e79859')
    box(g,a,y-26,18,14,cream);box(g,a,y-26,18,6,'#ffcc7b')
    for(let i=0;i<18;i+=3)box(g,a+i,y-27,1,16,'#9b5146')
    for(let i=0;i<14;i+=6)box(g,a,y-26+i,18,1,'#995142')
    box(g,a-2,y-11,22,2,timber);box(g,a-2,y-11,21,1,light)
    for(const t of [12,36]){
      const xx=x+d*t
      box(g,xx-2,y-38,5,34,timber);box(g,xx-1,y-36,2,32,panel);box(g,xx-1,y-32,1,27,light)
      box(g,xx-3,y-7,7,4,ink);box(g,xx-3,y-7,7,1,'#997372')
    }
  }
  box(g,x-10,y-28,20,23,'#362436')
  for(let j=0;j<18;j+=3)box(g,x-9+j,y-19,1,12,'#76515a')
  box(g,x-41,y-5,82,5,'#392334');box(g,x-41,y-5,82,1,'#c27b4b')
  box(g,x-13,y-4,26,6,'#655160');box(g,x-13,y-4,26,1,'#ceb38d');box(g,x-14,y-1,28,1,'#b49380')
  curtain(g,x,y-27,20,temple?flags[0]:f)
  box(g,x-42,y-38,84,6,'#492335')
  for(let j=-38;j<40;j+=6){box(g,x+j,y-35,4,4,timber);box(g,x+j,y-35,4,2,light)}
  roof(g,x,y-36,45,20,z,roofStyle)
  if(temple){
    box(g,x-22,y-65,44,13,timber)
    for(let j=-18;j<21;j+=6){box(g,x+j,y-63,4,9,panel);box(g,x+j,y-61,2,6,honey)}
    roof(g,x,y-63,28,12,z,0)
    box(g,x-1,y-87,3,9,ink);gem(g,x,y-86,2,3,honey)
    roof(g,x,y-30,20,10,z,1)
    lantern(g,x-18,y-27);lantern(g,x+18,y-27)
  }else{
    lantern(g,x-35,y-29,v%2)
    box(g,x-10,y-37,20,8,'#522839');box(g,x-9,y-36,18,6,honey);box(g,x-8,y-35,16,4,timber)
    for(let i=-5;i<=5;i+=5)gem(g,x+i,y-33,1,1,cream)
    if(v%2===0){
      const xx=x+34
      box(g,xx-5,y-13,10,12,wood);box(g,xx-4,y-11,8,9,'#b87741');box(g,xx-5,y-9,10,2,ink)
      box(g,xx-4,y-12,8,1,honey)
    }else standard(g,x+37,y-1,v)
  }
}
function stall(g,x,y,z,v){
  const f=flags[v%6]
  box(g,x-22,y-32,44,31,'#4d303b');box(g,x-20,y-29,40,27,'#8a4e3e')
  box(g,x-16,y-21,32,15,'#492e3c')
  for(let j=-20;j<=20;j+=40)box(g,x+j,y-25,2,25,'#f3ac63')
  box(g,x-24,y-10,48,5,wood);box(g,x-24,y-10,48,2,'#ffb96d')
  for(let i=0;i<6;i++){
    const xx=x-18+i*7
    oval(g,xx,y-12,3,2,['#e76346','#ffdc7c','#8fb570','#ed9151'][(i+v)%4])
    dot(g,xx-1,y-13,cream);box(g,xx-2,y-5,6,4,f[1])
  }
  for(let j=0;j<13;j++){
    box(g,x-18-j*.56,y-37+j,36+j*1.12,1,f[0])
    for(let i=0;i<9;i++)box(g,x+(i-4.5)*(4+j*.12),y-37+j,4+j*.12,1,i%2?f[1]:cream)
  }
  curtain(g,x,y-24,40,f)
  lantern(g,x+22,y-26,v%2)
}
export function stamp(p,z){
  const kind=p.kind,v=p.v
  const wide=['line','house','temple','torii','stall'].includes(kind)
  const w=kind==='line'?156:wide?108:72,h=kind==='temple'?98:82,x=w/2,y=h-5
  const g=sheet(w,h),r=stream(9911*z+v*273)
  switch(kind){
    case 'local':landmark(g,x,y,z,v);break
    case 'tree':tree(g,x,y,z,v,r);break
    case 'rock':boulder(g,x,y,z,r);break
    case 'line':paperLine(g,x,y,z);break
    case 'lantern':lampPost(g,x,y,z,v);break
    case 'torii':torii(g,x,y,z);break
    case 'sign':sign(g,x,y);break
    case 'standard':standard(g,x,y,z);break
    case 'shrub':canopy(g,leaves[z],x,y-5,6,3,r,0);break
    case 'temple':case 'house':house(g,x,y,z,v,kind==='temple');break
    case 'stall':stall(g,x,y,z,v);break
  }
  const opaque={local:[12,32],house:[42,60],temple:[44,78],stall:[24,36],tree:[21,44],torii:[34,54]}
  return {pic:g.canvas,x,y,obstacle:opaque[kind]}
}
