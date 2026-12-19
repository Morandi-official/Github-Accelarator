// Each customer town has its own seal and sends up a different set of
// confetti when a tray reaches their window.
export const ribbons=['#af4136','#137883','#326691','#af6327','#247453','#b74c2e','#c34262','#77486e']
export function awardsArt({paint,oval,line,poly,box,star,spark,grad,heart}){
  const gold='#ffda5d',ivory='#fff9cb',outline='#894522',tau=Math.PI*2
  function icon(g,j,x,y,r){
    g.save();g.translate(x,y);g.scale(r/35,r/35)
    if(j===0){
      for(let k=0;k<4;k++)oval(g,k*16-24,k===0||k===3?-6:-19,7,10,ivory,null,0,(k-1.5)*.22)
      g.beginPath();g.moveTo(0,-3)
      g.bezierCurveTo(-10,-3,-15,4,-19,14);g.bezierCurveTo(-24,31,-8,23,0,24)
      g.bezierCurveTo(8,23,24,31,19,14);g.bezierCurveTo(15,4,10,-3,0,-3);paint(g,gold)
      heart(g,0,11,7,'#c74336')
    }else if(j===1){
      oval(g,0,20,17,7,'#e7b965')
      for(let k=-2;k<3;k++){
        g.save();g.translate(0,19);g.rotate(k*.46)
        g.beginPath();g.moveTo(1,2);g.quadraticCurveTo(-22,-44+6*Math.abs(k),0,-48+6*Math.abs(k))
        g.quadraticCurveTo(22,-44+6*Math.abs(k),1,2)
        paint(g,k%2?'#ffbe71':'#ffdf95','#934e39',2);g.restore()
      }
      oval(g,0,3,10,10,ivory,outline,2)
    }else if(j===2){
      for(let k=0;k<6;k++){
        g.rotate(tau/6)
        line(g,[0,0,0,-30],ivory,5)
        line(g,[-8,-22,0,-13,8,-22],ivory,4)
      }
      oval(g,0,0,8,8,gold)
    }else if(j===3){
      g.rotate(.315)
      for(let k=0;k<4;k++){
        g.rotate(Math.PI/2)
        poly(g,[0,0,-19,-22,0,-28],ivory)
        poly(g,[0,0,7,-15,0,-28],gold)
      }
      oval(g,0,0,7,7,'#b03f28',ivory,3)
    }else if(j===4){
      line(g,[0,27,0,-17],gold,4)
      for(let k=-1;k<2;k++){
        g.save();g.translate(0,k?10:2);g.rotate(k*1.02)
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-19,-17,0,-32)
        g.quadraticCurveTo(15,-11,0,0)
        paint(g,ivory)
        line(g,[0,-3,0,-18],gold,3);g.restore()
      }
    }else if(j===5){
      for(let k=0;k<8;k++){
        g.rotate(tau/8);poly(g,[-6,-19,0,-31,6,-19],ivory)
      }
      oval(g,0,0,15,15,gold,ivory,2)
      spark(g,-3,-4,7,'#fff')
    }else if(j===6){
      line(g,[-14,10,4,-21,15,10],'#c7e689',4)
      oval(g,15,-18,15,7,'#bee37c',null,0,.4)
      for(const d of [-1,1]){
        oval(g,d*14,12,13,13,'#ee4543',ivory,3)
        oval(g,d*14-4,8,4,4,ivory)
      }
    }else{
      poly(g,[-21,15,-28,-14,-11,-5,0,-26,11,-5,28,-14,21,15],gold,ivory,2)
      box(g,-22,17,44,7,2,ivory)
      oval(g,0,2,5,7,'#eb5c37')
    }
    g.restore()
  }
  function seal(g,j,x,y,r,earned=true){
    g.save();g.translate(x,y);g.scale(r/40,r/40)
    oval(g,0,3,38,38,'#91472e')
    oval(g,0,0,39,39,earned?grad(g,-39,78,'#fff9cc','#ffdd53','#c97037'):'#c99871',outline,2.5)
    oval(g,0,0,32,32,earned?ribbons[j]:'#a9836b',ivory,1.7)
    g.globalAlpha*=earned?1:.55
    icon(g,j,0,0,29)
    if(earned)spark(g,26,-29,10,'#fff')
    g.restore()
  }
  function flurry(g,j,x,y,f){
    for(let k=0;k<9;k++){
      const a=k*tau/9+.4*f,d=33+f*73
      const dx=x+d*Math.cos(a),dy=y+.65*d*Math.sin(a)
      const r=13-6*f
      if(k%3===0){
        oval(g,dx,dy,r+2,r+2,ribbons[j],ivory,1.5)
        icon(g,j,dx,dy,r)
      }else if(k%2)star(g,dx,dy,r,gold,outline)
      else spark(g,dx,dy,r,ivory)
    }
  }
  return {icon,seal,flurry}
}
