import {TAU,theme,bright,deep,shortName,paint,box,oval,grad,glow,poly,rune,gem,flame,coin,star,line,diamond,mark,bounded,art,arc,at} from './paint.js'
import {mage,monarch} from './actors.js'
import {chapters,board} from './roads.js'
import {badge,hue} from './cards.js'
import {titleOf,effects,size,rank,healthCap,recharge,resonance,isStart,powers,warnings} from './rules.js'

export function quickStatus(g,s,fx,t){
  const i=fx.seat
  const ink='#1d2742',gold='#ffd985'
  g.fillStyle=grad(g,0,78,'#334360','#18233c')
  g.fillRect(0,0,720,78)
  line(g,[0,77,720,77],gold,3)
  gem(g,40,39,23,1)
  mark(g,s.hp+' / '+healthCap(s),78,39,29,s.hp<5?'#ffa6a5':'#ffffff','left')
  const countdown=!s.n&&s.spawn>s.tick
  const label=countdown?'第 '+(s.wave+1)+' 波  ·  '+Math.ceil((s.spawn-s.tick)/30)+'秒后':'第 '+(s.wave+1)+' / 6 波'
  mark(g,label,360,29,26,gold)
  for(let j=0;j<6;j++){
    box(g,245+j*39,53,34,7,3,j<s.wave?gold:'#606585')
    if(j===s.wave)box(g,245+j*39,53,Math.max(3,34*s.n/size(s)),7,3,gold)
  }
  if(s.combo>s.tick)mark(g,'冰火 +'+(45+resonance(s))+'%',693,39,25,'#ffe176','right')
  else mark(g,'击退  '+s.kills,693,39,26,'#ffefcf','right')
  g.fillStyle=grad(g,787,213,'#2d3955','#162039')
  g.fillRect(0,787,720,213)
  line(g,[0,786,720,786],gold,3)
  for(let j=0;j<2;j++){
    const x=360*j,p=i^j
    rune(g,x+42,822,19,p)
    mark(g,(j?'队友':'我')+'·'+shortName[p],x+69,823,24,theme[p],'left')
    mark(g,s.count[p]+'/4',x+210,823,22,'#e8eef9')
    coin(g,x+265,822,13)
    mark(g,s.cash[p],x+313,823,25,gold)
  }
  line(g,[360,805,360,838],'#8f9cb6',2)
  for(const k of [0,1]){
    const left=Math.max(0,s.cooldown[i][k]-s.tick)
    const ready=!left&&s.units.length>0
    const pressed=fx.mem.press?.[0]===k&&fx.now-fx.mem.press[1]<.14
    const x=18+350*k,y=858+(pressed?6:0),w=334,h=116
    const fill=ready?(i?['#2a8bc7','#275397']:['#d86238','#97373b']):['#465671','#2c3b59']
    box(g,x,y+6,w,h,24,'#0f172e')
    box(g,x,y,w,h,24,grad(g,y,h,...fill),ready?bright[i]:'#697b98',3)
    box(g,x+3,y+3,w-6,h-6,21,null,'#ffffff26',2)
    oval(g,x+59,y+57,38,38,ink,ready?theme[i]:'#74859e',3)
    if(k)for(let j=0;j<3;j++){
      g.save();g.translate(x+59,y+58);g.rotate((j-1)*.49);rune(g,0,j===1?-8:14,j===1?24:14,i);g.restore()
    }
    else rune(g,x+59,y+56,27,i)
    const title=(i?['冰锥','冰封']:['火球','天火'])[k]+' · '+(k?'全场':'单体')
    mark(g,title,x+207,y+37,29,'#ffffff')
    mark(g,left?(left/30).toFixed(1)+' 秒':ready?'点击施放':'等待魔物',x+207,y+78,22,ready?'#fff0cb':'#cfdbed')
    if(left){
      box(g,x+110,y+97,192,6,3,'#172741')
      box(g,x+110,y+97,192*(1-left/recharge(s,i,k)),6,3,theme[i])
    }
  }
  const m=fx.mem
  const info=m.note?.until>fx.now?m.note.text:
     s.count[i]<2&&s.cash[i]>=40?'点 ＋ 建塔，再点升级':
     !s.n&&s.wave>0?((s.wave===2||s.wave===5)?'本波有魔王，留好全场法术':'两人各获 24 金币，点塔升级'):''
  if(info){
    if(s.units.length){
      box(g,180,3,535,71,16,grad(g,3,71,'#334360','#18233c'))
      mark(g,info,445,39,25,'#fff2bf')
    }else{
      const w=info.length*23+44
      box(g,360-w/2,194,w,46,23,'#14233cf2',gold,2)
      mark(g,info,360,217,23,'#fff6cd')
    }
  }
}

