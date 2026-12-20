import {world,unitData,allowed,cost,price,siteCost,trains,roles,jobs,structure,score,spellHints,spellNames} from './rules.js';
import {book,rank,factions,missions,completed,available,unlocked,medalTime,grades,describe,titles,badges,details,free,spent,ink,xp,canBuy} from './campaign.js';
import {trees,ranks,rewardXP,goals,pins} from './original.js';
import {frames as angles} from './angles.js';
import {frames} from './sprites.js';

const root='art/conquest/',gold='#ffdb8e',cream='#fff2d4',grey='#b9c9c9',mint='#72f6ca',red='#ff857d',blue='#85d6ff',pc=[mint,'#ffbd64'];
const colors=['Green','Red','Blue','Purple'],types=['Infantry','Archers','Cavalry','Magic','Siege'];
const tint=['#8de8ad','#ffa082','#a8daff','#dfb2ff'],chapter=['西境公国','猩红部落','冰谷教团'];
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
  for(const key of ['menu','field','gold','sword','march','bow','spell','win']){
   fetch(root+key+'.ogg').then(r=>r.arrayBuffer()).then(d=>b.ctx.decodeAudioData(d)).then(d=>{
    if(!m.done){m.bank[key]=d;}
   }).catch(()=>{})
  }
 }
 const theme=s.phase===1?'field':'menu';
 if(m.track!==theme&&m.bank[theme]){
  if(m.loop)m.loop.stop();
  m.track=theme;m.loop=play(m,b,theme,.20,true)
 }
 if(m.stage!==s.phase&&s.phase===2&&s.grade)play(m,b,'win',.42);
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
 if(!m.bank[k]||m.done||!loop&&m.playing.size>9)return;
 const c=b.ctx,a=c.createBufferSource(),v=c.createGain();
 v.gain.value=g;a.buffer=m.bank[k];a.connect(v);v.connect(loop?b.out:b.effects||b.out);a.loop=loop;
 m.playing.add(a);a.onended=()=>{m.playing.delete(a);v.disconnect();a.disconnect()};a.start();return a
}
export function dispose(fx){
 const m=fx.mem;m.done=true;stopVideo(m);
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
  const src=frames[name]||angles[name];if(!src?.length)return;
  const [id,sx,sy,sw,sh]=src[Math.floor(frame)%src.length],a=asset(m,(frames[name]?'atlas':'turn')+id);
  if(!a)return;
  const k=Math.min(w/sw,h/sh);
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);c.drawImage(a,sx,sy,sw,sh,-sw*k/2,-sh*k*anchor,sw*k,sh*k);c.restore()
 }
 function hit(x,y,w,h,a){if(a)m.buttons.push({x,y,w,h,a})}
 function button(x,y,w,h,label,a,style=0,size=22){
  const [u,v,b,f]=[['#803b29','#4b201a','#cfa960',cream],['#ffe39d','#d89e48','#fff2c1','#302316'],['#477336','#254120',gold,cream],['#26313d','#19232e','#43505c','#a6b5bd'],['#5e4191','#3e285e','#c6a0fe','#fff1ff']][style];
  box(x,y,w,h,grad(y,h,u,v),b,10,style===1?2.3:1.5);
  if(style===1)box(x+4,y+4,w-8,h-8,null,'#b8824170',7);
  text(label,x+w/2,y+h/2,size,f,'center',w-13);hit(x,y,w,h,a)
 }
 function badge(f,k,t,x,y,w,h){
  const key='IconT'+(t+1)+'_'+'KBWE'[f]+'_'+types[k];
  sprite(frames[key]?key:unit(f,k,t)+'Go',x,y,w,h,0)
 }
 function icon(key,k,x,y,w,h=w){
  const img=asset(m,key);if(!img)return;
  const n=key==='badges'?11:key==='spells'?4:9,L=img.width/n;
  c.drawImage(img,k%n*L,Math.floor(k/n)*L,L,L,x-w/2,y-h/2,w,h)
 }
 function figure(key,x,y,w,h){
  const a=asset(m,key);if(!a)return;
  const r=Math.min(w/a.width,h/a.height);c.drawImage(a,x-a.width*r/2,y-a.height*r/2,a.width*r,a.height*r)
 }
 return {c,m,W,H,i,fx,icon,figure,path,box,grad,text,pic,sprite,hit,button,badge}
}
function backdrop(d){
 const {W,H,box,pic,grad}=d;
 box(0,0,W,H,'#0b1927',null,0);pic('cover',0,0,W,H);
 box(0,0,W,H,grad(0,H,'#08111ed9','#0a1725d9','#0a141def'),null,0)
}

