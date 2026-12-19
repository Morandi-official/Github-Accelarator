import {TAU,arenas,ammo,ROUND,SHIELD,MINE,HOLD,clamp,rand} from './rules.js'
import {team,ivory,navy,gold,rect,rim,grad,dot,arc,oval,poly,line,glow,spark,label,surface,glyph,mine,dome} from './art.js'
const {PI,sin,cos,min,max,ceil,floor}=Math
export const left=116,right=604,padY=870,shieldX=290,mineX=430,buttonY=891
export const card=n=>({x:24+344*(n%2),y:131+240*floor(n/2),w:328,h:220})
const hills=[
 ['#65cced','#eaffdf','#6dac6f','#417965','#8dcb65'],
 ['#ffae78','#ffde9a','#e89057','#b2593b','#ffbf69'],
 ['#213568','#6fd9d4','#4f78b8','#294d82','#ceeefa'],
 ['#29244a','#ed82ed','#774ab0','#492e71','#344268'],
 ['#512647','#eb795c','#913e43','#612c3a','#493041'],
 ['#35b5ed','#fff8c4','#3687af','#1e618b','#43cec9']
]
function cloud(g,x,y,k){
 g.save();g.translate(x,y);g.scale(k,k)
 g.beginPath();g.moveTo(-44,0)
 g.quadraticCurveTo(-39,-9,-25,-8);g.bezierCurveTo(-19,-32,13,-31,19,-11)
 g.quadraticCurveTo(33,-15,41,1);g.closePath();g.fillStyle='#fff8e8bd';g.fill()
 g.restore()
}
export function vista(g,id,w=328,h=153){
 const [a,b,mid,low,land]=hills[id]
 g.save();g.scale(w/328,h/153);g.beginPath();g.rect(0,0,328,153);g.clip()
 rect(g,0,0,328,153,grad(g,0,153,a,b,b))
 const sun=id===0?65:236
 glow(g,sun,59,62,'#fff7a883');dot(g,sun,59,27,id===3?'#fa90ff':'#fff6b6')
 if(id===2||id===3){
   for(let j=0;j<30;j++)dot(g,rand(id,33+j)*344,rand(id,87+j)*83,rand(id,j)+.36,ivory)
   if(id===2)for(let j=0;j<3;j++){
     g.fillStyle=grad(g,0,68,'#17eeff0a','#95ffe48c')
     g.beginPath();g.moveTo(-3,9+j*13);g.bezierCurveTo(88,93,199,-16,348,42+j*12)
     g.lineTo(348,0);g.lineTo(-3,0);g.fill()
   }
 }else if(id!==4){
   cloud(g,66,44,.77);cloud(g,283,32,.58);cloud(g,126,63,.35)
 }
 if(id===3){
   for(let j=0;j<21;j++){
     const x=18*j-12,u=rand(id,j)*62+21,n=j%2?'#5bcbfa':'#e388ef'
     rect(g,x,u,21,100,j%2?low:'#25264d')
     rect(g,x+3,u+3,14,2,n)
     for(let k=1;k<8;k++)rect(g,x+5,u+4+8*k,6,2,n+'b2')
     if(j%3===2)rect(g,x+12,u-9,2,10,n)
   }
 }else for(let j=-1;j<7;j++){
   const x=66*j+3,y=43+rand(id,j)*42
   if(id===1){
     poly(g,mid,x-48,122,x-31,y+24,x-23,y+17,x-19,y,x+23,y+2,x+28,y+36,x+48,118)
     poly(g,low,x-43,122,x-22,y+19,x-18,y,x-7,y,x-12,y+44,x+5,121)
     line(g,'#ffce86',4,x-15,y+9,x+20,y+11)
   }else if(id===0||id===5)oval(g,x,117,79,22+(114-y)*.4,j%2?mid:low)
   else{
     poly(g,mid,x-78,126,x-16,y+17,x,y,x+77,121)
     poly(g,low,x-51,122,x,y,x-2,y+22,x+20,122)
     if(id===2)poly(g,'#f4ffff',x-24,y+25,x,y,x+26,y+23,x+2,y+14,x-9,y+24,x-9,y+14)
   }
 }
 rect(g,0,109,328,49,land)
 if(id===0){
   oval(g,59,132,181,26,'#badb76');oval(g,298,139,154,37,'#60ae62')
   poly(g,'#fff8cc',136,120,147,60,171,60,183,117)
   poly(g,'#ccb68d',171,60,184,118,163,119,161,60)
   poly(g,'#b73c37',134,64,159,40,184,65)
   rect(g,151,101,13,17,'#833f37',5)
   g.save();g.translate(159,69);g.rotate(.53)
   for(let i=0;i<4;i++){
     line(g,'#80513d',4,0,0,0,-51)
     poly(g,'#fff9e6',0,-51,12,-49,6,-13,0,-17)
     g.rotate(PI/2)
   }
   dot(g,0,0,7,'#80513d');dot(g,0,0,4,'#ffdda6');g.restore()
   for(let j=0;j<45;j++)dot(g,rand(id,j)*357,108+rand(71,j)*36,2.5,j%2?'#fff3ce':'#fc8886')
 }else if(id===1){
   oval(g,63,130,179,22,'#ffcf82')
   for(const x of [63,236,254]){
     const y=x===63?104:118
     rect(g,x-6,y-37,13,42,'#397b60',6)
     rect(g,x-4,y-36,4,39,'#86ac5c',3)
     line(g,'#397b60',6,x-13,y-25,x-13,y-12,x-2,y-12,x+12,y-16,x+12,y-30)
   }
   for(let j=0;j<4;j++){
     const x=103+31*j,y=102+12*(j%2)
     rect(g,x-12,y-17,24,31,'#813232',5);oval(g,x,y-16,12,5,'#ffbd81')
     rect(g,x-10,y-14,20,21,'#ed5341',2);spark(g,x,y-4,10,'#ffeda7',7)
   }
 }else if(id===2){
   for(let j=0;j<14;j++){
     const x=j*27-7,y=117+7*sin(j*2),k=.6+.4*rand(id,j)
     g.save();g.translate(x,y);g.scale(k,k)
     rect(g,-3,-28,6,33,'#24294e')
     for(let l=0;l<3;l++){
       const a=23-4*l,b=-9-l*15
       poly(g,'#1c3c66',-a,b,0,b-36,a,b)
       poly(g,'#eeffff',-a,b-6,0,b-38,a,b-6,0,b-14)
     }
     g.restore()
   }
   oval(g,144,134,97,11,'#86c2eb')
   line(g,'#deffff',2,95,132,149,132,127,137,194,137)
 }else if(id===3){
   rect(g,63,100,206,27,'#181e3e')
   rect(g,67,104,196,4,'#49ecd7')
   for(const x of [119,208]){
     glow(g,x,77,61,'#d94efebe');dot(g,x,78,34,'#2b1c51')
     arc(g,x,78,35,'#e1a1ff',4);arc(g,x,78,29,'#83e7ff',3)
     for(let j=0;j<4;j++)arc(g,x,78,23-5*j,'#e1adff',2,.51,j*2.91)
     rect(g,x-27,109,54,8,'#171938',3)
   }
   for(let j=0;j<12;j++)rect(g,j*34-5,123,18,4,'#b689ff')
 }else if(id===4){
   poly(g,'#462840',37,119,105,77,134,44,180,42,215,85,272,119)
   poly(g,'#df4b31',106,81,134,44,180,42,207,80,174,58,165,87,143,57)
   line(g,'#ff972d',11,151,51,126,84,146,92,116,129,176,146)
   line(g,'#ffed8d',4,151,51,126,84,146,92,116,129,176,146)
   oval(g,155,44,24,7,'#fff486');glow(g,151,40,64,'#ff8b3bca')
   for(let j=0;j<25;j++)dot(g,110+rand(id,j)*100,rand(id,j+98)*43,1+rand(id,j)*2,'#ffcf63')
 }else{
   for(let j=0;j<21;j++)rect(g,rand(id,j)*352,rand(id,j+891)*45+109,24,2,'#b1fcf5b3')
   poly(g,'#284066',69,92,242,92,218,121,100,121)
   rect(g,94,75,44,18,'#f5964a',2);rect(g,142,75,44,18,'#43929a',2)
   rect(g,109,54,44,18,'#ea6656',2);rect(g,190,58,29,34,'#ecfbec')
   rect(g,183,55,43,5,'#5a788f');rect(g,195,64,20,8,'#2b526b')
   line(g,'#65554b',4,78,89,78,13,127,13)
   line(g,'#f9bf52',5,78,49,121,13)
   line(g,'#52434d',2,118,16,118,44)
 }
 g.restore()
}
function badge(g,x,y,i,own){
 rect(g,x,y,75,33,'#10263cef',11)
 dot(g,x+14,y+16,5,team[i].hot);label(g,i===own?'我':'对手',x+46,y+17,20)
}
export function selection(g,s,f){
 const i=f.seat,m=f.mem,other=s.vote[1-i]
 const mine=f.now-m.choice?.at<.39?m.choice.v:s.vote[i]
 rect(g,0,0,720,1000,grad(g,0,1000,'#274a5c','#182d41','#0d1e31'))
 for(let j=0;j<12;j++)line(g,'#98e9ff09',3,80*j,0,80*j-240,1000)
 label(g,'选择战场',30,43,39,ivory,'left','900')
 label(g,'双方各选一张，三场累计击破数决胜',31,94,24,'#afcede','left')
 rect(g,555,20,139,65,'#101f33',21)
 label(g,ceil(s.wait)+' 秒',624,54,31,gold)
 if(!m.cards)m.cards=[]
 for(let j=0;j<arenas.length;j++){
   const arena=arenas[j],{x,y,w,h}=card(j),pick=mine===j,match=other===j
   const color=pick?team[i].hot:match?team[1-i].hot:'#536e83'
   rect(g,x,y+6,w,h,'#071428',24)
   g.save()
   g.beginPath();g.roundRect(x,y,w,h,24);g.clip()
   rect(g,x,y,w,h,'#11263b')
   if(!m.cards[j]){
     const el=surface(g,w,153)
     if(el){vista(el.getContext('2d'),j);m.cards[j]=el}
   }
   if(m.cards[j])g.drawImage(m.cards[j],x,y)
   else{g.save();g.translate(x,y);vista(g,j);g.restore()}
   rect(g,x,y+101,w,115,grad(g,y+101,80,'#11263b00','#11263b'))
   label(g,arena.name,x+17,y+151,30,ivory,'left','900')
   label(g,arena.tag,x+18,y+191,22,arena.color,'left')
   rect(g,x+181,y+170,131,35,navy,11);glyph(g,arena.load,x+205,y+187,.65)
   label(g,ammo[arena.load].name,x+232,y+188,20,ammo[arena.load].color,'left')
   if(pick)badge(g,x+w-88,y+13,i,i)
   if(match)badge(g,x+w-(pick?170:88),y+13,1-i,i)
   g.restore()
   rim(g,x+1,y+1,w-2,h-2,23,color,pick||match?4:2)
 }
 rect(g,24,866,672,109,'#223b52',22)
 label(g,mine<0?'点一张卡片投票':other<0?'已选「'+arenas[mine].name+'」 · 等待对手':'双方已选好，准备出发',360,901,26,team[i].hot)
 label(g,'每场 54 秒。双方选中的地图都会出现。',360,943,23,'#c3d8e6')
}
function top(g,s,i){
 const left=ceil(max(0,ROUND-s.clock)),id=s.id
 for(let j=0;j<2;j++){
   const x=j?477:24,k=j?1-i:i,p=s.p[k],c=team[k]
   rect(g,x,11,218,60,'#0e2034',18)
   rect(g,x+5,16,70,50,c.dark,14)
   label(g,j?'对手':'我',x+40,42,23)
   spark(g,x+95,33,12,gold);label(g,String(p.k),x+119,34,28,ivory,'left','900')
   label(g,'伤害 '+p.dmg,x+88,57,20,c.light,'left')
 }
 label(g,'第 '+(s.stage+1)+' 场  ·  '+arenas[id].name,360,21,21,arenas[id].color)
 label(g,'0:'+String(left).padStart(2,'0'),360,55,36,left<10?'#ffaf7e':ivory,'center','900')
}
function stick(g,f,p,x,j){
 const m=f.mem,c=team[f.seat],on=(j?m.right:m.left)!=null
 const col=j?'#ffbf65':c.hot
 dot(g,x,padY+6,83,'#09192b')
 dot(g,x,padY,82,grad(g,padY-82,164,'#4d6b81','#25394d'))
 arc(g,x,padY,81,'#94adc07d',2)
 dot(g,x,padY,69,'#112739')
 arc(g,x,padY,69,'#5a7990',4)
 if(j)arc(g,x,padY,69,col,5,clamp(1-p.cd/p.reload,0,1))
 else for(let u=0;u<4;u++){
   g.save();g.translate(x,padY);g.rotate(u*PI/2)
   line(g,'#a0b9c9',4,-9,-56,0,-63,9,-56);g.restore()
 }
 const dx=on?(j?m.ax:m.mx):0,dy=on?(j?m.ay:m.my):0
 const tx=x+dx*37,ty=padY+dy*37+(on?4:0)
 dot(g,tx,ty+4,48,'#0c1f30');dot(g,tx,ty,47,j?'#ad4d30':c.base)
 dot(g,tx,ty-4,45,j?grad(g,ty-49,90,'#ffda88','#ff884a'):grad(g,ty-49,90,c.light,c.main))
 arc(g,tx,ty-4,42,'#ffffff79',3,.4,-2.84)
 if(j){
   arc(g,tx,ty-4,18,'#833429',5);dot(g,tx,ty-4,5,'#833429')
   for(let u=0;u<4;u++){
     const a=u*PI/2
     line(g,'#833429',4,tx+cos(a)*14,ty-4+sin(a)*14,tx+cos(a)*29,ty-4+sin(a)*29)
   }
 }else{
   dot(g,tx,ty-4,20,'#ffffff35');arc(g,tx,ty-4,21,c.base,3)
   dot(g,tx-6,ty-11,5,'#ffffffaa')
 }
 label(g,j?on?'拖动瞄准':'按住开火':'拖动移动',x,974,23)
}
function skill(g,f,p,j){
 const x=j?mineX:shieldX,y=buttonY,c=j?'#ffb66d':'#6ce8ff'
 const wait=max(j?p.gadget:p.skill,p.ghost),active=!j&&p.shield>0
 const rate=active?p.shield/1.68:1-wait/(j?MINE:SHIELD)
 dot(g,x,y+4,56,'#091b29')
 dot(g,x,y,55,grad(g,y-54,108,wait&&!active?'#42576a':j?'#b7684a':'#4c9ecc','#21324c'))
 arc(g,x,y,52,'#7590a2',2)
 arc(g,x,y,51,c,4,clamp(rate,0,1))
 if(wait&&!active)label(g,ceil(wait)+'s',x,y,30,'#c6dbea')
 else if(j)mine(g,x,y,'#ffda72',f.reduceMotion?0:f.now,1.29)
 else dome(g,x,y,1.12,'#83d7ef')
 label(g,j?'布雷':active?'反弹中':'反弹盾',x,970,22,c)
}
function ready(g,s,i){
 const id=s.id,c=arenas[id],x=96,y=259
 rect(g,27,96,666,666,'#05102258',10)
 if(s.stage){
   rect(g,149,y-67,422,53,'#0e2034f4',19)
   const [us,them]=[s.last[i],s.last[1-i]]
   label(g,'上场击破',177,y-40,24,ivory,'left')
   label(g,'我 '+us,351,y-40,26,team[i].hot)
   label(g,'对手 '+them,486,y-40,26,team[1-i].hot)
 }
 rect(g,x,y+7,528,342,'#0a142c8a',25)
 g.save();g.beginPath();g.roundRect(x,y,528,342,25);g.clip()
 rect(g,x,y,528,342,navy)
 g.save();g.translate(x,y);vista(g,id,528,195);g.restore()
 rect(g,x,y+70,528,150,grad(g,y+70,148,'#10243700','#102437'))
 label(g,c.name,x+32,y+156,41,ivory,'left','900')
 label(g,c.tag,x+233,y+160,25,c.color,'left')
 label(g,c.tip,360,y+218,25,ivory)
 rect(g,135,y+257,450,58,'#28445c',19)
 label(g,'第 '+(s.stage+1)+' 场   ·   '+ceil(s.wait)+' 秒后开战',360,y+286,26,gold)
 g.restore();rim(g,x,y,528,342,25,c.color,3)
}
export function hud(g,s,f,p){
 const i=f.seat,m=f.mem
 top(g,s,i)
 stick(g,f,p,left,0);stick(g,f,p,right,1)
 skill(g,f,p,0);skill(g,f,p,1)
 rect(g,218,783,284,43,'#0d1d31',14)
 if(m.callUntil>f.now)label(g,m.call,360,805,21,gold)
 else{
   const a=ammo[p.weapon]
   glyph(g,p.weapon,247,806,.74)
   label(g,p.weapon?a.name+' ×'+p.stock+'  '+a.tip:
     s.phase==='ready'?'碰弹药箱自动装填':'标准弹  ·  碰壁反弹',272,805,21,a.color,'left')
 }
 if(s.phase==='ready')ready(g,s,i)
}
