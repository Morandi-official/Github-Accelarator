// The expedition and the short match use the same combat simulation.
// A tick is 1/30 s. Distance is stored as thirtieths of a logical pixel.
import {chapters,board,path} from './roads.js'
const {min,max,abs,round,floor,ceil,imul}=Math
export const costs=[40,60,85],PICK_TIME=360,REVEAL=35
const ranges=[0,185,211,239],gap=[51,480]
const quickSize=[9,12,13,16,17,20],quickStrength=[69,155,252,380,530,710],cadence=[44,34,32,29,27,25]
const rolls=[
  ['0010001','101002010','0031001201'],
  ['01011001','0102011010','01301101102'],
  ['00200101','1002020012','20301012002'],
  ['101020101','1200010112','11302100102'],
  ['111001002','20111100021','103100111020'],
  ['020002102','20022010021','023002012202'],
  ['1010112011','012111021101','1130111201102'],
  ['0201102011','120120021021','02301202112012']
]
const chapterPower=[.78,1.28,2.39,3.67,6.47,12.23,21.6,39.8]
// Small flanking squads slip through an announced second portal. Each map
// has a pair of hand-placed exits along its own path, behind the front line.
const flanks=[[.43,.61],[.42,.57],[.41,.61],[.38,.63],[.37,.6],[.32,.58],[.44,.66],[.35,.52]]
export function breach(s,n=s.n){
  if(!campaign(s)||n>=size(s))return 0
  let exit=-1
  if(n===size(s)-2&&(s.wave||s.stage))exit=s.wave===2||s.stage>=3?1:0
  else if(s.wave&&s.stage&&n===4)exit=0
  else if(s.wave===2&&s.stage>=3&&n===5)exit=0
  else if(s.wave===1&&s.stage>=5&&n===6)exit=1
  if(exit<0||rolls[s.stage][s.wave][n]==='3')return 0
  return round(flanks[s.stage][exit]*board(s).end)
}
export const titles=['疾风齿轮','连锁雷霆','猎王印记','法力涌潮','烈焰扩散','冰火共鸣','水晶之心','远星棱镜','铸塔师','引星术士','辉石匠']
export const titleOf=(id,i)=>id===4&&i?'霜环扩散':titles[id]
export const campaign=s=>s.mode==='campaign'
export const waves=s=>campaign(s)?3:6
export const size=s=>campaign(s)?rolls[s.stage][s.wave].length:quickSize[s.wave]
export const sequence=s=>campaign(s)?3*s.stage+s.wave:s.wave
export const rank=(s,i,k)=>k<8?s.perks[i][k]:s.jobs[i][k-8]
export const radius=(s,i,lv)=>ranges[lv]+24*rank(s,i,7)
const haste=(s,i)=>18*rank(s,i,0)
export const period=(s,i)=>round((i?22:25)*100/(100+haste(s,i)))
export const recharge=(s,i,k)=>round(gap[k]*(1-.15*rank(s,i,3))*(campaign(s)&&rank(s,i,9)>=4?.8:1))
export const resonance=s=>12*(rank(s,0,5)+rank(s,1,5))
export const novaSize=(s,i)=>i?60+26*rank(s,i,4):65+28*rank(s,i,4)
const novaPercent=(r,i)=>i?8+14*r:48+14*r
const boltPower=r=>26+38*r
export const healthCap=s=>(campaign(s)?10:12)+3*(rank(s,0,6)+rank(s,1,6))+
  (campaign(s)?2*(Number(rank(s,0,10)>=4)+Number(rank(s,1,10)>=4)):0)
