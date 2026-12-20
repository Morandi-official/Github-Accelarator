import {world,factions,missions,difficulty,spells,spellTips,roles,structure,jobs,perks,perksText,unitData,price,techCost,capacity,mapBook} from './rules.js';
import {frames} from './sprites.js';
import {stats} from './library.js';
const root='art/conquest/',gold='#ffdb8e',cream='#fff2d4',grey='#b9c9c9',mint='#72f6ca',red='#ff857d',blue='#85d6ff',pc=[mint,'#ffbd64'];
const colors=['Green','Red','Blue','Purple'],types=['Infantry','Archers','Cavalry','Magic','Siege'];
const tint=['#8de8ad','#ffa082','#a8daff','#dfb2ff'],chapter=['西境远征','赤焰北伐','冰原反击'];
const clamp=(lo,v,hi)=>Math.max(lo,Math.min(v,hi)),tau=2*Math.PI;
const num=n=>String(n).padStart(2,'0');
const time=t=>Math.floor(t/600)+':'+num(Math.floor(t/10)%60);
const unit=(f,k,t)=>colors[f]+types[k]+(t?t+1:'')+'Right_';
function asset(m,key){
 const bag=m.assets??={};
 if(!bag[key]){const a=new Image();a.src=root+key+'.webp';bag[key]=a}
 const im=bag[key];return im.complete&&im.naturalWidth?im:null
}
function audio(s,fx){
 const m=fx.mem,b=fx.audio;if(!b||!b.ctx)return;
 if(!m.bank){
  m.bank={};m.playing=new Set();
  for(const key of ['field','gold','sword','march','bow','spell','win']){
   fetch(root+key+'.ogg').then(r=>r.arrayBuffer()).then(d=>b.ctx.decodeAudioData(d)).then(d=>{
    if(!m.done){m.bank[key]=d;if(key==='field')play(m,b,key,.21,true)}
   }).catch(()=>{})
  }
 }
 if(m.stage!==s.phase&&s.phase===2)play(m,b,'win',.42);
 m.stage=s.phase;
 for(const [id,t,a,x,y,i] of s.ev){
  if(id<=(m.last??0))continue;
  m.last=id;
  if(s.t-t>8||i>=0&&i!==fx.seat&&a<=1)continue;
  const key=['march','march','gold','spell','gold','sword',null,'gold','bow'][a];
  if(key)play(m,b,key,a===8?.1:.26);
  if(a===2||a===5)fx.buzz?.(22)
 }
 if(s.phase===1&&fx.now>(m.nextAt||0)){
  const u=s.units.find(v=>v[9]===5);
  if(u){play(m,b,u[3]===1?'bow':'sword',.115);m.nextAt=fx.now+.42}
 }
}
function play(m,b,k,g,loop=false){
 if(!m.bank[k]||m.done||m.playing.size>9)return;
 const c=b.ctx,a=c.createBufferSource(),v=c.createGain();
 v.gain.value=g;a.buffer=m.bank[k];a.connect(v);v.connect(loop?b.out:b.effects||b.out);a.loop=loop;
 m.playing.add(a);a.onended=()=>{m.playing.delete(a);v.disconnect();a.disconnect()};a.start()
}
export function dispose(fx){
 const m=fx.mem;m.done=true;
 m.playing?.forEach(a=>{try{a.stop()}catch{}});
 m.assets={};m.bank={}
}
function pen(c,fx){
 const m=fx.mem,W=fx.width||1280,H=fx.height||720,i=fx.seat;
 m.buttons=[];
 function path(x,y,w,h,r=0){
  r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.arcTo(x+w,y,x+w,y+r,r);
  c.lineTo(x+w,y+h-r);c.arcTo(x+w,y+h,x+w-r,y+h,r);c.lineTo(x+r,y+h);c.arcTo(x,y+h,x,y+h-r,r);
  c.lineTo(x,y+r);c.arcTo(x,y,x+r,y,r);c.closePath()
 }
 function box(x,y,w,h,fill,stroke,r=10,width=1.6){
  path(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 }
 function grad(y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,j)=>g.addColorStop(j/(colors.length-1),v));return g
 }
 function text(t,x,y,z=22,fill=cream,align='center',max=W,bold=650){
  c.font=bold+' '+z+'px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=fill;c.fillText(t,x,y,max)
 }
 function pic(key,x,y,w,h,r=0,f=-1){
  const a=asset(m,key);if(!a)return;
  c.save();path(x,y,w,h,r);c.clip();
  const sw=a.width/(f<0?1:2),sh=a.height/(f<0?1:2),k=Math.max(w/sw,h/sh);
  c.drawImage(a,f<0?0:(f%2)*sw,f<0?0:(f>>1)*sh,sw,sh,x+(w-sw*k)/2,y+(h-sh*k)/2,w>sw*k?w:sw*k,h>sh*k?h:sh*k);c.restore()
 }
 function sprite(name,x,y,w,h,frame=0,flip=false,anchor=.5){
  const src=frames[name];if(!src?.length)return;
  const [id,sx,sy,sw,sh]=src[Math.floor(frame)%src.length],a=asset(m,'atlas'+id);
  if(!a)return;
  const k=Math.min(w/sw,h/sh);
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);c.drawImage(a,sx,sy,sw,sh,-sw*k/2,-sh*k*anchor,sw*k,sh*k);c.restore()
 }
 function hit(x,y,w,h,a){if(a)m.buttons.push({x,y,w,h,a})}
 function button(x,y,w,h,label,a,style=0,size=22){
  const [u,v,b,f]=[['#2a4050','#192938','#526976',cream],['#ffe39d','#d89e48','#fff2c1','#302316'],['#275653','#173e3d',mint,mint],['#26313d','#19232e','#43505c','#a6b5bd'],['#5e4191','#3e285e','#c6a0fe','#fff1ff']][style];
  box(x,y,w,h,grad(y,h,u,v),b,10,style===1?2.3:1.5);
  if(style===1)box(x+4,y+4,w-8,h-8,null,'#b8824170',7);
  text(label,x+w/2,y+h/2,size,f,'center',w-13);hit(x,y,w,h,a)
 }
 function badge(f,k,t,x,y,w,h){
  const key='IconT'+(t+1)+'_'+'KBWE'[f]+'_'+types[k];
  sprite(frames[key]?key:unit(f,k,t)+'Go',x,y,w,h,0)
 }
 return {c,m,W,H,i,fx,path,box,grad,text,pic,sprite,hit,button,badge}
}
function backdrop(d){
 const {W,H,box,pic,grad}=d;
 box(0,0,W,H,'#0b1927',null,0);pic('cover',0,0,W,H);
 box(0,0,W,H,grad(0,H,'#08111ed9','#0a1725d9','#0a141def'),null,0)
}
function choose(d,s){
 const {W,H,m,i,box,text,pic,hit,button,grad,badge,fx}=d;
 const p=s.p[i],q=s.p[1-i],own=s.host===i;
 const locked={note:'先取消就绪再调整'},other={note:'由房主选择战场与难度'},admin=!own?other:p.lock?locked:null;
 backdrop(d);
 const X=32,R=clamp(390,W*.303,510),A=W-R-30,L=A-X-28,Y=86,h=H-124;
 const card=(L-42)/4,top=Y+47,ch=Math.min(h-314,card*1.64),B=top+ch;
 text('城邦争霸',116,42,38,gold,'left');text('双人战役',302,46,23,cream,'left');
 text('TAKEOVER   /   IRIYSOFT',A-28,46,17,grey,'right',L-385);
 text(own?'你是房主':'队友是房主',A+6,45,21,grey,'left');
 text('01   选择阵营',X,Y+14,24,cream,'left');
 text((i+1)+'P · 你',X+L,Y+14,22,pc[i],'right');
 for(let f=0;f<4;f++){
  const x=X+(card+14)*f,sel=p.f===f;
  const y=top+(sel?-5:0);
  box(x,y,card,ch,'#192532','#162335',14);
  pic('leaders',x,y,card,ch,14,f);
  box(x,y,card,ch,grad(y+ch*.45,ch*.55,'#08132000','#081320bd','#081320'),null,14);
  box(x,y,card,ch,null,sel?gold:'#899aa779',14,sel?4:1.6);
  if(sel||q.f===f){
   const t=sel&&q.f===f?'1P + 2P':(sel?i+1:2-i)+'P',w=t.length>3?88:49;
   box(x+9,y+10,w,33,'#071622e6',sel?gold:pc[1-i],8);text(t,x+9+w/2,y+26,19,sel?gold:pc[1-i])
  }
  text(factions[f],x+card/2,y+ch-56,27,cream);
  text(spells[f],x+card/2,y+ch-24,20,tint[f]);
  hit(x,y,card,ch,p.lock?locked:{t:'faction',f})
 }
 const a=B+45;
 text('02   首发兵种',X,a,24,cream,'left');
 text('首发兵种更强，招募享 83 折',X+L,a,20,grey,'right');
 const bw=(L-48)/5,bh=Math.min(152,H-a-115);
 for(let k=0;k<5;k++){
  const x=X+(bw+12)*k,y=a+30,sel=p.lead===k;
  box(x,y,bw,bh,grad(y,bh,sel?'#645034':'#2b3e4c',sel?'#362616':'#142331'),sel?gold:'#4c606d',12,sel?3:1.4);
  badge(p.f,k,0,x+bw/2,y+bh*.34,bw-24,bh*.6);
  text(unitData(p.f,k)[0],x+bw/2,y+bh*.8,23,sel?gold:cream,'center',bw-10);
  hit(x,y,bw,bh,p.lock?locked:{t:'lead',k})
 }
 const y=a+bh+65;
 text(spells[p.f]+'   '+spellTips[p.f],X,y,21,tint[p.f],'left',L*.56);
 text(['近战扛伤','远程压制','克制射手','阵营特技','破盾拆城'][p.lead]+'  ·  '+price(p,p.lead)+' 金',X+L,y,21,gold,'right',L*.43);
 box(A,Y,R,H-Y-28,grad(Y,h,'#223748','#101e2b'),'#9b8a64',18);
 const x=A+20,w=R-40,mid=A+R/2,end=H-50,ph=H-Y-483;
 text(chapter[mapBook(s.n)]+'   '+num(s.n%8+1)+' / 08',mid,Y+35,25,gold);
 pic('field'+s.n,x,Y+68,w,ph,10);
 box(x,Y+68,w,ph,grad(Y+68,ph,'#09182a00','#09182a11','#061222e6'),'#86744f',10);
 text(missions[s.n],mid,Y+ph+37,26,cream,'center',w-30);
 const atlas=admin||{local:'atlas'};
 hit(x,Y+68,w,ph,atlas);
 button(x,end-351,w,56,own?'切换战场   ›':'等待房主选图',atlas,own?0:3);
 const ty=end-274;
 for(let r=0;r<3;r++)button(x+r*(w+9)/3,ty,(w-18)/3,56,difficulty[r],admin||{t:'rank',r},s.rank===r?1:0);
 text(['守军较少 · 额外收入','敌军增援 · 两军合击破盾','精锐驻防 · 多路反扑'][s.rank],mid,ty+82,19,grey);
 const cy=end-141;
 pic('leaders',x,cy-33,65,65,12,q.f);
 text((2-i)+'P  '+factions[q.f]+' · '+roles[q.lead],x+80,cy-13,21,pc[1-i],'left',w-80);
 text(q.lock?'队友已就绪':'队友正在选择',x+80,cy+17,19,q.lock?mint:grey,'left');
 button(x,end-75,w,75,p.lock?'已就绪  ·  取消':q.lock?'确认出征    ›':'准备出征    ›',{t:'lock',on:!p.lock},p.lock?2:1,28);
 if(m.panel==='atlas'){
  m.buttons=[];backdrop(d);
  text('战役地图',117,44,34,gold,'left');button(W-260,16,145,54,'返回',{local:'close'});
  const w=(W-132)/8,h=(H-225)/3;
  for(let b=0;b<3;b++){
   const y=82+b*(h+44);text(chapter[b],32,y+15,23,cream,'left');
   for(let k=0;k<8;k++){
    const n=b*8+k,x=31+k*(w+10),sel=n===s.n;
    pic('thumb'+n,x,y+39,w,h,10);box(x,y+39,w,h,grad(y+39,h,'#10253511','#06122222','#061222fa'),sel?gold:'#606d77',10,sel?4:1);
    text(num(k+1)+' '+missions[n],x+w/2,y+h+15,20,sel?gold:cream,'center',w-8);
    hit(x,y+39,w,h,{t:'map',n})
   }
  }
 }
}

