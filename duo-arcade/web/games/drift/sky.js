import {rand,TAU,clamp,conditions,bridge,tunnel} from './race.js'
import {rect,line,poly,dot,ellipse,grad,light,text,surface} from './paint.js'
const {abs,cos,sin,round,floor}=Math
export const H=249,Y=579,R=438
const skies=[
 ['#241458','#73329f','#ee578e','#ffb373'],
 ['#1f79c4','#59c7f2','#ffe6d1','#fff6e1'],
 ['#09132c','#231f5e','#61318c','#fe79ce'],
 ['#236ea0','#77c0d3','#ffcc94','#ffe6a8'],
 ['#080f33','#0e3462','#27638b','#9bdcca'],
 ['#126cbf','#22b3e8','#9aeeff','#fffce5']
]
const land=[
 ['#d75d96','#75407c','#251e42'],
 ['#71b399','#76ab57','#37564c'],
 ['#674b90','#1e2556','#161931'],
 ['#f18e4b','#e17339','#9d3731'],
 ['#ebfafa','#9bc3dd','#48769b'],
 ['#49d4d6','#0db5c7','#09678a']
]
function clouds(g,seed,k,h,white,warm){
 for(let j=0;j<13;j++){
   const x=rand(seed,13+j)*1530-110-h*60,y=72+rand(seed,54+j)*135,s=rand(seed,j)*.86+.53
   g.save();g.translate(x,y);g.scale(s,s)
   g.beginPath();g.moveTo(-115,4)
   g.bezierCurveTo(-86,-1,-76,-12,-60,-8)
   g.bezierCurveTo(-57,-37,-34,-51,-15,-39)
   g.bezierCurveTo(-8,-65,46,-54,50,-22)
   g.bezierCurveTo(62,-28,72,-22,74,-11)
   g.lineTo(117,3);g.closePath()
   g.fillStyle=grad(g,-54,64,white,warm);g.fill()
   poly(g,warm,-88,6,61,5,132,9,-52,9)
   g.restore()
 }
}
function peaks(g,seed,drift,base,frost,h,back){
 const step=back?216:163
 for(let k=-3;k<11;k++){
   const x=k*step-drift,high=H-(.54+rand(seed,k+81)*.6)*h,w=step*.96
   poly(g,base,x-w,H,x-w*.51,high+(H-high)*.46,x-w*.3,high+27,x,high,
     x+w*.28,high+(H-high)*.29,x+w*.41,high+30,x+w,H)
   if(frost){
     poly(g,frost,x-w*.4,high+44,x,high,x+w*.36,high+44,x+w*.16,high+28,
       x+w*.21,high+53,x-w*.03,high+21,x-w*.16,high+42,x-w*.21,high+29)
     poly(g,'#0f345a2c',x,high,x+w*.41,high+30,x+w,H,x+w*.18,H,x+w*.06,high+42)
   }
 }
}
const signColors=['#44fbff','#ffb251','#fc56c7','#e8ccff']
function city(g,seed,move,night,t){
 const neon=signColors
 for(let k=-8;k<53;k++){
   const x=k*32-move,h=(night?47:18)+rand(seed,k+176)*(night?145:58),w=24+rand(seed,k+103)*33
   if(x< -265||x>1500)continue
   const n=neon[abs(k)%4],y=H-h
   rect(g,x,y,w,h+1,night?k%2?'#111840':'#1d1949':'#532367')
   if(night){
     rect(g,x+2,y+1,w-4,3,n)
     rect(g,x+5,y+5,3,h-6,k%3?n:'#62549f')
     if(k%4===0){
       rect(g,x+11,y-15,w*.37,15,'#26235e')
       rect(g,x+15,y-40,2,34,'#7d68d7')
       dot(g,x+16,y-39,2+sin(t*4),n)
     }
   }
   for(let j=0;j<h-12;j+=9){
     if(rand(seed,k*71+j)>.32)rect(g,x+12,y+8+j,w-20,3,night?j%3===2?'#b888ee66':n+'90':'#f9a4ba89')
   }
 }
}
function wheel(g,move,t){
   const neon=signColors,cx=305-move*.73,cy=169
   for(let k=0;k<2;k++)line(g,'#201843',11,cx,cy,cx+(k?41:-41),H)
   for(let j=0;j<2;j++){
     g.strokeStyle=j?'#f888f3':'#864de7';g.lineWidth=j?3:6;g.beginPath();g.arc(cx,cy,87-j*7,0,TAU);g.stroke()
   }
   for(let k=0;k<18;k++){
     const a=k*TAU/18+t*.126,x=cx+86*cos(a),y=cy+86*sin(a)
     line(g,'#e872ee85',2,cx,cy,x,y)
     rect(g,x-6,y-4,12,10,'#21163a',3);rect(g,x-4,y-2,8,5,neon[k%4])
   }
   dot(g,cx,cy,11,'#7feaff')
}
function rocks(g,x,y,w,h,c,side,lit){
 poly(g,c,x-w*.63,y,x-w*.53,y-h*.27,x-w*.32,y-h*.42,x-w*.29,y-h*.88,
   x-w*.21,y-h*.92,x-w*.16,y-h,x+w*.27,y-h,x+w*.33,y-h*.82,
   x+w*.39,y-h*.79,x+w*.42,y-h*.39,x+w*.67,y)
 poly(g,side,x-w*.63,y,x-w*.53,y-h*.27,x-w*.32,y-h*.42,x-w*.28,y-h*.88,
   x-w*.08,y-h*.87,x-w*.1,y-h*.23,x+w*.17,y)
 poly(g,lit,x-w*.19,y-h,x+w*.27,y-h,x+w*.31,y-h*.92,x-w*.21,y-h*.95)
 for(let j=0;j<3;j++){
   const v=y-h*(.39+.12*j)
   poly(g,side,x-w*.09,v,x+w*.37,v-h*.04,x+w*.36,v+h*.015,x-w*.09,v+h*.037)
 }
}
function aurora(g,seed,h,t){
 for(let j=0;j<3;j++){
   const c=['#3af0db','#739dff','#9fecff'][j]
   const fn=x=>82+38*j+sin(x*.0067+h+.54*t+j*.4)*40+cos(x*.012-h+t*.18)*18
   const height=136-j*23
   g.beginPath()
   for(let x=-220;x<=1500;x+=20){
     const y=fn(x)
     if(x===-220)g.moveTo(x,y)
     else g.lineTo(x,y)
   }
   for(let x=1500;x>=-220;x-=20)g.lineTo(x,fn(x)-height)
   g.closePath()
   g.fillStyle=grad(g,-27,202,c+'00',c+'36',c+'92')
   g.fill()
 }
 for(let k=0;k<96;k++){
   const x=rand(seed,31+k)*1420-70-h*21,y=rand(seed,433+k)*191
   dot(g,x,y,.62+rand(seed,k)*1.47,k%5?'#f8f7ffba':'#fff6b9')
 }
}
function yacht(g,x,y,k,gold){
 g.save();g.translate(x,y);g.scale(k,k)
 line(g,gold?'#ffd3868c':'#edffffb3',3,-75,6,-16,4,47,7,57,6)
 poly(g,gold?'#401b58':'#075f7e',-50,-14,53,-14,37,3,-36,3)
 poly(g,gold?'#f1c7bb':'#f8fdf7',-50,-14,53,-14,47,-9,-46,-9)
 rect(g,-2,-116,4,107,'#663559')
 poly(g,gold?'#ff8d8b':'#f26556',-5,-109,-5,-20,-49,-21,-36,-61)
 poly(g,gold?'#fff2ce':'#f6ffff',4,-103,4,-19,57,-21)
 poly(g,gold?'#f77c52':'#22a3bf',4,-59,30,-59,37,-49,4,-49)
 g.restore()
}
function balloon(g,x,y,k,warm){
 g.save();g.translate(x,y);g.scale(k,k)
 for(const side of [-1,1])line(g,'#754467',1.45,side*23,9,side*7,50)
 rect(g,-8,46,16,11,'#833f40',2);rect(g,-9,46,18,4,'#ff9a58',2)
 for(let i=0;i<5;i++){
   const r=43-8*i,a=34-4*i
   g.beginPath();g.moveTo(r,-8)
   g.bezierCurveTo(r,-65,-r,-65,-r,-8)
   g.bezierCurveTo(-r,13,-a*.4,24,-a*.28,33)
   g.lineTo(a*.28,33);g.bezierCurveTo(a*.4,24,r,13,r,-8)
   g.fillStyle=i%2?'#fff4c5':warm?i<2?'#cf335e':'#ff6959':i<2?'#7e58b9':'#af78de'
   g.fill()
 }
 ellipse(g,-18,-32,9,4,'#fffbe588')
 rect(g,-10,31,20,4,'#b04352',2)
 g.restore()
}
function jelly(g,x,y,k,t,cyan){
 g.save();g.translate(x,y);g.scale(k,k)
 const c=cyan?'#79feff':'#d7acf5'
 light(g,0,0,84,c+'52')
 for(let j=0;j<6;j++){
   const px=(j-2.5)*12
   g.strokeStyle=c+(j%2?'b0':'70');g.lineWidth=3+j%3
   g.beginPath();g.moveTo(px,0)
   g.bezierCurveTo(px+28*sin(t+j),22,px-17*cos(t+j),43,px+14*sin(t*.86+j),75+sin(j*3.7)*15);g.stroke()
 }
 g.beginPath();g.moveTo(-49,0)
 g.bezierCurveTo(-46,-67,40,-59,49,0)
 g.quadraticCurveTo(23,12,0,9)
 g.quadraticCurveTo(-22,12,-49,0)
 g.fillStyle=grad(g,-44,54,c+'e8',c+'99',c+'66');g.fill()
 ellipse(g,0,0,48,10,c+'95');ellipse(g,-12,-28,13,5,'#e6ffffa8')
 g.restore()
}
function ocean(g,seed,h,t){
 for(let j=0;j<5;j++){
   const x=120+j*298-h*238
   const y=196+32*rand(seed,77+j),a=t*.71+j*2.7
   poly(g,'#f1fff1',x-3,H,x-1,y,x+2,y,x+4,H)
   for(let k=0;k<3;k++){
     const w=a+k*TAU/3
     poly(g,'#fffaf3',x,y,x+34*cos(w),y+34*sin(w),x+9*cos(w+.46),y+9*sin(w+.46))
   }
   dot(g,x,y,3,'#3e96ab')
 }
 for(let i=0;i<6;i++){
   const x=810+sin(.28*t+i)*166+22*i-h*136,y=110+cos(.57*t+i)*23
   const f=sin(t*4+i*3)*9
   line(g,'#2c6e9d',2.5,x-11,y-f,x-3,y-2,x,y+3,x+4,y-3,x+10,y-f)
 }
}
function deep(g,seed,t){
 rect(g,0,0,1280,H+1,grad(g,0,H,'#37d7eb','#0873b5','#11245a'))
 for(let j=0;j<16;j++){
   const x=(j*112+43*sin(t*.5+j)),m=rand(seed,j+11)*138
   poly(g,grad(g,0,221,'#d6ffff70','#41efff00'),x,0,x+34+m,0,x-99,236,x-164,236)
 }
 const x=898+192*sin(t*.33),y=121+12*sin(t*.84),a=sin(3.13*t)
 g.save();g.translate(x,y)
 // Broad manta silhouette and trailing barb visible above the glass.
 for(const s of [-1,1]){
   poly(g,'#07375ebc',-77,0,-23,-12*s,49,-(28+a*16)*s,15,0)
 }
 line(g,'#10395f',2,27,0,112,a*7,168,a*4-7)
 g.restore()
 for(let j=0;j<33;j++){
   const x=(rand(seed,1007+j)*1500+t*36)%1500-100,y=51+rand(seed,984+j)*145
   const k=3+12*rand(seed,235+j)
   ellipse(g,x,y,k,k*.41,'#082b58a8')
   poly(g,'#082b58a8',x-k*.7,y,x-k*1.61,y-k*.42,x-k*1.61,y+k*.42)
 }
}
function skyline(g,id,seed,h,t){
 const sky=skies[id]
 rect(g,-205,0,1690,H+1,grad(g,0,H,...sky))
 if(id===0){
   const x=816-h*154
   light(g,x,174,250,'#ffac53ad')
   for(let i=0;i<40;i++)dot(g,rand(seed,810+i)*1300-h*12,rand(seed,911+i)*115,1.35,'#fff4ffaa')
   g.save();g.beginPath();g.arc(x,183,105,0,TAU);g.clip()
   rect(g,x-107,77,214,172,grad(g,77,172,'#ffffbe','#ffcb5c','#ff7a77'))
   for(let i=0;i<9;i++)rect(g,x-110,127+i*14,220,1+i*.88,'#f6617b')
   g.restore()
   for(let i=0;i<12;i++){
     const u=rand(seed,17+i)*1490-120-h*65,v=90+rand(seed,151+i)*97
     poly(g,'#ffd5b35d',u-91,v,u,v-6,u+112,v,u-26,v+3)
   }
   peaks(g,seed,h*160,'#8a397e',null,61,false)
   city(g,seed,h*248,false,t)
 }else if(id===1){
   clouds(g,seed,0,h,'#ffffffeb','#ffe6e1ae')
   peaks(g,seed,h*91,'#6694bb','#fff5e5',135,true)
   peaks(g,seed+37,h*175,'#376fa0','#f5fbff',87,false)
   peaks(g,seed+11,h*226,'#317d80',null,46,false)
 }else if(id===2){
   const x=876-h*98
   dot(g,x,128,69,'#fc80cbd4')
   light(g,x,128,139,'#fa80f292')
   clouds(g,seed,2,h,'#3e2d78a3','#592d8881')
   city(g,seed,h*248,true,t)
 }else if(id===3){
   dot(g,720-h*72,148,65,'#ffefad')
   clouds(g,seed,1,h,'#fff7d9be','#ffd39961')
   for(let j=-1;j<7;j++)rocks(g,j*239-h*139,H,220,69+rand(seed,j)*86,'#cb6651','#974551','#fd9955')
   for(let j=-1;j<9;j++)rocks(g,j*180-h*223,H,159,20+rand(seed,j+30)*58,'#a84a40','#782f3d','#ec7b44')
 }else if(id===4){
   aurora(g,seed,h,t)
   dot(g,910-h*51,134,36,'#ebffff')
   light(g,910-h*51,134,94,'#bafffdb9')
   peaks(g,seed,h*139,'#293c6f','#caeeff',113,true)
   peaks(g,seed+3,h*191,'#12274f','#96c4dd',65,false)
 }else{
   clouds(g,seed,0,h,'#ffffff','#a6e8f7c3')
   peaks(g,seed,h*167,'#206d85',null,75,false)
 }
 rect(g,-205,H,1690,720-H,grad(g,H,480,...land[id]))
}
export function backdrop(g,id,seed,h,t,d,cache){
 const {cover}=conditions(id,d)
 const water=id===5&&cover>0
 const shift=clamp(h*222,-190,190)
 // A bounded panorama per active track. The wheel, surf, clouds of petals
 // and schools of fish animate independently of this distant skyline.
 if(cache&&!cache.sky){
   const el=surface(g,1664,720)
   if(el){
     const q=el.getContext('2d',{alpha:false})
     q.translate(192,0)
     skyline(q,id,seed,0,t)
     cache.sky=el
   }
 }
 if(cache?.sky)g.drawImage(cache.sky,-192-shift,0)
 else skyline(g,id,seed,h,t)
 if(id===2)wheel(g,shift,t)
 if(id===1){
   balloon(g,301-shift*.91+17*sin(t*.15),140+8*sin(.92*t),.77,true)
   balloon(g,815-shift*.71+29*cos(t*.13),121+10*sin(.73*t),.46,false)
 }
 if(id===4){
   for(let j=0;j<9;j++){
     const r=2.7+sin(t*2+j*11)*2.4
     const x=rand(seed,511+j)*1340-shift*.31,y=79+71*rand(seed,931+j)
     line(g,'#d9fffe',1,x-r,y,x+r,y)
     line(g,'#d9fffe',1,x,y-r,x,y+r)
   }
 }
 if(id===5){
   ocean(g,seed,h,t)
   if(cover){
     g.save();g.globalAlpha=cover;deep(g,seed,t)
     rect(g,0,H,1280,720-H,grad(g,H,480,'#164771','#082c51','#151a46'))
     jelly(g,1051-h*291+49*cos(t*.56),243+44*sin(t*.97),.94+.1*sin(t*1.64),t*1.7,false)
     jelly(g,148-h*167+41*sin(t*.42),280+26*cos(t*.78),.61+.1*sin(t*1.87),t*1.7+1,true)
     jelly(g,200-h*169+33*cos(t*.52),248+34*sin(t*.69),.35+.07*sin(t*1.61),t*1.7+3,true)
     for(let j=0;j<38;j++){
       const x=rand(seed,813+j)*1380-42+22*sin(t*1.54+j)
       const y=450-((rand(seed,689+j)*462+t*47)%470)
       const r=1.4+3*rand(seed,924+j)
       dot(g,x,y,r,'#b6eeff42');dot(g,x-r*.26,y-r*.35,r*.36,'#dfffff9f')
     }
     g.restore()
   }
 }
 if(id===0||id===5){
   for(let k=0;k<112;k++){
     const x=rand(seed,318+k)*1430-104-h*91
     const y=H+2+195*rand(seed,782+k)**2
     rect(g,x+sin(t*.8+k)*11,y,12+rand(seed,k)*52,1.7,id===0?'#ffb69261':'#cbfff656')
   }
   if(!water){
     yacht(g,150-h*255+21*sin(t*.22),278+sin(t*1.65)*2,.62,id===0)
     yacht(g,1180-h*212+27*sin(t*.17),259+cos(t*1.3)*1.3,.38,id===0)
   }
 }
}
function palm(g,x,y,k,flip,green=false){
  g.save();g.translate(x,y);g.scale(flip*k,k)
  const c=green?'#064f5b':'#29143e'
  poly(g,c,-13,0,1,-69,7,-130,2,-206,11,-203,18,-132,16,-62,9,0)
  line(g,green?'#438466':'#9b3966',4,9,-12,15,-78,16,-134,10,-191)
  g.translate(8,-195)
  for(let j=0;j<8;j++){
    g.save()
    g.scale(j%2?1:-1,1)
    g.rotate(floor(j/2)*.59-1.06+(j%2?.22:0));g.scale(.89+sin(2*j)*.21,1.15)
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(44,-46,104,-33,125,18)
    g.quadraticCurveTo(97,1,72,-4)
    g.lineTo(61,-17);g.lineTo(63,-5);g.lineTo(43,-6)
    g.lineTo(32,-17);g.lineTo(33,-5)
    g.quadraticCurveTo(19,-4,0,0);g.fillStyle=green?(j%3?'#17a075':'#0c8067'):j%3?'#301740':'#45184d';g.fill()
    g.strokeStyle=green?'#75d17f':'#ff988847';g.lineWidth=2.8
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(51,-40,101,-7);g.stroke()
    g.restore()
  }
  g.restore()
}
function sign(g,x,y,k,dir){
  g.save();g.translate(x,y);g.scale(k*dir,k)
  rect(g,-4,-85,8,86,'#331c46')
  rect(g,-37,-136,74,71,'#1d133d',8);rect(g,-34,-133,68,65,'#ffbb59',6)
  poly(g,'#301a46',-25,-125,-2,-125,25,-100,-2,-76,-25,-76,2,-100)
  g.restore()
}

