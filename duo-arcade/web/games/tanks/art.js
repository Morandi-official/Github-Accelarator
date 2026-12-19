import {ammo,TAU,HP,clamp,rand} from './rules.js'
const {sin,cos,PI,min,max,abs,hypot}=Math
export const team=[
 {main:'#15d2bd',dark:'#096871',base:'#124354',light:'#abfff2',hot:'#52ffe0',ink:'#12455c'},
 {main:'#ff6958',dark:'#bd3744',base:'#772d42',light:'#ffd795',hot:'#ff9963',ink:'#74302e'}
]
export const navy='#102437',ivory='#fff9e9',gold='#ffd774'
export function rect(g,x,y,w,h,c,r=0){
 g.fillStyle=c
 if(!r)g.fillRect(x,y,w,h)
 else{g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
}
export function rim(g,x,y,w,h,r,c,size=2){
 g.beginPath();g.roundRect(x,y,w,h,r);g.lineWidth=size;g.strokeStyle=c;g.stroke()
}
export function grad(g,y,h,...list){
 const c=g.createLinearGradient(0,y,0,y+h)
 list.forEach((v,i)=>c.addColorStop(i/(list.length-1),v));return c
}
export function dot(g,x,y,r,c){
 g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill()
}
export function oval(g,x,y,w,h,c){
 g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=c;g.fill()
}
export function glow(g,x,y,r,c){
 const f=g.createRadialGradient(x,y,0,x,y,r)
 f.addColorStop(0,c);f.addColorStop(1,c.slice(0,7)+'00')
 dot(g,x,y,r,f)
}
export function line(g,c,w,...a){
 g.beginPath();g.moveTo(a[0],a[1])
 for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1])
 g.strokeStyle=c;g.lineWidth=w;g.stroke()
}
export function poly(g,c,...a){
 g.beginPath();g.moveTo(a[0],a[1])
 for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1])
 g.closePath();g.fillStyle=c;g.fill()
}
export function arc(g,x,y,r,c,w=3,f=1,a=-PI/2){
 if(f<=0)return
 g.beginPath();g.arc(x,y,r,a,a+TAU*f);g.lineWidth=w;g.strokeStyle=c;g.stroke()
}
export function spark(g,x,y,r,c,n=5){
 g.beginPath()
 for(let i=0;i<2*n;i++){
   const a=i*PI/n-PI/2,k=r*(i%2?.51:1)
   g.lineTo(x+cos(a)*k,y+sin(a)*k)
 }
 g.closePath();g.fillStyle=c;g.fill()
}
export function label(g,t,x,y,size,color=ivory,align='center',style='bold'){
 g.font=style+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle'
 g.fillStyle=color;g.fillText(t,x,y)
}
export function surface(g,w,h){
 const canvas=g.canvas?.ownerDocument?.createElement?.('canvas')||
   (typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):null)
 if(canvas){canvas.width=w;canvas.height=h}
 return canvas
}
function shell(g,x,y,r,c){
 g.save();g.translate(x,y);g.rotate(r)
 rect(g,-6,-8,12,22,c,3);oval(g,0,-6,6,10,c)
 rect(g,-3,-10,3,13,'#fffbd6',2)
 rect(g,-7,6,14,3,'#543037')
 rect(g,-8,10,16,5,c,1)
 g.restore()
}
export function glyph(g,type,x,y,k=1){
 const c=ammo[type].color
 g.save();g.translate(x,y);g.scale(k,k)
 if(type===1){
   shell(g,-12,1,-.37,c);shell(g,12,1,.37,c);shell(g,0,-4,0,'#fff1ba')
 }else if(type===2){
   poly(g,c,-18,17,-12,1,0,-22,12,1,18,17,0,4)
   poly(g,ivory,-4,19,-4,-3,0,-14,4,-3,4,19)
 }else if(type===3){
   line(g,c,6,-15,14,-4,-10,5,8,15,-14)
   poly(g,ivory,4,-13,18,-21,20,-6)
   dot(g,-15,14,5,ivory)
 }else if(type===4){
   spark(g,0,0,23,c,8);spark(g,0,0,14,'#fff8af',7)
   dot(g,0,0,6,'#ff792a')
 }else shell(g,0,0,.35,c)
 g.restore()
}
export function dome(g,x,y,k,color){
 g.save();g.translate(x,y);g.scale(k,k)
 g.beginPath();g.moveTo(0,-26);g.lineTo(23,-18);g.lineTo(21,5)
 g.quadraticCurveTo(18,19,0,29);g.quadraticCurveTo(-18,19,-21,5)
 g.lineTo(-23,-18);g.closePath();g.fillStyle=color;g.fill()
 g.strokeStyle='#dafbff';g.lineWidth=3;g.stroke()
 g.beginPath();g.moveTo(0,-21);g.lineTo(18,-14);g.quadraticCurveTo(18,13,0,24);g.fillStyle='#3189c5';g.fill()
 line(g,'#f7ffff',4,-10,0,-2,8,11,-8);g.restore()
}
export function mine(g,x,y,c,t,k=1,armed=true){
 g.save();g.translate(x,y);g.scale(k,k)
 oval(g,0,7,25,13,'#11192755')
 for(let i=0;i<6;i++){
   const a=i*TAU/6
   line(g,'#132737',8,0,0,23*cos(a),20*sin(a))
   dot(g,22*cos(a),19*sin(a),3,c)
 }
 oval(g,0,2,20,17,navy);oval(g,0,-2,20,16,'#627483')
 oval(g,0,-4,17,13,'#33465b');oval(g,0,-6,13,10,c)
 oval(g,0,-8,10,7,'#142939')
 oval(g,0,-9,6,5,armed?'#ff5763':'#fff5c0')
 if(armed)glow(g,0,-9,15+3*sin(t*12),'#ff5348bb')
 g.restore()
}
function barrier(g,t,c,shield,quiet){
 const r=44+(quiet?0:1.65*sin(t*6.5))
 const ink=shield?'#77eaff':c.light
 dot(g,0,0,r,grad(g,-r,r*2,'#ceffff70','#b4ffff14','#93ffff50'))
 arc(g,0,0,r,'#13384f80',5);arc(g,0,0,r,ink,3)
 for(let j=0;j<6;j++){
   const a=j*PI/3+(quiet?0:t*.92)
   arc(g,0,0,r+3,'#ecffff',3.5,.086,a)
   dot(g,(r-4)*cos(a),(r-4)*sin(a),2.2,ink)
 }
 arc(g,0,0,r-9,'#ffffff90',3,.132,-2.84)
}
function body(g,p,c,track){
 g.save();g.rotate(p.b)
 rect(g,-27,-23,54,46,navy,9)
 for(let v of [-1,1]){
   const y=v*19
   rect(g,-32,y-9,64,18,'#0e2635',7)
   rect(g,-29,y-7,58,14,'#576478',5)
   rect(g,-25,y-5,50,10,'#1a3247',4)
   for(let j=0;j<7;j++){
     const x=(j*8+track)%56-28
     rect(g,x-2,y-6,5,12,'#6b7884',1)
     rect(g,x-1,y-6,3,3,'#b2bec3')
     rect(g,x-1,y+3,3,3,'#344455')
   }
   rect(g,-19,y-7,37,15,c.base,4)
   rect(g,-17,y-6,34,12,c.main,3)
   rect(g,-13,y-6,25,3,c.light,2)
   for(const x of [-12,12])dot(g,x,y+2,1.65,c.dark)
 }
 rect(g,-26,-18,55,36,c.base,7);rect(g,-24,-16,51,32,c.dark,5)
 rect(g,-22,-14,46,27,c.main,5)
 rect(g,-28,-10,11,20,navy,2)
 for(let j=-6;j<8;j+=4)rect(g,-27,j-1,7,2,'#759193')
 for(const v of [-1,1]){
   rect(g,19,v*10-5,10,10,c.base,3)
   rect(g,22,v*10-3,5,6,'#ffffae',2)
   glow(g,25,v*10,10,'#fff5a891')
 }
 g.restore()
}
function turret(g,p,c,t,quiet){
 const d=max(0,p.reload-p.cd),kick=p.shots&&!quiet?clamp(1-d/.18,0,1):0
 const load=p.cd>0&&d<.22?p.last:p.weapon,col=load?ammo[load].color:c.light
 g.save();g.rotate(p.a);g.translate(-7*kick,0)
 rect(g,1,-9,44,18,'#0b2735',4)
 rect(g,10,-6.5,33,13,grad(g,-6.5,13,c.light,c.main,c.dark),3)
 rect(g,18,-9,7,18,c.base,2)
 rect(g,19,-8,4,13,c.main,2)
 rect(g,33,-10,15,20,navy,4)
 rect(g,34,-8,11,16,c.dark,2)
 rect(g,35,-7,9,7,c.main,2);rect(g,35,-7,8,3,col,1)
 rect(g,44,-7,3,14,col,1)
 if(kick>.41){
   spark(g,49,0,23*kick,'#ff8c35',7)
   spark(g,51,0,15*kick,'#fff5a5',7)
   glow(g,55,0,35,'#ffc639ae')
 }
 g.restore()
 g.save();g.translate(0,-3)
 const flash=p.hit>.17
 for(const v of [-1,1]){
   rect(g,18*v-5,-7,10,16,navy,4)
   rect(g,18*v-4,-6,8,11,c.dark,3)
   rect(g,18*v-3,-6,6,4,c.light,2)
 }
 dot(g,0,1,23.5,navy)
 dot(g,0,0,21,c.dark)
 dot(g,0,-3,20,flash?ivory:grad(g,-23,40,c.light,c.main,c.main,c.dark))
 arc(g,0,-3,16,'#ffffff95',3,.152,-2.67)
 rect(g,-16,-9,32,16,'#13283d',7)
 rect(g,-13,-8,26,4,'#365470',2)
 for(const v of [-1,1]){
   if(flash)line(g,'#fffad4',2.1,6*v+v*2,-4,6*v-v*2,-1,6*v+v*2,2)
   else if(!quiet&&(t*1.07+p.birth*.5)%3.21<.092)line(g,ivory,2,6*v-2,0,6*v+2,0)
   else rect(g,6*v-2.35,-5,4.7,8,ivory,2)
 }
 if(load)rect(g,-7,10,14,3,col,2)
 g.restore()
}
export function tank(g,p,i,own,t,quiet,track=0){
 const c=team[i],speed=hypot(p.vx,p.vy)
 g.save();g.translate(p.x,p.y)
 oval(g,1,7,34,28,'#152c4366')
 if(!quiet){
   if(p.dash)for(let v of [-1,1]){
     const u=cos(p.b),w=sin(p.b)
     line(g,'#fff9798d',6,-w*v*16-u*24,u*v*16-w*24,-w*v*16-u*55,u*v*16-w*55)
   }
   if(p.hp<=2)for(let j=0;j<4;j++){
     const f=(t*1.1+j/4)%1
     dot(g,-20*cos(p.b)+sin(t*4+j)*9,-20*sin(p.b)-38*f,4+f*7,'#162b4659')
   }
   if(p.hit>.12)g.translate(sin(t*66)*3,cos(t*47)*3)
 }
 if(own){
   arc(g,0,0,36,'#14354f95',5)
   arc(g,0,0,36,'#fffcda',3)
   for(let j=0;j<4;j++)arc(g,0,0,37,c.hot,3,.092,PI/2*j+.44)
 }
 body(g,p,c,track)
 if(!quiet&&speed>35){
   for(let j=0;j<3;j++){
     const f=(t*3+j/3)%1,u=cos(p.b),v=sin(p.b),z=27+18*f
     dot(g,-u*z+v*(j-1)*14,-v*z-u*(j-1)*14,4+3*f,'#ffe8bf47')
   }
 }
 turret(g,p,c,t,quiet)
 if(p.ghost>0||p.shield>0)barrier(g,t,c,p.shield>0,quiet)
 g.restore()
 const y=p.y<154?p.y+40:p.y-54
 rect(g,p.x-30,y,60,13,navy,6)
 for(let j=0;j<HP;j++)rect(g,p.x-26+j*9,y+3,7.3,7,j<p.hp?c.hot:'#425468',2)
}
export function tracer(g,q){
 const [,x,y,u,v,i,,type]=q
 const col=type?ammo[type].color:team[i].hot,k=type===4?1.25:1
 g.save();g.translate(x,y);g.rotate(Math.atan2(v,u));g.scale(k,k)
 line(g,navy+'60',11,-35,0,0,0)
 line(g,team[i].hot,6,-26,0,-3,0)
 if(type===2)line(g,'#d2f9ff',3,-50,0,0,0)
 dot(g,0,0,10,navy);dot(g,0,0,7.25,col);dot(g,1,-1.5,3.5,ivory)
 if(type===3)arc(g,0,0,12,col,2,.7)
 g.restore()
}
export function event(g,e,t,quiet){
 const [id,x,y,kind,at,i,v]=e,f=clamp((t-at/100)/.6,0,1)
 const c=({hit:'#ff8f48',boom:'#ff673f',blast:'#ff9840',spark:'#ffd781',chip:'#ffe6a2',
   crate:'#ffc56f',heal:'#86ffc0',rush:'#ffef86',portal:'#d094ff',loot:ammo[v]?.color,plant:'#ffba4e',
   reflect:'#d7f9ff',shield:'#8feaff'})[kind]||ivory
 const r=kind==='blast'?v:kind==='boom'?85:kind==='crate'?58:39
 g.save();g.translate(x,y);g.globalAlpha=clamp(1.23-f*1.26,0,1)
 if(!quiet){
   arc(g,0,0,10+f*r,c,6-4*f)
   if(kind==='boom'||kind==='blast'){
     for(let j=0;j<7;j++){
       const a=TAU*j/7,u=cos(a)*r*f*.67,w=sin(a)*r*f*.67
       dot(g,u,w,(1-f)*27+6,'#e35427a0');dot(g,u,w-5,(1-f)*23,'#ffbe4dce')
       dot(g,u,w-9,(1-f)*14,'#fff7bcc7')
     }
   }
   for(let j=0;j<9;j++){
     const a=TAU*j/9,b=(10+f*r)*(.6+.49*rand(id,j))
     if(kind==='crate')rect(g,b*cos(a),b*sin(a),9*(1-f),15*(1-f),j%2?'#844831':c)
     else line(g,j%2?c:ivory,3+2*(1-f),cos(a)*b,sin(a)*b,cos(a)*(b+9),sin(a)*(b+9))
   }
 }
 const tag=kind==='hit'?'−'+v:kind==='boom'?'击破！':kind==='heal'?'修复':kind==='loot'?ammo[v].name:
   kind==='reflect'?'反弹':kind==='rush'?'加速':''
 if(tag){
   const h=y<166?42+16*f:-49-18*f
   const w=tag.length*23+15
   rect(g,-w/2,h-15,w,30,'#102338df',9);label(g,tag,0,h,21,c)
 }
 g.restore()
}
