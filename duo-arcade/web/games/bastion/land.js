import {board,path} from './roads.js'
import {TAU,paint,oval,box,poly,grad,glow,diamond,star,line,evergreen,bush,mushroom,gem,at,art} from './paint.js'

function woodland(g){
  const {point:path,end}=board({stage:0})
  g.lineJoin='round';g.lineCap='round'
  let seed=1801
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  g.fillStyle=grad(g,60,740,'#3d9875','#8cc768','#7fc771','#3d986e')
  g.fillRect(0,0,720,800)
  for(let j=0;j<126;j++){
    let x=720*rng(),y=800*rng()
    oval(g,x,y,20+40*rng(),10+21*rng(),j%3?'#ffe28319':'#0a614a19')
  }
  for(let j=0;j<620;j++){
    const x=720*rng(),y=800*rng(),r=2+5*rng()
    if(j%8)poly(g,[x-r,y-r,x,y-2,x+r*.65,y-r*1.3,x+r*.45,y,x,y+1],j%2?'#186c4d59':'#ffffab73')
    else for(let k=0;k<3;k++)oval(g,x+rng()*17,y+rng()*12,r*.42,r*.42,k?'#ffe68d':'#fffdd6')
  }
  // Cut stone road edges, sandstone grains and travellers' chevrons.
  for(const [col,width,dy] of [['#17504447',105,5],['#85552d',90,5],['#dab06f',93,-1],['#af693d',84,1],['#df965b',81,3],['#f1c37a',73,4],['#f9ce85',64,5]]){
    g.beginPath()
    for(let d=-40;d<=end;d+=6){const [x,y]=path(d);g.lineTo(x,y+dy)}
    paint(g,null,col,width)
  }
  for(let d=0;d<end;d+=18){
    let [x,y]=path(d),[b,c]=path(d+1)
    g.save();g.translate(x,y);g.rotate(Math.atan2(c-y,b-x))
    for(const m of [-1,1]){
      const y=m*42+rng()*3
      if(rng()>.38){
        box(g,-9,y-3,17,7,3,'#a37247')
        box(g,-9,y-5,17,7,3,rng()>.6?'#e0c488':'#d2b17f')
        box(g,-5,y-5,8,2,1,'#f8dd99')
      }
    }
    for(let i=0;i<6;i++){
      const x=rng()*19,y=rng()*63-28
      oval(g,x,y,1+4*rng(),1+2*rng(),i%2?'#c87c4e4d':'#fff4ae99')
    }
    if(d%162===90)line(g,[-5,-10,5,0,-5,10],'#bb784967',6)
    g.restore()
  }
  for(let j=0;j<2;j++)for(let x=-22;x<760;x+=48+rng()*21){
    evergreen(g,x,111+j*45+rng()*14,.65+rng()*.68,j)
    if(j)bush(g,x+25,161+rng()*9,.6+rng()*.3,j)
  }
  for(let y=340;y<830;y+=47){
    for(const x of [654+rng()*60,710+rng()*34]){
      evergreen(g,x,y,.77+.5*rng(),y%3)
      bush(g,x+19,y,.8,1)
    }
    evergreen(g,y<478?22+rng()*47:rng()*23,y,.75+.59*rng(),y%2)
    bush(g,23+rng()*32,y+15,.8,y%3)
  }
  for(let x=7;x<720;x+=47){
    const y=790+rng()*37
    if(x<210||x>485)evergreen(g,x,y,.74+rng()*.35,x%2)
    bush(g,x,y-17,1.5,x%3)
  }
  for(const [x,y,size] of [[108,385,1],[60,468,.7],[645,525,1.4],[588,130,.95],[171,713,1.2],[402,151,1],[590,584,.9],[111,662,.8],[576,395,.9],[272,368,.8],[267,491,.68],[461,575,.76]]){
    bush(g,x-14,y+3,size,0)
    mushroom(g,x,y,size);mushroom(g,x+13,y+7,size*.66)
  }
}

