// Touch surfaces for four cooperative trades. The field map and paper journal
// stay available to a roaming player while a partner waits for an invitation.
import {TAU,clamp,islands,stations,has,count} from './world.js';
import {TRADES,STATIONS,tradeLevel,built} from './districts.js';
import {joined,workPlan,suggestion,noteAt,noteHead,noteSeat,streamAt,streamHead,catchAt,rays} from './trades.js';
import {guildHouse} from './town.js';
import {who} from './navigation.js';
import {ell,disk,line as stroke,poly,rect,grad,glow,txt,star,pill,pcolors} from './paint.js';
const line=(g,c,w,x,y,u,v)=>stroke(g,x,y,u,v,c,w);
import {panel,button,darkPage,inside,lines,postmark,portrait,navy,green,blue,red,sepia,gold,cream} from './paper.js';
const {sin,cos,min,max,floor,abs,round,hypot,PI}=Math;
const ink='#143044',dim='#6d939a',pearl='#fff9e6',sky='#92eee2';
const guides=[
 '圆珠滑到左侧光圈时，点下方敲击。双星珠需要两人同时敲。',
 '从蝴蝶出发，点或滑向相邻空格。沿途采花，停在同色花环，合力铺满整座花园。',
 '点选航道，接住同色银鱼。红蟹会多记一次失误。也可以在海面上滑动换道。',
 '点按自己的镜片转向。要让两道光进同色星门，所有镜片都得有光经过。'
];
const steps=['铜珠经过光圈时落锤','两只蝴蝶铺满所有格','操船接鱼，避开礁蟹','光线进入右侧同色星门'];
const liveName=['敲击','花径','救鱼','折光'];
function facade(g,type,level,x,y,k,t){
 g.save();g.translate(x,y);g.scale(k,k);
 ell(g,0,0,141,18,'#15314060');
 guildHouse(g,type,level,t);
 g.restore();
}
export function logGuild(g,s,fx){
 const m=fx.mem,choice=m.district??STATIONS[max(0,s.p[fx.seat].i)].type;
 const d=TRADES[choice],f=s.fair,t=fx.now;
 const n=tradeLevel(f,choice);
 txt(g,'群岛共建',148,172,25,navy,'left');
 txt(g,'修复 '+count(f.built)+'/4    金章 '+count(f.gold)+'/12',515,173,20,sepia,'right');
 for(let j=0;j<4;j++){
   const a=TRADES[j],pick=j===choice,y=204+j*107;
   rect(g,142,y,372,96,19,pick?a.tint:'#fff9df',pick?'#ffd57c':'#c6ae80',pick?3:1.7);
   postmark(g,194,y+48,30,pick?gold:a.tint,a.icon);
   txt(g,a.name,246,y+32,24,pick?cream:navy,'left');
   txt(g,built(s,j)?'已修复':tradeLevel(f,j)+'/3',493,y+32,20,pick?gold:a.tint,'right');
   txt(g,a.game+'  ·  '+a.skill,246,y+66,20,pick?cream:sepia,'left');
 }
 darkPage(g,535,149,603,217);
 const open=n===3;
 glow(g,656,262,102,d.tint+'be');
 facade(g,choice,n,658,333,.55,t);
 txt(g,(open?'共同能力':'修复奖励')+' · '+d.skill,772,188,25,gold,'left');
 lines(g,d.gift,773,232,317,21,cream,31);
 txt(g,open?'已生效，仍可重玩争夺金章':'完成下方三项，自动修复',774,329,19,sky,'left');
 for(let j=0;j<3;j++){
   const id=d.islands[j],a=STATIONS[id],y=380+j*78,won=has(f.won,id);
   rect(g,536,y,599,69,16,won?'#e4eccb':'#fff7da','#c9ae78',1.8);
   const c=has(f.gold,id)?'#e79522':won?green:'#bea874';
   disk(g,572,y+34,18,c,navy,1.6);star(g,572,y+34,13,pearl);
   txt(g,islands[id].name,604,y+34,22,navy,'left');
   txt(g,a.name,742,y+34,20,d.tint,'left');
   txt(g,has(f.gold,id)?'金章':won?'已得':has(f.paused,id)?'已暂停':'未得',940,y+34,19,sepia,'right');
   button(g,s.dive>=0?'遗迹中':won?'再挑战':'标记工坊',960,y+8,156,s.dive<0,d.tint,49);
 }
 txt(g,'靠近工坊发起邀请，搭档可远程加入。退出后保留进度。',828,632,19,sepia,'center',640,null,581);
}
export function logGuildInput(s,e,fx,focus){
 const m=fx.mem;
 for(let i=0;i<4;i++)if(inside(e,137,199+i*107,385,104)){m.district=i;return}
 if(s.dive>=0)return;
 const a=m.district??STATIONS[max(0,s.p[fx.seat].i)].type;
 for(let i=0;i<3;i++)if(inside(e,530,373+i*78,613,78)){
   const id=TRADES[a].islands[i],p=stations[id];
   focus(m,'');return {k:'mark',x:p.x,y:p.y};
 }
}
export function inviteMsg(g,s,fx){
 const h=fx.seat;
 const r=s.fair.r;if(!r||r.done||joined(s,h))return;
 const d=TRADES[STATIONS[r.i].type];
 rect(g,76,97,437,114,23,'#142c42f5',gold,2.1);
 txt(g,'搭档邀请你参加「'+d.game+'」',95,127,22,gold,'left');
 button(g,'稍后',97,151,128,true,'#785347',42);
 button(g,'加入共建',244,151,248,true,green,42);
}
const action=(s,op,i)=>({k:'work',w:s.fair.serial,op,i});
export function inviteInput(s,e,fx){
 const r=s.fair.r;
 if(!r||r.done||joined(s,fx.seat)||!inside(e,70,87,452,130))return;
 if(e.x<234&&e.y>145)return action(s,'decline');
 return action(s,'join');
}
function emblem(g,x,y,h,size=10){
 if(h)poly(g,[x,y-size,x+size*.71,y,x,y+size,x-size*.71,y],cream,navy,1);
 else star(g,x,y,size,cream,navy);
}
function lobby(g,s,fx,m,r){
 const d=TRADES[m.type],t=fx.now,h=fx.seat,n=tradeLevel(s.fair,m.type),done=r.done>0;
 const ready=has(r.ready,h),q=1-h,other=has(r.ready,q),otherIn=has(r.members,q);
 darkPage(g,139,143,457,481);
 glow(g,368,340,224,d.tint+'cd');
 facade(g,m.type,n,369,483,1.01,t);
 postmark(g,204,208,34,gold,d.icon);
 txt(g,d.name,366,550,28,cream);
 for(let j=0;j<3;j++)star(g,367+(j-1)*53,591,19,j<n?gold:'#4d6378');
 if(done){
   postmark(g,1061,217,39,d.tint,r.done===2?'金':'成');
   txt(g,r.built?'重建完成':r.fresh?'收到了新材料':'挑战完成',647,195,25,d.tint,'left');
   txt(g,r.built?d.name:m.name,647,245,34,navy,'left');
   lines(g,r.built?d.outro:m.text,647,310,467,23,navy,34);
   line(g,'#bc9466',1.8,646,401,1114,401);
   const text=r.built?'解锁「'+d.skill+'」'+d.gift:r.fresh?'探索星辉 +9，金币 +7，晶矿 +1，莓果 +2，双人共鸣恢复至满。':'首次材料已经收录。再挑战可争取金章，不会重复消耗材料。';
   lines(g,text,646,437,459,21,d.tint,30);
   txt(g,r.done===2?'精工金章':'修复印章',646,516,21,sepia,'left');
   txt(g,m.total?'两人合拍 '+r.bonus+' 次':'走了 '+r.touches+' 步',1113,517,20,sepia,'right');
   button(g,'继续探索',647,552,466,true,d.tint,61);
 }else{
   txt(g,m.name+'  ·  '+islands[m.i].name,645,176,25,d.tint,'left');
   lines(g,n===0&&!has(s.fair.won,m.i)?d.intro:m.text,645,223,466,22,navy,32);
   line(g,'#c7ae78',1.6,646,318,1115,318);
   txt(g,steps[m.type],648,359,24,navy,'left');
   txt(g,(!m.total?'不用提示，':'')+(m.type===1?'回退不超过 5 次':m.type===3?'转错不超过 3 次':'失误不超过 3 次')+'可得金章',647,402,20,sepia,'left');
   for(const k of [0,1]){
     const x=653+232*k,on=has(r.ready,k);
     disk(g,x+17,476,17,pcolors[k],navy,2);emblem(g,x+17,476,k);
     txt(g,who(k)+(k===h?' · 我':''),x+44,463,21,navy,'left');
     txt(g,on?'准备就绪':has(r.members,k)?'准备中':'邀请已发出',x+44,492,19,on?green:sepia,'left');
   }
   button(g,ready?'等待搭档':r.t?'准备继续':'我准备好了',647,533,465,!ready,d.tint,62);
   txt(g,'两人准备后开始，关闭可保留进度',881,627,18,sepia);
 }
}
function style(g,x,y,w,h,c){
 rect(g,x,y,w,h,22,grad(g,y,h,c,'#10283b'),'#ffefc7',2.1);
 rect(g,x+8,y+8,w-16,h-16,16,null,'#f6eee63d',1.4);
}
function controls(g,s,fx,m,r,a){
 const t=fx.now,h=fx.seat,d=TRADES[m.type];
 txt(g,who(h)+' · 你',883,177,24,navy,'left');
 disk(g,852,177,17,pcolors[h],ink,1.5);emblem(g,852,177,h);
 lines(g,guides[m.type],836,220,275,21,navy,30);
 if(m.total){
   for(let j=0;j<2;j++){
     const x=843+138*j;
     txt(g,who(j)+' '+r.load[j]+'/'+m.total,x+60,365,20,navy);
     rect(g,x,386,122,12,6,navy);
     rect(g,x+2,388,118*min(1,r.load[j]/m.total),8,4,j?'#ffaf40':'#21c8a5');
   }
   const done=r.load[h]>=m.total;
   if(m.type===0){
     const down=fx.mem.work?.press>t,dy=down?5:0;
     button(g,'',841,441+dy,272,!done,'#a3452c',105-dy);
     g.save();g.translate(898,485+dy);g.rotate(down?-.75:.29);
     line(g,'#79482c',12,0,-18,0,31);line(g,gold,4,-3,-18,-3,28);
     rect(g,-25,-23,50,23,5,grad(g,-21,24,'#fff6db','#dbab69','#755054'),ink,2);
     rect(g,-9,-24,18,25,3,navy);star(g,1,-12,7,gold);g.restore();
     txt(g,done?'已完成':'敲击',1004,494+dy,29,cream);
   }else{
     for(let j=0;j<3;j++){
       const x=827+100*j,sel=a===j;
       button(g,['左','中','右'][j],x,439,91,!done,sel?green:blue,91);
       if(sel)star(g,x+45,512,8,cream);
     }
   }
   txt(g,done?'已完成，给搭档加油！':'合拍 '+r.bonus+' 次    失误 '+r.miss+' 次',975,595,21,sepia);
 }else{
   const status=m.type===1?'开花 '+(r.b[0].length+r.b[1].length)+' / '+m.w*m.h:'亮镜 '+a.lit.filter(Boolean).length+' / '+m.at.length;
   txt(g,status,973,388,24,d.tint);
   rect(g,834,418,272,6,3,'#c2b485');
   const k=m.type===1?(r.b[0].length+r.b[1].length)/(m.w*m.h):a.lit.filter(Boolean).length/m.at.length;
   rect(g,834,418,272*k,6,3,d.tint);
   let tip=m.type===1?'点自己的路径可回退':'两束光可以交叉';
   if(r.help){
     tip=suggestion(m,r,h)>=0?'跟随发光提示':'等待搭档操作';
     if(m.type===1&&suggestion(m,r,h)>=0&&r.b[h].includes(suggestion(m,r,h)))tip='点发光格回退，再试一次';
   }
   txt(g,tip,971,482,20,navy);
   button(g,r.help?'提示已开启':'提示下一步',836,539,276,!r.help,d.tint,62);
 }
}
function keyboard(g,r,m,t,h,u){
 const x0=279,rate=4.3;
 style(g,137,143,655,486,'#6d343e');
 for(let k=0;k<2;k++){
   const y=280+k*174,own=k===h,c=pcolors[k];
   rect(g,166,y-61,596,122,22,own?'#754730':'#3d2c3a',own?gold:'#7d5e59',2.2);
   rect(g,178,y-25,573,50,25,'#271f32');
   rect(g,177,y-2,573,4,2,c+'8a');
   g.save();g.beginPath();g.rect(177,y-44,574,88);g.clip();
   for(let j=max(0,noteHead(m,r)-2);j<noteHead(m,r)+8;j++){
     const x=x0+rate*(noteAt(m,j)-u);
     if(x>787||x<135||!noteSeat(m,j,k)||r.hit[k]===j+1||r.load[k]>=m.total)continue;
     const duet=m.notes[j%m.notes.length]===3;
     glow(g,x,y,36,c+'87');disk(g,x,y,21,c,cream,2.4);emblem(g,x,y,k,14);
     if(duet){star(g,x-16,y-18,9,gold);star(g,x+14,y-18,8,gold)}
   }
   g.restore();
   const flash=r.flash[k],hot=flash&&r.t-abs(flash)<10;
   disk(g,x0,y,rate*m.width,hot?(flash>0?'#ffd4739b':'#d63e3fb8'):'#ffdc7e26',hot?'#fffce3':c,4.8);
   disk(g,x0,y,rate*m.width-7,null,cream,1.5);
   if(hot&&flash>0){
     for(let j=0;j<6;j++){
       const a=j*TAU/6,z=(1-(r.t-flash)/10);
       star(g,x0+cos(a)*(46+z*9),y+sin(a)*(48+z*8),z*9,gold);
     }
   }
   pill(g,249,y-59,who(k)+(own?' · 我':''),133,c,20);
   if(r.load[k]>=m.total)txt(g,'完成',516,y,23,cream);
   else if(hot)txt(g,flash>0?'命中':'错过',388,y+42,18,flash>0?gold:'#ffa49c');
 }
 txt(g,'珠子进入光圈，跟着自己的节奏敲',466,581,22,cream);
}
function fish(g,x,y,h,crab,t){
 g.save();g.translate(x,y);
 if(crab){
   const c='#fa664a';
   for(const j of [-1,1]){
     for(let i=0;i<3;i++)line(g,'#e94a37',3,j*11,i*4,j*(22-i*2),i*7+sin(t*4+j)*2);
     line(g,c,4,j*12,-4,j*20,-13);disk(g,j*20,-13,7,c,ink,1.6);line(g,ink,2,j*19,-13,j*25,-16);
   }
   ell(g,0,0,18,14,c,ink,2);
   for(const j of [-1,1]){disk(g,j*7,-9,6,pearl);disk(g,j*7,-8,3,ink)}
   line(g,ink,2,-3,4,3,4);
 }else{
   g.rotate(.09*sin(t*8));g.scale(1,1.04);
   poly(g,[0,-6,-12,-29,0,-26,14,-30],pcolors[h],ink,1.6);
   ell(g,0,0,15,22,grad(g,-21,42,pcolors[h],h?'#fb873b':'#05a8a2'),ink,2);
   ell(g,-5,-6,4,10,'#fffacc95');
   for(let d of [-1,1]){disk(g,d*9,8,4.4,pearl);disk(g,d*9,10,2.6,ink)}
   star(g,0,-8,7,ivoryTone);
 }
 g.restore();
}
const ivoryTone='#fffae4';
const lane=(k,j)=>208+k*309+j*102;
function channel(g,r,m,t,h,u,a){
 style(g,137,143,655,486,'#117c95');
 g.save();g.beginPath();g.roundRect(150,155,629,459,15);g.clip();
 for(let j=0;j<32;j++){
   const x=168+j*79%564,y=171+(j*37+t*51)%444;
   line(g,'#a1eff558',1.8,x,y,x+27,y);
 }
 for(let k=0;k<2;k++){
   const q=k===h?a:r.b[k],cx=lane(k,q),c=pcolors[k];
   rect(g,cx-47,161,94,464,12,c+'1f');
   for(let j=0;j<2;j++){
     const x=lane(k,j)+51;
     for(let n=0;n<14;n++)line(g,'#d2ffff40',1.8,x,164+n*34,x,181+n*34);
   }
   for(let j=max(0,streamHead(m,r)-1);j<streamHead(m,r)+5;j++){
     const delta=streamAt(m,j)-u,y=512-delta*3.38;
     if(y<134||y>531||r.load[k]>=m.total)continue;
     const [v,c1]=catchAt(m,j,k);
     fish(g,lane(k,v),y,k,false,t+j);
     if(c1>=0)fish(g,lane(k,c1),y,k,true,t);
   }
   const flash=r.flash[k],hot=flash&&r.t-abs(flash)<16;
   if(hot)glow(g,cx,510,70,flash>0?'#ffeb9cdd':'#ff7f6fcc');
   line(g,c,3,lane(k,0)-45,512,lane(k,2)+45,512);
   const yy=510+sin(t*3+k)*3;
   g.save();g.translate(cx,yy);
   line(g,cream,3,-5,-37,-5,8);
   poly(g,[0,-37,0,-2,28,-2],c,ink,2);
   poly(g,[-9,-22,-30,-2,-9,-2],pearl,ink,1.7);
   poly(g,[-38,4,38,4,26,21,-22,21],c,ink,2.2);
   line(g,pearl,2,-32,9,29,9);emblem(g,5,14,k,8);g.restore();
   pill(g,lane(k,1),577,who(k)+(k===h?' · 我':''),145,c,21);
   if(hot)txt(g,flash>0?'+1':'错过',cx,459,22,cream,'center',750,navy);
 }
 line(g,cream,2,465,155,465,614);g.restore();
}
export function planGrid(m){
 const optics=m.type===3;
 const u=min(102,floor((optics?578:643)/m.w),floor(445/m.h));
 return {u,x:466-u*m.w/2,y:385-u*m.h/2};
}
function center(q,m,i){return [q.x+(i%m.w+.5)*q.u,q.y+(floor(i/m.w)+.5)*q.u]}
function cell(q,m,e){
 const x=floor((e.x-q.x)/q.u),y=floor((e.y-q.y)/q.u);
 if(x<0||x>=m.w||y<0||y>=m.h)return -1;
 return y*m.w+x;
}
function flower(g,c,r,active){
 if(active)glow(g,0,0,r*1.76,c+'b4');
 for(let j=0;j<6;j++){
   const a=TAU*j/6;
   disk(g,cos(a)*r*.55,sin(a)*r*.55,r*.43,active?pearl:c,ink,1.1);
 }
 disk(g,0,0,r*.37,active?'#ffbd42':'#fff7c9',ink,1.4);
}
function field(g,m,r,t,h,ui){
 const q=planGrid(m),{u}=q;
 style(g,137,143,659,486,'#326d57');
 for(let i=0;i<m.w*m.h;i++){
   const [x,y]=center(q,m,i),own=r.b.findIndex(b=>b.includes(i));
   const c=own===0?'#237775':own===1?'#ad7134':(i%m.w+floor(i/m.w))%2?'#436d58':'#355d52';
   rect(g,x-u/2+3,y-u/2+3,u-6,u-6,14,c,own===h?pcolors[h]:'#b8d68954',1.6);
   for(let j=0;j<3;j++)ell(g,x+u*(.18+j*.053),y-u*(.19+.04*(j%2)),2.3,1.5,'#b6de8b63');
 }
 for(const p of [0,1]){
   const path=r.b[p],c=pcolors[p];
   for(let j=1;j<path.length;j++){
     const [x,y]=center(q,m,path[j]),[ex,ey]=center(q,m,path[j-1]);
     line(g,ink,u*.22,x,y,ex,ey);
     line(g,c,u*.17,x,y,ex,ey);
     line(g,pearl+'98',u*.035,x-2,y-1,ex-2,ey-1);
   }
   for(const i of m.flowers[p]){
     const [x,y]=center(q,m,i),end=i===m.flowers[p].at(-1);
     const a=path.includes(i);
     g.save();g.translate(x,y);
     if(end){
       disk(g,0,0,u*.31,ink,c,3.8);
       for(let j=0;j<8;j++){
         const v=TAU*j/8;
         disk(g,cos(v)*u*.31,sin(v)*u*.31,u*.041,pearl);
       }
     }
     flower(g,c,u*(end?.22:.24),a);g.restore();
   }
   const [x,y]=center(q,m,path.at(-1));
   g.save();g.translate(x,y+sin(t*3.1+p)*3);
   const k=.91+.1*sin(t*9);
   glow(g,0,0,u*.45,c+'ae');
   for(let j of [-1,1]){
     ell(g,j*k*u*.13,-u*.10,k*u*.14,u*.16,c,ink,2.2);
     ell(g,j*k*u*.101,u*.103,k*u*.11,u*.11,p?'#f2784b':'#58c2ea',ink,2.1);
     disk(g,j*k*u*.16,-u*.121,u*.055,cream);
     line(g,ink,2,0,-u*.09,j*9,-u*.24);
   }
   ell(g,0,0,u*.054,u*.19,ink);
   if(p===h)star(g,0,-u*.24,9,pearl,ink);
   g.restore();
 }
 const a=r.help?suggestion(m,r,h):-1;
 if(a>=0){
   const [x,y]=center(q,m,a),d=u*.42+3*cos(t*5);
   rect(g,x-d,y-d,d*2,d*2,13,null,gold,4);
   star(g,x+d-7,y-d+7,12,cream,navy);
 }
 if(ui.flash>t&&ui.idx>=0){
   const [x,y]=center(q,m,ui.idx);
   disk(g,x,y,u*.31,null,cream,2.1);
 }
}
function light(g,m,r,t,h,ui){
 const q=planGrid(m),{u}=q,a=rays(m,r.b);
 const xy=([x,y])=>[q.x+u*(x+.5),q.y+u*(y+.5)];
 style(g,136,143,665,486,'#3c446a');
 for(let i=0;i<m.w*m.h;i++){
   const [x,y]=center(q,m,i);
   rect(g,x-u/2+1.5,y-u/2+1.5,u-3,u-3,12,'#233a53','#b5b4d437',1.2);
   if(!Object.hasOwn(m.map,i))star(g,x,y,4,'#abc4ec5e');
 }
 g.save();g.beginPath();g.rect(q.x-31,q.y-9,m.w*u+62,m.h*u+18);g.clip();
 for(let p=0;p<2;p++){
   const path=a.paths[p],c=pcolors[p];
   for(let j=1;j<path.length;j++){
     const [x,y]=xy(path[j-1]),[ex,ey]=xy(path[j]);
     line(g,c+'68',u*.23,x,y,ex,ey);line(g,c,u*.113,x,y,ex,ey);
     line(g,'#fff6e4',2.4,x,y,ex,ey);
     const f=t*1.6%1;
     star(g,x+f*(ex-x),y+f*(ey-y),9,cream);
   }
 }
 g.restore();
 for(let j=0;j<2;j++){
   const c=pcolors[j],lx=q.x-21,rx=q.x+u*m.w+21;
   const ly=q.y+u*(m.src[j]+.5),ry=q.y+u*(m.dst[j]+.5);
   disk(g,lx,ly,16,c,ink,2.4);emblem(g,lx,ly,j);
   poly(g,[lx-9,ly-27,lx+9,ly-27,lx+9,ly-33,lx+19,ly-24,lx+9,ly-15,lx+9,ly-21,lx-9,ly-21],cream);
   disk(g,rx,ry,16,a.ok[j]?c:ink,c,2.7);star(g,rx,ry,13,a.ok[j]?pearl:c);
 }
 const pick=r.help?suggestion(m,r,h):-1;
 for(let j=0;j<m.at.length;j++){
   const [x,y]=center(q,m,m.at[j]),c=pcolors[m.owner[j]],dir=r.b[j]?1:-1;
   const d=u*.24,own=m.owner[j]===h;
   g.save();g.translate(x,y);
   if(ui.idx===j&&ui.flash>t)g.scale(.89,.89);
   disk(g,0,0,u*.44,own?c+'40':'#1b2948a6',own?c:c+'98',own?2.4:1.85);
   disk(g,0,0,u*.092,ink);
   line(g,ink,u*.21,-d,-dir*d,d,dir*d);
   line(g,a.lit[j]?cream:'#7286a2',u*.16,-d,-dir*d,d,dir*d);
   line(g,c,u*.072,-d,-dir*d,d,dir*d);
   disk(g,-d,-dir*d,4.4,c,ink,1.4);disk(g,d,dir*d,4.4,c,ink,1.4);
   const mx=-d-3,my=d*dir+3;
   disk(g,mx,my,8,c);emblem(g,mx,my,m.owner[j],6.2);
   if(j===pick){disk(g,0,0,u*.45+2*sin(t*5),null,gold,3.8);star(g,u*.33,-u*.33,12,gold,ink)}
   g.restore();
 }
 return a;
}
function record(s,fx){
 const u=fx.mem;
 if(!u.work||u.work.id!==s.fair.serial)u.work={id:s.fair.serial,idx:-1,flash:0,cue:0,press:0,drag:null,lane:-1,win:false};
 return u.work;
}
export function fairDraw(g,s,fx){
 const r=s.fair.r,h=fx.seat;
 if(!r||!joined(s,h))return;
 const ui=record(s,fx),m=workPlan(s.seed,r.i),t=fx.now;
 panel(g,TRADES[m.type].game);
 txt(g,islands[m.i].name+'   /   '+m.name,1060,101,23,sepia,'right');
 if(r.ready!==3||r.done){
   if(r.done&&!ui.win){ui.win=true;fx.buzz(24);fx.sound('win')}
   lobby(g,s,fx,m,r);return;
 }
 const u=r.t+clamp(((fx.age||0)+(fx.rtt||0)*.5)*30,0,4.55);
 const cue=r.flash[h];
 if(cue&&ui.cue!==cue){
   ui.cue=cue;
   fx.sound(cue>0?(m.type===0?'note'+(r.load[h]%7):'coin'):'bad');fx.buzz(cue>0?8:19);
 }
 let a=ui.flash>t&&ui.lane>=0?ui.lane:r.b[h];
 if(m.type===0)keyboard(g,r,m,t,h,u);
 else if(m.type===1)field(g,m,r,t,h,ui);
 else if(m.type===2)channel(g,r,m,t,h,u,a);
 else a=light(g,m,r,t,h,ui);
 controls(g,s,fx,m,r,a);
}
export function fairTouch(s,e,fx){
 const r=s.fair.r,h=fx.seat;
 if(!r||!joined(s,h))return;
 const ui=record(s,fx);
 if(e.type==='up'||e.type==='cancel'){
   if(ui.drag===e.id){ui.drag=null;ui.idx=-1}
   return;
 }
 const first=e.type==='down';
 if(!first&&(e.type!=='move'||ui.drag!==e.id))return;
 if(first&&inside(e,1085,38,100,101))return action(s,'quit');
 if(r.done||r.ready!==3){
   if(first&&inside(e,628,516,504,123)){
     fx.sound('select');return action(s,r.done?'quit':'ready');
   }
   return;
 }
 const m=workPlan(s.seed,r.i);
 if(!m.total&&first&&inside(e,822,526,305,94)){fx.sound('bell');return action(s,'help')}
 let k=-1;
 if(m.type===0){
   if(first&&(inside(e,813,415,325,149)||inside(e,156,202+174*h,615,161))){
     k=0;ui.press=fx.now+.12;
   }
 }else if(m.type===2){
   if(inside(e,817,417,307,132))k=clamp(floor((e.x-822)/100),0,2);
   else if(inside(e,155+309*h,158,308,444))k=clamp(floor((e.x-157-309*h)/102),0,2);
   if(k>=0)ui.lane=k;
 }else{
   const q=planGrid(m),i=cell(q,m,e);
   if(i<0)return;
   if(m.type===1)k=i;
   else if(first&&m.owner[m.map[i]]===h)k=m.map[i];
 }
 if(k<0||!first&&ui.idx===k)return;
 ui.flash=fx.now+.16;ui.idx=k;
 if(first&&(m.type===1||m.type===2))ui.drag=e.id;
 if(m.type!==0)fx.sound(m.type===3?'tick':'pop');
 fx.buzz(5);return action(s,'tap',k);
}
