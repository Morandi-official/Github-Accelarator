import {sin,cos,PI,TAU,role,region,hour,HOURS,CHAPTERS,clamp,rand} from './world.js'
import {SKY,HERO,gradient,box,circle,ellipse,halo,line,curve,diamond,sparkle,label} from './sky.js'
import {tideKeeper,nightWatch,frostBird,orbitDrake} from './guardians.js'
import {figure} from './travelers.js'
import {spirit} from './spirits.js'

const EPILOGUES=[
  '潮水唱出了第一声钟鸣。','鲸群记住了回家的路。','海水退去，城门打开了。',
  '黄铜的翅膀重新舒展。','雨珠终于落回了屋檐。','第六声钟响，带来了雪。',
  '风替我们捎去一封信。','两行脚印在雪中相遇。','钥匙合拢，夜空有了出口。',
  '一叶纸船，穿过长夜。','明天就在下一声钟响里。','十二次钟响，唤回了明天。'
]
const count=mask=>(mask||0).toString(2).replace(/0/g,'').length
export function keepsakes(s){
  return '双环同频 '+(s.duets||0)+' 次　·　忆光 '+count(s.memories)+'/12　·　完美合奏 '+count(s.chimes)+'/12　·　缀星 '+count(s.sigils)+'/12'
}
// Each keeper carries one of the four chapters through its final chime.
export function reunion(g,s,f){
  const h=hour(s),z=region(s),last=s.room%9===8,c=SKY[z]
  const elapsed=(last?2.8:1.65)-s.anim
  const t=f.reduceMotion?0:elapsed,a=f.reduceMotion?1:1-(1-clamp(elapsed*1.85,0,1))**3
  const bit=1<<h
  g.save()
  g.globalAlpha=clamp(elapsed*3,0,1)
  box(g,0,0,1280,720,gradient(g,0,720,c.ink,c.sky,c.stone,c.ink))
  halo(g,640,268,464,c.fog,.36)
  for(let i=0;i<84;i++){
    const x=rand(s.seed,i)*1280,y=(rand(s.seed,145+i)*785+782-t*36)%785
    sparkle(g,x,y,1+rand(h,199+i)*5,c.shine+'ad')
  }
  const r=214
  for(let i=0;i<3;i++)circle(g,640,269,r+i*8,c.shine+(i===2?'ae':'67'),i!==1?2:1)
  for(let j=0;j<60;j++){
    const angle=TAU*j/60-PI/2
    const x=cos(angle),y=sin(angle)
    line(g,c.shine+'a8',1.8,640+203*x,269+203*y,640+212*x,269+212*y)
    if(j%5===0){
      const lit=j<=h*5
      ellipse(g,640+r*x,269+r*y,10,10,c.ink)
      diamond(g,640+r*x,269+r*y,7,11,lit?c.shine:c.fog+'7a')
      if(j===h*5)sparkle(g,640+r*x,269+r*y,21,'#ffffff')
    }
  }
  for(let i=0;i<2;i++){
    const d=role(i),k=HERO[i],x=640+d*388,y=439
    halo(g,x,y-25,117,k.hot,.38)
    for(let j=0;j<3;j++){
      const shift=sin(t*3+j*.42)*29
      curve(g,640+674*d,247+j*13,640+d*488,486+shift,640+d*424,455+shift,640+d*115,247+j*6,
        j===1?k.light+'c6':k.hot+'5b',j===1?2:8)
    }
    line(g,k.hot,3,x-67,y,x+67,y)
    diamond(g,x,y+3,16,19,k.edge);diamond(g,x,y+3,10,13,k.hot)
    sparkle(g,x,y+3,9,k.light)
    figure(g,{u:0,v:0,n:1,lit:1,face:-d,ground:true},i,x,y,t,false,f.reduceMotion,f.mem)
    if(s.sigils&bit)spirit(g,z,i,x+78*d,y-119+5*sin(t*2+i),t,1.2,-d)
  }
  g.save()
  g.translate(640,269+(1-a)*48)
  const scale=.76+.24*a
  g.scale(scale,scale)
  if(z===0)tideKeeper(g,7,6,t,c,h%3)
  else if(z===1)nightWatch(g,0,36,t,c,h%3)
  else if(z===2){g.scale(.84,.84);frostBird(g,0,-14,t,c,h%3)}
  else{
    g.scale(.81,.81)
    for(const d of [-1,1])orbitDrake(g,-120*d,-118,t+.91*d,HERO[d>0?0:1],d)
  }
  g.restore()
  box(g,0,447,1280,273,gradient(g,447,273,c.ink+'00',c.ink+'ca',c.ink))
  const title=last?CHAPTERS[z]+' · 完':'第 '+(h+1)+' 刻 · '+HOURS[h]
  label(g,title,640,520,40,c.shine)
  label(g,EPILOGUES[h],640,580,27,'#fff7d9')
  let awards=['钟刻归位']
  if(s.chimes&bit)awards.push('完美合奏')
  if(s.memories&bit)awards.push('忆光集齐')
  if(s.sigils&bit)awards.push(s.flawless&bit?'缀星 · 金星':'缀星 · 银星')
  const text=awards.join('　·　')
  const w=text.length*23+76
  line(g,c.metal+'b3',1.4,640-w/2-54,648,640-w/2,648)
  line(g,c.metal+'b3',1.4,640+w/2+54,648,640+w/2,648)
  for(const side of [-1,1])diamond(g,640+side*w/2,648,5,8,c.shine)
  label(g,text,640,649,23,c.fog)
  g.restore()
}