const {max,min,ceil,sin,cos,PI}=Math
const navy='#141c39',gold='#ffda7b',cream='#fff8dc',steel='#bbc5df'
function head(g,s,fx,t){
  g.fillStyle=grad(g,0,78,'#35466b','#1a213f')
  g.fillRect(0,0,720,78)
  line(g,[0,77,720,77],gold,3)
  for(const u of [1,-1]){
    line(g,[360+u*162,0,360+u*142,37,360+u*162,76],'#8698c24d',2)
    diamond(g,360+u*144,37,5,gold)
  }
  const alarm=s.hp<6
  if(alarm)glow(g,43,39,55+sin(t*6)*5,'#ff486c99')
  gem(g,42,39,alarm?24+sin(t*5)*2:24,1)
  mark(g,s.hp,96,40,36,alarm?'#ff9e95':'white')
  bounded(g,'/ '+healthCap(s),125,43,24,steel,60,'left')
  mark(g,(s.stage+1)+'/8  '+board(s).name,360,24,28,cream)
  const w=64
  for(let j=0;j<3;j++){
    const x=360+(j-1)*(w+6)
    box(g,x-w/2,49,w,10,4,'#111933')
    if(j<=s.wave)box(g,x-w/2,49,j===s.wave?max(5,w*s.n/size(s)):w,10,4,j===s.wave?'#76e6f3':gold)
    if(j===s.wave)diamond(g,x,54,9,'#ffffe3','#6f636b',1.6)
  }
  const maybe=fx.mem.quickUntil>fx.now
  if(isStart(s)&&fx.seat===0){
    box(g,539,11,162,53,16,maybe?'#b94f32':'#414b69',gold,2.1)
    mark(g,maybe?'再次确认':'六波速战',620,38,25,cream)
  }else{
    mark(g,'第 '+(s.wave+1)+' / 3 波',615,25,24,gold)
    if(s.combo>s.tick)mark(g,'冰火 +'+(45+resonance(s))+'%',615,55,21,'#ffeaa6')
    else mark(g,'击退 '+s.kills,615,55,21,steel)
  }
}
function alert(g,s,fx,t){
  const m=fx.mem,i=fx.seat,b=s.boss,scene=board(s),a=s.armed
  const left=ceil((s.spawn-s.tick)/30),note=m.note?.until>fx.now?m.note.text:''
  if(b?.warn){
    // During the telegraph, the whole permanent header becomes a shared button.
    // No part of its monster (especially a high, horizontal entrance) is covered.
    const c=sin(t*7)>0?['#922746','#472041']:['#be5236','#651b3b']
    const done=!!(b.seal&(1<<i))
    box(g,0,0,720,76,0,grad(g,0,76,...c))
    at(g,52,65,.56);monarch(g,s.stage,t,.18);g.restore()
    bounded(g,powers[b.power],106,22,25,cream,164,'left',850)
    bounded(g,warnings[b.power],106,51,21,'#ffe0cf',176,'left')
    line(g,[285,14,285,62],'#ffb8976e',2)
    bounded(g,done?'已点亮，等队友':b.seal?'队友已就绪':'打断首领',303,22,23,gold,188,'left')
    bounded(g,done?'两人点亮可破招':'两人各点这里一次',303,51,22,cream,189,'left',850)
    for(const j of [0,1]){
      const x=514+j*38
      oval(g,x,37,16,16,navy,theme[j],2.4)
      if(b.seal&(1<<j))line(g,[x-7,37,x-2,43,x+8,30],'#fff2a7',4.1)
      else rune(g,x,36,10,j)
    }
    mark(g,((b.warn-s.tick)/30).toFixed(1),605,37,30,cream)
    line(g,[648,12,648,62],'#ffb8976e',2)
    gem(g,681,20,13,1);mark(g,s.hp,681,52,23,cream)
    line(g,[1,75,1+718*(b.warn-s.tick)/(s.stage===7?88:108),75],gold,5)
    return
  }
  if(b){
    const monster=s.units.find(u=>u[0]===b.id)
    if(monster){
      const broken=s.tick-b.broken<56,cast=s.tick-b.pulse<62
      const c=broken?'#8ff2d2':cast?'#ffaf89':gold
      const status=broken?'打断成功 · 首领受到的伤害 +24%':cast?powers[b.power]+' · '+warnings[b.power]:
        monster[4]>=scene.end*30?'首领正在攻城 · 点怪集火！':a===i?'合击已邀请 · 等待队友':a>=0?'点下方合击回应队友':scene.power+' · '+warnings[s.stage]
      box(g,186,0,534,75,0,grad(g,0,78,'#35466b','#1a213f'))
      at(g,238,64,.54);monarch(g,s.stage,t,0);g.restore()
      bounded(g,scene.king,298,21,24,cream,131,'left')
      const hp=monster[2]/monster[3]
      box(g,440,14,177,15,5,navy)
      box(g,440,14,177*hp,15,5,grad(g,14,15,'#ffda74','#ed6462'))
      mark(g,ceil(hp*100)+'%',662,21,22,cream)
      bounded(g,note||status,298,53,22,c,395,'left')
    }
    return
  }
  let icon=-1,text='',c=gold
  if(note)text=note
  else if(isStart(s)){
    if(m.quickUntil>fx.now)text='再点一次进入速战，保留远征存档'
    else if(!s.stage&&!s.count[i])text='点 ＋ 建塔，再点自己的塔升级'
    else if(!s.stage)text='冰火两塔相邻 · 伤害 +14%'
    else text=scene.king+' · '+scene.power
    text+='   '+left+' 秒'
  }
  else if(!s.n){
    if(s.wave===2){icon=s.stage;text=scene.king+' · '+warnings[s.stage]+'   '+left+' 秒'}
    else text='每人 +56 金币 · 点塔升级   '+left+' 秒'
  }
  else if(a>=0){text=a===i?'已发出邀请 · 等待队友合击':'队友邀请合击 · 点下方合击回应';c='#ffef9b'}
  else if(s.tick-s.sync<40){text='双人集火 · 合击能量 +11';c='#92eeef'}
  else if(!s.stage&&!s.wave){
    if(s.count[i]<2&&s.cash[i]>=40)text='金币足够了，点 ＋ 建第二座塔'
    else if(s.n<4)text='点魔物集火 · 联手攻击能量涨得快'
    else text='点击下方法术支援防御塔'
  }
  else if(s.link===100&&s.units.length)text='能量已满 · 两人点合击冰封全场'
  else if(s.stage===0&&s.wave===1&&s.n<6)text='点下方头像，随时查看成长'
  else if(s.wave===2&&s.n<3)text='首领蓄力时，两人各点一次红条'
  if(!text)return
  const w=min(650,67+text.length*24+(icon>=0?83:0))
  box(g,360-w*.5,90,w,52,20,'#14203cee',c,2)
  if(icon>=0){at(g,402-w*.5,137,.4);monarch(g,icon,t);g.restore()}
  bounded(g,text,360+(icon>=0?33:0),116,24,c,w-(icon>=0?94:32))
}
function skill(g,s,fx,k,t){
  const i=fx.seat,left=max(0,s.cooldown[i][k]-s.tick),ready=!left&&s.units.length
  const x=k?473:14,y=858+(fx.mem.press?.[0]===k&&fx.now-fx.mem.press[1]<.14?6:0),w=233,h=118
  const fill=ready?(i?['#38b2d3','#2765b1','#273f86']:['#f48338','#c84a35','#792742']):['#4a5876','#24314f']
  box(g,x,y+6,w,h,24,'#0c1331')
  box(g,x,y,w,h,24,grad(g,y,h,...fill),ready?bright[i]:'#7481a6',3.2)
  box(g,x+4,y+4,w-8,h-8,20,null,'#ffffff2b',1.7)
  oval(g,x+49,y+59,33,33,'#181c38',ready?theme[i]:'#68728f',3)
  if(ready){
    glow(g,x+49,y+57,34,theme[i]+'77')
    if(k)star(g,x+75,y+32,6+sin(t*4)*4,cream)
  }
  if(k)for(let j=0;j<3;j++){
    at(g,x+49,y+59,1,(j-1)*.52)
    rune(g,0,j===1?-6:13,j===1?21:12,i);g.restore()
  }
  else rune(g,x+49,y+57,24,i)
  const title=(i?['冰锥','冰封']:['火球','天火'])[k]
  mark(g,title,x+151,y+39,31,'white')
  bounded(g,left?(left/30).toFixed(1)+' 秒':k?'全场施法':'单体施法',x+151,y+78,23,ready?cream:'#cfdbed',133)
  if(left){
    box(g,x+96,y+98,110,5,2,'#172741')
    box(g,x+96,y+98,110*max(.01,1-left/recharge(s,i,k)),5,2,theme[i])
  }
}
function duet(g,s,fx,t){
  const armed=s.armed>=0,reply=armed&&s.armed!==fx.seat
  const full=s.link>=100,ready=full&&s.units.length
  const y=858+(fx.mem.press?.[0]===2&&fx.now-fx.mem.press[1]<.14?6:0)
  const from=armed?['#b2733c','#953f36','#492153']:ready?['#9862bc','#604da9','#28317b']:['#424675','#252b52']
  const c=armed?'#ffffb1':ready?'#ffde7a':'#a3a6df'
  if(ready)glow(g,360,y+62,115+sin(t*6)*8,'#ffb55273')
  box(g,260,y+6,200,118,24,'#0c1331')
  box(g,260,y,200,118,24,grad(g,y,118,...from),c,3)
  box(g,264,y+4,192,110,20,null,'#ffffff20',2)
  if(armed||ready){
    for(const dir of [-1,1]){
      star(g,360+dir*83,y+29+sin(t*6+dir)*9,7,cream)
      star(g,360+dir*74,y+85,4,cream)
    }
  }
  if(!armed){
    rune(g,307,y+35,19,0);rune(g,413,y+35,19,1)
    mark(g,'合击',360,y+35,29,cream)
  }else bounded(g,reply?'回应合击':'等待队友',360,y+35,28,cream,149,'center',850)
  const num=armed?((s.deadline-s.tick)/30).toFixed(1)+' 秒':ready?'邀请队友':full?'等待魔物':s.link+' / 100'
  bounded(g,num,360,y+73,24,full?cream:'#e2e4fa',162)
  box(g,285,y+95,150,8,4,navy)
  const amount=armed?(s.deadline-s.tick)/150:s.link/100
  if(amount>0){
    const fill=g.createLinearGradient(286,0,436,0)
    fill.addColorStop(0,'#ff8454');fill.addColorStop(.47,'#ffe196')
    fill.addColorStop(.53,'#ddfcff');fill.addColorStop(1,'#53daff')
    box(g,285,y+95,150*amount,8,4,fill)
  }
}
export function campaignHUD(g,s,fx,t){
  head(g,s,fx,t);alert(g,s,fx,t)
  g.fillStyle=grad(g,787,213,'#343e60','#121932')
  g.fillRect(0,787,720,213)
  line(g,[0,787,720,787],gold,3)
  for(const j of [0,1]){
    const x=360*j,p=j^fx.seat
    mage(g,x+43,823,28,p,s.stage+1,t)
    bounded(g,(j?'队友':'我')+'·'+shortName[p],x+82,823,24,theme[p],102,'left',800)
    mark(g,s.count[p]+'/4',x+211,823,23,cream)
    coin(g,x+261,822,13)
    bounded(g,s.cash[p],x+306,823,25,gold,61)
    line(g,[x+335,817,x+341,823,x+335,829],'#c9dbed',3)
  }
  line(g,[360,805,360,838],'#8f9cb6',2)
  skill(g,s,fx,0,t);skill(g,s,fx,1,t);duet(g,s,fx,t)
}