export const earnings=(s,k)=>campaign(s)?[13,11,17,30][k]:[6,5,8,25][k]
export const paired=(s,k)=>campaign(s)&&!!s.towers[k]&&board(s).neighbours[k].some(j=>s.towers[j]&&s.towers[j][0]!==s.towers[k][0])
export const jammed=(s,k)=>s.storm>s.tick&&(s.jam&(1<<k))
export const powers=['荆棘护盾','浪潮推进','沙暴封塔','净霜疾行','孢子援军','熔核轰击','掠夺法力','七印轮转']
export const warnings=['护甲减伤 42%','魔物向前冲刺','两座塔暂时失效','全体解冻并加速','召唤三只飞怪','直接损失 3 生命','延迟施法并吸能','轮流发动七种攻势']
export const isStart=s=>campaign(s)&&!s.wave&&!s.n&&!s.result
export function effects(id,i,n){
  return [
    ['你的防御塔攻速 +'+18*n+'%', '更快触发雷霆和范围攻击'],
    ['你的塔每攻击 4 次触发闪电','最多命中 3 个目标，造成 '+boltPower(n)+'% 伤害'],
    ['对首领、重甲和集火目标','所有伤害 +'+35*n+'% · 点魔物集火'],
    ['两种法术的伤害 +'+50*n+'%', '冷却时间缩短 '+15*n+'%'],
    [i?'冰塔攻击使附近魔物也结霜':'焰塔溅射范围和威力提升',
      '半径 '+(i?60+26*n:65+28*n)+' · 扩散伤害 '+novaPercent(n,i)+'%'],
    ['双方攻击结霜目标时', '伤害额外 +'+12*n+'% · 可与队友叠加'],
    ['水晶生命和上限累计 +'+3*n,'你的防御塔伤害 +'+10*n+'%'],
    ['你的防御塔射程 +'+24*n, '超出原射程时伤害额外 +50%'],
    ['塔伤害 +'+16*n+'% · 2 级强化相邻冰火塔',n>=4?'已解锁 · 每第 4 击威力翻倍':'4 级解锁 · 每第 4 击威力翻倍'],
    ['法术伤害 +'+35*n+'% · 2 级单体法术弹射',n>=4?'已解锁 · 施法冷却再减 20%':'4 级解锁 · 施法冷却再减 20%'],
    ['开局多 '+28*n+' 金 · 2 级开局合击能量 +30',n>=4?'已解锁 · 每关水晶额外 +2 生命':'4 级解锁 · 每关水晶额外 +2 生命']
  ][id]
}
const next=n=>(imul(1664525,n)+1013904223)>>>0
const clone=x=>JSON.parse(JSON.stringify(x))
const team=f=>[f(0),f(1)]
const empty=()=>[0,0]
function checkpoint(seed,stage,perks,jobs,score,kills){
  return {version:1,seed:seed>>>0,mode:'campaign',stage,perks:perks.map(a=>a.slice()),jobs:jobs.map(a=>a.slice()),score:score.slice(),kills}
}
function start(seed,cp){
  const mode=cp?'campaign':'quick',stage=cp?.stage||0,k=next(seed^imul(stage,0x291e91df))
  const s={mode,stage,seed:cp?k:seed>>>0,deckSeed:((cp?k:seed)^0xa21b4f27)>>>0,checkpoint:cp,
    perks:cp?cp.perks.map(v=>v.slice()):team(()=>Array(8).fill(0)),
    tick:0,wave:0,n:0,spawn:cp?195:150,serial:0,kills:cp?.kills||0,score:cp?cp.score.slice():empty(),
    cash:[80,80],hp:12,draft:null,shots:empty(),chain:[[],[]],nova:[[],[]],focusHit:[[],[]],
    count:empty(),towers:Array(8).fill(null),cooldown:[[0,255],[0,255]],target:empty(),aim:empty(),
    until:empty(),combo:0,units:[],result:null}
  if(cp){
    s.jobs=cp.jobs.map(v=>v.slice())
    s.hp=healthCap(s)
    s.cash=team(i=>108+28*rank(s,i,10))
    s.link=30*(Number(rank(s,0,10)>=2)+Number(rank(s,1,10)>=2))
    s.linkAt=0;s.armed=-1;s.deadline=0;s.burst=-200;s.mark=-1;s.sync=-100
    s.boss=null;s.jam=0;s.storm=0;s.foam=0;s.sprint=0
  }
  return s
}
export function create(seed,mode='campaign'){
  const cp=mode==='quick'?null:checkpoint(seed,0,team(()=>Array(8).fill(0)),team(()=>[0,0,0]),empty(),0)
  return start(seed,cp)
}
export function save(s){
  return campaign(s)&&!s.result?clone(s.checkpoint):null
}
export function saveLabel(s){
  return campaign(s)?(s.result?.winner==='both'?'远征通关':'第 '+(s.stage+1)+' / 8 关 · '+board(s).name):'六波速战'
}
const valid=(x,limit)=>Number.isSafeInteger(x)&&x>=0&&x<=limit
const list=(x,n,test)=>Array.isArray(x)&&x.length===n&&Array.from(x).every(test)
export function restore(v){
  if(v?.version!==1||v.mode!=='campaign'||!valid(v.stage,chapters.length-1)||!valid(v.seed,0xffffffff))return null
  const ranks=(a,n,limit,sum)=>list(a,2,h=>list(h,n,x=>valid(x,limit))&&h.reduce((v,b)=>v+b,0)===sum)
  if(!ranks(v.perks,8,3,v.stage*2)||!ranks(v.jobs,3,7,v.stage))return null
  if(!list(v.score,2,n=>valid(n,1e9))||!valid(v.kills,v.stage*54))return null
  return start(v.seed,checkpoint(v.seed,v.stage,v.perks,v.jobs,v.score,v.kills))
}
export function view(s,i=0){
  const {seed,deckSeed,checkpoint,draft,linkAt,mark,...snap}=s
  snap.draft=draft&&{left:draft.left,hand:draft.hands[i],picks:draft.picks,reveal:draft.reveal,job:draft.job}
  return snap
}
// A three-card hand always contains a new option when possible and a chance
// to reinforce an equipped rune. Each player draws from a separate pool.
function deal(s,i){
  const rand=()=>((s.deckSeed=next(s.deckSeed))/4294967296)
  const hand=[],pool=s.perks[i].map((_,k)=>k).filter(k=>rank(s,i,k)<3)
  const take=a=>{const k=a[floor(rand()*a.length)];hand.push(k);pool.splice(pool.indexOf(k),1)}
  const upgrades=pool.filter(k=>rank(s,i,k)>0)
  if(upgrades.length&&rand()<.85)take(upgrades)
  const fresh=pool.filter(k=>!rank(s,i,k))
  if(fresh.length)take(fresh)
  while(hand.length<3)take(pool)
  const shift=floor(rand()*3)
  return hand.slice(shift).concat(hand.slice(0,shift))
}
function beginDraft(s,job=false){
  s.draft={left:PICK_TIME,hands:team(i=>job?[8,9,10]:deal(s,i)),picks:[-1,-1],reveal:0,job}
}
function choose(s,i,k){
  const d=s.draft
  if(!d||d.picks[i]>=0||!valid(k,2))return
  const id=d.hands[i][k],old=[recharge(s,i,0),recharge(s,i,1)]
  if(d.job)s.jobs[i][id-8]++
  else s.perks[i][id]++
  if(id===6)s.hp+=3
  if(id===3)for(let j=0;j<2;j++){
    const remaining=s.cooldown[i][j]-s.tick
    if(remaining>0)s.cooldown[i][j]=s.tick+round(remaining*recharge(s,i,j)/old[j])
  }
  d.picks[i]=id
  if(d.picks[0]!==-1&&d.picks[1]!==-1)d.reveal=REVEAL
}
function advanceDraft(s){
  const d=s.draft
  if(d.reveal){
    if(--d.reveal===0){
      if(d.job){
        const cp=checkpoint(s.checkpoint.seed,s.stage+1,s.perks,s.jobs,s.score,s.kills)
        Object.assign(s,start(cp.seed,cp))
      }else{
        s.draft=null;s.wave++;s.n=0;s.spawn=s.tick+(campaign(s)?97:112)
        const bonus=campaign(s)?56:24
        s.cash[0]+=bonus;s.cash[1]+=bonus
      }
    }
  }else if(--d.left<=0)for(const i of [0,1])if(d.picks[i]<0)choose(s,i,0)
}
function addUnit(s,type,hp,pos=0){
  const unit=[++s.serial,type,hp,hp,pos,0,0,-60,1]
  s.units.push(unit)
  if(type===3&&campaign(s)){
    s.boss={id:unit[0],power:s.stage===7?(s.seed%7):s.stage,next:s.tick+59,
      warn:0,seal:0,broken:-99,pulse:-99,cycle:0}
  }
}
function spawn(s){
  const w=s.wave,n=s.n++
  s.seed=next(s.seed)
  if(!campaign(s)){
    const roll=s.seed%100,last=n===quickSize[w]-1
    const type=last&&(w===2||w===5)?3:n===0?0:roll<6+w*4&&w>=1?2:roll<35+3*w?1:0
    const ramp=[1,1.14,1.36,1.70,2.11,2.72][w]
    addUnit(s,type,ceil(quickStrength[w]*[1,.67,1.64,w===5?4.15:4.05][type]*ramp))
    s.spawn=s.tick+cadence[w]+(type===1?-6:0)+(s.seed>>>10)%7
    return
  }
  const type=+rolls[s.stage][w][n]
  const exit=breach(s,n)
  const hp=ceil(chapterPower[s.stage]*[117,296,474][w]*[1,.69,1.55,[4.4,4.43,4.7,4.84,5.13,5.44,6.25,7.08][s.stage]][type]*(exit?.76:1))
  addUnit(s,type,hp,exit*30)
  if(exit)s.units[s.units.length-1].push(1)
  s.spawn=s.tick+[41,34,31][w]+(type===1?-6:type===3?9:0)+(s.seed>>>12)%6
}
function pick(s,i,xy=null,range=0){
  let best=null
  const focus=s.until[i]>s.tick?s.aim[i]:0
  for(const u of s.units){
    if(u[2]<=0)continue
    if(xy){
      const [x,y]=path(s,u[4]/30)
      if((x-xy[0])**2+(y-xy[1])**2>range**2)continue
    }
    if(u[0]===focus)return u
    if(!best||u[4]>best[4])best=u
  }
  return best
}
function addLink(s,power){
  s.link=min(100,s.link+power)
}
// The first seal at 58% and the dragon’s second at 27% make the
// counterplay visible even in a very strong build. Attacks continue to hit escorts.
export function guard(s){
  const b=s.boss
  if(!b)return 0
  const resolved=b.cycle-(b.warn?1:0)
  return resolved===0?.58:s.stage===7&&resolved===1?.27:0
}
function available(s,u){
  return u[1]===3&&s.boss?max(0,u[2]-ceil(u[3]*guard(s))):u[2]
}
function strike(s,i,u,damage,spell=0){
  if(u[2]<=0)return
  const iced=u[5]>s.tick,long=campaign(s)
  if(spell)damage*=(1+.50*rank(s,i,3))*(long?1+.35*rank(s,i,9):1)
  if(rank(s,i,2)&&(u[1]>=2||(s.aim[i]===u[0]&&s.until[i]>s.tick))){
    damage*=1+.35*rank(s,i,2)
    if(!s.focusHit[i].length||s.tick-s.focusHit[i][0]>16)s.focusHit[i]=[s.tick,round(u[4]/30)]
  }
  if(iced)damage*=1+((i?0:45)+resonance(s))/100
  if(i===1){
    if(!long||s.sprint<=s.tick){
      u[5]=max(u[5],s.tick+(spell===2?115:45))
      if(spell)u[6]=max(u[6],s.tick+(spell===2?53:10))
    }
  }else if(iced){
    if(spell===2||u[6]>s.tick||long)s.combo=s.tick+30
    if(long&&s.tick>=s.linkAt){addLink(s,3);s.linkAt=s.tick+11}
  }
  if(long&&s.foam>s.tick)damage*=.58
  if(long&&u[1]===3&&s.boss?.broken>s.tick-72)damage*=1.24
  u[7]=s.tick;u[8]=i
  damage=min(max(1,round(damage)),available(s,u))
  s.score[i]+=damage;u[2]-=damage
  if(!u[2]){
    s.kills++
    const gold=earnings(s,u[1])
    s.cash[0]+=gold;s.cash[1]+=gold
    if(long)addLink(s,2)
  }
}
function targetBoss(s){
  return s.boss&&s.units.find(u=>u[0]===s.boss.id&&u[2]>0)
}
function seal(s,i,u){
  const b=s.boss
  if(b?.warn&&u[0]===b.id){
    b.seal|=1<<i
    if(b.seal===3){
      b.warn=0;b.broken=s.tick;b.next=s.tick+152
      u[6]=max(u[6],s.tick+28)
      addLink(s,14)
    }
  }
  if(s.aim[1-i]===u[0]&&s.until[1-i]>s.tick&&s.mark!==u[0]&&s.sync+30<s.tick){
    s.mark=u[0];s.sync=s.tick;addLink(s,11)
    u[6]=max(u[6],s.tick+20)
    strike(s,i,u,u[3]*(u[1]===3?.021:.065))
  }
}
function concord(s,i){
  if(s.link<100||!s.units.some(u=>u[2]>0)||s.armed===i)return
  if(s.armed===-1||s.deadline<=s.tick){s.armed=i;s.deadline=s.tick+150;return}
  s.armed=-1;s.link=0;s.burst=s.tick;s.deadline=0
  for(const u of s.units)if(u[2]>0){
    u[6]=max(u[6],s.tick+44);u[5]=max(u[5],s.tick+97)
    // Separate contributions preserve score attribution on low-health targets.
    const power=min(available(s,u),round(u[3]*(u[1]===3?.13:.44)))
    const share=round(power*.5)
    u[2]-=power;s.score[i]+=share;s.score[1-i]+=power-share
    u[7]=s.tick;u[8]=i
    if(!u[2]){
      s.kills++
      const g=earnings(s,u[1]);s.cash[0]+=g;s.cash[1]+=g
    }
  }
}
export function input(s,i,a){
  if(s.result||(i!==0&&i!==1)||!a||typeof a!=='object'||Array.isArray(a))return
  if(a.stage!==undefined&&a.stage!==s.stage)return
  let k=a.k
  if(s.draft){
    if(a.t==='pick'&&a.wave===sequence(s)&&s.draft.left<=PICK_TIME-10)choose(s,i,k)
    return
  }
  if(a.t==='quick'&&i===0&&isStart(s)){
    const q=create(s.checkpoint.seed,'quick')
    for(const key of Object.keys(s))if(!(key in q))delete s[key]
    Object.assign(s,q);return
  }
  if(a.t==='duo'&&campaign(s)){concord(s,i);return}
  if(a.t==='aim'){
    if(!Number.isSafeInteger(a.id)||s.until[i]-s.tick>112)return
    const u=s.units.find(v=>v[0]===a.id&&v[2]>0)
    if(!u)return
    s.aim[i]=a.id;s.until[i]=s.tick+120
    if(campaign(s))seal(s,i,u)
    k=0
  }
  if(a.t==='build'&&valid(k,7)){
    const tower=s.towers[k],level=tower?tower[1]:0
    if((tower?tower[0]!==i:s.count[i]>=4)||level>=3||s.cash[i]<costs[level])return
    s.cash[i]-=costs[level]
    if(tower)tower[1]++
    else{s.count[i]++;s.towers[k]=[i,1,s.tick,-1]}
  }
  if((a.t==='cast'||a.t==='aim')&&(k===0||k===1)&&s.tick>=s.cooldown[i][k]){
    const lead=pick(s,i)
    if(!lead)return
    s.cooldown[i][k]=s.tick+recharge(s,i,k)
    const raw=campaign(s)?(1+[0,.42,1,1.77,3.1,5.94,8.72,13.24][s.stage]):1
    if(!k){
      s.target[i]=round(lead[4]/30)
      const power=((i?23:30)+s.wave*6)*raw
      strike(s,i,lead,power,1)
      if(campaign(s)&&rank(s,i,9)>=2){
        const other=s.units.filter(u=>u!==lead&&u[2]>0).sort((a,b)=>abs(a[4]-lead[4])-abs(b[4]-lead[4]))[0]
        if(other){strike(s,i,other,power*.67,1);s.chain[i]=[s.tick,s.target[i],round(other[4]/30)]}
      }
    }else for(const u of s.units)strike(s,i,u,((i?21:38)+s.wave*(i?8:12))*raw,2)
  }
}