const {sin,cos,PI,atan2,hypot}=Math
const stone='#342c4b',gold='#ffce79',cream='#fff8d9'
export const paintSets=[
  ['#225d55','#9abb58','#296745','#f7e39c','#ffa567','#ffe88c','#f6ca71','#387cb1'],
  ['#124b77','#2acabc','#0f7289','#463140','#ca8045','#ffde85','#df9954','#149d9f'],
  ['#a5483e','#e88c4b','#9a3942','#773532','#d46840','#ffde9b','#f1ad65','#ed6a33'],
  ['#305890','#afe8fa','#4976ae','#31447b','#6da8d0','#edfaff','#90d8fc','#6964be'],
  ['#10224b','#276863','#132e50','#2c245e','#709799','#dde1ab','#8fb79f','#ad5fca'],
  ['#482743','#a24236','#422238','#3c2c46','#c68960','#d5ae88','#a17972','#d23b35'],
  ['#477cc8','#86d9eb','#8079bf','#73555d','#db9e63','#fff9dc','#f1d59e','#477ce9'],
  ['#211d4c','#482e71','#1c1e4c','#271947','#a35ecc','#c6adf6','#8c7bc8','#8f4ace']
]
function coral(g,x,y,k,pink){
  at(g,x,y,k)
  oval(g,3,0,40,13,'#15487359')
  const limb='M-6 0L-3 -36Q3 -46 -2 -65M-3 -32Q-24 -28 -25 -48M-17 -35L-16 -60M-4 -15Q22 -16 23 -40M20 -27Q36 -28 37 -40M-4 -41Q10 -45 10 -54'
  art(g,limb,null,pink?'#8e4169':'#285882',13)
  art(g,limb,null,grad(g,-65,62,pink?'#ffb98d':'#8effed',pink?'#f34f72':'#399dc7'),8)
  for(const [u,v] of [[-2,-65],[-25,-48],[-16,-60],[23,-40],[37,-40],[10,-54]])oval(g,u-1,v-1,2.7,2.2,cream)
  for(let j=0;j<5;j++)oval(g,-21+j*9,0,11,8,j%2?'#db9d83':'#b67c82','#725478',1.7)
  g.restore()
}
function shell(g,x,y,k,rot){
  at(g,x,y,k,rot)
  art(g,'M-8 2Q-28 -14 -17 -25L-10 -26Q0 -42 11 -27Q33 -20 8 2Z',grad(g,-31,33,'#fffad8','#fc979f'),'#924b6a',2)
  for(let j=-2;j<=2;j++)line(g,[j*2,-2,j*7,-23+Math.abs(j)*2],'#d37880',1.6)
  oval(g,-2,-7,7,7,'#def5ff','#8a6a8a',1.6);oval(g,-4,-10,3,2,'white')
  g.restore()
}
function cactus(g,x,y,k){
  at(g,x,y,k)
  oval(g,4,2,33,11,'#65253558')
  const branch='M0 0V-61M0 -20Q-27 -19 -24 -39M0 -32Q24 -29 23 -52'
  for(const [c,w] of [['#552e3c',25],['#287463',20],['#65a95c',13],['#aed55d',4]])art(g,branch,null,c,w)
  for(let j=0;j<6;j++){
    const y=-12-j*9,x=j%2?3:-5
    line(g,[x-3,y-4,x,y,x+4,y-4],cream,1.7)
  }
  for(let j=-1;j<=1;j++)oval(g,j*5,-72-j%2*3,5,8,'#fc4f5e','#942745',1,j*.84)
  oval(g,0,-69,5,4,gold)
  g.restore()
}
function mesa(g,x,y,k){
  at(g,x,y,k)
  oval(g,4,5,59,16,'#682e3f64')
  art(g,'M-54 -5L-33 -23 -28 -47 -16 -59 17 -62 31 -39 36 -25 49 -19 56 -1 11 9 -29 5Z',
      grad(g,-52,49,'#ec9d4d','#a14139'),'#753036',3)
  art(g,'M-32 -24L-27 -45 -14 -55 -23 -23 -36 -9 -38 3 -48 -3Z','#f69244')
  art(g,'M-14 -58L18 -62 26 -53 20 -48 -16 -44 -29 -48Z','#ffbc62')
  art(g,'M17 -61L32 -38 36 -24 49 -19 55 -2 8 6 15 -16 24 -21 18 -29 11 -45 22 -49Z','#8f3433')
  line(g,[-40,-17,-15,-11,21,-15,39,-22],'#e67637',5)
  line(g,[-24,-32,-7,-29,15,-32],'#f6a355',4)
  g.restore()
}
function icePine(g,x,y,k){
  at(g,x,y,k)
  oval(g,0,2,43,12,'#112c5e44')
  box(g,-7,-21,14,24,4,'#795468','#433e62',2.5)
  for(let j=0;j<3;j++){
    at(g,0,-11-25*j,1-j*.16)
    art(g,'M-42 0Q-18 -21 0 -66Q20 -21 42 0Q39 8 26 4L20 9 0 4 -33 8Z',grad(g,-42,49,'#47aaa8','#27537f'),'#1e4474',3.2)
    art(g,'M-42 -2Q-15 -27 0 -66Q16 -24 41 0L26 -7Q17 -3 11 -11L1 -6Q-13 -5 -15 -15Q-34 -4 -42 -2Z',grad(g,-45,41,'#fffdfa','#acd8fb'),'#6ab1d1',1.45)
    art(g,'M-23 -22Q-6 -49 0 -66L-4 -35Z','#fff')
    g.restore()
  }
  g.restore()
}
function spore(g,x,y,k,pink){
  at(g,x,y,k)
  oval(g,2,-1,41,12,'#0b102976')
  glow(g,0,-49,72,pink?'#ff86c187':'#45ffed8e')
  art(g,'M-22 0Q-6 -21 -17 -46H14Q5 -24 19 -1Q0 6 -22 0Z',grad(g,-44,46,'#fdceff','#4a7489'),stone,3)
  oval(g,0,-37,41,12,'#77508c',stone,3)
  for(let i=-3;i<=3;i++)line(g,[0,-42,i*11,-30-i*i*.76],pink?'#ffa8b6':'#83fef6',2)
  art(g,'M-43 -38Q-23 -102 26 -69Q36 -61 43 -38Q0 -26 -43 -38Z',
     grad(g,-77,47,pink?'#ff8ec1':'#6fffea',pink?'#a23196':'#386cbb','#482a76'),stone,3.2)
  art(g,'M-42 -38Q0 -26 42 -38',null,pink?'#ffc6c4':'#6fffee',3)
  for(let j=-2;j<=2;j++)oval(g,j*14,-49-(j%2?9:1),5,4,pink?'#ffbaf2':'#95fff9')
  oval(g,-11,-69,10,4,'#ffffffa1',null,0,-.41);g.restore()
}
function forge(g,x,y,k){
  at(g,x,y,k)
  oval(g,4,-2,38,15,'#2912228a')
  glow(g,0,-35,62,'#fd452569')
  art(g,'M-30 0L-22 -44 -30 -56V-70H30V-56L22 -44 30 0Z',grad(g,-65,65,'#9d6860','#452c41'),stone,4)
  oval(g,0,-69,30,12,'#ff8238','#522840',4)
  oval(g,0,-68,20,7,'#fff16d')
  line(g,[-21,-45,0,-42,21,-45],'#eb9364',5)
  for(let j=-1;j<=1;j++)box(g,j*13-4,-34,8,26,3,grad(g,-34,25,'#ffab34','#ff4222'),'#412141',2)
  for(let j=-1;j<=1;j++)diamond(g,j*17,-68-(j+1)*9,5,gold)
  g.restore()
}
function cloud(g,x,y,k){
  at(g,x,y,k)
  for(let j=0;j<2;j++){
    g.translate(0,-7)
    const p='M-84 3Q-78 -10 -59 -12Q-52 -36 -33 -29Q-16 -64 13 -48Q32 -47 38 -26Q61 -36 69 -13Q87 -14 91 3Q5 12 -84 3Z'
    art(g,p,j?grad(g,-53,64,'#fffde9','#dbecfc','#a7ccfc'):'#638cd36e')
  }
  g.restore()
}
function skyRock(g,x,y,k){
  at(g,x,y,k)
  art(g,'M-51 -6L-37 31 -22 37 -14 56 1 68 20 37 34 33 47 -10Z',grad(g,-9,73,'#495788','#8798cd'),'#3d4b86',2)
  art(g,'M-42 2L-39 25 -25 30 -17 41 -13 3 0 21 4 64 23 29 8 4Z','#9ca4d6')
  oval(g,0,-9,50,17,'#367865','#384f65',3);oval(g,0,-15,50,15,'#91d672','#708f5f',2)
  box(g,-14,-66,28,49,4,'#fff1bd','#644264',2.5)
  box(g,-5,-44,10,23,4,'#4a6585')
  poly(g,[-21,-56,0,-102,21,-56],grad(g,-96,41,'#ffe386','#d87341'),'#844e54',3)
  line(g,[-21,-57,21,-57],'#ffeaa4',5);diamond(g,0,-101,8,cream,'#bb6960',2)
  g.restore()
}
function shard(g,x,y,k,n){
  at(g,x,y,k)
  oval(g,2,1,36,10,'#201a4e7d')
  const c=n===7?'#d678ff':'#8be2ff'
  glow(g,1,-38,68,c+'55')
  for(const d of [-1,1,0]){
    at(g,d*10,0,d?.56:1,d*.59)
    art(g,'M-14 -9L-15 -55 1 -88 15 -53 12 -9 4 -1Z',grad(g,-78,75,c,'#6d55c5','#382759'),'#372057',2.4)
    art(g,'M-15 -55L1 -88 -5 -53 -6 -13Z','#fbecff')
    art(g,'M-5 -53L15 -53 12 -9 -6 -13Z','#331b697d')
    line(g,[-5,-53,-6,-13],c,2.2);g.restore()
  }
  g.restore()
}
function environment(g,stage,r){
  const colors=paintSets[stage]
  g.fillStyle=grad(g,75,710,...colors.slice(0,3));g.fillRect(0,0,720,800)
  if(stage===1){
    for(let j=0;j<136;j++){
      const x=r()*748-14,y=r()*830,size=r()*64
      oval(g,x,y,size,size*.38,j%3?'#0a67804b':'#84fff72a')
      line(g,[x-size*.61,y,x-size*.11,y-2,x+size*.58,y+1],'#87ffff6a',1+r()*2)
    }
    for(let j=0;j<23;j++)shell(g,r()*740,r()*790,.47+.52*r(),r()*3)
  }else if(stage===2){
    for(let j=0;j<36;j++){
      const x=r()*920-120,y=60+r()*804
      at(g,x,y,.44+r()*.71,r()*.57-.31)
      art(g,'M-143 13Q-34 -47 106 -20Q-21 -27 -106 24Z','#ffd67e46')
      art(g,'M-117 32Q-27 -23 69 -18Q-15 -12 -91 41Z','#74264034')
      g.restore()
    }
  }else if(stage===3){
    for(let j=0;j<78;j++){
      const x=r()*740,y=r()*818
      oval(g,x,y,10+88*r(),8+26*r(),j%2?'#fcffff32':'#347fc034',null,0,r()*.3)
    }
    for(let j=0;j<5;j++){
      at(g,j*191,65,.97)
      art(g,'M-87 77L-33 -14 16 52 42 8 99 83Z','#1b609f')
      art(g,'M-68 45L-33 -14 0 33 -29 23 -36 36 -42 26Z',cream);g.restore()
    }
  }else if(stage===4){
    for(let j=0;j<75;j++){
      const x=r()*730,y=r()*790
      at(g,x,y,.25+r()*.73,r()*TAU)
      for(let i=0;i<6;i++){
        g.rotate(TAU/6)
        art(g,'M0 -2Q-24 -19 0 -46Q21 -23 0 -2Z',j%2?'#1783788a':'#22245f68')
        line(g,[0,-4,0,-36],'#61ddad53',2)
      }
      g.restore()
    }
  }else if(stage===5){
    for(let i=0;i<12;i++){
      let x=r()*720,y=-70
      const linePts=[x,y]
      for(let j=0;j<13;j++)linePts.push(x+=(r()-.51)*221,y+=74)
      for(const [c,w] of [['#4f2138',41],['#ea441e',32],['#ff8336',15],['#ffcc5b',5]])line(g,linePts,c,w)
    }
    for(let j=0;j<74;j++){
      at(g,r()*730,r()*820,.28+r()*.97,r()*.3)
      art(g,'M-45 -6L-27 -24 7 -33 37 -23 49 1 23 17 -27 8Z','#522639','#3a2234',3.2)
      art(g,'M-41 -9L-25 -24 6 -30 37 -23 42 -11 16 2 -26 -1Z','#79525b');g.restore()
    }
  }else if(stage===6){
    for(let j=0;j<34;j++)cloud(g,740*r(),60+r()*787,.68+r()*1.24)
  }else{
    for(let j=0;j<23;j++)glow(g,r()*738,r()*814,70+r()*213,j%2?'#cd45ff3c':'#3890f847')
    glow(g,366,356,304,'#d482fd53')
    art(g,'M244 386A142 142 0 0 1 471 215A123 123 0 1 0 244 386','#fff3c984')
    for(let j=0;j<135;j++)star(g,r()*724,r()*833,1+4.8*r(),j%2?'#f9e6fbcd':'#a7ccfecd')
  }
  for(let j=0;j<240;j++){
    const x=r()*737,y=r()*792,d=1+r()*4
    oval(g,x,y,d,j%3?d*.48:d,j%2?'#fff7c93f':'#28224134')
  }
  const prop=(x,y,k,j)=>{
    if(stage===1)coral(g,x,y,k,j%2)
    if(stage===2)(j%2?cactus:mesa)(g,x,y,k)
    if(stage===3)(j%3?icePine:shard)(g,x,y,k,stage)
    if(stage===4)spore(g,x,y,k,j%2)
    if(stage===5)forge(g,x,y,k)
    if(stage===6)skyRock(g,x,y,k)
    if(stage===7)shard(g,x,y,k,stage)
  }
  for(let j=0;j<22;j++)prop(r()*735,50+r()*748,.26+r()*.51,j)
  for(let j=0;j<10;j++)for(const y of [160,792])prop(j*83+r()*33-42,y,.66+r()*.51,j)
  for(let j=0;j<6;j++)for(const x of [18,709])prop(x,262+j*87+r()*25,.61+r()*.62,j)
}


