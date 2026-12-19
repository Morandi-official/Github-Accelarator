import {round,cos,sin,TAU,abs} from './lib.js'
import {box,dot,oval,line,gem,ring,glow,flare,palette,ink,honey,wood,cream,red} from './tiles.js'

// Local landmarks distinguish a port's gear from a snow-country wayside shrine.
export function landmark(g,x,y,z,v){
  if(z===0){
    box(g,x-6,y-3,13,4,ink);box(g,x-3,y-15,7,13,'#80363d')
    box(g,x-2,y-14,4,12,red);box(g,x-7,y-26,14,19,'#762939')
    box(g,x-6,y-25,11,17,'#dc4136');box(g,x-5,y-23,9,3,ink)
    box(g,x-4,y-17,7,5,cream)
    line(g,x-4,y-17,x-1,y-15,honey);line(g,x+2,y-17,x-1,y-15,honey)
    box(g,x-9,y-27,18,3,ink);box(g,x-7,y-28,14,2,'#ac3534')
    box(g,x-5,y-29,10,1,'#ff9a52');box(g,x-5,y-7,11,1,honey)
  }else if(z===1){
    box(g,x-3,y-41,4,42,'#204d3e');box(g,x-2,y-40,2,40,'#5f9944')
    for(let j=0;j<5;j++)box(g,x-3,y-8*j-2,4,1,'#dee289')
    box(g,x-15,y-38,30,2,wood);box(g,x-16,y-38,31,1,honey)
    for(let j=0;j<3;j++){
      const xx=x+j*11-11,h=y-31+(j%2)*6
      box(g,xx,y-36,1,10,ink);oval(g,xx,h,4,4,'#45a59e')
      ring(g,xx,h,4,4,'#dff5de');dot(g,xx-2,h-2,cream)
      box(g,xx,h+4,1,4,honey);box(g,xx-1,h+7,3,7,[cream,'#ff9166','#8adeee'][j])
    }
  }else if(z===2){
    box(g,x-11,y-18,22,17,wood)
    for(let j=0;j<3;j++){
      box(g,x-10,y-17+j*6,20,4,'#b67441')
      box(g,x-10,y-17+j*6,20,1,honey)
    }
    for(let j=0;j<4;j++){
      const xx=x-8+j*5,yy=y-17+(j%2)*3
      oval(g,xx,yy,2,6,'#49788b');oval(g,xx-1,yy+1,1,4,'#98d9d5');dot(g,xx,yy+3,ink)
      box(g,xx-2,yy-6,5,2,'#466a79')
    }
    ring(g,x-9,y-7,5,6,cream);ring(g,x-9,y-7,4,5,'#e46045')
    for(const j of [-1,1])box(g,x-11,y-7+j*5,5,2,'#dd3941')
  }else if(z===3){
    box(g,x-1,y-32,3,33,wood);box(g,x,y-27,1,26,'#e38c5f')
    oval(g,x,y-26,19,8,'#822637');oval(g,x,y-27,19,8,red)
    for(let j=0;j<12;j++){
      const a=TAU*j/12,u=x+round(cos(a)*18),q=y-26+round(sin(a)*7)
      line(g,x,y-33,u,q,j%2?'#ef8545':'#ffb460')
      dot(g,u,q,cream)
    }
    box(g,x-1,y-38,3,5,ink);gem(g,x,y-37,2,2,honey)
    box(g,x-9,y-6,19,3,'#702039');box(g,x-9,y-6,19,1,'#fd6446')
    box(g,x-7,y-3,2,3,wood);box(g,x+6,y-3,2,3,wood)
  }else if(z===4){
    oval(g,x,y-4,14,6,ink);oval(g,x,y-9,12,7,'#79594b')
    oval(g,x,y-14,11,5,'#3b2632');oval(g,x,y-14,9,3,'#f75b2b')
    for(let j=0;j<4;j++){
      const q=x-6+j*4
      gem(g,q,y-16+(j%3),3,4+j%3*2,'#ffae38');gem(g,q,y-16,1,3,'#fff199')
    }
    box(g,x-6,y-9,13,7,ink)
    for(let j=-4;j<=4;j+=4)box(g,x+j,y-8,2,5,'#f98642')
    glow(g,x,y-15,'#ff883571',23)
  }else if(z===5){
    oval(g,x,y-7,10,8,'#7395ba');oval(g,x,y-8,9,8,'#e0f5f5')
    oval(g,x,y-19,8,8,'#7296b5');oval(g,x,y-20,7,7,'#f1ffff')
    box(g,x-7,y-15,15,3,'#cf4548');box(g,x+3,y-12,4,6,'#b3334b')
    box(g,x-8,y-26,17,2,red);box(g,x-6,y-30,12,4,'#ba3845')
    for(const d of [-1,1])dot(g,x+3*d,y-20,ink)
    box(g,x,y-18,3,1,'#fa8632');dot(g,x,y-7,'#4c6987')
  }else if(z===6){
    for(let j=0;j<3;j++)line(g,x,y-17,x+(j-1)*8,y,wood,2)
    line(g,x,y-15,x,y,cream)
    const d=v===1?-1:1
    line(g,x-8*d,y-15,x+8*d,y-26,ink,7);line(g,x-8*d,y-15,x+8*d,y-26,'#6971a2',4)
    line(g,x-6*d,y-15,x+9*d,y-25,honey,2)
    oval(g,x+11*d,y-23,4,6,honey);oval(g,x+11*d,y-24,3,4,'#63e7fa')
    flare(g,x+13*d,y-26,cream,2);gem(g,x,y-15,3,3,honey)
  }else{
    box(g,x-11,y-4,23,5,'#362138');box(g,x-10,y-5,21,3,'#846279')
    oval(g,x,y-11,7,8,'#92728a');oval(g,x+6,y-11,4,7,'#b299a8')
    oval(g,x,y-12,5,8,'#d8bec1')
    for(const d of [-1,1]){
      line(g,x+4*d,y-6,x+3*d,y-14,'#ffe1c6',2)
      gem(g,x+5*d,y-25,3,6,'#edcfbd')
      gem(g,x+5*d,y-25,1,4,'#ce656b')
    }
    oval(g,x,y-20,8,6,'#e9cbba');box(g,x-5,y-15,11,3,red);gem(g,x,y-13,2,2,honey)
    gem(g,x,y-23,2,3,red);dot(g,x,y-18,ink)
    for(const d of [-1,1])line(g,x+2*d,y-20,x+5*d,y-21,'#4e2d52')
  }
}
