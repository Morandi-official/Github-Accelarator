import {X,Y,G,W,TAU,ARM,ammo,arenas,tiles,cx,cy,vent,rand,clamp} from './rules.js'
import {team,ivory,gold,navy,rect,rim,grad,dot,oval,arc,line,poly,glow,spark,glyph,mine,surface,label} from './art.js'
const {PI,sin,cos,abs,max,min,floor}=Math
const boards=[
 ['#c3de7a','#95c566','#74ac5f','#497c58','#214331','#a8f57f','#619447'],
 ['#ffdc95','#edb96e','#d48a52','#ae6439','#703c2e','#ffe997','#ad7245'],
 ['#e4fafa','#b7d9f1','#95bee5','#67a3d1','#244776','#f6ffff','#5375a5'],
 ['#556895','#434876','#292e5d','#29355b','#111b40','#9bfcff','#757bb4'],
 ['#846269','#694f5c','#453848','#382432','#271933','#ffa557','#42293b'],
 ['#c4e8dc','#8ec4c0','#6ba8b0','#558e92','#254456','#d6fffc','#497286']
]
const metal=[
 ['#e6fbf5','#aabebc','#789797','#486879','#243950'],
 ['#ffedb6','#e1b87c','#c19062','#876142','#553c32'],
 ['#fcffff','#addafa','#79afd9','#4379ab','#27406a'],
 ['#9ff8ff','#678bcb','#4b65a8','#373765','#18183a'],
 ['#ffab6b','#a67876','#795254','#50353d','#261d2c'],
 ['#efffff','#a2c5cf','#729eaf','#355d78','#19364e']
]
function plant(g,x,y,k,kind){
 g.save();g.translate(x,y);g.scale(k,k)
 oval(g,0,2,26,9,'#14292e38')
 if(kind===1){
   rect(g,-7,-37,15,39,'#357458',7);rect(g,-6,-38,7,37,'#66b067',4)
   line(g,'#3c8352',7,1,-12,13,-12,16,-17,16,-26)
   line(g,'#3a7e50',8,-4,-8,-15,-13,-15,-19)
   dot(g,-1,-37,5,'#f6694f');dot(g,-3,-40,3,'#ffd587')
 }else if(kind===2){
   rect(g,-4,-24,8,30,'#4e577b',3)
   for(let j=0;j<3;j++){
     const w=24-4*j,h=-4-j*12
     poly(g,'#31667c',-w,h,0,h-32,w,h,0,h+5)
     poly(g,'#96d7e8',-w,h-4,0,h-35,w,h-4,5,h,-7,h-6)
     poly(g,'#f3ffff',-w,h-4,0,h-35,w*.7,h-14,0,h-17)
   }
 }else{
   for(let j=0;j<7;j++){
     const dx=cos(j*2.71)*17,dy=-abs(sin(j*2.71))*25
     dot(g,dx,dy,13,'#397952');dot(g,dx,dy-4,11,j%2?'#65b94f':'#7bbc48')
     oval(g,dx-3,dy-9,6,3,'#b5df68')
   }
   for(let j=0;j<3;j++){
     dot(g,14-j*11,-15-j*3,5,ivory);dot(g,14-j*11,-15-j*3,2.5,'#ffaf46')
   }
 }
 g.restore()
}
function ground(g,id,seed){
 const a=boards[id]
 rect(g,0,0,W,W,grad(g,0,W,a[0],a[1],a[2]))
 for(let n=0;n<81;n++){
   const x=cx(n)-X-37,y=cy(n)-Y-37
   if(id>=3){
     rect(g,x+1,y+1,72,72,n%2?'#edfaff09':'#15193811',6)
     rim(g,x+.5,y+.5,73,73,6,a[4]+'60',1.6)
     line(g,a[5]+'36',2,x+9,y+3,x+61,y+3)
     for(let k=0;k<2;k++)dot(g,x+8+58*k,y+8+58*k,1.9,a[4]+'85')
   }else if(n%2===0)rect(g,x,y,G,G,'#fff1ca18')
 }
 for(let j=0;j<195;j++){
   const x=rand(seed,431+j)*W,y=rand(seed,917+j)*W
   if(id===0&&j%9===0){
     for(let q=0;q<5;q++)dot(g,x+cos(TAU*q/5)*4,y+sin(TAU*q/5)*4,3,'#fff7da')
     dot(g,x,y,3,'#efaa33')
   }else if(id===0&&j%3===0){
     line(g,'#43874781',3,x-4,y-4,x,y+2,x+2,y-4);line(g,'#f7ffa669',2,x+3,y+3,x+9,y)
   }else if(id===1&&j%4===0){
     g.strokeStyle='#bc735155';g.lineWidth=2.5
     g.beginPath();g.moveTo(x-12,y+3);g.quadraticCurveTo(x+2,y-4,x+13,y-3);g.stroke()
     line(g,'#ffedb477',2,x+1,y+2,x+14,y)
   }else if(id===2&&j%5===0){
     oval(g,x,y,14,5,'#86a8d64a');oval(g,x,y-2,16,4,'#f4ffffa8')
   }else if(id===4&&j%9===0){
     line(g,'#2f233e',6,x-7,y-6,x+6,y,x+2,y+7,x+14,y+12)
     line(g,'#ff8058a1',2,x-7,y-6,x+6,y,x+2,y+7,x+14,y+12)
   }else rect(g,x,y,3+rand(seed,j)*9,2+rand(seed,j+1)*3,j%2?a[5]+'41':a[6]+'45',2)
 }
 if(id<3){
   for(let j=0;j<19;j++){
     const a=rand(seed,4747+j),n=G*(j%9)+37
     if(a<.4)plant(g,j<9?n:j%2?W-6:7,j<9?j%2?25:W+1:n,.65+a*.38,id)
   }
 }else{
   for(let v of [0,W-10])for(let j=0;j<9;j++){
     const x=G*j+16
     rect(g,v,x,10,42,a[4],4);rect(g,x,v,42,10,a[4],4)
     for(let k=0;k<3;k++){
       rect(g,v+2,x+3+k*13,6,10,a[5],2)
       rect(g,x+3+k*13,v+2,10,6,a[5],2)
     }
   }
 }
 rim(g,1,1,W-2,W-2,10,a[4]+'61',12)
 rim(g,9,9,W-18,W-18,8,a[5]+'53',2)
}
function steel(g,x,y,id){
 const [edge,high,mid,low,dark]=metal[id],led=boards[id][5]
 g.save();g.translate(x,y)
 rect(g,-32,-18,66,58,'#18264047',9)
 rect(g,-32,-31,64,65,dark,9)
 rect(g,-29,-26,58,57,low,7)
 for(let j=-19;j<=19;j+=38)rect(g,j-5,17,9,15,dark,2)
 rect(g,-30,-34,60,58,edge,8)
 rect(g,-29,-31,58,54,grad(g,-31,54,high,mid),7)
 rim(g,-21,-23,42,38,7,low,2)
 rect(g,-18,-20,36,32,low,5)
 if(id<3){
   poly(g,mid,-14,6,-14,-12,0,-17,14,-12,14,6,0,11)
   for(let j of [-1,1]){
     line(g,dark,4,-10,6*j,0,6*j-7,10,6*j)
     line(g,edge,3,-10,6*j-3,0,6*j-10,10,6*j-3)
   }
 }else{
   for(let j=-2;j<=2;j++)line(g,dark,4,-12,j*5-4,12,j*5-4)
   for(let j=-1;j<=1;j++)line(g,led,2,-10,j*5-5,9,j*5-5)
 }
 for(let v of [-1,1])for(let u of [-1,1]){
   dot(g,23*v,20*u-4,3.4,low);dot(g,23*v-1,20*u-5,2.2,edge)
 }
 if(id===2){
   for(let j=-2;j<=2;j++){
     oval(g,j*10,-31,10,5,'#f3ffff')
     if(j%2===1)poly(g,'#eeffff',j*10-2,-31,j*10+7,-31,j*10+2,-17)
   }
 }else if(id===0){
   line(g,'#5e9940',3,-24,-31,-22,-15,-27,-8)
   for(let j=0;j<3;j++)oval(g,-25+j%2*6,-28+7*j,6,3.6,j%2?'#a4d653':'#6ab747')
 }else if(id===1){
   for(const y of [-14,5])for(const x of [-25,25])line(g,'#7d503b',2.8,x-4,y,x+4,y)
 }else for(let v of [-1,1])rect(g,14*v-7,-33,14,3,led,1)
 g.restore()
}
function crate(g,x,y,hp,id){
 const c=id===4?'#fa8e47':'#ffbf69',rimColor=id===4?'#773930':'#78402a'
 g.save();g.translate(x,y)
 rect(g,-31,-21,65,62,'#36203c48',10)
 rect(g,-31,-29,62,63,rimColor,7);rect(g,-28,-22,56,53,'#ae5b32',4)
 rect(g,-30,-33,60,59,'#ffde97',6)
 rect(g,-29,-30,58,55,'#da8247',6)
 rect(g,-24,-25,48,45,'#8e4b2a',4)
 for(let j=-1;j<=1;j++){
   const n=j*15
   rect(g,n-6,-23,13,41,grad(g,-23,41,'#a2532b','#da7e39'),2)
   line(g,'#e7a664',2,n+1,-18,n+2,-9,n+1,1)
 }
 for(const v of [-1,1]){
   line(g,'#914825',10,-22,21*v,22,-20*v)
   line(g,c,7,-22,21*v-3,22,-20*v-3)
   for(const u of [-1,1]){
     dot(g,23*v,21*u-3,2.8,rimColor);dot(g,23*v,21*u-4,1.55,'#fcdea2')
   }
 }
 if(hp===1){
   line(g,'#512e2a',5,-4,-31,1,-18,-5,-8,8,-3,1,8,5,24)
   line(g,'#512e2a',3,-5,-8,-15,1,-27,-1)
   poly(g,'#512e2a',6,-4,15,-6,7,3)
 }
 g.restore()
}
function barrel(g,x,y,t){
 g.save();g.translate(x,y)
 oval(g,0,9,31,25,'#53263940')
 rect(g,-25,-18,50,38,'#6b2c36',4);oval(g,0,16,25,13,'#6b2c36')
 rect(g,-23,-20,46,37,'#ec4d3c',4);oval(g,0,13,23,11,'#e44637')
 for(const h of [3,13])arc(g,0,h-9,24,'#842635',3,.3,.1*TAU)
 oval(g,0,-12,25,19,'#903039')
 oval(g,0,-15,24,17,'#ffac70');oval(g,0,-15,22,15,'#e84e3d')
 spark(g,0,-14,13,'#fff0b6',7);dot(g,0,-14,5,'#733045')
 glow(g,0,-14,17+3*sin(t*4),'#ffdf7885');g.restore()
}
function terrain(g,s,n,t){
 const id=s.id
 g.save();g.translate(cx(n),cy(n))
 if(id===0){
   rect(g,-29,-29,58,58,'#548543',10)
   rect(g,-27,-29,54,54,'#ffeb91',9)
   rect(g,-23,-26,46,48,'#df8935',7)
   if(n>40)g.rotate(PI)
   for(let j=-1;j<=1;j++){
     const y=j*12
     line(g,'#a3512b',6,-15,y+5,0,y-4,15,y+5)
     line(g,sin(t*6+j*2)>.23?'#fffde2':'#ffdd69',5,-15,y+3,0,y-6,15,y+3)
   }
 }else if(id===2){
   rect(g,-36,-36,72,72,grad(g,-36,72,'#a6f2ff','#80c6ed','#7eb6e5'),12)
   rim(g,-35,-35,70,70,11,'#d8ffff',2.3)
   poly(g,'#e2ffff6b',-35,-9,-7,-34,9,-35,-34,7)
   poly(g,'#e2ffff65',-11,34,34,-11,34,-3,-3,34)
   line(g,'#dfffffa6',2,-23,22,-8,9,-12,3,13,-10)
 }else if(id===3){
   dot(g,0,0,36,'#132040')
   glow(g,0,0,40,'#c655ffdc')
   for(let k=0;k<4;k++){
     const a=t*1.4+k*PI/2
     arc(g,0,0,33,'#dd85fa',5,.211,a)
     arc(g,0,0,26,'#adbcff',3,.17,-a)
     arc(g,0,0,19,'#e8a8ff',2,.22,a)
     dot(g,31*cos(a),31*sin(a),3.2,'#fae3ff')
   }
   dot(g,0,0,14,'#171535')
 }else if(id===4){
   const pulse=vent(n,s.clock)
   const warn=pulse>4.24,on=pulse>=5.7
   dot(g,-1,2,33,'#251933')
   dot(g,0,-1,30,'#a48071')
   dot(g,0,-1,26,'#3a253a')
   dot(g,0,-1,21,on?'#fff286':warn?'#ff6544':'#cc4028')
   for(let j=-2;j<=2;j++)line(g,'#55313c',5,-17,j*8,17,j*8)
   if(warn){
     arc(g,0,0,34,on?'#fffcd7':'#ff6944',4,(pulse-4.24)/1.46)
     glow(g,0,0,54,'#ff753c99')
     if(!on){
       dot(g,0,0,17,'#8a2332')
       rect(g,-3,-11,6,14,ivory,2);dot(g,0,9,3,ivory)
     }
   }
   if(on)for(let j=-1;j<2;j++){
     const h=22+10*cos(t*11+j*5)
     poly(g,'#ff843b',j*14-13,12,j*14,-h-13,j*14+12,12)
     poly(g,'#fff192',j*14-7,14,j*14,-h,j*14+8,14)
   }
 }else if(id===5){
   if(n>40)g.rotate(PI)
   rect(g,-37,-28,74,56,'#2b596b')
   rect(g,-37,-24,74,48,'#467383')
   for(let j=0;j<4;j++){
     const x=-37+(t*86+j*18.5)%74
     line(g,'#2f5368',3,x,-22,x,22)
   }
   for(const j of [-1,1]){
     line(g,'#8af6d7',4,j*9-7,-14,j*9+6,0,j*9-7,14)
     line(g,'#efc366',3,-32,j*26,31,j*26)
   }
 }
 g.restore()
}
function supply(g,slot,t){
 const [n,type,wait]=slot,x=cx(n),y=cy(n)
 const col=type?ammo[type].color:'#dfefda'
 g.save();g.translate(x,y)
 oval(g,0,3,31,28,'#20394c48')
 arc(g,0,1,29,'#f1f6ff75',3)
 if(wait){
   dot(g,0,1,27,'#1633478a')
   arc(g,0,1,27,col,4,1-wait/(type?11:17))
   if(type)glyph(g,type,-12,0,.45)
   else{rect(g,-20,-2,16,6,col,2);rect(g,-15,-7,6,16,col,2)}
   label(g,Math.ceil(wait),10,2,20,ivory)
 }else{
   glow(g,0,0,45,col+'c3')
   g.translate(0,2*sin(t*4)-4)
   if(type){
     poly(g,navy,-22,-19,22,-19,28,0,21,22,-21,22,-28,0)
     rect(g,-22,-23,44,43,navy,9)
     rim(g,-22,-23,44,43,9,col,2.6)
     rect(g,-16,-27,10,5,col,1);rect(g,6,-27,10,5,col,1)
     glyph(g,type,0,-2,.92)
   }else{
     rect(g,-23,-18,46,43,'#25836a',8)
     rect(g,-22,-22,44,41,'#f6fff2',8)
     rect(g,-15,-6,30,10,'#ee534f',2);rect(g,-5,-16,10,30,'#ee534f',2)
   }
   spark(g,23,-22,6+2*sin(t*5),ivory,4)
 }
 g.restore()
}
function backplate(g,s){
 const el=surface(g,720,1000)
 if(!el)return null
 const q=el.getContext('2d')
 q.lineCap=q.lineJoin='round'
 q.save();q.translate(X,Y);q.beginPath();q.roundRect(0,0,W,W,10);q.clip()
 ground(q,s.id,s.seed);q.restore()
 for(let j=0;j<81;j++)if(s.map[j]===3)steel(q,cx(j),cy(j),s.id)
 return el
}
function tracks(g,p,m,key,t){
 const arr=m[key]||(m[key]=[])
 const old=arr[arr.length-1]
 if(!old||Math.hypot(p.x-old.x,p.y-old.y)>11)arr.push({x:p.x,y:p.y,b:p.b,t})
 while(arr.length&&(t-arr[0].t>1.8||arr.length>31))arr.shift()
 for(const e of arr){
   g.save();g.translate(e.x,e.y);g.rotate(e.b);g.globalAlpha=.21*clamp(1-(t-e.t)/1.8,0,1)
   for(const r of [-1,1])rect(g,-3,19*r-6,6,12,'#24364b',1)
   g.restore()
 }
}
export function field(g,s,fx,p,o){
 const id=s.id,m=fx.mem,color=boards[id]
 const t=fx.reduceMotion?0:fx.now
 rect(g,0,0,720,1000,grad(g,0,1000,'#1a3349','#25475d','#122337'))
 rect(g,12,Y-12,696,W+26,'#091b2b',19)
 rect(g,15,Y-11,690,W+21,color[4],17)
 rect(g,18,Y-8,684,W+14,color[3],17)
 rim(g,21,Y-6,678,W+11,14,color[5]+'96',3)
 if(m.artId!==id){
   m.back=backplate(g,s);m.artId=id;m.traces0=[];m.traces1=[];m.craters=[]
 }
 g.save();g.beginPath();g.roundRect(X,Y,W,W,9);g.clip()
 if(m.back)g.drawImage(m.back,0,0)
 else{
   g.save();g.translate(X,Y);ground(g,id,s.seed);g.restore()
   for(let j=0;j<81;j++)if(s.map[j]===3)steel(g,cx(j),cy(j),id)
 }
 if(!fx.reduceMotion){
   tracks(g,p,m,'traces0',t);tracks(g,o,m,'traces1',t)
 }
 for(const e of s.fx)if(e[0]>(m.mark||0)){
   m.mark=e[0]
   if(e[3]==='boom'||e[3]==='blast'||e[3]==='crate'){
     m.craters.push(e)
     if(m.craters.length>11)m.craters.shift()
   }
 }
 for(const e of m.craters){
   const x=e[1],y=e[2]
   oval(g,x,y,31,23,'#44253c3d')
   for(let k=0;k<7;k++){
     const a=k*2.41,r=rand(e[0],k)*27
     rect(g,x+r*cos(a),y+r*sin(a),6,4,'#2420365a',2)
   }
 }
 if(id!==1)for(const n of tiles[id])terrain(g,s,n,t)
 for(const drop of s.drops)supply(g,drop,t)
 for(let j=0;j<81;j++){
   const hp=s.map[j]
   if(hp===4)barrel(g,cx(j),cy(j),t)
   else if(hp===1||hp===2)crate(g,cx(j),cy(j),hp,id)
 }
 for(const [i,x,y,age] of s.mines){
   const c=team[i]
   arc(g,x,y,46,c.hot+'96',2,clamp(age/ARM,0,1))
   mine(g,x,y,c.hot,t,.9,age>=ARM)
 }
 if(!fx.reduceMotion){
   for(let j=0;j<(id===2?37:18);j++){
     const x=X+(rand(s.seed,j+9)*W+21*t)%W
     const y=Y+(rand(s.seed,j+33)*W+(id===4?-1:1)*t*(34+rand(75,j)*17)%W+W)%W
     const r=rand(93,j)*1.7+1
     if(id===4)dot(g,x,y,r,'#ffad66b8')
     else if(id===1)line(g,'#fff3b348',2,x,y,x+18,y+2)
     else if(id===0)oval(g,x,y,r*1.7,r,'#fff6c482')
     else dot(g,x,y,r,id===2?'#ffffffe0':'#c6f7ff73')
   }
 }
 g.restore()
}