function causeway(g,s,r){
  const {point,end}=board(s),stage=s.stage
  const [,,,rim,outer,lite,paver]=paintSets[stage]
  const timber=stage===1,iron=stage===5,sky=stage===6,moon=stage===7
  const chunk=(lo,hi)=>{
    for(const [color,w,d] of [['#13283e44',106,11],[rim,99,6],[outer,93,3],[lite,92,-2],[rim,78,-2],[paver,74,0],[lite+'66',67,-3]]){
      g.beginPath()
      for(let d0=lo;d0<=hi;d0+=4){const [x,y]=point(d0);g.lineTo(x,y+d)}
      paint(g,null,color,w)
    }
    const step=timber?22:iron?40:moon?44:31
    for(let d=lo;d<hi-3;d+=step){
      const [x,y]=point(d),[X,Y]=point(d+1)
      at(g,x,y,1,atan2(Y-y,X-x))
      if(timber||iron){
        box(g,-step*.47,-37,step*.94,74,3,grad(g,-39,82,paver,lite,paver),rim,2)
        for(let j=0;j<4;j++){
          const y=-28+r()*49,x=(r()-.5)*step*.51
          line(g,[x,y,x+1.3,y+r()*17],timber?'#70412560':'#28244256',1.54)
        }
        if(iron)poly(g,[-11,-25,3,-25,12,-14,12,-3,0,-5,-7,-11],'#ffefb82c')
      }else{
        if(stage===3||sky||moon){
          line(g,[0,-36,0,35],rim+'45',2.7)
          line(g,[2,-35,2,34],lite+'8e',2)
          if(stage===3)line(g,[-14,32,3,8,9,6],lite+'99',1.4)
        }
        for(let j=0;j<6;j++){
          const x=r()*28-14,y=r()*59-28
          oval(g,x,y,r()*3+1,r()*2+.68,j%3?lite+'90':rim+'44')
        }
      }
      for(const t of [-1,1]){
        box(g,-step*.48,t*42-4,step*.96,8,3,outer,rim,1)
        line(g,[3-step*.46,t*42-3,step*.48-1,t*42-3],lite,2.8)
        if((timber||iron||sky)&&d%(step*3)===0){
          oval(g,0,t*43,8,7,outer,rim,2)
          oval(g,-1,t*43-2,4,3,lite)
        }
      }
      if((d-lo)%(step*5)===0){
        line(g,[-7,-12,5,0,-7,12],rim+'6d',6)
        line(g,[-7,-14,5,-2,-7,10],lite+'bd',2)
      }
      g.restore()
    }
  }
  chunk(0,end)
  if(moon)chunk(end*.61,end*.87)
}
function portal(g,x,y,c){
  at(g,x,y)
  oval(g,0,3,51,15,'#210f445e')
  oval(g,0,-23,40,51,'#584065','#23162f',6)
  oval(g,0,-23,34,46,grad(g,-70,94,'#6b2f80','#2f1b53','#1e153b'),'#c1a3ff',4)
  glow(g,0,-21,76,'#aa36ffab')
  for(let j=0;j<8;j++){
    const a=j*TAU/8
    diamond(g,39*sin(a),-23+52*cos(a),9,c,'#62368c',3)
  }
  for(let j=0;j<3;j++)oval(g,0,-23,7+7*j,10+10*j,null,'#f4d9ff9f',3,.3)
  g.restore()
}
function keep(g,s){
  const [x,y]=board(s).keep
  const c=paintSets[s.stage][7]
  at(g,x,y,s.stage?.8:1)
  oval(g,0,10,90,25,'#16244061')
  for(const [dx,dy,h] of [[-52,8,62],[52,7,71],[0,18,95]]){
    const top=dy-h
    at(g,dx,top)
    box(g,-24,0,48,h,6,grad(g,0,h,'#8b6274','#edd7ac','#b68984'),'#44334c',4)
    art(g,'M-22 7L-7 7 -10 61 -21 61Z','#ffffff45')
    for(let j=0;j<3;j++)box(g,-19,17+j*17,14,6,3,'#fff3ca69')
    box(g,-6,14,12,27,6,'#582f50','#ffe7ae',2.4)
    line(g,[0,19,0,35],gold,2)
    box(g,-28,-6,56,15,6,'#ffcd75','#58364e',4)
    art(g,'M-35 -5Q-11 -33 0 -65Q11 -34 35 -5L0 0Z',grad(g,-64,67,'#caf5ff',c,'#382856'),'#2e3454',4)
    art(g,'M-22 -11L0 -57 -3 -12Z','#aeecfaac')
    art(g,'M-19 -26Q0 -19 19 -26',null,cream,2.4)
    diamond(g,0,-64,9,gold,'#5a4443',2)
    if(!dx){
      line(g,[0,-62,0,-94],'#5f385a',3)
      art(g,'M0 -94Q12 -103 35 -93L26 -86 34 -79Q15 -86 0 -78Z',c,stone,2)
      diamond(g,13,-90,5,cream)
    }
    g.restore()
  }
  box(g,-27,-32,54,54,23,'#3e3547','#efd9aa',6)
  glow(g,0,-36,78,'#9fffffe6')
  gem(g,0,-36,35,1);g.restore()
}
function renderMap(g,s){
  let seed=13541+s.stage*98491
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  g.lineJoin='round';g.lineCap='round'
  const stage=s.stage
  if(stage===0)woodland(g)
  else{environment(g,stage,random);causeway(g,s,random)}
  const [x,y]=board(s).port
  portal(g,stage?x:28,y,stage===7?'#ffd1e7':'#fab5ff')
  keep(g,s)
  const v=g.createRadialGradient(359,448,156,358,450,513)
  v.addColorStop(0,'#24244600');v.addColorStop(.72,'#11173810');v.addColorStop(1,'#07182882')
  g.fillStyle=v;g.fillRect(0,78,720,710)
}
export function backdrop(g,s,m,t,low){
  if(m.stage!==s.stage||m.mode!==s.mode){
    if(m.map){m.map.width=m.map.height=1;m.map=null}
    m.stage=s.stage;m.mode=s.mode;m.bursts=[];m.last=null;m.frame=null;m.inspect=null;m.note=null
    m.damage=-10;m.press=null;m.detail=null;m.hitList=[];m.waveDraft=-1;m.book=false;m.quickUntil=0
  }
  if(!m.map&&typeof document!=='undefined'){
    const el=document.createElement('canvas'),scale=low?1:1.5
    el.width=720*scale;el.height=800*scale
    const bg=el.getContext('2d')
    if(bg){bg.scale(scale,scale);renderMap(bg,s);m.map=el}
  }
  if(m.map)g.drawImage(m.map,0,0,720,800)
  else renderMap(g,s)
  const stage=s.stage,{keep:[x,y],port}=board(s)
  glow(g,x,y-33,44+5*sin(t*3),'#caffff8d')
  if(stage===7)glow(g,360,411,52,'#ac65ff55')
  for(let j=0;j<23;j++){
    const v=t*(1+(j%4)*.15),x=12+(j*197+44)%693+5*sin(v+j)
    const speed=stage===3?42:stage===1?17:stage===5?53:9
    const y=86+(j*277+v*speed%704)%704,r=3+1.54*cos(t*2+j)
    if(stage===1)oval(g,x,876-y,r+2,r+2,'#f9ffff24','#f3ffff8f',1.2)
    else if(stage===3)oval(g,x,y,r,r,'#ffffffcb')
    else if(stage===5)diamond(g,x,876-y,r,'#ffbd62')
    else star(g,x,y,r+1,stage===7?'#ffc5ff':'#fffdb6')
  }
  const px=stage?port[0]:28
  oval(g,px,port[1]-23,15+3*cos(t*3),31,null,'#ffddff8f',2,sin(t*2)*.42)
}

