import {canWeave,SPIRITS} from './rift/weave.js'
import {loom,loomTouch} from './rift/loom.js'
import {follow} from './rift/spirits.js'
import {reunion,keepsakes} from './rift/finale.js'
import {album,albumButton,openAlbum} from './rift/album.js'
import {trialStage,trialHint} from './rift/constellation.js'
import {powers,close as nearLine} from './rift/chimes.js'
import {crossing,CROSSINGS,stepTogether,gateRole,shut,landing} from './rift/crossing.js'
import {shore,shoreHint} from './rift/shore.js'
import {region,hour,CHAPTERS,HOURS,TALE,SCENES,role,ready,anchor,room,center,target,raised,live,canJoin,
  create,input,step,bot,view,save,saveLabel,restore,TAU,PI,sin,cos,abs,max,min,round,floor,clamp,mix,exp,
  SPEED,JUMP,LIFT,gravity,rand} from './rift/world.js'
import {SKY,HERO,gradient,box,circle,ellipse,halo,line,curve,diamond,polygon,sparkle,label,backdrop} from './rift/sky.js'
import {shard,ledges,figure,motes} from './rift/stage.js'

const JOY_X=146,JOY_Y=569,PAD_R=97
function touch(s,e,f){
  const m=f.mem,down=e.type==='down'
  if(e.type==='cancel'||e.type==='up'){
    if(m.pad===e.id){
      m.pad=null;m.dir=0;m.changed=f.now
      return {k:'go',d:0}
    }
    if(m.jump===e.id){m.jump=null;return {k:'go',j:false}}
    return
  }
  if(s.anim||s.result||!Number.isFinite(e.x)||!Number.isFinite(e.y))return
  if(s.knot)return loomTouch(s,e,f)
  if(!s.trial&&m.album!=null)return down?openAlbum(s,e,f):undefined
  if(down){
    if(!s.trial&&e.x>458&&e.x<724&&e.y<84)return openAlbum(s,e,f)
    if(e.x>=992&&e.x<1186&&e.y<=95){
      m.guide=f.now;f.sound('select');f.buzz(10)
      return {k:'guide'}
    }
    if(e.y<374)return
    if(s.trial&&e.x>946){
      m.signal=f.now;f.buzz(8);f.sound('tap')
      return {k:'signal'}
    }
    if(s.trial&&e.x>=366)return
    if(e.x<366)m.pad=e.id
    else if(e.x<804)return
    else if(e.x<935){
      if(canWeave(s)&&anchor(room(s)[s.p[f.seat].n])){
        m.join=f.now;f.buzz(7);f.sound('select')
        return {k:'weave',n:s.p[f.seat].n,r:s.room,cancel:s.offer?.by===f.seat}
      }
      if((s.walk?stepTogether(s):canJoin(s))<0){m.tip='相隔两层且站稳后，可牵手会合';m.tipUntil=f.now+1.85;f.sound('tick');return}
      m.join=f.now;f.buzz(7);return {k:'call'}
    }else if(e.x<1073){
      const p=s.p[f.seat],cur=s.walk?crossing(s)[p.n]:room(s)[p.n]
      if(s.walk){
        if(!shut(s,cur)&&p.ground){m.tip=f.seat?'跳起后用风跃，再升一段':'跳起后用星移，向前冲刺';m.tipUntil=f.now+1.55;f.sound('tick');return}
        m.cast=f.now;f.buzz(7);return {k:'cast'}
      }
      if(ready(s,cur)&&p.ground){
        m.tip=s.ride?'左右移动接住同色星光':'跳到空中再用'+(f.seat?'风跃，能再跳一次':'星移，能向前冲刺')
        m.tipUntil=f.now+1.75;f.sound('tick');return
      }
      f.buzz(7);m.cast=f.now;return {k:'cast'}
    }else{
      f.buzz(7);m.jump=e.id;m.jAt=m.heldJump=f.now;return {k:'go',j:true}
    }
    f.buzz(6)
  }
  if(e.id===m.pad){
    const u=e.x-JOY_X,v=e.y-JOY_Y
    const scale=1/max(1,Math.hypot(u,v)/53)
    m.knobX=u*scale;m.knobY=v*scale
    const axis=s.trial?.z===3&&f.seat===1?v:u
    const d=abs(axis)<13?0:Math.sign(axis)*min(1,round((abs(axis)-6)/5)/10)
    if(!down&&m.dir===d&&f.now-m.changed<.43)return
    if(down||Math.sign(m.dir)!==Math.sign(d))m.steerAt=f.now
    m.dir=d;m.changed=f.now
    return {k:'go',d}
  }
}
function pulse(s,f){
  const m=f.mem
  if(s.knot||s.anim||s.result||s.p[f.seat].auto)return
  const a={k:'keep'}
  if(m.pad!=null&&m.dir&&f.now-m.changed>.12){a.d=m.dir;m.changed=f.now}
  if(m.jump!=null&&!s.ride){a.j=true;m.heldJump=f.now}
  if(a.d||a.j)return a
}
function focus(s,i,F,f){
  const v=s.p[i],prev=f.prev?.room===s.room?f.prev.p[i]:v
  const m=f.mem,p={...v}
  if(abs(prev.y-p.y)<115&&abs(prev.x-p.x)<105){
    p.x=mix(prev.x,p.x,f.alpha);p.y=mix(prev.y,p.y,f.alpha)
  }
  if(f.seat!==i||s.anim)return p
  const cur=F[v.n],lock=!ready(s,cur),now=f.now,dt=clamp(f.dt,0,.07)
  const h=clamp((f.rtt||0)+(f.age||0)+.023,.022,.16),held=m.pad!=null&&now-m.changed<.72
  if(!v.auto&&(held||now-m.changed<.3)&&(!lock||v.lit!==v.n)){
    const d=held?m.dir:0
    // A newly pressed stick cannot already have been held for the entire RTT.
    // Limit extrapolation to the actual input age, then reconcile from the echo.
    const horizon=clamp(now-(m.steerAt??now)+dt,0,h)
    const expected=v.x+horizon*SPEED*d
    if(m.ax==null||abs(m.ax-v.x)>92)m.ax=v.x
    const braking=!d&&!held&&now-m.changed<h
    if(!braking)m.ax=clamp(mix(m.ax+dt*d*SPEED,expected,1-exp(-dt*12)),34,1246)
    if(lock)m.ax=clamp(m.ax,cur.x-cur.w/2+9,cur.x+cur.w/2-9)
    if(s.ride)m.ax=cur.x+role(i)*clamp(role(i)*(m.ax-cur.x),34,165)
    p.x=m.ax
    if(d){p.face=Math.sign(d);p.u=mix(v.u,d*SPEED,.66)}
  }else m.ax=p.x
  if(!s.ride&&!lock&&!v.auto&&now-m.jAt<h+.16&&v.safe<.5){
    const elapsed=now-m.jAt,impulse=raised(s,cur)?LIFT:JUMP
    if(v.ground||v.v>0){
      const head=min(impulse*elapsed-.5*gravity(s)*elapsed*elapsed,132)
      const expected=cur.h+head
      if(expected>p.y){
        p.y=mix(expected,p.y,clamp((elapsed-h)/.16,0,1))
        p.ground=false
      }
    }
  }
  return p
}
function action(s,f,i){
  if(f.a==='A')return '登舟'
  if(f.a==='E')return '归时'
  return f.a==='G'&&i===1?'升风':f.a==='B'&&i===0?'织桥':'共鸣'
}
function hint(s,i,F,f){
  const p=s.p[i],o=s.p[1-i],m=f.mem,cur=F[p.n],to=F[p.n+1]
  if(s.anim)return s.room===SCENES-1?'黎明已至，时间重新流动':s.room%3===2?'这一刻已归位':'两界共鸣，星门开启'
  if(s.ride)return '左右移动，接住和自己同色的星光'
  if(m.tipUntil>f.now)return m.tip
  if(p.auto)return '引路中 · 到下一处机关停下，操作可接管'
  if(!ready(s,cur)){
    if(p.lit===cur.n)return canJoin(s)===i?'轻点牵手，带队友上来':'已点亮，等队友触发另一侧'
    const dx=target(cur,i,s.age)-p.x
    if(abs(dx)>60)return (dx>0?'向右':'向左')+'走到'+(i?'金':'蓝')+'色光环，再点'+action(s,cur,i)
    return '点击「'+action(s,cur,i)+'」，与队友点亮双环'
  }
  if(canJoin(s)===1-i)return '队友在上方，轻点牵手即可会合'
  if(p.safe>.1)return '已经回到落脚点 · 卡住时可点引路'
  if(raised(s,cur))return '上升气流已开启，跳上更高的平台'
  if(cur.a==='f'&&p.ground)return '薄冰即将碎裂，快跳到下一层'
  if(to?.a==='p')return '红色脉冲有危险，变为绿色时落脚'
  if(to?.a==='w')return '前方有风，空中也可以左右调整'
  if(to?.dual)return i?'走右侧的金色光阶':'走左侧的蓝色光阶'
  if(o.n<p.n-1&&canJoin(s)===i)return '轻点牵手，拉队友上来'
  if(p.n===0&&s.room<3)return '摇杆向'+(center(to,i,s.age)>p.x?'右':'左')+'推，再点跳跃登上发光的平台'
  if(p.n<=2&&s.room===0)return '沿着光点向上跳，收集金色星砂'
  return p.ground?'推动摇杆后跳跃，长按跳跃可连跳':i?'空中点风跃，可以再跳一次':'空中点星移，可以向前冲刺'
}
function cue(g,s,F,p,i,oy,pan,t){
  if(s.anim||s.ride||!p.ground)return
  const f=F[p.n],next=F[p.n+1]
  const k=HERO[i],x=p.x-pan,y=oy-p.y
  if(!ready(s,f)){
    if(p.lit!==f.n){
      const u=target(f,i,s.age)-pan
      if(abs(x-u)>60)for(let j=0;j<3;j++){
        const v=mix(x,u,.47+j*.155)
        diamond(g,v,y-18,3+j*1.4,4+j*1.4,k.hot)
      }
    }
  }else if(next){
    const u=center(next,i,s.age)-pan,v=oy-next.h
    const color=live(next,s.age)?k.hot:'#ff7968'
    halo(g,u,v,52,color,.22)
    line(g,color,3,u-next.w/2+8,v-4,u+next.w/2-8,v-4)
    if(next.crystal<0||s.mask&(1<<next.crystal)){
      const a=v-25+sin(t*3)*3
      line(g,'#1e203f',6,u-9,a-5,u,a+2,u+9,a-5)
      line(g,color,3,u-9,a-5,u,a+2,u+9,a-5)
    }
    const drift=(t*.85)%1
    for(let j=0;j<7;j++){
      const a=(j+drift)/7,r=2+sin(PI*a)*1.3
      const px=mix(x,u,a),py=mix(y-28,v-10,a)-sin(PI*a)*48
      ellipse(g,px,py,r+1.3,r+1.3,'#25184285')
      ellipse(g,px,py,r,r,color)
    }
  }
}
function emblem(g,x,y,c,size,n){
  g.save();g.translate(x,y);g.scale(size/50,size/50)
  ellipse(g,0,0,46,46,'#131933cc')
  circle(g,0,0,43,c,1.3)
  circle(g,0,0,37,c+'77',1)
  for(let i=0;i<12;i++){
    const a=i*PI/6,d=i%3?41:46
    line(g,c,i%3?1.6:3,cos(a)*34,sin(a)*34,cos(a)*d,sin(a)*d)
  }
  diamond(g,0,-43,4,7,c)
  label(g,n,0,1,30,'#fff2cd')
  g.restore()
}
function top(g,s,f,T){
  const i=f.seat,p=s.p[i],k=HERO[i],h=hour(s),c=SKY[region(s)]
  box(g,0,0,1280,139,gradient(g,0,139,'#080d23fb','#0f1634de','#13193200'))
  albumButton(g,s,T)
  emblem(g,151,46,'#f2c682',42,String(h+1).padStart(2,'0'))
  label(g,(s.walk?CROSSINGS[h][0]:CHAPTERS[region(s)])+' · '+HOURS[h],211,31,27,'#fff6df','left')
  for(let j=0;j<3;j++){
    const col=s.room%3>=j?'#f4cf91':'#8f8b9d',x=217+j*64
    line(g,col,2,x,64,x+52,64)
    diamond(g,x,64,5,7,col)
  }
  diamond(g,396,64,4,6,'#9b8da1')
  if(s.walk){
    label(g,'忆光',543,31,22,'#fff1cb')
    for(let j=0;j<3;j++){
      const u=512+j*31
      if(s.walk.mask&(1<<j))shard(g,u,61,.74,T)
      else{diamond(g,u,61,7,12,'#fee8a2');diamond(g,u,61,5,9,'#232652')}
    }
    const x=649,y=42,F=crossing(s)
    circle(g,x,y,25,'#484866',5)
    circle(g,x,y,25,k.hot,5,-PI/2,-PI/2+TAU*clamp(p.n/(F.length-1),0,1))
    label(g,Math.floor(p.n/(F.length-1)*100)+'%',x,y,16,'#fffbdb')
  }
  for(let j=0;j<2;j++){
    const l=j?1-i:i,x=770+j*122
    label(g,j?'队友':'我',x+27,27,22,HERO[l].hot)
    shard(g,x+10,63,.7,T)
    label(g,s.p[l].found,x+29,63,25,'#fff8e7','left')
  }
  box(g,1019,13,142,66,p.auto?'#1d786f':'#111935a9',20)
  g.beginPath();g.roundRect(1019,13,142,66,20);g.lineWidth=1.6;g.strokeStyle=p.auto?k.hot:'#dec29799';g.stroke()
  if(!p.auto){
    circle(g,1054,47,13,'#e4cf9e',1.8)
    polygon(g,'#ffe6a4',1047,58,1051,44,1061,35,1057,49)
    label(g,'引路',1109,48,25,'#f4e1b8')
  }else label(g,'停止引路',1090,48,23,'#d8fffa')
  const duet=s.fx.find(e=>e[1]==='duet')
  if(duet&&!s.anim){
    const time=clamp(s.t-duet[5]/100,0,1)
    g.save()
    g.globalAlpha=clamp((.82-time)*5,0,1)
    const x=640,y=118
    box(g,x-139,y-23,278,46,'#121638ee',23)
    for(const d of [-1,1])sparkle(g,x+112*d,y,10,HERO[d<0?0:1].hot)
    label(g,'双环同频  × '+s.duets,x,y,24,c.shine)
    g.restore()
  }else if(s.age<5.4&&!s.anim){
    g.save();g.globalAlpha=clamp((5.4-s.age)/.9,0,1)
    const title=s.walk?CROSSINGS[hour(s)][1]:TALE[s.room],w=title.length*22+84
    box(g,640-w/2,89,w,46,'#111630b8',23)
    diamond(g,658-w/2,112,3,5,c.shine);diamond(g,622+w/2,112,3,5,c.shine)
    label(g,title,640,113,22,'#fff4d9','center','500')
    g.restore()
  }
}
function button(g,x,y,r,color,pressed,active){
  if(active)halo(g,x,y,r*1.4,color,.27)
  ellipse(g,x,y+6,r,r,'#090c20')
  const grad=pressed?gradient(g,y-r,2*r,'#46617e','#25475d'):active?gradient(g,y-r,2*r,'#374873','#172345'):gradient(g,y-r,2*r,'#252d4b','#141932')
  ellipse(g,x,y,r,r,grad)
  circle(g,x,y,r,color,pressed?4:2)
  circle(g,x,y,r-7,color+'74',1.3)
  circle(g,x,y,r-3,'#ffffea66',2,3.4,5.1)
  diamond(g,x,y-r+1,4,6,color)
}
function controls(g,s,F,f){
  const m=f.mem,i=f.seat,k=HERO[i],p=s.p[i],cur=F[p.n]
  const lock=s.walk?shut(s,cur):!ready(s,cur),lit=lock&&p.lit===cur.n
  const near=s.walk?(gateRole(cur.k)===-1||gateRole(cur.k)===i)&&abs(p.x-landing(cur,i,s.age))<=54:abs(p.x-target(cur,i,s.age))<=60
  const available=lock?!lit&&near:!p.air&&!p.ground,join=(s.walk?stepTogether(s):canJoin(s))>=0
  const weave=canWeave(s)&&anchor(cur)
  const col=available?k.hot:'#a6a9bd',c=weave?(s.offer?'#ffed9b':'#bceeff'):join?'#ffdc9c':'#9394ae'
  const down=m.pad!=null&&f.now-m.changed<.72?m.dir:0
  box(g,0,516,1280,204,gradient(g,516,204,'#0c112600','#0e143280','#0a1026cc'))
  const h=s.walk?shoreHint(s,i,F,f):hint(s,i,F,f),w=min(564,h.length*25+72)
  box(g,537-w/2,616,w,58,'#0d112bdd',29)
  label(g,h,537,646,h.length>19?23:25,lock&&!lit?k.hot:'#fff2cd')
  const pressed=m.pad!=null&&f.now-m.changed<.72
  const ix=JOY_X+(pressed?m.knobX:0),iy=JOY_Y+(pressed?m.knobY:0)
  g.save();g.globalAlpha=.84
  ellipse(g,JOY_X,JOY_Y,PAD_R,PAD_R,'#10152f')
  circle(g,JOY_X,JOY_Y,PAD_R,'#d4be98',2)
  circle(g,JOY_X,JOY_Y,PAD_R-7,'#c4bdab77',1.4)
  for(const d of [-1,1]){
    const x=JOY_X+73*d
    line(g,Math.sign(down)===d?k.hot:'#fff2c7',5,x-6*d,JOY_Y-15,x+6*d,JOY_Y,x-6*d,JOY_Y+15)
  }
  for(const j of [-1,1])diamond(g,JOY_X,JOY_Y+j*93,4,9,k.light)
  g.restore()
  button(g,ix,iy,47,k.hot,pressed,pressed)
  diamond(g,ix,iy,17,19,k.hot);diamond(g,ix,iy,12,13,'#283758')
  sparkle(g,ix,iy,11,k.hot)
  label(g,'移动',JOY_X,695,24,k.light)
  button(g,871,555,55,c,f.now-m.join<.15,join||weave)
  if(weave){
    const mine=s.offer?.by===i,caption=s.offer?(mine?'取消':'回应'):'缀星'
    const hint=s.offer?(mine?'等待队友回应 · ':'队友邀请你缀星 · ')+max(1,Math.ceil(s.offer.until-s.t))+' 秒':'可选 · 轻点缀星，唤醒'+SPIRITS[region(s)]
    const tw=hint.length*22+66
    box(g,537-tw/2,563,tw,47,'#111630ec',23)
    sparkle(g,537-tw/2+23,586,11,c)
    label(g,hint,548,587,22,c)
    circle(g,871,538,16,c,1.5)
    sparkle(g,871,538,18,c)
    diamond(g,855,538,3,5,c);diamond(g,887,538,3,5,c)
    label(g,caption,871,575,23,c)
  }else{
    for(const v of [-1,1]){
      g.save();g.translate(871+v*10,539-v*4);g.rotate(-.46)
      g.beginPath();g.roundRect(-15,-8,30,16,8);g.strokeStyle=c;g.lineWidth=3;g.stroke();g.restore()
    }
    label(g,s.link?Math.ceil(s.link)+'s':'牵手',871,575,23,c)
  }
  const a=lock?(lit?'已点亮':s.walk?'点灯':action(s,cur,i)):i?'风跃':'星移',y=614+(f.now-m.cast<.19?4:0)
  button(g,1000,y,65,col,f.now-m.cast<.19,available)
  diamond(g,1000,y-18,15,21,col);diamond(g,1000,y-18,11,15,'#273656')
  sparkle(g,1000,y-18,9,col)
  for(const d of [-1,1])line(g,col,2,1000+d*16,y-14,1000+d*25,y-21)
  label(g,a,1000,y+22,a.length>2?22:25,col)
  const pressing=m.jump!=null&&f.now-m.heldJump<.72
  const jy=551+(pressing?5:0)
  button(g,1166,jy,87,k.hot,pressing,true)
  for(let j=0;j<2;j++)line(g,j?k.light:k.hot+'99',j?6:4,1141,jy-9-j*15,1166,jy-28-j*15,1191,jy-9-j*15)
  label(g,'跳跃',1166,jy+25,30,k.light)
}
function audio(s,f){
  const m=f.mem
  if(s.offer&&s.offer.by!==f.seat&&m.invited!==s.offer.until){
    m.invited=s.offer.until;f.sound('note6');f.buzz(10)
  }
  if(s.room===SCENES-1&&s.anim>0){
    const bell=clamp(floor((4.8-s.anim)/.3),0,11)
    if(m.finalBell!==bell){
      m.finalBell=bell
      f.sound('note'+[0,2,4,1,3,5,2,4,6,4,5,7][bell])
    }
  }
  if(m.seq==null){m.seq=s.fx.at(-1)?.[0]||0;return}
  for(const [id,kind,i] of s.fx){
    if(id<=m.seq)continue
    m.seq=id
    if(kind==='tone'){f.sound('note'+((s.trial?.n||0)+i*3)%8);if(i===f.seat)f.buzz(9)}
    else if(kind==='offbeat'){if(i===f.seat)f.sound('tick')}
    else if(kind==='open'||kind==='duet'){
      f.sound('bell');f.buzz(22)
      if(kind==='duet')f.sound('note7')
    }
    else if(kind==='lit')f.sound(i?'note5':'note2')
    else if(kind==='gem')f.sound(i?'note7':'note4')
    else if(i===f.seat){
      if(kind==='recover'){f.sound('bounce');f.buzz(12)}
      else if(kind==='land')f.sound('tick')
      else if(kind==='boost'||kind==='join'||kind==='lift')f.sound('dash')
      else if(kind==='jump')f.sound('tap')
    }
  }
}
function threshold(g,s,f){
  if(!s.anim)return
  const final=s.room===SCENES-1,time=(final?4.8:1.65)-s.anim
  if(!final&&s.room%3===2){reunion(g,s,f);return}
  const v=clamp(time/.88,0,1)
  g.save();g.globalAlpha=v
  box(g,0,0,1280,720,gradient(g,0,720,'#111430','#343878','#976395','#ffbd94'))
  for(let i=0;i<100;i++){
    const x=rand(s.seed,i)*1280,y=(rand(s.seed,145+i)*760+time*40)%760
    sparkle(g,x,y,1+rand(s.seed,894+i)*5,'#ffe7bbab')
  }
  if(final){
    // Two streams of light rejoin above the waking city's skyline.
    for(const side of [-1,1]){
      const k=HERO[side===-1?0:1]
      const run=f.reduceMotion?0:time
      g.save()
      if(side===1){g.translate(1280,0);g.scale(-1,1)}
      for(let j=0;j<5;j++){
        const h=sin(run*2+j*.4)*56
        curve(g,-40,307+j*6,213,603+h,374,41+h,640,295,k.tail+'54',j===1?11:2)
        if(j===2)curve(g,-40,307+j*6,213,603+h,374,41+h,640,295,k.light+'d9',3)
      }
      halo(g,282,350,182,k.hot,.18)
      for(let j=0;j<28;j++){
        const a=(rand(s.seed,j)+run*.143)%1,h=sin(run*2+1)*56
        const u=1-a,x=-40*u**3+3*u*u*a*213+3*u*a*a*374+a**3*640
        const y=319*u**3+3*u*u*a*(603+h)+3*u*a*a*(41+h)+a**3*295
        sparkle(g,x,y+rand(33,j)*50-25,3+rand(j,55)*7,k.light)
      }
      for(let j=0;j<10;j++){
        const x=45*j,h=506+rand(371,j)*141+j*6,w=22+rand(s.seed,j)*43
        box(g,x-w/2,h,w,230,'#64437b')
        polygon(g,'#64437b',x-w/2,h,x,h-1.28*w,x+w/2,h)
        diamond(g,x,h-1.28*w,2,6,'#fff0b0')
        for(let k=0;k<6;k++)box(g,x-3,h+9+k*18,6,11,'#ffc68d',3)
      }
      g.restore()
    }
    box(g,0,444,1280,276,gradient(g,444,276,'#17144000','#31204957','#100e32eb'))
  }
  const r=final?210:130
  halo(g,640,295,r*1.5,final?'#fff09f':'#c9d3ff',.48)
  circle(g,640,295,r,'#f8de99',3)
  circle(g,640,295,r-13,'#f8de9999',1)
  for(let n=0;n<12;n++){
    const a=PI*n/6-PI/2
    diamond(g,640+r*cos(a),295+r*sin(a),8,12,n<=hour(s)?'#fff0a8':'#8e83b1')
  }
  if(final){
    for(let j=0;j<60;j++){
      const a=TAU*j/60,d=j%5===0?168:184
      line(g,'#ffefa1bb',j%5===0?3:1.4,640+d*cos(a),295+d*sin(a),640+192*cos(a),295+192*sin(a))
    }
    circle(g,640,295,143,'#ffe39479',1)
    circle(g,640,295,151,'#ffe39469',1)
    const a=-PI/2+min(1,time/3.6)*TAU
    line(g,'#fff4ba',4,640,295,640+161*cos(a),295+161*sin(a))
    line(g,'#fff4ba',5,640,295,640+110*cos(a*2+PI/2),295+110*sin(a*2+PI/2))
    sparkle(g,640,295,38,'#ffffdf')
    for(let j=0;j<2;j++)figure(g,{u:0,face:-role(j),v:0,ground:true},j,640+role(j)*54,489,f.reduceMotion?0:time,false,f.reduceMotion,f.mem)
    halo(g,640,295,148,'#fff6cf',clamp((time-3.42)*1.2,0,.74))
    line(g,'#ffe79a95',1,340,572,516,572)
    line(g,'#ffe79a95',1,764,572,940,572)
    diamond(g,516,572,6,9,'#ffe79a');diamond(g,764,572,6,9,'#ffe79a')
    label(g,'双星归时',640,574,44,'#fff7ce')
    label(g,'十二次钟响，唤回了明天。',640,626,26,'#fff8e2')
    label(g,keepsakes(s),640,676,23,'#ffe6b7')
  }else{
    label(g,hour(s)+1,640,295,74,'#fff5d0')
    label(g,s.walk?'镜岸同行':'双环共鸣',640,513,38,'#fff2c8')
    const lit=s.sigils&1<<hour(s)
    const msg=s.walk?(s.memories&1<<hour(s)?'三枚忆光入册 · 回忆已解锁':'双人抵达 · 镜岸归航'):
      (lit?'缀星已点亮 · '+SPIRITS[region(s)]+'同行':'累计双环同频 '+s.duets+' 次')
    label(g,msg,640,575,24,'#fff6d4')
  }
  g.restore()
}
function trialControls(g,s,f){
  const i=f.seat,q=s.trial,m=f.mem,c=HERO[i],done=q.bits&(1<<i),vertical=q.z===3&&i===1
  const locked=s.p[i].auto,col=locked?c.hot:'#ecd195'
  box(g,1019,13,142,66,locked?'#1d786f':'#111935bb',20)
  g.beginPath();g.roundRect(1019,13,142,66,20);g.strokeStyle=col;g.lineWidth=2;g.stroke()
  label(g,locked?'停止引路':'引路',1090,47,25,col)
  const held=m.pad!=null,active=m.signal!=null&&f.now-m.signal<.17
  g.save();g.translate(JOY_X,JOY_Y)
  ellipse(g,0,0,PAD_R,PAD_R,'#10152fcb');circle(g,0,0,PAD_R,'#d4be98',2)
  g.save();if(vertical)g.rotate(PI/2)
  for(const j of [-1,1])line(g,c.hot,4,j*67,-14,j*79,0,j*67,14)
  g.restore()
  const x=held&&!vertical?m.knobX:0,y=held&&vertical?m.knobY:0
  ellipse(g,x,y,44,44,'#222e52');circle(g,x,y,42,c.hot,3)
  diamond(g,x,y,13,18,c.hot);diamond(g,x,y,7,11,'#222e52')
  label(g,vertical?'上下':'左右',0,119,23,'#fff2d8')
  g.restore()
  const bright=q.z===2||nearLine(q,i),d=done?'#ddf7cb':bright?c.hot:'#e6d3a8'
  button(g,1132,558,93,d,active,bright)
  diamond(g,1132,536,21,26,d);diamond(g,1132,536,15,20,'#213059')
  sparkle(g,1132,536,12,d)
  label(g,done?'已点亮':powers[q.z],1132,588,30,d)
  const text=trialHint(s,i)
  const w=min(714,text.length*26+74)
  box(g,640-w/2,614,w,63,'#111830eb',31)
  label(g,text,640,646,text.length>23?23:26,c.light)
}
function draw(g,s,f){
  g.lineCap='round';g.lineJoin='round'
  const F=s.walk?crossing(s):room(s),m=f.mem,i=f.seat,world=region(s)
  m.environment='rift:'+world+':'+(s.knot||s.trial||m.album!=null?'quiet':'explore')
  const t=f.reduceMotion?0:s.t
  if(m.room!==s.room){
    m.album=null;m.room=s.room;m.pad=m.jump=null;m.ax=null;m.cam=null;m.pan=0
    m.jAt=m.changed=m.cast=m.join=m.tipUntil=-100
  }
  audio(s,f)
  // Once the transition is opaque, skip the world and its HUD entirely.
  if(s.anim>0){
    const finished=s.room===SCENES-1?4.8-.88:s.room%3!==2?1.65-.88:(s.room%9===8?2.8:1.65)-1/3
    if(s.anim<finished){threshold(g,s,f);return}
  }
  if(s.knot){loom(g,s,f);return}
  if(m.loom){m.loom=null;m.pad=m.jump=null;m.dir=0;m.ax=null}
  if(s.trial){trialStage(g,s,f);trialControls(g,s,f);return}
  if(s.walk){
    shore(g,s,f,F)
    top(g,s,f,t)
    controls(g,s,F,f)
    album(g,s,f,t)
    threshold(g,s,f)
    return
  }
  const players=[focus(s,0,F,f),focus(s,1,F,f)],p=players[i],o=players[1-i]
  const delta=clamp(f.dt,0,.08)
  const edge=clamp(max(290-p.x,p.x-837)/155,0,1)
  const height=max(0,p.y+clamp(o.y-p.y,-100,100)*.08-73+edge*60)
  const sway=f.reduceMotion?0:clamp((p.x-640)*.15,-75,75)
  m.cam=m.cam==null?height:mix(m.cam,height,1-exp(-delta*8.7))
  m.pan=mix(m.pan,sway,1-exp(-delta*6.7))
  const oy=clamp(535+m.cam,p.y+336,p.y+553-edge*94),pan=m.pan
  g.save()
  g.beginPath();g.rect(0,0,1280,720);g.clip()
  backdrop(g,s,m,m.cam,pan,t)
  ledges(g,s,F,oy,pan,t,m)
  cue(g,s,F,p,i,oy,pan,t)
  const together=abs(p.y-o.y)<52
  const split=together?max(0,47-abs(p.x-o.x))*.47:0
  for(const j of [1-i,i]){
    const a=players[j],y=oy-a.y,x=a.x-pan+(j===i?0:role(j)*split*1.7*(o.x<p.x&&i===0||o.x>p.x&&i===1?-1:1))
    if(j!==i&&(y<112||y>601)){
      const u=clamp(x,266,790),v=y<112?167:570,d=y<112?-1:1
      box(g,u-60,v-19,120,38,'#10162fde',19)
      label(g,'队友 '+abs(o.n-p.n)+' 层',u,v,20,HERO[j].hot)
      polygon(g,HERO[j].hot,u-7,v+18*d,u+7,v+18*d,u,v+d*27)
    }else{
      if(j===i)follow(g,s,a,i,x,y,t)
      figure(g,a,j,x,y,t,j===i,f.reduceMotion,m)
      if(j===i){
        const k=HERO[j],top=y-112
        box(g,x-23,top-15,46,30,'#0b1236e3',12)
        label(g,'我',x,top,21,k.hot)
        polygon(g,k.hot,x-6,top+15,x+6,top+15,x,top+21)
      }
    }
  }
  motes(g,s,oy,pan,f.reduceMotion)
  g.restore()
  top(g,s,f,t)
  controls(g,s,F,f)
  album(g,s,f,t)
  threshold(g,s,f)
}
export default {
  landscape:true,id:'rift',name:'镜界双旅',tagline:'携手唤醒停摆的十二刻',genre:'冒险',coop:true,
  duration:'40–75 分钟',accent:'#77dfef',
  rules:['携手修复十二个钟刻。每刻有三座高塔、一段横向旅途和一次合奏。','按住左右移动，点击跳跃。空中蓝旅人可星移冲刺，金旅人可风跃再跳。','到达同色光环后点发光技能。横向分路需要空中技能，向左跳可寻隐藏忆光。','相隔两层可牵手会合。点引路可自动走到下一处机关，手动操作即可接管。','两人同站高塔机关时，点缀星邀请队友连通光路，唤醒星灵。每刻可完成一次。'],
  hint:'摇杆移动，跳跃后点技能。镜前按提示合奏',
  create,input,step,view,save,restore,saveLabel,bot,touch,pulse,draw
}