function advanceBoss(s){
  const b=s.boss
  if(!b)return
  const king=targetBoss(s)
  if(!king){s.boss=null;return}
  if(!b.warn){
    if(s.tick>=b.next||available(s,king)===0){
      if(s.stage===7&&b.cycle)b.power=(b.power+3)%7
      b.cycle++
      b.warn=s.tick+(s.stage===7?88:108);b.seal=0
    }
    return
  }
  if(b.warn>s.tick)return
  b.warn=0;b.pulse=s.tick;b.next=s.tick+(s.stage===7?77:110)
  switch(b.power){
    case 0:s.foam=s.tick+123;break
    case 1:
      for(const u of s.units)u[4]=min(floor(board(s).end*30),u[4]+30*(u[1]===3?153:125))
      break
    case 2:{
      s.storm=s.tick+156;s.jam=0
      const ids=s.towers.map((t,k)=>[k,t?t[1]:0]).filter(a=>a[1]).sort((a,b)=>b[1]-a[1])
      for(const [k] of ids.slice(0,2))s.jam|=1<<k
      break
    }
    case 3:
      s.sprint=s.tick+107
      for(const u of s.units)u[5]=u[6]=0
      break
    case 4:
      for(let j=0;j<3&&s.units.length<17;j++)addUnit(s,1,ceil(king[3]*.136),max(0,king[4]-j*41*30))
      break
    case 5:s.hp=max(0,s.hp-3);break
    case 6:
      s.link=max(0,s.link-45);s.armed=-1;s.deadline=0
      for(const row of s.cooldown)for(let i=0;i<2;i++)row[i]=max(row[i],s.tick)+90
      break
  }
}
function finish(s,win){
  const text=win?(campaign(s)?'八座城堡全部获救，远征胜利！':'守住六波进攻！水晶剩余 '+s.hp+' 点'):
    campaign(s)?'第 '+(s.stage+1)+' 关失守 · 共击退 '+s.kills+' 只':'水晶失守，共击退 '+s.kills+' 只魔物'
  s.result={winner:win?'both':'loss',text,score:s.score.slice()}
}
function fire(s,k){
  const tower=s.towers[k]
  if(!tower||s.tick<tower[2]||jammed(s,k))return
  const [i,level]=tower,plot=board(s).plots[k],lead=pick(s,i,plot,radius(s,i,level))
  if(!lead)return
  tower[2]=s.tick+period(s,i)
  const pos=tower[3]=round(lead[4]/30)
  const [x,y]=path(s,lead[4]/30)
  const distant=(plot[0]-x)**2+(plot[1]-y)**2>ranges[level]**2
  let power=(i?[0,10,18,32]:[0,14,26,45])[level]*(1+.10*rank(s,i,6))*(distant?1.5:1)
  const burst=rank(s,i,4),arc=rank(s,i,1)
  const fourth=++s.shots[i]%4===0
  if(campaign(s)){
    const skill=rank(s,i,8)
    power*=1+.16*skill
    if(paired(s,k))power*=skill>=2?1.32:1.14
    if(skill>=4&&fourth)power*=2
  }
  if(arc&&fourth){
    const group=s.units.filter(u=>u!==lead&&u[2]>0)
      .sort((a,b)=>abs(a[4]-lead[4])-abs(b[4]-lead[4])).slice(0,2)
    s.chain[i]=[s.tick,pos,...group.map(u=>round(u[4]/30))]
    strike(s,i,lead,power*(1+boltPower(arc)/100))
    for(const u of group)strike(s,i,u,power*boltPower(arc)/100)
  }else strike(s,i,lead,power)
  if(!i||burst){
    const reach=novaSize(s,i)*30
    if(burst)s.nova[i]=[s.tick,pos]
    for(const u of s.units)if(u!==lead&&abs(u[4]-lead[4])<reach)strike(s,i,u,ceil(power*novaPercent(burst,i)/100))
  }
}
export function step(s){
  if(s.result)return
  if(s.draft){advanceDraft(s);return}
  s.tick++
  const long=campaign(s),road=board(s)
  if(s.n<size(s)&&s.tick>=s.spawn)spawn(s)
  if(long){
    advanceBoss(s)
    if(s.armed>=0&&s.tick>=s.deadline)s.armed=-1
  }
  for(let k=0;k<8;k++)fire(s,k)
  for(const u of s.units){
    if(u[2]<=0||u[6]>s.tick&&(!long||u[1]!==3))continue
    if(u[4]>=road.end*30&&long&&u[1]===3){
      if(s.tick%39===0)s.hp=max(0,s.hp-2)
      continue
    }
    const velocity=long?round(([102,149,90,84][u[1]]+s.wave*3+s.stage*1.4)*road.end/1858*(s.sprint>s.tick?1.32:1)):
      [78,115,61,56][u[1]]+s.wave*3
    u[4]+=long&&u[1]===3&&u[6]>s.tick?round(velocity*.57):u[5]>s.tick?round(velocity*(u[1]===3?.8:.68)):velocity
    if(u[4]>=road.end*30){
      if(long&&u[1]===3){u[4]=floor(road.end*30)+1;s.hp=max(0,s.hp-2);continue}
      s.hp=max(0,s.hp-[1,1,2,5][u[1]]);u[2]=0
    }
  }
  s.units=s.units.filter(u=>u[2]>0)
  if(s.hp<=0||s.tick>=30*(long?190:300)){finish(s,false);return}
  if(!s.units.length&&s.n>=size(s)){
    if(s.wave===waves(s)-1){
      if(long&&s.stage<chapters.length-1)beginDraft(s,true)
      else finish(s,true)
    }else beginDraft(s)
  }
}
function autoPick(s,i){
  const d=s.draft
  if(d.picks[i]>=0||d.left>PICK_TIME-44-11*i)return
  const hand=d.hands[i]
  if(d.job){
    const plan=i?[2,1,1,0,0,1,1]:[0,0,2,0,0,1,1]
    return {t:'pick',wave:sequence(s),k:plan[s.stage]}
  }
  let k=0,top=-1
  for(let n=0;n<3;n++){
    const id=hand[n]
    const factor=([1.12,1.18,1.10,1.07,1.12,1.12,s.hp<7?1.6:1.04,1.03][id])+((s.deckSeed>>>(n*5))&15)*.012+
      .23*rank(s,i,id)+.19*(id===1&&rank(s,i,0)||id===0&&rank(s,i,1)?1:0)
    if(top<factor){top=factor;k=n}
  }
  return {t:'pick',wave:sequence(s),k}
}
export function bot(s,i){
  if(s.result)return
  if(s.draft)return autoPick(s,i)
  if((s.tick+9*i)%22!==0||s.tick<25)return
  if(campaign(s)){
    const b=s.boss
    if(b?.warn&&!(b.seal&(1<<i))&&b.warn-s.tick<74)return {t:'aim',id:b.id}
    if(s.link===100&&s.units.length&&s.armed!==i&&(s.armed>=0||b||s.units.length>=4))return {t:'duo'}
  }
  if(s.units.length>=3&&s.cooldown[i][1]<=s.tick)return {t:'cast',k:1}
  const order=campaign(s)?board(s).priority:i?[1,3,5,6,2,4,0,7]:[2,4,0,7,1,3,5,6]
  for(let level=0;level<3;level++)for(const k of order){
    const p=s.towers[k]
    if((!p?level===0&&s.count[i]<4:p[0]===i&&p[1]===level)&&s.cash[i]>=costs[level])return {t:'build',k}
  }
  if(campaign(s)&&s.until[i]<s.tick&&s.units.length){
    const other=s.until[1-i]>s.tick&&s.units.find(u=>u[0]===s.aim[1-i]&&u[2]>0)
    const target=other||targetBoss(s)||s.units.find(u=>u[1]===2)
    if(target)return {t:'aim',id:target[0]}
  }
  if(s.units.length&&s.cooldown[i][0]<=s.tick)return {t:'cast',k:0}
}

