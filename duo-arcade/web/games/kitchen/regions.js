import {stage} from './campaign.js'
import {flow,fixture,bonusTime} from './engine.js'

const sky='#fffce3',outline='#5c352d',tau=Math.PI*2
export function regionArt({oval,line,poly,box,star,spark,grad,paint,txt}){
  function bloom(g,x,y,r,c='#ff8c9d'){
    for(let j=0;j<5;j++){
      const a=tau*j/5
      oval(g,x+r*.55*Math.sin(a),y-r*.55*Math.cos(a),r*.43,r*.5,c,'#a746595d',1.4,a)
    }
    oval(g,x,y,r*.31,r*.31,'#ffdf66','#be6431',1.3)
  }
  function vista(g,n){
    if(n===5){
      oval(g,915,121,36,36,'#ffeda3')
      for(let i=0;i<8;i++){
        oval(g,87+169*i,204,174,50+14*(i%3),i%2?'#afbe60':'#89ad5f')
      }
      for(const x of [88,421,751,1190]){
        poly(g,[x-33,199,x-15,126,x+12,126,x+31,199],'#fce7b1','#994a2e',2.5)
        poly(g,[x-24,129,x-1,102,x+22,129],'#c85832','#994a2e',2.5)
        box(g,x-9,159,18,30,9,'#995446')
        g.save();g.translate(x,131);g.rotate(.78)
        for(let j=0;j<4;j++){
          g.rotate(Math.PI/2);line(g,[0,0,0,-51],'#733d2e',4)
          poly(g,[1,-48,14,-49,11,-14,1,-11],'#fff4d1','#994a2e',1.8)
          line(g,[2,-33,11,-34],'#df8256',3)
        }
        oval(g,0,0,7,7,'#f2bb4c','#794225',2);g.restore()
      }
      for(let j=0;j<90;j++){
        const x=j*15,y=176+Math.sin(.41*j)*11
        line(g,[x-7,218,x,y-8],'#cf842c',2.5)
        for(let i=0;i<5;i++)oval(g,x+i%2*6-3,y-i*4,4,6,i%2?'#f5b63d':'#ffe071',null,0,i%2?.59:-.59)
      }
    }else if(n===6){
      for(let i=0;i<11;i++){
        const x=i*153-65,top=86+i*53%82
        poly(g,[x-144,197,x,top,x+102,197],i%2?'#719f94':'#92b7a5')
      }
      for(let j=0;j<33;j++){
        const x=j*97%1280,y=89+j*43%80
        line(g,[x-9,200,x,75],j%2?'#26766a':'#578d5d',8)
        for(let i=0;i<4;i++)line(g,[x-12+i,98+i*29,x+1,98+i*29],'#a6c871',2)
        for(let k=0;k<7;k++)oval(g,x-18+(k%4)*13,y-(k%3)*13,6,21,k%2?'#578a4d':'#337464',null,0,k%2?.96:-1.2)
      }
    }else if(n===7){
      oval(g,113,131,37,37,'#fff1a2')
      for(let s=0;s<3;s++)for(let j=0;j<8;j++){
        const x=j*189+s*77-33
        oval(g,x,218,289,78-14*s+8*(j%3),['#f09c55','#d47447','#c35233'][s],null,0,j%2?.09:-.09)
      }
      for(const x of [156,321,731,1060,1206]){
        line(g,[x-26,212,x-17,144,x,111],'#96513e',12)
        for(let j=-3;j<=3;j++){
          g.beginPath();g.moveTo(x,113);g.quadraticCurveTo(x+j*22,73,x+j*21,109+j*j*4)
          g.quadraticCurveTo(x+j*22,95,x,113)
          paint(g,j%2?'#44886c':'#3e7452','#346145',1.2)
        }
        for(let i=0;i<3;i++)oval(g,x+i*11-17,118+i%2*7,8,8,'#b06439','#89442f',2)
      }
    }else if(n===8){
      for(let j=0;j<14;j++){
        const x=j*108,y=105+Math.sin(j*2)*32
        line(g,[x+21,204,x+18,y+49,x,y+15],'#7f4742',14)
        for(let i=0;i<20;i++)oval(g,x+i*73%114-54,y+i*16%60,35,27,['#eb7495','#ffabc0','#ffcad7'][i%3])
        for(let i=0;i<16;i++)bloom(g,x+i*83%119-55,y+i*13%85,4+i%5,i%2?'#ffe6ea':'#fa7799')
      }
    }
  }
  function atmosphere(g,d,t){
    if(d.scene===6){
      for(let i=0;i<93;i++){
        const x=i*177%1280,y=71+(i*13+t*145)%95
        line(g,[x,y,x-4,y+13],'#bfffff8c',2)
      }
    }
    if(d.scene===8){
      for(let i=0;i<34;i++){
        const x=i*163%1280,y=81+(i*19+t*28)%115
        oval(g,x+14*Math.sin(i+t),y,5,8,'#ffe1e9',null,0,i+t)
      }
    }
  }
  function floor(g,s,t){
    const mode=stage(s).floor,direction=flow(s)
    if(mode==='belt'||mode==='tide'){
      const belt=mode==='belt',y=belt?301:311,h=belt?70:57
      box(g,237,y,806,h,12,belt?'#927052':'#66cdd3a1',belt?'#745042':'#3eaab9a3',3)
      box(g,244,y+7,792,h-14,8,belt?'#b79568':'#55c6cc99',null)
      if(belt){
        for(let j=0;j<16;j++){
          const x=248+((j*48+direction*t*78+777600)%768)
          line(g,[x,y+9,x,y+h-10],'#70504496',2)
          line(g,[x+3,y+8,x+3,y+h-9],'#e6c48a',2)
        }
      }else{
        for(let j=0;j<37;j++){
          const x=260+((j*185+direction*t*53+744000)%740),v=y+12+(j*13)%34
          line(g,[x,v,x+6,v-3,x+13,v,x+19,v-3,x+25,v],'#dafffd88',2.5)
        }
      }
      for(let j=0;j<11;j++){
        const x=271+j*73,y0=y+h/2
        line(g,[x-8*direction,y0-11,x+6*direction,y0,x-8*direction,y0+11],belt?'#fff0b9':'#ecffff',5)
      }
    }else if(mode==='ice'){
      for(let j=0;j<8;j++){
        const x=291+j*101,y=293+j%3*31
        poly(g,[x-54,y-29,x+50,y-41,x+57,y+38,x-8,y+56,x-54,y+31],'#9cdff777','#f3ffff78',2)
        line(g,[x-28,y+10,x-12,y-12],'#fffdee92',6)
        line(g,[x-13,y+6,x+1,y-10],'#ffffef99',3)
        spark(g,x+14,y-15,4+Math.sin(t*2+j)*4,'#fff')
      }
    }else if(mode==='rain'){
      for(let j=0;j<5;j++){
        const x=288+j*170,y=314+(j%2)*28
        oval(g,x,y,49,10,'#579e9e55','#d7efc7',1.4)
        oval(g,x+11,y,6+((j+t*14)%19),4,null,'#fff9e0ba',2.4)
      }
    }else if(mode==='wind'){
      for(let j=0;j<5;j++){
        const x=310+((j*144+direction*t*87+345600)%675),y=271+j*26
        g.save();g.translate(x,y);g.scale(direction,1)
        for(let d=0;d<2;d++){
          g.beginPath();g.moveTo(-58+d*7,d*8);g.bezierCurveTo(-18,4+d*7,10,-9+d*9,42,0+d*9)
          paint(g,null,'#fff6ccae',4)
        }
        line(g,[32,-10,50,5,33,16],'#fff6ccca',4);g.restore()
      }
    }else if(mode==='bloom'){
      for(let j=0;j<28;j++){
        const x=464+j*123%350,y=271+j*23%88
        bloom(g,x,y,6+j%7,j%2?'#ff859c95':'#fff5dfba')
      }
    }
    if(bonusTime(s))for(let j=0;j<19;j++)spark(g,269+j*41,275+(t*56+j*89)%289,6+Math.sin(j+t)*3,'#fff8ae')
  }
  function bandit(g,s,t){
    const a=s.imp;if(!a)return
    const [x,y]=fixture(s,11),f=Math.max(0,1-(s.t-a.at)/18),left=Math.max(0,a.due-s.t)
    g.save();g.translate(x,y+39*f)
    oval(g,0,10,46,14,'#62333368')
    g.translate(0,-17+Math.sin(t*8)*4);g.rotate(Math.sin(t*7)*.06)
    oval(g,23,-16,23,25,'#c47d53',outline,4)
    for(const d of [-1,1]){
      oval(g,d*18,23,13,8,'#6e4356',outline,3)
      oval(g,d*31,-6,15,11,'#fff4c3',outline,3,d*.2)
    }
    g.beginPath();g.moveTo(-33,5);g.bezierCurveTo(-34,-23,-14,-27,-11,-39)
    g.quadraticCurveTo(0,-32,4,-40);g.bezierCurveTo(9,-29,35,-19,34,4)
    g.bezierCurveTo(34,26,-31,30,-33,5);paint(g,grad(g,-35,65,'#fffde5','#ffdb88'),outline,3.4)
    box(g,-30,-12,60,21,11,'#4b3145')
    for(const d of [-1,1]){
      oval(g,d*13,-2,4,6,sky)
      line(g,[d*4,-12,d*20,-18],'#4b3145',3.7)
    }
    line(g,[-6,13,0,10,7,13],outline,2.5)
    box(g,-50,29,100,32,14,left<120?'#bf2733':'#74364a','#fff6c4',2.8)
    txt(g,'偷吃 '+Math.ceil(left/30),0,45,20,sky)
    g.restore()
  }
  function switches(g,s,t){
    if(s.alarm?.black){
      const m=fixture(s,7),h=g.createRadialGradient(m[0],m[1],48,m[0],m[1],500)
      h.addColorStop(0,'#4d317100');h.addColorStop(1,'#180e42a0')
      g.fillStyle=h;g.fillRect(0,90,1280,552)
      spark(g,m[0],m[1]-39,19+Math.sin(t*7)*4,'#fff484')
    }
    if(s.chill>s.t)for(let i=0;i<4;i++){
      const x=302+195*i;star(g,x,154+Math.sin(t*3+i)*7,8,'#a8fbff','#3fb9d9')
    }
  }
  return {vista,atmosphere,floor,bloom,bandit,switches}
}
