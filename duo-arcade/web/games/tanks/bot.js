import {X,Y,W,TAU,ammo,HP,ARM,arenas,tiles,gate,vent,cx,cy,near,cell,rand,range,dist,clamp} from './rules.js'
const {hypot,min,max,abs,round,floor,atan2,sin,cos}=Math
// First leg of a short weighted path. Wood is passable after firing,
// steel is not. An exposed mine costs roughly two extra tiles of driving.
function path(s,i,from,to){
 if(from===to)return to
 const cost=new Float32Array(81).fill(1e6),seen=new Uint8Array(81),next=new Uint8Array(81)
 cost[from]=0;next[from]=from
 const mine=s.mines.find(m=>m.i!==i)
 for(let k=0;k<81;k++){
   let n=-1,best=1e6
   for(let z=0;z<81;z++){
     const j=i?80-z:z
     if(!seen[j]&&cost[j]<best){best=cost[j];n=j}
   }
   if(n<0)return from
   if(n===to)return next[n]
   seen[n]=1
   for(const m of i?[n+9,n+1,n-1,n-9]:[n-9,n-1,n+1,n+9]){
     if(m<0||m>=81||abs(m%9-n%9)>1||s.map[m]===3||seen[m])continue
     let d=best+1+(s.map[m]?s.map[m]===4?3:1.35:0)
     if(mine&&range(mine,m)<65)d+=2.5
     if(s.id===4&&tiles[4].includes(m)&&vent(m,s.clock)>3.7)d+=1.6
     if(s.id===3&&gate(m))d+=2.8
     if(d<cost[m]){cost[m]=d;next[m]=n===from?m:next[n]}
   }
 }
 return from
}
function blocked(s,p,o){
 const n=Math.ceil(dist(p,o)/11)
 for(let j=1;j<n;j++){
   const b=near(s.map,p.x+(o.x-p.x)*j/n,p.y+(o.y-p.y)*j/n,6)
   if(b>=0)return b
 }
 return -1
}
export function bot(s,i){
 if(s.result)return
 if(s.phase==='pick'){
   if(s.vote[i]<0&&s.t>(s.vote[1-i]>=0?.81:3.6+.3*i))
     return {k:'vote',v:floor(rand(s.seed,871+i)*arenas.length)}
   return
 }
 if(s.phase!=='fight')return
 const tick=round(s.clock*30)
 if(tick%4!==0)return
 const p=s.p[i],o=s.p[1-i],stage=s.stage,seed=s.seed+1153*i+stage*284
 const threat=s.q.find(q=>q.i!==i&&dist(q,p)<124&&(p.x-q.x)*q.u+(p.y-q.y)*q.v>0)
 const bomb=s.mines.find(m=>m.i!==i&&m.age>ARM-.31&&dist(m,p)<82)
 if((threat||bomb)&&!p.skill&&!p.ghost&&rand(seed,tick)<.46)return {k:'shield',stage}
 const d=dist(p,o),ob=blocked(s,p,o)
 if(!p.gadget&&!p.ghost&&(d<133||range(p,40)<64)&&rand(seed,tick+733)<.52)
   return {k:'mine',stage}
 const here=cell(p)
 let goal=cell(o),best=0
 for(const [n,type,time] of i?[s.drops[1],s.drops[0],s.drops[2]]:s.drops){
   if(time>0)continue
   const urge=!type?(HP-p.hp)*131:type&&!p.stock?288:0
   const weight=urge-range(p,n)
   if(weight>best){best=weight;goal=n}
 }
 const tile=path(s,i,here,goal)
 const shot=(x,y)=>({k:'fire',x:cos(atan2(y,x)),y:sin(atan2(y,x)),stage})
 if(tick%8===0&&p.cd<=.19){
   if(s.id===1)for(const n of tiles[1]){
     if(s.map[n]===4&&range(o,n)<100&&range(p,n)>150)return shot(cx(n)-p.x,cy(n)-p.y)
   }
   if(s.map[tile]&&s.map[tile]!==3&&(ob>=0||goal!==cell(o)))return shot(cx(tile)-p.x,cy(tile)-p.y)
   if(bomb&&d>100)return shot(bomb.x-p.x,bomb.y-p.y)
   const lead=clamp(d/ammo[p.weapon].v,0,.33)*.46
   const a=atan2(o.y-p.y+o.vy*lead,o.x-p.x+o.vx*lead)+(rand(seed,77*tick)-.5)*.3
   if(ob>=0&&s.map[ob]===3&&p.weapon!==3&&p.weapon!==4)return
   return {k:'fire',x:cos(a),y:sin(a),stage}
 }
 if(tick%8===0)return
 let x=cx(tile)-p.x,y=cy(tile)-p.y
 if(goal===cell(o)&&ob<0){
   const a=atan2(o.y-p.y,o.x-p.x),side=rand(seed,floor(s.t*1.3)+544)<.5?-1:1
   const k=clamp((d-152)/107,-.65,1)
   x=cos(a)*k-sin(a)*side*.64;y=sin(a)*k+cos(a)*side*.64
 }else if(s.map[tile]&&hypot(x,y)<97){x=0;y=0}
 else if(tile!==here){
   if(abs(tile-here)===9&&abs(x)>8)x*=3
   if(abs(tile-here)===1&&abs(y)>8)y*=3
 }
 if(threat&&p.skill>0&&rand(seed,tick+837)>.57){
   const sign=(p.x-threat.x)*threat.v-(p.y-threat.y)*threat.u>0?1:-1
   x=threat.v*sign;y=-threat.u*sign
 }
 const mag=max(1,hypot(x,y))
 return {k:'move',x:x/mag,y:y/mag,stage}
}
