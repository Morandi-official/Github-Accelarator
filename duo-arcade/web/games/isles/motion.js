// Predict only body movement and animation. Damage, resource collection and all
// puzzle transitions still wait for an authoritative snapshot.
import {SIDE,clamp,sq} from './world.js';
import {speed} from './rules.js';
import {activeVault,vaultMove} from './vaults.js';
const {cos,sin,hypot,exp,min,max}=Math;
const actionLength=(h,k)=>k==='atk'?(h?17:13):k==='casting'?23:k==='act'?14:9;
export function anticipate(s,fx,key){
 const h=fx.seat,p=s.p[h],m=fx.mem;
 if(p.down||p.panel)return;
 let k;
 if(key==='act'){
   k=s.act[3]===2||!s.act[3]&&p.i>=0?'atk':!s.act[3]?'dodge':'act';
   if(p.act)return;
 }else if(key==='skill')k='casting';
 else if(key==='dash')k='dodge';
 if(!k||p[k]||k==='casting'&&p.skill||k==='dodge'&&p.dash)return;
 const seq=(fx.seq||0)+1;
 const aiming=k==='atk'&&s.act[3]===2;
 const dx=aiming?s.act[1]-p.x:m.u||0,dy=aiming?s.act[2]-p.y:m.v||0;
 const d=hypot(dx,dy);
 const data=m.quick||(m.quick={});
 data[k]={dx:d>.08?dx/d:p.dx,dy:d>.08?dy/d:p.dy,at:fx.now,seq,accepted:false};
}
function animated(a,fx,h,self){
 const m=fx.mem;
 for(const k of ['atk','casting','dodge','hurt','act']){
   const q=self&&m.quick?.[k];
   const left=a[k]||0,lim=actionLength(h,k);
   // A slow network cannot extend damage, dash length or invulnerability.
   const age=clamp((fx.age||0)+(fx.rtt||0)*.4,0,.11);
   a[k]=max(0,left-age*30);
   if(!q)continue;
   const elapsed=fx.now-q.at,expected=lim-elapsed*30;
   if(left)q.accepted=true;
   if(expected<=0||q.accepted&&!left||!q.accepted&&(fx.ack>=q.seq||elapsed>min(.24,(fx.rtt||0)+.14))){
     delete m.quick[k];continue;
   }
   if(!q.accepted||left>=expected-1)a[k]=max(0,expected);
   if(k==='dodge'||k==='atk'&&!q.accepted){
     a.dx=q.dx;a.dy=q.dy;
   }
 }
}
export function predict(s,h,fx){
 const p=s.p[h],m=fx.mem,self=h===fx.seat,dist=speed(p,s);
 const d=min(.065,max(0,fx.dt||0)),lead=clamp((fx.age||0)+(fx.rtt||0)*.52,0,.15);
 const u=p.down||p.panel?0:self?m.u||0:p.u,v=p.down||p.panel?0:self?m.v||0:p.v;
 const a={...p,u,v,hero:h};
 if(!p.atk&&!p.dodge&&(u||v)){
   const k=max(.01,hypot(u,v));a.dx=u/k;a.dy=v/k;
 }
 animated(a,fx,h,self);
 const q=m.quick?.dodge;
 const dodge=a.dodge&&(!self||!q||!q.accepted||p.dodge);
 const dx=dodge?a.dx*3.2:u,dy=dodge?a.dy*3.2:v;
 const b=activeVault(s),target={x:p.x,y:p.y};
 const advance=(o,k)=>{
   if(b)vaultMove(b,o,dx*dist*k,dy*dist*k);
   else {o.x+=dx*dist*k;o.y+=dy*dist*k}
 };
 advance(target,lead);
 let f=m['player'+h];
 // Snap on travel, entering a dungeon, reconnecting or starting a new file.
 if(!f||f.dive!==s.dive||f.seed!==s.seed||sq(target,f)>306**2||fx.now-f.at>.56){
   f=m['player'+h]={x:p.x,y:p.y,jog:h*2.4,dive:s.dive,seed:s.seed,at:fx.now};
 }
 const beta=1-exp(-d*(self?11.8:16));
 const x=f.x,y=f.y;
 advance(f,d);
 f.x=clamp(f.x+(target.x-f.x)*beta,140,SIDE-140);
 f.y=clamp(f.y+(target.y-f.y)*beta,140,SIDE-140);
 f.jog=(f.jog+min(d*24,hypot(x-f.x,y-f.y)*.0605))%(Math.PI*2);
 f.at=fx.now;
 return Object.assign(a,{x:f.x,y:f.y,order:f.y,jog:f.jog});
}