function pine(g,x,y,k,seed){
 g.save();g.translate(x,y);g.scale(k,k)
 rect(g,-7,-139,14,143,'#39284a')
 for(let i=0;i<4;i++){
   const w=68-12*i,h=-24-45*i
   poly(g,'#102e49',-w,h+10,0,h-89,w,h+9,w*.43,h,0,h+6,-w*.65,h)
   poly(g,'#96d1ed',-w*.97,h,0,h-98,w*.96,h,w*.32,h-18,0,h-7,-w*.21,h-17)
   poly(g,'#ecffff',-w*.88,h-6,0,h-98,w*.56,h-37,0,h-47,-w*.22,h-28)
 }
 g.restore()
}
function blossoms(g,x,y,k,seed){
 g.save();g.translate(x,y);g.scale(k,k)
 poly(g,'#552f46',-15,0,-6,-60,-21,-153,-5,-150,6,-27,13,0)
 line(g,'#5f3655',13,-9,-75,36,-123,41,-169)
 line(g,'#663350',11,-16,-124,-65,-152,-71,-179)
 for(let i=0;i<7;i++){
   const x=(i%3-1)*63+rand(seed,i)*20+(i===6?61:0)-12,y=-126-floor(i/3)*41-rand(seed,91+i)*22
   const r=44+rand(seed,77+i)*18
   const lit=i%3?'#ffbed2':'#ffaebc'
   g.save();g.translate(x,y);g.scale(r,r)
   g.beginPath();g.moveTo(-.86,-.13)
   g.bezierCurveTo(-1,-.57,-.56,-.82,-.35,-.76)
   g.bezierCurveTo(-.2,-1.24,.67,-1.11,.65,-.6)
   g.bezierCurveTo(1.15,-.65,1.17,.19,.78,.24)
   g.bezierCurveTo(.54,.64,.14,.41,-.15,.46)
   g.bezierCurveTo(-.57,.78,-1.34,.26,-.86,-.13)
   g.fillStyle=i%2?'#d96194':'#e87c9d';g.fill()
   g.translate(-.04,-.21);g.scale(.94,.87)
   ellipse(g,0,-.29,.99,.63,lit)
   ellipse(g,-.26,-.59,.52,.31,'#ffdae6')
   if(k>.29)for(let j=0;j<8;j++){
     const px=rand(seed+i,j)*1.36-.69,py=rand(seed+i,79+j)*1.07-.92
     dot(g,px,py,.085,j%3?'#fff0f2':'#ed81a5')
   }
   g.restore()
 }
 g.restore()
}
function cactus(g,x,y,k,side){
 g.save();g.translate(x,y);g.scale(k*side,k)
 const green='#17645a',lit='#58a770'
 rect(g,-13,-161,27,163,green,11)
 rect(g,-11,-159,11,153,lit,7)
 for(const s of [-1,1]){
   const h=s<0?-64:-82
   g.lineCap='round';line(g,green,19,0,h,s*27,h,s*42,h-14,s*42,h-49)
   line(g,lit,5,s*38,h-14,s*38,h-48)
 }
 dot(g,-1,-161,9,'#ff6331')
 g.restore()
}
function archway(g,b,id,index){
 g.save();g.translate(b.x,b.y);g.scale(b.k,b.k)
 const ice=id===4,sea=id===5
 const c=ice?'#c7f6ff':sea?'#69ffff':index%2?'#ff61d4':'#51edff'
 const a=[-519,0,-515,-351,-384,-488,384,-488,515,-351,519,0]
 line(g,ice?'#21496b':sea?'#06304e':'#180f3f',39,...a)
 line(g,ice?'#579cc3':sea?'#197aa3':'#413c72',26,...a)
 line(g,c,8,...a)
 for(const s of [-1,1]){
   rect(g,s*508-24,-99,48,100,'#152035')
   rect(g,s*508-16,-89,32,74,c)
   rect(g,s*365-42,-508,84,32,'#1c2741',4)
   rect(g,s*365-36,-495,73,17,'#ecffff',4)
 }
 g.restore()
}
function tower(g,b,id,index){
 g.save();g.translate(b.x,b.y);g.scale(b.k,b.k)
 const main=id===0?'#832b5a':id===1?'#9c432f':'#833529',edge=id===0?'#ff8c83':'#ffd693'
 for(const side of [-1,1]){
   const x=493*side
   poly(g,'#321d40',x-39,0,x-27,-623,x+27,-623,x+39,0)
   poly(g,main,x-32,0,x-24,-617,x+23,-617,x+24,0)
   line(g,edge,9,x-side*22,-612,x-side*22,-4)
   line(g,edge,5,x,-532,x-side*18,-130)
   dot(g,x,-618,10,'#ff6145')
   light(g,x,-619,45,'#ff8f64bf')
 }
 rect(g,-501,-570,1002,56,main)
 rect(g,-501,-566,1003,9,edge)
 for(const s of [-1,1]){
   poly(g,main,s*483,-536,s*300,-528,s*483,-354)
   line(g,edge,6,s*471,-350,s*296,-517)
 }
 g.restore()
}
function street(g,x,y,k,s,n){
 g.save();g.translate(x,y);g.scale(k*s,k)
 const c=n%2?'#ff83d9':'#39faff'
 poly(g,'#100f32',-8,0,-8,-238,6,-238,8,0)
 poly(g,'#21173b',-7,-218,-95,-255,-95,-244,8,-194)
 line(g,c,7,2,-226,-92,-251)
 light(g,-85,-243,52,c+'ad')
 if(n%3===0){
   rect(g,6,-200,38,136,'#0f113a',3)
   rect(g,8,-192,33,121,c,4)
   text(g,n%2?'风':'光',24,-161,28,'#170c3d')
   text(g,'街',24,-120,28,'#170c3d')
 }
 g.restore()
}
function meadow(g,x,y,k,a){
 g.save();g.translate(x,y);g.scale(k,k)
 poly(g,'#48834f',-77,0,-92,-13,-44,-4,-53,-23,-5,-4,3,-18,18,-8,45,-29,40,-9,75,-16,72,0)
 for(let j=0;j<7;j++){
   const px=136*rand(a,7+j)-68,py=-27*rand(a,27+j)-8
   line(g,'#33683b',3,px+4,-1,px,py)
   ellipse(g,px,py,7,5,j%2?'#fff5ab':'#fff3ef')
   dot(g,px,py-1,3,'#f5954b')
 }
 g.restore()
}
function plant(g,cache,id,n,x,y,k,side){
 const variant=id===1?abs(n)%4:0
 function draw(g,x,y,k,s){
   if(id===4)pine(g,x,y,k,n)
   else if(id===1)blossoms(g,x,y,k,variant)
   else if(id===3)cactus(g,x,y,k,s)
   else palm(g,x,y,k,s,id===5)
 }
 if(cache){
   if(!cache.plants)cache.plants=[]
   let pic=cache.plants[variant]
   if(!pic){
     pic=surface(g,336,360)
     if(pic){draw(pic.getContext('2d'),168,350,1,1);cache.plants[variant]=pic}
   }
   if(pic){
     g.save();g.translate(x,y);g.scale(k*side,k)
     g.drawImage(pic,-168,-350);g.restore();return
   }
 }
 draw(g,x,y,k,side)
}
export function objects(g,id,n,b,seed,turn,cache){
 const d=n*16,covered=tunnel(id,d)>.17,cross=bridge(id,d)>.23
 if(covered){
   if(n%2===0)archway(g,b,id,n/2)
   return
 }
 if(cross&&n%8===0)tower(g,b,id,n)
 for(const v of [-1,1]){
   const a=rand(seed,783+n*5+v),x=b.x+v*b.w*(1.33+.43*a)
   const k=b.k*(.91+a*.77),near=x>-k*285&&x<1280+k*285
   if(abs(turn)>.49&&v*turn<0&&n%4===1){
     sign(g,b.x+v*b.w*1.135,b.y,b.k*.96,-v)
   }else if(!cross&&near){
     if(id===1||id===4||id===3&&n%3!==2||(id===0||id===5)&&(n+v)%3!==0)
       ellipse(g,x,b.y,k*81,k*13,id===4?'#276ea449':'#2d143740')
     if((id===0||id===5)&&(n+v)%3!==0)plant(g,cache,id,n,x,b.y,k,v)
     else if(id===1){
       if((n+v)%3!==0)plant(g,cache,id,n+v,x,b.y,k,v)
       if(k>.19)meadow(g,x,b.y,k,n+v)
     }
     else if(id===4)plant(g,cache,id,n,x,b.y,k,v)
     else if(id===2&&n%2===0)street(g,x,b.y,k,v,n/2+(v>0?1:0))
     else if(id===3&&n%3===1)plant(g,cache,id,n,x,b.y,k,v)
     else if(id===3&&n%3===0)rocks(g,x+v*b.w*.41,b.y,k*270,k*(300+123*a),'#c85429','#813044','#ff9951')
   }
   if(n%2===0){
     const u=b.x+v*b.w*1.135
     rect(g,u-5*b.k,b.y-51*b.k,10*b.k,51*b.k,'#1e2038')
     rect(g,u-6*b.k,b.y-52*b.k,12*b.k,21*b.k,id===2?'#4afaff':'#ffe48c')
   }
 }
}
export function weather(g,id,wind,t,fast,lightweight){
 const small=lightweight?.56:1
 if(id===2&&wind.rain>.045){
   for(let k=0;k<144*small;k++){
     const x=rand(86,k)*1450,y=((rand(363,k)+t*(.85+rand(82,k)))*800)%800-70
     line(g,wind.rain>.53?'#b6dfff69':'#b6dfff40',k%3?1:1.74,x-y*.24,y,x-y*.24-7,y+27)
   }
 }else if((id===1||id===4)&&wind.cover<.5){
   const pink=id===1
   for(let k=0;k<(pink?39:91)*small;k++){
     const x=(rand(399,k)*1480+t*(61+rand(88,k)*164))%1480-90
     const y=46+(rand(66,k)*641+t*(57+77*rand(915,k)))%641
     const r=1+rand(92,k)*3.65
     if(pink){
       g.save();g.translate(x,y);g.rotate(k+t*2);ellipse(g,0,0,r*1.91,r*.81,'#ffd6ebd9');g.restore()
     }else dot(g,x,y,r*.74,'#eeffffc4')
   }
 }else if(id===3&&abs(wind.wind)>.21){
   const v=wind.wind>0?1:-1
   rect(g,0,0,1280,720,grad(g,90,590,'#ff943300','#ffaf5722','#ff9f4421'))
   for(let j=0;j<36*small;j++){
     const x=(rand(831,j)*1570+t*776)%1570,y=120+rand(504,j)*496+24*sin(t+j)
     line(g,'#ffe4bd7a',1+j%3,v<0?1280-x:x,y,(v<0?1280-x:x)-115*v,y+5)
   }
 }
 if(fast)for(let k=0;k<28*small;k++){
   const a=rand(552,k)*TAU,p=(t*1.34+rand(58,k))%1,r=356+p*391
   const x=640+cos(a)*r,y=345+sin(a)*r*.67
   line(g,'#85ffffa8',1.42+p*2,x,y,x+cos(a)*128,y+sin(a)*91)
 }
}
