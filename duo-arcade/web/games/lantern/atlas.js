import {T,PI,cos,sin,rnd,chapter,clamp,min,max,abs,floor,round,dist,unit,at} from './lib.js'
export const GRASS=0,PATH=1,PAVING=2,WATER=3,BRIDGE=4,STEP=5,EDGE=6,CROPS=7,SAND=8
const tide=(a,y)=>round(a.w*.47+sin(y*.235+a.seed%5)*a.w*.063)
export const tile=(a,x,y)=>floor(y/T)*a.w+floor(x/T)
export const point=(a,n)=>at((n%a.w+.5)*T,(floor(n/a.w)+.5)*T)
export const river=(a,y)=>at((tide(a,y)+.5)*T,(y+.5)*T)
export const around=(p,u,v)=>({x:p.x+u,y:p.y+v})
export function randomAtlas(seed,scene,story){
  const zone=chapter(scene),kind=story.kind,place=story.place
  const stageSeed=(seed^Math.imul(scene+1,7919))>>>0
  const r=n=>rnd(stageSeed,n)
  const small=['battle','elite','defend','duel','boss'].includes(kind)
  const wide=['gather','relay','race','treasure','rescue'].includes(kind)
  const waters=['fish','boat'].includes(kind)||place==='river'
  const w=small?34:wide?65:53+2*floor(r(0)*4),h=small?25:wide?47:39+floor(r(1)*4)
  const n=w*h,ground=new Uint8Array(n),solid=new Uint8Array(n),safe=new Uint8Array(n),props=[]
  const loc=[],bank=[]
  const a={w,h,W:w*T,H:h*T,zone,place,seed:stageSeed,ground,solid,loc,props,bank,small,waters}
  const interior=(x,y)=>x>=2&&x<w-2&&y>=2&&y<h-2
  const region=(x,y)=>y*w+x
  function water(x,y){const j=region(x,y);ground[j]=WATER;solid[j]=1}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x
    if(!interior(x,y)){
      ground[j]=zone===2||waters?WATER:EDGE;solid[j]=1
    }else if(!small&&waters&&abs(x-tide(a,y))<=2)water(x,y)
    else if(!small&&!waters&&abs(y-(h*.75+2.5*sin(x*.26+scene)))<1.3&&x<w*.65)water(x,y)
    else if(!small&&zone===2&&y>h*.78+1.4*cos(x*.4))ground[j]=SAND
    else if(!small&&place==='village'&&x<w*.31&&y>h*.5)ground[j]=CROPS
  }
  const ring=[[.14,.67],[.16,.43],[.17,.23],[.33,.18],[.51,.21],[.67,.17],[.84,.29],[.83,.55],[.85,.78],[.7,.82],[.49,.81],[.28,.79]]
  function node(x,y){return point(a,region(clamp(round(x),4,w-5),clamp(round(y),5,h-4)))}
  loc.push(node(w*(waters&&!small?.339:.48),h*(small?.55:.58)))
  for(let j=0;j<12;j++){
    const [u,v]=ring[j]
    let x=u*w,y=v*h
    x+=(r(100+j)-.5)*(small?1:3);y+=(r(143+j)-.5)*(small?1:3)
    if(!small&&waters&&abs(x-tide(a,y))<5)x=tide(a,y)+(j%2===0?-5:5)
    loc.push(node(x,y))
  }
  if(waters&&!small)for(let j=0;j<6;j++){
    const y=round(h*(.2+j*.12))
    bank.push(node(tide(a,y)+(j%2?3:-3),y))
  }
  function brush(x,y,rad,type){
    for(let j=floor(y-rad);j<=y+rad;j++)for(let i=floor(x-rad);i<=x+rad;i++){
      if(!interior(i,j)||(x-i)**2+(y-j)**2>rad*rad+.26)continue
      const k=region(i,j)
      ground[k]=ground[k]===WATER||ground[k]===BRIDGE?BRIDGE:type
      solid[k]=0;safe[k]=1
    }
  }
  function road(A,B,width=1.2){
    const p=loc[A]??A,q=loc[B]??B
    const count=max(1,round(dist(p,q)/4))
    const ax=floor(p.x/T),ay=floor(p.y/T),dx=floor(q.x/T)-ax,dy=floor(q.y/T)-ay
    const street=place==='shrine'||place==='market'||place==='summit'
    for(let j=0;j<=count;j++){
      const f=j/count,arc=sin(f*PI)*sin((ay+dx)*.18)*1.5
      brush(ax+dx*f+(street?0:arc),ay+dy*f,width,street?PAVING:PATH)
    }
  }
  for(let j=1;j<=12;j++)road(j,j===12?1:j+1)
  for(const j of [1,3,5,7,9,11])road(0,j,1.3)
  for(let j=0;j<bank.length;j++){
    road(bank[j],j%2?8:2,1.13)
    brush(floor(bank[j].x/T),floor(bank[j].y/T),1.32,BRIDGE)
  }
  if(small)brush(floor(loc[0].x/T),floor(loc[0].y/T),9.45,place==='wild'?GRASS:PAVING)
  for(const p of loc)brush(floor(p.x/T),floor(p.y/T),p===loc[0]?2.69:1.47,small?PAVING:PATH)
  const obj=(type,x,y,variant=0)=>{props.push({kind:type,x:round(x),y:round(y),v:variant})}
  function placeProp(kind,x,y,bw=1,bh=1,v=0){
    const x0=x-floor(bw/2)
    for(let j=y-bh+1;j<=y;j++)for(let i=x0;i<x0+bw;i++){
      const k=region(i,j)
      if(!interior(i,j)||safe[k]||solid[k])return false
    }
    for(let j=y-bh+1;j<=y;j++)for(let i=x0;i<x0+bw;i++)solid[region(i,j)]=1
    obj(kind,(x0+bw/2)*T,(y+.92)*T,v)
    return true
  }
  // Distinct settlements. Reserve the paths and every quest footprint first.
  if(!small){
    const count={village:11,market:14,shrine:4,river:5,wild:2,summit:2}[place]||5
    let homes=0
    if(place!=='river'&&place!=='wild'){
      for(const d of [-1,1]){
        const bx=floor(loc[0].x/T),by=floor(loc[0].y/T)
        const kind=place==='market'?'stall':place==='village'?'house':'temple'
        let found=false
        for(const dd of [6,7,5,8,9])for(const yy of [-1,-2,0,1,-3,2,-4]){
          if(!found&&placeProp(kind,bx+d*dd,by+yy,kind==='stall'?3:5,kind==='stall'?2:3,floor(r(3705+homes)*6))){homes++;found=true}
        }
      }
    }
    for(let j=0;j<920&&homes<count;j++){
      const x=4+floor(r(222+j)* (w-9)),y=5+floor(r(3461+j)*(h-10))
      if(!safe[region(x,y+1)]&&!safe[region(x,y+2)])continue
      const kind=place==='market'&&j%3!==1?'stall':place==='shrine'||homes===0&&place==='wild'?'temple':'house'
      if(placeProp(kind,x,y,kind==='stall'?3:5,kind==='stall'?2:3,floor(r(900+j)*6)))homes++
    }
  }
  const base=loc[0]
  // Torii and lanterns occupy only visual space, never a required interaction.
  if(place==='shrine'||place==='summit'||kind==='boss'||zone===7)obj('torii',base.x,base.y-(small?72:24),zone)
  if(!small&&(place==='village'||place==='market')&&zone!==7)obj('line',base.x,base.y-44,zone)
  if(small){
    for(let i=0;i<4;i++)obj('standard',base.x+(i%2?1:-1)*116,base.y+(i<2?-92:88),zone)
  }
  for(let j=1;j<13;j++){
    const p=loc[j]
    if(j%2===0||j===0)obj('lantern',p.x-25,p.y-6,j%3)
    if(!small&&j%3===0)obj('sign',p.x+26,p.y-11,j)
  }
  if(!small){
    for(let j=0;j<13;j+=2){
      const p=loc[j],i=floor(p.x/T),q=floor(p.y/T)
      const d=r(j+5200)>.5?1:-1
      let set=false
      for(const u of [d,-d])for(const k of [3,4,5])for(const v of [0,1,-1,-2,2]){
        if(!set&&placeProp('local',i+k*u,q+v,1,1,j%3))set=true
      }
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=region(x,y),p=point(a,j)
    if(ground[j]===EDGE){
      if((x+y)%2===0)obj('tree',p.x,p.y+6,j%6)
      continue
    }
    if(safe[j]||solid[j]||ground[j]===CROPS||abs(p.x-base.x)<46&&abs(p.y-base.y)<67)continue
    const grove=.16+.12*sin(x*.4+y*.32)+.09*cos(y*.6-x*.11)+(place==='wild'?.13:0)
    if(r(10711+j)<grove)placeProp(r(15984+j)>.17?'tree':'rock',x,y,1,1,j%8)
    else if(r(12560+j)<.16)obj('shrub',p.x,p.y+4,j%5)
  }
  // Any isolated pocket is excluded from spawn/path masks.
  const field=costField(a,tile(a,base.x,base.y))
  for(let j=0;j<n;j++)if(field[j]===-1)solid[j]=1
  props.sort((p,q)=>p.y-q.y)
  return a
}
function costField(a,goal){
  const w=a.w,dist=new Int16Array(w*a.h).fill(-1),q=new Int16Array(w*a.h)
  let len=1
  q[0]=goal;dist[goal]=0
  for(let k=0;k<len;k++){
    const cur=q[k]
    for(const cell of [cur-1,cur+1,cur-w,cur+w]){
      if(dist[cell]===-1&&!a.solid[cell]){
        dist[cell]=dist[cur]+1;q[len++]=cell
      }
    }
  }
  return dist
}
export function nearFloor(a,x,y){
  x=clamp(x,2*T,a.W-2*T-1);y=clamp(y,2*T,a.H-2*T-1)
  const n=tile(a,x,y)
  if(!a.solid[n])return point(a,n)
  let best=Infinity,cell=0
  for(let j=0;j<a.w*a.h;j++){
    if(a.solid[j])continue
    const p=point(a,j),d=(p.x-x)**2+(p.y-y)**2
    if(d<best){cell=j;best=d}
  }
  return point(a,cell)
}
export function clear(a,x,y,r=4.5){
  return x>r&&y>r&&x<a.W-r&&y<a.H-r&&
    !a.solid[tile(a,x-r,y-r)]&&!a.solid[tile(a,x+r,y-r)]&&
    !a.solid[tile(a,x-r,y+r)]&&!a.solid[tile(a,x+r,y+r)]
}
export function move(a,p,u,v,r=4.5){
  if(clear(a,p.x+u,p.y,r))p.x+=u
  if(clear(a,p.x,p.y+v,r))p.y+=v
}
export function direct(a,p,d,r=4.55){
  const l=dist(p,d)
  for(let t=5;t<l;t+=5)if(!clear(a,p.x+(d.x-p.x)*t/l,p.y+(d.y-p.y)*t/l,r))return false
  return true
}
export function walk(a,p,d,stop=6){
  if(!d||dist(p,d)<stop)return [0,0]
  if(direct(a,p,d))return unit(p,d)
  const goal=tile(a,d.x,d.y),n=tile(a,p.x,p.y)
  if(a.solid[goal])return walk(a,p,nearFloor(a,d.x,d.y),stop)
  if(!a.flows)a.flows=new Map()
  if(!a.flows.has(goal)){
    if(a.flows.size>=18)a.flows.delete(a.flows.keys().next().value)
    a.flows.set(goal,costField(a,goal))
  }
  const c=a.flows.get(goal)
  let step=n
  for(let j=0;j<4;j++){
    let next=step
    for(const k of [step+1,step-1,step+a.w,step-a.w])if(c[k]>=0&&c[k]<c[next])next=k
    if(next===step||!direct(a,p,point(a,next)))break
    step=next
  }
  const v=point(a,step)
  if(dist(p,v)<1.2)return unit(p,d)
  return unit(p,v)
}
