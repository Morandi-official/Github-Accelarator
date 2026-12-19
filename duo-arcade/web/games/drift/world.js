import {route,tracks,clamp,TAU,bridge,tunnel,marker,conditions,level} from './race.js'
import {paint,rect,poly,line,dot,ellipse,chip,text,light,coupe,item,gate} from './paint.js'
import {H,Y,R,backdrop,objects,weather} from './sky.js'
const {PI,abs,sin,cos,max,min,floor}=Math
const roadTones=[
 ['#342741','#372941','#ff5376','#ffd6a6','#fff1cf'],
 ['#465467','#485669','#ff577b','#fff0e4','#fff6dc'],
 ['#1d1f3d','#222542','#ff54bf','#30e7fa','#afe2ff'],
 ['#503539','#543638','#e14c23','#ffdea0','#ffd68a'],
 ['#384969','#394d6b','#5086de','#e3f9ff','#cffffa'],
 ['#294d6c','#2d526f','#ffbd4c','#f8f3ce','#efffff']
]
// Project strips on a world-anchored grid. Lane dashes travel with the track
// at all frame rates. Batching consecutive strips also avoids bright seams in
// low-resolution Canvas implementations at the junction of two quads.
function road(g,id,p,seed,point,low){
 const colors=roadTones[id],sea=id===5,night=id===2,snow=id===4
 const points=[]
 let visibleL=-1e6,visibleR=1e6
 for(let d=p.d-8,z=-8;z<458;){
   const b=point(z)
   b.at=d;b.bridge=bridge(id,d);b.inside=tunnel(id,d)>.17
   b.lo=visibleL;b.hi=visibleR
   if(b.inside){
     visibleL=clamp(b.x-b.w*1.178,visibleL,visibleR)
     visibleR=clamp(b.x+b.w*1.178,visibleL,visibleR)
   }
   b.outside=b.bridge<.23&&!b.inside;b.width=1.9+.13*sin(d*.039)
   b.rumble=floor(d/6)&1;b.stripe=floor(d/8)&1
   if(snow)b.ice=conditions(id,d).ice>.24
   points.push(b)
   const step=z<68?2:z<168?4:z<260?8:12
   d=step*(floor(d/step)+1);z=d-p.d
 }
 const last=points.length-1
 function ribbon(c,l,r,enabled,lh=0,rh=lh,follow=0){
   g.beginPath()
   for(let i=0;i<last;){
     if(enabled&&!enabled(points[i])){i++;continue}
     const start=i
     while(i<last&&(!enabled||enabled(points[i])))i++
     for(let n=start;n<=i;n++){
       const b=points[n],off=follow*(b.width-1.9),x=clamp(b.x+b.w*(l-off),b.lo,b.hi),y=b.y-b.k*lh
       if(n===start)g.moveTo(x,y);else g.lineTo(x,y)
     }
     for(let n=i;n>=start;n--){
       const b=points[n]
       g.lineTo(clamp(b.x+b.w*(r+follow*(b.width-1.9)),b.lo,b.hi),b.y-b.k*rh)
     }
     g.closePath()
   }
   g.fillStyle=c;g.fill()
 }
 const outside=b=>b.outside,tube=b=>b.inside,cross=b=>b.bridge>=.23
 const ground=(r,c,follow=false)=>ribbon(c,-r,r,outside,0,0,Number(follow))
 if(id===0||sea){
   ground(1.99,sea?'#c3ffff':'#ffadd1',true)
   ground(1.9,sea?'#ffdfa0':'#cf6c83',true)
   ground(1.49,sea?'#7fc183':'#75345f')
 }else if(id===1){
   ground(1.57,'#94cc65');ground(1.22,'#fae4a6')
 }else if(night){
   ground(2.05,'#14122e');ground(1.93,'#39345a')
   if(!low)for(const s of [-1,1])ribbon('#fb3ccf',1.91*s,1.93*s,outside)
 }else if(id===3){
   ground(1.69,'#fa9d55');ground(1.29,'#ffb06c')
 }
 if(!low)for(let j=0;j<last;j++){
   const a=points[j],b=points[j+1]
   if(a.outside&&a.stripe)rect(g,0,b.y,1280,a.y-b.y+.3,'#260d3c0a')
 }
 ribbon(colors[1],-1.15,1.15)
 const anyTunnel=points.some(tube),anyBridge=points.some(cross)
 if(anyTunnel)ribbon('#141f40',-1.15,1.15,tube)
 ribbon('#10062717',-.94,.94,b=>b.stripe)
 if(snow){
   ribbon('#a5d9f65e',-.94,.94,b=>b.ice)
   ribbon('#eaffff49',-.78,.39,b=>b.ice&&b.at%16<2)
   ribbon('#d8fcff36',-.13,.81,b=>b.ice&&b.at%16>=8&&b.at%16<10)
 }
 if(night&&!low){
   ribbon('#f548ad22',-.93,-.62,outside);ribbon('#52dcff49',.64,.92,outside)
   ribbon('#fe37be38',-.93,-.62,b=>b.outside&&floor(b.at/16)&1)
   ribbon('#56cfff55',.64,.92,b=>b.outside&&floor(b.at/16)&1)
 }
 for(const s of [-1,1]){
   ribbon(colors[3],.991*s,1.085*s)
   ribbon(colors[2],.991*s,1.085*s,b=>b.rumble)
   ribbon(colors[4],.956*s,.971*s)
   ribbon(colors[4],.325*s,.342*s,b=>b.rumble)
   if(!low){
     ribbon('#0f172218',.54*s,.62*s)
     ribbon('#070d1715',.13*s,.22*s)
   }
 }
 // Bridge and tunnel trim are above the tarmac. Draw into the distance
 // first so the inside of the next bend can disappear behind the near wall.
 if(anyTunnel){
   ribbon(sea?'#004a804a':snow?'#182e54':'#1f1845',-.89,.89,tube,490)
   for(const s of [-1,1]){
     ribbon(sea?'#31e8ffc8':'#d7c8ff',.54*s,.63*s,b=>b.inside&&b.stripe,488)
     ribbon(sea?'#0aa0d132':snow?'#1a4d79':'#211c43',1.178*s,1.178*s,tube,37,405)
     ribbon(sea?'#004a8e40':'#17152e',1.178*s,.88*s,tube,401,490)
     for(const h of [94,337])ribbon(sea?'#68faff':snow?'#bfdfff':s<0?'#f479ea':'#7beafe',
       1.178*s,1.178*s,tube,h,h+7)
   }
 }
 if(anyTunnel||anyBridge||snow||night)for(const s of [-1,1]){
   const inner=1.083*s,outer=1.15*s
   const rail=night||snow?null:b=>b.inside||cross(b)
   ribbon(anyBridge?'#38293c':'#192037',inner,outer,rail,0,40)
   ribbon(colors[4],inner,outer,rail,41)
   if(anyTunnel)ribbon(sea?'#8afcff':'#9677f0',inner,outer,tube,41)
   if(anyBridge){
     const cable=b=>45+b.bridge*(82+411*((b.at%128/64-1)**2))
     for(let j=last-1;j>=0;j--){
       const a=points[j+1],b=points[j]
       if(!cross(b))continue
       const x=a.x+a.w*1.126*s,y=b.x+b.w*1.126*s,u=a.y-a.k*cable(a),v=b.y-b.k*cable(b)
       line(g,id===0?'#fe9d89':'#f8c37b',max(.9,6*b.k),x,u,y,v)
       if(floor(a.at/8)!==floor(b.at/8))line(g,'#351d46',max(.8,b.k*3),y,v,y,b.y-40*b.k)
     }
   }
 }
}
function strip(g,m,point,d,ramp){
 const c=ramp?'#52dcff':'#ffb944',body=ramp?'#1854b7':'#da631f'
 const at=(t,x)=>{const p=point(m.d-d+t);return [p.x+(m.x+x)*p.w,p.y-p.k*(ramp?t*3:0)]}
 poly(g,body,...at(0,-.285),...at(0,.285),...at(11,.285),...at(11,-.285))
 for(const s of [-1,1])poly(g,c,...at(0,s*.28),...at(0,s*.25),...at(11,s*.25),...at(11,s*.28))
 for(let j=0;j<3;j++){
   const a=j*3+.65
   poly(g,'#fffcde',...at(a,-.21),...at(a+1.61,0),...at(a,.21),
     ...at(a+1.11,.21),...at(a+2.73,0),...at(a+1.11,-.21))
 }
}
function vehicle(g,x,y,k,p,seat,t,id,quiet){
 const airborne=sin(PI*clamp(p.air/1.45,0,1))
 const yaw=clamp(p.dx*.39+p.turn*(p.slide?.42:.17))
 const boost=p.dash||p.boost
 g.save();g.translate(x,y);g.scale(k,k)
 ellipse(g,0,0,131,24,'#070b208a')
 ellipse(g,0,-4,112,16,'#07091cb8')
 if(!quiet){
   const smoke=p.slide||p.rough||abs(p.dx)>.7
   if(airborne<.14&&smoke)for(const s of [-1,1]){
     const u=p.dx*104
     poly(g,'#11152590',s*94-14,6,s*94+14,6,s*124+26-u,151,s*124-21-u,151)
     for(let j=0;j<7;j++){
       const a=(t*2+j/7)%1
       dot(g,s*(92+a*47)-a*u,a*117,11+a*34,p.rough?'#ffac7354':id===2?'#9ad7ff55':'#dfd8ff4d')
     }
   }
   if(p.slip||boost)for(const s of [-1,1]){
     poly(g,p.slip?'#41ffd655':'#179fff8a',s*86,-17,s*118,-16,s*175-p.dx*76,154,s*113-p.dx*57,130)
   }
   if(p.impact>.28)for(let n=0;n<22;n++){
     const a=TAU*n/22,b=1-p.impact/.57
     line(g,'#ffca64',3,cos(a)*(118+278*b),-53+sin(a)*(86+236*b),
       cos(a)*(128+299*b),-53+sin(a)*(93+264*b))
   }
 }
 if(id===2)for(const s of [-1,1]){
   g.save();g.translate(78*s,13);g.scale(.65,1.83);light(g,0,12,67,'#ff2b777e');g.restore()
 }
 const bump=quiet?0:(p.rough?sin(t*85)*4:cos(t*33)*min(1,p.v/40))
 coupe(g,0,-airborne*97+bump,1+airborne*.037,seat,yaw,boost,p.slide,p.impact,t,id,level(p),p.kit)
 g.restore()
}
export function scene(g,s,seat,fx,p,other,preview=false){
 const id=s.id,rd=route(s.seed,id),tr=tracks[id],d=p.d,env=conditions(id,d)
 const low=fx.quality==='low'||preview,quiet=fx.reduceMotion||preview
 const t=quiet?0:fx.now,origin=rd.x(d),dx=rd.dx(d+4)
 const lens=quiet?18:18-min(1,(p.boost+p.dash)*2)*1.43
 // A slight physical rise on the mountain road. The projected vertical
 // displacement stays below the slope toward the horizon to avoid foldover.
 const hills=id===1?34:id===3?21:9
 const horizonOffset=sin(d*.017)
 const point=z=>{
   const k=lens/(z+lens),delta=rd.x(d+z)-origin-z*dx
   return {x:640+(delta*53-p.x*258)*k,y:H+(Y-H+hills*(sin((d+z)*.017)-horizonOffset))*k,z,k,w:R*k}
 }
 let cache
 if(!preview){
   if(fx.mem.routeArt?.id!==id)fx.mem.routeArt={id}
   cache=fx.mem.routeArt
 }
 backdrop(g,id,s.seed,dx,t,d,cache)
 road(g,id,p,s.seed,point,low)
 const draw=[]
 for(let n=floor(d/16);n<=(d+280)/16;n++){
   const z=n*16-d
   if(z<-6)continue
   const b=point(z)
   draw.push([z,()=>objects(g,id,n,b,s.seed,rd.bend(n*16+7),cache)])
 }
 if(!preview){
   for(let n=p.next;n<p.next+4;n++){
     const m=marker(s.seed,id,n),z=m.d-d
     if(z<0||z>231||m.d>=tr.length-34)continue
     const b=point(z)
     if(m.kind==='pad'||m.kind==='ramp')draw.push([z,()=>strip(g,m,point,d,m.kind==='ramp')])
     else draw.push([z,()=>item(g,m.kind,b.x+b.w*m.x,b.y,b.k,t)])
   }
   if(tr.length-d<262){
     const z=max(-2,tr.length-d),b=point(z)
     draw.push([z,()=>gate(g,b.x,b.y,b.k)])
   }
   const gap=other.d-d
   if(gap>=-4.5&&gap<226){
     const b=point(gap),x=b.x+b.w*other.x
     draw.push([gap,()=>{
       g.save()
       if(gap<2.25&&abs(p.x-other.x)<.53)g.globalAlpha=.42
       vehicle(g,x,b.y,b.k,other,1-seat,t,id,quiet)
       g.restore()
       const pos=clamp(x,67,1213),y=s.phase==='grid'?319:max(160,b.y-146*b.k-46-(other.air?77*b.k:0))
       chip(g,pos-51,y,102,34,'#0d162ecf',paint[1-seat],9)
       text(g,'对手',pos,y+17,21,'#fcfeff')
       poly(g,paint[1-seat],pos-9,y+37,pos+9,y+37,pos,y+46)
     }])
   }
 }
 draw.sort((a,b)=>b[0]-a[0])
 // At a tunnel hairpin the road may be visible farther ahead in screen
 // space even though the inside wall is closer. Clip every distant arch
 // and pickup to the corridor visible from the driver's current position.
 if(id===2||id===4||id===5){
   let l=0,r=1280,z=0
   for(let j=draw.length-1;j>=0;j--){
     const item=draw[j]
     while(z<item[0]-1){
       if(tunnel(id,d+z)>.17){
         const c=point(z)
         l=max(l,c.x-c.w*1.2);r=min(r,c.x+c.w*1.2)
       }
       z+=4
     }
     item[2]=l;item[3]=r
   }
 }
 for(const [,render,l,r] of draw){
   if(l>0||r<1280){
     if(r<=l)continue
     g.save();g.beginPath();g.rect(l,0,r-l,720);g.clip();render();g.restore()
   }else render()
 }
 if(!preview)vehicle(g,640+p.x*(R-258),Y,1.07,p,seat,t,id,quiet)
 if(!quiet)weather(g,id,env,t,p.boost||p.dash,low)
 if(p.impact>.26&&!preview)rect(g,0,0,1280,720,'#ff303029')
}
