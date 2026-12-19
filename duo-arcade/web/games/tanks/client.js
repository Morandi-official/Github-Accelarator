import {R,HP,HOLD,SHIELD,MINE,arena,ammo,arenas,X,Y,W,travel,bounce,transport,angle,near,dist,mix,clamp} from './rules.js'
import {team,navy,ivory,gold,dot,arc,tank,tracer,event} from './art.js'
import {left,padY,buttonY,mineX,shieldX,card,selection,hud} from './hud.js'
import {field} from './field.js'
const {min,max,hypot,abs,sin,cos,exp,round,atan2}=Math
function reset(m,s){
 m.stage=s.stage;m.left=m.right=null;m.mx=m.my=m.ax=m.ay=0
 m.cursor=null;m.shots=0;m.change=m.flash=m.shieldAt=m.mineAt=m.fireAt=-10
 m.callUntil=m.last=0;m.birth=0;m.treads=[0,0];m.count=5
}
function axis(m,s,f,fire){
 if(fire){
   m.sentRight=m.fireAt=f.now
   return {k:'fire',x:m.ax,y:m.ay,stage:s.stage}
 }
 m.change=m.sentLeft=f.now
 return {k:'move',x:m.mx,y:m.my,stage:s.stage}
}
export function touch(s,e,f){
 const m=f.mem,i=f.seat,down=e.type==='down'
 if(s.result)return
 if(s.phase==='pick'){
   if(!down)return
   for(let n=0;n<arenas.length;n++){
     const {x,y,w,h}=card(n)
     if(e.x>=x&&e.x<x+w&&e.y>=y&&e.y<y+h){
       f.buzz(12);f.sound('select');m.choice={v:n,at:f.now}
       return {k:'vote',v:n}
     }
   }
   return
 }
 if(m.stage!==s.stage)reset(m,s)
 if(e.type==='up'||e.type==='cancel'){
   if(m.left===e.id){m.left=null;m.mx=m.my=0;return axis(m,s,f,false)}
   if(m.right===e.id){
     const a={k:'stop',stage:s.stage,x:m.ax,y:m.ay}
     m.right=null;m.ax=m.ay=0;return a
   }
   return
 }
 if(!Number.isFinite(e.x)||!Number.isFinite(e.y))return
 if(down){
   if(e.y<759)return
   if(e.x<218){
     if(m.left!=null)return
     m.left=e.id
   }else if(e.x>502){
     if(m.right!=null)return
     m.right=e.id;m.ox=e.x;m.oy=e.y;m.flash=f.now
   }else{
     if(s.phase!=='fight')return
     const p=s.p[i],mine=e.x>=360
     if(e.y<825){
       m.call='靠近弹药箱自动换弹';m.callUntil=f.now+1.2;return
     }
     if(p.ghost>0||(mine?p.gadget:p.skill)>0){f.sound('tick');return}
     if(mine)m.mineAt=f.now
     else m.shieldAt=f.now
     f.buzz(16);f.sound('tap')
     return {k:mine?'mine':'shield',stage:s.stage}
   }
   f.buzz(6);f.sound('tap')
 }
 if(e.id===m.left){
   const x=e.x-left,y=e.y-padY,n=hypot(x,y),k=n<8?0:1/max(52,n)
   m.mx=x*k;m.my=y*k
   if(!down&&f.now-m.sentLeft<.071)return
   return axis(m,s,f,false)
 }
 if(e.id===m.right){
   const x=e.x-m.ox,y=e.y-m.oy,n=hypot(x,y),k=n<18?0:1/n
   m.ax=clamp(x*k,-1,1);m.ay=clamp(y*k,-1,1)
   if(!down&&f.now-m.sentRight<(f.now-m.flash>.12?.071:.044))return
   return axis(m,s,f,true)
 }
}
export function pulse(s,f){
 const m=f.mem
 if(s.result||s.phase!=='fight'||m.stage!==s.stage)return
 const a=m.left!=null?f.now-m.sentLeft:0,b=m.right!=null?f.now-m.sentRight:0
 if(a>=b&&a>.13)return axis(m,s,f,false)
 if(b>.13)return axis(m,s,f,true)
}
function safe(s,p,o){
 return p.x>=X+R&&p.x<=X+W-R&&p.y>=Y+R&&p.y<=Y+W-R&&near(s.map,p.x,p.y,R)<0&&dist(p,o)>=R*2-.1
}
// Interpolate remote snapshots. Extrapolate only the local chassis, with a
// short bounded horizon. Never predict damage, pickups or teleports.
export function predict(s,i,f){
 const m=f.mem,p=s.p[i],o=s.p[1-i],own=i===f.seat
 const old=f.prev?.id===s.id&&f.prev?.stage===s.stage?f.prev.p[i]:p
 const c={...p},alpha=f.alpha??1
 if(p.birth===old.birth&&dist(old,p)<43){
   c.x=mix(old.x,p.x,alpha);c.y=mix(old.y,p.y,alpha)
   c.b=angle(old.b,p.b,alpha);c.a=angle(old.a,p.a,alpha)
 }
 if(!own)return c
 if(m.birth!==p.birth){
   m.left=m.right=m.cursor=null;m.change=-10;m.birth=p.birth
   if(p.ghost>0){m.call='重新部署  ·  护盾保护中';m.callUntil=f.now+min(1.38,p.ghost)}
 }
 if(!m.cursor||dist(m.cursor,p)>62)m.cursor={...p}
 const active=m.left!=null&&f.now-m.change<HOLD
 if(s.phase==='fight'&&(active||f.now-m.change<.24)){
   const u=active?m.mx:0,v=active?m.my:0
   const ahead={...p},dt=clamp(f.dt||0,0,.065),lead=clamp((f.rtt||0)+.024+(f.age||0),.032,.18)
   for(let j=0;j<lead;j+=.024){
     if(travel(s,ahead,o,u,v,min(.024,lead-j))){Object.assign(ahead,p);break}
   }
   const pos={...p,...m.cursor,dash:p.dash,warp:p.warp}
   for(let j=0;j<dt;j+=.024){
     if(travel(s,pos,o,u,v,min(.024,dt-j))){Object.assign(pos,p);break}
   }
   const blend=1-exp(-dt*13)
   for(const key of ['x','y','vx','vy'])pos[key]=mix(pos[key],ahead[key],blend)
   if(!safe(s,pos,o)||dist(pos,p)>56)Object.assign(pos,p)
   c.x=pos.x;c.y=pos.y;c.b=pos.b;c.vx=pos.vx;c.vy=pos.vy
 }
 if(!safe(s,c,o)){c.x=p.x;c.y=p.y}
 m.cursor={x:c.x,y:c.y,vx:c.vx,vy:c.vy,b:c.b}
 if(m.right!=null&&f.now-m.fireAt<HOLD){
   c.a=m.ax||m.ay?atan2(m.ay,m.ax):atan2(o.y-c.y,o.x-c.x)
 }
 if(f.now-m.shieldAt<.17&&!p.skill)c.shield=1.68
 if(f.now-m.mineAt<.17&&!p.gadget)c.gadget=MINE
 return c
}
function guide(g,s,p,o){
 const type=p.weapon,col=type?ammo[type].color:ivory
 const info=ammo[type]
 for(const da of type===1?[-.225,0,.225]:[0]){
   const q={x:p.x,y:p.y,u:cos(p.a+da),v:sin(p.a+da),b:info.b,warp:0}
   for(let j=0;j<(da?54:137);j++){
     const x=q.x+q.u*4,y=q.y+q.v*4
     const n=bounce(s,q,x,y)
     if(n===81){
       if(!q.b){if(type===4)arc(g,x,y,91,'#ffb063af',2);break}
       q.b--;dot(g,x,y,5.5,gold);continue
     }
     if(n>=0&&type!==2){if(type===4)arc(g,x,y,91,'#ffb063af',2);break}
     q.x=x;q.y=y;q.warp-=4/info.v
     if(s.id===3)transport(q)
     if(dist(q,o)<R+6)break
     if(j>10&&j%4===0){
       dot(g,q.x,q.y,da?2.6:3.6,'#13263d90');dot(g,q.x,q.y-1,da?1.6:2.4,col)
     }
   }
 }
}
const sounds={chip:'hit',crate:'pop',spark:'bounce',boom:'boom',hit:'hit',blast:'boom',
 heal:'good',loot:'coin',rush:'dash',reflect:'bell',portal:'dash',shield:'select',plant:'tap'}