function stage(d,s,x0,y0,scale){
 const {c,i,m,fx,box,text,pic,sprite}=d,w=world(s.n),p=s.p[i],now=fx.reduceMotion?0:fx.now;
 c.save();c.translate(x0,y0);c.scale(scale,scale);c.beginPath();c.rect(0,0,800,600);c.clip();
 m.map={x0,y0,scale};
 pic('field'+s.n,0,0,800,600);
 const ellipse=(x,y,rx,ry,f,b,r=1.8)=>{
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);if(f){c.fillStyle=f;c.fill()}if(b){c.strokeStyle=b;c.lineWidth=r;c.stroke()}
 };
 const flag=(x,y,j)=>{
  c.beginPath();c.moveTo(x,y);c.lineTo(x,y-36);c.lineTo(x+28,y-34);c.lineTo(x+25+2*Math.sin(now*4),y-14);c.lineTo(x,y-15);c.closePath();c.fillStyle=pc[j];c.fill();c.lineWidth=2;c.strokeStyle='#17252c';c.stroke();
  text(j+1,x+13,y-24,16,'#092023')
 };
 const shot=(x,y,u,v,amt,color)=>{
  if(amt>=1||amt<0)return;
  c.strokeStyle=color;c.lineWidth=2;c.beginPath();
  for(let t of [Math.max(0,amt-.16),amt])c.lineTo(x+(u-x)*t,y+(v-y)*t-68*t*(1-t));
  c.stroke();ellipse(x+(u-x)*amt,y+(v-y)*amt-68*amt*(1-amt),3.7,3.7,'#fff6d3',color)
 };
 const bar=(x,y,L,f,color,h=5)=>{
  box(x-L/2-1.5,y-1.5,L+3,h+3,'#101c25',null,3);
  box(x-L/2,y,Math.max(.1,L*f),h,color,null,2)
 };
 const town=j=>s.towns.find(b=>b.j===j);
 if(m.pulse&&fx.now-m.pulse.at<.42){
  const [x,y]=w.nodes[m.pulse.j],t=(fx.now-m.pulse.at)/.42;
  c.save();c.globalAlpha=1-t;ellipse(x,y,25+41*t,14+19*t,null,pc[i],4);c.restore()
 }
 // A marching dotted line previews the selected rally route.
 if(p.base>=0&&p.target!==p.base){
  let j=p.base;
  c.save();c.lineCap='round';c.setLineDash([2,11]);c.lineDashOffset=-now*17;c.beginPath();
  c.moveTo(...w.nodes[j].slice(0,2));
  for(let limit=0;limit<w.nodes.length&&j!==p.target;limit++){
   const to=w.tod[j][p.target];if(to<0)break;
   for(const [x,y] of w.path[j][to])c.lineTo(x,y);
   j=to
  }
  c.lineWidth=6;c.strokeStyle='#1623329c';c.stroke();c.lineWidth=3.5;c.strokeStyle=pc[i];c.stroke();c.restore()
 }
 for(const a of s.sites){
  const [x,y,z]=w.nodes[a.j],b=town(w.owner[z]),can=b?.a>=0;
  if(a.b<0){
   ellipse(x,y,23,13,can?'#083332ce':'#322d26b0',can?mint:'#efe0b1');
   text(can?'+':'◇',x,y,can?27:20,can?mint:cream)
  }else sprite(['Mine','Obelisk','Village'][a.b]+colors[b.f],x,y+11,72,60,0,false,1)
 }
 w.chests.forEach((j,n)=>{
  if(s.cache[n])return;
  const [x,y]=w.nodes[j];ellipse(x,y,28,10,'#ffe05385',gold);sprite('Chest',x,y-12+Math.sin(now*3)*1.7,65,64)
 });
 const sorted=[];
 for(const b of s.towns){
  const [x,y,,t]=w.nodes[b.j],color=b.a<0?red:mint;
  const h=[0,80,102,98][t],base=p.base===b.j;
  ellipse(x,y,50,23,'#1e231878',base?gold:color,base?3:2);
  sprite(['','Town','Castle','MageTower'][t]+colors[b.f],x,y+18,120,h,0,false,1);
  const ty=y-h+7;
  bar(x,ty,72,b.h/b.max,color,7);
  if(b.level)text('◆'.repeat(b.level),x,ty-10,13,gold);
  if(b.a<0&&s.rank&&!b.breached){box(x-56,ty-9,20,23,'#301f28',red,5);text('盾',x-46,ty+3,14,gold)}
  if(b.breached){box(x-56,ty-9,20,23,'#17393c',gold,5);text('破',x-46,ty+3,14,mint)}
  if(base){box(x-59,ty-9,26,23,'#17393c',gold,5);text('营',x-46,ty+3,16,gold)}
  if(b.fire>7&&b.aim)shot(x,y-h*.55,b.aim[0],b.aim[1]-15,(12-b.fire)/5,'#ffcc60')
 }
 for(let j=0;j<2;j++){
  const id=s.p[j].target,[x,y]=w.nodes[id];
  ellipse(x,y,34+j*6+2*Math.sin(now*4),16+3*j,null,pc[j],2);
  flag(x+(j?33:-56),y+14,j)
 }
 const amount=clamp(0,((s.t!==m.tick?0:fx.now-m.tickAt)||0)*13,1);
 if(s.t!==m.tick){m.tick=s.t;m.tickAt=fx.now;m.prev=m.units;m.units=s.units}
 for(const u of s.units){
  const last=m.prev?.find(q=>q[0]===u[0])||u;
  const x=last[5]+amount*(u[5]-last[5]),y=last[6]+amount*(u[6]-last[6]);
  // Move overlapping squads into ranks, leaving the flag & health bar readable.
  const n=sorted.filter(a=>Math.abs(a.ax-x)<21&&Math.abs(a.ay-y)<22).length;
  const ax=n?((n+1)>>1)*((n%2)?-1:1)*22:0;
  sorted.push({u,ax:x,ay:y,x:x+ax,y:y+9+Math.floor((n+1)/2)*10})
 }
 for(const {u,x,y} of sorted.sort((a,b)=>a.y-b.y)){
  const [id,j,f,k,tr,,,hp,go,atk,face,ice,guard,,tx,ty]=u;
  const big=j===-2,col=big?gold:j<0?red:pc[j],tall=big?68:k===2||k===4?49:39;
  const name=(big?'GrayMagicRight_':unit(f,k,tr))+(atk?'Attack':'Go');
  const t=atk?Math.min(.99,(5-atk+amount)/5)*(frames[name]?.length||1):go?now*14+id:0;
  ellipse(x,y,19,7,'#14201580',j===i&&(p.kind===-1||k===p.kind)?col:null,1.6);
  const count=k===2?2:big||k>2?1:3;
  for(let z=0;z<count;z++){
   const dx=z===count-1?0:z===0?-14:13;
   sprite(name,x+dx,y+(dx?-6:3),tall*1.42,tall,t,face<0,1)
  }
  if(guard||ice)ellipse(x,y-tall/2,23,tall*.68,ice?'#86eaff99':'#ffed7440',ice?blue:gold);
  if(atk&&Math.hypot(tx-x,ty-y)>49)shot(x,y-tall*.72,tx,ty-16,(5-atk+amount)/5,k===3?'#92edff':gold);
  bar(x,y+6,big?51:33,hp/100,col,4.2)
 }
 for(const [,t,key,x,y,j,v] of s.ev){
  const age=(s.t-t+amount)/10;if(age<0||age>1.5)continue;
  const color=j>=0?pc[j]:red;
  c.save();c.globalAlpha=clamp(0,2.35-1.6*age,1);
  if(key===8){
   if(age<.65){c.globalAlpha=1-age/.65;sprite((j===-2?'GrayMagicRight_':unit(Math.floor(v/5),v%5,0))+'Die',x,y,60,50,age*10,false,1)}
  }else{
   if(key===3&&age<.82){
    const effect=['SpellThunder','FireBallExplosion','IceBlastExplosion','RaiseDeadSpellEffect'][v];
    sprite(effect,x,y-50,195,185,age*11);ellipse(x,y,99*age+29,60*age+16,null,tint[v],3)
   }
   if(key===0){if(age<.65)ellipse(x,y,20+age*64,9+age*30,null,color,3)}
   else{
    const label=['','援军集结',j<0?'据点失守':'占领  +64',j<0?'敌袭法阵':spells[v],'宝藏  +85','合围破盾！','敌军增援','建设完成'][key];
    const ty=clamp(26,y-58-age*47-(key%2)*24,570),l=label.length*18+15,tx=clamp(l/2+3,x,797-l/2);
    box(tx-l/2,ty-14,l,27,'#102033e8',null,6);
    text(label,tx,ty,17,key===5||key===4?gold:color)
   }
  }
  c.restore()
 }
 c.restore()
}

