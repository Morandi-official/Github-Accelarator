// The simulation uses native 16-pixel tiles. Only the display is upscaled.
export const {abs,max,min,hypot,sin,cos,sqrt,atan2,floor,ceil,round,PI,exp}=Math
export const TAU=PI*2,T=16,CHAPTERS=8,END=160,dt=1/30
export function clamp(x,a,b){return max(a,min(b,x))}
export const mix=(a,b,k)=>a+(b-a)*k
export const num=v=>round(v*10)/10
export const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
export const unit=(a,b)=>{const d=max(.001,dist(a,b));return [(b.x-a.x)/d,(b.y-a.y)/d]}
export const at=(x,y)=>({x,y})
export const compact=p=>[round(p.x),round(p.y)]
export const tone=i=>i?'#ff9377':'#5bffe0'
export const role=i=>i===0?-1:1
export const chapter=j=>floor(j/20)
export const act=j=>floor(j%20/5)
export const kindOf=j=>j%5
export function rnd(seed,index){
  let x=(seed+Math.imul(index,0x9e3779b9))|0
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}
export const chance=(s,v)=>rnd(s.seed^Math.imul(s.scene+1,28447),v)
export function closest(p,arr,filter=null){
  let best=null,d=Infinity
  for(const a of arr){
    if(filter&&!filter(a))continue
    const r=dist(p,a)
    if(r<d){d=r;best=a}
  }
  return best
}
export function event(s,p,k,detail=0){
  s.fx.push([++s.seq,k,round(p.x),round(p.y),detail,round(s.t*30)])
  if(s.fx.length>8)s.fx.shift()
}
export const colors=['#9fd18b','#6dcf8b','#56cec1','#f3a454','#e4ab75','#98e2ff','#9f9cfd','#f1acbf']
export const enemyNames=['纸灯鬼','月翅蛾','苔甲猪','礁爪蟹','鸦天狗','木偶','影侍','白雪童']
export const enemySprites=['wisp','moth','boar','crab','crow','doll','shade','snow']
export const types={
  meet:'走访',gather:'采集',battle:'除雾',duet:'双印',fish:'垂钓',rescue:'救援',echo:'共奏',hunt:'逐萤',elite:'强敌',
  escort:'护送',brew:'调制',relay:'传灯',race:'穿行',choice:'约定',boat:'放灯',ruin:'解谜',defend:'守护',duel:'双将',treasure:'寻宝',boss:'镇守'
}
export const gears=['锋刃','绣衣','绳铃','狐玉']
export const masteries=['升至 4 级后，每三击一记强攻，追加一轮剑气或扇花。','升至 4 级后，翻滚结束时获得短暂护体。','升至 4 级后，翻滚冷却缩短，至 8 级可再次缩短。','升至 4 级后，灯丸会为两名送信人提供更多治疗。']
export const benefits=['提升普通攻击和绝技威力','护甲变厚，体力上限提高','绝技回转加快，身法更轻巧','灯丸更常为两人恢复体力']
export const upgrades=(p,k)=>p.gear[k]
export const price=(p,k)=>4+upgrades(p,k)*2
export const vitality=(s,p)=>148+s.lv*4+13*p.gear[1]+s.bless[1]*7+(s.stars||0)*3
export const speed=p=>50+p.gear[2]*.84
export const cooldown=p=>6.6-.19*p.gear[2]
export const power=(s,p)=>(1+s.lv*.034+p.gear[0]*.101+s.bless[0]*.055)
export const canAfford=(p,k)=>p.gear[k]<12&&p.gold>=price(p,k)
export function direction(u,v){
  return abs(u)>abs(v)?(u>0?2:1):(v>0?0:3)
}
export function ahead(face){
  return [[0,1],[-1,0],[1,0],[0,-1]][face]
}
