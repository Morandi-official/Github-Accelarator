import {stage,days,tour,food,raw,boosts,requests} from './campaign.js'
import {bookTime,canRead,earned} from './engine.js'

const ink='#58362f',cream='#fff9df'
const colors=['#b34b39','#206f77','#466394','#aa5128','#2e764c','#9d3928','#bc456d','#6f345f']
const stars=str=>Array.from(str,Number).reduce((a,b)=>a+b,0)
const collected=(s,j)=>s.album.slice(3*j,3*j+3)
const tabs=[356,541,726]
function state(s,m){
  if(!m.folio||m.folio.day!==s.day)m.folio={day:s.day,area:stage(s).place,tab:0,part:stage(s).part}
  return m.folio
}
const start=a=>a.area*3
const last=(s,a)=>Math.min(2,s.day-start(a)-1)
const badgeX=i=>349+83*i
export function journalTouch(s,e,fx){
  const a=state(s,fx.mem),{x,y}=e
  const visited=stage(s).place
  fx.buzz(9);fx.sound('tap')
  if(a.zoom){a.zoom=false;return}
  if(y>=53&&y<=150){
    if(x>=878&&x<=1167)return {t:'book',day:s.day,k:0}
    const n=tabs.findIndex(c=>Math.abs(x-c)<93)
    if(n>=0){a.tab=n;a.page=0}
    return
  }
  if(y>=567&&y<=674){
    if(a.tab===2){a.page=x<640?0:1;return}
    const dest=x<297?a.area-1:x>984?a.area+1:
      Array.from({length:8},(_,i)=>i).find(i=>Math.abs(x-badgeX(i))<41)
    if(dest>=0&&dest<=visited&&a.area!==dest){a.area=dest;a.part=0}
    return
  }
  if(a.tab===1&&y>=149&&y<=242){
    const p=[473,730,987].findIndex(c=>Math.abs(x-c)<128)
    if(p>=0&&p<=last(s,a))a.part=p
  }
  if(a.tab===0&&x>=118&&x<=754&&y>171&&y<549)a.zoom=true
}
export function journalArt({paint,oval,line,poly,txt,box,star,spark,grad,chip,face,lion,plateArt,rawArt,
  heart,awards}){
  // Keep the current print only. Older devices can discard the decoded bitmap
  // when changing station. A vector scene also works with no image decoder.
  function print(fx,j){
    const m=fx.mem
    if(typeof Image==='undefined')return null
    if(m.kitchenPrint?.j!==j){
      const im=new Image()
      m.kitchenPrint={j,im}
      im.decoding='async'
      im.src='art/kitchen/'+j+'.webp'
    }
    const im=m.kitchenPrint.im
    return im.complete&&im.naturalWidth&&im.naturalHeight?im:null
  }
  function emblem(g,i,x,y,r,t){
    const pet=tour[i][2]
    if(pet===6)lion(g,x,y+4,r,t,true)
    else face(g,x,y,r,pet,1,t)
  }
  function fallback(g,j,x,y,w,h,t){
    g.save();g.translate(x,y);g.scale(w/640,h/360)
    const sky=['#72cbe5','#78d8ed','#addbea','#86d0d1','#90c5be','#ff9257','#8acca4','#734e91'][j]
    box(g,0,0,640,360,0,grad(g,0,320,sky,j===7?'#d55c62':'#fff7c2'))
    oval(g,510,84,50,50,j===5?'#ffe17b':'#fff5c9')
    for(let k=0;k<17;k++){
      const xx=(k*139)%740-45,yy=63+k%4*22
      if(j!==7){
        oval(g,xx,yy,37,13,'#fffcdfad')
        oval(g,xx-18,yy-8,19,13,'#fffcdfad')
      }else spark(g,xx,yy,9+5*Math.sin(t*3+k),'#fff1a9')
      const ground=['#6bb377','#56a7b5','#9ac8da','#deab54','#6aac87','#c86239','#ec8c98','#693852'][j]
      oval(g,xx,287,147,85+27*(k%3),ground)
    }
    for(let k=0;k<6;k++){
      const xx=75+112*k
      box(g,xx-42,195,88,92,3,'#fff5cd',ink,3)
      poly(g,[xx-55,201,xx-31,158,xx+33,158,xx+56,201],k%2?colors[j]:'#ec9656',ink,3)
      box(g,xx-27,216,54,42,7,'#f5b757',ink,3)
      line(g,[xx,216,xx,256],ink,3)
    }
    oval(g,318,362,444,119,'#ffc56b',ink,4)
    emblem(g,j,320,176,129,t)
    for(let k=0;k<4;k++){
      const xx=78+161*k
      oval(g,xx,308,74,24,'#fff6de',ink,3)
      plateArt(g,days[j*3].menu[k],xx,278,47)
    }
    g.restore()
  }
  function picture(g,fx,j,x,y,w,h,t){
    const im=print(fx,j)
    g.save();g.beginPath();g.roundRect(x,y,w,h,15);g.clip()
    if(im){
      const scale=Math.max(w/im.naturalWidth,h/im.naturalHeight)
      const sw=w/scale,sh=h/scale
      g.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,x,y,w,h)
    }else fallback(g,j,x,y,w,h,t)
    g.restore()
    box(g,x,y,w,h,15,null,'#9a5736',3)
  }
  function button(g,s,x=1007){
    if(!canRead(s))return
    chip(g,x-115,69,230,73,grad(g,69,73,'#b35538','#7a3b30'),'#ffbe6c')
    for(const d of [-1,1])poly(g,[x-65,92,x-65+22*d,88,x-65+22*d,118,x-65,122],cream,'#743c29',1.8)
    heart(g,x-65,105,9,'#ea6b49')
    txt(g,s.readers?'同伴在翻阅':'风味手账',x+29,106,25,cream)
  }
  function nav(g,s,a){
    if(a.tab===2){
      for(let k=0;k<2;k++){
        const x=423+k*434
        chip(g,x-203,580,406,70,a.page===k?'#2c8b78':'#986042','#773d29')
        txt(g,k?'绝技与接力':'跑堂与厨具',x,616,25,cream)
      }
      return
    }
    const visited=stage(s).place
    for(let k=0;k<2;k++){
      const x=k?1070:209,ok=k?a.area<visited:a.area>0
      chip(g,x-82,580,164,70,ok?'#258573':'#bb9b79',ok?'#66372d':'#a67d58')
      txt(g,k?'下一站':'上一站',x,616,25,cream)
    }
    line(g,[341,617,935,617],'#935735',12)
    for(let j=0;j<8;j++){
      const x=badgeX(j),on=j===a.area,available=j<=visited
      if(on)oval(g,x,617,40,40,'#ffcf36','#be6636',3)
      oval(g,x,617,33,33,available?'#fff7da':'#e4bd91',available?colors[j]:'#ae7c56',3)
      if(earned(s,j))awards.seal(g,j,x,617,34)
      else if(available)plateArt(g,days[3*j].menu[0],x,616,27)
      else txt(g,j+1,x,617,22,'#926040')
    }
  }
  function recipe(g,s,a){
    const j=a.area,tone=colors[j],d=days[start(a)+a.part]
    txt(g,d.name,232,199,28,tone)
    for(let k=0;k<3;k++){
      const x=473+257*k,ready=k<=last(s,a),active=k===a.part
      chip(g,x-118,163,236,69,active?tone:ready?'#fffcef':'#d8b38a',active?ink:'#cc9456')
      txt(g,ready?days[start(a)+k].title:'第 '+(start(a)+k+1)+' 天解锁',x,197,23,active?cream:ready?ink:'#825941')
    }
    for(let k=0;k<4;k++){
      const x=246+263*k,bit=1<<k,id=d.menu[k],warm=k<2
      chip(g,x-120,258,240,281,warm?'#fff6df':'#edfff2',warm?'#dc9251':'#63a69d')
      oval(g,x,342,88,56,warm?'#f9d598':'#b5e6d0')
      oval(g,x,362,89,42,cream,'#b6825a',2)
      plateArt(g,id,x,332,63)
      txt(g,food[id],x,422,28,warm?'#b04f2c':'#1d756e')
      rawArt(g,id,x-40,462,20)
      txt(g,raw[id],x+19,462,22,ink)
      const tools=[]
      if(d.rinse&bit)tools.push('冲洗')
      if(d.cut&bit)tools.push('切配')
      tools.push(warm?'下锅':'制作')
      if(d.turn&bit)tools.push('翻面')
      if(d.dress&bit)tools.push('装饰')
      txt(g,tools.join(' · '),x,506,tools.length>3?19:21,'#915030')
    }
  }
  function tools(g,s,a,badge){
    const n=s.perks.reduce((sum,v)=>sum+v,0)
    txt(g,'两人共享 '+n+' 次升级，每种效果最多叠加四层。星星代表已获得的层数。',640,182,23,'#97512f')
    for(let j=0;j<9;j++){
      const id=a.page*9+j,lvl=s.perks[id],x=123+j%3*349,y=214+Math.floor(j/3)*118
      const [title,effect]=boosts[id]
      box(g,x,y,335,105,16,lvl?'#fffdf1':'#ffebcc',lvl?'#48987f':'#d2a26d',3)
      oval(g,x+57,y+53,42,42,lvl?'#ebf0c5':'#f9dcb3')
      badge(g,id,x+57,y+53,31)
      txt(g,title,x+110,y+32,24,lvl?'#20735f':ink,'left')
      for(let v=0;v<4;v++)star(g,x+233+v*23,y+32,10,v<lvl?'#ffcb2b':'#f2d5ad','#b4784c')
      txt(g,effect,x+110,y+74,20,'#935336','left')
    }
  }
  function postcard(g,s,a,fx,t){
    const j=a.area,tone=colors[j],o=tour[j],marks=collected(s,j),done=marks.length===3
    const body=done?o[5]:o[4]
    box(g,119,166,641,380,21,'#fffdf2','#cf9064',3)
    picture(g,fx,j,134,181,611,350,t)
    box(g,592,479,142,43,15,'#4c2d29d6','#ffda8e',2)
    txt(g,'点图放大',663,501,21,cream)
    box(g,776,166,378,380,20,'#fff8e6','#d59958',3)
    txt(g,o[0],810,215,35,tone,'left')
    oval(g,1089,223,45,45,'#ffe0a4',tone,3)
    emblem(g,j,1089,223,34,t)
    txt(g,(done?'来自':'相遇')+' · '+o[1],810,264,22,'#91502c','left')
    let split=body.search(/[。！，]/u)+1
    if(split<1||split>14||body.length-split>14)split=Math.ceil(body.length/2)
    if(/[。！，]/u.test(body[split]))split++
    const lines=[body.slice(0,split),body.slice(split)]
    lines.forEach((str,i)=>txt(g,str,807,302+31*i,22,ink,'left'))
    const hasSeal=earned(s,j)
    const task=requests[j]
    box(g,789,360,350,57,19,hasSeal?tone:'#ffe5b2')
    awards.seal(g,j,815,388,24,hasSeal)
    if(hasSeal){
      txt(g,task[3]+'章 · 委托完成',983,388,24,cream)
    }else{
      txt(g,task[2],985,388,task[2].length>14?18:20,ink)
    }
    for(let k=0;k<3;k++){
      const x=848+117*k,r=+marks[k]||0
      txt(g,'第 '+(3*j+k+1)+' 天',x,438,20,'#975437')
      for(let b=0;b<3;b++)star(g,x+(b-1)*31,476,15,b<r?'#ffcf32':'#efd7b3','#b87244')
    }
    txt(g,done?'这一站已点亮  '+stars(marks)+' / 9 星':'本店还剩 '+(3-marks.length)+' 天',965,518,21,tone)
  }
  function draw(g,s,fx,t,badge){
    const a=state(s,fx.mem)
    if(a.zoom){
      picture(g,fx,a.area,99,63,1082,606,t)
      box(g,466,590,348,60,28,'#482226cd','#fff3c1',3)
      txt(g,'轻触画面返回 · '+bookTime(s)+' 秒',640,621,23,cream)
      return
    }
    txt(g,'手账',175,91,27,'#813d2b')
    txt(g,bookTime(s)+' 秒',175,124,20,'#965435')
    const available=new Set(days.slice(0,s.album.length).flatMap(d=>d.menu)).size
    const labels=['明信片 '+(stage(s).place+1)+'/8','菜谱 '+available+'/32','升级清单']
    tabs.forEach((x,j)=>{
      chip(g,x-86,69,172,72,j===a.tab?'#ae4930':'#ffefc7',j===a.tab?'#69362f':'#cb8b50')
      txt(g,labels[j],x,106,23,j===a.tab?cream:ink)
    })
    chip(g,898,69,232,72,'#288575','#544131')
    txt(g,'收起手账',1014,106,25,cream)
    if(a.tab===0)postcard(g,s,a,fx,t)
    if(a.tab===1)recipe(g,s,a)
    if(a.tab===2)tools(g,s,a,badge)
    nav(g,s,a)
  }
  return {picture,button,draw}
}
