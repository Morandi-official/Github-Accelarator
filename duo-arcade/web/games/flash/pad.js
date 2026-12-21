// Touch layout and artwork for the two SWF games. All dimensions after the
// frame rectangle are expressed on a 720-unit-high surface, in landscape.
const TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const circle=(x,y,r,k)=>({x,y,r,k});
export function layout(id,W,H,safe,custom){
 const ice=id==='ice',ratio=ice?1:550/400,unit=H/720,L=W/unit;
 // Keep the complete stage in the center. Only the controls and their labels
 // move around the cutout. The artwork still reaches all four screen edges.
 const slot=Math.min(720*ratio,L-2*Math.min(L*.14,144));
 const x=(L-slot)/2,w=slot*unit,h=w/ratio;
 const inset=(key,max)=>clamp((safe?.[key]||0)/unit,0,Math.max(0,max));
 const left=inset('left',x-66),right=inset('right',x-66);
 const top=inset('top',115),bottom=inset('bottom',115);
 const v=(720-top-bottom)/720,at=y=>top+v*y;
 const a=x-left,b=x-right,broad=a>=204,wide=b>=204;
 const cx=left+Math.min(a/2,221),rx=L-right-Math.min(b/2,221);
 const r=ice?Math.min(a*.449,(broad?151:102)*v):Math.min(a*.47,143*v);
 const stick=circle(cx,at(ice?488:480),r,0);
 const action=[];
 if(ice)action.push(circle(rx,at(465),Math.min(136*v,b*.38),16));
 else{
  const s=clamp((b-180)/108,0,1),R=Math.min((wide?110:76)*v,b*.39,b*.32+Math.max(0,198-b)*.18);
  action.push(circle(rx+10*s,at(549),R,16),
              circle(rx+45*s,at(wide?357-s*10:383),Math.min((wide?80:64)*v,b*.402,54+.23*(b-145)),32),
              circle(rx-51*s,at(wide?198:241),Math.min((wide?68:57)*v,b*.38,51+.15*(b-145)),48))
 }
 const sound=circle(broad?left+Math.min(a-55,216):cx,at(broad?61:652),Math.min(35,a*.39),'sound');
 const pause=circle(wide?L-right-Math.min(b-55,216):rx,at(wide?61:132),Math.min(wide?35:29,b*.39),64);
 const zone={left,right:L-right,top:at(wide?113:176),bottom:at(710),
   start:L-x-Math.min(163,slot*.155),end:Math.max(x,Math.min(L*.29,x+164)),joyTop:at(119)};
 const l={x:x*unit,y:(H-h)/2,w,h,unit,L,edge:L-x,side:x,broad,cx,ice,stick,action,pause,sound,zone,
   rx,a,b,top,v,fitKey:[L,left,right,top,bottom].join('/')};
 if(!ice&&Array.isArray(custom)&&custom.length===3&&custom.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))){
  const placed=action.map((a,i)=>fitAction(l,a,zone.start+custom[i][0]*(zone.right-zone.start),zone.top+custom[i][1]*(zone.bottom-zone.top)));
  if(fits(placed))l.action=placed
 }
 return l
}
export function fitAction({zone:z},a,x,y){
 return {...a,x:clamp(x,z.start+a.r,z.right-a.r-2),y:clamp(y,z.top+a.r,z.bottom-a.r)}
}
export function fits(keys){
 return keys.every((a,i)=>keys.every((b,j)=>j===i||near(a,b.x,b.y)>=a.r+b.r-2))
}
export function positions({zone:z,action}){
 return action.map(a=>[(a.x-z.start)/(z.right-z.start),(a.y-z.top)/(z.bottom-z.top)])
}
function state(fx){
 return fx.mem.pad??={touches:new Map(),mask:0,dx:0,dy:0,host:false,art:null}
}
export function reset(fx){
 const p=fx.mem.pad;if(!p)return;
 p.touches.clear();p.mask=p.dx=p.dy=0;p.floating=null
}
function near(b,x,y){return Math.hypot(b.x-x,b.y-y)}
function faceAt(l,x,y,extra){
 let best=Infinity,key=0;
 for(const a of l.action){
  const dist=near(a,x,y);
  if(dist<a.r+extra&&dist/a.r<best){key=a.k;best=dist/a.r}
 }
 return key
}
function direction(ice,dx,dy,old){
 const x=Math.abs(dx),y=Math.abs(dy);
 // Let a small flick from the center start a step. Keep a smaller
 // release radius so thumb jitter at the threshold cannot chatter.
 const dead2=ice?(old ? .0049 : .010):(old ? .010 : .022);
 if(x*x+y*y<dead2)return 0;
 const h=dx<0?4:8,v=dy<0?1:2;
 if(ice)return x>y*(old&12 ? .84 : old&3 ? 1.19 : 1)?h:v;
 return (x>y*(old&12 ? .36 : .45)?h:0)|(y>x*(old&3 ? .36 : .45)?v:0)
}
export function press(id,fx,l,e){
 const p=state(fx),x=e.x/l.unit,y=e.y/l.unit,s=l.stick;
 let t=p.touches.get(e.id);
 if(e.type==='down'){
  if(t||l.ice&&x>=l.side&&x<=l.edge)return;
  if(near(l.sound,x,y)<l.sound.r+8){
   fx.buzz?.(7);return 'sound'
  }
  if(p.host&&near(l.pause,x,y)<l.pause.r+8)t={kind:'pause',key:64};
  else if(l.ice?x<l.side&&Math.abs(x-s.x)<s.r+34&&Math.abs(y-s.y)<s.r+40:
          x<l.zone.end&&y>l.zone.joyTop){
   for(const held of p.touches.values())if(held.kind==='joy')return;
   t={kind:'joy',key:0};
   if(!l.ice){
    t.stage=x>=l.side;
    p.floating={x,y,r:Math.min(151,145*l.v)}
   }
  }else if(faceAt(l,x,y,x<l.edge?0:21))t={kind:'face',key:0};
  else return;
  p.touches.set(e.id,t)
 }
 if(!t)return;
 if(e.type==='cancel'||e.type==='up'){
  p.touches.delete(e.id);
  if(t.kind==='joy'){
   p.dx=p.dy=0;p.floating=null;
   if(t.stage&&!t.moved&&e.type==='up')return 'tap'
  }
 }else if(t.kind==='joy'){
  const origin=p.floating||s;
  // Move the anchor along with a long swipe. A reversal takes at most
  // 42 + 10 logical units even after dragging all the way across the screen.
  let dx=x-origin.x,dy=y-origin.y;
  const length=Math.hypot(dx,dy);
  if(!l.ice&&length>42){
   dx*=42/length;dy*=42/length;
   origin.x=x-dx;origin.y=y-dy
  }
  const radius=l.ice?s.r:67;
  dx/=radius;dy/=radius;
  const m=Math.max(.65,Math.hypot(dx,dy));
  t.key=direction(l.ice,dx,dy,t.key);
  if(t.key)t.moved=true;
  p.dx=t.key?dx/m:0;p.dy=t.key?dy/m:0;
  if(e.type==='down'&&t.stage)return 'defer'
 }else if(t.kind==='face'){
  t.key=faceAt(l,x,y,26)
 }
 let mask=0;
 for(const held of p.touches.values())mask|=held.key;
 if(mask===p.mask)return;
 const rising=mask&~p.mask;
 if(rising&112)fx.buzz?.(t.key===48?21:10);
 else if((rising&15)&&!(p.mask&15))fx.buzz?.(5);
 p.mask=mask;
 return mask
}

