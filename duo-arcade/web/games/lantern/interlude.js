import {courtView} from './court-view.js'
import {min,max,abs,round,floor,ceil,TAU,PI,sin,cos,clamp,chapter,act,tone} from './lib.js'
import {chapters,chapterAt,actAt,sceneAt} from './script.js'
import {scriptLine} from './campaign.js'
import {bite} from './journey.js'
import {box} from './tiles.js'
import {names,miniKeys,choices} from './controls.js'
import {navy,panel,edge,inner,deep,gold,paper,pale,lilac,muted,label,prose,frame,chip,progress,disk,gauge,path,kite,flower,head,numberWord,divider,smallCoin,icon} from './ui.js'

export function dialogue(g,s,f){
  const d=s.dialog,a=scriptLine(s),z=chapter(s.scene),stage=sceneAt(s.scene)
  const story=chapterAt(s.scene),actName=actAt(s.scene).title
  const hue=a.speaker===-1?tone(0):a.speaker===-2?tone(1):gold
  if(d.memory){
    frame(g,58,463,1164,240,panel,gold,true)
    label(g,98,504,'手记  ·  '+story.promise,28,gold,'left',720,770,true)
    label(g,1180,504,d.bits&(1<<f.seat)?'等同伴':z===7?'轻触收灯':'轻触继续',23,gold,'right')
    divider(g,101,533,1072)
    prose(g,101,561,story.memory,26,paper,39,1.42,550)
    box(g,102,682,round(1070*(1-clamp(d.t/9,0,1))),3,'#d4aa7680')
    return
  }
  const opening=!d.step&&s.scene%20===0&&d.n===0
  const end=d.step&&stage.kind==='boss'&&d.n===d.len-1
  // First line is timed like any other, even over the chapter illustration.
  const chapterText=end?'约定 · '+story.promise:opening?'第'+numberWord(z+1)+'章　'+story.title:actName+'  /  '+stage.title
  frame(g,364,19,552,72,'#211a31ef','#e4b779')
  flower(g,406,55,14,gold);flower(g,874,55,14,gold)
  label(g,640,54,chapterText,opening?32:28,paper,'center',750,428,true)
  if(!opening&&!end){
    const text=story.title+'  ·  '+(s.scene%20+1)+' / 20'
    label(g,640,115,text,22,paper,'center',650,362,false,5)
  }
  const y=488
  frame(g,60,y,1160,204,panel,'#d4a366',true)
  frame(g,87,y+21,161,161,a.speaker===-2?'#6c373e':a.speaker===-1?'#24545b':'#593949',hue)
  head(g,f,a.speaker,93,y+27,149)
  label(g,276,y+41,a.name,31,hue,'left',750,238,true)
  if(d.step&&d.n===0){
    smallCoin(g,498,y+42);label(g,520,y+42,'+'+s.gold,23,gold,'left')
    label(g,618,y+42,'等级 '+s.lv,23,pale,'left')
  }
  if(d.len>1){
    const w=(d.len-1)*20
    for(let j=0;j<d.len;j++)kite(g,937-w+j*20,y+40,j===d.n?7:5,j===d.n?9:6,j===d.n?gold:j<d.n?edge:'#534961')
  }
  const agree=d.bits&(1<<f.seat)
  label(g,1173,y+42,agree?'等同伴':'轻触继续',23,agree?tone(f.seat):gold,'right',650)
  if(!agree)path(g,[1180,y+36,1191,y+42,1180,y+48],gold,2,true)
  divider(g,276,y+66,898)
  prose(g,278,y+105,a.text,31,paper,27,1.5,550)
  const width=round(905*clamp(1-d.t/9,0,1))
  box(g,276,y+181,width,3,'#d4aa7680')
}
function miniHeader(g,s,f,title,sub){
  box(g,0,0,1280,720,'#0f112e78')
  frame(g,149,90,982,535,panel,'#d2a56b',true)
  const details=sceneAt(s.scene).title+'  ·  '+(s.g.n+1)+' / '+s.g.N
  label(g,190,138,details,24,pale,'left')
  label(g,640,140,title,36,gold,'center',800,365,true)
  label(g,1090,138,names[f.seat]+'  ·  我',24,tone(f.seat),'right')
  divider(g,190,177,900)
  label(g,640,212,sub,26,paper,'center',600,864)
}
function ready(g,s){
  for(let i=0;i<2;i++){
    const yes=s.g.b&(1<<i)
    label(g,622+190*(i-.5),572,names[i]+'  '+(yes?'已完成':'进行中'),22,yes?tone(i):pale)
  }
}
function fishing(g,s,f){
  const z=s.g,i=f.seat
  const m=z.mini
  const base={...z,done:z.n,elapsed:z.elapsed+min(.2,(f.age||0)+(f.rtt||0)*.72)}
  miniHeader(g,s,f,'水纹寻物','浮子进入亮色区间时收线，两人各钓一次')
  for(let j=0;j<2;j++){
    const {wave,center,spread,ok}=bite(base,j)
    const good=z.b&(1<<j),x=344,y=288+j*79,c=tone(j)
    frame(g,x,y-21,686,42,deep,good?c:edge)
    const left=x+10+666*clamp(center-spread,0,1),right=x+10+666*clamp(center+spread,0,1)
    box(g,left,y-13,right-left,26,c)
    for(let t=left+5;t<right;t+=14)box(g,t,y-13,4,26,'#ffffff4a')
    const v=x+10+666*(good?center:wave)
    kite(g,v,y,13,31,navy);kite(g,v,y,10,27,good||ok?gold:paper);kite(g,v,y,4,11,navy)
    label(g,x-24,y,(j===i?'我 · ':'')+names[j],23,c,'right')
  }
  const ok=bite(base,i).ok,done=z.b&(1<<i)
  chip(g,480,435,320,95,done?'已收线':m.play>0?'等一等':'收线',!done&&ok,tone(i),34)
  ready(g,s)
}
function dials(g,s,f){
  const z=s.g,m=z.mini
  miniHeader(g,s,f,'八方石盘','按数字顺时针旋转自己的指针，停在金色刻度')
  for(let i=0;i<2;i++){
    const x=471+i*338,y=320,c=tone(i)
    disk(g,x,y,69,deep,edge,3)
    for(let j=0;j<8;j++){
      const a=TAU*j/8-PI/2,tx=x+cos(a)*54,ty=y+sin(a)*54
      const end=m.target[i]===j
      kite(g,tx,ty,end?10:6,end?10:6,end?gold:'#6f657d')
      if(j===m.dial[i]){path(g,[x,y,tx,ty],c,6);disk(g,x,y,8,c)}
    }
    label(g,x+(i?100:-100),y,names[i],24,c,i?'left':'right')
  }
  for(let j=0;j<3;j++){
    const on=f.mem.key===j&&f.now-f.mem.keyTime<.22
    chip(g,miniKeys[j]-102,420,204,108,'转 '+(j+1)+' 格',on,tone(f.seat),30)
  }
  ready(g,s)
}
function echo(g,s,f){
  const q=s.g,m=q.mini,c=m.notes.length,playing=m.play>0,echo=q.k==='echo'
  const observe=floor((c*.64+.17-m.play)/.64)
  const turn=(m.turn+m.progress)%2,done=m.progress===c
  const shown=!echo||m.assist||playing
  const subtitle=playing&&echo?'留意亮起的音，稍后两人轮流重奏':echo?'轮流重奏刚才的旋律，按错会提示音序':'依照配方，从左往右轮流加入材料'
  miniHeader(g,s,f,echo?'听铃共奏':'合制'+sceneAt(s.scene).item,subtitle)
  const labels=echo?['宫','角','羽']:['水','叶','火']
  const colors=['#88d9ff','#9de69c','#ffa578']
  for(let j=0;j<c;j++){
    const x=640+(j-(c-1)/2)*93,y=289,a=m.notes[j],p=(m.turn+j)%2
    const passed=j<m.progress,current=playing&&echo?observe===j:j===m.progress
    const visible=passed||shown
    frame(g,x-35,y-35,70,70,current?gold:inner,current?paper:edge)
    label(g,x,y,visible?labels[a]:'？',30,current?navy:visible?colors[a]:muted)
    if(passed)box(g,x-25,y+26,50,4,tone(p))
    kite(g,x,y+47,8,6,tone(p))
  }
  label(g,640,376,done?'合奏完成':playing?'准备…':(turn===f.seat?'轮到你':'等'+names[turn])+(echo?'敲钟':'放材料'),26,playing||done?paper:tone(turn))
  for(let j=0;j<3;j++){
    const on=f.mem.key===j&&f.now-f.mem.keyTime<.2||playing&&echo&&j===m.notes[observe]
    const x=miniKeys[j],y=481
    frame(g,x-99,y-64,198,128,on?colors[j]:deep,colors[j])
    icon(g,echo?'flower':['sign','leaf','flower'][j],x-32,y,on?navy:colors[j],1.16)
    label(g,x+23,y,labels[j],39,on?navy:colors[j],'center',800,80,true)
  }
  label(g,640,580,m.assist?'已显示正确顺序，可继续尝试':'青色对应叶澄，朱色对应朱音',22,pale)
}
function choice(g,s,f){
  const current=sceneAt(s.scene),decider=chapter(s.scene)%2
  miniHeader(g,s,f,'两人的约定','一起决定'+current.title+'。意见不同时，这次听'+names[decider]+'的。')
  label(g,640,271,current.name+'　“'+current.text+'”',25,paper,'center',500,860)
  for(let j=0;j<2;j++){
    const x=choices[j],y=342,v=current.choices[j],c=j?tone(0):'#ff9b77'
    const selected=s.g.votes[f.seat]===j
    frame(g,x-198,y,396,189,selected?'#534052':inner,selected?gold:edge)
    icon(g,j?'shield':'knife',x-126,y+56,c,1.19)
    label(g,x+22,y+56,v.title,33,paper,'center',750,272,true)
    label(g,x,y+111,j?'全队体力上限 +7':'全队攻击力提升',23,c)
    for(let n=0;n<2;n++)if(s.g.votes[n]===j)label(g,x-70+n*140,y+152,names[n]+' 已选',21,tone(n))
  }
  label(g,640,578,'选择将记入手记，在以后旅程中持续生效。',22,pale)
}
export function interlude(g,s,f){
  if(s.g.m==='court')return courtView(g,s,f)
  if(s.g.m==='choice')choice(g,s,f)
  else if(s.g.k==='fish')fishing(g,s,f)
  else if(s.g.k==='ruin')dials(g,s,f)
  else echo(g,s,f)
}
