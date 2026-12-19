import {SPIRITS} from './weave.js'
import {spirit} from './spirits.js'
import {floor,round,abs,clamp,hour,sin,cos,TAU,PI,region,rand} from './world.js'
import {CROSSINGS,memories} from './crossing.js'
import {gradient,box,ellipse,circle,halo,line,diamond,sparkle,label,wheel,HERO,SKY} from './sky.js'

const count=v=>(v||0).toString(2).replace(/0/g,'').length
const ringXY=j=>[294+(j%6)*139,287+floor(j/6)*101]
export function openAlbum(s,e,f){
  const m=f.mem
  if(m.album==null){
    m.album=hour(s);m.pad=m.jump=null;m.dir=0
    f.sound('select')
    return {k:'go',d:0,j:false}
  }
  const x=e.x,y=e.y
  if(x<169||x>1111||y<104||y>621||x>979&&y<221){
    m.album=null;f.sound('tap');return
  }
  for(let j=0;j<12;j++){
    const [a,b]=ringXY(j)
    if(abs(x-a)<=66&&abs(y-b)<=50){m.album=j;f.sound('tick');return}
  }
}
export function albumButton(g,s,t){
  if(s.walk)return
  box(g,492,17,192,59,'#131936c4',19)
  diamond(g,521,46,9,15,'#ffda81');diamond(g,521,46,5,9,'#493354')
  label(g,'忆光  '+count(s.memories)+'/12',602,46,22,'#fff0c6')
}
export function album(g,s,f,t){
  const m=f.mem,idx=m.album
  if(idx==null||s.trial)return
  const c=SKY[floor(idx/3)]
  box(g,0,0,1280,720,'#080a20ae')
  box(g,169,96,942,528,c.metal,31)
  box(g,171,98,938,524,gradient(g,104,570,c.zenith,c.stone,c.ink),30)
  label(g,'钟匠的回忆',231,162,36,c.shine,'left')
  label(g,'忆光 '+count(s.memories)+'/12　完美合奏 '+count(s.chimes)+'/12　缀星 '+count(s.sigils)+'/12',969,160,22,'#fff0d5','right')
  line(g,c.metal,1.6,227,211,1053,211)
  line(g,c.shine,3,1027,147,1057,177);line(g,c.shine,3,1027,177,1057,147)
  for(let j=0;j<12;j++){
    const [x,y]=ringXY(j),lit=(s.memories||0)&(1<<j),unlocked=hour(s)>=j,active=idx===j
    const color=lit?c.shine:unlocked?c.fog:'#746f8f'
    if(active){halo(g,x,y,69,color,.34);circle(g,x,y,42,color,2.4)}
    circle(g,x,y,34,color+'bc',2)
    if(lit)wheel(g,x,y,32,color+'88',t*.4,15)
    label(g,String(j+1).padStart(2,'0'),x,y,25,color)
    if(s.chimes&(1<<j))sparkle(g,x+26,y-24,10,'#ffab7f')
    if(s.sigils&(1<<j)){
      const hue=s.flawless&(1<<j)?'#ffdb77':'#92f7ff'
      ellipse(g,x-26,y+25,12,12,c.ink)
      circle(g,x-26,y+25,12,hue,1.7)
      sparkle(g,x-26,y+25,10,hue)
    }
  }
  const done=(s.memories||0)&(1<<idx)
  label(g,CROSSINGS[idx][0],640,478,30,c.shine)
  label(g,done?memories[idx]:hour(s)<idx?'这一刻还在旅途前方。':'在镜岸的金色小路上向左上跳，再向右跳到第二层，集齐三枚忆光。',640,531,23,'#fff3d3')
  const woven=s.sigils&1<<idx,z=floor(idx/3)
  if(woven){
    spirit(g,z,0,485,471,t,1)
    spirit(g,z,1,795,471,t,1,-1)
  }
  const note=woven?((s.flawless&1<<idx?'金星':'银星')+' · '+SPIRITS[z]+'与你们同行'):'高塔双环开启前，可邀请队友缀星'
  label(g,note+'　·　轻点刻度查看',640,584,21,c.fog)
}