function ramp(c,y,h,...colors){
 const g=c.createLinearGradient(0,y,0,y+h);
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function fill(c,f,b,line=1){
 if(f){c.fillStyle=f;c.fill()}
 if(b){c.strokeStyle=b;c.lineWidth=line;c.stroke()}
}
function disc(c,x,y,r,f,b,line){
 c.beginPath();c.arc(x,y,r,0,TAU);fill(c,f,b,line)
}
function shape(c,a,f,b,line){
 c.beginPath();c.moveTo(a[0],a[1]);
 for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
 c.closePath();fill(c,f,b,line)
}
function path(c,d,f,b,line=1){
 const a=new Path2D(d);
 if(f){c.fillStyle=f;c.fill(a)}
 if(b){c.strokeStyle=b;c.lineWidth=line;c.stroke(a)}
}
function label(c,str,x,y,n,fg,w,stroke=null){
 c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';
 c.font='bold '+n+'px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';
 if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.lineJoin='round';c.strokeText(str,x,y,w)}
 c.fillText(str,x,y,w)
}
function rect(c,x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function glow(c,x,y,r,col){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,col);g.addColorStop(1,'#00000000');
 rect(c,x-r,y-r,r*2,r*2,g)
}
function gold(c,y,r){
 return ramp(c,y-r,r*2,'#ffedaf','#c1843e','#f6c474','#8e4727','#f7c779')
}
function leaf(c,x,y,t,s,f){
 c.save();c.translate(x,y);c.rotate(t);c.scale(s,s);
 path(c,'M0 0 Q-2 -11 -19 -15 Q-15 -1 0 0',f);
 path(c,'M-1 -1 Q-7 -5 -14 -12',null,'#884716',.9);c.restore()
}
function spartan(c){
 c.save();c.lineJoin='round';
 for(const d of [-1,1]){
  c.save();c.scale(d,1);
  path(c,'M0 40Q-51 45 -66 -14',null,'#d79842',2.5);
  for(let i=0;i<6;i++){
   const a=i*.229+.09,x=-68*Math.sin(a),y=-27+67*Math.cos(a);
   leaf(c,x,y,a-.34,1,'#f8c675');
   leaf(c,x,y,a-1.31,.76,'#ba7737')
  }
  c.restore()
 }
 path(c,'M-31 -17Q-40 -38 -50 -33Q-25 -67 18 -48L43 -28L28 -14Q9 -36 -31 -17',ramp(c,-52,43,'#ff9672','#d94532','#882429'),'#26131a',2);
 for(let i=0;i<5;i++){
  c.save();c.translate(-9,-17);c.rotate(i*.36-.72);
  shape(c,[0,-37,4,-37,2,-11],'#8d2527');c.restore()
 }
 path(c,'M-31 -4Q-22 -40 3 -35Q33 -32 30 -5L28 2L23 3L28 29L13 35L6 10L19 4L20 -2L6 3L2 22L-4 22L-6 3L-20 -3L-19 4L-6 10L-13 35L-29 27L-23 1L-31 1Z',gold(c,0,40),'#2d1711',3);
 path(c,'M0 -34Q-2 -24 0 17L-6 1L-26 -8L-5 -4Z','#ffeba4');
 path(c,'M-26 -11Q-21 -23 -10 -27M-26 -8L-8 -3M10 -4L22 -8',null,'#fff2b2',2);
 c.restore()
}
function greek(c,w,right){
 rect(c,0,0,w,720,ramp(c,0,720,'#25191c','#59301f','#a95226','#693526','#22151b'));
 glow(c,w*.58,340,268,'#ffa9427a');
 const cx=w*.52;
 disc(c,cx,342,Math.min(w*.31,85),'#ffc46e66');
 for(let n=0;n<3;n++){
  const y=[379,398,485][n],a=[0,760,0,y];
  for(let x=0;x<w+24;x+=21)a.push(x,y+Math.sin(x/51+n*4)*37+Math.cos(x*20)*18);
  a.push(w,760);shape(c,a,['#612a27a1','#442023b6','#200f13a8'][n])
 }
 // Temples, broken column drums and distant birds.
 const X=right?w*.8:w*.14;
 c.save();c.translate(X,303);c.scale(right ? .74 : .91,right ? .74 : .91);
 const stone='#4d2320b0';
 shape(c,[-85,0,0,-39,85,0],stone);
 rect(c,-78,0,156,10,stone);
 for(let i=-3;i<=3;i++){
  rect(c,i*21-5,10,11,102,stone);rect(c,i*21-8,10,17,8,stone);
  rect(c,i*21-9,100,18,12,stone)
 }
 rect(c,-82,112,164,7,stone);rect(c,-87,119,174,7,stone);c.restore();
 for(let n=0;n<4;n++){
  c.save();c.translate(w*.42+Math.sin(n*12)*w*.4,265+Math.sin(n*8)*30);
  const k=.35+n*.2;c.scale(k,k);
  path(c,'M-14 -4 Q-5 -6 0 0 Q6 -9 16 -6 Q3 -2 0 4 Q-6 -2 -14 -4','#5b3026ba');c.restore()
 }
 for(let k=0;k<w*6;k++){
  const x=((k*271301)%1999)/2000*w,y=(k*55163)%720;
  rect(c,x,y,1+k%6,1,k%2?'#ffde8b15':'#0000001c')
 }
 const edge=right?5:w-6;
 rect(c,edge-5,0,10,720,'#291011');rect(c,edge-3,0,5,720,gold(c,360,362));
 rect(c,edge+(right?5:-6),0,1.5,720,'#be8550');
 for(const y of [28,344,690]){
  shape(c,[edge,y-15,edge+5,y,edge,y+15,edge-5,y],gold(c,y,15),'#4c200e',2)
 }
 rect(c,0,680,w,40,'#271414');
 for(let x=right?6:0;x<w-30;x+=32){
  c.save();c.translate(x,692);
  path(c,'M0 16V0H24V12H9V6H16M32 0V20H0',null,'#a15a31',3.5);
  c.restore()
 }
 rect(c,0,680,w,2,'#e7ab5e');rect(c,0,684,w,1,'#c68039')
}
function oct(c,x,y,w,h,s,f,b,line=2){
 shape(c,[x+s,y,x+w-s,y,x+w,y+s,x+w,y+h-s,x+w-s,y+h,x+s,y+h,x,y+h-s,x,y+s],f,b,line)
}
function crystal(c,x,y,r,f,h){
 c.save();c.translate(x,y);c.scale(r/42,r/42);
 for(let j=0;j<6;j++){
  c.rotate(TAU/6);rect(c,-3,0,6,41,f);
  shape(c,[-2,27,-14,16,-14,24,-2,35,2,35,14,24,14,16,2,27],f)
 }
 shape(c,[-9,-5,0,-11,9,-5,9,5,0,11,-9,5],h);c.restore()
}
function snow(c,w,right){
 rect(c,0,0,w,720,ramp(c,0,720,'#152654','#27568e','#4cb6d7','#2486ba','#1a5089'));
 const edge=right?0:w-10;
 for(let k=0;k<120;k++){
  const x=(3693*k%997)/997*w,y=(919*k%313)/313*530;
  rect(c,x,y,k%7===0?7:3,k%7===0?7:3,'#b0efff44')
 }
 for(let n=0;n<10;n++)crystal(c,(n*317%701)/701*w,(n*991%1473)/1473*590,10+n*2,'#d0fbff27','#fcffff22');
 for(let n=0;n<2;n++){
  const h=520+n*96;
  for(let x=0;x<w;x+=9){
   const y=Math.round((h+Math.sin(x/70+2*n)*62+Math.sin(x/31)*27)/9)*9;
   rect(c,x,y,9,720-y,n?'#225590':'#398db8');
   rect(c,x,y,9,23,n?'#73c9e6':'#87dceb');
   rect(c,x,y,9,9,n?'#c8f5ff':'#b0f9ff')
  }
 }
 for(let i=0;i<4;i++){
  c.save();c.translate(w*((i*11%17)/17),620+Math.sin(i*23)*24);
  const s=(4+i)*.5;c.scale(s,s);c.rotate(i%2?.33:-.21);
  const f=['#ff967c','#ef6286','#38dacf','#9367e7'][i];
  rect(c,-5,-22,10,46,'#152955');rect(c,-4,-21,8,46,f);
  for(let i=0;i<4;i++)shape(c,[-4,i*9-19,4,i*9-16,4,i*9-12,-4,i*9-15],'#fef6e4');
  rect(c,-2,-21,5,2,'white');rect(c,-4,-20,1,38,'#fffd');
  c.restore()
 }
 rect(c,0,666,w,54,'#123461');rect(c,0,669,w,51,'#398ab4');
 for(let x=0;x<w;x+=16){
  const y=660+Math.sin(x*33)*5;
  rect(c,x,y,16,7+(x*13%31),'#86eaff');
  rect(c,x,y-2,16,11,'#ffffff');rect(c,x,y+9,16,8,'#b6f6ff')
 }
 rect(c,edge,0,10,720,'#13244a');rect(c,edge+3,0,4,720,'#79daf5');rect(c,edge+(right?8:-2),0,3,720,'#bff8fe');
 for(let y=13;y<720;y+=62)rect(c,edge+3,y,4,19,'#ecffff')
}
function gelato(c,x,y,guest){
 c.save();c.translate(x,y);
 for(const d of [-1,1]){
  c.save();c.scale(d,1);c.translate(69,1);
  crystal(c,0,0,21,'#82e7ff','#fbffef');
  rect(c,17,-29,6,15,'#9becf6');rect(c,12,-24,16,5,'#fffbe3');c.restore()
 }
 const lines=['       xx       ','      xwwx      ','     xwwlcx     ','    xxwwllcx    ','   xwwwllllcx   ','  xwwllxxxcccx  ','  xwwllwaaccxx  ',' xwwllllllllccx ',' xwlllllllllccx ','xwwlxxllllxxlccx','xwllxxllllxxlccx','xlllaalxxlaalccx','xlccllllllllcccx',' xcclccclccccc x','  xxxxccccxxxx  ','      xxxx      '];
 const map={x:'#112147',w:'#fffef2',l:guest?'#ffafcc':'#ffdf92',c:guest?'#f2558a':'#ff9e48',a:'#fa5683'};
 lines.forEach((line,i)=>{for(let j=0;j<16;j++)if(map[line[j]])rect(c,(j-8)*6,(i-8)*6,6,6,map[line[j]])});
 c.restore()
}
function emblem(c,l,host){
 c.save();c.translate(l.cx,l.top+(l.broad?163:170)*l.v);const z=Math.min(1.2*l.v,l.a/199);c.scale(z,z);
 if(l.ice)gelato(c,0,0,!host);else spartan(c);
 c.restore()
}
function body(c,l,host){
 const {L,edge,side,ice}=l;
 for(const right of [false,true]){
  c.save();c.translate(right?edge:0,0);
  c.beginPath();c.rect(0,0,side,720);c.clip();
  if(ice)snow(c,side,right);else greek(c,side,right);
  c.restore()
 }
 emblem(c,l,host);
 if(ice){
  c.save();c.translate(l.rx,l.top+204*l.v);
  const s=Math.min(l.v,l.b/260);c.scale(s,s);
  for(const d of [-1,1]){
   c.save();c.scale(d,1);c.translate(46,-7);c.rotate(.39);
   rect(c,-5,12,10,58,'#113051');rect(c,-3,12,6,56,'#ffaa63');
   oct(c,-28,-49,56,93,10,'#101f51');
   oct(c,-23,-44,46,82,8,d===1?'#fd647b':'#ffb636');
   rect(c,-21,-39,41,11,d===1?'#ff9298':'#ffdb73');
   rect(c,-17,-32,6,55,'#fff8ec');rect(c,12,-24,6,54,'#280e4633');
   for(let n=0;n<6;n++)rect(c,(n*29%20)-7,8*n-26,5,6,n%2?'#fff':'#344884');c.restore()
  }
  crystal(c,0,34,34,'#efffff','#67eafe');c.restore()
 }
}
// The backgrounds are rendered to side-sized textures once. The live SWF
// occupies the center and never has to be read back to cache the controls.
function controls(c,l,p,fx,info,left){
 if(left){
  status(c,l,p,fx,info);
  if(l.ice||!p.floating)joystick(c,l,p);
  if(!l.ice&&l.broad&&!p.floating)label(c,'左右拨动挣脱',l.cx,l.top+650*l.v,22,'#ffe1a4',Math.min(183,l.a-20),'#421b13')
 }else if(l.ice)iceKey(c,l.action[0],p.mask);
 compact(c,l,p,info,left)
}
function bezel(c,l,p,fx,info){
 const {side,L,edge}=l,host=p.host;
 if(!p.art||p.art.fitKey!==l.fitKey||p.art.host!==host||p.art.ice!==l.ice){
  const el=globalThis.document?.createElement?.('canvas');
  if(!el){body(c,l,host);controls(c,l,p,fx,info,true);controls(c,l,p,fx,info,false);return}
  const w=Math.ceil(side),layer=document.createElement('canvas');
  el.width=layer.width=w*2;el.height=layer.height=720;
  const g=el.getContext('2d');
  g.save();g.beginPath();g.rect(0,0,w,720);g.clip();body(g,l,host);g.restore();
  g.save();g.beginPath();g.rect(w,0,w,720);g.clip();g.translate(w-edge,0);body(g,l,host);g.restore();
  p.art={el,layer,fitKey:l.fitKey,host,w,ice:l.ice}
 }
 // Cache each hand separately. Moving the stick need not rasterize all the
 // embossed buttons or icons, and a held input costs just two small blits.
 const {el,layer,w}=p.art;
 for(const left of [true,false]){
  const ox=left?0:w,x=left?0:edge;
  const key=left?[p.mask&15,!!p.floating,Math.round(p.dx*34),Math.round(p.dy*34),Math.round(info.latency||0),info.sound,fx.solo].join('/'):p.mask&112;
  if(p.art[left]!==key){
   const g=layer.getContext('2d');
   g.save();g.beginPath();g.rect(ox,0,w,720);g.clip();
   g.drawImage(el,ox,0,w,720,ox,0,w,720);
   g.translate(ox-x,0);g.lineJoin='round';controls(g,l,p,fx,info,left);g.restore();
   p.art[left]=key
  }
  c.drawImage(layer,ox,0,side,720,x,0,side,720)
 }
}
function status(c,l,p,fx,info){
 const {cx,ice,broad}=l,host=p.host,x=cx,y=l.top+l.v*(broad?255:240);
 const z=clamp(l.a-26,62,204),color=ice?'#ddffff':'#ffdf8a',dark=ice?'#0c2352':'#27111b';
 const title=fx.solo?'单人 · 一号':host?'房主 · 一号':'搭档 · 二号';
 oct(c,x-z/2,y-24,z,48,ice?8:20,dark,ice?'#9debff':'#c5884d',2);
 label(c,z<92?(host?'一号':'二号'):title,x,y,26,color,z-14);
 if(!fx.solo&&z>=92){
  const n=Math.round(info.latency||0),col=n<=85?'#91f7bd':n<160?'#ffdc6e':'#ff948c';
  const baseline=y+Math.min(45,l.v*48);
  const a=n>99?52:42;
  for(let k=0;k<3;k++)rect(c,x-a+8*k,baseline+7-5*k,5,6+5*k,col);
  label(c,n>0?Math.min(n,999)+' ms':'联机',x+13,baseline+5,21,'#fff8ed',z-39,dark)
 }
}
function compact(c,l,p,info,left){
 for(const b of [l.sound,l.pause]){
  const sound=b===l.sound;
  if(sound!==left||!sound&&!p.host)continue;
  c.save();c.translate(b.x,b.y);
  const active=!sound&&!!(p.mask&64);
  disc(c,0,0,b.r,active?'#f8d17a':l.ice?'#132c57':'#28181c',l.ice?'#8ddfff':'#d59450',2.5);
  const f=active?'#351521':l.ice?'#dcf9ff':'#ffe5a6';
  if(sound){
   path(c,'M-12 13V-12L14 -18V4H9V-9L-7 -5V13Z',f);
   disc(c,6,6,8,f);disc(c,-15,13,8,f);
   if(!info.sound)path(c,'M-22 -21L21 22',null,'#ff5d70',6)
  }else{
   rect(c,-11,-13,8,26,f);rect(c,3,-13,8,26,f)
  }
  c.restore()
 }
}
function rivet(c,x,y){
 disc(c,x,y,5,'#5b3424','#eaba68');disc(c,x-.5,y-1,3,'#fac778');
 path(c,'M'+(x-2)+' '+(y+1)+'l4 -3',null,'#81452e',1.3)
}
function joystick(c,l,p){
 const {x,y,r}=l.stick,ice=l.ice,s=r/130;
 c.save();c.translate(x,y);c.scale(s,s);
 const dark=ice?'#152352':'#241319',rim=ice?'#b1f7ff':gold(c,0,130);
 disc(c,0,6,129,dark,'#190c1844',7);
 disc(c,0,0,128,rim,dark,4);
 disc(c,0,0,118,ice?'#2185b5':'#643627',dark,2);
 disc(c,0,0,111,ramp(c,-110,220,...(ice?['#173d77','#1d5c93']:['#230f15','#4b2416'])),'#0007',2);
 for(let n=0;n<4;n++){
  const key=[1,8,2,4][n],down=p.mask&key;
  c.save();c.rotate(n*TAU/4);
  if(!ice)rivet(c,85.5,-85.5);
  const fg=down?ice?'#fff5dc':'#fff3ad':ice?'#a4edff':'#efb667';
  if(ice){
   oct(c,-36,-107,72,76,10,down?'#d14e83':'#2674b9','#102c59',3);
   rect(c,-26,-105,52,5,down?'#ffabba':'#76e3ff');
   rect(c,-32,-97,5,60,'#ffffff38')
  }else{
   path(c,'M-66 -82 Q0 -135 66 -82 L26 -34 Q0 -51 -26 -34Z',
    ramp(c,-109,75,...(down?['#fb9943','#b83f19']:['#80502d','#381e1a'])),'#201116',3);
   path(c,'M-59 -81 Q0 -126 59 -81',null,down?'#ffe688':'#cf8a4c',2.5)
  }
  if(down)c.translate(0,-4);
  shape(c,[-22,-68,0,-92,22,-68,12,-62,0,-74,-12,-62],fg,dark,2);c.restore()
 }
 if(!ice)for(let n=0;n<4;n++){
  c.rotate(TAU/4);disc(c,70,-70,4,p.mask&[10,6,5,9][n]?'#eda64d':'#945632')
 }
 c.translate(p.dx*34,p.dy*34);
 disc(c,0,6,49,'#15132bb8');
 disc(c,0,0,49,rim,dark,4);
 disc(c,0,-1,40,ramp(c,-41,80,...(ice?['#cffdff','#4ac8fd','#248fdc']:['#d39f58','#83422b','#53211d'])),dark,2.5);
 if(ice)crystal(c,0,-1,28,'#d9f7ff','#efffff');
 else{
  for(let n=0;n<8;n++){
   c.rotate(TAU/8);shape(c,[-4,-11,0,-32,4,-11,0,-14],'#f6c97a')
  }
  disc(c,0,0,13,rim,dark,2);disc(c,0,0,7,'#b4401b')
 }
 c.restore()
}
function insignia(c,key){
 if(key===16){
  for(const d of [-1,1]){
   c.save();c.scale(d,1);c.rotate(.8);
   path(c,'M-7 37V-40L0 -53L7 -40V37Z','#fffde5','#66201c',3);
   path(c,'M0 -48V24H6V-39Z','#aabac6');
   rect(c,-5,26,10,24,'#543828');
   path(c,'M-19 29L-14 20L0 24L14 20L19 29L0 32Z','#ffc657','#421b1a',2);
   disc(c,0,47,5,'#ffde74','#421b1a',2);c.restore()
  }
 }else if(key===32){
  for(const h of [6,-22]){
   shape(c,[-32,h+12,0,h-15,32,h+12,32,h+28,0,h+5,-32,h+28],h===6?'#91e1ff':'#ffffe3','#052c4b',2)
  }
 }else path(c,'M12 -45L-32 9L-6 7L-15 46L31 -10L5 -8L17 -45Z','#fffe99','#75372d',3)
}
function bronze(c,a,mask){
 const down=(mask&a.k)===a.k;
 c.save();c.translate(a.x,a.y);
 const scale=a.r/100;c.scale(scale,scale);
 const colors=a.k===16?['#ffc477','#de3c23','#8e1d1a','#621520']:a.k===32?['#86f6ff','#279bac','#136078','#112a4d']:['#e5afff','#9f56ab','#67216b','#43183c'];
 const dark='#251013';
 disc(c,0,6,100,dark,'#210f1666',8);
 disc(c,0,0,99,gold(c,0,100),dark,4);
 disc(c,0,0,88,'#411f19',dark,2.2);
 for(let i=0;i<4;i++){
  c.save();c.rotate((i+.5)*TAU/4);rivet(c,0,-93);c.restore()
 }
 c.translate(0,down?3:-3);
 const r=down?78:81;
 disc(c,0,0,r,down?'#ffe365':ramp(c,-r,r*2,...colors),'#26131a',3);
 disc(c,0,0,r-7,null,down?'#ffaa28':'#ffefb364',2.2);
 path(c,'M-54 -46Q-15 -89 44 -54Q-17 -77 -54 -46','#fff2bdc2');
 c.save();c.translate(0,-21);c.scale(.99,.88);insignia(c,a.k);c.restore();
 label(c,a.k===16?'攻击':a.k===32?'跳跃':'必杀',0,38,a.k===16?30:34,down?'#581c0e':'#fffbde',128,down?null:dark);
 c.restore()
}
function iceKey(c,a,mask){
 const pressed=mask&16;
 c.save();c.translate(a.x,a.y);c.scale(a.r/132,a.r/132);
 oct(c,-124,-108,248,244,43,'#092553','#091637',4);
 oct(c,-125,-121,250,246,40,ramp(c,-121,246,'#ffffff','#baf8ff','#37c6dc','#8bf0fc'),'#12214d',5);
 oct(c,-114,-110,228,225,37,'#2f6188','#0c2852',4);
 c.translate(0,pressed?7:-4);
 oct(c,-107,-104,214,209,34,pressed?'#ffbe3e':ramp(c,-104,209,'#ffafab','#f74577','#bc2566'),'#54234f',4);
 rect(c,-74,-100,148,7,'#fff2ddac');rect(c,-94,-76,7,36,'#fff8daa0');
 c.translate(0,-24);const dark='#151e47';
 path(c,'M-54 -36L0 -60L54 -36V34L0 57L-54 34Z','#1b8ce3',dark,6);
 shape(c,[-50,-33,0,-53,50,-33,0,-12],'#dffffa');
 shape(c,[-50,-27,-4,-7,-4,49,-50,30],'#63eaff');
 shape(c,[4,-7,50,-27,50,31,4,49],'#21c1fa');
 path(c,'M14 -50L-17 -17L3 -19L-8 4L10 0L-4 35L25 -9L9 -8L22 -29L5 -27Z',dark);
 rect(c,-43,-18,6,23,'#faffee');rect(c,-35,-16,7,7,'#ffffee');
 for(const x of [-66,64]){
  const y=x>0?17:-42;
  rect(c,x-13,y,28,7,'#ffffca');rect(c,x-2,y-10,7,28,'#ffffca')
 }
 label(c,'造冰 · 破冰',0,82,29,'#fffbee',157,'#83234e');c.restore()
}
export function paint(c,id,fx,l,info){
 const p=state(fx);p.host=!!(info.host||fx.solo);
 c.save();c.scale(l.unit,l.unit);c.lineJoin='round';
 rect(c,0,0,l.L,720,l.ice?'#0d1d3c':'#1c1219');
 bezel(c,l,p,fx,info);
 c.restore()
}