const tile=id=>id<8?[145+(id%4)*143,248+Math.floor(id/4)*134]:[184+(id-8)*176,565]
export function libraryTouch(s,x,y,fx){
  const m=fx.mem,b=m.book
  if(y>=787||x<45||x>675||y<93||y>768||(x>588&&y<184)){
    m.book=false;fx.sound('tap')
    return
  }
  if(y<188){
    const seat=x<318?fx.seat:1-fx.seat
    b.who=seat;b.id=max(0,s.perks[seat].findIndex(n=>n>0))
  }else for(let id=0;id<11;id++){
    const [u,v]=tile(id)
    if(Math.abs(u-x)<68&&y>v-54&&y<v+75){b.id=id;break}
  }
  fx.sound('tick')
}
export function library(g,s,fx,t){
  const {who,id}=fx.mem.book,n=rank(s,who,id)
  g.fillStyle='#0c1134ac';g.fillRect(0,78,720,709)
  box(g,45,93,630,675,28,grad(g,93,675,'#34466c','#1a2442','#111735'),gold,3)
  box(g,51,99,618,663,22,null,'#ffffff24',1.67)
  for(let j=0;j<2;j++){
    const p=fx.seat^j,x=83+248*j
    box(g,x,113,230,64,26,p===who?'#192443':'#293858',p===who?theme[p]:'#707da1',2)
    mage(g,x+39,145,27,p,s.stage+1,t)
    bounded(g,(j?'队友':'我')+' · '+(p?'霜语师':'焰术师'),x+143,145,23,bright[p],157)
  }
  line(g,[607,133,632,157],cream,5);line(g,[607,157,632,133],cream,5)
  for(let k=0;k<11;k++){
    const [x,y]=tile(k),lv=rank(s,who,k),active=k===id
    if(active)box(g,x-64,y-53,128,126,18,'#fdaa4640',gold,2.7)
    g.save();if(!lv&&!active)g.globalAlpha=.43
    badge(g,k,who,x,y,39)
    if(lv){
      oval(g,x+30,y+21,16,16,gold,navy,2)
      mark(g,lv,x+30,y+21,22,navy)
    }
    mark(g,titleOf(k,who),x,y+55,22,active?gold:cream)
    g.restore()
  }
  line(g,[73,482,240,482],'#95a7c059',2);line(g,[480,482,647,482],'#95a7c059',2)
  mark(g,'职业专精',360,482,22,gold)
  const [first,second]=effects(id,who,n||1)
  box(g,74,648,572,100,18,'#080f2799')
  bounded(g,(n?n+' 级':'待解锁')+'  ·  '+first,360,673,22,n?hue(id,who):steel,548)
  bounded(g,second,360,702,22,cream,538)
  bounded(g,'战斗仍在继续，点空白处返回',360,732,20,'#acb5d4',525)
}

