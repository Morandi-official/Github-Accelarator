import {TAU} from './race.js'
const {sin,abs}=Math
export const paint=['#38f4e7','#ff6281']
export function grad(g,y,h,...colors){
 const c=g.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>c.addColorStop(i/(colors.length-1),v));return c
}
export function across(g,x,w,...colors){
 const c=g.createLinearGradient(x,0,x+w,0);colors.forEach((v,i)=>c.addColorStop(i/(colors.length-1),v));return c
}
export function rect(g,x,y,w,h,c,r=0){
 g.fillStyle=c
 if(!r)g.fillRect(x,y,w,h)
 else{g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
}
export function poly(g,c,...p){
 g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1])
 for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
 g.closePath();g.fill()
}
export function line(g,c,w,...p){
 g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(p[0],p[1])
 for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
 g.stroke()
}
export function dot(g,x,y,r,c){
 g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
}
export function ellipse(g,x,y,w,h,c){
 g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=c;g.fill()
}
export function text(g,t,x,y,size,c,align='center',style='bold'){
 g.font=style+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;g.fillText(t,x,y)
}
export function light(g,x,y,r,c){
 const a=g.createRadialGradient(x,y,0,x,y,r)
 a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00')
 dot(g,x,y,r,a)
}
export function bolt(g,x,y,k,c){
 g.save();g.translate(x,y);g.scale(k,k)
 poly(g,c,0,-20,15,-20,5,-4,16,-4,-9,23,-3,4,-16,4)
 g.restore()
}
export function flags(g,x,y,w=9,col='#fffdeb'){
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)
   if((i+j)%2===0)rect(g,x+i*w,y+j*w,w+.12,w+.12,col)
}
export function chip(g,x,y,w,h,fill,stroke='#ffffff54',clip=11){
 const v=[x+clip,y,x+w,y,x+w-clip,y+h,x,y+h]
 poly(g,fill,...v)
 if(stroke)line(g,stroke,1.7,...v,x+clip,y)
}
export function arrow(g,x,y,size,c,dir=1){
 g.save();g.translate(x,y);g.scale(size*dir,size)
 poly(g,c,-18,-24,-2,-24,20,0,-2,24,-18,24,3,0)
 g.restore()
}
export function item(g,kind,x,y,k,t){
 g.save();g.translate(x,y);g.scale(k,k)
 ellipse(g,0,0,kind==='cone'?57:74,10,'#13132b6c')
 if(kind==='cone'){
   rect(g,-50,-14,100,15,'#231735',5);rect(g,-47,-19,94,13,'#ff4d26',5)
   poly(g,'#cc2d17',-36,-17,-10,-101,10,-101,36,-17)
   poly(g,across(g,-32,64,'#f13a14','#ff9742','#ff4b15','#b92f11'),-33,-16,-10,-102,10,-102,33,-16)
   poly(g,'#fff5c6',-16,-79,16,-79,21,-62,-21,-62)
   poly(g,'#fff9ea',-23,-51,23,-51,28,-34,-28,-34)
   rect(g,-12,-105,24,9,'#ffd787',3)
   light(g,0,-100,44,'#ff7722b5')
 }else if(kind==='loop'){
   light(g,0,-73,131,'#25dfff69')
   g.lineWidth=23;g.strokeStyle='#152949';g.beginPath();g.arc(0,-63,112,TAU*.076,TAU*.424,true);g.stroke()
   g.strokeStyle='#63fff8';g.lineWidth=12;g.stroke()
   g.strokeStyle='#fff8c1';g.lineWidth=6;g.setLineDash([27,36]);g.lineDashOffset=t*71;g.stroke()
   g.translate(0,-90);g.rotate(-TAU/4)
   arrow(g,0,0,1.65,'#6ffff4');arrow(g,32,0,1.65,'#fef9ce')
 }else{
   rect(g,-42,-10,84,10,'#3cffee9c',6)
   g.translate(0,-69+sin(t*5+x*.03)*5);light(g,0,0,93,'#12fedead')
   poly(g,'#12607a',0,-55,48,-29,48,29,0,55,-48,29,-48,-29)
   poly(g,'#64fff2',0,-52,45,-26,45,26,0,52,-45,26,-45,-26)
   poly(g,'#087e95',0,-43,37,-21,37,21,0,43,-37,21,-37,-21)
   poly(g,'#19adbf',0,-41,36,-20,-36,19,-36,-20)
   bolt(g,0,-1,1.57,'#eefffb')
 }
 g.restore()
}
export function gate(g,x,y,k,finish=true){
 g.save();g.translate(x,y);g.scale(k,k)
 for(const s of [-1,1]){
   rect(g,473*s-19,-325,38,328,'#121929')
   rect(g,473*s-9,-274,18,266,paint[s===1?1:0])
   rect(g,473*s-41,-62,82,63,'#152139',7)
 }
 rect(g,-510,-346,1020,98,'#101932',12)
 rect(g,-490,-343,980,4,'#a7e9eb')
 for(let k=0;k<11;k++)flags(g,-484+k*88,-340,22)
 chip(g,-142,-350,284,109,'#1d2945','#fff9d4',26)
 text(g,finish?'终 点':'发 车',0,-296,58,'#fff7d8','center','italic 900')
 g.restore()
}
// Two distinct rear silhouettes. The cabin, quarters and mirror booms
// parallax separately around the back axle as the driver countersteers.
export function coupe(g,x,y,k,seat,yaw,boost,slide,hit,t,id=0,rank=1,kit=0){
 g.save();g.translate(x,y);g.scale(k,k)
 const coral=seat===1,main=coral?'#fa3453':'#11dacc',top=coral?'#ffc0a5':'#adfff7'
 const low=coral?'#ad153e':'#126490',mid=coral?'#f11b48':'#13a9bc',flank=coral?'#5d1633':'#164066'
 const asphalt='#111322',metal=grad(g,-42,53,'#a8aebd','#4f5d72','#101527')
 const reflection=['#f5a2ac','#a5ebff','#d56bef','#ffce85','#68efe6','#38d6fa'][id]
 const trim=rank===4?'#ffd677':coral?'#ffbecf':'#cdfbff'
 const lean=yaw*48,roof=coral?-137:-128,d=asp=>asp>0?1:-1
 g.rotate(.025*yaw)
 for(const s of [-1,1]){
   const ax=s*94
   rect(g,ax-20,-50,40,65,'#101020',7)
   rect(g,ax-17,-40,34,49,across(g,ax-17,34,'#171620','#3f4050','#0c1022'),7)
   if(d(yaw)===s){
     const e=ax+lean
     ellipse(g,e,-51,15+abs(yaw)*6,34,asphalt)
     ellipse(g,e+s*6,-51,8+abs(yaw)*3,22,metal)
     poly(g,flank,ax,-6,e+s*10,-33,e+s*7,-79,ax+lean*.7,-93)
     poly(g,main,ax,-32,e+s*16,-61,e+s*15,-83,ax,-87)
     poly(g,top,ax,-62,e+s*16,-80,e+s*14,-83,ax,-66)
   }
   const mx=s*111+lean*.61
   poly(g,asphalt,s*74+lean*.44,-76,mx,-94,mx,-81,s*77,-68)
   poly(g,low,mx-s*9,-86,mx-s*9,-98,mx+s*19,-99,mx+s*15,-84)
   line(g,top,3,mx-s*8,-96,mx+s*16,-97)
 }
 const a=lean*.45
 poly(g,asphalt,-117,-50,-103+a,-83,-62+lean,roof-3,59+lean,roof-3,
   102+a,-83,117,-50,106,-7,-106,-7)
 poly(g,grad(g,roof,99,top,main,mid,low),-115,-54,-97+a,-84,-58+lean,roof,
   57+lean,roof,97+a,-84,115,-54,108,-13,-108,-13)
 poly(g,grad(g,roof+9,57,reflection,'#403566','#131a35'),-81+a,-77,-52+lean,roof+7,
   52+lean,roof+7,81+a,-77)
 poly(g,'#ffffff4a',-51+lean,roof+7,-24+lean,roof+7,17+a,-76,-27+a,-76)
 poly(g,'#ffffff62',-11+lean,roof+7,-4+lean,roof+7,39+a,-76,29+a,-76)
 line(g,asphalt,5,-82+a,-78,-52+lean,roof+6,52+lean,roof+6,82+a,-78)
 for(let j=0;j<3;j++)line(g,'#17193070',1.8,-(58+j*7)+lean*(.88-j*.16),roof+17+j*8,
   (58+j*7)+lean*(.88-j*.16),roof+17+j*8)
 if(rank>1)for(const s of [-1,1]){
   poly(g,trim,lean+s*24,roof,lean+s*40,roof,lean+s*41,roof+5,lean+s*24,roof+5)
 }
 if(coral)poly(g,'#461733',lean-16,roof,lean+16,roof,lean+18,roof+5,lean-18,roof+5)
 else poly(g,asphalt,lean-18,roof+1,lean+14,roof+1,lean+5,roof-4,lean-9,roof-4)
 for(const s of [-1,1]){
   poly(g,main,s*117,-56,s*90+a,-88,s*70+a,-84,s*65,-57)
   poly(g,top,s*113,-62,s*88+a,-87,s*79+a,-84,s*101,-61)
   poly(g,mid,s*118,-56,s*106,-60,s*101,-19,s*116,-23)
 }
 poly(g,grad(g,-80,35,top,main,mid),-99,-55,-74+a,-81,74+a,-81,99,-55)
 for(const s of [-1,1]){
   for(let j=0;j<3;j++)poly(g,asphalt,s*(24+j*10),-64,s*(32+j*10),-64,
     s*(33+j*10)+a*.35,-74,s*(27+j*10)+a*.35,-74)
   const y=(coral?-84:-98)-(kit&16?17:rank>2?8:0)
   poly(g,asphalt,s*74,-61,s*64,y+1,s*74,y,s*84,-61)
   rect(g,s*73-3,y+8,6,13,low,1)
 }
 const wing=(coral?-84:-98)-(kit&16?17:rank>2?8:0)
 poly(g,asphalt,-122,wing-5,122,wing-5,113,wing+7,-113,wing+7)
 poly(g,main,-120,wing-5,120,wing-5,111,wing, -111,wing)
 line(g,top,2.5,-119,wing-4,119,wing-4)
 for(const s of [-1,1]){
   if(rank>=2){
     line(g,trim,4,s*33,wing-3,s*107,wing-3)
     for(let j=0;j<rank;j++)line(g,asphalt,3,s*(43+j*12),wing-5,s*(40+j*12),wing-1)
     poly(g,trim,s*117,-52,s*123,-60,s*119,-24,s*111,-18)
   }
   if(rank>=3||kit&16){
     poly(g,asphalt,s*111,wing+2,s*142,wing-21,s*140,wing+6,s*116,wing+12)
     poly(g,trim,s*116,wing+5,s*139,wing-14,s*136,wing+1,s*117,wing+9)
   }
   if(!coral)poly(g,low,s*115,wing+8,s*122,wing-10,s*111,wing-8,s*104,wing+4)
   poly(g,low,s*110,-20,s*118,-22,s*114,-53,s*90,-29)
 }
 poly(g,asphalt,-115,-56,115,-56,108,-29,98,-22,30,-21,24,-18,-24,-18,-30,-21,-98,-22,-108,-29)
 line(g,top,3,-114,-56,-51,-58,0,-55,51,-58,114,-56)
 poly(g,grad(g,-28,26,main,low),-111,-29,-98,-24,98,-24,111,-29,107,-9,47,-2,-47,-2,-107,-9)
 poly(g,asphalt,-112,-13,-79,-14,-55,-23,55,-23,79,-14,112,-13,108,-5,59,4,-59,4,-108,-5)
 for(let j=-3;j<=3;j++){
   const x=j*14
   poly(g,metal,x-3,-17,x+2,-18,x+j,5,x-6+j,5)
 }
 for(const s of [-1,1]){
   const x=s*75
   if(coral){
     for(const px of [x-17,x+17]){
       dot(g,px,-40,13.7,'#9f1937');dot(g,px,-40,12,'#ff4761')
       dot(g,px,-40,8,'#fff5cf');dot(g,px,-40,5,slide?'#ffb178':'#901338')
     }
   }else{
     poly(g,'#ef1846',s*108,-51,s*34,-49,s*49,-31,s*102,-31)
     line(g,'#ffadc1',4,s*103,-37,s*53,-37,s*49,-41)
     line(g,'#fff7e3',5,s*103,-47,s*43,-45)
   }
   light(g,x,-40,slide?65:40,slide?'#ff3414ee':'#ff254b8c')
   if(rank>=3){
     poly(g,trim,s*116,-22,s*128,-12,s*123,-7,s*100,-7)
     line(g,trim,2,s*39,-22,s*57,-22)
   }
   if(kit&4){
     poly(g,'#283048',s*113,-28,s*123,-27,s*125,-7,s*110,-2,s*96,-4,s*102,-11)
     rect(g,s*115-5,-19,10,7,'#9dffca',2)
   }
   poly(g,asphalt,x-24,-14,x-17,-24,x+16,-24,x+24,-14,x+17,-2,x-17,-2)
   rect(g,x-17,-20,34,17,metal,7);rect(g,x-13,-17,26,12,'#080c18',5)
   if(kit&1)line(g,'#52efff',3.7,x-14,-8,x+14,-8)
   if(boost){
     const len=(kit&1?95:70)+sin(t*48+s)*15
     light(g,x,16,72,'#26e9ffbb')
     poly(g,'#265dff',x-14,-14,x+14,-14,x+18,34,x,len+27,x-17,31)
     poly(g,'#16f3ff',x-11,-12,x+11,-12,x+12,25,x,len,x-13,26)
     poly(g,'#edffff',x-8,-11,x+8,-11,x,len*.69)
   }
 }
 rect(g,-25,-52,50,22,rank>3?'#ffde88':'#e8f5fb',4)
 text(g,'0'+(seat+1),0,-41,21,asphalt,'center','italic 900')
 rect(g,-15,-63,30,5,slide?'#fff2d7':'#ed2750',2)
 if(hit>.3)rect(g,-111,-57,222,50,'#ffb77d66',7)
 g.restore()
}
export function partIcon(g,n,x,y,k=1){
 g.save();g.translate(x,y);g.scale(k,k)
 const metal=across(g,-31,62,'#7180a2','#fcfdff','#92a8bb','#364064')
 const black='#0c162f'
 if(n===0){
   g.rotate(.32)
   for(let s of [-1,1]){
     const x=s*18
     rect(g,x-10,-45,20,19,metal,3)
     rect(g,x-15,-39,30,6,'#1b3550',2)
     rect(g,x-15,-31,30,71,across(g,x-15,30,'#0769a8','#98f8ff','#27dae4','#1153a3'),12)
     rect(g,x-14,-20,28,35,'#0c2657',3)
     bolt(g,x,-3,.61,'#5dfbff')
     rect(g,x-14,27,28,8,metal,1)
   }
 }else if(n===1){
   g.rotate(-.31)
   poly(g,metal,-36,27,-7,22,0,-12,12,-12,12,22,36,29,36,40,-36,40)
   rect(g,-5,-45,23,46,black,8)
   rect(g,-3,-44,18,43,across(g,-3,18,'#d97834','#fff4bd','#ffae49'),7)
   for(let i=0;i<4;i++)rect(g,-2,-38+i*8,16,3,'#965222',1)
   dot(g,3,25,12,black);dot(g,3,25,6,'#ffc76d')
   for(let i=0;i<3;i++)line(g,'#ffe4a6',3.7,-32,-11+i*10,-19,-16+i*10)
 }else if(n===2){
   g.rotate(.4)
   rect(g,-7,-40,14,79,metal)
   for(const y of [-35,37]){rect(g,-28,y-6,56,10,metal,4);dot(g,0,y,7,black)}
   for(let i=0;i<5;i++){
     const h=-20+i*11
     line(g,'#297675',8,-22,h-8,22,h-1)
     line(g,'#9effb7',8,22,h-1,-22,h+4)
     line(g,'#eaffda',2,22,h-3,-22,h+2)
   }
 }else if(n===3){
   g.rotate(-.22)
   rect(g,-12,-45,24,17,metal,4)
   rect(g,-31,-36,62,76,metal,9)
   rect(g,-26,-31,52,66,black,7)
   for(let i=0;i<5;i++)rect(g,-23,-27+12*i,46,10,i===0?'#557796':'#0daaac',2)
   bolt(g,0,3,1.33,'#ffffbc')
   light(g,0,3,32,'#70fafa8a')
 }else if(n===4){
   for(let s of [-1,1]){
     poly(g,metal,s*20,-10,s*10,32,s*27,32,s*31,-17)
     line(g,'#ffbee9',5,s*9,31,s*36,31)
     poly(g,'#ac3b76',s*42,-36,s*40,-4,s*52,-9,s*54,-32)
   }
   poly(g,'#f995bb',-47,-25,-2,-29,47,-25,42,-14,-42,-14)
   poly(g,black,-42,-14,42,-14,40,-5,-40,-5)
   line(g,'#fff0c6',4,-46,-25,0,-29,46,-25)
 }else{
   g.rotate(.55)
   for(const s of [-1,1]){
     poly(g,s<0?'#b3afff':'#8c7af0',0,-53,s*19,-32,s*25,-5,s*11,0,s*24,0,s*22,14,s*9,18,s*19,18,s*15,26,0,37)
   }
   line(g,'#fff9ec',4,0,-43,0,51)
   for(let i=0;i<3;i++)line(g,'#fff9ec',2,-14,-24+i*14,0,-8+i*14,14,-24+i*14)
 }
 g.restore()
}

export function surface(g,w,h){
 const canvas=g.canvas?.ownerDocument?.createElement?.('canvas')||
   (typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):null)
 if(canvas){canvas.width=w;canvas.height=h}
 return canvas
}
