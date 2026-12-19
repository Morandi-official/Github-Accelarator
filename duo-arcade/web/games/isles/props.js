// Sunlit island flora, field finds, landmarks and the harbour. Local origin at the roots.
const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
const pearl='#fff7da', sun='#ffe7a0', amber='#efaa43', teal='#197781';
function rng(seed) {
  let v=(Math.imul(seed|0,15485863)+31783589)>>>0;
  return ()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296);
}
function draw(g,p,c,stroke,width=1) {
  if(c){g.fillStyle=c;g.fill(p);}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(p);}
}
function path(g,d,c,stroke,width) {draw(g,new Path2D(d),c,stroke,width);}
function poly(g,points,c,stroke,width) {
  const p=new Path2D();
  for(let j=0;j<points.length;j+=2)p.lineTo(points[j],points[j+1]);
  p.closePath();draw(g,p,c,stroke,width);
}
function line(g,c,width,...points) {
  const p=new Path2D();
  for(let j=0;j<points.length;j+=2)p.lineTo(points[j],points[j+1]);
  draw(g,p,null,c,width);
}
function oval(g,x,y,w,h,c,stroke,width,r=0) {
  const p=new Path2D();p.ellipse(x,y,w,h,r,0,TAU);draw(g,p,c,stroke,width);
}
function box(g,x,y,w,h,c,r=0,stroke,width){
  const p=new Path2D();p.roundRect(x,y,w,h,r);draw(g,p,c,stroke,width);
}
function gradient(g,x1,y1,x2,y2,...colors){
  const a=g.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
  return a;
}
function vert(g,y1,y2,...colors){return gradient(g,0,y1,0,y2,...colors);}
function glow(g,x,y,r,c){
  const a=g.createRadialGradient(x,y,0,x,y,r); a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');
  box(g,x-r,y-r,2*r,2*r,a);
}
function local(g,x,y,sx,sy,a,fn) {
  g.save();g.translate(x,y);g.rotate(a);g.scale(sx,sy);fn();g.restore();
}
function glint(g,x,y,r,c) {
  local(g,x,y,r,r,0,()=>path(g,'M0 -1 Q.05 -.05 .74 0 Q.05 .05 0 1 Q-.05 .05 -.74 0 Q-.05 -.05 0 -1',c));
}
function leaf(g,x,y,w,h,a,c) {
  const u=cos(a),v=sin(a),q=w*u,m=w*v,r=h*v,n=h*u;
  const p=new Path2D();p.moveTo(x-q,y-m);
  p.quadraticCurveTo(x-.3*q+1.45*r,y-.3*m-1.45*n,x+q,y+m);
  p.quadraticCurveTo(x+.2*q-1.5*r,y+.2*m+1.5*n,x-q,y-m);
  draw(g,p,c);
}
function grass(g,r,x,y,w,k=1) {
  for(let j=0;j<Math.ceil(w*.32);j++){
    const a=r()*2.9-2.93,l=(3+r()*6)*k;
    const dx=x+(r()-.5)*w;
    leaf(g,dx+cos(a)*l*.6,y+sin(a)*l*.76,l,1.2+r()*1.8,a,['#176356','#3c8755','#92bd48','#b5d44a'][j%4]);
  }
}
function bloom(g,x,y,r,c=pearl){
  for(let i=0;i<5;i++){
    const a=i*TAU/5+.2;
    oval(g,x+r*cos(a)*.56,y+r*sin(a)*.43,r*.48,r*.34,c,null,0,a);
  }
  oval(g,x,y,r*.3,r*.26,'#ef9b25');
}
const canopies=[
  ['#113f4c','#15584e','#18744b','#42943d','#77b63d','#acd348','#d6ea66','#f1fa9a'],
  ['#633858','#974b6c','#c7668b','#de7597','#ef8ba5','#ffafbe','#ffd0cc','#fff3d9'],
  ['#3b2947','#613449','#942f41','#c03b39','#eb5832','#ff8340','#ffad42','#ffd45a'],
  ['#103d4d','#0f5652','#166a51','#258350','#3b9951','#66b445','#95ce52','#c5e865']
];
// Each tuft has a cool shadow mass, faceted sunlit crown and small broken leaf edges.
function tuft(g,r,x,y,w,h,p,b=0) {
  const tone=i=>p[Math.min(7,Math.max(0,i+b))];
  const lobe=(x,y,w,h,c)=>{
    const points=[];
    for(let j=0;j<15;j++){
      const a=(j+.17)*TAU/15,d=.8+r()*.22;
      points.push(x+w*d*cos(a),y+h*d*sin(a));
    }
    poly(g,points,c);
  };
  lobe(x,y+2,w,h,tone(0));
  for(let j=0;j<10;j++){
    const a=j*TAU/10;
    lobe(x+cos(a)*w*.73,y+sin(a)*h*.64,w*(.22+r()*.12),h*.39,tone(j<5?1:3));
  }
  lobe(x-w*.06,y-h*.08,w*.94,h*.89,gradient(g,x-w*.47,y-h,x+w*.1,y+h,tone(5),tone(3),tone(1)));
  for(let j=0;j<7;j++){
    const dx=(j%4-1.6)*.42+(r()-.5)*.12,dy=(j<4?-.53:-.02)+r()*.2;
    lobe(x+dx*w,y+(dy+dx*dx*.45)*h,w*.38,h*.44,vert(g,y+(dy-.4)*h,y+(dy+.5)*h,tone(j<4?5:4),tone(j<4?3:2)));
  }
  const count=Math.ceil(w*h/4.4)+28;
  for(let j=0;j<count;j++) {
    const a=r()*TAU, d=Math.sqrt(r());
    const u=cos(a)*d,v=sin(a)*d;
    const x1=x+w*u,y1=y+h*v;
    const k=Math.floor(3.1-2.45*v-u*1.55+1.7*r()+.85*sin(u*8+v*3));
    const size=w*.077+1.8*r();
    leaf(g,x1,y1,size,size*.62,a*.32+r()*2-1.9,tone(k));
    if(j%5===0)leaf(g,x1+size*.89,y1-1.3,size*.75,size*.39,a+.6,tone(k+1));
  }
}
function fruit(g,x,y,r) {
  line(g,'#493e27',1.1,x,y,x+.8,y-r*1.43);
  oval(g,x+.5,y+.5,r,r*1.13,'#773936');
  oval(g,x,y,r,r*1.06,vert(g,y-r,y+r,'#ffd264','#fa6934','#bf2530'));
  oval(g,x-r*.33,y-r*.41,r*.32,r*.24,'#ffefb8');
  leaf(g,x+r*.71,y-r*1.16,r*.93,r*.34,-.34,'#cbd947');
}
function trunk(g,ash=false){
  const wood=ash?['#e09658','#995444','#5f3543','#38283d']:['#bd8150','#89563d','#563e3a','#2f3946'];
  path(g,'M-28 -2 Q-6 -9 -9 -35 C-10 -59 -31 -60 -42 -93 L-35 -97 Q-31 -67 -8 -62 Q-15 -97 -8 -116 L1 -118 Q-6 -69 5 -54 Q33 -68 36 -94 L42 -86 C43 -53 11 -53 11 -36 Q9 -14 29 -5 L16 -6 L21 -1 Q9 -1 6 -5 L2 1 L-16 0 L-12 -5 Z',gradient(g,-18,-23,18,-28,...wood));
  path(g,'M-23 -3 Q-5 -8 -7 -31 Q-10 -54 -27 -64 Q-10 -56 -4 -47 L0 -25 L-3 -31 L-7 -9Z',wood[0]);
  path(g,'M-5 -3 Q2 -25 -3 -51 Q1 -43 3 -31 L3 -14 L7 -8 L0 -11Z',wood[1]);
  path(g,'M10 -6 Q1 -33 9 -46 L25 -59 Q12 -39 13 -27 L10 -33Z',wood[3]);
  path(g,'M-11 -5 Q-3 -10 -4 -26 M-29 -72 Q-21 -61 -7 -57 M16 -54 Q31 -65 36 -75',null,'#edb75e',1.5);
  path(g,'M-2 -9 Q4 -21 0 -36 M14 -7 Q11 -15 12 -25',null,wood[3],1.6);
}
function tree(g,r,type) {
  const red=type===2, pink=type===1,p=canopies[type];
  if(r()>.48)g.scale(-1,1);
  const sx=red?.91:pink?1.05:1;
  g.scale(sx,red?.88:pink?.925:1);
  const back=[[-39,-96,29,22],[-9,-112,36,22],[32,-104,30,28],[45,-80,21,17],[-24,-80,24,14]];
  for(const [x,y,w,h] of back)tuft(g,r,x,y,w,h,p,-1);
  trunk(g,red);
  path(g,'M2 -48 Q-13 -52 -19 -83 M20 -59 Q56 -70 56 -94 M-24 -62 Q-48 -58 -56 -76',null,red?'#563645':'#564341',4);
  if(red) {
    path(g,'M-44 -80 L-55 -100 L-57 -123 L-47 -104 L-48 -119 L-41 -102 L-14 -92 M43 -70 L58 -91 L63 -121 L51 -96 L46 -117 L43 -91', '#633844');
    path(g,'M-19 -2 Q10 -15 -2 -32 Q-24 -53 -17 -64 L-41 -80 Q-12 -68 -10 -78 Q-17 -51 4 -48 C29 -41 19 -28 13 -18 L16 -14 L7 -15 Q9 -5 23 -2 L12 0 L0 -6Z',gradient(g,-15,-30,19,-33,'#ad6a46','#70363b','#352639'));
    path(g,'M-4 -10 Q14 -26 -4 -35 Q-16 -40 -15 -55 Q-11 -43 -3 -43 Q15 -36 12 -26 Q9 -16 -4 -10Z','#df703f');
    path(g,'M13 -17 Q33 -36 28 -50 L44 -63 L39 -78 L49 -60 L40 -54 L51 -51 L37 -51 Q32 -29 13 -17Z','#553342');
    line(g,'#e48e46',1.3,21,-29,31,-47,39,-55);
    path(g,'M-33 -47 L-50 -73 L-72 -85 L-56 -72 L-63 -68 L-51 -69Z','#583547');
  }
  const crown=[[-25,-132,30,23],[23,-131,31,24],[47,-105,26,24],[-50,-108,23,20],[-4,-147,33,24],[-29,-114,30,25],[9,-118,33,27],[31,-94,25,20],[-11,-92,25,19],[-46,-86,21,17]];
  for(let j=0;j<crown.length;j++) {
    const [x,y,w,h]=crown[j];
    if(red&&j%3===1)continue;
    const k=red?.72:.9+r()*.12;
    tuft(g,r,x+r()*4-2+(red?j===4?18:-2:0),y+r()*5-2.5+(red?j===5?-12:4:0),w*k,h*k,p,j===4?1:j>6?-1:0);
    if(!pink&&!red&&r()>.39) {
      const fx=x+(r()-.5)*w;
      fruit(g,fx,y+.54*h,3.6+r());
      if(j%3===0)fruit(g,fx+6,y+.43*h,3.2);
    }
    if(pink) {
      for(let m=0;m<5;m++)bloom(g,x+(r()-.5)*w*1.3,y+(r()-.63)*h*1.28,1.5+1.8*r(),m%3===0?'#ffd8d8':'#ffe7df');
    }
  }
  grass(g,r,-17,-1,19,.57);grass(g,r,15,-2,22,.64);
  if(red||pink)for(let j=0;j<12;j++)
    leaf(g,(r()-.5)*99,-r()*13,1+r()*2,1.2,r()*2-1,p[4+j%4]);
}
function pine(g,r) {
  const p=canopies[3];
  path(g,'M-18 -1 L-7 -14 L-5 -71 L6 -58 L7 -14 L16 -2 L8 -5 L2 0Z',gradient(g,-8,-20,9,-20,'#d49554','#7d533b','#374045'));
  grass(g,r,5,-2,34);
  for(let layer=0;layer<6;layer++) {
    const y=-31-layer*23,w=56-layer*6.6, h=layer===5?48:64;
    const x=(r()-.5)*6;
    const pts=[x,y-h];
    for(let j=0;j<=12;j++){
      const d=j/6-1;
      pts.push(x-w*d,y-14*d*d-r()*7,x-w*d+w/15,y-14*d*d-7-r()*8);
    }
    poly(g,pts,gradient(g,x-w*.5,y-h,x+w*.25,y,p[5],p[3],p[0]));
    for(let j=0;j<11;j++) {
      const dx=((j%2?1:-1)*(1-j*.092));
      const xx=x+dx*w,yy=y-dx*dx*11-r()*7;
      const a=layer===5?.58:1;
      const br=[x+dx*w*.16,y-h+7,xx-dx*w*.25,yy-22*a,xx,yy-6,xx+dx*2*a,yy+2,xx-2*dx,yy,xx-7*dx,yy-2,xx-10*dx,yy+2,xx-15*dx,yy-7];
      poly(g,br,gradient(g,xx-5,yy-19,xx+3,yy,dx<0?p[5]:p[3],dx<0?p[3]:p[1]));
      for(let k=0;k<22;k++) {
        const t=r(), nx=xx*(1-t*.64)+x*t*.64;
        const tone=Math.min(7,Math.max(1,Math.floor(3+(t-.38)*3-1.5*dx+r()*1.8)));
        leaf(g,nx+r()*10-5,yy-t*h*.57+r()*7-5,2+r()*3,1.1,Math.sign(dx)*(.5+r()*.8),p[tone]);
      }
    }
  }
  path(g,'M-6 -172 L0 -196 L6 -174 L2 -176 L1 -164Z','#5ea548');
  line(g,'#cde86d',1.4,-4,-177,0,-195);
}
function palm(g,r) {
  if(r()>.5)g.scale(-1,1);
  path(g,'M-7 -2 Q21 -51 -12 -120 L-22 -117 Q6 -55 -23 -1 Z',gradient(g,-20,-36,1,-31,'#e2b267','#9c6a43','#523b3e'));
  for(let j=0;j<11;j++) {
    const t=j*.092, y=-7-106*t;
    const x=-13+54*t*(1-t);
    path(g,'M'+(x-7)+' '+(y-5)+'q4 3 14 1 l-1 4 q-7 4 -13 -5','#684741');
    line(g,'#edb775',1.5,x-7,y-4,x-4,y-1,x+2,y);
  }
  grass(g,r,-14,-2,35);
  const fronds=[[-47,-25],[-6,-42],[46,-34],[79,-16],[85,27],[-57,20],[35,35],[-24,41],[16,43]];
  for(let j=0;j<fronds.length;j++){
    const [u,v]=fronds[j], x0=-15,y0=-113,d=Math.sign(u);
    const midx=x0+u*.65,midy=y0-25+(v<0?v*.4:0),x2=x0+u,y2=y0+v;
    const point=(i,a,b,c)=>a*(1-i)**2+2*b*(1-i)*i+c*i*i;
    for(let n=0;n<14;n++){
      const t=n/14;
      const x=point(t,x0,midx,x2),y=point(t,y0,midy,y2);
      const l=(4+sin(t*Math.PI)*16)*(n===0?.42:1);
      for(const sign of [-1,1]){
        const angle=Math.atan2((midy-y0)*(1-t)+(y2-midy)*t,(midx-x0)*(1-t)+(x2-midx)*t)+sign*d*(.48+r()*.63);
        const dx=cos(angle)*l,dy=sin(angle)*l;
        const ex=x+dx,ey=y+dy+5;
        const fill=sign>0?['#11564f','#146b50','#278549'][j%3]:['#77b343','#9ecb37','#4c9b43'][j%3];
        poly(g,[x-d*4,y,x+dx*.75-4*d,y+dy*.4,ex,ey,x+dx*.4+3*d,y+dy*.3,x+d*4,y],fill);
        if(n%2===0)line(g,sign>0?'#59a255':'#d6ec72',.85,x,y,x+dx*.7,y+dy*.6,ex,ey);
      }
    }
    path(g,'M-15 -113 Q'+midx+' '+midy+' '+x2+' '+y2,null,'#b6d856',1.5);
  }
  for(const [x,y] of [[-20,-106],[-8,-103],[-16,-97]])oval(g,x,y,6,7,gradient(g,x-4,y-6,x+4,y+5,'#e5b552','#96522d','#603a35'));
}
function boulder(g,x,y,w,h,moss,r) {
  local(g,x,y,w/30,h/34,0,()=>{
    path(g,'M-30 -6 L-22 -25 L-10 -34 L10 -32 L26 -19 L30 -5 L14 0 L-12 -1Z',gradient(g,-22,-25,17,-5,'#e5ddb7','#a1adac','#536983'));
    path(g,'M-22 -25 L-10 -34 L10 -32 L15 -25 L0 -18 L-16 -20Z','#eddfb7');
    path(g,'M0 -18 L15 -25 L25 -19 L21 -5 L8 -1 L-5 -6Z','#7c8c9b');
    path(g,'M12 -3 L18 -13 L24 -14 L26 -19 L30 -5Z','#495c76');
    path(g,'M-24 -15 L-17 -20 L0 -18 L-9 -16 L-12 -9 L-13 -16Z','#fff2d1');
    path(g,'M-30 -6 L-24 -6 L-21 -14 L-20 -5 L-13 -1Z','#798993');
    path(g,'M6 -10 L15 -16 L10 -16 L15 -24 L8 -15 L11 -15Z','#60778b');
    path(g,'M0 -18 L15 -25 L21 -22',null,'#fff0c9',1.1);
    if(moss) {
      path(g,'M-17 -29 L-11 -34 L9 -33 L13 -29 L8 -28 L4 -24 L-8 -24Z','#7aa64b');
      for(let j=0;j<17;j++) leaf(g,r()*23-13,-30+r()*7-4,2+r()*3,1.2,r()-.55,j%2?'#87bb4c':'#c5d955');
    }
  });
}
function crystal(g,x,y,h,w,a,green=false){
  const c=green?['#e0fffa','#84fff1','#26cfc2','#238eb2','#334e92']:['#f5ffff','#8ffaff','#29c5fe','#3084df','#4746ac'];
  local(g,x,y,w/10,h/40,a,()=>{
    path(g,'M-10 -25 L0 -40 L10 -25 L8 -6 L0 0 L-8 -5Z',vert(g,-40,0,c[0],c[2],c[4]),c[1],.8);
    path(g,'M-10 -25 L0 -40 L-2 -21Z',c[0]);
    path(g,'M0 -40 L10 -25 L-2 -21Z',c[1]);
    path(g,'M-10 -25 L-2 -21 L0 0 L-8 -5Z',vert(g,-23,0,c[1],c[3]));
    path(g,'M-2 -21 L10 -25 L8 -6 L0 0Z',vert(g,-25,0,c[2],c[4]));
    path(g,'M-2 -21 L7 -23 L-1 -14 L-8 -10Z','#ffffff8b');
    path(g,'M-9 -24 L-2 -21 L0 -2 M-2 -21 L9 -25',null,'#ecffff',.72);
    path(g,'M8 -19 L6 -7 L3 -4 L6 -15Z',c[1]);
    glint(g,-6,-27,4,c[0]);
  });
}
function rock(g,r,ore) {
  if(!ore){
    if(r()>.5)g.scale(-1,1);
    boulder(g,-6,-4,33,47+r()*8,true,r);
    boulder(g,20,-1,20,26,false,r);
    boulder(g,-22,0,15,14,false,r);
    grass(g,r,-29,0,21,.65);
    grass(g,r,10,0,22,.51);
    return;
  }
  boulder(g,0,-5,38,33,false,r);
  glow(g,0,-43,45,'#4ceaf86b');
  crystal(g,-17,-22,40,10,-.45,true);
  crystal(g,1,-22,58,16,.115);
  crystal(g,17,-13,46,12,.45);
  crystal(g,-5,-12,33,10,-.26,true);
  boulder(g,14,0,21,18,false,r);boulder(g,-20,0,18,18,false,r);
  grass(g,r,-27,0,21,.43);
  glint(g,-10,-60,7,pearl);glint(g,23,-40,4,pearl);
}
function berry(g,r){
  const p=canopies[0];
  for(const [x,y,w,b]of [[0,-39,23,1],[19,-26,22,0],[-20,-28,21,0],[3,-18,22,-1]])
    tuft(g,r,x,y,w,w*.93,p,b);
  for(const [x,y]of [[-5,-44],[-24,-30],[18,-30],[0,-16]]) {
    fruit(g,x,y,5);fruit(g,x+7,y+3,4);
    if(r()>.47)fruit(g,x+8,y-4,3.9);
  }
  grass(g,r,0,-2,73,.67);
}
function herb(g,r) {
  grass(g,r,0,-1,38,.8);
  for(let j=0;j<17;j++) {
    const a=r()*2.62-2.88;
    const u=r()*8+10,x=cos(a)*u,y=sin(a)*u;
    leaf(g,x*.65,y*.83,u*.6,2+r()*2,a,['#217151','#509c40','#b6ce38'][j%3]);
  }
  for(const [x,y,k]of [[-14,-23,5],[5,-31,7],[13,-17,6],[-4,-17,4]]) {
    line(g,'#4a8a3f',1.5,0,0,x*.33,y*.6,x,y);
    glow(g,x,y,11,'#ffde4a8a');
    bloom(g,x,y+1,k,'#e27620');
    bloom(g,x,y,k,'#ffd341');oval(g,x-1,y-1,k*.38,k*.31,'#fff7ae');
  }
  glint(g,-4,-31,4,pearl);
}
function chest(g) {
  const brass=gradient(g,-23,-54,-19,0,'#fff4af','#ffb944','#aa5425','#ffc45b');
  path(g,'M-37 -14 L-36 -42 Q-36 -61 -15 -60 L26 -52 Q37 -50 37 -36 L36 -10 L15 -1Z','#643b39','#63313a',2);
  path(g,'M-36 -34 L15 -25 L15 -1 L-37 -9Z',vert(g,-34,-1,'#a64d27','#742f25'));
  path(g,'M15 -28 L37 -35 L36 -9 L15 -1Z','#663438');
  for(let k=0;k<3;k++)line(g,'#d17b3c',1.5,-34,-31+8*k,14,-23+8*k);
  path(g,'M-36 -35 Q-38 -61 -16 -60 L26 -52 Q13 -52 15 -26Z',vert(g,-58,-29,'#ffc16a','#cb572a','#872e24'));
  path(g,'M-32 -51 L14 -42 M-35 -44 L13 -36',null,'#f3a54c',1.6);
  for(const x of [-29,8])local(g,x,x===8?-3:-9,1,1,0,()=>{
    path(g,'M-4 0 L-4 -30 Q-3 -47 8 -50 L15 -49 Q3 -49 2 -30 L2 1Z',brass);
    oval(g,-1,-7,1.2,1.2,'#71372c');
  });
  path(g,'M-38 -37 L15 -28 L38 -36 L38 -30 L15 -21 L-38 -31Z',brass);
  path(g,'M-37 -12 L15 -4 L37 -12 L36 -8 L15 0 L-37 -8Z',brass);
  path(g,'M-17 -35 L-10 -39 L-2 -33 L-3 -21 L-11 -16 L-18 -23Z','#ffca52','#9b5429',1.5);
  oval(g,-10,-29,2.9,3,'#733737');
  line(g,'#733737',2.7,-10,-28,-10,-23);
  glint(g,-21,-51,6,pearl);glint(g,13,-25,4,pearl);
}
function tent(g,r) {
  path(g,'M-72 -9 L-21 -91 M-5 -90 L73 -19 M-40 -81 L-54 -24',null,'#955f3b',1.8);
  path(g,'M-67 -10 L-15 -98 L41 -78 L68 -20 L18 -4Z','#b5522e','#7c4736',2);
  path(g,'M-16 -96 L43 -79 Q48 -48 68 -21 L18 -5 Q1 -61 -16 -96',gradient(g,-12,-92,45,-12,'#ffcf61','#f39b38','#c96831'));
  path(g,'M-15 -95 Q-41 -36 -68 -9 L17 -4Z',gradient(g,-48,-51,10,-18,'#ffe998','#ffc858','#d86829'));
  path(g,'M-16 -78 Q-36 -41 -51 -9 L8 -5Z',vert(g,-77,-6,'#562944','#983a2c','#ffb544'));
  path(g,'M-16 -76 Q-28 -20 -46 -9 L-59 -10 Q-43 -24 -16 -76 M-16 -76 Q-14 -46 -4 -14 L9 -5Z','#fff2ac');
  path(g,'M-16 -95 Q1 -52 18 -6 L69 -21 M-14 -95 L42 -80',null,'#ffe895',3);
  path(g,'M9 -86 Q17 -46 35 -17 M28 -83 Q35 -52 54 -22',null,'#ffedab94',2);
  for(const x of [-72,-60,17,70])line(g,'#79433a',3.2,x,-15,x-1,-2);
  line(g,'#784632',4,-18,-101,16,-5);
  line(g,'#975232',4,-12,-102,-66,-8);
  line(g,'#f7db92',2,-14,-100,-60,-13);
  path(g,'M-16 -99 L-49 -107 L-41 -98 L-52 -92 L-19 -92Z','#d74535');
  glow(g,-20,-24,31,'#ffb331cc');
  oval(g,-22,-16,8,2,'#ffe58c');
  grass(g,r,-53,-3,22,.57);grass(g,r,48,-10,40,.65);
}
function fireplace(g,r) {
  for(let i=0;i<7;i++)boulder(g,26*cos(i*TAU/7),-10+10*sin(i*TAU/7),9,9,false,r);
  for(let j=0;j<3;j++)local(g,0,-13,1,1,j*.55-.55,()=>{
    box(g,-28,-5,55,10,vert(g,-5,5,'#ce8042','#58322f'),4);
    oval(g,24,0,5,5,'#dd9353','#704331',1);
    oval(g,24,0,3,3,null,'#b4653a',1);
  });
  glow(g,0,-33,38,'#ffaf13bd');
  path(g,'M-4 -14 Q-21 -18 -17 -46 L-9 -36 Q-15 -50 1 -72 Q0 -57 12 -48 L16 -56 Q26 -25 10 -16Z',vert(g,-71,-15,'#ffb43e','#ff6728','#e8351e'));
  path(g,'M-5 -15 Q-15 -23 -9 -36 L-4 -31 Q3 -43 2 -56 Q19 -25 5 -14Z','#ffdc46');
  path(g,'M-3 -14 Q-9 -19 3 -35 Q11 -17 3 -14Z','#fffabe');
  for(let k=0;k<7;k++) {
    const x=r()*48-24,y=-31-r()*39;
    leaf(g,x,y,1+r()*1.8,1,-1.2,'#ffdc60');
  }
}
const stone=['#fff2c2','#d9cfac','#abb6b0','#8496a9','#52677e','#344d67'];
function block(g,x,y,w,h,trim=false) {
  local(g,x,y,w/100,h/20,0,()=>{
    path(g,'M-50 -6 L-50 -15 L-27 -20 L29 -20 L50 -15 L50 -6 L28 0 L-29 0Z',gradient(g,-50,-17,38,-4,stone[1],stone[2],stone[3],stone[4]));
    path(g,'M-50 -15 L-27 -20 L29 -20 L50 -15 L27 -9 L-28 -9Z',trim?'#ffdb70':stone[0]);
    path(g,'M-50 -14 L-28 -9 L-28 0 L-50 -6Z',trim?'#d69436':stone[1]);
    path(g,'M27 -9 L50 -15 L50 -6 L27 0Z',trim?'#926035':stone[4]);
    path(g,'M-28 -9 L27 -9 L27 0 L-28 0Z',trim?'#ebb04c':stone[2]);
    line(g,'#fff4cb',1.5,-49,-15,-28,-9,27,-9,49,-15);
    line(g,'#3a577450',1.4,-10,-8,-10,-1);
  });
}
function post(g,x,y,w,h,r,broken=false) {
  local(g,x,y,w/40,1,0,()=>{
    block(g,0,0,53,17);
    block(g,0,-8,44,13);
    const top=broken?[-19,-h+8,-11,-h,-1,-h+6,6,-h+2,18,-h+10]:[-19,-h,18,-h];
    poly(g,[-19,-16,...top,18,-16,10,-13,-11,-13],gradient(g,-19,0,18,0,stone[0],stone[1],stone[2],stone[3],stone[4]));
    poly(g,[-19,-16,-19,-h+9,-11,-h+7,-11,-13],stone[0]);
    poly(g,[10,-13,10,-h+9,18,-h+11,18,-16],stone[4]);
    for(let n=0;n<(h-20)/22;n++){
      const yy=-20-n*22;
      line(g,stone[3],1,-18,yy-2,-10,yy,10,yy,17,yy-2);
      line(g,'#efe9c8',1,-17,yy,-9,yy+1,3,yy+1);
      for(let j=0;j<5;j++){
        const x=-16+r()*29,y=yy+r()*12;
        line(g,j%2?'#fff8cb73':'#55658040',1,x,y,x+1+r()*3,y-.5);
      }
    }
    path(g,'M-2 -28 L-6 -33 L-3 -43 L-5 -49 L0 -44 L-2 -34 L4 -27 L1 -23Z',stone[3]);
    if(broken) {
      poly(g,[...top,11,-h+14,-11,-h+10],stone[0]);
    } else {
      block(g,0,-h+21,42,11,true);block(g,0,-h+14,49,15);
    }
  });
}
function vine(g,r,x,y,len,w=1) {
  line(g,'#326d43',1.4,x,y,x-3,y+len*.4,x+2,y+len*.7,x-1,y+len);
  for(let k=0;k<len/3;k++){
    const t=k*3/len;
    const s=w*(1.1-.4*t);
    const sign=k%2?-1:1;
    leaf(g,x+sign*(2+r()*4)*s+sin(t*7)*2,y+len*t,(4+r()*2)*s,(2+r()*1.3)*s,sign*.65,['#215e52','#539d46','#82b846','#b1cf43'][k%4]);
  }
}
function tower(g,r) {
  block(g,0,-1,122,33);
  block(g,0,-14,101,27);
  block(g,0,-26,85,20,true);
  path(g,'M-38 -42 L-24 -133 L24 -133 L38 -42 L22 -35 L-22 -35Z',gradient(g,-29,-82,30,-81,...stone));
  path(g,'M-38 -42 L-24 -132 L-14 -128 L-21 -35Z',stone[0]);
  path(g,'M21 -35 L14 -127 L25 -131 L38 -41Z',stone[4]);
  for(let j=0;j<6;j++){
    const y=-50-j*12,w=35-j*1.77;
    line(g,'#52677e63',1,-w,y-5,-w*.59,y,w*.59,y,w,y-5);
    line(g,'#fff2c29a',.8,-w,y-4,-w*.59,y+1,0,y+1);
    const x=j%2?-16:-11;line(g,'#71899b8c',1,x,y,x,y-10);
  }
  path(g,'M-10 -41 L-7 -116 L0 -124 L7 -116 L10 -41Z','#245573','#ecbc5c',3);
  path(g,'M0 -49 L-4 -76 L0 -111 L4 -76Z','#59e6fd');
  glint(g,0,-78,8,pearl);
  path(g,'M-28 -116 L-23 -106 L-19 -113 L-3 -117 L15 -108 L25 -112 L25 -122Z','#31577745');
  for(const y of [-58,-76,-94]){
    path(g,'M-16 '+y+'l2 -4 l2 4 l-2 4Z','#f4b13f');
    path(g,'M12 '+y+'l2 -4 l2 4 l-2 4Z','#1e697b');
  }
  for(const d of [-1,1])local(g,d*35,-22,d,1,0,()=>{
    path(g,'M-11 -5 L-4 -48 L2 -56 L9 -42 L16 -8 L7 -2Z',gradient(g,-8,0,10,0,stone[1],stone[3],stone[4]));
    path(g,'M-4 -47 L2 -58 L10 -42 L4 -37Z',sun);
    block(g,5,1,29,14);
  });
  block(g,0,-116,60,15,true);
  block(g,0,-125,82,21);
  block(g,0,-134,95,19,true);
  for(const d of [-1,1]) local(g,38*d,-139,d,1,0,()=>{
    path(g,'M-9 0 L-14 -9 L-5 -14 L4 -47 L9 -18 L5 -3Z',gradient(g,-8,0,9,0,stone[0],stone[2],stone[4]),stone[4],1);
    path(g,'M-6 -15 L4 -47 L-1 -13 L-9 -2Z',sun);
    path(g,'M3 -41 L5 -22 L8 -18 L4 -32Z',pearl);
    vine(g,r,2,2,19,.42);
  });
  glow(g,0,-178,47,'#38e8ffc7');
  oval(g,0,-178,30,8,null,'#a8fbff',1.4,-.2);
  oval(g,0,-179,26,37,null,'#fff6b48d',1,-.42);
  crystal(g,0,-150,68,19,0);
  glint(g,11,-195,9,pearl);glint(g,-28,-154,5,pearl);
  path(g,'M-51 -15 L-28 -9 L28 -9 L55 -15',null,'#54617c',1.3);
  path(g,'M-9 -26 L0 -31 L9 -26 L0 -20Z','#3f8584','#ead482',1.4);
  vine(g,r,-23,-123,46,.7);vine(g,r,-34,-126,25,.52);
  grass(g,r,-41,-8,34,.62);grass(g,r,37,-6,26,.78);
}
function ruin(g,r) {
  if(r()>.5)g.scale(-1,1);
  post(g,-33,-6,31,106,r);
  post(g,38,-1,28,58,r,true);
  path(g,'M-47 -112 L-42 -128 L-9 -133 L7 -129 L2 -121 L17 -118 L-3 -112 L-11 -101 L-43 -99Z',gradient(g,-16,-130,-18,-104,stone[0],stone[2],stone[4]));
  path(g,'M-47 -114 L-41 -127 L-6 -133 L8 -129 L1 -121 L-23 -118Z',stone[0]);
  line(g,stone[1],2,-35,-112,-11,-112);
  path(g,'M-13 -117 L-3 -114 L-10 -108Z','#fce7ac');
  for(const [x,y,l]of [[-49,-117,35],[-37,-121,55],[-27,-119,28],[-6,-125,21],[29,-54,17],[44,-58,26]])vine(g,r,x,y,l,.87);
  boulder(g,-3,-2,22,24,true,r);boulder(g,21,-1,13,13,false,r);
  grass(g,r,-33,-3,43,.95);grass(g,r,32,0,48,.78);
}
function portal(g,r) {
  block(g,0,-1,127,27);block(g,0,-12,108,19);
  glow(g,0,-77,72,'#80d8ffbd');
  path(g,'M-39 -24 L-39 -86 Q-36 -126 0 -136 Q39 -123 39 -86 L39 -24Z',vert(g,-129,-21,'#4945aa','#3769dc','#40c9f6','#c7ffff'),'#c6faff',3);
  oval(g,3,-65,25,39,null,'#e2ffffa3',1.4,.36);
  oval(g,-4,-68,23,47,null,'#d6fffdaa',1.3,-.39);
  path(g,'M-31 -45 Q-32 -100 9 -106 Q28 -109 29 -71 Q29 -89 11 -96 Q-23 -92 -31 -45Z','#afffff99');
  glow(g,0,-74,37,'#c0ffffed');
  path(g,'M0 -103 L6 -78 L16 -70 L5 -65 L0 -40 L-5 -65 L-16 -70 L-5 -78Z','#e0ffff');
  for(let j=0;j<14;j++)glint(g,r()*57-28,-26-r()*74,1+r()*3,pearl);
  for(const d of [-1,1])post(g,46*d,-8,26,90,r);
  for(let j=0;j<9;j++) {
    const a1=Math.PI+.009+j*Math.PI/9,a2=a1+Math.PI/9-.015;
    const ring=(a,k)=>[cos(a)*(k?59:36),-92+sin(a)*(k?57:36)];
    const pts=[...ring(a1,0),...ring(a1,1),...ring(a2,1),...ring(a2,0)];
    poly(g,pts,vert(g,Math.min(pts[3],pts[5]),Math.max(pts[1],pts[7]),stone[j<6?0:1],stone[2],stone[j<4?3:4]),stone[4],1);
    line(g,sun,2,...ring(a1,1),...ring(a2,1));
  }
  path(g,'M0 -164 L19 -145 L13 -126 L0 -112 L-13 -126 L-19 -145Z',gradient(g,-13,-151,10,-133,sun,amber,'#af632c'),pearl,1.5);
  crystal(g,0,-122,33,10,0,true);
  vine(g,r,-42,-132,32,.65);vine(g,r,50,-100,36,.56);
  grass(g,r,-48,-10,31,.65);grass(g,r,47,-9,22,.66);
}
const timber='#80422e', beam='#552f33';
function windowBox(g,x,y,w,h,lit=false) {
  local(g,x,y,w/20,h/27,0,()=>{
    path(g,'M-11 0 L-11 -18 C-11 -31 11 -31 11 -18 L11 0Z','#633937',pearl,3);
    path(g,'M-8 -2 L-8 -17 C-8 -28 8 -28 8 -17 L8 -2Z',vert(g,-21,-4,...(lit?['#ffb028','#fff7a8']:['#244661','#4c8ea1'])));
    path(g,'M-7 -17 L6 -20 L-8 -5Z','#fff9d14d');
    line(g,sun,1.6,0,-24,0,-2);
    line(g,sun,1.4,-9,-13,9,-13);
    box(g,-14,0,28,4,timber);
    box(g,-14,-1,28,1.4,'#f1b96b');
  });
}
function door(g,x,y,w,h) {
  local(g,x,y,w/38,h/51,0,()=>{
    path(g,'M-20 0 L-20 -31 C-20 -58 20 -58 20 -31 L20 0Z',beam,pearl,3);
    path(g,'M-16 0 L-16 -31 C-16 -53 16 -53 16 -31 L16 0Z',vert(g,-42,0,'#67333c','#b86934'));
    for(let n=-2;n<=2;n++)line(g,timber,1.6,n*6,-35,n*6,0);
    path(g,'M-12 -30 C-11 -46 11 -46 12 -30Z','#fbbb4f',sun,1.5);
    line(g,timber,1.8,0,-42,0,-30);line(g,timber,1.3,-9,-39,0,-30,9,-39);
    line(g,beam,2,-15,-24,15,-24);line(g,beam,2,-15,-6,15,-6);
    oval(g,9,-16,3,3,'#ffdc78',timber,1);
    box(g,-24,0,48,6,stone[3],1);box(g,-24,0,48,2,stone[0],1);
  });
}
function tileRoof(g,r,corners,rows,cols,dim=false) {
  // Bilinear tile placement follows the projected pitch and ridge of the roof.
  const [a,b,c,d]=corners;
  const point=(u,v)=>a.map((n,k)=>(n*(1-u)+b[k]*u)*(1-v)+(d[k]*(1-u)+c[k]*u)*v);
  const clay=dim?['#88373a','#9d4039','#b84935','#d55e39']:['#e57335','#f69245','#e9622f','#db542b'];
  poly(g,corners.flat(),dim?'#77303a':'#b5462e',beam,3);
  for(let row=rows-1;row>=0;row--) {
    const v0=row/rows,v1=(row+1)/rows;
    for(let col=0;col<cols;col++){
      const u=col/cols,u1=(col+1)/cols;
      const t1=point(u,v0),t2=point(u1,v0),b1=point(u,v1),b2=point(u1,v1);
      const cp=point((u+u1)*.5,v1);
      const p=new Path2D();p.moveTo(...t1);p.lineTo(...t2);p.lineTo(...b2);
      p.quadraticCurveTo(cp[0],cp[1]+4.6,...b1);p.closePath();
      draw(g,p,clay[Math.floor(r()*4)],dim?'#652e38':'#a83b27',.62);
      line(g,dim?'#ef8651':'#ffb760',1.26,...t1,...b1,cp[0],cp[1]+1.1);
      if(r()>.78)line(g,'#ffe095ad',1,...point(u+.017,v0+.05),...point(u+.017,v1));
    }
  }
  line(g,dim?'#e28b55':'#ffbf6d',3,...a,...b);
}
function chimney(g,r,x,y,w,h) {
  local(g,x,y,w/25,h/50,0,()=>{
    path(g,'M-12 0 L-12 -41 L1 -43 L12 -40 L12 -4Z',gradient(g,-12,-18,11,-18,'#df9461','#b87352','#7b4740'));
    path(g,'M2 0 L2 -42 L12 -40 L12 -5Z','#6f4040');
    for(let k=0;k<6;k++){
      const yy=-5-6*k;
      line(g,'#874d39',1.3,-11,yy,2,yy-1,10,yy+1);
      line(g,'#f7c283',1,-11,yy+1,-2,yy);
      const x=k%2?-7:-1;line(g,'#974e3f',1,x,yy,x,yy-6);
    }
    block(g,0,-37,32,12);
    oval(g,0,-46,11,2,'#53393a');
  });
}
function stucco(g,r,x,y,w,h) {
  for(let k=0;k<w*h/105;k++){
    const x1=x+r()*w,y1=y+r()*h;
    box(g,x1,y1,1+r()*6,1+r()*2,k%3===0?'#c296704f':'#fffade75',.8);
  }
}
function cottage(g,r,forge) {
  // The long ridge recedes to the right over a short gable-facing entrance.
  const stoneWall=forge?['#b78d70','#947462','#625361']:['#ffedbd','#ffe5a3','#d4986c'];
  path(g,'M-84 -22 L-84 -94 L-42 -160 L8 -95 L8 -6Z',vert(g,-120,-7,...stoneWall),beam,2);
  path(g,'M8 -94 L86 -109 L86 -26 L8 -6Z',gradient(g,10,-50,88,-53,...(forge?['#523e46','#775959','#534151']:['#a98a75','#c4b28c','#8a7f7e'])),beam,2);
  stucco(g,r,-78,-91,76,63);
  path(g,'M-83 -23 L7 -8 L85 -28 L85 -20 L7 -2 L-83 -15Z',stone[3]);
  path(g,'M-83 -25 L7 -10 L85 -30',null,stone[1],4);
  path(g,'M-83 -94 L-38 -155 L8 -90 L8 -67 L-83 -81Z','#9c543430');
  for(const x of [-82,6,84])line(g,timber,5,x,-98,x,x===6?-8:-24);
  path(g,'M-83 -91 L7 -77 L85 -92 M-40 -145 L-40 -99 M-80 -87 L-58 -69 M7 -79 L-14 -65',null,timber,5);
  path(g,'M-82 -94 L7 -80 L85 -95',null,'#f5b062',1.5);
  windowBox(g,-40,-95,18,24,forge);
  if(forge) {
    path(g,'M-70 -24 L-70 -53 C-70 -84 -12 -81 -12 -49 L-12 -14Z',vert(g,-67,-18,'#46293a','#7b2630','#f75419'),stone[2],5);
    for(let j=0;j<6;j++) {
      const a=Math.PI+j*Math.PI/6;
      const x=-42+30*cos(a),y=-48+25*sin(a);
      line(g,stone[4],2,x,y,x+4*cos(a),y+5*sin(a));
    }
    local(g,-41,-22,.62,.67,0,()=>fireplace(g,r));
    box(g,-74,-25,66,8,'#4a363b',2);box(g,-73,-25,65,2,'#d98249',1);
    windowBox(g,56,-58,17,23,true);
    // Smith's anvil
    local(g,45,-2,1,1,0,()=>{
      box(g,-20,-20,39,21,gradient(g,-16,-14,14,-10,'#ca7d41','#774339','#563640'),4);
      line(g,beam,3,-20,-13,19,-13);
      path(g,'M-21 -19 L-9 -25 L-14 -32 Q-25 -32 -35 -42 L23 -42 L20 -32 L12 -30 L7 -24 L19 -20Z',vert(g,-43,-17,'#82929e','#485061','#31364d'));
      path(g,'M-35 -42 L-6 -46 L26 -45 L23 -40Z','#c9d2cc');
      line(g,sun,1.8,-32,-42,22,-42);
    });
  } else {
    door(g,-36,-19,33,48);
    windowBox(g,28,-42,17,27,true);
    windowBox(g,65,-49,17,27,false);
    box(g,12,-41,32,8,timber,1);
    for(let j=0;j<14;j++)leaf(g,12+32*r(),-40-r()*7,5,2,r()*3,j%2?'#34854c':'#84b944');
    for(let j=0;j<7;j++)bloom(g,13+j*4,-45+r()*4,2.7,j%2?'#fc7663':pearl);
    windowBox(g,-68,-49,13,18,false);
  }
  tileRoof(g,r,[[-41,-155],[34,-149],[94,-99],[6,-83]],5,9,true);
  if(!forge)chimney(g,r,45,-126,21,53);
  else {
    path(g,'M-42 -157 L26 -151 L49 -124 L62 -118 L50 -91 L11 -83Z','#2e415c8f');
    path(g,'M14 -105 L40 -111 L54 -128 L67 -112 L90 -108 L85 -103 L15 -93Z','#30283b80');
    path(g,'M17 -98 L17 -144 L39 -145 L41 -120 L32 -121 L30 -136 L25 -136 L25 -99Z','#603b33');
    path(g,'M18 -98 L18 -144 L38 -144 L38 -122 L35 -122 L35 -140 L22 -140 L22 -98Z','#ea9947');
    line(g,sun,1.1,19,-102,19,-142,36,-142);
    chimney(g,r,58,-90,43,81);
    for(const y of [-121,-142]){
      path(g,'M36 '+y+'l25 -3 l17 3 v6 l-18 -3 l-24 3Z','#484555');
      line(g,'#b89971',1.2,37,y,61,y-3,78,y);
      oval(g,44,y+2,1.4,1.4,amber);
      oval(g,67,y,1.4,1.4,amber);
    }
  }
  tileRoof(g,r,[[-46,-158],[-35,-156],[-84,-84],[-98,-89]],7,2);
  path(g,'M-93 -83 L-41 -156 L9 -79 L95 -96',null,beam,6);
  path(g,'M-94 -89 L-41 -160 L11 -84 L94 -100',null,'#ffab58',4);
  path(g,'M-41 -158 L34 -152 L47 -141',null,'#ffcf78',4);
  path(g,'M-47 -152 L-41 -164 L-34 -152 L-41 -146Z',sun,timber,1);
  if(!forge) {
    // Dormer
    path(g,'M21 -110 L21 -125 L31 -140 L45 -127 L45 -114Z','#ffe2a8',beam,2);
    windowBox(g,33,-115,10,13,true);
    path(g,'M17 -123 L31 -143 L50 -125 L62 -127 L46 -145 L31 -143Z','#de572a',beam,1.5);
    path(g,'M18 -124 L31 -143 L49 -126',null,'#ffb85e',3);
  }
  if(forge){
    path(g,'M-82 -87 L-43 -140 L-2 -84 L-42 -91Z','#56464a');
    path(g,'M-76 -86 L-43 -133 L-8 -85Z',gradient(g,-44,-133,-22,-92,'#785044','#874331','#502f31'));
    path(g,'M-42 -132 L-42 -93',null,'#b67c49',2.5);
    path(g,'M-65 -110 L-16 -104 L-15 -82 L-64 -89Z','#412c35','#db8f3b',2);
    path(g,'M-55 -106 L-22 -102 L-23 -86 L-56 -90Z','#704231');
    local(g,-39,-95,1,1,.74,()=>{
      box(g,-2,-5,4,15,amber,1);
      box(g,-10,-7,20,6,'#ffd275',1);
    });
    for(const x of [-59,-50,-41,-32,-23])line(g,'#6d3934',2,x,-25,x,-20);
    line(g,'#ffb236',2,-16,-45,-16,-35);
    glint(g,-15,-49,4,sun);
  }else{
    path(g,'M-83 -85 L-81 -67 L-73 -82 L3 -70 L3 -77Z','#66393433');
    for(let k=0;k<4;k++) {
      const x=13+18*k,y=-17-4*k;
      line(g,'#a77252',1,x,y,x,y+7);
    }
    path(g,'M10 -78 L10 -29 L14 -35 L15 -59 L43 -69 L43 -79Z','#63484a4a');
    path(g,'M-22 -54 L-10 -61 L5 -56 L-2 -51Z','#6d482525');
    line(g,timber,2.3,-10,-62,2,-66);
    line(g,beam,1.8,-8,-61,-8,-55);
    box(g,-13,-56,10,12,'#663839',2);
    box(g,-11,-54,6,8,'#ffdd62',1);
    glow(g,-8,-50,10,'#ffd23f95');
  }
  // Each shop has a distinctive street silhouette. A copper rain gutter
  // hangs above the tailor, and spare sword blanks lean against the forge.
  if(forge){
    for(let j=0;j<3;j++)local(g,9+j*9,-6-j*3,1,1,.09*j-.12,()=>{
      path(g,'M-3 -2 L-4 -32 L0 -40 L4 -32 L2 -2Z',vert(g,-36,-3,'#e2f5fa','#739ab2','#334760'),beam,1.3);
      line(g,'#f8fff7',1.25,0,-39,1,-8);line(g,amber,2.5,-6,-10,6,-10);
    });
    box(g,1,-15,35,8,'#7a3731',2,'#4a2c3e',1.3);
    line(g,amber,1.2,4,-12,31,-12);
    vine(g,r,78,-99,47,.82);
  }else{
    path(g,'M12 -80 L85 -93 L95 -79 L19 -63Z','#52293664');
    for(let j=0;j<7;j++){
      const x=10+j*10.7,y=-82-j*1.94;
      local(g,x,y,1,1,-.18,()=>{
        const c=j%2?'#ffffde':'#209589',d=j%2?'#f1c888':'#146477';
        path(g,'M0 0 H11 L16 11 H5Z',vert(g,0,12,c,d,c),d,.75);
        path(g,'M5 11 H16 V14 Q11 20 5 14Z',d,'#744337',.68);
        line(g,sun,.96,5,11,16,11);
      });
    }
    box(g,53,-41,26,7,timber,1);
    for(let j=0;j<10;j++)leaf(g,53+27*r(),-40-r()*4,5,2,r()*3,j%2?'#34854c':'#84b944');
    for(let j=0;j<6;j++)bloom(g,56+j*3.8,-45+r()*3,2.6,j%2?'#fc7653':pearl);
    vine(g,r,80,-88,35,.63);
    path(g,'M-65 -84 Q-45 -64 -12 -77',null,beam,1.8);
    for(let j=0;j<4;j++){
      const x=-62+j*12;
      poly(g,[x,-81+6*sin(j),x+9,-77+4*sin(j),x+5,-68+6*sin(j)],j%2?'#248d95':'#eb7037',sun,.85);
    }
  }
  vine(g,r,-78,-85,29,.8);
  grass(g,r,-68,-12,47,.76);grass(g,r,71,-18,36,.66);
  tuft(g,r,-72,-20,17,14,canopies[0]);
  for(let k=0;k<8;k++)bloom(g,-84+r()*24,-17-r()*9,1.7+1.2*r(),k%2?'#ff865b':pearl);
}
function mill(g,r,split=false) {
  block(g,0,-1,119,29);block(g,0,-13,105,20);
  path(g,'M-50 -25 L-31 -177 L31 -177 L50 -25 Q4 -6 -50 -25Z',gradient(g,-36,-97,41,-97,'#ffefbf','#f6dba2','#e8b886','#826966'));
  stucco(g,r,-30,-144,55,112);
  for(let j=0;j<9;j++){
    const x=j%2?-34:30,y=-34-r()*81;
    box(g,x,y,6+r()*5,2+r()*3,'#ba7754a3',1);
  }
  path(g,'M-38 -123 Q12 -99 37 -129 L38 -119 Q10 -92 -41 -112Z','#956c5080');
  door(g,-12,-23,32,45);
  windowBox(g,24,-56,13,18,true);
  windowBox(g,-21,-93,13,20,false);
  // Observation walk and rail
  path(g,'M-59 -116 L-43 -125 L-42 -113 L42 -113 L43 -125 L59 -116 L53 -109 L0 -100 L-52 -109Z','#714034');
  path(g,'M-60 -118 Q0 -97 60 -118 L60 -110 Q0 -86 -60 -110Z',timber);
  path(g,'M-59 -118 Q0 -94 59 -118 M-57 -133 Q0 -110 57 -133',null,'#e0974c',3);
  for(let j=-4;j<=4;j++){
    const x=j*14,y=-105-11*(j/4)**2;
    line(g,timber,2.5,x,y,x,y-15);
    line(g,timber,3,x,y+6,x*.78,y+15);
  }
  path(g,'M-47 -174 Q-40 -204 -4 -217 Q23 -212 44 -180 L45 -171 Q4 -154 -47 -174Z',gradient(g,-27,-208,35,-170,'#ffae49','#d84e29','#8f372c','#61313a'));
  path(g,'M-44 -177 Q0 -161 43 -177 M-37 -192 Q-11 -182 31 -192 M-23 -206 Q-6 -198 18 -204',null,'#f9aa58',2.5);
  line(g,timber,3,-5,-211,-5,-249);
  path(g,'M-5 -247 Q8 -252 17 -244 Q27 -239 38 -247 Q31 -223 15 -230 Q7 -235 -5 -230Z','#e54930');
  line(g,sun,1.5,-2,-244,10,-244,24,-238);
  oval(g,-5,-249,3.5,3.5,sun);
  // A pointed, verdigris cap and one stained glass porthole.
  path(g,'M-46 -173 Q-37 -205 -5 -218 Q33 -205 44 -174 Q0 -154 -46 -173Z',gradient(g,-34,-209,30,-173,'#6fd4b1','#219c9d','#176482','#17304f'),beam,1.4);
  for(let i=-2;i<=2;i++){
    const x=i*17;
    path(g,'M-5 -217 Q'+(x-5)+' -201 '+x+' '+(-164-1.8*i*i),null,i<0?'#d6f2bc':'#7dc1aa',1.55);
  }
  path(g,'M-45 -174 Q0 -156 43 -175 M-36 -192 Q-7 -182 31 -193',null,'#f9c767',2.9);
  oval(g,19,-76,9,9,beam,sun,1.8);oval(g,19,-76,6.5,6.5,teal);
  line(g,sun,1.5,19,-82,19,-70);line(g,sun,1.4,13,-76,25,-76);
  for(const side of [-1,1]){
    vine(g,r,side*39,-110,31+8*r(),.73);
    vine(g,r,side*46,-111,21,.57);
  }
  grass(g,r,-45,-8,32,.82);grass(g,r,46,-7,32,.72);
  tuft(g,r,42,-15,16,14,canopies[0]);
  if(!split)local(g,-3,-52,1,1,0,()=>millSails(g,r,-.65));
}
function millSails(g,r,a=0){
  g.save();g.translate(3,52);
  for(let j=0;j<4;j++)local(g,-3,-164,1,1,a+j*TAU/4,()=>{
    path(g,'M2 -28 L2 -102 L25 -102 L19 -28Z',gradient(g,0,-64,23,-63,'#f4cc82','#fff3c4','#fffbdc'),timber,2);
    path(g,'M7 -33 L7 -96 L21 -96 L17 -33Z',null,'#e6a441',1);
    line(g,'#884d31',5,0,-5,0,-108);
    line(g,'#ffc670',1.3,-1,-5,-1,-108);
    for(let k=0;k<6;k++)line(g,'#b26d37',1.7,-2,-29-k*14,21+k,-29-k*14);
    line(g,beam,1.75,-3,-48,23,-95);
    line(g,amber,1.28,-2,-48,24,-95);
    path(g,'M2 -99 L25 -99 L24 -86 L14 -82 L2 -87Z','#18817e',timber,.9);
    path(g,'M2 -97 L24 -97 M5 -90 L15 -86 L22 -88',null,sun,1.3);
    glint(g,14,-92,4,pearl);
    path(g,'M8 -61 L14 -69 L21 -61 L14 -53Z','#e58a36',sun,1.6);
    oval(g,14,-61,2.9,2.9,teal);
    line(g,'#e8bf82',1.4,0,-34,-30,-5);
    oval(g,0,-103,2.3,2.3,sun,timber,.74);
  });
  oval(g,-3,-164,15,15,beam);
  oval(g,-4,-165,12,12,gradient(g,-13,-174,2,-155,sun,'#ba6927'));
  oval(g,-4,-165,7.3,7.3,teal,beam,1.3);
  glint(g,-4,-165,7.4,pearl);
  for(let j=0;j<8;j++)oval(g,-4+cos(j*.785)*10,-165+sin(j*.785)*10,1.17,1.17,sun);
  g.restore();
}
function ship(g) {
  path(g,'M-67 -43 L-50 -51 L8 -54 L67 -37 L27 -16 L-34 -16Z',vert(g,-50,-17,'#7b4834','#df9244'),beam,2);
  path(g,'M-64 -37 L-16 -152 L61 -37 M-47 -42 L-12 -145 L38 -39',null,'#633739',1.6);
  line(g,timber,5,-14,-164,-14,-33);
  line(g,sun,1.4,-15,-165,-15,-43);
  path(g,'M-13 -165 Q-25 -160 -30 -166 Q-38 -170 -50 -165 L-42 -158 L-51 -151 Q-38 -157 -30 -151 Q-23 -147 -14 -151Z','#df4832');
  oval(g,-14,-166,3.5,3.5,sun);
  path(g,'M-20 -134 Q-42 -114 -62 -59 Q-45 -68 -22 -61Z',gradient(g,-59,-99,-19,-86,'#fff4bd','#fff8dc','#d7b37f'),timber,1.5);
  path(g,'M-27 -124 Q-41 -96 -57 -65',null,'#d78542',2.5);
  path(g,'M-9 -142 Q52 -110 57 -53 Q25 -68 -10 -52 Q9 -103 -9 -142Z',gradient(g,48,-117,-5,-80,'#ffd786','#fffbe2','#fff5c4','#dfb576'),timber,1.8);
  path(g,'M-3 -135 Q42 -102 48 -62 M-5 -59 Q17 -70 48 -62',null,'#ebad53',3);
  path(g,'M-7 -130 Q13 -115 11 -61 M-2 -132 Q31 -100 29 -65',null,'#cf935858',1.5);
  path(g,'M21 -109 Q23 -96 37 -93 Q23 -88 22 -75 Q19 -87 6 -89 Q18 -96 21 -109Z','#239097');
  glint(g,21,-92,8,sun);
  path(g,'M-53 -58 L-48 -39 L-44 -38 L-46 -56 M37 -56 L46 -38 L49 -39 L40 -56',null,'#84513a',1.3);
  line(g,'#ad5e30',4,-15,-52,59,-56);
  for(let y=-41;y<-32;y+=4)line(g,'#7d5032',.9,-45,y,22,y-2);
  path(g,'M-16 -92 L-38 -50 L-25 -40 M-14 -97 L-33 -51 L-23 -43',null,'#875136',1.2);
  for(let j=0;j<6;j++)line(g,'#8a613a',1,-20-j*3,-81+j*6,-22-j*3,-85+j*6);
  path(g,'M-67 -46 Q-29 -26 22 -34 L71 -44 Q59 -7 29 -3 Q-17 3 -50 -11Z',vert(g,-45,-3,'#a65a30','#713633','#483244'),beam,2);
  path(g,'M-66 -45 Q-16 -18 71 -43 L66 -35 Q-12 -8 -61 -36Z','#fbb654');
  path(g,'M-58 -22 Q-17 -1 58 -21 L53 -16 Q-13 3 -54 -17Z','#299099');
  path(g,'M-68 -45 Q-17 -17 71 -44 M-53 -19 Q-13 1 52 -17',null,'#ffe09a',2.6);
  for(let k=0;k<5;k++){
    const x=-42+k*22,y=-19-.004*x*x;
    oval(g,x,y,4.5,4,'#283547','#f7b95c',1.8);
  }
  path(g,'M47 -14 Q63 -30 69 -50 L73 -47 L60 -22Z','#ef9b40');
  path(g,'M-55 -19 Q-38 -6 -10 -10 Q12 -9 30 -14',null,'#ffd162',1.2);
  line(g,timber,3,-60,-40,-66,-62);
  line(g,sun,1,-58,-39,-64,-62);
}
function fence(g,r) {
  for(const y of [-31,-16]) {
    poly(g,[-50,y-3,50,y-9,50,y+1,-50,y+7],timber);
    poly(g,[-50,y-4,50,y-10,50,y-3,-50,y+3],'#cf8544');
    line(g,'#ffcf72',2,-49,y-4,49,y-10);
  }
  for(let j=0;j<3;j++) local(g,-39+j*39,-j*3,1,1,(r()-.5)*.11,()=>{
    path(g,'M-6 0 L-7 -44 L1 -49 L7 -44 L7 0Z',gradient(g,-7,-16,7,-16,'#f8b654','#a85a39','#66323a'));
    path(g,'M-7 -44 L1 -49 L7 -44 L-2 -41Z','#ffd68d');
    for(const y of [-29,-14]) oval(g,0,y,1.8,1.8,'#48333a');
  });
  grass(g,r,-39,-1,25,.62);grass(g,r,35,-6,26,.57);
}
function garden(g,r){
  for(let j=0;j<4;j++)tuft(g,r,-44+j*29,-31-r()*9,23,16,canopies[0]);
  for(let j=0;j<23;j++){
    const x=-57+r()*109,y=-38-r()*16;
    bloom(g,x,y,2.3+r()*2.6,['#ff8858','#ffde6c','#fffcdf','#ffc5be'][j%4]);
  }
  fence(g,r);
  for(let j=0;j<6;j++)vine(g,r,-50+j*19,-31-j,11+r()*18,.7);
  grass(g,r,0,-3,88,.89);
  for(let j=0;j<3;j++)bloom(g,-9+j*7,-13+r()*7,3.3,j%2?'#ffd159':pearl);
}
function lamp(g,r) {
  block(g,-7,-1,30,12);
  path(g,'M-17 -9 L-12 -24 L-11 -102 L-3 -103 L-2 -24 L4 -11Z',gradient(g,-15,0,1,0,'#efb157','#9c5a35','#493240'));
  line(g,beam,5,-7,-78,14,-98);line(g,timber,7,-22,-98,24,-98);
  line(g,sun,2,-22,-102,24,-102);
  path(g,'M-17 -104 L-8 -114 L1 -104Z',amber);
  line(g,beam,2.5,15,-98,15,-84);
  glow(g,15,-66,24,'#ffdd66ca');
  path(g,'M5 -76 L24 -76 L22 -56 L9 -56Z',vert(g,-78,-56,'#f89628','#fff695','#ffc039'),beam,1.7);
  path(g,'M1 -74 L15 -88 L29 -74Z',teal,beam,1.5);
  path(g,'M2 -75 L15 -87 L9 -75Z','#65b69b');
  line(g,timber,1.4,15,-74,15,-56);
  line(g,beam,3,7,-55,23,-55);
  glint(g,13,-62,5,pearl);
  vine(g,r,-13,-92,24,.52);grass(g,r,-9,-2,27,.59);
}
export {path,poly,line,oval,box,gradient,vert,glow,local,glint,leaf,grass,bloom,tuft,canopies,block,vine,windowBox,door,tileRoof,chimney,stucco};
const renderers={
  windmill:(g,r)=>mill(g,r,true),sails:millSails,garden,
  tree:(g,r)=>tree(g,r,0),blossom:(g,r)=>tree(g,r,1),ash:(g,r)=>tree(g,r,2),pine,palm,
  rock:(g,r)=>rock(g,r,false),ore:(g,r)=>rock(g,r,true),berry,flower:herb,chest,tent,bonfire:fireplace,
  tower,ruin,portal,hut:(g,r)=>cottage(g,r,false),mill,forge:(g,r)=>cottage(g,r,true),ship,fence,lamp
};
export function drawProp(g,kind,seed=0) {
  if(!Object.hasOwn(renderers,kind))return;
  g.save();
  try {
    g.lineCap='round';g.lineJoin='round';
    renderers[kind](g,rng(seed));
  } finally {g.restore();}
}
