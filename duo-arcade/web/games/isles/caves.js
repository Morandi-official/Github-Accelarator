// Hand-cut stone, braided roots and luminous tide pools, baked in small pieces
// around the camera. The path, spike timing and collision share the same cells.
import {TAU,rand,sq,has,clamp} from './world.js';
import {activeVault,CELL,VX,VY,hallPath,trapBeat} from './vaults.js';
import {goal,finished} from './navigation.js';
import {ell,disk,line,poly,rect,grad,glow,star,arc,pill,pcolors} from './paint.js';
const {sin,cos,abs,PI,min,max,floor}=Math;
const half=CELL*.5,size=CELL*3;
function gem(g,x,y,h,c,ink){
 const w=h*.33;
 poly(g,[x-w,y-h*.35,x-w*.63,y-h*.79,x,y-h,x+w*.89,y-h*.82,x+w,y-h*.24,x,y],c,ink,1.7);
 poly(g,[x-w,y-h*.35,x-w*.63,y-h*.79,x,y-h,x,y],ink+'60');
 poly(g,[x,y-h,x+w*.89,y-h*.82,x+w*.34,y-h*.61,x,y-h*.79],'#fff9d9ab');
 line(g,x+w*.62,y-h*.66,x+w*.73,y-h*.38,'#ecffffc7',1.6);
}
function lotus(g,x,y,k,c,b){
 g.save();g.translate(x,y);g.scale(k,k*.77);
 for(let j=0;j<8;j++){
   g.rotate(TAU/8);
   ell(g,0,-8,4.4,9,j%2?c:'#ffffffdd',b,1.1);
 }
 disk(g,0,0,5.8,'#ffc04c',b,1.7);disk(g,-1,-1,2,'#fff4b9');g.restore();
}
function vine(g,x,y,r){
 g.save();g.translate(x,y);g.rotate(r()*.8-.4);
 const h=28+r()*36;
 g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-10,h*.52,3,h);g.strokeStyle='#5f9854';g.lineWidth=4;g.stroke();
 for(let j=0;j<h*.18;j++){
   const d=j%2?1:-1,u=-3+3*sin(j*.8),v=6*j,s=16-j*.9;
   poly(g,[u,v,u+s*.61*d,v-2,u+s*d,v+s*.72,u+d*4,v+s*.55],j%2?'#68b961':'#94d869','#224d43',1.4);
   line(g,u,v,u+d*s*.75,v+s*.49,'#3b804f',1.2);
 }
 if(r()<.37)lotus(g,4,h,.67,'#ffadbe','#855040');
 g.restore();
}
function coral(g,x,y,r,c){
 g.save();g.translate(x,y);g.rotate(r()*.7-.35);
 for(let j=0;j<4;j++){
   const x=-24+j*14+r()*6,y=-14-r()*35;
   for(const [col,w] of [['#362b57',10],[c,6]]){
     line(g,0,0,x,y*.6,col,w);line(g,x,y*.6,x*.83,y,col,w*.8);
     line(g,x,y*.6,x+8,y*.8,col,w*.68);
   }
   disk(g,x*.83,y,3.2,'#fff7b1');
 }
 g.restore();
}
function fragment(g,m,r,x,y,scale){
 g.save();g.translate(x,y);g.scale(scale,scale);
 if(m.n===0)vine(g,0,-20,r);
 if(m.n===1)coral(g,0,17,r,r()>.5?'#e981aa':'#69d3bf');
 if(m.n===2){
   ell(g,0,16,27,7,'#282138a3');
   for(let j=-1;j<=1;j++)gem(g,j*13,12+r()*6,21+r()*20+(j===0?13:0),j===0?'#ffdd77':'#e77443',m.ink);
 }
 if(m.n===3){
   for(let j=-1;j<=1;j++){
     g.save();g.translate(j*12,r()*18-6);g.rotate(r()*.64-.32);
     rect(g,-12,-9,24,18,2,j===0?'#ffe3b5':'#d7c4be','#583e68',1.7);
     line(g,-11,-8,0,1,'#9a755c',1.2);line(g,0,1,11,-8,'#9a755c',1.2);disk(g,0,1,3.7,'#c84c53');
     g.restore();
   }
 }
 g.restore();
}
function floorTile(g,m,x,y,k){
 const r=rand(k*1621+m.n*197751),c=m.floor;
 g.save();g.translate(x-half,y-half);
 const blocks=r()<.52?2:1,z=CELL/blocks;
 for(let i=0;i<blocks;i++)for(let j=0;j<2;j++){
   const u=i*z,v=j*half,tone=r();
   rect(g,u,v,z,half,9,c[0]);
   rect(g,u+.8,v,z-1.5,half-2.5,8,tone<.33?c[2]:c[1]);
   rect(g,u+2,v+1,z-4,half-6,8,null,'#d7fff413',1.6);
   line(g,u+10,v+1.6,u+z-9,v+1.4,'#f2ffe82b',2);
   if(r()<.42){
     const a=u+17+r()*(z-30),b=v+5+r()*20;
     line(g,a,v+2,a+6,b,'#20384d51',1.8);line(g,a+6,b,a-1,b+8,'#20384d51',1.9);
   }
   for(let f=0;f<8;f++){
     const a=u+5+r()*(z-10),b=v+4+r()*(half-8);
     ell(g,a,b,r()*4,1+r()*1.8,f%3?'#b8ffd00f':'#16183619');
   }
 }
 if(r()<.15){
   disk(g,half,half,26,null,m.glow+'26',3.5);
   star(g,half,half,21,m.glow+'33');disk(g,half,half,6,m.floor[1]);
 }
 g.restore();
}
function masonry(g,m,x,y,k){
 const r=rand(135798+k*151+m.n*666);
 const up=!!m.tiles[k-m.w],dn=!!m.tiles[k+m.w],l=!!m.tiles[k-1],rt=!!m.tiles[k+1];
 if(!up&&!dn&&!l&&!rt)return;
 g.save();g.translate(x-half,y-half);
 const [rim,face,edge]=m.wall;
 if(dn){
   rect(g,-3,CELL-13,CELL+6,65,17,'#09142f43');
   rect(g,-2,CELL-16,CELL+4,48,10,'#08183654');
   for(let j=0;j<3;j++){
     const a=j*CELL/3;
     rect(g,a,CELL-28,CELL/3+1,53,7,m.ink);
     rect(g,a+2,CELL-27,CELL/3-3,48,6,grad(g,CELL-24,51,face,edge));
     rect(g,a+6,CELL-22,4,35,2,'#ffecc826');
   }
 }
 if(l)rect(g,-23,-1,44,CELL+2,11,'#07143661');
 if(rt)rect(g,CELL-12,-1,39,CELL+2,9,'#08163740');
 rect(g,-1,-1,CELL+2,CELL+2,13,edge,m.ink,3);
 rect(g,1,-4,CELL-2,CELL+1,11,face);
 rect(g,7,4,CELL-14,CELL-15,13,m.ink+'5e');
 for(let j=0;j<16;j++){
   const x=13+r()*(CELL-26),y=11+r()*(CELL-27),w=r()*18+8;
   ell(g,x,y,w,w*.74,j%2?m.ink+'52':edge+'bc');
 }
 for(let j=0;j<4;j++){
   if(![up,rt,dn,l][j])continue;
   g.save();g.translate(half,half);g.rotate(j*PI/2);
   for(let b=0;b<2;b++){
     const a=-half+b*half;
     rect(g,a,-half-3,half,34,6,edge,m.ink,1.8);
     rect(g,a+1,-half-4,half-2,24,6,rim);
     rect(g,a+4,-half-2,half-8,16,4,null,'#dcefff4b',1.4);
     line(g,a+6,-half+2,a+half-5,-half+2,'#fffbce5c',2.4);
     if(!b&&r()<.52)poly(g,[a+15,-half+3,a+26,-half+9,a+15,-half+14,a+6,-half+9],'#00083243');
   }
   g.restore();
 }
 if(dn&&r()<.44){
   const a=31+60*r();
   ell(g,a,CELL+20,21,8,m.ink+'84');
   rect(g,a-18,CELL-23,36,43,7,m.wall[2],m.ink,3);
   glow(g,a,CELL-10,78,m.glow+'6b');
   gem(g,a,CELL+7,53,m.glow,m.ink);
   star(g,a-6,CELL-32,8,'#fffdda');
 }else if(dn||r()<.84)fragment(g,m,r,21+r()*88,dn?123:68,.92+r()*.35);
 if(m.n===0&&dn&&r()<.7)vine(g,r()*119,113,r);
 if(up&&r()<.46)fragment(g,m,r,r()*93+20,10,.7);
 g.restore();
}
function rosette(g,m,x,y){
 g.save();g.translate(x,y);g.scale(1,.83);
 disk(g,0,0,176,m.ink+'23',m.glow+'29',4);
 disk(g,0,0,155,null,'#ffe5b344',3);
 disk(g,0,0,116,null,m.glow+'36',3);
 for(let i=0;i<20;i++){
   g.rotate(TAU/20);
   poly(g,[0,-164,4,-148,0,-117,-4,-148],m.glow+'66');
   if(i%2===0)poly(g,[-20,-34,0,-102,20,-34,0,-48],m.glow+'20',m.glow+'47',1.7);
 }
 disk(g,0,0,47,null,m.glow+'4d',2);
 g.restore();
}
function bake(m,x,y,reuse){
 const buf=reuse||document.createElement('canvas');
 if(!reuse)buf.width=buf.height=size+2;
 const g=buf.getContext('2d',{alpha:false});g.save();g.translate(1-x,1-y);
 g.lineJoin=g.lineCap='round';g.fillStyle=m.ink;g.fillRect(x-1,y-1,size+2,size+2);
 const open=[],walls=[];
 for(let j=max(0,floor((y-VY)/CELL)-1);j<min(m.h,floor((y+size-VY)/CELL)+3);j++){
   for(let i=max(0,floor((x-VX)/CELL)-1);i<min(m.w,floor((x+size-VX)/CELL)+3);i++){
     const k=j*m.w+i;
     (m.tiles[k]?open:walls).push([VX+i*CELL,VY+j*CELL,k]);
   }
 }
 for(const a of open)floorTile(g,m,...a);
 for(const [id,p] of Object.entries(m.sites)){
   if(id==='T'||id==='U'||p.x<x-201||p.x>x+size+201||p.y<y-201||p.y>y+size+201)continue;
   rosette(g,m,p.x,p.y);
 }
 for(const a of walls)masonry(g,m,...a);
 g.restore();return buf;
}
function trap(g,s,a,m){
 const phase=trapBeat(s,a),hot=phase<22,warn=phase>87;
 const c=hot?'#ff7147':warn?'#ffb34a':m.glow;
 g.save();g.translate(a.x,a.y);
 ell(g,0,0,92,74,'#0c173580',c+'94',3);
 ell(g,0,0,78,60,m.ink+'63',m.ink,4);
 for(let j=0;j<10;j++){
   const t=j*TAU/10;
   disk(g,83*cos(t),67*sin(t),3.5,c);
 }
 if(warn||hot){
   disk(g,0,0,104,hot?'#ff472969':'#f0644446',c,2.8);
   arc(g,0,0,100,hot?1:(phase-87)/43,'#fff6d6',5);
   if(hot)glow(g,0,-20,122,'#ff4e2776');
 }
 for(let j=0;j<7;j++){
   const x=45*cos(j*2.43),y=36*sin(j*2.43);
   ell(g,x,y,11,7,m.ink);
   if(hot)gem(g,x,y,27+34*sin(phase*PI/22),m.n===2?'#ff974e':c,m.ink);
   else if(warn)disk(g,x,y,4,c);
 }
 g.restore();
}
export function cave(g,s,fx,cx,cy,t,nodes){
 const m=activeVault(s),local=fx.mem;
 if(!local.cavern||local.cavern.n!==m.n){
   local.tiles=null;
   local.cavern={n:m.n,cache:new Map()};
 }
 const cache=local.cavern.cache;
 const ax=floor((cx-653)/size),bx=floor((cx+653)/size);
 const ay=floor((cy-373)/size),by=floor((cy+373)/size);
 for(let i=ax;i<=bx;i++)for(let j=ay;j<=by;j++){
   const key=j*64+i,x=i*size,y=j*size;
   let buf=cache.get(key);
   if(buf)cache.delete(key);
   else{
     let reuse=null;
     if(cache.size>=26){const key=cache.keys().next().value;reuse=cache.get(key);cache.delete(key)}
     buf=bake(m,x,y,reuse);
   }
   cache.set(key,buf);g.drawImage(buf,x-1,y-1);
 }
 for(let k=0;k<2;k++){
   if(has(s.echoes,2*m.n+k))continue;
   const p=m.sites[k?'U':'T'];
   if(abs(p.x-cx)>756||abs(p.y-cy)>483)continue;
   glow(g,p.x,p.y-30,98,'#ffe4756c');pill(g,p.x,p.y-98,'遗迹秘宝',114,'#ffe494');
   nodes.push({...p,order:p.y,kind:'chest',h:66,w:76,variant:2,j:k});
 }
 for(const a of m.traps)if(abs(a.x-cx)<764&&abs(a.y-cy)<494)trap(g,s,a,m);
 const me=fx.seat,pl=s.p[me],to=goal(s,me,true);
 if(!s.mark[me]&&!s.run.live&&!finished(s,me)){
   const route=hallPath(m,pl,to,11);
   let q=pl;
   for(const a of route){
     if(abs(q.x-cx)>884||abs(q.y-cy)>610)break;
     for(let j=0;j<4;j++){
       const k=((t*1.2)%1+j)/4,x=q.x+(a.x-q.x)*k,y=q.y+(a.y-q.y)*k;
       if((x-cx)**2+(y-cy)**2>44**2){
         disk(g,x,y,4,'#fcdd87da','#d5994f',1.7);
         if(j===1)star(g,x,y,9,'#fffad2');
       }
     }
     q=a;
   }
 }
}
export function caveAir(g,s,t,fx,x,y){
 const v=activeVault(s);
 if(!fx.mem.edge){
   const a=g.createRadialGradient(640,345,145,640,345,753);
   a.addColorStop(0,'#08153600');a.addColorStop(.63,'#0c12291f');a.addColorStop(1,'#080e249a');
   fx.mem.edge=a;
 }
 g.fillStyle=fx.mem.edge;g.fillRect(0,0,1280,720);
 if(fx.reduceMotion)return;
 for(let i=0;i<35;i++){
   const u=(i*679+35*cos(i+t*.61)-x*.77+22001)%1290;
   const a=(i*281-t*(10+i%6*7)-y*.7+1e7)%770-18;
   if(v.n===1)disk(g,u,a,2+i%7,'#e4ffff39','#c3eaff82',1.1);
   else{
     const pulse=1.8+sin(t*2+i);
     disk(g,u,a,pulse,v.glow+'be');if(i%3===1)glow(g,u,a,13,v.glow+'55');
   }
 }
}
export function floorMap(g,s,x,y,w,h,seat,mini=false){
 const m=activeVault(s),a=min(w/m.w,h/m.h);
 const dx=(w-a*m.w)*.5,dy=(h-a*m.h)*.5;
 const xy=p=>[dx+((p.x-VX)/CELL+.5)*a,dy+((p.y-VY)/CELL+.5)*a];
 g.save();g.translate(x,y);
 g.fillStyle=m.wall[0];
 for(let i=0;i<m.tiles.length;i++)if(m.tiles[i])g.fillRect(dx+i%m.w*a,dy+floor(i/m.w)*a,a+.6,a+.6);
 if(!mini){
   const route=hallPath(m,s.p[seat],goal(s,seat,true));
   g.lineWidth=2.2;g.strokeStyle='#ffeda1';
   g.beginPath();g.moveTo(...xy(s.p[seat]));for(const p of route)g.lineTo(...xy(p));g.stroke();
   for(const p of m.traps)disk(g,...xy(p),3.1,'#e45049');
   for(let j=0;j<2;j++)if(!has(s.echoes,m.n*2+j)){
     const [u,v]=xy(m.sites[j?'U':'T']);
     rect(g,u-9,v-8,19,16,4,'#f4b34c','#6e4144',2);line(g,u-8,v-1,u+8,v-1,'#6e4144',2);
   }
 }
 for(let h of [1-seat,seat]){
   const target=goal(s,h,true);
   if(!finished(s,h))star(g,...xy(target),mini?8:18,h===seat?'#fff180':pcolors[h],'#ab5e3b');
 }
 for(let h of [1-seat,seat]){
   const pos=xy(s.p[h]);
   disk(g,...pos,mini?5:10,pcolors[h],m.ink,mini?1.6:2.6);
   if(h===seat)disk(g,...pos,mini?1.4:4,'#fff');
 }
 g.restore();
}
