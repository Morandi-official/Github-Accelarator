// Sample the rounded tracks once. Rendering, targeting, movement and warning signs
// always refer to the same arc length. No scene graph is sent over the wire.
const {min,max,hypot,floor}=Math
const turn=105*Math.PI
function oldRoad(d){
  if(d<504)return [d,212]
  if((d-=504)<turn)return [504+105*Math.sin(d/105),317-105*Math.cos(d/105)]
  if((d-=turn)<294)return [504-d,422]
  if((d-=294)<turn)return [210-105*Math.sin(d/105),527-105*Math.cos(d/105)]
  if((d-=turn)<260)return [210+d,632]
  d-=260
  return [470+d,632+d*d/260]
}
const length=(a,b)=>hypot(b[0]-a[0],b[1]-a[1])
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
function curve(vertices,r){
  const points=[vertices[0]]
  for(let j=1;j<vertices.length-1;j++){
    const a=vertices[j-1],b=vertices[j],c=vertices[j+1]
    const from=mix(b,a,min(.46,r/length(b,a))),to=mix(b,c,min(.46,r/length(b,c)))
    for(let i=0;i<=18;i++){
      const t=i/18
      points.push(mix(mix(from,b,t),mix(b,to,t),t))
    }
  }
  points.push(vertices.at(-1))
  const lut=[],distances=[0]
  for(let j=1;j<points.length;j++)distances.push(distances[j-1]+length(points[j-1],points[j]))
  const end=floor(distances.at(-1))
  let j=1
  for(let d=0;d<=end+4;d+=4){
    while(j<points.length-1&&distances[j]<d)j++
    lut.push(mix(points[j-1],points[j],(d-distances[j-1])/(distances[j]-distances[j-1])))
  }
  function point(d){
    const p=max(0,min(d,end))*.25,i=floor(p)
    return mix(lut[i],lut[i+1],p-i)
  }
  return {point,end}
}
const field=(name,king,power,plots,axes,r=81)=>({
  name,king,power,plots,...(axes?curve(axes,r):{end:504+turn*2+294+260+140,point:oldRoad})
})
export const chapters=[
  field('松露哨林','苔甲王','荆棘护盾',
    [[170,319],[335,319],[500,319],[218,529],[382,529],[546,529],[337,145],[340,724]]),
  field('珊瑚浅湾','潮汐蟹后','浪潮推进',
    [[196,286],[357,291],[517,291],[195,449],[406,500],[500,622],[189,717],[373,713]],
    [[688,196],[96,196],[96,617],[300,617],[300,389],[603,389],[603,692]]),
  field('赤金峡谷','鎏金沙蝎','沙暴封塔',
    [[123,323],[268,321],[451,440],[589,385],[609,522],[122,693],[274,670],[88,451]],
    [[38,211],[649,211],[110,550],[440,550],[440,688],[640,688]],66),
  field('极光雪隘','白角雪灵','净霜疾行',
    [[171,261],[171,397],[171,530],[359,332],[359,495],[553,294],[553,439],[553,569]],
    [[77,163],[77,663],[264,663],[264,206],[457,206],[457,663],[657,663],[657,225]],84),
  field('萤菌秘庭','伞灵长老','召唤孢子',
    [[110,320],[264,321],[496,320],[230,526],[375,536],[506,525],[395,728],[161,722]],
    [[31,220],[600,220],[600,653],[118,653],[118,423],[391,423]],129),
  field('熔火工坊','熔岩巨像','熔核轰击',
    [[177,338],[381,304],[560,322],[560,516],[386,540],[218,542],[207,726],[472,726]],
    [[37,232],[282,232],[282,435],[476,435],[476,215],[648,215],[648,648],[93,648],[93,442]],58),
  field('云顶列岛','雷翼狮鹫','掠夺法力',
    [[121,303],[254,296],[477,419],[607,451],[96,565],[264,566],[425,727],[574,726]],
    [[39,188],[678,275],[44,422],[673,576],[116,700]],106),
  field('蚀月王庭','月蚀巨龙','七印轮转',
    [[109,320],[182,478],[352,254],[470,422],[538,292],[540,550],[349,653],[472,726]],
    [[49,204],[233,204],[449,645],[610,645],[636,205],[468,205],[234,645],[65,645]],86)
]
const quick={...chapters[0]}
chapters[0].plots=quick.plots.map((p,k)=>k===6?[173,721]:p)
for(const board of [...chapters,quick]){
  const {point,end,plots}=board
  board.port=point(0)
  board.keep=point(end)
  board.neighbours=plots.map((p,k)=>plots.map((o,j)=>k!==j&&length(p,o)<218?j:-1).filter(i=>i!==-1))
  board.priority=plots.map((p,k)=>{
    let coverage=0
    for(let d=0;d<end;d+=16)if(length(p,point(d))<183)coverage++
    return [coverage,k]
  }).sort((a,b)=>b[0]-a[0]).map(pair=>pair[1])
}
export const board=s=>s.mode==="quick"?quick:chapters[s.stage]
export const path=(s,d)=>board(s).point(d)