const panel=(local,k)=>({local,k});
const warn=note=>({note});
const titleBar=(d,t,caption='')=>{
 const {box,text,W,grad}=d;
 box(93,16,W-186,60,grad(16,60,'#8f4426','#4b170e'),'#edc574',12,2);
 box(99,22,W-198,48,null,'#d1924780',8);
 text(t,125,46,29,gold,'left');text(caption,W-124,46,21,cream,'right',W-540)
};
function stopVideo(m){
 if(m.video){m.video.onerror=null;m.video.pause();m.video.removeAttribute('src');m.video.load();m.video=null}
 if(m.url){URL.revokeObjectURL(m.url);m.url=null}
}
function watch(d){
 const {m,W,H,c,box,text,button,grad,pic}=d;
 if(!m.video){
  const v=document.createElement('video');m.video=v;v.muted=true;v.playsInline=true;v.preload='auto';
  v.onerror=()=>{if(m.video===v)m.failed=true};
  fetch(root+'prologue.webm').then(r=>r.blob()).then(b=>{
   if(m.video!==v)return;
   m.url=URL.createObjectURL(b);v.src=m.url;
   v.play().catch(()=>{if(m.video===v)m.manual=true})
  }).catch(()=>{m.failed=true})
 }
 const v=m.video,t=Math.round(v.currentTime*30);
 if(v.ended){stopVideo(m);m.panel=m.backTo||'chapters';m.backTo=null;return}
 const k=Math.min(W/800,H/600),x=(W-k*800)/2,y=(H-k*600)/2;
 backdrop(d);
 if(v.readyState>=2){
  c.save();c.translate(x,y);c.scale(k,k);c.drawImage(v,0,0,800,600);
  // The English lettering was a separate timeline layer. Retain its original cues.
  const lines=[
   [73,147,'很久以前，帝国统一了里瓦迪斯大陆上的各个国家。'],
   [148,245,'数百年后，皇帝和骑士团受到了黑暗教义的蛊惑。'],
   [246,316,'饥荒与衰败降临在里瓦迪斯人民身上。'],
   [570,628,'然而，在帝国边陲，几股势力决心改变这一切。']
  ];
  c.shadowColor='#070400';c.shadowBlur=5;c.shadowOffsetY=2;
  for(const [a,b,str] of lines)if(t>=a&&t<=b){
   c.globalAlpha=Math.min(1,(t-a+1)/6,(b-t+1)/6);
   box(0,435,800,165,grad(435,165,'#00000000','#100c0cce'),null,0);
   text(str,400,525,27,cream,'center',745)
  }
  if(t>=629){
   const f=t<746?0:t<902?1:2;
   const start=[629,746,902][f];
   c.globalAlpha=Math.min(1,(t-start)/10,Math.max(0,([746,902,1036][f]-t)/10));
   text(factions[f],400,56,49,tint[f]);
   if(t>=[690,812,962][f]){
    const a=f?195:594;
    text(['让帝国重归繁荣，','以强者之名，','重建自己的国家，'][f],a,454,28,tint[f]);
    text(['重拾神圣的信仰。','登上应得的王座。','重拾自己的信仰。'][f],a,496,28,tint[f])
   }
  }
  c.restore()
 }else{
  pic('realm0',x,y,800*k,600*k);
  box(0,0,W,H,'#060b10ab',null,0);
  text('里瓦迪斯大陆',W/2,H/2-28,42,gold);
  text(m.failed?'片头未能播放，可直接进入战役':'城 邦 争 霸',W/2,H/2+29,25,cream)
 }
 if(m.manual||v.paused&&v.readyState>=2)button(W/2-105,H/2-35,210,70,'播放序章',panel('play'),1,24);
 button(W-192,H-84,166,59,'跳过序章  ›',panel('skip'),0,22)
}
function chapterSelect(d,s){
 const {m,i,box,text,pic,figure,grad,button,hit,W,H}=d;
 const host=i===s.host,p=s.p[i];
 backdrop(d);
 titleBar(d,'城邦争霸',host?'选择战役':'房主选择战役 · 你可以独立选择出战阵营');
 const mid=W/2,bw=Math.min((W-190)/3,390),y=105,h=H-211;
 for(const [index,b] of [2,0,1].entries()){
  const x=mid+(index-1)*(bw+24)-bw/2,open=available(s.h,b),here=book(s.n)===b;
  const bg=[['#57671f','#192710'],['#96301d','#320e15'],['#245c7b','#0a233a']][b];
  box(x,y,bw,h,grad(y,h,...bg),open?gold:'#837765',13,2.7);
  box(x+6,y+6,bw-12,h-12,null,'#ffe49777',10);
  figure('flag'+b,x+bw/2,y+h*.42,bw*.81,h*.87);
  box(x+3,y+5,bw-6,h-10,grad(y+h*.43,h*.48,'#09090700','#100c09a8','#110e0ef8'),null,11);
  if(!open)box(x+2,y+2,bw-4,h-4,'#0a070956',null,10);
  text(factions[b],x+bw/2,y+h-129,32,tint[b]);
  text(open?'爵位 '+rank(s.h.xp[b])+' 级     战役 '+completed(s.h,b)+' / 8':'西境前两关通关后开放',x+bw/2,y+h-89,20,cream);
  const a=!open?warn('先完成西境公国的前两关'):!host&&!here?warn('由房主选择战役'):p.lock&&!here?warn('请先取消就绪'):panel('chapter',b);
  button(x+26,y+h-65,bw-52,50,open?(host||here?'进入战役  ›':'等待房主'):'尚未开放',a,open&&(host||here)?1:3,22);
  hit(x,y,bw,h,a)
 }
 button(96,H-83,163,56,'重看序章',panel('movie'));
 button(W-259,H-83,163,56,'徽章室',panel('medals'));
 text(s.legacy?'旧版关卡已保留 · 已完成关卡的经验换算为技能点':'双方在战役地图上各自选阵营，在城镇中独立招募部队。',mid,H-54,21,grey,'center',W-557)
}
function layout(d){
 const {W,H}=d,scale=Math.min((W-348)/800,H/600),extra=W-800*scale;
 const left=extra>=530?Math.min(extra-379,W*.153):0,R=extra-left;
 const top=(H-600*scale)/2,A=W-R,x=A+15,r=R-30,mid=x+r/2;
 return {scale,left,R,top,A,x,r,mid}
}
function meters(d,s,x,y,w){
 const {box,text}=d,v=xp(s),n=rank(v),max=ranks[n]||v,a=ranks[n-1];
 box(x,y+24,w,9,'#150e0d','#9c7441',5);
 box(x+1,y+25,(w-2)*(n>=11?1:(v-a)/(max-a)),7,'#bcd750',null,4);
 text('爵位 '+n+' 级',x,y,21,gold,'left');
 text(n>=11?'已满级':v+' / '+max+' 经验',x+w,y,18,cream,'right',w-99)
}
function realm(d,s){
 const {c,m,i,box,text,pic,figure,button,hit,grad,W,H,fx}=d;
 const {scale,left,R,top,A,x,r,mid}=layout(d),b=book(s.n),h=s.h,p=s.p[i],q=s.p[1-i],host=s.host===i;
 const cleared=completed(h,b),active=b*9+cleared;
 box(0,0,W,H,'#171810',null,0);
 pic('realm'+active,left,top,scale*800,scale*600);
 if(left){
  box(0,0,left,H,grad(0,H,'#322417','#1e2514','#171513'),'#c59f4f',0);
  figure('crest'+b,left/2,172,left-22,123);
  text(factions[b],left/2,269,27,gold,'center',left-12);
  text('战役 '+cleared+'/8',left/2,313,21,cream);
  text('金章 '+h.best.slice(8*b,b*8+8).filter(t=>medalTime(t)===3).length,left/2,348,21,cream);
  figure('lord'+p.f,left/2,H-150,left-10,205);
  text('我的阵营',left/2,H-47,20,tint[p.f])
 }
 const mX=left+400*scale;
 box(mX-184,top+12,368,54,'#541d13ed',gold,12,2);text(factions[b]+'  ·  战役地图',mX,top+37,26,gold);
 // The campaign pins belong to different Flash frames and use the same 800×600 stage.
 for(let k=0;k<8;k++){
  const [a,v]=pins[b][k],n=b*8+k,X=left+a*scale,Y=top+v*scale,open=unlocked(h,n),selected=n===s.n;
  const grade=medalTime(h.best[n]),hue=grade?['','#d78754','#d9e3ec',gold][grade]:open?'#ffdda3':'#a9997f';
  if(selected){
   const rad=32+2*Math.sin(fx.now*4);
   box(X-rad,Y-rad,rad*2,rad*2,'#ffe87837','#fff5ba',rad,3.4)
  }
  box(X-24,Y-24,48,48,selected?'#8d311c':open?'#31211bf5':'#403d37de',hue,24,3);
  text(k+1,X,Y,25,hue);
  if(grade)text('★',X,Y-29,21,hue);
  hit(X-30,Y-30,60,60,!open?warn('先完成前一关'):!host?warn('由房主选择关卡'):p.lock?warn('先取消就绪'):{t:'map',n})
 }
 const y=top+scale*600-84;
 button(left+18,y,151,63,'切换战役',panel('chapters'),0,21);
 button(left+181,y,142,63,'徽章室',panel('medals'));
 button(A-260,y,241,63,'王座厅  ·  '+free(s,i)+' 点',panel('throne'),free(s,i)?1:0,24);
 box(A,0,R,H,grad(0,H,'#322d1b','#272f20','#191610'),'#c3934c',0,2);
 text('第 '+(s.n%8+1)+' 关',x+2,36,23,gold,'left');
 text(missions[s.n],x,81,30,cream,'left',r-8);
 pic('thumb'+s.n,x,110,r,Math.max(92,H-601),9);
 box(x,110,r,H-601,null,'#ae9458',9);
 const yy=H-470;
 text('胜利  +'+rewardXP[s.n%8]+' 经验',x,yy,21,gold,'left',r*.57);
 text(grades[medalTime(h.best[s.n])]+(h.best[s.n]?' '+time(h.best[s.n]):''),x+r,yy,19,cream,'right',r*.43);
 const enemies=world(s.n).forts.map(j=>world(s.n).nodes[j][4]).filter(f=>f!==b);
 text('敌方   '+[...new Set(enemies)].map(f=>factions[f]).join('、'),x,yy+38,20,'#efc3a3','left',r);
 meters(d,s,x,yy+84,r);
 text('选择我的阵营',x,yy+160,23,pc[i],'left');
 const bw=(r-16)/3;
 for(let f=0;f<3;f++){
  const a=x+f*(bw+8),Y=yy+186,sel=f===p.f;
  box(a,Y,bw,106,sel?'#583822':'#161712',sel?gold:'#827955',9,sel?3:1);
  figure('crest'+f,a+bw/2,Y+36,bw*.74,61);
  text(factions[f],a+bw/2,Y+85,19,sel?gold:cream,'center',bw-5);
  hit(a,Y,bw,106,p.lock?warn('先取消就绪'):{t:'faction',f})
 }
 text('队友  '+factions[q.f]+'  ·  '+(q.lock?'已就绪':'准备中'),mid,H-136,21,pc[1-i]);
 button(x,H-99,r,71,p.lock?'取消就绪':q.lock?'开始战斗  ›':'准备出征',{t:'lock',on:!p.lock},p.lock?2:1,26)
}
function throne(d,s){
 const {m,i,W,H,box,text,button,hit,grad,icon}=d,p=s.p[i],a=ink(s,i),tree=trees[p.f],used=spent(a);
 const rem=free(s,i),X=36,w=(W-2*X-18)/2,Y=92,h=(H-125)/5;
 backdrop(d);
 titleBar(d,'王座厅  ·  '+factions[p.f],'爵位 '+rank(xp(s))+' 级    已投入 '+used+' 点    剩余 '+rem+' 点');
 for(let k=0;k<9;k++){
  const x=X+k%2*(w+18),y=Y+Math.floor(k/2)*h,req=tree[k][0],locked=req>used,max=tree[k].length-1,l=a[k];
  const yes=canBuy(s,i,k)&&!p.lock;
  box(x,y,w,h-8,grad(y,h,yes?'#61351f':locked?'#2e2925':'#3a291e',yes?'#341b12':locked?'#1f1c1b':'#211a17'),yes?gold:locked?'#514737':'#af8451',12,yes?2.5:1.5);
  const size=Math.min(83,h-22);
  d.c.save();if(locked)d.c.globalAlpha=.51;icon('decrees',p.f*9+k,x+58,y+(h-8)/2,size);d.c.restore();
  text(titles[p.f][k],x+115,y+h*.25,24,locked?grey:gold,'left',w-287);
  text(l+' / '+max,x+w-108,y+h*.25,20,cream,'right');
  const t=locked?'投入 '+req+' 点解锁':l===max?'已满级':l?'下一级':'解锁';
  text(l?describe(p.f,k,l):describe(p.f,k,1),x+115,y+h*.54,19,locked?grey:cream,'left',w-205);
  text(t+(l&&l<max&&!locked?'  '+describe(p.f,k,l+1):''),x+115,y+h*.78,18,locked?'#c6b59e':mint,'left',w-200);
  const act=yes?{t:'edict',k}:warn(p.lock?'先取消就绪':locked?'还需投入 '+(req-used)+' 点':l===max?'已经满级':'升级爵位可得 3 点');
  button(x+w-74,y+(h-69)/2,59,60,locked?'锁':l===max?'满':'＋',act,yes?1:3,22);
  hit(x,y,w-80,h-8,panel('info',k))
 }
 const aX=X+w+18,B=Y+4*h;
 button(aX,B+8,w*.32,65,'重选',p.lock?warn('先取消就绪'):panel('reset'));
 button(aX+w*.35,B+8,w*.65,65,'返回地图',panel('close'),1,24);
 text('点图标查看各级效果，点 ＋ 投入技能点。',aX+w/2,B+95,18,grey);
 if(m.info!=null||m.reset){
  m.buttons=[];box(0,0,W,H,'#0a0f10b9',null,0);
  const x=W/2,y=H/2,k=m.info;
  box(x-333,y-204,666,408,'#201d15',gold,18,2);
  if(m.reset){
   text('重选敕令',x,y-134,32,gold);
   text('将退回已投入的 '+used+' 点，保留两项初始能力。',x,y-39,23,cream);
   text('只影响你当前战役中的这个阵营。',x,y+8,21,grey);
   button(x-276,y+89,262,75,'取消',panel('dismiss'));
   button(x+14,y+89,262,75,'确认重选',{t:'reset'},1)
  }else{
   icon('decrees',p.f*9+k,x-149,y-144,75);
   text(titles[p.f][k],x+35,y-145,31,gold);
   for(let j=1;j<tree[k].length;j++)text(j+' 级     '+describe(p.f,k,j),x,y-83+j*40,22,j<=a[k]?mint:grey);
   button(x-140,y+110,280,63,'知道了',panel('dismiss'),1)
  }
 }
}
function medals(d,s){
 const {i,W,H,box,text,button,icon,m}=d,h=s.h.medals[i],page=m.page||0;
 backdrop(d);titleBar(d,'徽章室','已获得 '+h.filter((v,k)=>v>=goals[k]).length+' / 22');
 const w=(W-92)/2,r=(H-200)/4;
 for(let j=0;j<8;j++){
  const k=page*8+j;if(k>=22)break;
  const x=34+j%2*(w+24),y=96+Math.floor(j/2)*r,done=h[k]>=goals[k];
  box(x,y,w,r-13,done?'#433320ed':'#20221fed',done?gold:'#615038',10);
  d.c.save();if(!done)d.c.globalAlpha=.52;icon('badges',k,x+61,y+r/2-5,94);d.c.restore();
  text(badges[k],x+123,y+r*.3,25,done?gold:cream,'left');
  text(details[k],x+123,y+r*.64,20,grey,'left',w-234);
  text(done?'已获得':h[k]+' / '+goals[k],x+w-19,y+r*.46,20,done?mint:grey,'right',106)
 }
 button(W/2-340,H-91,191,61,'上一页',panel('page',(page+2)%3));
 button(W/2-130,H-91,260,61,'返回    '+(page+1)+' / 3',panel('close'),1);
 button(W/2+149,H-91,191,61,'下一页',panel('page',(page+1)%3))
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
 for(const a of s.auras){
  const color=tint[Math.floor(a.code/4)],name=a.code===1?'BannerHeal':a.code===2?'BannerHeroism':'BannerBloodlust';
  ellipse(a.x,a.y,a.radius,a.radius*.68,color+'40',color,2);
  if(a.code!==4)sprite(name,a.x,a.y,64,71,now*12,false,1);
  else d.figure('worm',a.x+Math.sin(now*6)*33,a.y-28,89,90)
 }
 if(m.cast!=null&&m.aim){
  const {x,y}=m.aim;
  ellipse(x,y,75,51,'#80e8fe42','#e1ffff',3)
 }
 m.troops=[];
 const sorted=[];
 for(const b of s.towns){
  const [x,y,,t]=w.nodes[b.j],color=b.a<0?red:mint;
  const h=[0,80,102,98][t],base=p.base===b.j;
  ellipse(x,y,50,23,'#1e231878',base?gold:color,base?3:2);
  sprite(['','Town','Castle','MageTower'][t]+colors[b.f],x,y+18,120,h,0,false,1);
  const ty=y-h+7;
  bar(x,ty,72,b.h/b.max,color,7);
  if(b.level)text('◆'.repeat(b.level),x,ty-10,13,gold);
  if(b.rebuild){
   box(x-29,ty+11,58,22,'#391f0dd9',gold,5);text('重建',x,ty+22,16,gold)
  }
  if(base){box(x-59,ty-9,26,23,'#17393c',gold,5);text('营',x-46,ty+3,16,gold)}
  if(b.fire>7&&b.aim)shot(x,y-h*.55,b.aim[0],b.aim[1]-15,(15-b.fire)/6,'#ffcc60')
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
  const [id,j,f,k,tr,,,hp,go,atk,face,ice,guard,,tx,ty,dy,vet,hero,fear,special,repair,survivors,morale,frost,poison]=u;
  const big=j===-2,col=big?gold:j<0?red:pc[j],tall=big?68:special===2?69:k===2||k===4?45:34;
  const normal=(big?'GrayMagicRight_':unit(f,k,tr))+(atk?'Attack':'Go');
  const next=normal.replace('Right',dy<0?'Up':'Down');
  const name=dy&&angles[next]?next:normal;
  const t=atk?Math.min(.99,(5-atk+amount)/5)*((frames[name]||angles[name])?.length||1):go?now*14+id:0;
  ellipse(x,y,19,7,'#14201580',j===i&&(p.kind===-1||id===p.kind)?col:null,1.6);
  if(j===i)m.troops.push({id,x,y:y-11});
  const count=big||special===2?1:Math.min(survivors,12);
  for(let z=0;z<count;z++){
   const row=Math.floor(z/3),cols=Math.min(3,count-row*3);
   const dx=(z%3-(cols-1)/2)*16+(row%2?3:0);
   sprite(name,x+dx,y+(row-Math.floor((count-1)/3))*9+4,tall*1.42,tall,t,!dy&&face<0,1)
  }
  if(guard||ice||hero||frost||poison){
   const hue=poison?'#c1eb40':ice||frost?blue:gold;
   ellipse(x,y-tall/2,26,tall*.68,ice?'#86eaff88':hue+'30',hue)
  }
  if(!big&&(vet||hero||fear||special===2)){
   const a=special===2?'化身':hero?'英勇':fear?'恐惧':'★'.repeat(vet);
   box(x-19,y+14,38,18,'#1b1610d9',null,5);
   text(a,x,y+23,14,fear?red:gold)
  }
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
    const effect=['SpellThunder','BannerHeal','BannerHeroism','SpellThunder','FireBallExplosion','RaiseDeadSpellEffect','BannerBloodlust','FireBallExplosion','IceBlastExplosion','IceBlastExplosion','BannerHeroism','SpellThunder','TerrorSpellEffect','RaiseDeadSpellEffect','BannerHeal','TerrorSpellEffect'][v];
    sprite(effect,x,y-50,195,185,age*11);ellipse(x,y,99*age+29,60*age+16,null,tint[Math.floor(v/4)],3)
   }
   if(key===0){if(age<.65)ellipse(x,y,20+age*64,9+age*30,null,color,3)}
   else{
    const label=['','招募完成',j<0?'敌军占领':'占领要塞',spellNames[v],'宝箱 +500','小队晋升','敌军增援',v===4?'重建完成':'建设完成'][key];
    const ty=clamp(26,y-58-age*47-(key%2)*24,570),l=label.length*18+15,tx=clamp(l/2+3,x,797-l/2);
    box(tx-l/2,ty-14,l,27,'#102033e8',null,6);
    text(label,tx,ty,17,key===5||key===4?gold:color)
   }
  }
  c.restore()
 }
 c.restore()
}

