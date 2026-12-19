import {TAU,clamp,mix,distance,inRange,NAMES,COLOR} from './flight.js'
import {path,poly,line,oval,dot,arc,rect,box,linear,vertical,radial,glow,star,label,sprite,mirror,cog,jewel} from './brush.js'
import {bossArt,specialist} from './beasts.js'
export function flier(g,i) {
  const edge='#172042',hull=i?['#f8ffff','#78ecff','#246cae']:['#fff6ad','#ffb530','#ae341a'];
  const blue=vertical(g,-17,38,'#fffcbb','#8de9ff','#1979a6','#17406b');
  const ivory=vertical(g,-13,25,'#ffffff','#e6fbff','#7993b9');
  const metal=vertical(g,-15,31,...hull);
  if(i===0) {
    // Swept falcon feathers, with small triangular cut-outs in the trailing edge.
    mirror(g,()=>{
      path(g,'M21 6Q-2 40-57 49L-35 29L-59 33L-35 14L-25 4Z',vertical(g,4,45,'#972136','#f95b1a','#ffcb47'),edge,3.4);
      path(g,'M20 6Q2 33-46 44Q-11 29 7 7Z','#fff4a6');
      path(g,'M1 9L-44 29L-20 7Z','#ffb83c');
      path(g,'M-28 2L-65 25L-58 11L-67 7L-40 0Z',metal,edge,2.9);
      line(g,[-58,19,-30,5],'#fff2ad',1.8);
    });
    path(g,'M-48-9L-24-13L-2-16Q30-23 52-6L63-1L48 10L18 17L-26 10L-49 7Z',metal,edge,3.6);
    path(g,'M-24-6Q-8-32 19-23Q36-19 37-9Z',blue,edge,3.2);
    path(g,'M-12-11Q-4-23 10-22L1-12Z','#fffdeb');
    line(g,[10,-22,13,-11,27,-12],'#346289',2.3);
    path(g,'M-28-10L-3-13L41-11L52-6L6-3L-15 6L-30 3Z',ivory,edge,1.5);
    path(g,'M-25 6L9 1L28 6L7 13L-15 9Z','#bc3b24');
    path(g,'M35-11L68-2L48 1L38 8L28 4Z',metal,edge,2.5);
    line(g,[38,-7,55,-3],'#fff3af',2.5);
    box(g,-52,-8,14,16,3,'#5b3053',edge,2);box(g,-51,-7,6,14,2,'#ffde6b');
    jewel(g,-14,1,8.8,'#ff7343');
    for(let j=0;j<3;j++)line(g,[j*5+9,5,j*5+5,10],'#7d2835',1.7);
  } else {
    mirror(g,()=>{
      path(g,'M26 3C4 30-22 45-64 42L-45 26L-54 16L-27 5Z',
        vertical(g,3,39,'#17569d','#258fe1','#66ffff'),edge,3.3);
      path(g,'M21 10L-8 33L-41 40L-20 29L-41 27L-15 14Z',ivory,edge,1.8);
      path(g,'M-19 12L-48 24L-59 21L-44 13Z','#3adbf0',edge,2.5);
      line(g,[-54,38,-21,34],'#efffff',2);
      oval(g,-28,20,19,9,'#30366c',edge,2.8,-.33);
      oval(g,-28,20,14.4,5.8,'#5cffff','#71bfe8',1.5,-.33);
      line(g,[-34,21,-22,18],'white',2.6);
    });
    path(g,'M-43-8Q-28-17 0-17Q24-23 44-8L66 0L35 9Q17 18-16 14L-53 2Z',ivory,edge,3.6);
    path(g,'M-20-10Q-2-31 19-20Q28-17 37-8L13-3Z',blue,edge,2.8);
    path(g,'M-10-12Q-1-22 12-19L6-10Z','#e9ffff');
    path(g,'M-41-5L-15-11L8-6L23 1L7 8L-36 6Z',metal,edge,2);
    path(g,'M13-4L28-7L61 0L27 5L17 9L23 2Z','#1483be',edge,1.6);
    line(g,[24,-3,48,-1],'#70fff4',2.5);
    jewel(g,-15,0,10,'#28f0ff');
    line(g,[-6,10,9,8,29,4],'#ffe885',2.5);
  }
  // Brass inspection ports, alloy trailing edges, a split canopy and
  // retractable wing-tip armatures distinguish silhouettes at small scale.
  mirror(g,()=>{
    if(i===0){
      path(g,'M-52 38L-29 21L-8 17L-25 28L-31 35Z','#e35925',edge,1.6);
      line(g,[-46,34,-30,24,-17,21],'#ffdc65',1.9);
      line(g,[-33,37,-18,29,-21,35],'#b12524',1.8);
      oval(g,-33,27,3.4,2.2,ivory,edge,1.5,-.43);
      path(g,'M-46 9L-33 10L-29 16L-49 14Z',metal,edge,1.6);
      line(g,[-43,12,-37,12],'#fffbc1',1.4);
      line(g,[-43,4,-27,5],'#703449',1.7);
    }else{
      path(g,'M-47 33L-37 30L-30 32L-46 38L-60 40Z','#08519b',edge,1.3);
      line(g,[-51,38,-34,33],'#67fff2',2);
      path(g,'M-4 17L10 10L8 17L-9 29L-20 30Z','#008eb7',edge,1.5);
      line(g,[-9,25,5,15],ivory,2);
      path(g,'M-38 11L-16 10L-33 16Z','#43ffe5',edge,1.8);
    }
    for(let j=0;j<3;j++)dot(g,-38+j*5,2.8,.91,ivory);
  });
  if(i===0){
    line(g,[-22,-12,-14,-20,-12,-10,-5,-9],'#31598d',1.4);
    line(g,[17,-20,19,-12],ivory,1.8);
    line(g,[-5,-6,13,-6,31,-8],'#9682bb',1.55);
    line(g,[48,4,28,7,24,11],'#933036',1.7);
    for(let j=0;j<5;j++)dot(g,-24+j*5,9.1,.93,'#ffd686');
    poly(g,[-38,-12,-51,-26,-41,-24,-29,-14],'#d54319',edge,1.7);
  }else{
    line(g,[-13,-10,-10,-17,-7,-9,5,-8],'#205794',1.5);
    line(g,[12,-20,16,-9],'#c8ffff',1.8);
    for(let j=0;j<3;j++)line(g,[5+j*4,-3,1+j*4,1],'#c1ffed',1.4);
    line(g,[-36,-2,-25,-5],'#fff',2);
  }
}
function drone(g,i) {
  const c=COLOR[i];
  path(g,'M14 0L-6-11L-13-10L-8-2L-15 0L-8 2L-13 11L-6 11Z',c,'#152546',2);
  path(g,'M-6-8L-9-2L4 0L-7 6L-1 7L13 0Z','#265385','#101e4b',1.6);
  dot(g,1,0,5,'#dfffff','#174971',2);dot(g,3,-1,1.6,'#fff7be');
}
function foe(g,k) {
  if(k>5)return specialist(g,k);
  const ink='#281436',steel=vertical(g,-26,54,'#9a819b','#423451','#211b41');
  const lacquer=vertical(g,-22,45,'#ffb287','#fc3865','#8f2058');
  const sail=vertical(g,-41,80,'#ffbb78','#db3c50','#722648');
  if(k===3){
    cog(g,0,0,29,9,'#693850',steel,ink);
    dot(g,0,0,20,'#462039','#f3456f',3.3);jewel(g,0,0,13,'#ff3255');
    return;
  }
  if(k===2){
    path(g,'M-49-2C-45-45 22-51 46-14L54-8L50 10Q18 32-37 22Z',sail,ink,3.5);
    for(let j=0;j<4;j++){
      g.save();g.translate(-24+j*18,0);
      path(g,'M-5-27Q-15-6-6 13L0 18Q-8-5 1-28Z','#59304c');g.restore();
    }
    path(g,'M-50-7L-13 0L39-5L46 19L15 35L-23 32L-46 17Z',steel,ink,3);
    path(g,'M-48 0L-13 10L33 3L18 20L-9 21L-42 12Z','#776181');
    box(g,-55,9,38,13,5,steel,ink,3);
    dot(g,-52,15,5,'#ff6c55');
    jewel(g,-13,7,15,'#ff4159');
    for(let j=0;j<3;j++)dot(g,8+j*7,15-j*2,2.6,'#ffe081');
    return;
  }
  if(k===4){
    mirror(g,()=>{
      path(g,'M-30 2L-8 32L43 53L31 30L59 36L38 11L4 1Z',sail,ink,3.6);
      path(g,'M-7 15L26 36L20 23L48 29L17 11Z','#ffc782');
      path(g,'M4 0L39 15L47 24L10 15Z',steel,ink,2);
    });
    path(g,'M-58 1L-21-21L14-17L40 0L14 17L-22 20Z',steel,ink,3.6);
    path(g,'M-50 0L-22-14L-9-11L-16 1L-11 11L-23 12Z','#ffbf6a');
    jewel(g,0,0,17,'#ff285c');
    return;
  }
  if(k===1){
    mirror(g,()=>{
      path(g,'M-34 0L23 30L17 16L35 12L-1 1Z',lacquer,ink,3);
      line(g,[-10,6,18,22],'#ffe47b',1.8);
    });
    path(g,'M-43 1L-7-12L26-6L29 8L-7 11Z',steel,ink,3.2);
    line(g,[-29,0,-7,-4],'#fe4d5f',3.6);
    jewel(g,1,0,8,'#ffa333');return;
  }
  mirror(g,()=>{
    path(g,'M-14 3L14 24L37 29L27 13L36 12L15 2Z',lacquer,ink,3);
    line(g,[3,8,28,23],'#ffc3a3',1.9);
  });
  path(g,'M-31 0L-17-13L12-15L23 0L11 14L-18 13Z',steel,ink,3);
  path(g,'M-28 1L-15-7L-1-4L-8 4L-23 5Z','#ff3451','#e58ca5',1.6);
  line(g,[-20,-1,-10,-3],'#fffaad',2.6);
  jewel(g,8,0,6,'#ef4f9b');
}
export function interpolate(s,fx) {
  const m=fx.mem,prev=fx.prev,ready=prev && prev.stage===s.stage && !s.draft && !prev.draft;
  const blend=ready?clamp(fx.alpha??1,0,1):1;
  const age=clamp(fx.age||0,0,.09);
  const planes=s.p.map((p,i)=>{
    const a=ready?prev.p[i]:p;
    let x=mix(a.x,p.x,blend),y=mix(a.y,p.y,blend);
    if(i===fx.seat&&!s.draft&&!s.result&&s.mode!==2) {
      // Extrapolate only the local pilot. Start steering on the first displayed
      // frame and brake on release without waiting for the echoed snapshot.
      const step=clamp(fx.dt||1/60,.001,.068),lag=clamp(age+(fx.rtt||0)*.71+.034,.022,.195);
      const prev=m.pred&&m.pred.stage===s.stage&&m.pred.mode===s.mode?m.pred:null;
      const thrust=p.h?355:135;
      const roundtrip=clamp((fx.rtt||0)+age,0,.47);
      const held=m.stick,release=!held&&fx.now-m.release<Math.max(.045,roundtrip+.027);
      const ev=m.evade,evT=ev?fx.now-ev.at:1;
      const snap=!prev||distance(prev.x-p.x,prev.y-p.y)>209;
      const waiting=!p.d&&evT<Math.max(.17,roundtrip+.083);
      if(ev&&ev.stage===s.stage&&ev.mode===s.mode&&evT>=0&&evT<.79&&
         (waiting||p.run||p.d&&evT<roundtrip+.26)&&p.h){
        // Five ticks of boost, followed by the same velocity decay as the
        // server. Hold the forecast until the end of the dash is echoed. A
        // late echo must not pull the pilot back to the start of the dodge.
        const t=evT+step,coast=Math.max(0,t*30-5);
        const tail=.48*(1-Math.pow(.48,coast))/.52;
        const travel=889*(Math.min(t,5/30)+tail/30);
        const walk=(coast-tail)*thrust/30;
        const stride=Math.max(0,walk-ev.walk);
        ev.walk+=stride;
        ev.wx+=stride*(held?.x||0)/100;ev.wy+=stride*(held?.y||0)/100;
        x=ev.x+travel*ev.dx+ev.wx;
        y=ev.y+travel*ev.dy+ev.wy;
      }else if(release&&!snap){
        x=prev.x;y=prev.y;
      }else if(held||prev&&!snap&&distance(prev.x-x,prev.y-y)>1){
        const vx=held?held.x*.01*thrust:0,vy=held?held.y*.01*thrust:0;
        const horizon=held?clamp(fx.now-(m.sent??fx.now)+step,step,lag):0;
        const desiredX=p.x+horizon*vx,desiredY=p.y+horizon*vy;
        if(snap){x=desiredX;y=desiredY;}
        else{
          const ease=1-Math.exp(-step*(held?13:23));
          x=mix(prev.x+step*vx,desiredX,ease);y=mix(prev.y+step*vy,desiredY,ease);
        }
      }
      m.pred={x:clamp(x,134,828),y:clamp(y,128,539),stage:s.stage,mode:s.mode};
    }else if(i===fx.seat)m.pred=null;
    return {...p,x:clamp(x,134,828),y:clamp(y,128,539)};
  });
  const list=(key)=>s[key].map(a=>{
    const b=ready && prev[key].find(z=>z[0]===a[0]);
    if(!b)return a;
    const out=a.slice();
    out[2]=mix(b[2],a[2],blend);out[3]=mix(b[3],a[3],blend);
    if(key==='e')out[6]=clamp((a[3]-b[3])*.035,-.74,.74);
    return out;
  });
  const boss=s.boss && ready && prev.boss?{...s.boss,x:mix(prev.boss.x,s.boss.x,blend),y:mix(prev.boss.y,s.boss.y,blend)}:s.boss;
  return {...s,p:planes,e:list('e'),b:list('b'),pick:list('pick'),boss};
}
function warnings(g,s,t) {
  for(const [y,w,remain,total,kind,slope] of s.lanes){
    g.save();
    if(kind===3)g.transform(0,1,1,0,0,0);
    else if(slope)g.transform(1,slope,0,1,0,-480*slope);

    const active=remain<=0,z=1-clamp(remain/total,0,1);
    const c=active?'#ff4165':'#f82258';
    rect(g,0,y-w,1280,w*2,vertical(g,y-w,w*2,c+'83',c+'16',c+'83'));
    if(!active) {
      g.save();g.setLineDash([18,11]);g.lineDashOffset=t*73;
      line(g,[0,y-w,1280,y-w],c,3.4);line(g,[0,y+w,1280,y+w],c,3.4);g.restore();
      rect(g,0,y-1.5,1280,3,c+'6d');
      for(let j=0;j<7;j++) {
        g.save();g.translate(1270-j*184-z*85,y);
        line(g,[12,-15,0,0,12,15],'#ffebceaf',4.5);line(g,[25,-15,13,0,25,15],c,4.5);
        g.restore();
      }
      const x=kind===3?107:slope?234:60;
      dot(g,x,y,19,'#8d1437','#fff',2);
      g.save();g.translate(x,y);
      if(kind===3)g.transform(0,1,1,0,0,0);
      else if(slope)g.transform(1,-slope,0,1,0,0);
      label(g,'!',0,0,26,'#fff');g.restore();
    } else {
      rect(g,0,y-w,1280,w*2,vertical(g,y-w,w*2,'#ff195ecd','#ffab67','#fff8d5','#ffac5c','#ff2559b3'));
      rect(g,0,y-w*.16,1280,w*.32,'#fff');
      for(let j=0;j<19;j++){
        const x=1280-(j*197+t*972)%1480,yy=y+Math.sin(j*37)*w*.85;
        line(g,[x,yy,x+45,yy],'#fff4ca',3.7);
      }
    }
    g.restore();
  }
  for(const [id,x,y,remain,r] of s.marks) {
    const f=clamp(remain/164,0,1);
    g.save();g.translate(x,y);
    if(remain>0) {
      dot(g,0,0,r,'#ff005443','#e40b41',3.5);
      dot(g,0,0,r+f*22,null,'#fff4e2ad',2);
      arc(g,0,0,r-6,-Math.PI/2,TAU*(1-f)-Math.PI/2,'#fff8ae',5.5);
      g.rotate(t*.89);
      for(let j=0;j<4;j++) {
        g.rotate(Math.PI/2);poly(g,[r-24,0,r-3,-9,r-3,9],'#ff1f4b','#fff0b0',1.7);
      }
    } else {
      dot(g,0,0,r,radial(g,0,0,r,'#fff8ae','#f43b47','#c5134d75'),'#ff7c42',3.6);
      star(g,0,0,r*.92,'#ffdfa6',8,.54);star(g,0,0,r*.67,'#fff');
    }
    g.restore();
  }
}
function pickupArt(g,k) {
  const c=['#ffe379','#79ffc2','#d9a5ff'][k];
  glow(g,0,0,41,c+'dd');dot(g,0,0,22,'#231d43',c,2.5);
  if(k===0)star(g,0,0,18,'#ffd44b',5,.53,'#ffefae',2.3);
  else if(k===1) {
    path(g,'M-5-14H5V-5H14V5H5V14H-5V5H-14V-5H-5Z','#71ffb8','#fff',2);
  } else {
    for(let y=-9;y<=5;y+=12)line(g,[-11,y+6,0,y-2,11,y+6],c,5);
  }
  star(g,-12,-14,5,'#fff');
}
function foes(g,s,fx,t) {
  const m=fx.mem;
  for(const [id,k,x,y,hp,flash,bank=0] of s.e){
    if(x>1355)continue;
    g.save();g.translate(x,y);
    if(k!==3&&k<5){
      const lean=bank*(k===1||k===0 ? .96:.25);
      g.rotate(-lean);
      const dx=k===2||k===4?36:18;
      poly(g,[dx,-7,dx+61+Math.sin(t*36)*12,0,dx,7],
        linear(g,dx,0,dx+65,0,['#ffe5c9','#ff4d85be','#ff005500']));
      g.rotate(.071*Math.sin(t*3+id));
    }else if(k!==9)g.rotate(t*(k===6?1.48:2.6));
    const r=k===4?146:k===2?128:k>=6?110:95;
    sprite(g,m,'foe'+k,r,r,c=>foe(c,k));
    if(flash)glow(g,0,0,r*.47,'#fff8c7bd');
    if(k>=6&&k!==9)g.rotate(-t*(k===6?1.48:2.6));
    if((k===2||k===4||k>=6) && hp<100) {
      box(g,-33,-55,66,7,3,'#311733');
      box(g,-31,-53,62*hp/100,3,1,'#ff6280');
    }
    g.restore();
  }
  if(s.boss)bossArt(g,s,fx,t,s.boss.x,s.boss.y);
  for(const [id,k,x,y,vx,vy] of s.b) {
    g.save();g.translate(x,y);g.rotate(Math.atan2(vy,vx));
    const c=['#ff3867','#ff6225','#db39fe','#ff358d','#527bfe'][k],r=9+Math.min(k,3);
    poly(g,[0,-r,-38,0,0,r],linear(g,-38,0,0,0,[c+'00',c]));
    if(k===3){
      for(let j=0;j<4;j++)oval(g,Math.cos(j*1.57+t*4)*8,Math.sin(j*1.57+t*4)*8,7,5,c,'#660b49',1.7,j*1.57+t*4);
      dot(g,0,0,9,c);
    }else if(k===4)poly(g,[18,0,0,-11,-16,0,0,11],c,'#270d5b',2.9);
    else dot(g,0,0,r+1.6,c,'#5a1533',2.4);
    dot(g,1,0,r*.55,'#fff2c9');
    g.restore();
  }
  for(const [id,k,x,y] of s.pick) {
    g.save();g.translate(x,y+Math.sin(t*5+id)*3);
    sprite(g,m,'pick'+k,86,86,c=>pickupArt(c,k));
    g.restore();
  }
}
export function plasma(g,x,y,tx,ty,c,w) {
  line(g,[x,y,tx,ty],c+'3e',w*3);
  line(g,[x,y,tx,ty],c,w*1.42);
  line(g,[x,y,tx,ty],'#fff',w*.55);
}
export function lightning(g,x,y,tx,ty,c,seed,w) {
  const pts=[x,y],n=Math.ceil(distance(tx-x,ty-y)/56);
  for(let j=1;j<n;j++) {
    pts.push(mix(x,tx,j/n),mix(y,ty,j/n)+Math.sin(seed*7+j*991)*9);
  }
  pts.push(tx,ty);
  line(g,pts,c+'66',w*2.5);line(g,pts,c,w*1.4);line(g,pts,'#fff',w*.61);
}
function guns(g,s,p,i,t) {
  if(!p.h)return;
  const c=COLOR[i],age=s.tick-p.last[0],tx=p.last[1],ty=p.last[2];
  const sx=p.x+48,sy=p.y;
  const power=p.m[7]*.84;
  if(s.combo>0){
    const target=s.boss||s.e.filter(e=>e[2]<1265).map(e=>({x:e[2],y:e[3]}))[0]||{x:1115,y:330};
    const dx=Math.max(80,target.x-sx),slope=(target.y-sy)/dx;
    const yp=clamp(sy+slope*(1360-sx),-180,900);
    plasma(g,sx,sy,1360,yp,c,18+Math.sin(t*23)*3);
    for(const k of [-1,1])lightning(g,sx,sy+k*16,1360,yp+k*16,c,t*1.8+k,3);
    glow(g,target.x,target.y,91,'#fff8d8bf');star(g,target.x,target.y,47,'#fff',8,.28,'',0,t*4);
    return;
  }
  if(age<5) {
    if(i===0) {
      const f=clamp((age+1)/4.5,0,1),tail=Math.max(0,f-.15);
      const x=mix(sx,tx,f),y=mix(sy,ty,f);
      const ax=mix(sx,tx,tail),ay=mix(sy,ty,tail);
      line(g,[sx,sy,x,y],'#ffa84247',2+power);
      plasma(g,ax,ay,x,y,s.boost?'#ef9eff':'#ff8a21',4.4+power);
      star(g,x,y,9+power,'#fffcec');
    } else {
      g.save();g.globalAlpha=1-age*.17;
      if(tx>1300)plasma(g,sx,sy,sx+192+age*140,ty,c,3+power);
      else lightning(g,sx,sy,tx,ty,s.boost?'#cf92ff':c,age,4+power);
      if(p.last.length>3)lightning(g,tx,ty,p.last[3],p.last[4],c,age+4,3.3);
      g.restore();
    }
    if(age<3) {glow(g,sx,sy,34,c+'d9');star(g,sx,sy,14,'#ffffdb');}
    if(tx<1300){
      const f=(age+1)/5;
      g.save();g.translate(tx,ty);g.globalAlpha=1-f;
      for(let j=0;j<6;j++){
        g.rotate(TAU/6+.24);
        line(g,[7+10*f,0,13+23*f,0],j%2?c:'#fffbcc',2.8);
      }
      star(g,0,0,14,'#fffcc8');g.restore();
    }
  }
}
function pilotArt(g,s,p,i,fx,t) {
  const m=fx.mem,c=COLOR[i],own=fx.seat===i,other=s.p[1-i];
  const animate=!fx.reduceMotion;
  g.save();g.translate(p.x,p.y);
  if(!p.h) {
    g.save();g.rotate(-.35);g.globalAlpha=.52;
    sprite(g,m,'pilot'+i,150,111,b=>flier(b,i));g.restore();
    dot(g,0,0,65,'#19223abd','#ff7764',3);
    dot(g,0,0,121,'#4bfbb21f','#71ffba94',2.4);
    arc(g,0,0,64,-Math.PI/2,-Math.PI/2+TAU*p.rescue/162,'#83ffba',7);
    path(g,'M-6-32H6V-20H18V-8H6V4H-6V-8H-18V-20H-6Z','#83ffb6');
    label(g,own?'待救援':'靠近救援',0,26,22,'#fff');
    g.restore();return;
  }
  if(p.m[4] && s.pick.some(a=>distance(a[2]-p.x,a[3]-p.y)<145+110*p.m[4])) {
    arc(g,0,0,84,t,t+4,'#ffe587b0',2.5);
    arc(g,0,0,91,t+3,t+5,'#fffde87d',2);
  }
  if(p.g) {
    dot(g,0,0,78,radial(g,0,0,79,'#6deeff00','#3bcdff0f','#81edff8c'),'#cffffd',3.5);
    for(let k=0;k<3;k++)arc(g,0,0,83,t*2+k*2.09,t*2+k*2.09+.76,'#5dfcff',4);
    if(s.p[1].m[8])dot(g,0,0,89,null,'#87ffdbad',2);
  }else if(p.immune && !p.run) {
    dot(g,0,0,69,null,'#fff7bdaf',2.8);
  }
  if(p.hurt)glow(g,0,0,93,'#ff386ec5');
  const aim=own&&m.stick?m.stick.y*3.55:p.vy;
  const slope=clamp(aim/1450,-.31,.31);
  if(own&&m.action&&fx.now-m.action.at<.17){
    const z=(fx.now-m.action.at)/.17;
    g.save();g.globalAlpha=.81*(1-z);dot(g,0,0,53+z*44,null,c,3.5);g.restore();
  }
  g.save();g.rotate(slope);
  const fire=p.s?'#c080ff':c;
  const dashing=p.run||own&&m.evade&&fx.now-m.evade.at<.19;
  const len=(dashing?181:69)+Math.sin(t*39)*11;
  const engines=i===0?[0]:[-20,20];
  for(const y of engines) {
    const x=i===0?-45:-36;
    poly(g,[x,y-8,x-len,y,x,y+8],linear(g,x-len,y,x,y,[fire+'00',fire,'#fff']));
    poly(g,[x,y-4,x-len*.71,y,x,y+4],'#fffce2');
  }
  if(animate)for(let j=0;j<5;j++){
    const f=(t*4+j*.2)%1;
    const x=-49-len*f,y=Math.sin(t*14+j*34)*(i?23:6);
    line(g,[x,y,x-12,y+2],fire+'88',2.5);
  }
  if(dashing)for(let j=-2;j<=2;j++)line(g,[-70,j*20,-215-Math.cos(t*40+j)*45,j*21],c+'a8',3);
  const recoil=clamp((4-(s.tick-p.last[0]))/4,0,1);
  g.translate(-recoil*(i?2.3:3.5),0);
  sprite(g,m,'pilot'+i,150,111,b=>flier(b,i));
  armaments(g,p,i,t,s);
  if(!i) {
    oval(g,54,-2,6,24,'#fff9c323','#ffefad96',1.4);
    oval(g,54,-2,2.5,Math.abs(Math.cos(t*48))*25+1,'#fffbe3bf');
  }else {
    for(const sign of [-1,1]){
      g.save();g.translate(-28,sign*20);g.rotate(-sign*.29);
      oval(g,0,0,14+Math.sin(t*34)*1.2,5,null,'#cfffff',1.9);g.restore();
    }
  }
  if(p.hurt)glow(g,0,0,54,'#ffc4abd1');
  g.restore();
  for(let j=0;j<p.m[0];j++){
    const a=t*2.18+j*TAU/p.m[0],x=Math.cos(a)*82,y=Math.sin(a)*52;
    g.save();g.translate(x,y);drone(g,i);g.restore();
    if(s.tick-p.dr[0]<4)plasma(g,x,y,p.dr[1]-p.x,p.dr[2]-p.y,'#75ffb6',2.4);
  }
  for(let j=0;j<p.o;j++) {
    const a=-t*1.69+j*TAU/p.o;
    const x=Math.cos(a)*72,y=Math.sin(a)*65;
    star(g,x,y,13,'#7af8ff',4,.52,'#274e89',2,a);
    dot(g,x,y,4,'#fff');
  }
  // Place tags outward when pilots cross rather than covering a cockpit.
  const sepX=Math.abs(other.x-p.x),sepY=other.y-p.y;
  if(own||Math.hypot(sepX,sepY)>161){
    const away=sepX<131&&Math.abs(sepY)<163&&sepY<0;
    const below=p.y<193||(p.y<455&&away);
    const by=(below?1:-1)*(own?79:74)+(animate?Math.sin(t*4.65)*1.9:0);
    const offset=sepX<129&&Math.abs(sepY-by)<62;
    const bx=offset?clamp(other.x>p.x?-102:102,51-p.x,877-p.x):0;
    if(own){
      if(bx)line(g,[0,by*.53,bx,by],'#132442',4.4);
      if(bx)line(g,[0,by*.53,bx,by],c,2.1);
      else poly(g,[-9,by*.85,9,by*.85,0,by*.7],c,'#182745',2);
      box(g,bx-43,by-14,86,28,13,'#0e203cde',c,1.7);
      label(g,'我·'+NAMES[i],bx,by,20,c);
    }else{
      box(g,bx-29,by-13,58,26,12,'#0f2247cf');label(g,'队友',bx,by,20,c);
    }
  }
  g.restore();
}
export function actors(g,s,fx,t) {
  rings(g,s,fx,t);
  warnings(g,s,t);
  const [a,b]=s.p,bond=236+(a.m[5]+b.m[5])*62;
  if(a.h && b.h && inRange(a,b,bond)){
    const c=linear(g,a.x,a.y,b.x,b.y,[COLOR[0],COLOR[1]]);
    g.save();g.globalAlpha=.7;line(g,[a.x,a.y,b.x,b.y],c,3.8);
    for(let i=0;i<4;i++) {
      const z=(t*.84+i/4)%1;
      star(g,mix(a.x,b.x,z),mix(a.y,b.y,z),5.5,'#fffde4');
    }
    if(a.m[5]+b.m[5]>0) {
      g.setLineDash([5,7]);line(g,[a.x,a.y-8,b.x,b.y-8],c,2.5);
    }
    g.restore();
  }
  foes(g,s,fx,t);
  for(let i=0;i<2;i++)guns(g,s,s.p[i],i,t);
  for(const i of [1-fx.seat,fx.seat])pilotArt(g,s,s.p[i],i,fx,t);
}