// Draw Blade's movable controls last so the SWF cannot cover a repositioned
// button. The surface sent over the network never includes either local HUD.
export function overprint(c,l,fx,editing=false){
 if(l.ice)return;
 const p=state(fx);c.save();c.scale(l.unit,l.unit);c.lineJoin='round';
 if(p.floating){
  const {zone:z}=l,f=p.floating;
  const x=clamp(f.x,z.left+45,z.end),y=clamp(f.y,z.joyTop,665);
  // Composite the entire stick as one translucent layer over the playfield.
  // Moving the anchor without changing direction reuses the same artwork.
  if(globalThis.document?.createElement){
   if(!p.joyImage){
    p.joyImage=document.createElement('canvas');
    p.joyImage.width=p.joyImage.height=320
   }
   const key=[f.r,p.mask&15,Math.round(p.dx*34),Math.round(p.dy*34)].join('/');
   if(key!==p.joyKey){
    const g=p.joyImage.getContext('2d');
    g.clearRect(0,0,320,320);g.lineJoin='round';
    joystick(g,{...l,stick:{...f,x:160,y:160}},p);p.joyKey=key
   }
   c.globalAlpha=x+f.r>l.side+40 ? .56 : .94;
   c.drawImage(p.joyImage,Math.round(x)-160,Math.round(y)-160)
  }else joystick(c,{...l,stick:{...f,x,y}},p)
 }
 // Cache the button artwork, independent of its center.
 if(!p.icons||p.iconSize!==l.fitKey){p.icons={};p.iconSize=l.fitKey}
 for(const a of l.action){
  const key=a.k+':'+((p.mask&a.k)===a.k);
  const size=Math.ceil(a.r*1.16);
  if(!p.icons[key]&&globalThis.document?.createElement){
   const image=document.createElement('canvas');image.width=image.height=size*2;
   const g=image.getContext('2d');g.lineJoin='round';
   bronze(g,{...a,x:size,y:size},p.mask);p.icons[key]=image
  }
  c.globalAlpha=!editing&&a.x-a.r<l.edge ? .8 : 1;
  if(p.icons[key])c.drawImage(p.icons[key],Math.round(a.x)-size,Math.round(a.y)-size);
  else bronze(c,a,p.mask)
 }
 c.restore()
}
