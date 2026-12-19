import {tour,days,stage,boosts,requests} from './campaign.js'
import {reading,bookTime,earned} from './engine.js'
const ink='#57322c',cream='#fff8dc'
const marks=['#b34b39','#206f77','#466394','#aa5128','#2e764c','#9d3928','#bc456d','#6f345f']
const accent=['#c45632','#2c7f88','#8b552a','#b83b63','#5a7d29','#5d53a4','#ad4934','#536599','#a04945']
export function journeyArt({paint,oval,line,poly,txt,box,star,spark,grad,chip,face,lion,plateArt,cap,
  knife,glove,heart,check,upgradeIcon,cardX,journal,awards}){
  function badge(g,id,x,y,r){
    if(id<4)return upgradeIcon(g,id,x,y,r)
    g.save();g.translate(x,y);g.scale(r/48,r/48)
    const bread='#f6b243',loaf='#b75a39'
    if(id===4){
      for(const d of [-1,1]){
        line(g,[d*17,-6,d*49,-18,d*41,-1,d*26,6],'#b5854f',8)
        poly(g,[d*15,-6,d*50,-18,d*41,-1,d*24,11],cream,loaf,3)
      }
      poly(g,[8,-40,-24,7,-4,6,-14,40,27,-11,5,-10,20,-40],'#ffd440',ink,4)
    }else if(id===5){
      oval(g,0,9,46,19,'#a7dbce',ink,4)
      oval(g,0,0,46,19,'#fffdf0',ink,4)
      oval(g,0,0,33,11,null,'#cf9568',3)
      for(const d of [-1,1])line(g,[d*13,-27,d*38,-27,d*29,-36,d*38,-27,d*29,-18],'#218b8a',5)
    }else if(id===6){
      knife(g,0,0,42);spark(g,14,-32,13,'#ffab23')
    }else if(id===7){
      for(const d of [-1,1])oval(g,d*24,-17,16,13,null,loaf,6)
      box(g,-7,2,14,30,2,bread,ink,3)
      box(g,-24,24,48,13,5,bread,ink,3)
      g.beginPath();g.moveTo(-26,-33);g.lineTo(26,-33);g.bezierCurveTo(26,35,-26,35,-26,-33)
      paint(g,grad(g,-32,47,'#ffe992','#f1a439'),ink,4)
      star(g,0,-13,14,cream,loaf)
    }else if(id===8){
      oval(g,0,27,10,10,bread,ink,3)
      g.beginPath();g.moveTo(-34,21);g.bezierCurveTo(-17,4,-34,-32,0,-32)
      g.bezierCurveTo(34,-32,17,4,34,21);g.closePath()
      paint(g,bread,ink,4);line(g,[-25,12,25,12],loaf,4)
      oval(g,0,-32,6,6,'#e55031',ink,3);heart(g,0,-4,11,cream)
    }else if(id===9)glove(g,0,0,45)
    else if(id===10){
      for(const d of [-1,1])oval(g,d*24,-28,17,12,'#df6542',ink,3,.59*d)
      oval(g,0,1,36,36,'#52bfb2',ink,4)
      oval(g,0,1,28,28,cream,ink,3)
      line(g,[-1,-18,-1,1,16,9],ink,5);oval(g,0,1,5,5,loaf)
    }else if(id===11){
      for(const d of [-1,1])poly(g,[d*23,-5,d*31,39,d*16,32,d*7,43,0,4],'#ec6141',ink,3)
      star(g,0,-10,39,'#ffc930',ink);star(g,0,-10,21,cream,loaf)
    }else if(id===12){
      g.rotate(-.63)
      for(const d of [-1,1])poly(g,[d*14,0,d*43,17,d*41,-17],'#44c1be',ink,4)
      oval(g,0,0,25,25,'#e9536e',ink,3);line(g,[-10,17,-1,-20],'#fff',8)
    }else if(id===13){
      box(g,-13,-42,26,39,12,null,ink,5)
      poly(g,[-21,-23,21,-23,24,-3,35,36,-35,36,-24,-3],'#378f93',ink,4)
      line(g,[-23,5,23,5],cream,3);heart(g,0,19,10,'#f7d574')
    }else if(id===14){
      plateArt(g,3,-7,-11,32)
      for(let d of [-1,1])line(g,[-d*31,d*21,d*37,d*21,d*21,d*6],'#e0603f',7)
    }else if(id===15){
      g.rotate(-.23)
      box(g,-39,-27,78,54,9,'#fff7ce',ink,4)
      line(g,[-35,-20,0,6,35,-20],loaf,4)
      heart(g,0,5,15,'#e65051')
      spark(g,29,-30,15,'#e88f20')
    }else if(id===16){
      oval(g,0,0,38,38,'#eda239',ink,4)
      oval(g,0,-3,32,31,'#ffd987',loaf,2)
      for(let j=0;j<6;j++)oval(g,22*Math.cos(j*1.04),-2+22*Math.sin(j*1.04),5,5,loaf)
      heart(g,0,-2,13,'#e45858')
    }else{
      box(g,-34,11,68,24,5,'#f77b45',ink,4)
      box(g,-10,-12,20,27,7,'#9a5030',ink,3)
      oval(g,0,-19,26,21,'#d96244',ink,4)
      star(g,0,-19,15,cream,loaf)
    }
    g.restore()
  }
  function bus(g,x,y,t){
    g.save();g.translate(x,y+Math.sin(t*4)*2)
    oval(g,0,16,60,11,'#57322c43')
    box(g,-49,-26,70,41,6,'#fad987',ink,3)
    box(g,15,-18,33,34,8,'#ed684b',ink,3)
    box(g,23,-13,18,13,5,'#b8f2f4',ink,2)
    box(g,-42,-20,46,23,3,'#f9f3df',ink,2)
    for(let j=0;j<6;j++)box(g,-49+j*11,-32,11,15,5,j%2?'#fffada':'#f55f48',ink,1.4)
    heart(g,-19,-6,8,'#e95b42')
    for(const d of [-30,29]){oval(g,d,16,10,10,ink);oval(g,d,16,5,5,'#fbd87c')}
    oval(g,48,6,4,5,'#ffe255',ink,1.4)
    g.restore()
  }
  function resultTitle(g,s,heading,t){
    const n=Number(s.album.at(-1))||0
    txt(g,heading,640,107,34,ink)
    for(let i=0;i<3;i++){
      const r=19+(i===1?4:0)+Math.sin(t*3+i)*1.3
      star(g,176+i*49,92,r,i<n?'#ffda35':'#d3a87c',i<n?'#a85721':'#a17759')
    }
    txt(g,'本日 +'+s.gain,225,133,22,'#913b2b')
  }
  function map(g,s,fx,t){
    const d=stage(s),j=d.place,next=days[s.day]
    resultTitle(g,s,d.name+' · 招牌点亮',t)
    box(g,116,149,1048,206,25,grad(g,149,206,'#a1e2f2','#fff7cb','#ffd69b'),'#cb7c44',3)
    g.save();g.beginPath();g.roundRect(118,151,1044,202,25);g.clip()
    for(let k=0;k<16;k++){
      const x=145+82*k
      oval(g,x,313,145,54+24*(k%3),k%2?'#a1c769':'#72b47f')
      if(k%3!==1)for(let m=0;m<3;m++)oval(g,x+23*m,177+k%3*9-8*(m%2),28,12,'#fffeec')
    }
    for(let k=0;k<2;k++)oval(g,473+k*395,371,281,83,k?'#f2cd7d':'#f5df9c')
    const points=tour.map((_,i)=>[183+i*130,246+(i%2?19:-6)])
    line(g,points.flat(),'#996444',17)
    line(g,points.flat(),'#ffeab6',12)
    line(g,points.slice(0,j+2).flat(),'#e98b45',8)
    for(let i=0;i<8;i++){
      const [x,y]=points[i],done=i<=j,on=i===j+1
      if(on){
        oval(g,x,y,42,42,'#ffcf52','#fffde0',4)
        for(let k=0;k<6;k++)spark(g,x+48*Math.sin(k*1.05+t),y+48*Math.cos(k*1.05+t),7,'#fffdd8')
      }
      oval(g,x,y,33,33,done?'#ffedb1':on?'#fffbea':'#e6ddc5',marks[i],3.4)
      g.save();if(!done&&!on)g.globalAlpha=.7
      plateArt(g,days[i*3].menu[0],x,y,27);g.restore()
      if(earned(s,i))awards.seal(g,i,x+23,y+16,20)
      else if(done)check(g,x+22,y+20,12)
      box(g,x-56,303,112,39,15,done?marks[i]:on?'#bc452f':'#775847')
      txt(g,tour[i][0],x,322,22,cream)
    }
    const pos=points[j]
    bus(g,pos[0]+34,188,t)
    g.restore()
    txt(g,tour[j][5],640,386,23,marks[j])
    txt(g,'下一站 · '+next.name+'    '+next.title,640,434,30,ink)
    txt(g,next.tip,640,479,23,'#935137')
    pauseButtons(g,s,fx,'前往下一站','存档收工')
  }
  function pauseButtons(g,s,fx,a,b){
    for(let k=0;k<2;k++){
      const x=k?843:437,me=s.vote[fx.seat]===k,friend=s.vote[1-fx.seat]===k
      chip(g,x-174,525,348,96,grad(g,525,96,...(k?['#bf7741','#874536']:['#46afa1','#13816d'])),me?'#ffdb59':ink)
      txt(g,k?b:a,x,555,29,cream)
      const note=s.pause==='retry'?k?'保留上次进度':'当天额外加时':
        k?'续档从下一家开店':'两人确认后启程'
      txt(g,me&&friend?'双厨已确认':me?'我已确认':friend?'同伴已确认':note,x,595,21,me||friend?'#ffe578':'#fff1d8')
    }
    const left=Math.max(0,Math.ceil((s.break-s.t)/30))
    const j=stage(s).place
    const prize=earned(s,j)?'收集到'+requests[j][3]+'章':'第 '+(j+1)+' 站'
    const reminder=s.readers?'同伴正在翻阅手账，倒计时已暂停 · '+bookTime(s)+' 秒':
      prize+'   ·   '+left+' 秒后启程，双方确认可存档收工'
    txt(g,s.pause==='retry'?'可从当天开店重试   ·   '+left+' 秒':reminder,640,652,22,'#864025')
  }
  function draft(g,s,fx,t){
    const local=fx.seat,d=stage(s),next=days[s.day],ready=s.vote.every(n=>n>=0)
    resultTitle(g,s,'第 '+s.day+' 天 · '+d.title,t)
    const heading=s.readers?'同伴正在翻阅手账，倒计时已暂停 · '+bookTime(s)+' 秒':ready?'两人的选择会一起生效，重复效果相加':'每人选一项，全队共享。每项最多叠四层'
    txt(g,heading,640,165,25,ready?'#0b7a61':'#914c30')
    for(let j=0;j<s.cards.length;j++){
      const x=cardX(s.cards.length,j),id=s.cards[j],lvl=s.perks[id]
      const [name,effect,tag]=boosts[id],tone=accent[id%accent.length]
      const me=s.vote[local]===j,friend=s.vote[1-local]===j
      chip(g,x-145,205,290,306,me?'#e0ffdc':'#fffdf1',me?'#16805e':friend?'#db8932':'#c78b51')
      box(g,x-125,219,77,35,15,tone)
      txt(g,tag,x-86,236,20,'#fff9e2')
      for(let v=0;v<4;v++)star(g,x+38+v*23,237,10.5,v<lvl?'#ffd655':v<lvl+Number(me)+Number(friend)?'#7de5ac':'#f2dbb2','#b57946')
      oval(g,x,307,61,53,'#ffecbb')
      badge(g,id,x,304,46)
      txt(g,name,x,388,29)
      txt(g,effect,x,430,23,'#94512e')
      const vote=me&&friend?'两人已选 · 加两层':me?'我已选':friend?'同伴已选':'点此选择'
      if(me||friend){
        for(const dir of [-1,1])spark(g,x+dir*91,302+dir*19,10+4*Math.sin(t*6+dir),'#ffba24')
        box(g,x-120,458,240,39,16,me?'#287e65':'#c57827')
      }
      txt(g,vote,x,477,21,me||friend?'#fffdee':'#ad6640')
    }
    const left=Math.ceil((s.break-s.t)/30)
    txt(g,'明日 · '+next.title+'     '+left+' 秒',640,554,28)
    txt(g,next.tip,640,599,23,'#954529')
    const task=requests[d.place]
    const footer=s.day===1?'新绝技 · 烈火加速，茶铃抢修。五秒内接连发动，小费翻倍。':
      !earned(s)&&d.part===0?'店长委托 · '+task[2]+'达成可得'+task[3]+'章，每人加 120 分。':
      '每日评星 · 达标一星，零离店再加一星，连送六单再加一星'
    txt(g,footer,640,644,21,'#a6592e')
  }
  function intro(g,s,fx,t){
    const d=stage(s),vip=d.vip
    txt(g,d.name+' · 贵宾到店',640,119,34)
    box(g,125,165,518,320,21,'#fffdf2','#d39157',3)
    journal.picture(g,fx,d.place,136,176,496,284,t)
    oval(g,204,420,70,70,'#ffcf73','#ab5a2e',4)
    if(d.pet===6)lion(g,204,426,54,t,true)
    else face(g,204,425,51,d.pet,1,t)
    for(let i=0;i<vip;i++){
      const x=456+(i-(vip-1)/2)*54
      star(g,x,461+Math.sin(t*3+i)*3,24,'#ffce37','#a75424')
    }
    txt(g,d.host+'的品鉴席',896,216,38,marks[d.place])
    txt(g,'依次送上 '+vip+' 道双人套餐',896,280,30)
    txt(g,'从第二道开始，两人各拿一份成品',896,344,25)
    txt(g,'按「互换」后，再把两份餐送上桌',896,390,25)
    txt(g,d.roam?'贵宾会换座位，认准头顶有餐牌的窗口':'餐牌标有「先」时，按顺序上菜',896,454,24,'#9b4b31')
    chip(g,347,531,586,79,'#914730','#f6ba63')
    txt(g,Math.ceil((s.intro-s.t)/30)+' 秒后开席 · 小费加成',640,570,29,'#fff7c9')
  }
  function honors(g,s,fx,t){
    const n=Array.from(s.album,Number).reduce((a,b)=>a+b,0)
    txt(g,'八站巡游 · 双厨庆功宴',640,109,36)
    star(g,151,108,27,'#ffce35','#b0542b')
    txt(g,n+' / 72',237,109,27,'#9d4527')
    box(g,122,160,1036,250,22,grad(g,160,250,'#633563','#bc5366','#f99e65'),'#984832',3)
    for(let k=0;k<80;k++){
      const x=(k*157%988)+146,y=183+(k*41+t*31)%179
      if(k%4===0)spark(g,x,y,7+4*Math.sin(t*4+k),'#fffad6')
      else box(g,x,y,5,12,2,['#b9ebda','#ffd847','#f37864'][k%3])
    }
    for(let i=0;i<7;i++){
      const x=[202,318,431,640,849,962,1078][i],y=244+Math.sin(t*2+i)*3
      if(i===3)lion(g,x,y+5,69,t,true)
      else face(g,x,y,58,i<3?i:i-1,1,t)
    }
    for(let i=0;i<2;i++){
      const x=548+i*184,y=314+Math.sin(t*4+i)*4
      face(g,x,y,67,i?0:1,1,t,true)
      g.save();g.translate(x,y);g.scale(1.08,1.08);cap(g,i);g.restore()
    }
    box(g,132,360,1016,43,20,'#f6a052','#753832',3)
    for(let i=0;i<8;i++){
      const x=i<4?184+90*i:827+90*(i-4)
      oval(g,x,369,44,14,cream,ink,2)
      plateArt(g,days[i*3].menu[i%4],x,347,36)
    }
    for(let j=0;j<8;j++)awards.seal(g,j,543+28*j,383,14,earned(s,j))
    txt(g,tour[7][5],640,448,25,'#973722')
    const score=s.points[0]+s.points[1]
    for(const [i,str] of ['合送 '+s.total+' 单','最高连送 '+s.best,'总分 '+score].entries()){
      const x=342+i*298
      box(g,x-134,484,268,60,23,'#944635')
      txt(g,str,x,515,26,'#fff5cd')
    }
    chip(g,423,564,434,84,grad(g,564,83,'#3da99e','#27836f'))
    const left=Math.max(0,Math.ceil((s.break-s.t)/30))
    const text=s.readers?'同伴在翻阅手账':s.vote[fx.seat]===0?'已确认':'完成巡游'
    txt(g,text+'   '+left+' 秒',640,606,28,cream)
  }
  function pause(g,s,fx,t){
    g.fillStyle='#341b28b5';g.fillRect(0,0,1280,720)
    chip(g,87,52,1106,629,grad(g,52,629,'#ffe7bd','#fff5dc','#ffe1aa'),'#7b3c2d')
    if(reading(s,fx.seat))return journal.draw(g,s,fx,t,badge)
    journal.button(g,s)
    if(s.pause==='honors')return honors(g,s,fx,t)
    if(s.pause==='pick')return draft(g,s,fx,t)
    if(s.pause==='map')return map(g,s,fx,t)
    if(s.pause==='retry'){
      txt(g,'今夜打烊 · '+stage(s).name,640,120,36)
      face(g,544,250,84,1,-1,t,true);face(g,736,250,84,0,-1,t,true)
      txt(g,'送达 '+s.today+' / '+stage(s).n+' 单',640,374,34)
      txt(g,'重试会回到今天开店前，保留先前升级，额外营业 '+Math.min(70,(s.attempt+1)*25)+' 秒。',640,448,24)
      pauseButtons(g,s,fx,'再试一次','结束营业')
      return
    }
    intro(g,s,fx,t)
  }
  return pause
}