const effects=['每秒增加 1 金币','每秒增加 1 魔法','军队容量增加 1'];
function battle(d,s){
 const {m,i,box,text,grad,button,hit,badge,icon,figure,W,H}=d;
 const {scale,left,R,top,A,x,r,mid}=layout(d),p=s.p[i],q=s.p[1-i],w=world(s.n);
 const my=s.units.filter(u=>u[1]===i),one=my.find(u=>u[0]===p.kind);
 const fort=s.towns.find(b=>b.j===p.base),type=fort?w.nodes[fort.j][3]:0;
 const team=s.towns.filter(b=>b.a>=0).length,tab=m.tab||0;
 const hint=['占领所有据点即可取胜','先招募步兵，再点敌城进军','点己方空地的 ＋ 建造农场','招募军队，打败食人魔','用法术援助进攻的士兵'][s.lesson||0];
 const target=m.cast!=null?'点战场施放「'+spellNames[p.f*4+m.cast]+'」':one?'点道路或敌城指挥所选小队':my.length&&s.lesson===1?'点左侧城镇，迎击亡灵':my.length&&!s.lesson?'点敌城进军，点己方城池募兵':hint;
 box(0,0,W,H,grad(0,H,'#3f3020','#211919','#100e0d'),null,0);
 stage(d,s,left,top,scale);
 if(left){
  box(0,0,left,H,grad(0,H,'#443423','#211711','#241c14'),'#b2894b',0);
  text(missions[s.n],left/2,110,26,gold,'center',left-24);
  text('第 '+(s.n%8+1)+' 关   ·   '+time(s.t),left/2,148,21);
  for(let j=0;j<2;j++){
   const l=s.p[j],y=191+j*185;
   box(12,y,left-24,172,'#170f0a80','#82613c');
   figure('crest'+l.f,left/2,y+45,85,73);
   text((j===i?'我方':'队友')+' · '+factions[l.f],left/2,y+106,21,pc[j],'center',left-36);
   text(l.used+' / '+l.cap+' 军力',left/2,y+141,20)
  }
  text('已占领  '+team+' / '+s.towns.length,left/2,594,22,gold);
  text('金章  4 分钟内',left/2,643,20,gold);
  text('银章  7 分钟内',left/2,673,20,grey)
 }
 box(A,0,R,H,grad(0,H,'#523823','#31231b','#181512'),'#c09b57',0);
 text((i+1)+'  '+factions[p.f],x,38,23,pc[i],'left',r-118);
 text(left?'作战时长  '+time(s.t):time(s.t)+'    据点 '+team+'/'+s.towns.length+'    队友 '+q.used+'/'+q.cap,x,83,19,cream,'left',r);
 const bw=(r-12)/3;
 for(let j=0;j<3;j++){
  const a=x+(bw+6)*j,col=[gold,blue,mint][j];
  box(a,107,bw,74,'#211b18','#7e6041',8);
  text(['金币 +'+p.income,'魔法 +'+p.mana,'军力'][j],a+bw/2,126,18,col,'center',bw-6);
  text([p.g,p.m,p.used+'/'+p.cap][j],a+bw/2,158,24,cream,'center',bw-6);
  button(a,193,bw,53,['招募','军队','法术'][j],panel('tab',j),tab===j?1:0,22)
 }
 const row=(y,head,line,price,action,draw,sel=false)=>{
  const off=!!action.note,col=sel?mint:off?grey:gold;
  box(x,y,r,66,sel?'#294336':off?'#211c18':grad(y,66,'#503724','#34221a'),sel?mint:off?'#5e4c38':'#ae824d',8);
  draw(x+35,y+33);
  text(head,x+73,y+19,22,off?grey:cream,'left',r-151);
  text(line,x+73,y+47,17,off?grey:'#e2cfad','left',r-81);
  text(price,x+r-12,y+20,19,col,'right',74);
  hit(x,y,r,66,action)
 };
 if(tab===0){
  text(!fort?'暂无据点':structure[type]+'  '+fort.h+' / '+fort.max+(fort.rebuild?'  重建中':''),x,282,21,mint,'left',r-113);
  button(x+r-102,258,102,49,'驻守',my.length&&fort?{t:'command',j:fort.j,k:p.kind}:warn('先招募部队'),2,20);
  if(fort){
   const ks=trains[type];
   ks.forEach((k,n)=>{
    const t=p.tier[k],u=unitData(p.f,k,t),bill=price(p,k);
    const reason=s.tutorial&&s.n===0&&k>1?'本关仅可招募步兵和弓兵':fort.rebuild?'城池重建中':s.lesson===1&&k!==0?'先消灭第一批敌人':p.used+u[10]>p.cap?'军力不足，点空地建农场':p.g<bill?'金币不足':'';
    row(315+n*72,u[0],roles[k]+'  ·  '+(u[2]+(p.f===1&&k===0&&t?p.b[23]:0))+' 人    军力 '+u[10],bill+' 金',reason?warn(reason):{t:'train',k,j:fort.j},(a,b)=>badge(p.f,k,t,a,b,60,57))
   });
   const bill=1000*(1+fort.level);
   button(x,608,r,48,fort.level===2?'城墙已满级':'加固城墙  ·  '+bill+' 金',fort.level===2?warn('城墙已满级'):fort.rebuild?warn('请等重建完成'):p.g<bill?warn('金币不足'):{t:'rampart',j:fort.j},p.g<bill||fort.level===2?3:0,20)
  }
 }else if(tab===1){
  const pages=Math.max(1,Math.ceil(my.length/4)),pg=Math.min(m.pg||0,pages-1);
  button(x,259,r,58,'全军  ·  '+my.length+' 支小队',{t:'select',k:-1},one?0:2);
  my.slice(pg*4,pg*4+4).forEach((u,n)=>{
   row(327+72*n,unitData(u[2],u[3],u[4])[0],u[22]+' 人   士气 '+Math.round(u[23])+(u[17]?'   老兵':''),u[7]+'%',{t:'select',k:u[0]},(a,b)=>badge(u[2],u[3],u[4],a,b,59,57),u[0]===p.kind)
  });
  if(!my.length)text('在据点招募第一支军队',mid,453,22,grey);
  if(pages>1){
   button(x,616,93,46,'上一页',panel('pg',(pg+pages-1)%pages),0,19);
   text((pg+1)+' / '+pages,mid,639,21);
   button(x+r-93,616,93,46,'下一页',panel('pg',(pg+1)%pages),0,19)
  }
 }else{
  for(let k=0;k<4;k++){
   const id=4*p.f+k,open=allowed(p,k),bill=cost(p,k);
   const msg=s.tutorial&&s.n===0||s.lesson>0&&s.lesson<4?'教学阶段暂不可用':!open?k===3?'先占领魔法塔':'前往王座厅解锁':k===3?p.charge<p.limit?'魔法塔充能中':'':p.m<bill?'魔法不足':'';
   row(268+k*79,spellNames[id],spellHints[id],!open?'未解锁':k===3?Math.floor(100*p.charge/p.limit)+'%':bill+' 魔',msg?warn(msg):panel('cast',k),(a,b)=>icon('spells',id,a,b,55),m.cast===k)
  }
  button(x,590,r,65,m.cast==null?'点选法术，再点施法位置':'取消施法',panel('cast',null),m.cast==null?3:4,20)
 }
 text(target,mid,H-32,20,m.cast!=null?blue:gold,'center',r);
 if(s.tutorial)tutor(d,s,left,top,scale);
 if(m.panel==='build'){
  m.buttons=[];m.map=null;const a=W/2-263;
  box(0,0,W,H,'#0c0908a0',null,0);
  box(a,118,526,481,grad(118,481,'#553820','#231811'),gold,19);
  text('建设领地',a+30,167,31,gold,'left');text('现有 '+p.g+' 金',a+495,167,23,cream,'right');
  for(let k=0;k<3;k++){
   const bill=siteCost(p,k),Y=210+k*98,lock=s.lesson===2&&k!==2;
   box(a+25,Y,476,88,'#251c16','#b18852');
   d.sprite(['Mine','Obelisk','Village'][k]+colors[p.f],a+75,Y+44,77,74,0);
   text(jobs[k],a+135,Y+27,25,gold,'left');text(effects[k],a+135,Y+61,19,cream,'left');
   const action=lock?warn('请先建一座农场'):p.g<bill?warn('金币不足'):{t:'build',j:m.site,k};
   button(a+329,Y+13,157,62,bill+' 金',action,action.note?3:1);
   hit(a+25,Y,476,88,action)
  }
  button(a+130,514,266,60,'返回战场',panel('close'))
 }
}
function summary(d,s){
 const {m,i,box,text,pic,button,figure,grad,W,H}=d,p=s.p[i],win=!!s.grade;
 const x=W/2,y=H/2;
 pic('field'+s.n,0,0,W,H);box(0,0,W,H,'#110d08b8',null,0);
 box(x-466,y-310,932,620,grad(y-310,620,'#573d25','#2a1e14','#171410'),gold,19,3);
 for(let i=0;i<2;i++)figure('crest'+s.p[i].f,x+(i?361:-361),y-228,112,111);
 text(win?s.n%8===7?'战役凯旋':'战斗胜利':'战斗失败',x,y-251,49,win?gold:red);
 text(missions[s.n]+'     '+time(s.t)+'     '+(win?grades[s.grade]:'所有据点已失守'),x,y-190,26);
 box(x-417,y-146,834,97,'#150f0b95','#765a33',8);
 text(win?'得分  '+score(s.t)+'      经验  +'+s.reward+'      爵位 '+rank(s.before)+' 级   ›   '+rank(xp(s))+' 级':'重新部署军队，守住最后一座城池',x,y-115,24,gold);
 text(win&&s.n===1?'猩红部落与冰谷教团的战役已解锁':win&&rank(xp(s))>rank(s.before)?'获得 '+3*(rank(xp(s))-rank(s.before))+' 点敕令点数，前往王座厅分配':'4 分钟内获得金章，7 分钟内获得银章',x,y-75,21,cream);
 ['统帅','招募','击溃','夺城','宝箱','收入'].forEach((t,k)=>text(t,x-333+k*131,y-7,21,grey));
 s.p.forEach((l,j)=>{
  const a=l.counts;
  [factions[l.f]+(i===j?' · 我':''),a[3],a[7],a[11],a[6],a[9]].forEach((v,k)=>text(v,x-333+k*131,y+38+45*j,k?24:21,pc[j],'center',k?117:145))
 });
 text(p.lock?'等待队友确认…':s.p[1-i].lock?'队友已确认':'双方确认后继续',x,y+152,22,grey);
 button(x-216,y+194,432,75,p.lock?'已确认':!win?'重试本关':s.n%8===7?'完成战役':'继续征战   ›',{t:'continue'},p.lock?2:1,26)
}
export function draw(c,s,fx){
 const d=pen(c,fx),{m,W,H,box,text,i}=d;
 if(m.phase!==s.phase||m.current!==s.n){
  const fresh=m.phase==null,advance=m.phase===2&&s.phase===0;
  if(m.assets)for(const k of Object.keys(m.assets))if(/^(field|realm|thumb)\d+$/.test(k))delete m.assets[k];
  const movies=!s.phase&&(fresh&&!s.seen||m.panel==='movie');
  if(!movies)stopVideo(m);
  Object.assign(m,{castle:false,panel:movies?'movie':advance&&s.grade&&free(s,i)>0?'throne':null,info:null,reset:false,phase:s.phase,current:s.n,tab:0,pg:0,until:0,cast:null,aim:null,pulse:null,prev:null,units:null,tick:-1,down:null});
  if(fresh&&s.legacy){m.toast='已接续旧版关卡，敕令点数可在王座厅分配';m.until=fx.now+4}
 }
 m.map=null;
 audio(s,fx);
 if(s.phase===2)summary(d,s);
 else if(s.phase===1)battle(d,s);
 else if(m.panel==='movie')watch(d);
 else if(m.panel==='chapters')chapterSelect(d,s);
 else if(m.panel==='throne')throne(d,s);
 else if(m.panel==='medals')medals(d,s);
 else realm(d,s);
 if(fx.now<m.until){
  const r=Math.min(W-70,m.toast.length*23+70);
  box(W/2-r/2,H*.74-27,r,54,'#191513f2',gold,22);text(m.toast,W/2,H*.74,22,gold,'center',r-26)
 }
}
function point(m,x,y){
 const l=m.map;if(!l)return;
 x=(x-l.x0)/l.scale;y=(y-l.y0)/l.scale;
 if(x>=0&&x<=800&&y>=0&&y<=600)return {x:Math.round(x),y:Math.round(y)}
}
function nearby(m,v){
 if(!v)return;
 return m.troops?.map(u=>[u.id,Math.hypot(u.x-v.x,u.y-v.y)]).filter(a=>a[1]<=32).sort((a,b)=>a[1]-b[1])[0]?.[0]
}
function order(s,m,v,i,drag){
 if(!v)return;
 const {x,y}=v,w=world(s.n),p=s.p[i];
 if(m.cast!=null)return {t:'spell',k:m.cast,x,y};
 let j=-1,best=Infinity;
 for(let k=0;k<w.nodes.length;k++){
  const [a,b,z,t]=w.nodes[k],fort=t>0&&t<4;
  if(t===4&&s.cache[w.chests.indexOf(k)]||t===5&&!s.units.some(v=>v[1]===-2&&v[5]===a&&v[6]===b))continue;
  const delta=Math.hypot(x-a,y-b+(fort?clamp(0,b-y,60):t===4?12:0));
  const val=delta+(fort?0:t===0?33:3);
  if(val<best&&delta<(fort?60:t?36:58)){j=k;best=val}
 }
 const id=nearby(m,v);
 if(drag==null&&id!=null&&(j<0||best>29))return {t:'select',k:p.kind===id?-1:id};
 if(j<0)return warn('点城市、宝箱或道路下令');
 if(w.nodes[j][3]===6){
  if(!s.towns.some(a=>a.j===w.owner[w.nodes[j][2]]&&a.a>=0))return warn('占领这片领地后即可建造');
  const k=s.sites.find(a=>a.j===j).b;
  return k<0?{local:'build',j}:warn(jobs[k]+' · '+effects[k])
 }
 const town=s.towns.find(b=>b.j===j);
 if(drag==null&&town?.a>=0)return town.rebuild?warn('城池重建中'):{t:'base',j};
 if(!s.units.some(u=>u[1]===i))return warn('请先招募部队');
 return {t:'command',j,k:drag??p.kind}
}
function close(m){
 if(m.info!=null||m.reset){m.info=null;m.reset=false;return true}
 if(m.cast!=null){m.cast=null;m.aim=null;return true}
 if(!m.panel)return false;
 if(m.panel==='movie'){stopVideo(m);m.panel='chapters'}
 else m.panel=m.panel==='medals'?m.backTo:null;
 m.backTo=null;return true
}
export function back(fx){return close(fx.mem)}
export function touch(s,e,fx){
 const m=fx.mem,pt=point(m,e.x,e.y);
 if(e.type==='down'){
  const b=m.buttons?.slice().reverse().find(a=>e.x>=a.x&&e.x<=a.x+a.w&&e.y>=a.y&&e.y<=a.y+a.h);
  m.down={x:e.x,y:e.y,id:e.id,b,unit:nearby(m,pt)};if(m.cast!=null)m.aim=pt;return
 }
 if(!m.down||m.down.id!==e.id)return;
 if(e.type==='move'){if(m.cast!=null)m.aim=pt;return}
 const down=m.down;m.down=null;
 if(e.type!=='up')return;
 const moved=Math.hypot(e.x-down.x,e.y-down.y)>42;
 if(moved&&(down.b||m.cast==null&&down.unit==null))return;
 const act=down.b?.a||(s.phase===1?order(s,m,pt,fx.seat,moved?down.unit:null):null);
 if(!act)return;
 if(act.note){m.toast=act.note;m.until=fx.now+1.68;return}
 m.until=0;fx.buzz?.(8);fx.sound?.('tap');
 const k=act.k;
 if(act.local){
  switch(act.local){
   case 'guide':m.collapsed=!m.collapsed;break;
   case 'tab':m.tab=k;m.cast=null;m.aim=null;break;
   case 'cast':m.cast=k;m.aim=null;break;
   case 'close':case 'skip':case 'dismiss':close(m);break;
   case 'movie':m.manual=m.failed=false;m.panel='movie';break;
   case 'play':m.manual=false;m.video?.play().catch(()=>{m.manual=true});break;
   case 'chapter':
    m.panel=null;
    if(fx.seat===s.host&&k!==book(s.n))return {t:'map',n:k*8+Math.max(s.h.access[k],Math.min(7,completed(s.h,k)))};
    break;
   case 'medals':m.backTo=m.panel;m.panel='medals';m.page=0;break;
   case 'pg':case 'page':case 'info':m[act.local]=k;break;
   case 'reset':m.reset=true;break;
   default:m.panel=act.local;m.site=act.j
  }
  return
 }
 if(act.t==='base'){m.tab=0;m.castle=true}
 if(act.t==='select')m.tab=1;
 if(act.t==='reset')m.reset=false;
 if(act.t==='build')m.panel=null;
 if(act.t==='command')m.pulse={at:fx.now,j:act.j};
 if(act.t==='spell'){m.cast=null;m.aim=null}
 return act
}

