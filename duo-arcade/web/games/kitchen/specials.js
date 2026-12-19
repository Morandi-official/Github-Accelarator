// Individually painted travel recipes. All paths share the café's palette
// and are baked alongside the original dishes into each shift's small atlas.
export function cookbook({paint,oval,box,poly,line,grad,star,heart}){
  const crust='#803c24',ink='#593032',sugar='#fff8dd',berry='#dd3f56'
  function platter(g){
    oval(g,0,13,45,23,'#d5cdbb',ink,3)
    oval(g,0,9,45,22,'#fffdf0',ink,3)
    oval(g,0,10,37,15,'#faefd3','#dfbea0',2)
  }
  function leaf(g,x,y,n=1){
    oval(g,x-5*n,y,6*n,12*n,'#9cc958','#366d38',2,-.94)
    oval(g,x+7*n,y-3*n,5*n,12*n,'#56af53','#366d38',2,.82)
  }
  function dots(g,w,y,n,palette){
    for(let i=0;i<n;i++){
      const a=i*2.41,d=Math.sqrt(i/n)
      oval(g,Math.cos(a)*d*w,y+Math.sin(a)*d*w*.54,3.8,2.9,palette[i%palette.length],null,0,a)
    }
  }
  function ramekin(g,c,f){
    oval(g,0,22,21,9,c,ink,3)
    g.beginPath();g.moveTo(-39,-9);g.bezierCurveTo(-35,38,36,38,39,-9);paint(g,c,ink,3)
    oval(g,0,-9,39,15,sugar,ink,3)
    oval(g,0,-7,34,12,f,'#aa7150',2)
    line(g,[-29,7,-22,14,-12,16],sugar,3)
  }
  function scoop(g,x,y,r,c,stroke=ink){
    oval(g,x,y,r,r,c,stroke,2.5);oval(g,x-r*.35,y-r*.35,r*.31,r*.2,'#fffad1b0',null,0,-.55)
  }
  function grapes(g,x,y,n,c){
    for(let i=0;i<6;i++)scoop(g,x+[0,-10,10,-19,19,0][i]*n,y+[23,6,6,-13,-13,-12][i]*n,11*n,c,'#652f55')
  }
  function cherries(g,x,y,n){
    g.save();g.translate(x,y);g.scale(n,n)
    g.beginPath();g.moveTo(-17,10);g.quadraticCurveTo(-2,-8,2,-31);g.quadraticCurveTo(15,-12,17,5);paint(g,null,'#59622f',4)
    leaf(g,4,-28,1.25);scoop(g,-16,15,16,berry);scoop(g,16,11,17,'#ed354a')
    g.restore()
  }
  function pumpkin(g){
    box(g,-6,-39,12,20,4,'#85a03e',ink,3)
    for(const [x,n,c] of [[-21,18,'#ed7229'],[21,18,'#f58330'],[-9,18,'#ffac33'],[10,18,'#ffac33'],[0,13,'#ffc63e']])
      oval(g,x,2,n,x===0?33:28,c,'#ab4c23',2.4)
  }
  function wedge(g,x,y,orange){
    g.save();g.translate(x,y);g.rotate(-.21)
    g.beginPath();g.moveTo(0,-33);g.lineTo(-33,19);g.quadraticCurveTo(-2,43,34,19);g.closePath()
    paint(g,orange?'#ffcb35':'#59aa47',ink,3)
    g.beginPath();g.moveTo(0,-30);g.lineTo(-28,12);g.quadraticCurveTo(0,31,28,12);g.closePath()
    paint(g,orange?'#ff9829':'#ff5551',sugar,3)
    if(orange)for(const d of [-1,0,1])line(g,[0,-26,d*14,18],sugar,2)
    else for(let q=0;q<5;q++)oval(g,q*8-16,9-q%2*9,2,4,ink)
    g.restore()
  }
  function soda(g,a,b){
    line(g,[7,-13,15,-41,28,-44],'#202e45',9);line(g,[7,-13,15,-41,28,-44],'#90e7d5',5)
    poly(g,[-31,-26,31,-26,22,36,-21,36],grad(g,-26,62,'#fffde8',a,b),ink,3)
    oval(g,0,-25,31,10,a,ink,3)
    for(let i=0;i<5;i++)oval(g,-12+i*6,-23+i%2*8,7,5,'#fff8e6ad',sugar,1)
    for(let j=0;j<7;j++)oval(g,j*17%30-14,j*31%34-5,3,3,'#fffde09b')
    line(g,[-20,-7,-16,24],sugar,3)
  }
  function cream(g,x,y,r=1){
    g.save();g.translate(x,y);g.scale(r,r)
    for(let i=0;i<3;i++)oval(g,0,-i*8,21-i*6,8,sugar,'#d18a58',2,-.13)
    g.restore()
  }
  function raw(g,id){
    switch(id){
      case 12:
        for(let i=0;i<3;i++)oval(g,-19+i*20,i%2?6:-6,17,25,grad(g,-23,48,'#fffdef','#ecbf90'),crust,3,(i-1)*.4)
        break
      case 13:
        for(let j=-2;j<=2;j++){
          g.save();g.rotate(j*.34);oval(g,0,-7,15,31,j%2?'#83c353':'#b7db6b','#406b3c',2.5)
          line(g,[0,23,0,-24],'#f2f5af',5);line(g,[0,-7,-10,-18],'#fff9cd',2);g.restore()
        }
        box(g,-17,17,34,15,6,sugar,'#607239',2.5);break
      case 14:
        for(const d of [-1,1]){
          g.save();g.translate(15*d,d*7);g.rotate(d*.28)
          box(g,-10,-7,20,36,7,sugar,crust,3)
          oval(g,0,-11,23,17,'#bb6541',crust,3)
          for(let i=-1;i<=1;i++)oval(g,i*11,-15+Math.abs(i)*5,4,3,'#fff0b3')
          g.restore()
        }break
      case 15:
        ramekin(g,'#69acbd',sugar)
        for(let i=-2;i<=2;i++)oval(g,i*10,-19+Math.abs(i)*4,13,10,'#fffdfa')
        dots(g,26,-16,14,['#decdb4',sugar]);break
      case 16:
        poly(g,[-38,-2,-16,-27,38,-16,16,10],sugar,crust,3)
        poly(g,[-38,-2,16,10,16,30,-38,18],'#ffcf58',crust,3)
        poly(g,[16,10,38,-16,38,6,16,30],'#eda436',crust,3)
        for(let i=0;i<3;i++)line(g,[-24+i*13,1+i*3,-3+i*13,-22+i*3],'#f4c052',2.4)
        break
      case 17:pumpkin(g);leaf(g,8,-29,.78);break
      case 18:
        ramekin(g,'#de6252','#dc7c70')
        for(let i=0;i<8;i++)oval(g,-24+i*7,-15+i%3,8,11,'#ef9080','#b14748',1.6,-.3)
        dots(g,26,-12,11,['#ffe5bf','#ef6a63']);break
      case 19:
        g.rotate(-.61)
        for(const y of [-12,12]){
          poly(g,[-29,y,-40,y-7,-40,y+7],'#d85637',ink,2)
          box(g,-31,y-10,62,21,11,'#dd583f',ink,2.6)
          line(g,[-19,y-4,12,y-4],'#ffa376',3)
        }break
      case 20:
        g.rotate(.67);box(g,-6,5,12,33,6,sugar,ink,3)
        for(const d of [-1,1])oval(g,d*6,35,7,6,sugar,ink,2)
        oval(g,0,-10,25,27,'#f7975e',crust,3);oval(g,-7,-18,8,6,'#ffcf91');break
      case 21:
        for(let i=0;i<3;i++){
          const y=13-i*15
          poly(g,[-35,y-4,17,y-12,36,y+7,-16,y+17],'#ff8060','#943740',3)
          for(const x of [-20,-5,10])line(g,[x,y-3,x+14,y+9],'#ffd6a8',3)
        }break
      case 22:scoop(g,0,3,31,'#ff9c21');leaf(g,4,-28);break
      case 23:
        box(g,-27,-30,54,62,8,'#4a8a55',ink,3);box(g,-31,-36,62,14,4,'#f0bd61',ink,3)
        oval(g,0,5,21,21,sugar,crust,2);leaf(g,-1,9,1.1);break
      case 24:grapes(g,0,-1,1.06,'#9258be');leaf(g,1,-29);break
      case 25:
        box(g,-28,-25,56,59,15,grad(g,-24,58,'#ffeb79','#f8931d'),crust,3)
        box(g,-25,-35,50,14,4,'#c45226',ink,3)
        oval(g,0,7,19,17,sugar);heart(g,0,6,10,'#e98c23');break
      case 26:wedge(g,0,0,false);break
      case 27:
        scoop(g,0,0,32,'#70b753')
        for(let i=0;i<7;i++){const a=i*Math.PI/3;scoop(g,Math.cos(a)*(i?18:0),Math.sin(a)*(i?18:0),7,'#fbeca2','#597236')}
        break
      case 28:
        g.rotate(.41);poly(g,[-27,-25,27,-25,4,27,-4,27],sugar,ink,3)
        poly(g,[-10,-25,-23,-41,19,-41,10,-25],'#ef7e7a',ink,2.6)
        box(g,-6,25,12,15,3,'#89c5d3',ink,2.5);heart(g,0,-7,10,'#ed8073');break
      case 29:
        oval(g,0,2,36,30,'#ffd17d',crust,4);oval(g,0,2,15,12,'#b35231',crust,3)
        for(let i=0;i<4;i++)line(g,[-23+i*12,-13,-20+i*12,-19],sugar,3)
        break
      case 30:grapes(g,-9,0,.93,'#cc3f61');grapes(g,12,-1,.75,'#49479e');leaf(g,6,-27);break
      case 31:cherries(g,0,1,1);break
    }
  }
  function plate(g,id){
    switch(id){
      case 12:
        platter(g);oval(g,0,1,38,22,'#ffcc35',crust,3)
        line(g,[-29,2,-10,-12,-8,9,14,-11,17,7,26,-2],'#ec4825',5);leaf(g,-27,-9,.77);break
      case 13:
        platter(g)
        for(const [x,y] of [[-15,-12],[14,-10],[1,9]]){
          oval(g,x,y,23,14,grad(g,y-14,28,sugar,'#dea44e'),crust,2.5,-.2)
          for(let j=-1;j<=1;j++)line(g,[x+j*9-4,y-8,x+j*9+2,y],crust,2.5)
        }break
      case 14:
        oval(g,0,2,42,35,'#ee9f43',crust,3)
        oval(g,0,0,35,28,'#ffcf45','#bd492b',4)
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3
          line(g,[0,0,Math.cos(a)*36,Math.sin(a)*28],'#dc862a',1.7)
          scoop(g,Math.sin(a)*22,Math.cos(a)*17,6,berry,'#bc3725')
        }leaf(g,0,2,.7);break
      case 15:
        ramekin(g,'#e85933','#fec654')
        oval(g,0,-13,33,16,'#f5bc57')
        dots(g,34,-14,31,['#7cc04d','#ffa134',sugar,'#e65a40'])
        leaf(g,-4,-24,.6);break
      case 16:
        platter(g)
        for(let j=-2;j<=2;j++){
          oval(g,j*14,Math.abs(j)*7-10,13,23-Math.abs(j)*3,
            grad(g,-27,43,'#ffde78','#e98827','#af5523'),crust,2.3,-j*.31)
          oval(g,j*14-3,Math.abs(j)*6-21,5,2.7,sugar)
        }break
      case 17:
        pumpkin(g);oval(g,0,-15,31,14,'#ffdf7b',crust,3);oval(g,0,-14,24,10,'#eb952f')
        cream(g,0,-14,.56);leaf(g,13,-20,.54);break
      case 18:
        box(g,-37,-5,74,37,9,'#d99a49',crust,3)
        oval(g,0,-4,37,17,'#feb752',crust,3)
        for(const x of [-16,16,0]){
          const y=x?-16:-1
          oval(g,x,y,21,16,sugar,crust,2.5)
          for(const d of [-1,0,1])line(g,[x,y-13,x+d*10,y-5],'#e4b77b',2.5)
        }
        line(g,[-34,20,34,20],crust,3);break
      case 19:
        g.rotate(-.47)
        box(g,-39,-23,78,47,23,'#e2943b',crust,3)
        box(g,-44,-14,88,26,13,'#de4531',ink,2.5)
        line(g,[-31,3,-22,-6,-13,5,-5,-7,4,6,14,-6,25,4,33,-4],'#fff172',5);break
      case 20:
        platter(g);leaf(g,22,-13)
        for(let j=-2;j<=2;j++){
          g.save();g.translate(j*13,j*j*2-5);g.rotate(.34)
          box(g,-8,-19,16,39,7,'#df8227',crust,2);line(g,[-3,-12,-3,4],'#ffcc57',3);g.restore()
        }
        line(g,[-23,3,-12,-8,-3,5,9,-9,20,1],sugar,4);break
      case 21:
        platter(g)
        for(const [x,y] of [[-10,-11],[10,9]]){
          box(g,x-25,y-12,50,26,13,sugar,ink,2.5)
          box(g,x-30,y-19,60,19,9,'#fa744c',crust,2.4)
          for(let j=-2;j<=2;j++)line(g,[x+j*10-4,y-16,x+j*10+3,y-4],'#ffd5ae',2.4)
          box(g,x-6,y-18,12,31,2,'#224f48')
        }break
      case 22:
        soda(g,'#ffcb31','#fc7b20');g.translate(-23,-19);g.scale(.55,.55);wedge(g,0,0,true);break
      case 23:
        platter(g);box(g,-35,-29,68,48,15,'#88b750','#486232',3)
        oval(g,9,-4,26,24,'#d5e78c','#426733',3)
        g.beginPath();for(let a=0;a<11;a+=.21)g.lineTo(9+Math.cos(a)*1.55*a,-4+Math.sin(a)*1.55*a);paint(g,null,sugar,6)
        leaf(g,-20,-24,.8);break
      case 24:
        ramekin(g,'#90deea','#e194da');grapes(g,0,-24,.77,'#884ac2');leaf(g,14,-30,.69);break
      case 25:
        oval(g,28,2,16,17,sugar,crust,5);box(g,-34,-19,63,51,15,'#80c7a9',ink,3)
        oval(g,-2,-18,32,14,sugar,ink,2.5);oval(g,-2,-17,25,9,'#d57820');leaf(g,-6,-22,.72)
        heart(g,-4,10,10,sugar);break
      case 26:
        ramekin(g,'#8dc966','#ff6365')
        for(const x of [-15,0,15])scoop(g,x,-13-Math.abs(x===0?10:0),13,'#ff6f75','#942333')
        dots(g,23,-14,8,[ink]);leaf(g,12,-24,.55);break
      case 27:
        platter(g);g.scale(1,.85)
        for(let i=0;i<8;i++){g.rotate(Math.PI/4);oval(g,22,0,18,10,'#ffc1bc','#bc5159',2.3)}
        scoop(g,0,0,16,'#ffdb75',crust);dots(g,12,1,6,[sugar]);break
      case 28:
        platter(g)
        for(const [x,y] of [[-17,0],[16,-4]]){
          oval(g,x,y+7,21,11,'#e79230',crust,2.4);cream(g,x,y,.94)
          oval(g,x,y-15,20,11,'#eca03c',crust,2.4);oval(g,x-5,y-20,7,3,sugar)
        }break
      case 29:
        oval(g,0,4,40,34,'#da7635',crust,3)
        oval(g,0,-2,39,30,'#ed719a','#942b49',3)
        dots(g,35,-5,26,['#ade9f1',sugar,'#ffd65d'])
        oval(g,0,-3,14,12,'#8d4229',crust,3);oval(g,0,1,10,7,sugar);break
      case 30:
        oval(g,0,13,40,20,'#de893a',crust,3);oval(g,0,5,40,20,'#ffcc56',crust,3)
        oval(g,0,3,33,16,sugar);grapes(g,-12,-7,.61,'#6443a6');cherries(g,11,-15,.67);break
      case 31:
        soda(g,'#ff9c9a','#cc284c');cherries(g,-11,-22,.61);break
    }
  }
  return {raw,plate}
}