export function draw(g,s,f){
 const m=f.mem,i=f.seat
 g.lineJoin=g.lineCap='round'
 if(s.phase==='pick'){selection(g,s,f);return}
 if(m.stage!==s.stage)reset(m,s)
 const p=predict(s,i,f),o=predict(s,1-i,f)
 m.cards=null
 if(s.phase==='ready'){
   const n=Math.ceil(s.wait)
   if(n!==m.count&&n<4){m.count=n;f.sound('tick')}
 }else if(m.phase==='ready')f.sound('bell')
 m.phase=s.phase
 field(g,s,f,p,o)
 if(s.phase==='fight'&&m.right!=null&&f.now-m.fireAt<HOLD){
   g.save();g.beginPath();g.rect(X,Y,W,W);g.clip();guide(g,s,p,o);g.restore()
 }
 if(m.shots!==p.shots){m.shots=p.shots;f.sound('shoot');f.buzz(7)}
 for(const j of [1-i,i]){
   const k=j===i?p:o
   if(!f.reduceMotion)m.treads[j]=(m.treads[j]+31*8-hypot(k.vx,k.vy)*clamp(f.dt||0,0,.08))%8
   tank(g,k,j,j===i,f.now,f.reduceMotion,m.treads[j])
 }
 for(const shot of s.q){
   const prev=f.prev?.q?.find(q=>q[0]===shot[0]),b=shot.slice()
   if(prev&&hypot(prev[1]-b[1],prev[2]-b[2])<65){
     b[1]=mix(prev[1],b[1],f.alpha??1);b[2]=mix(prev[2],b[2],f.alpha??1)
   }
   tracer(g,b)
 }
 for(const e of s.fx){
   event(g,e,s.t,f.reduceMotion)
   if(m.last<e[0]){
     m.last=e[0]
     const kind=e[3],seat=e[5]
     if(sounds[kind])f.sound(sounds[kind])
     if(kind==='boom'){f.buzz(44);m.call=seat===i?'被击破，重新部署':'击破对手  +1';m.callUntil=f.now+1.47}
     else if(kind==='hit'&&seat===i)f.buzz(23)
   }
 }
 hud(g,s,f,p)
}