// High-contrast green-gold cores and a pilot-specific silhouette differentiate
// beneficial hoops from hostile red zones, even without colour recognition.
function rings(g,s,fx,t){
  if(!s.gate)return;
  const [ax,ay,bx,by,lit,time]=s.gate;
  for(let i=0;i<2;i++){
    const x=i?bx:ax,y=i?by:ay,c=COLOR[i],done=!!(lit&(1<<i)),local=fx.seat===i;
    g.save();g.translate(x,y);
    if(done)g.globalAlpha=.42;
    glow(g,0,0,99,c+'99');
    dot(g,0,0,62,'#10244758','#15224c',11);
    dot(g,0,0,62,null,done?'#a4fcd7':c,5.5);
    arc(g,0,0,51,-TAU/4,-TAU/4+TAU*time/650,'#fff7d5',3);
    for(let j=0;j<4;j++){
      const a=j*TAU/4+t*.51;
      star(g,62*Math.cos(a),62*Math.sin(a),9,'#fffbd4',4,.48,'#14223d',1.8);
    }
    if(done)line(g,[-22,0,-5,14,21,-17],'#affddd',7);
    else{
      g.save();g.translate(0,-10);g.scale(.44,.44);
      sprite(g,fx.mem,'pilot'+i,150,111,h=>flier(h,i));g.restore();
      label(g,local?'我':'队友',0,26,21,'#fffbd8','center',840,'#142642');
    }
    if(!done&&local&&distance(s.p[i].x-x,s.p[i].y-y)>145){
      const dx=s.p[i].x-x,dy=s.p[i].y-y;
      g.rotate(Math.atan2(dy,dx));
      for(let j=0;j<2;j++){
        const q=81+j*19+(1-(t*1.4)%1)*17;
        line(g,[q+9,-10,q,0,q+9,10],'#1c2349',7);
        line(g,[q+9,-10,q,0,q+9,10],c,3.4);
      }
    }
    g.restore();
  }
}
function armaments(g,p,i,t,s){
  const c=COLOR[i],age=s.tick-p.last[0],v=clamp((4-age)/4,0,1);
  for(const d of [-1,1]){
    g.save();g.scale(1,d);g.translate(i?-9:-17,i?19:21);g.rotate(-.18);
    // Active modules change emitter geometry, not just the colour of shots.
    const gun=p.m[7]+p.m[9],role=p.m[8];
    if(gun||role){
      const r=15+gun*2;
      box(g,-18,-1,34,8,3,'#1c294a','#141733',1.9);
      box(g,-13,0,r,4.5,2,c);
      if(gun) {
        const x=2+r/3-v*4;
        box(g,x-8,-1,23,5,1.5,'#8fa0c4','#151d36',1.5);
        line(g,[x-3,0,x+13,0],'#fff4b8',1.2);
        if(age<3)star(g,x+18,1,6,'#fffdd7');
      }
      if(role){
        if(i) {
          line(g,[-25,6,-15,12,4,6],'#26305d',5);
          line(g,[-25,6,-15,12,4,6],'#6cf7fd',2.5);
          dot(g,-15,11,3,'#e3ffff');
        } else {
          for(let j=0;j<role;j++){
            const x=-14+j*7;
            box(g,x,5,6,5,2,'#ff7c35','#371e45',1.6);
            dot(g,x+3,7.3,1.7,'#fffada');
          }
        }
      }
    }
    g.restore();
  }
}
