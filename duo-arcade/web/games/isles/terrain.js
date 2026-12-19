import {TAU,clamp,rand,ring,radius,mapFor,land,islands,has,sq,around,gates,finalGates} from './world.js';
import {ell,disk,line,poly,rect,grad,glow,star,arc,pill,pcolors} from './paint.js';
import {drawProp} from './props.js';
import {hearth} from './town.js';
import {drawAnimal} from './wildlife.js';
import {night} from './rules.js';
const {abs,floor,sin,cos,min,max,round,PI,hypot}=Math;
const tile=448;
const shores=new Map(),routes=new WeakMap(),textures=new Map();
function stroke(g,path,c,width){g.lineWidth=width;g.strokeStyle=c;g.stroke(path)}
function paint(g,path,c){g.fillStyle=c;g.fill(path)}
function box(x0,y0,pad=1){
  return {x:x0,y:y0,hit:(x,y,r=0)=>x>=x0-pad-r&&x<=x0+tile+pad+r&&y>=y0-pad-r&&y<=y0+tile+pad+r};
}
function hash(x,y,seed){
  return Math.imul(x+11,73856093)^Math.imul(y+7,19349663)^seed;
}
// A brush anchored outside the tile can still contribute to the image. Neighbouring
// tiles replay those exact world positions and paint in the same order.
function scatter(area,seed,step,pad,fn){
  const margin=pad+2;
  for(let j=floor((area.y-margin)/step);j<=floor((area.y+tile+margin)/step);j++)
    for(let i=floor((area.x-margin)/step);i<=floor((area.x+tile+margin)/step);i++){
      const r=rand(hash(i,j,seed)),x=(i+r())*step,y=(j+r())*step;
      if(area.hit(x,y,pad))fn(x,y,r);
    }
}
function patch(g,x,y,w,h,c){
  g.beginPath();g.moveTo(x-w,y);
  g.bezierCurveTo(x-w*.96,y-h*.6,x-.61*w,y-h*.43,x-w*.49,y-h*.76);
  g.bezierCurveTo(x-w*.15,y-h*1.22,x+w*.42,y-h*.52,x+w*.72,y-h*.42);
  g.bezierCurveTo(x+w*1.13,y-h*.18,x+w*.96,y+h*.43,x+w*.75,y+h*.49);
  g.bezierCurveTo(x+w*.39,y+h*.67,x+.25*w,y+h*.37,x+w*.11,y+h*.7);
  g.bezierCurveTo(x-w*.25,y+h*.96,x-w*.91,y+h*.62,x-w,y);
  g.closePath();g.fillStyle=c;g.fill();
}
// Fine brushwork is a small set of seamless transparent patterns. Their periods
// deliberately differ from the tile size and from the broad, seeded land washes.
function texture(id,w,h,seed,build){
  if(textures.has(id))return textures.get(id);
  const img=document.createElement('canvas');img.width=w;img.height=h;
  const ctx=img.getContext('2d'),rng=rand(seed);
  ctx.lineJoin=ctx.lineCap='round';
  function dots(n,pad,draw){
    for(let j=0;j<n;j++){
      const x=rng()*w,y=rng()*h,s=rng()*4294967296;
      const dx=x<pad?w:x>w-pad?-w:0,dy=y<pad?h:y>h-pad?-h:0;
      draw(ctx,x,y,rand(s),j);
      if(dx)draw(ctx,x+dx,y,rand(s),j);
      if(dy)draw(ctx,x,y+dy,rand(s),j);
      if(dx&&dy)draw(ctx,x+dx,y+dy,rand(s),j);
    }
  }
  build(dots);
  const p=ctx.createPattern(img,'repeat');
  textures.set(id,p);return p;
}
function grass(g,x,y,v,shadow,light){
  poly(g,[x-6*v,y,x-10*v,y-6*v,x-3*v,y-3*v,x-4*v,y-10*v,x+v,y-4*v,
    x+6*v,y-8*v,x+4*v,y-2*v,x+11*v,y-5*v,x+6*v,y],shadow);
  poly(g,[x-4*v,y,x-6*v,y-4*v,x+v,y-2*v,x+4*v,y-6*v,x+3*v,y],light);
}
function daisy(g,x,y,v,c){
  ell(g,x+1,y+v*1.4,v*2.7,v,'#1c56294c');
  ell(g,x,y,v*2.15,v*.98,c);ell(g,x,y,v*1.08,v*1.79,c);
  disk(g,x,y,v*.8,'#efac34');
}
function pebble(g,x,y,w,h,shade,top){
  ell(g,x,y+h*.5,w,h,shade);ell(g,x-w*.08,y,w*.96,h*.91,top);
}
function pasture(a){
  const frost=a.i===4,ash=a.i===3,moon=a.i===7;
  const id=frost?'ice':ash?'ash':moon?'moon':'grass';
  const shade=frost?'#7fa9cd':ash?'#88353a':moon?'#584592':'#347539';
  const pale=frost?'#ffffff':ash?'#ffea8a':moon?'#ffdef9':'#f1ff99';
  return texture(id,671,523,52773,put=>{
    put(184,43,(g,x,y,r,j)=>{
      const w=7+29*r(),h=3+10*r();
      patch(g,x,y,w,h,(j%2?shade:pale)+'15');
    });
    put(380,35,(g,x,y,r,j)=>{
      const c=j%2?pale+'71':shade+'3a',w=1.4+r()*5.1;
      ell(g,x,y,w,.7+r()*1.9,c);
      if(r()<.44)ell(g,x+w+4,y-r()*4,1.2+r()*2,1.3,c);
    });
    put(94,29,(g,x,y,r)=>{
      if(frost||ash&&r()<.6){
        pebble(g,x,y,3+r()*4,1.8+r()*1.5,shade+'78',pale+'84');
        if(frost&&r()<.37)star(g,x+7,y-5,4,pale+'d0');
      }else{
        const v=.43+.74*r();
        ell(g,x,y,v*10,v*2.4,shade+'25');
        grass(g,x,y,v,shade+'6c',pale+'ac');
        if(r()<.48)grass(g,x+10,y+3,v*.66,shade+'78',pale+'a0');
      }
    });
    if(!frost&&!ash)put(17,33,(g,x,y,r,j)=>{
      const c=j%5===0?'#fff7db':j%3===0?'#ffb6aa':'#ffe779';
      for(let n=0;n<2+(j%3);n++)daisy(g,x+r()*19-9,y+r()*10-5,1.05+r()*1.12,c);
    });
  });
}
function oceanStrokes(){
  return texture('sea',859,569,18239,put=>{
    put(98,58,(g,x,y,r,j)=>{
      const w=10+r()*35;
      patch(g,x,y,w,5+r()*14,j%2?'#0666a521':'#77fadd1a');
    });
    put(114,52,(g,x,y,r,j)=>{
      const w=7+r()*27,bend=1.4+r()*2.6;
      g.beginPath();g.moveTo(x-w,y+1);
      g.quadraticCurveTo(x-w*.5,y+bend,x,y-1);
      g.quadraticCurveTo(x+w*.33,y+bend,x+w,y);
      g.lineTo(x+w*.28,y+3);g.lineTo(x+1,y+1.7);g.lineTo(x-w*.35,y+3);g.closePath();
      g.fillStyle=j%4?'#b5fff14e':'#d6ffff70';g.fill();
      ell(g,x-w*.36,y+4.5,w*.44,.9,'#0f608a42');
      if(r()<.58)ell(g,x+w*.61,y+6,w*.25,.84,'#a9f7f48c');
    });
    put(204,15,(g,x,y,r,j)=>ell(g,x,y,1.2+8*r(),.65+r(),j%3?'#98f3e649':'#14549530'));
  });
}
function grit(a=null){
  const sand=!a,frost=a?.i===4,ash=a?.i===3;
  const id=sand?'sand':frost?'snow':ash?'clay':'road';
  const deep=frost?'#82adc1':ash?'#8c4932':'#ae733e',pale=frost?'#ffffff':'#fff5bc';
  return texture(id,481,397,9921,put=>{
    put(52,48,(g,x,y,r,j)=>patch(g,x,y,9+r()*29,3+r()*10,(j%2?deep:pale)+'1e'));
    put(248,21,(g,x,y,r,j)=>{
      ell(g,x,y,1+r()*(sand?6:3),.8+1.3*r(),(j%3?pale:deep)+'72');
      if(r()<.35)ell(g,x+6,y+3,1.3,.98,deep+'66');
    });
    put(sand?33:49,28,(g,x,y,r,j)=>{
      const v=r()*2+1.2;
      pebble(g,x,y,1.8*v,v,deep+'83',pale+'ca');
      if(j%3===0)pebble(g,x+v*3,y+3,1.1*v,.6*v,deep+'86',pale+'d1');
    });
  });
}
function ground(g,area,a,w,seed){
  const {x,y}=area;
  const tones=[a.shade+'4d',a.pale+'43',a.shade+'37',a.pale+'38'];
  g.fillStyle=a.land;g.fillRect(x-1,y-1,tile+2,tile+2);
  scatter(area,seed+87291,102,162,(x,y,r)=>{
    const v=r(),size=76+r()*65;
    patch(g,x,y,size,33+55*r(),tones[floor(v*4)]);
    patch(g,x+15,y+3,size*.77,17+r()*29,v>.5?a.pale+'20':a.shade+'24');
  });
  g.fillStyle=pasture(a);g.fillRect(area.x-1,area.y-1,tile+2,tile+2);
  // Cooler shadows, scattered understory, and leaf litter tie props to the ground.
  around(w,{x:x+tile/2,y:y+tile/2},490,o=>{
    if(o.i!==a.i||!area.hit(o.x,o.y,125))return;
    const k=o.kind,tree=k==='tree'||k==='pine'||k==='ash'||k==='blossom'||k==='palm';
    const wall=k==='hut'||k==='tower'||k==='mill'||k==='forge';
    if(!tree&&!wall&&k!=='rock'&&k!=='ruin')return;
    const r=rand(hash(o.x,o.y,seed)),v=tree?84:wall?96:54;
    patch(g,o.x+8,o.y-10,v*1.14,48,'#163a4917');
    patch(g,o.x+11,o.y-4,v*.98,32,'#12443123');
    for(let j=0;j<(tree?10:5);j++){
      const theta=TAU*r(),d=.47+.55*r(),x=o.x+cos(theta)*v*d,y=o.y+sin(theta)*36*d-4;
      if(k==='blossom')ell(g,x,y,3.4,1.9,j%2?'#ffedda':'#ffb7b7');
      if(j%2===0&&a.i!==4)grass(g,x,y,.72+r()*.72,a.shade,a.pale+'cf');
      else ell(g,x+6,y,4.8,1.8,a.pale+'c0');
    }
  });
}
function sea(g,area,seed){
  const x=area.x-1,y=area.y-1;
  g.fillStyle=grad(g,0,18000,'#1e79b2','#209dc2','#2cb3ce','#247fb6');
  g.fillRect(x,y,tile+2,tile+2);
  scatter(area,seed-47594,145,210,(x,y,r)=>{
    const v=103+r()*98,h=26+r()*51;
    const c=r()>.48?'#1354a717':'#51e8da1b';
    patch(g,x,y,v,h,c);patch(g,x-11,y+7,v*.72,h*.56,c);
  });
}
// Clip large land polygons beyond the padded tile border before stroking. The
// extra margin keeps all joins and antialiasing beyond the visible crop.
function clipPath(points,area){
  const left=area.x-20,right=area.x+tile+20,top=area.y-20,bottom=area.y+tile+20;
  for(let i=0;i<4;i++){
    if(!points.length)break;
    const xAxis=i<2,limit=[left,right,top,bottom][i],sign=i%2?-1:1;
    const out=[];
    let prev=points[points.length-1];
    let last=((xAxis?prev.x:prev.y)-limit)*sign;
    for(const p of points){
      const now=((xAxis?p.x:p.y)-limit)*sign;
      if((now>=0)!==(last>=0)){
        const f=last/(last-now);
        out.push({x:prev.x+(p.x-prev.x)*f,y:prev.y+(p.y-prev.y)*f});
      }
      if(now>=0)out.push(p);
      last=now;prev=p;
    }
    points=out;
  }
  const path=new Path2D();if(points.length)loop(path,points);
  return path;
}
function loop(p,points){
  for(let j=0;j<points.length;j++){
    const {x,y}=points[j];
    if(j===0)p.moveTo(x,y);else p.lineTo(x,y);
  }
  p.closePath();
}
// The waterline follows the gameplay coastline exactly. Inner grass and surf use
// their own small, continuous deviations to break up concentric contour bands.
function shoreData(a){
  if(shores.has(a.i))return shores.get(a.i);
  const n=400,edge=ring(a,1,n),bands=[];
  const make=(factor,amplitude=0,dy=0)=>{
    const points=edge.map((p,j)=>{
      const t=j*TAU/n;
      const k=factor+amplitude*(.45*sin(41*t)+.29*cos(73*t)+.21*sin(97*t)+.15*cos(15*t));
      return {x:a.x+(p.x-a.x)*k,y:a.y+(p.y-a.y)*k+dy};
    });
    bands.push({points});
  };
  make(1.145,.022);make(1.108,.019);make(1.054,.012);make(1.021,.006);
  make(1);make(.991,.004);make(.945,.007,17);make(.945,.007,7);make(.945,.007);
  shores.set(a.i,bands);return bands;
}
function shell(g,x,y,v,j){
  if(j%3===0){
    const points=[];
    for(let n=0;n<10;n++){
      const r=v*(n%2?.45:1),a=n*PI*.2+j;
      points.push(x+r*cos(a),y+r*.78*sin(a));
    }
    poly(g,points,'#ed8b68','#d08059',1);
    disk(g,x,y,v*.23,'#ffdf8f');
  }else{
    ell(g,x,y+2,v,v*.44,'#d89d61');
    poly(g,[x-v,y-2,x-v*.6,y-.75*v,x+.35*v,y-.86*v,x+v,y-1,x+.3*v,y+v*.43,x-3,y+v*.36],'#fff3c9','#e9b47a',1);
    line(g,x,y-2,x+.8,y+2,'#efad85',1.4);
  }
}
// Reefs sit below the surface strokes. A few pale tips show through the water
// without looking like collectible crystals or impassable rocks.
function reef(g,x,y,v,side){
  g.save();g.translate(x,y);g.scale(v*side,v);
  patch(g,1,3,42,17,'#0862783d');
  patch(g,-4,2,28,11,'#12587238');
  for(let i=0;i<4;i++){
    const rx=-20+14*i,h=i%2?5:8;
    ell(g,rx,2,h*1.48,h,'#1c81987a');
    ell(g,rx-1,-2,h*1.35,h*.72,'#88d2c49b');
  }
  g.beginPath();
  g.moveTo(4,3);g.quadraticCurveTo(-2,-6,3,-24);
  g.moveTo(2,-4);g.quadraticCurveTo(17,-7,13,-18);
  g.moveTo(0,-10);g.quadraticCurveTo(-10,-12,-7,-21);
  g.lineWidth=5.7;g.strokeStyle='#2a818481';g.stroke();
  g.lineWidth=2.8;g.strokeStyle='#b4f3c986';g.stroke();
  poly(g,[-16,3,-25,-13,-18,-9,-18,-19,-13,-8,-7,-12,-13,4],'#287f806e');
  ell(g,25,-16,3.2,2.5,null,'#c9ffe59e',1.3);
  ell(g,20,-21,1.8,1.6,'#edfff390');
  g.restore();
}
function shore(g,area,a,waterOnly){
  const layers=shoreData(a);
  const paths=[];
  const path=j=>paths[j]||(paths[j]=clipPath(layers[j].points,area));
  const fill=(j,c)=>paint(g,path(j),c);
  const rim=(j,c,w)=>stroke(g,path(j),c,w);
  if(waterOnly){
    fill(0,'#24bcc285');rim(0,'#61ebdf72',4);
    fill(1,'#49d3cb9c');fill(2,'#74e5ccbf');rim(2,'#a7f9d77d',3);
    fill(3,'#b5f4dbdc');rim(3,'#dffbe3c1',5);
    const water=layers[4].points,step=max(8,floor(27100/a.w));
    for(let j=2;j<water.length;j+=step){
      const v=sin(j*247.53+a.i)*.5+.5,offset=1.051+.034*v;
      const x=a.x+(water[j].x-a.x)*offset,y=a.y+(water[j].y-a.y)*offset;
      if(area.hit(x,y,64))reef(g,x,y,.61+v*.49,v>.5?1:-1);
    }
    return;
  }
  fill(4,'#edc67d');rim(4,'#f7ffde',8);
  fill(5,'#ffe19c');rim(5,'#ffefbd',4);fill(4,grit());
  fill(6,'#a4744e');rim(6,'#daab66',4);
  fill(7,'#d49c56');
  const top=layers[8].points,water=layers[4].points;
  for(let j=0;j<top.length;j++){
    const a0=top[j],b=top[(j+1)%top.length],u=water[j];
    if(!area.hit(a0.x,a0.y,95)&&!area.hit(u.x,u.y,128))continue;
    const r=rand(j*74193+19*a.i),h=10+r()*6;
    if(a0.x>b.x){
      const x=a0.x,y=a0.y;
      poly(g,[x,y,b.x,b.y,b.x+1,b.y+h,x-1,y+h+2],j%3?'#90573995':'#dc975e');
      poly(g,[x-4,y+6,b.x+3,b.y+2,b.x+6,b.y+h,x-5,y+h],j%4?'#dda05a':'#b97948');
      line(g,x-1,y+7,x-1,y+h,'#69453569',1.65);
    }
    if(j%3===0){
      const f=.31+r()*.47;
      const x=a0.x+(u.x-a0.x)*f,y=a0.y+(u.y-a0.y)*f;
      if(j%9===0)shell(g,x,y,5+r()*5,j/9);
      else pebble(g,x,y,4+r()*8,3+r()*3,'#c18856','#eabe79');
    }
    const d=water[(j+1)%top.length];
    const nx=(u.x-a.x)/a.w,ny=(u.y-a.y)/a.h;
    if(j%4!==0){
      const ax=u.x+nx*8,ay=u.y+ny*8,bx=d.x+nx*8,by=d.y+ny*8;
      g.beginPath();g.moveTo(ax,ay);g.quadraticCurveTo((ax+bx)*.5+nx*11,(ay+by)*.5+ny*11,bx,by);
      g.lineWidth=2+r()*2.4;g.strokeStyle='#f5fff4cd';g.stroke();
    }
    for(let k=0;k<3;k++){
      const f=r(),h=7+r()*30;
      const x=u.x+(d.x-u.x)*f+nx*h,y=u.y+(d.y-u.y)*f+ny*h;
      ell(g,x,y,2+r()*4,1+r()*2,'#f7fff49a');
    }
  }
  rim(8,a.shade,13);rim(8,a.pale,5);
  return path(8);
}
// Walk smooth centre lines approximately every fourteen pixels. Each shoulder has
// its own width, so road edges wander naturally while keeping the route clear.
function sampleRoute(line,seed,n){
  const pts=[],r=rand(seed),phase=r()*TAU;
  let distance=0;
  for(let i=0;i<line.length;i++){
    const b=line[i],a=line[i>0?i-1:i],c=line[i<line.length-1?i+1:i];
    const ax=(a.x+b.x)*.5,ay=(a.y+b.y)*.5,cx=(c.x+b.x)*.5,cy=(c.y+b.y)*.5;
    const count=max(2,round((hypot(b.x-ax,b.y-ay)+hypot(cx-b.x,cy-b.y))/13));
    for(let k=0;k<count;k++){
      const f=k/count,h=1-f;
      const x=ax*h*h+2*h*f*b.x+cx*f*f,y=ay*h*h+2*h*f*b.y+cy*f*f;
      if(pts.length)distance+=hypot(x-pts.at(-1).x,y-pts.at(-1).y);
      pts.push({x,y,distance});
    }
  }
  return pts.map((p,j)=>{
    const a=pts[max(0,j-1)],b=pts[min(pts.length-1,j+1)];
    const dx=b.x-a.x,dy=b.y-a.y,d=hypot(dx,dy)||1;
    const f=p.distance;
    const offset=(12*sin(.021*f+phase)+4*cos(.035*f)+5*sin(.007*f+phase))*min(1,f/150);
    const w=(n===4?30:39)+5*sin(f*.024+phase)+3*sin(f*.049)+2*r();
    const nx=-dy/d,ny=dx/d;
    return {x:p.x+nx*offset,y:p.y+ny*offset,nx,ny,
      a:w+6*r()-2,b:w+5*r()-3,crumble:3+r()*5};
  });
}
function band(path,points,scale,edge){
  const sides=[[],[]];
  for(const p of points){
    for(let j=0;j<2;j++){
      const size=(j?p.a:-p.b)*scale+(j?1:-1)*edge*p.crumble;
      sides[j].push({x:p.x+size*p.nx,y:p.y+size*p.ny});
    }
  }
  loop(path,sides[0].concat(sides[1].reverse()));
}
function roundArea(path,x,y,w,h,size,n){
  const pts=[];
  for(let j=0;j<72;j++){
    const a=j/72*TAU;
    const smooth=1+.045*sin(5*a+n)+.021*cos(13*a+n)+.015*sin(23*a+n);
    pts.push({x:x+(w+size)*cos(a)*smooth,y:y+(h+size)*sin(a)*smooth});
  }
  loop(path,pts);
}
function roadData(w,a,seed){
  let data=routes.get(w);
  if(!data){data=new Map();routes.set(w,data)}
  if(data.has(a.i))return data.get(a.i);
  const paths=Array.from({length:4},()=>new Path2D()),fringe=[],bounds=[];
  const roads=w.trails.filter(line=>line[0].i===a.i);
  roads.forEach((line,j)=>{
    const key=hash(a.i,j,seed),pts=sampleRoute(line,key,j),r=rand(key+8311);
    band(paths[0],pts,1,1.58);band(paths[1],pts,1,.87);
    band(paths[2],pts,1,0);band(paths[3],pts,.68,0);
    for(const p of pts){
      bounds.push(p);
      if(r()<.2)continue;
      const which=r()>.5?-1:1,space=which>0?p.a:p.b;
      const m=which*(space+3+r()*11),x=p.x+p.nx*m,y=p.y+p.ny*m;
      fringe.push({x,y,seed:r()*4294967296});
    }
    const end=pts.at(-1);
    for(let k=0;k<4;k++){
      if(!j){
        const gap=[8,4,0,-16][k];
        if(a.i===0){
          roundArea(paths[k],a.x+8,a.y+14,294,166,gap,0);
          roundArea(paths[k],a.x+244,a.y+38,219,91,gap,2);
        }else roundArea(paths[k],a.x,a.y,98,74,gap,3);
      }
      const r=(j===4?[39,34,31,19]:[44,40,36,22])[k];
      roundArea(paths[k],end.x,end.y,r,r,0,3);
    }
  });
  if(!a.i){
    const r=rand(78125);
    for(let n=0;n<96;n++){
      const t=n*TAU/96;
      const x=a.x+8+cos(t)*(301+r()*8),y=a.y+14+sin(t)*(169+r()*9);
      fringe.push({x,y,seed:r()*4294967296});
    }
  }
  // Exclude details from the interior of junctions once per island, rather
  // than scanning the same large polygon again every time a tile is baked.
  const grass=fringe.filter(({x,y})=>{
    const dx=x-a.x,dy=y-a.y;
    if(a.i===0){
      if(hypot((dx-8)/285,(dy-14)/163)<1||hypot((dx-244)/216,(dy-38)/87)<1)return false;
    }else if(hypot(dx/98,dy/74)<1)return false;
    return !bounds.some(p=>abs(p.x-x)<61&&abs(p.y-y)<61&&(p.x-x)**2+(p.y-y)**2<((p.a+p.b)*.48)**2);
  });
  const value={paths,fringe:grass,bounds};
  data.set(a.i,value);return value;
}
function sidewalk(g,x,y,w,h,v,shade){
  const back=shade?'#bb914f':'#d0a665',top=shade?'#e9c67b':'#f4d997';
  rect(g,x,y+2.6,w,h,4.4,back);
  rect(g,x,y,w,h,4.4,top,'#bd975878',1.2);
  line(g,x+4,y+2,x+w-5,y+2,'#ffefb8',1.45);
  if(v<.34)ell(g,x+w*.67,y+h*.6,4,1.4,'#c9975259');
}
let plaza=null;
function compass(g,area,a){
  if(!area.hit(a.x,a.y,335))return;
  if(!plaza){
    plaza=document.createElement('canvas');plaza.width=624;plaza.height=308;
    const c=plaza.getContext('2d');
    c.lineJoin=c.lineCap='round';c.translate(312,154);
    paving(c);
  }
  g.drawImage(plaza,a.x-312,a.y-140);
}
function paving(g){
  g.save();
  const r=rand(31785);
  // Broken courses of warm flagstones soften the transition into the harbour.
  for(let j=-5;j<=5;j++)for(let k=-6;k<=6;k++){
    const x=k*42+(j&1)*20-20,y=j*23-11,v=r();
    const q=hypot((x+20)/272,(y+10)/126);
    if(q>1.06||q>.66&&v<(q-.66)*1.9||hypot(x+20,y*1.57+15)<97)continue;
    sidewalk(g,x+r()*2,y+r()*2,37+r()*2,17+r()*1.5,v,v<.35);
  }
  // Low-contrast brass compass rose set into a ring of individual paving stones.
  g.scale(1,.64);
  disk(g,0,0,123,'#bd914f','#deb474',3);
  for(let j=0;j<20;j++){
    const th=j*TAU/20;
    g.beginPath();g.arc(0,0,120,th+.012,th+.306);g.arc(0,0,97,th+.306,th+.012,true);
    g.closePath();g.fillStyle=j%3?'#f4d895':'#ebc97e';g.fill();
  }
  disk(g,0,0,94,'#edc67a','#bc904e',3);
  disk(g,0,0,87,null,'#ffe4a3',3);
  for(let j=0;j<8;j++){
    const length=j%2?59:88;
    poly(g,[0,-length,16,-18,0,0,-16,-18],'#fbe3a2','#ba8848',1.8);
    poly(g,[0,-length+5,0,-2,-15,-18],'#c79452');
    g.rotate(PI/4);
  }
  disk(g,0,0,17,'#ffeca8','#ba8b50',2);
  disk(g,0,0,10,'#dda65a');
  g.restore();
}
function roads(g,area,w,a,seed){
  const {paths,fringe,bounds}=roadData(w,a,seed);
  const town=!a.i&&area.hit(a.x,a.y,534);
  if(!town&&!area.hit(a.x,a.y,148)&&!bounds.some(p=>area.hit(p.x,p.y,115)))return;
  const snow=a.i===4,ash=a.i===3,moon=a.i===7;
  const dirt=snow?'#e8f5ed':ash?'#efaf72':moon?'#d9b5a2':'#e9c87f';
  const rim=snow?'#b4d7d9':ash?'#c27546':moon?'#ac8997':'#c5a45f';
  paint(g,paths[0],a.shade+'d4');
  paint(g,paths[1],rim);paint(g,paths[2],dirt);
  paint(g,paths[3],snow?'#ffffff66':'#fff0c54a');
  paint(g,paths[2],grit(a));
  for(const item of fringe){
    const {x,y}=item;
    if(!area.hit(x,y,36))continue;
    const r=rand(item.seed),v=.63+r()*.78;
    if(snow||r()<.24){
      const c=snow?'#f3ffff':'#fde0a6';
      pebble(g,x,y,5*v,3.5*v,rim,c);
      if(r()<.65)pebble(g,x+7,y+4,3*v,2*v,rim,c);
    }else{
      ell(g,x,y,10*v,3.2*v,a.shade+'a4');
      grass(g,x,y,v,a.shade,a.pale);
      if(r()<.5)grass(g,x+8,y+4,.6*v,a.shade,a.pale);
      if(r()<.19)daisy(g,x-4,y-3,v*2.45,r()<.5?'#fff3cd':'#ffc346');
    }
  }
  if(town)compass(g,area,a);
}
function ambient(area,tx,ty,seed){
  const r=rand(hash(tx,ty,seed+38515)),water=[],life=[];
  for(let j=0;j<11;j++){
    const x=area.x+r()*tile,y=area.y+r()*tile;
    if(land(x,y)<0)water.push([x,y,r()]);
  }
  const x=area.x+(r()*.57+.215)*tile,y=area.y+(.205+.59*r())*tile,i=land(x,y);
  const chance=r(),u=r();
  if(i<0){
    const whale=chance<.074;
    const radius=whale?225:149;
    const safe=land(x-radius,y)<0&&land(x+radius,y)<0&&land(x,y-radius)<0&&land(x,y+radius)<0;
    if(safe&&chance<.51)life.push({x,y,kind:whale?'whale':'fish',u});
    else if(chance>.81)life.push({x,y,kind:'gull',u});
  }else{
    const a=islands[i],distance=hypot(a.x-x,a.y-y);
    const quiet=!i?distance<445:i<4&&distance<360;
    if(!quiet&&chance<(i===5?.42:.24))life.push({x,y,kind:'butterfly',u});
    else if(!quiet&&i!==3&&i!==7&&chance>.892&&land(x+62,y)===i&&land(x-62,y)===i)
      life.push({x,y,kind:'deer',u});
  }
  return {water,life};
}
// Classify on the much cheaper ring vertices. When an island edge misses the
// padded tile, its centre alone determines the coverage of the whole tile.
function region(a,area,cx,cy){
  const u=(cx-a.x)/a.w,v=(cy-a.y)/a.h;
  const d=hypot(u,v)/radius(a,Math.atan2(v,u));
  const layers=shoreData(a);
  if(d<.945&&!layers[8].points.some(p=>area.hit(p.x,p.y,105)))return 3;
  if(d<1||layers[4].points.some(p=>area.hit(p.x,p.y,128)))return 2;
  if(d<1.16||layers[0].points.some(p=>area.hit(p.x,p.y,119)))return 1;
  return 0;
}
function tileArt(w,tx,ty,seed,reuse){
  const x0=tx*tile,y0=ty*tile,area=box(x0,y0);
  const img=reuse||document.createElement('canvas');
  if(!reuse)img.width=img.height=tile+2;
  const g=img.getContext('2d',{alpha:false});
  g.save();g.translate(1-x0,1-y0);g.lineCap=g.lineJoin='round';
  const cx=x0+tile/2,cy=y0+tile/2,half=tile/2+2;
  const local=[],beaches=[];let inside=null;
  for(const a of islands){
    const dx=abs(cx-a.x),dy=abs(cy-a.y);
    if(hypot(max(0,dx-half)/a.w,max(0,dy-half)/a.h)>1.44)continue;
    const section=hypot((dx+half)/a.w,(dy+half)/a.h)<.707?3:region(a,area,cx,cy);
    if(section===3){inside=a;break}
    if(section>0)local.push(a);
    if(section===2)beaches.push(a);
  }
  if(inside){
    ground(g,area,inside,w,seed);roads(g,area,w,inside,seed);
  }else{
    sea(g,area,seed);
    for(const a of local)shore(g,area,a,true);
    g.fillStyle=oceanStrokes();g.fillRect(x0-1,y0-1,tile+2,tile+2);
    for(const a of beaches){
      const landPath=shore(g,area,a,false);
      g.save();g.clip(landPath);
      ground(g,area,a,w,seed);roads(g,area,w,a,seed);
      g.restore();
    }
  }
  g.restore();
  return {img,...ambient(area,tx,ty,seed)};
}
// A fixed pool of opaque canvases avoids allocations and GC during long voyages.
function getTile(m,w,tx,ty,seed){
  const cache=m.tiles,key=tx+64*ty;
  let tile=cache.get(key);
  if(tile)cache.delete(key);
  else{
    let img=null;
    if(cache.size>=28){
      const first=cache.keys().next().value;
      img=cache.get(first).img;cache.delete(first);
    }
    tile=tileArt(w,tx,ty,seed,img);
  }
  cache.set(key,tile);return tile;
}
export function terrain(g,s,m,cx,cy,t,nodes,air){
 const w=mapFor(s.seed),x0=floor((cx-665)/tile),y0=floor((cy-403)/tile),x1=floor((cx+665)/tile),y1=floor((cy+403)/tile);
 const visible=[];
 if(!m.tiles||m.terrainSeed!==s.seed){
   m.tiles=new Map();m.terrainSeed=s.seed;m.landX=cx;m.landY=cy;
 }
 let baked=false;
 for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
   baked=baked||!m.tiles.has(tx+64*ty);
   const b=getTile(m,w,tx,ty,s.seed);visible.push(b);
   g.drawImage(b.img,tx*tile-1,ty*tile-1);
 }
 // Prepare one upcoming tile on a warm frame. All drawing still uses the current
 // camera. A turn or teleport simply abandons the look-ahead.
 const dx=clamp((cx-m.landX)*14,-152,152),dy=clamp((cy-m.landY)*14,-125,125);
 m.landX=cx;m.landY=cy;
 if(!baked&&(dx||dy)){
   const left=floor((cx+dx-665)/tile),right=floor((cx+dx+665)/tile);
   const top=floor((cy+dy-403)/tile),bottom=floor((cy+dy+403)/tile);
   ahead:for(let ty=top;ty<=bottom;ty++)for(let tx=left;tx<=right;tx++){
     if(!m.tiles.has(tx+64*ty)){getTile(m,w,tx,ty,s.seed);break ahead}
   }
 }
 const darkness=night(s.t);
 for(const b of visible){
   for(const [x,y,u] of b.water){
     if(abs(x-cx)>660||abs(y-cy)>376)continue;
     const pulse=sin(t*2.16+u*27);
     if(pulse<=0)continue;
     const xx=x+sin(t+u*54)*6,v=3+pulse*(5+u*9);
     g.beginPath();g.moveTo(xx-v,y+2);g.quadraticCurveTo(xx-3,y+2,xx,y-1);
     g.quadraticCurveTo(xx+5,y+1,xx+v,y);g.strokeStyle='#eafff6b5';g.lineWidth=2.5*pulse;g.stroke();
     if(u<.43&&pulse>.44)star(g,xx,y-1,7.8*pulse*pulse,'#fbffff');
   }
   for(const l of b.life){
     let k=l.kind,u=l.u;if(k==='butterfly'&&darkness>.45)k='flies';
     const fly=k==='gull'||k==='butterfly'||k==='flies',wide=k==='fish'||k==='gull'||k==='whale',
       a=t*(wide?.41:k==='deer'?.26:.85)+u*76,x=l.x+sin(a)*(wide?95:31),y=l.y+cos(a*.86)*(wide?36:22);
     if(abs(x-cx)>772||abs(y-cy)>495)continue;

     (fly?air:nodes).push({x,y,kind:k,order:y,dir:cos(a)<0?-1:1,u,animal:true});
   }
 }
}
export function wildlife(g,o,t){
 g.save();g.translate(o.x,o.y);g.scale(o.dir,1);
 if(o.kind==='deer')ell(g,0,0,36,8,'#263e4b40');
 drawAnimal(g,o.kind,t,floor(o.u*99));g.restore()
}
const sizes={tree:[150,174],pine:[118,195],blossom:[158,162],palm:[144,155],ash:[139,152],rock:[82,60],ore:[85,80],berry:[87,64],flower:[45,39],chest:[76,60],tent:[152,105],bonfire:[69,72],tower:[130,220],ruin:[120,132],hut:[197,184],mill:[224,265],forge:[204,171],ship:[145,169],portal:[132,164],fence:[100,55],lamp:[60,116]};
Object.assign(sizes,{windmill:[145,255],sails:[224,224],garden:[151,73]});
const sprites=new Map();
export function sprite(g,kind,variant=1){
 const many=['tree','blossom','pine','ash','palm','ore','berry','flower','rock'].includes(kind);
 const id=kind+(many?variant%4:0);
 let b=sprites.get(id);
 if(!b){
   const [w,h]=sizes[kind]||[215,255],buf=document.createElement('canvas');
   buf.width=w+24;buf.height=h+24;const ctx=buf.getContext('2d');ctx.translate(buf.width/2,h+12);
   drawProp(ctx,kind,(many?variant%4:0)*159+8);b={buf,w,h};sprites.set(id,b);
 }
 g.drawImage(b.buf,-b.w/2-12,-b.h-12)
}
export function trees(g,s,m,cx,cy,p,t,nodes){
 const w=mapFor(s.seed);
 around(w,{x:cx,y:cy},1020,o=>{
   if(abs(o.x-cx)>783||o.y<cy-434||o.y>cy+670)return;
   if(o.idol!=null&&has(s.active,o.idol)||o.kind==='chest'&&has(s.chests,o.ti))return;
   if(o.ri!=null&&s.spent.includes(o.j))return;
   const [w,h]=sizes[o.kind]||[110,190];
   const fade=abs(o.x-p.x)<w*.46+18&&p.y<o.y&&p.y>o.y-h-15;
   if(o.kind!=='flower'){
     const footY=o.y-(['hut','forge','tent'].includes(o.kind)?11:3);
     ell(g,o.x+2,footY+2,w*.438,min(23,w*.133),'#1b413333');
     ell(g,o.x,footY+4,w*.349,min(14,w*.08),'#183e323f')
   }
   nodes.push({...o,w,h,fade,order:o.y});
 });
}
export function decor(g,o,s,t){
 g.save();g.translate(o.x,o.y);
 if(o.fade)g.globalAlpha=s.run.live?.19:.35;
 const lit=o.camp!=null&&has(s.camps,o.camp)||o.star&&has(s.stars,o.ti);
 const dormant=o.camp!=null&&!lit;
 if(dormant){
   ell(g,0,-8,32,15,'#a98564','#755342',3);
   for(let j=0;j<7;j++)ell(g,cos(j*TAU/7)*25,-11+sin(j*TAU/7)*10,11,7,'#73696a','#595363',2);
   for(let j=-1;j<=1;j+=2)line(g,-13*j,-19,13*j,-6,'#604435',7)
 }else sprite(g,o.kind,o.variant);
 if(o.kind==='windmill'){
   g.save();g.translate(-3,-164);g.rotate(.39*t+.59+o.i);
   g.translate(0,112);sprite(g,'sails');g.restore();
 }
 if(!dormant&&['bonfire','hut','forge','lamp','windmill'].includes(o.kind))hearth(g,o,t,night(s.t));
 const jitter=sin(t*4+o.j);
 if(lit||o.kind==='portal'&&s.hearts===7)glow(g,0,-o.h*.58,70+jitter*5,'#ffed756b');
 if(o.star&&!lit||o.kind==='chest'||o.ri!=null&&o.kind==='ore'||o.kind==='portal'&&s.hearts===7){
   star(g,o.w*.26,-o.h*.85-7*jitter,8+jitter*3,'#fffedb','#ffb925');
   star(g,-o.w*.28,-o.h*.58-7*jitter,5-jitter*2,'#ffffc2');
 }
 if(o.star||o.camp!=null)pill(g,0,-o.h-21,o.star?(lit?'星灯已亮':'星灯'):(lit?'营火':'营地'),lit&&o.star?99:64,'#fff4ca',17);
 g.restore()
}
export function shrine(g,s,n,t){
 if(n<3&&has(s.active,n)||n===3&&s.hearts!==7)return;
 const pads=n<3?gates[n]:finalGates;
 const done=has(s.hearts,n);
 for(const a of pads){
   const col=pcolors[a.seat],lit=sq(s.p[a.seat],a)<95**2;
   g.save();g.translate(a.x,a.y);
   ell(g,0,6,76,44,'#6e614f');ell(g,0,0,76,44,'#d0be8f','#937858',3);
   ell(g,0,-1,65,36,done?'#eacd77':lit?col:'#37546a','#fff1be',3);
   g.save();g.scale(1,.54);
   for(let j=0;j<10;j++){
     const ang=TAU*j/10+t*.42;
     disk(g,48*cos(ang),48*sin(ang),3.5,col)
   }
   star(g,0,0,33,lit?'#fffeef':col);
   if(!done)arc(g,0,0,72,s.gates[n]/39,'#ffffff',9);
   g.restore();
   if(!done){glow(g,0,0,60+sin(t*4)*7,col+'66');pill(g,0,-59,a.seat?'星弓':'岚刃',64,col,19)}
   g.restore()
 }
}
