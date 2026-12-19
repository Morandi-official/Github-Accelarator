// A new duet closes each clock hour. The four chapters use distinct physical
// rules. Missing a beat turns a moving cue into a stable target, so a pair can
// always finish at its own pace. Both seats may take over from the guide.
const {max,min,sin,cos,floor,round,abs}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
export const names=['潮音拾光','海镜回旋','鲸歌唱和','双轮对刻','摆针回声','钟塔校时','风中练羽','浮冰穿环','光翼齐飞','星图 · 纸船','星图 · 白鸟','星图 · 鲸归']
export const powers=['引潮','扣合','换层','定星']
export const stories=['鲸把掉进海里的钟声，一颗颗送到浪尖。','钟楼上的司夜鸟，等着两枚指针同时归位。','追着极光飞行的白羽，正为星门领路。','两束光，能在空白的夜里描出相逢的模样。']
export const patterns=[
  [[-.86,.12],[-.52,.66],[.53,.66],[.9,.12],[-.84,.12],[0,-.1],[0,-.89],[.68,-.1],[-.62,-.1],[0,-.89]],
  [[-.89,-.44],[-.44,-.57],[0,-.05],[.48,-.6],[.9,-.43],[.56,-.15],[.24,.21],[.36,.82],[0,.44],[-.36,.82],[-.24,.21],[-.56,-.15],[-.89,-.44]],
  [[-.91,-.13],[-.64,.07],[-.07,-.48],[.58,-.47],[.87,-.13],[.74,.29],[.2,.45],[-.13,.84],[-.08,.38],[-.57,.3],[-.81,.55],[-.91,-.13]]
]
const speeds=[1.74,1.17,1.92,1.75]
export const rate=q=>speeds[q.z]
export const tolerance=q=>[.21,.131,.25,.128][q.z]+(q.age>6?.085:0)
export const beatLength=q=>q.z===0?2.27-q.style*.12:q.z===2?2.37-q.style*.16:1
export function beat(q,i){
  const echo=q.z===0&&q.style===2&&i!==q.n%2?.72:0
  return clamp((q.age-echo)/beatLength(q),0,1)
}
const pitches=[-.69,.62,-.12,.81,-.76,.21,.65,-.44,.82,-.22,-.66,.15]
export function aim(q,i){
  const k=q.n+q.style*2+i*3
  if(q.z===3)return patterns[q.style][q.n][i]
  const v=pitches[k%pitches.length]*(i?-.93:1)
  if(q.z===0)return v+sin(beat(q,i)*Math.PI*2)*(q.style*.06)
  if(q.z===1)return v+cos(q.age*1.7+i*1.3+q.n)*.07*q.style*clamp(1-(q.age-3)*.5,0,1)
  return v
}
export const upper=(q,i)=>((q.n+floor(q.n/3)+q.style+(q.style>0?i:0))%2)===0
export const close=(q,i)=>abs(q.x[i]-aim(q,i))<=tolerance(q)
function sound(s,k,i){
  const p=s.p[i]
  s.fx.push([++s.seq,k,i,round(p.x),round(p.y),round(s.t*100)])
  if(s.fx.length>8)s.fx.shift()
}
export function startTrial(s){
  const id=floor(s.room/3),z=floor(id/3),style=id%3
  s.trial={id,z,style,n:0,N:z===3?patterns[style].length:(z===2?7:5)+style,
    age:0,x:[0,0],v:[0,0],upper:[false,false],lift:[0,0],hold:[0,0],bad:[0,0],bits:0,wait:0,errors:0}
  s.age=0;s.fx=[];s.link=0
  for(const p of s.p){p.auto=false;p.dir=p.run=p.jump=p.buffer=p.u=0}
}
function capture(s,i){
  const q=s.trial
  if(q.bits&(1<<i))return
  q.bits|=1<<i
  q.v[i]=0;q.x[i]=aim(q,i)
  q.bad[i]=0;q.hold[i]=0
  s.p[i].run=s.p[i].dir=0
  sound(s,'tone',i)
  if(q.bits===3){
    q.wait=q.n===q.N-1?1.34:.47
    sound(s,'lit',i)
  }
}
function signal(s,i){
  const q=s.trial
  if(q.bits&(1<<i)||q.wait>0)return
  if(q.z===0){
    q.hold[i]=.62
  }else if(q.z===2){
    if(q.hold[i]>.12)return
    q.hold[i]=.28;q.upper[i]=!q.upper[i]
  }else if(close(q,i))capture(s,i)
  else if(q.bad[i]<=0){
    q.errors++;q.bad[i]=.38;sound(s,'offbeat',i)
  }
}
export function trialInput(s,i,a){
  const q=s.trial,p=s.p[i]
  if(a.k==='guide'){
    p.auto=!p.auto;p.dir=p.run=0
  }else if(a.k==='signal'){
    p.auto=false;signal(s,i)
  }else if(a.k==='go'||a.k==='keep'){
    if(!Number.isFinite(a.d)||abs(a.d)>1||a.k==='keep'&&p.auto)return
    if(a.d)p.auto=false
    if(!(q.bits&(1<<i))){p.run=.72;p.dir=a.d}
  }
}
export function trialBot(s,i){
  const q=s.trial
  if(q.bits&(1<<i)||q.wait>0)return
  const aimX=aim(q,i)
  if(q.z===2&&upper(q,i)!==q.upper[i]&&q.age>.35&&!q.hold[i])return {k:'signal'}
  if(q.z===0&&beat(q,i)>.78&&!q.hold[i]&&close(q,i))return {k:'signal'}
  if(q.z!==0&&q.z!==2&&q.age>.42&&close(q,i))return {k:'signal'}
  const h=aimX-q.x[i]-q.v[i]*.05
  return {k:'go',d:abs(h)<.044?0:Math.sign(h)}
}
export function stepTrial(s,dt){
  const q=s.trial
  q.age+=dt
  if(q.wait>0){
    q.wait=max(0,q.wait-dt)
    if(!q.wait){
      if(q.n+1===q.N){
        if(!q.errors){
          s.chimes=(s.chimes||0)|(1<<q.id)
          for(const p of s.p)p.found++
        }
        for(const p of s.p){p.auto=false;p.dir=p.run=0}
        s.trial=null;s.anim=s.room===35?4.8:s.room%9===8?2.8:1.65
        return
      }
      q.bits=0;q.age=0;q.n++
    }
    return
  }
  for(let i=0;i<2;i++){
    const p=s.p[i]
    q.hold[i]=max(0,q.hold[i]-dt);q.bad[i]=max(0,q.bad[i]-dt)
    q.lift[i]+=clamp(Number(q.upper[i])-q.lift[i],-dt*5.5,dt*5.5)
    if(q.bits&(1<<i))continue
    if(p.auto){
      const a=trialBot(s,i)
      if(a?.k==='signal')signal(s,i)
      else if(a){p.dir=a.d;p.run=.25}
    }
    if(q.bits&(1<<i))continue
    p.run=max(0,p.run-dt)
    if(!p.run)p.dir=0
    q.v[i]+=clamp(p.dir*rate(q)-q.v[i],-16*dt,16*dt)
    q.x[i]=clamp(q.x[i]+q.v[i]*dt,-1,1)
    if(q.z===0||q.z===2){
      const k=beat(q,i)
      const ready=q.z===0?q.hold[i]>0:upper(q,i)===q.upper[i]
      if(close(q,i)&&ready&&k>=(q.z===0?.72:.89))capture(s,i)
      else if(k===1&&beat({...q,age:q.age-dt},i)<1){q.errors++;q.bad[i]=.56;sound(s,'offbeat',i)}
    }
  }
}
export function trialView(q){
  if(!q)return null
  const cut=v=>round(v*1000)/1000,o={...q,age:cut(q.age),wait:cut(q.wait)}
  for(const a of ['x','v','hold','lift','bad'])o[a]=q[a].map(cut)
  return o
}