// Match the six/nine tutorial cues to shared goals. Orders and spell tips follow the local seat.
function tutor(d,s,left,top,scale){
 const {c,box,text,m,fx,i,hit,grad}=d,p=s.p[i],w=world(s.n),units=s.units.filter(u=>u[1]===i);
 const ally=j=>s.towns.some(b=>b.j===j&&b.a>=0);
 const order=units.some(u=>u[13]!==w.start);
 let tip;
 if(s.n===0){
  if(!p.counts[3]&&!m.castle)
   tip=['领主大人，亡灵占据了邻近的城池！','点我方城堡查看驻军，或直接在右侧招募步兵。',4];
  else if(!units.length)
   tip=['训练有素的卫队能守护我们的领地。','在右侧的招募栏里点「'+unitData(p.f,0,0)[0]+'」，训练一支部队。'];
  else if(s.lesson===1&&!order)
   tip=['亡灵军团正在进攻，领主大人！','拖动小队迎击敌军，或直接点左边的敌方城镇。',5];
  else if(s.lesson===1)
   tip=['士兵已出发，正沿道路前往战场。','队伍会自动迎战，旗帜上的数字标示两位领主的目标。'];
  else if(!ally(5))
   tip=['第一场胜利！现在有金币可以招募援军了。','占领左侧城镇，增加金币收入和军队容量。',5];
  else
   tip=['漂亮的一仗！留守的部队会重建城镇，随后恢复兵力。','准备好后，进攻右上方的亡灵城堡。',9]
 }else{
  const freeSite=s.sites.find(a=>a.b<0&&ally(w.owner[w.nodes[a.j][2]]));
  if(s.lesson===2)
   tip=['北方的野蛮人占据了坚固的城堡，我军却缺少补给。','点空地上的加号，建一座农场来增加军队容量。',freeSite?.j];
  else if(s.lesson===3&&!units.length)
   tip=['农场建好了，现在可以招兵了。','招募部队，击败食人魔就能夺取它看守的宝箱。',3];
  else if(s.lesson===3)
   tip=['建议集结两支以上的小队，沿途留意食人魔。','点食人魔出击。需要更多军队时，可以再建农场。',2];
  else if(s.lesson===4)
   tip=['食人魔的攻击很凶猛，快用法术支援战斗。',p.f===0?'选「法术」里的神圣战旗，在部队脚下施放以治疗友军。':p.f===1?'把嗜血战旗插在部队身边，增强友军的攻击。':'可用寒冰爆裂冻结敌军，掩护部队前进。'];
  else if(!ally(5)&&ally(4))
   tip=['敌方城堡已经攻下，现在只剩魔法塔了。','率军夺下西面的魔法塔。',5];
  else if(!ally(5))
   tip=['先夺下西面的魔法塔，就能得到强大的魔法。','集结部队进攻魔法塔，途中别忘了宝箱。',5];
  else if(s.charged&&!p.counts[5])
   tip=['魔法塔能招募特殊部队，也能为终极法术充能。','打开法术栏，选择「'+spellNames[4*p.f+3]+'」，再点战场施放。'];
  else tip=['终极法术已经施放，趁现在发动总攻！','攻占东北方的城堡，结束这场战斗。',4]
 }
 const x=left+15,y=top+600*scale-107,W=800*scale-30;
 const thumb=asset(m,'guide');
 if(!m.collapsed){
  box(x+40,y,W-40,94,grad(y,94,'#371d14f5','#150e0cf2'),'#d8ab62',14);
  text(tip[0],x+119,y+28,23,cream,'left',W-140);
  text(tip[1],x+119,y+65,22,mint,'left',W-140);
  if(tip[2]!=null){
   const [a,b,,t]=w.nodes[tip[2]];
   c.save();c.translate(left+a*scale,top+(b-(t===6?28:t===5?73:107))*scale+(fx.reduceMotion?0:4*Math.sin(fx.now*5)));
   c.beginPath();c.moveTo(-9,-24);for(const [u,v] of [[9,-24],[9,-13],[20,-13],[0,9],[-20,-13],[-9,-13]])c.lineTo(u,v);
   c.closePath();c.lineWidth=2;c.strokeStyle=cream;c.fillStyle=grad(-24,35,'#e14213','#ffdc2f');c.fill();c.stroke();c.restore()
  }
 }
 box(x,y,102,95,'#422911',gold,16);
 if(thumb){c.save();d.path(x+1,y+1,100,75,14);c.clip();c.drawImage(thumb,38,81,144,108,x,y,102,77);c.restore()}
 text(m.collapsed?'展开指引':'收起指引',x+51,y+84,17,gold);
 hit(x,y,102,95,panel('guide'))
}