function battle(d,s){
 const {m,W,H,i,box,grad,text,button,pic,hit,badge,sprite}=d,w=world(s.n),p=s.p[i],q=s.p[1-i];
 const scale=Math.min((W-320)/800,H/600),extra=W-800*scale;
 const left=extra>=534?Math.min(extra-370,W*.158):0;
 const R=extra-left,top=(H-600*scale)/2,A=W-R,x=A+14,r=R-28,mid=x+r/2;
 const ours=s.towns.filter(b=>b.a>=0).length;
 const wave=Math.ceil((s.waveAt-s.t)/10),clock=time(Math.max(0,4500-s.t));
 box(0,0,W,H,'#101d29',null,0);
 stage(d,s,left,top,scale);
 const title=missions[s.n]+'   '+ours+'/'+s.towns.length;
 if(left){
  box(0,0,left,H,grad(0,H,'#233642','#111c29'),'#967952',0,2);
  const a=left/2;
  text(num(s.n%8+1)+' / 08',a,106,19,gold);text(missions[s.n],a,139,24,cream,'center',left-16);
  text(difficulty[s.rank]+'   '+clock,a,169,21,grey);text('据点  '+ours+' / '+s.towns.length,a,204,22,mint);
  for(let n=0;n<2;n++){
   const j=n?1-i:i,b=s.p[j],y=235+n*193;
   pic('leaders',a-47,y,94,91,15,b.f);box(a-47,y,94,91,null,pc[j],15,2);
   text((j+1)+'P · '+(n?'队友':'你'),a,y+116,22,pc[j]);
   text(factions[b.f],a,y+148,22,cream);
  }
  text('敌援  '+wave+' 秒',a,H-76,22,wave<5?red:grey);text('★  '+s.stars,a,H-36,22,gold)
 }else{
  const l=left+400*scale,y=top+13;
  box(l-216,y,432,43,'#101d2aed','#c0a672',10);
  text(title,l-198,y+21,20,cream,'left',183);text(clock,l+34,y+21,20,gold);
  text('敌援 '+wave+' 秒',l+195,y+21,20,wave<5?red:grey,'right')
 }
 box(A,0,R,H,grad(0,H,'#263d4c','#142637','#101b28'),'#967952',0,2);
 pic('leaders',x,14,62,62,12,p.f);box(x,14,62,62,null,pc[i],12,2);
 text((i+1)+'P   '+factions[p.f],x+75,31,22,pc[i],'left',r-145);
 text('队友  '+factions[q.f],x+75,60,17,pc[1-i],'left',r-145);
 box(x,90,r,57,'#08172395','#455566',9);
 text('金 '+p.g,x+13,118,22,gold,'left',r*.28);text('法 '+p.m,mid,118,22,blue);
 text('兵 '+p.used+'/'+capacity(p),x+r-13,118,21,cream,'right',r*.32);
 const tab=m.tab||0;
 for(let k=0;k<3;k++)button(x+k*(r+7)/3,161,(r-14)/3,55,['招募','编队','升阶'][k],{local:'tab',k},tab===k?1:0);
 const a=225,b=H-197,bw=(r-9)/2,bh=(b-a-16)/3;
 const warn=note=>({note});
 const fort=s.towns.find(v=>v.j===p.base);
 for(let k=0;k<6;k++){
  const col=k%2,xx=x+(bw+9)*col,y=a+Math.floor(k/2)*(bh+8);
  if(k===5){
   if(tab===1)button(xx,y,bw,bh,'选择全军',{t:'select',k:-1},p.kind===-1?2:0);
   else {
    const full=fort?.level===2;
    box(xx,y,bw,bh,'#2f343a','#ad9066',10);
    text('加固兵营',xx+bw/2,y+bh*.34,21,gold);
    text(full?'已满阶':'120 金',xx+bw/2,y+bh*.68,20,grey);
    hit(xx,y,bw,bh,!fort?warn('先夺回城市'):full?warn('兵营已满阶'):p.g<120?warn('需要 120 金'):{t:'rampart',j:p.base})
   }
   continue
  }
  const tier=p.tier[k],cost=tab===2?techCost(p,k):price(p,k);
  const count=s.units.filter(v=>v[1]===i&&v[3]===k).length;
  const full=tab===2&&tier+1>=stats[p.f][k].length;
  const space=tab===0&&p.used+unitData(p.f,k)[10]>capacity(p);
  const ok=tab===1||(!space&&!full&&p.g>=cost&&(tab===2||!!fort)),sel=tab===1&&p.kind===k;
  const idx=tier+(tab===2&&!full?1:0);
  const size=Math.min(bw*.42,bh*.79);
  box(xx,y,bw,bh,sel?'#234841':ok?grad(y,bh,'#384e5c','#21333f'):'#1f2f3e',sel?mint:ok?'#aa956e':'#435462',10,sel?2.8:1.5);
  badge(p.f,k,idx,xx+size/2+5,y+bh*.5,size,size);
  const cx=xx+(size+bw)/2,mw=bw-size-8;
  text(roles[k]+['','Ⅱ','Ⅲ'][idx],cx,y+bh*.33,21,ok?cream:grey,'center',mw);
  text(tab===1?count+' 队':full?'满阶':space?'满员':cost+' 金',cx,y+bh*.68,19,ok?tab===1?mint:gold:grey,'center',mw);
  const note=space?'人口不足，建村落可扩充':full?'这个兵种已达最高阶':tab===0&&!fort?'夺回据点后可以招募':'还差 '+(cost-p.g)+' 金';
  hit(xx,y,bw,bh,ok?{t:['train','select','upgrade'][tab],k}:warn(note))
 }
 const ready=p.cd===0&&p.m>=60&&p.base>=0,suffix=p.cd?Math.ceil(p.cd/10)+' 秒':'60 法力';
 text([p.kind<0?'全部队伍':roles[p.kind]+'分队','选择兵种，再点地图','升阶效果保留至战役结束'][tab]+(tab===0?'  ·  点地图下令':''),mid,H-169,20,grey,'center',r);
 button(x,H-141,r,74,spells[p.f]+'   '+suffix,ready?{t:'spell',j:p.target}:warn(p.cd?'法术冷却中':p.base<0?'先夺回城市':'法力不足'),ready?4:3,24);
 text(spellTips[p.f],mid,H-33,20,tint[p.f],'center',r);
 const msg=s.noLand?'失去据点  ·  '+Math.ceil((155-s.noLand)/10)+' 秒内反攻':s.combo?'双军合围  ·  攻城强化':s.t<95?'点击敌城进攻，点己方城镇驻守':s.t<165?'点击领地内的 ＋ 建造设施':'';
 if(msg){
  const x=left+400*scale,y=top+600*scale-39;
  box(x-210,y-22,420,44,'#0c192aea',s.noLand?red:gold,10);text(msg,x,y,22,s.noLand?red:cream)
 }
 if(m.panel==='build'){
  const j=m.site,site=s.sites.find(a=>a.j===j);
  if(!site||site.b!==-1||!isOurs(w,s,j)){m.panel=null;return}
  m.buttons=[];m.map=null;
  const l=left+400*scale,Y=H/2-165;
  box(left,0,800*scale,H,'#0a14277a',null,0);hit(0,0,W,H,{local:'close'});
  box(l-365,Y,730,330,'#152636f7',gold,18);text('领地建设   ·   双方共享',l,Y+43,27,gold);
  for(let k=0;k<3;k++){
   const x=l-340+230*k;
   box(x,Y+84,220,210,'#263d4c','#b89d6c',12);
   sprite(['Mine','Obelisk','Village'][k]+colors[p.f],x+110,Y+143,122,95);
   text(jobs[k]+'  ·  90 金',x+110,Y+213,23,cream);
   text(['每秒 +2 金','每秒 +1 法力','人口上限 +1'][k],x+110,Y+257,22,mint);
   hit(x,Y+84,220,210,p.g<90?warn('需要 90 金'):{t:'build',j,k})
  }
  button(l+272,Y+13,70,53,'×',{local:'close'},0,30)
 }
}
function reward(d,s){
 const {W,H,i,text,button,box,grad,pic,sprite,hit}=d,p=s.p[i],q=s.p[1-i];
 backdrop(d);
 const mid=W/2,cw=Math.min(366,(W-156)/3),y=H/2-165;
 text('战区收复   ·   '+missions[s.n],mid,y-122,37,cream);
 text('★  '.repeat(s.reward).trim(),mid,y-65,33,gold);
 for(let k=0;k<3;k++){
  const id=s.opts[i][k],x=mid+(k-1)*(cw+25)-cw/2,sel=p.choice===id;
  box(x,y,cw,355,grad(y,355,sel?'#5e573c':'#2b4554','#102030'),sel?gold:'#928366',15,sel?4:2);
  box(x+9,y+9,cw-18,337,null,'#dcc28c44',10);
  text('敕令   '+num(id+1),x+cw/2,y+44,20,gold);
  sprite(['Castle','Town','Mine','MageTower','Village','Obelisk'][id]+colors[p.f],x+cw/2,y+138,157,127);
  text(perks[id],x+cw/2,y+225,33,cream);text(perksText[id],x+cw/2,y+278,23,grey);
  text(sel?'已选择':'第 '+(p.perk[id]+1)+' 层',x+cw/2,y+320,21,sel?gold:mint);
  if(p.choice===-1)hit(x,y,cw,355,{t:'perk',k})
 }
 text(p.choice>=0?'已选定  ·  等待队友':'选择一道敕令，增益可在本战役叠加',mid,y+405,24,cream);
 text('下一关  ·  '+missions[s.n+1]+'     /     '+(q.choice<0?'队友正在选择':'队友选择了'+perks[q.choice]),mid,y+450,21,grey)
}
function isOurs(w,s,j){return s.towns.find(b=>b.j===w.owner[w.nodes[j][2]])?.a>=0}
export function draw(c,s,fx){
 const d=pen(c,fx),{m,W,H,box,text}=d;
 if(m.current!==s.n||m.phase!==s.phase){
  if(m.current!==undefined&&s.n!==m.current)delete m.assets?.['field'+m.current];
  Object.assign(m,{current:s.n,phase:s.phase,pulse:null,map:null,panel:null,units:null,prev:null,tick:-1,down:null,tab:0,until:0})
 }
 audio(s,fx);
 if(s.phase===0)choose(d,s);
 else if(s.phase===2&&!s.result)reward(d,s);
 else battle(d,s);
 if(m.down?.b){const {x,y,w,h}=m.down.b;box(x,y,w,h,'#fff5bb33',gold,10,2)}
 if(m.until>fx.now){
  const x=s.phase===1&&m.map?m.map.x0+m.map.scale*400:W/2;
  box(x-196,74,392,52,'#071520ee',gold,10);text(m.toast,x,100,22,cream)
 }
}
function order(s,m,x,y,i){
 const l=m.map,w=world(s.n),p=s.p[i];
 if(!l)return;
 x=(x-l.x0)/l.scale;y=(y-l.y0)/l.scale;
 if(x<0||x>800||y<0||y>600)return;
 let j=-1,best=Infinity;
 for(let k=0;k<w.nodes.length;k++){
  const [a,b,z,t]=w.nodes[k],fort=t>0&&t<4;
  if(t===4&&s.cache[w.chests.indexOf(k)]||t===5&&!s.units.some(v=>v[1]===-2&&v[5]===a&&v[6]===b))continue;
  const delta=Math.hypot(x-a,y-b+(fort?clamp(0,b-y,60):t===4?12:0));
  const v=delta+(fort?0:t===0?33:3);
  if(v<best&&delta<(fort?60:t?36:58)){j=k;best=v}
 }
 if(j<0)return {note:'点击城市、宝箱或道路节点下令'};
 if(w.nodes[j][3]===6){
  if(!isOurs(w,s,j))return {note:'占领这片领地后即可建造'};
  const k=s.sites.find(a=>a.j===j).b;
  return k<0?{local:'build',j}:{note:jobs[k]+' · '+['每秒 +2 金','每秒 +1 法力','人口上限 +1'][k]}
 }
 return {t:'command',j,k:p.kind}
}
export function back(fx){const m=fx.mem;if(m.panel){m.panel=null;return true}return false}
export function touch(s,e,fx){
 const m=fx.mem;
 if(e.type==='down'){
  const b=m.buttons?.slice().reverse().find(a=>e.x>=a.x&&e.x<=a.x+a.w&&e.y>=a.y&&e.y<=a.y+a.h);
  m.down={x:e.x,y:e.y,id:e.id,b};return
 }
 if(!m.down||m.down.id!==e.id||e.type==='move')return;
 const down=m.down;m.down=null;
 if(e.type!=='up'||Math.hypot(e.x-down.x,e.y-down.y)>42)return;
 const act=down.b?.a||(s.phase===1?order(s,m,e.x,e.y,fx.seat):null);
 if(!act)return;
 if(act.note){m.toast=act.note;m.until=fx.now+1.42;return}
 fx.buzz?.(8);fx.sound?.('tap');
 if(act.local){
  if(act.local==='tab')m.tab=act.k;
  else{m.panel=act.local==='close'?null:act.local;m.site=act.j}
  return
 }
 m.panel=null;
 if(act.t==='command')m.pulse={at:fx.now,j:act.j};
 return act
}
