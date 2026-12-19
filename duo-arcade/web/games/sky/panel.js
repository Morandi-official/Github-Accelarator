import {TAU,clamp,mix,distance,inRange,STICK,BUTTONS,NAMES,COLOR,BOSS,WORLD,SEGMENT,ARMOR,END,perk,iconId,PAIRS,BOOSTS,boundaries} from './flight.js'
import {path,poly,line,oval,dot,arc,rect,box,linear,vertical,radial,glow,star,label,sprite,jewel,diamond} from './brush.js'
import {flier,plasma,lightning} from './aircraft.js'
import {CARD} from './stick.js'
export function plaque(g,x,y,w,h,r,fill,stroke,width=1.7) {
  poly(g,[x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r],
    fill,stroke,width);
}
export function wings(g,x,y,k,color,shade) {
  g.save();g.translate(x,y);g.scale(k,k);
  for(let j=0;j<2;j++){
    g.scale(-1,1);
    path(g,'M6 3C12-17 26-5 53-24Q46-1 22 2L39 1Q32 11 16 11L24 14Q15 20 7 13Z',color,shade,2);
    path(g,'M11 2Q30-8 47-17Q35-4 11 5Z','#fff9d19b');
  }
  g.restore();
}
function missile(g,x,y,angle,k,c) {
  g.save();g.translate(x,y);g.rotate(angle);g.scale(k,k);
  poly(g,[-6,13,-14,24,-12,5,-7,-5,7,-5,12,5,14,24,6,13],c,'#341842',2.6);
  path(g,'M-9 14Q-14-14 0-30Q14-14 9 14Z',vertical(g,-30,43,'#fff8c9',c,'#ae3757'),'#39153b',2.4);
  poly(g,[-9,15,0,32,9,15],'#ffd558');
  poly(g,[-5,17,0,26,5,17],'#fff');
  dot(g,0,-4,5.5,'#182847','#fff8c4',2);dot(g,1,-5,2.3,'#85ffff');
  g.restore();
}
function icon(g,id,c) {
  const ink='#161839',white='#fff8e2',metal=vertical(g,-42,80,'#fffac8',c,'#603167');
  if(id===0) {
    for(const j of [-1,1]) {
      g.save();g.translate(j*21,j*12);g.rotate(.6);
      path(g,'M0-37L13-5L28 12L10 8L12 28L0 16L-12 28L-10 8L-28 12L-13-5Z',
        metal,ink,3);
      poly(g,[0,-30,5,2,0,11,-5,2],'#fff9dc');
      jewel(g,0,-5,6,'#22d3d3');g.restore();
    }
    star(g,27,-23,11,white);
  } else if(id===1) {
    for(const [y,color] of [[-31,'#f36cb3'],[-4,'#ffcf76'],[25,'#80f2ec']]) {
      plasma(g,0,4,48,y,color,4.2);
    }
    poly(g,[-7,-39,26,27,-39,27],vertical(g,-39,66,'#ebffff',c,'#9162d3'),ink,3.6);
    poly(g,[-7,-35,-2,9,-36,24],'#f3e5ff');poly(g,[-2,9,23,25,-36,25],'#6c4588');
    line(g,[-45,-12,-3,4],'white',5);star(g,-4,5,11,'#ffe9ba');
  } else if(id===2 || id===10) {
    path(g,'M-44 12L-5-20L42-36L8-1L31-8L-5 19L9 17L-38 36L-19 9Z',metal,ink,3.2);
    path(g,'M-42 34L-7 0L27-25L-2 5Z',white);
    line(g,[-42,-10,-20,-25],white,4);line(g,[-30,-31,-19,-37],c,3);
    star(g,35,15,10,white);
  } else if(id===3 || id===9) {
    path(g,'M-33-23L0-37L33-23C37 3 25 27 0 41Q-36 21-33-23Z',
      metal,ink,3.3);
    path(g,'M-25-18L0-28L25-18Q28 10 0 31Q-29 12-25-18Z',vertical(g,-30,62,'#3872b4','#144583','#26375b'),white,2.4);
    if(id===9){
      path(g,'M-6-17H6V-6H17V6H6V17H-6V6H-17V-6H-6Z',c,'#fff',1.6);
      wings(g,0,11,.8,c,ink);
    }else {
      diamond(g,0,0,14,c,white,2);star(g,0,0,12,white);
      oval(g,0,0,48,14,null,'#ffe89f',3,-.37);
      dot(g,38,-22,6,white);dot(g,-39,22,6,c,ink,2.5);
    }
  } else if(id===4) {
    g.save();g.rotate(.61);
    path(g,'M-33-29V7A33 33 0 0 0 33 7V-29H12V7A12 12 0 0 1-12 7V-29Z',metal,ink,3.6);
    for(const x of [-33,12])box(g,x,-36,21,18,3,'#e7ffff',ink,2.4);
    star(g,0,-23,14,'#fff5ac');star(g,2,-45,6,'#fff');g.restore();
  } else if(id===5) {
    wings(g,0,1,1,'#ffcd78',ink);
    diamond(g,0,0,23,'#753e99','#ffedaa',3);
    star(g,0,-1,23,'#fffad7');star(g,0,-1,10,c);
    star(g,-18,-27,7,'#81fbfb');star(g,19,26,8,c);
  } else if(id===6) {
    path(g,'M-23-22Q-31 1-20-1Q-20-30 30-46L20-24L39-32Q29 9 17 15C-3 65-61 30-23-22Z',metal,ink,3.4);
    path(g,'M-15 4L16-33L8-13L26-21L6 14Z','#ffef8e');
    dot(g,-10,12,21,'#773552',white,2.5);star(g,-10,12,21,'#ffbd4f',6,.42);star(g,-10,12,12,'#fff');
  } else if(id===7) {
    for(let j=-1;j<=1;j++){
      g.save();g.translate(j*23,j===0?0:9);g.rotate(j*.41);g.scale(1,j===0?1:.7);
      poly(g,[0,-41,15,-13,12,25,0,37,-12,25,-15,-13],metal,ink,2.4);
      poly(g,[0,-34,-11,-12,0,24],'#fffbcb');poly(g,[12,-12,0,24,9,24],'#ab5378');
      g.restore();
    }
    star(g,15,-27,9,'#fff');
  } else if(id===11) {
    g.save();g.rotate(.61);
    path(g,'M-4-51L-18 8L-7 1L-6 37L5 37L7 1L19 8Z',metal,ink,3);
    poly(g,[-2,-42,2,11,-5,19,-6,-12],white);
    line(g,[-14,14,15,14],ink,9);line(g,[-14,14,15,14],c,5.5);
    jewel(g,0,13,6,c);star(g,1,-51,9,white);g.restore();
    line(g,[-38,-2,-24,-17],white,4);line(g,[14,27,31,8],c,4);
  } else if(id===12) {
    path(g,'M13-44C-29-38-19 26 41 17C4 65-46 32-43-6Q-39-43 13-44Z',metal,ink,3);
    path(g,'M-31-25Q-48 29 21 29Q-44 44-31-25Z',white);
    star(g,21,-12,20,c,4,.44,white,2);star(g,-7,-7,7,white);
  } else if(id===13) {
    for(let j of [-1,1]){
      const x=28*j,y=-22*j;
      dot(g,x,y,19,'#561937',c,2);jewel(g,x,y,14,j===1?'#46ddee':'#ffad43');
      star(g,x-11,y-11,8,white);
    }
    lightning(g,-22,17,22,-14,c,4,6);
    path(g,'M-7-12L3-27L2-8L20-12L-3 25L0 5L-16 9Z',metal,ink,2);
  } else {
    missile(g,-24,8,-.3,.82,c);missile(g,24,8,.3,.82,c);missile(g,0,-9,0,1.15,c);
  }
}
function emblem(g,m,id,x,y,k,c){
  g.save();g.translate(x,y);g.scale(k,k);
  sprite(g,m,'emblem'+id+c,136,124,b=>icon(b,id,c));g.restore();
}
function moduleStrip(g,p,x,y,step,m,i) {
  let j=0;
  const count=p.m.filter(Boolean).length,cols=count>10?6:5;
  for(let k=0;k<p.m.length;k++)if(p.m[k]) {
    const xx=x+(j%cols)*(cols===6?30:step),yy=y-Math.floor(j/cols)*37,c=perk(k,i)[1];
    const paired=p.m[PAIRS[k]];
    j++;
    dot(g,xx,yy,14,'#121e3f',paired?'#ffe69b':c,paired?2.4:1.7);
    emblem(g,m,iconId(k,i),xx,yy,.24,c);
    if(paired)star(g,xx-9,yy-9,5,'#fff4c5');
    for(let l=0;l<p.m[k];l++)dot(g,xx+(l-(p.m[k]-1)*.5)*6,yy+14,2.6,'#fff0b9');
  }
}
export function gauges(g,s,fx) {
  const mine=fx.seat;
  plaque(g,102,12,286,80,14,'#0e203eea','#bae5f391',1.8);
  for(let j=0;j<2;j++) {
    const i=j^mine,p=s.p[i],c=COLOR[i],y=35+j*34;
    label(g,(j?'队友':'我')+'·'+NAMES[i],111,y,20,c,'left');
    box(g,203,y-7,124,14,4,'#090f24','#7896c1',1);
    if(p.h)box(g,204,y-6,Math.max(.5,122*p.h/100),12,3,
      vertical(g,y-6,12,p.h<30?'#ff9587':'#fcffeb',p.h<30?'#ff315f':c));
    for(let u=1;u<5;u++)line(g,[204+u*24.4,y-5,204+u*24.4,y+5],'#173250b7',1.7);
    label(g,p.h?p.h:'救',351,y,21,p.h<30?'#ff969d':'#fff');
  }
  const q=s.boss;
  plaque(g,420,10,438,76,17,'#112341ed',q?'#ff9794':'#bdeafb9e',2);
  if(!q) {
    diamond(g,459,44,21,'#192d50','#ffdf8c',2.2);
    label(g,String(s.stage+1),459,44,23,'#ffebac', 'center',850);
    label(g,WORLD[s.stage],638,36,28,'#fff5db');
    for(let j=0;j<6;j++) {
      const x=505+45*j,done=s.stage>j?1:s.stage===j?s.mode===2?1:clamp(s.age/(100*SEGMENT[j]),0,1):0;
      box(g,x,59,39,6,2,'#445971');
      if(done)box(g,x,59,39*done,6,2,'#fed786');
    }
    star(g,813,45,16,'#f9e493');
  } else {
    diamond(g,449,35,12,'#fc5273','#ffd2a1',2);
    label(g,BOSS[s.stage]+'  ·  '+['一阶','二阶','三阶'][q.phase],476,35,25,'#fff4d2','left');
    label(g,Math.ceil(q.h*100/ARMOR[s.stage])+'%',823,35,25,'#ffbd9b','right');
    box(g,446,55,386,14,5,'#0c1428','#d88985',1.3);
    box(g,448,57,382*q.h/ARMOR[s.stage],10,3,linear(g,447,57,832,57,['#ff4469','#ff995e']));
    for(const z of boundaries(s.stage))line(g,[448+382*z,54,448+382*z,69],'#fff7c2',2.6);
  }
  const time=Math.max(0,Math.floor(s.t/100)),c=END-time>70?'#e4faff':'#ff8394';
  plaque(g,902,16,272,62,14,'#102342eb','#c9edf791',1.8);
  star(g,933,46,17,'#ffce4f',5,.55,'#ffeab2',1.8);
  label(g,s.stars,977,46,26,'#ffedb7');
  line(g,[1021,29,1021,64],'#6d8397',1.6);
  dot(g,1053,46,13,null,c,2.8);line(g,[1053,37,1053,46,1060,50],c,2.6);
  label(g,Math.floor(time/60)+':'+String(time%60).padStart(2,'0'),1116,46,28,c);
}
export function controls(g,s,fx,t) {
  const m=fx.mem,p=s.p[fx.seat],q=s.p[1-fx.seat];
  const i=fx.seat,stick=m.stick,c=COLOR[i];
  const sx=stick?.cx??STICK[0],sy=stick?.cy??STICK[1];
  g.save();g.translate(sx,sy);
  g.globalAlpha=distance(sx-p.x,sy-p.y)<130 ? .48:.9;
  dot(g,0,0,97,'#0e234575','#e5f8ff94',2.8);
  dot(g,0,0,86,'#1424405e','#c9eeff5c',2.2);
  for(let j=0;j<4;j++){
    g.rotate(Math.PI*.5);
    poly(g,[-11,-69,0,-81,11,-69,0,-72],'#eefbffcc');
    arc(g,0,0,93,-1.09,-.5,c,3);
  }
  const x=(stick?.x||0)*.56,y=(stick?.y||0)*.56;
  dot(g,x,y+5,41,'#061731aa');
  dot(g,x,y,40,radial(g,x-12,y-19,66,'#ecfbff','#82aad2','#19436b'),c,3.3);
  dot(g,x,y,31,null,'#fff7d57d',2.2);star(g,x,y,19,'#f0ffff',4,.37);
  g.restore();
  const full=s.energy>=100,down=!p.h||!q.h;
  for(let k=0;k<3;k++) {
    const [cx,cy,r]=BUTTONS[k];
    const cd=[p.cd,p.d,0][k],limit=[i?12:8.2,3.65-.6*p.m[2],1][k];
    const active=k===2?full:!cd&&p.h>0;
    const col=[c,'#91c8ff',full?'#ffd56e':'#d7adff'][k];
    const hue=[i?'#1e93df':'#ee6531','#3e84bd','#964acc'][k];
    const tap=m.pressed?.k===k && fx.now-m.pressed.at<.13;
    const name=k===0?(i?'护翼':'焰雨'):k===1?'闪避':down?'救援':s.ask===i?'等待':'合击';
    g.save();g.translate(cx,cy);if(tap)g.scale(.93,.93);
    if(k===2&&!full&&!tap){
      const close=(x,y,r)=>Math.abs(x-cx)<r&&Math.abs(y-cy)<r;
      if(s.boss&&close(s.boss.x,s.boss.y,208))g.globalAlpha=.67;
      else if(s.e.some(e=>close(e[2],e[3],102)))g.globalAlpha=.72;
    }
    if(k===2 && full)glow(g,0,0,103,'#fff4bca3');
    dot(g,0,5,r+4,'#061831be');
    dot(g,0,0,r+4,'#0d2042','#d4eeffb9',2.4);
    dot(g,0,0,r-4,radial(g,0,-r*.45,r*1.5,active?hue:'#384571','#202b55','#101d35'),col+'9f',2.4);
    const part=k===2?s.energy/100:clamp(1-cd/(limit*100),0,1);
    if(part>0)arc(g,0,0,r,-Math.PI/2,-Math.PI/2+part*TAU,col,5.6);
    for(let z=0;z<4;z++){
      g.save();g.rotate(z*TAU/4);diamond(g,0,-r,5.5,active?'#fff5ca':col);g.restore();
    }
    g.save();if(!active)g.globalAlpha*=cd ? .27:.62;
    const iconId=k===0?i?9:8:k===1?10:5;
    emblem(g,m,iconId,0,-r*.22,k===0 ? .98:.695,col);g.restore();
    if(cd>0)label(g,Math.ceil(cd/100),0,-r*.18,k===0?43:32,'#fff','center',850,'#1b2048');
    label(g,name,0,r*.5,k===0?26:22,active?'#fff7da':'#d6e4fb','center',800,'#0a1a32');
    if(k===2 && s.ask===1-i){
      arc(g,0,0,r+14+Math.sin(t*8)*4,0,TAU,'#fff9ae',3.5);
    }
    g.restore();
  }
  if(p.m.some(Boolean))moduleStrip(g,p,257,677,34,m,i);
}
function statusLine(s,fx) {
  const m=fx.mem,i=fx.seat,p=s.p[i],q=s.p[1-i],elapsed=s.age/100;
  if(!p.h || !q.h)return s.energy>=100?'点救援可立即修复战机':'两架战机靠近，停留片刻即可救援';
  if(s.ask!==-1)return (s.ask===i?'等待队友响应':'队友发起合击，快点合击')+'   '+Math.ceil(s.window/100)+'秒';
  if(s.combo)return '双翼合击 · 弹幕清除';
  if(m.tip?.end>fx.now)return m.tip.text;
  if(s.gate){
    const done=s.gate[4]&(1<<i);
    return (done?'已捕获，等待队友穿环':'飞入标有「我」的光环')+'  '+Math.ceil(s.gate[5]/100)+' 秒';
  }
  if(s.mode===0 && SEGMENT[s.stage]-elapsed<3.5)return '首领来袭 · '+BOSS[s.stage];
  if(s.boss && s.boss.guard>0 && s.boss.phase>0)return [
    '双道光炮，注意错开时机','蝶翼绽放，优先击破花苞','提防折返的火焰弹幕',
    '打碎冰棱，打断光炮','天雷连落，向两侧闪避','顺着弹幕空隙突围'
  ][s.stage];
  if(s.boss && s.boss.life<435)return [
    '避开巨鲸的横向光炮','花苞爆开前，飞近瞄准','狮鹫会俯冲，留意横向红线',
    '冰弹会在上下边缘反弹','天雷将至，向左右移动','先击毁两侧炮塔，削弱护甲'
  ][s.stage];
  if(s.energy>=100)return '合击就绪！两人先后点合击';
  if(s.mode===0 && elapsed<5.5)return [
    '左手移动，靠近敌机火力更强','花苞越靠近，弹幕就越密','注意红色斜线，躲开追星雷',
    '优先击碎六角冰棱，打断光炮','飞出竖向红线，避开雷击','最后一程，穿过星海浮城'
  ][s.stage];
  if(s.boost)return '星能增幅 · 攻击提升 38%   '+Math.ceil(s.boost/100)+'秒';
  if(s.stage===0 && elapsed<11.5)return i===0?'点焰雨，发射一轮追踪弹':'点护翼，为两架战机抵挡伤害';
  if(s.stage===0 && elapsed>16 && elapsed<21)return '靠近队友，加速合击充能';
  if(s.stage===0 && elapsed>32 && elapsed<36)return '命中前点闪避，额外获得能量';
  return '';
}
export function bondGauge(g,s,fx,t) {
  const a=s.p[0],b=s.p[1],full=s.energy>=100,active=a.h&&b.h&&inRange(a,b,236+62*(a.m[5]+b.m[5]));
  const c=full?'#ffdf82':active?'#8befff':'#bfcced';
  const fill=linear(g,502,660,814,660,['#ffb14b','#ffe091','#6defff']);
  plaque(g,431,636,409,67,16,'#111e3eeb',c+'bf',2.2);
  diamond(g,467,670,23,'#2e3151',c,2.2);star(g,467,670,18,c);
  label(g,'合击',504,658,23,'#fff5cd','left');
  label(g,full?'已就绪':active?'连线加速':'靠近加速',644,658,21,c);
  label(g,s.energy+'%',813,658,23,'#fff','right');
  box(g,502,677,312,11,4,'#354262');
  if(s.energy>0)box(g,502,677,312*s.energy/100,11,4,fill);
  if(full)star(g,801,682,10+Math.sin(t*6)*3,'#fff');
  const lineText=statusLine(s,fx);
  if(lineText) {
    const w=Math.max(270,[...lineText].length*23+48);
    plaque(g,636-w/2,576,w,44,13,'#0c1d39dc',s.ask>=0?'#ffe778':'#ffffff54',1.5);
    label(g,lineText,636,597,23,s.ask>=0||s.combo?'#ffe589':'#fff9e1');
  }
}
function card(g,s,fx,j,t) {
  const i=fx.seat,d=s.draft,k=d.options[i][j],p=s.p[i],m=fx.mem;
  const [title,c,one,two]=perk(k,i),id=iconId(k,i);
  const x=CARD[j]+171,y=145,chosen=d.choice[i];
  const lit=chosen===j,down=m.selected?.id===d.id && m.selected.slot===j && fx.now-m.selected.at<.22;
  g.save();g.translate(x,y+(lit?-7:0)+(down?4:0));
  if(chosen>=0 && !lit)g.globalAlpha=.52;
  glow(g,0,168,226,c+(lit?'85':'3a'));
  plaque(g,-172,7,344,398,26,'#040c20e8','#030b21',3.6);
  plaque(g,-170,0,340,398,23,vertical(g,0,398,'#24385c','#152943','#152138','#1b2450'),lit?'#ffefa8':c,lit?4.6:2.6);
  plaque(g,-162,9,324,379,20,null,c+'54',1.7);
  glow(g,0,121,154,c+'75');
  for(let z=0;z<14;z++) {
    const a=z*TAU/14+t*.09;
    g.save();g.translate(0,135);g.rotate(a);
    poly(g,[-3,23,8,107,-13,126],linear(g,0,15,0,130,[c+'65',c+'00']));g.restore();
  }
  for(const dir of [-1,1]) {
    g.save();g.scale(dir,1);
    path(g,'M158 36V78L151 57V39L130 16L106 9H131Z',c);
    path(g,'M158 358V323L151 343V357L130 379L106 388H131Z',c+'b3');
    for(let a=0;a<4;a++)star(g,88+Math.sin(a*134)*45,63+a*39,3.6+Math.sin(t*4+a)*2,c);
    g.restore();
  }
  const old=p.m[k],lvl=old+1;
  const link=p.m[PAIRS[k]],group=k===8?'专属':k===3||k===4?'生存':k===5||k===11?'协同':k===2||k===10?'机动':'火力';
  label(g,group+'  ·  '+(link&&!old?'可触发联动':old?'升至 '+lvl+' 阶':'全新装配'),0,35,21,link?'#fff19e':c);
  dot(g,0,132,70,'#0c1e3a9c',c+'a8',2);
  dot(g,0,132,76,null,c+'54',1.5);
  for(let a=0;a<4;a++){
    const angle=t*.4+a*TAU/4;
    arc(g,0,132,79,angle,angle+1.07,c,2.7);
    diamond(g,Math.cos(angle)*79,132+Math.sin(angle)*79,5.4,'#ffedaf');
  }
  emblem(g,m,id,0,132+Math.sin(t*2+j)*2,1.17,c);
  label(g,title,0,239,34,'#fff9e4','center',850);
  line(g,[-106,267,-48,267],c+'73',1.7);line(g,[48,267,106,267],c+'73',1.7);
  for(let a=0;a<3;a++){
    const f=a<lvl;
    diamond(g,-26+a*26,267,8,f?a<old?c:'#ffedab':'#152139',f?c:'#66728c',1.8);
  }
  label(g,one,0,301,23,'#f2f8ff');label(g,two,0,333,22,c);
  if(lit) {
    plaque(g,-91,352,182,38,11,'#ffec9d');
    label(g,'已选 · '+lvl+' 阶',0,371,22,'#392940');
  } else {
    const desc=link?'联动 · '+BOOSTS[k]:'搭配 '+perk(PAIRS[k],i)[0];
    label(g,desc,0,369,20,link?'#fff29b':'#c9dbee');
  }
  g.restore();
}
export function workshop(g,s,fx,t) {
  const i=fx.seat,d=s.draft,a=d.choice[i],other=d.choice[1-i];
  rect(g,0,0,1280,720,vertical(g,0,720,'#0b1739f6','#101632bd','#07132ef5'));
  glow(g,640,184,470,'#415eb050');
  for(let j=0;j<65;j++) {
    const x=(j*447)%1280,y=716-(j*193+t*14)%733;
    star(g,x,y,2+j%5,'#e1ebff6d');
  }
  for(const sign of [-1,1]) {
    g.save();g.translate(639+sign*122,64);g.scale(sign*1.92,1.5);
    path(g,'M5-9Q41-4 62-22Q57-4 37 0L50 0Q43 8 29 9L36 13Q27 17 6 15Z',
      vertical(g,-24,40,'#fff6bb','#e5a045'),'#77462d',1.6);
    path(g,'M13-3L51-13L31-3Z','#fffcdb');g.restore();
  }
  plaque(g,482,33,314,62,17,'#142240','#ffe9ab',2);
  label(g,'飞翼强化   '+d.id+' / 11',639,64,31,'#ffe8a2','center',850);
  label(g,'我 · '+NAMES[i]+'   选一张卡，最多叠加三阶',639,113,23,'#f4fcff');
  label(g,WORLD[s.stage]+' · 暂停',204,88,23,'#a8cfff');
  if(!d.lock)label(g,Math.ceil(d.timer/100)+' 秒后自动选择',1075,87,23,'#ffecaf');
  for(let j=0;j<3;j++)card(g,s,fx,j,t);
  const title=(seat,slot)=>perk(d.options[seat][slot],seat)[0];
  const status=a<0?'点卡片装配':title(i,a);
  const teammate=other<0?'正在选择':title(1-i,other);
  plaque(g,247,570,786,61,16,'#11213ee3','#809ac48c',2);
  for(let j=0;j<2;j++) {
    const who=i^j,x=329+j*387;
    g.save();g.translate(x,600);g.scale(.52,.52);
    sprite(g,fx.mem,'pilot'+who,150,111,b=>flier(b,who));g.restore();
    label(g,(j?'队友  ':'我  ')+(j?teammate:status),x+56,600,24,COLOR[who],'left');
  }
  line(g,[640,584,640,616],'#7991b7',2);
  label(g,d.lock?'装配完成，双翼出发！':'一架战机集齐一对模块，即可激活联动',640,667,23,'#c3d2ed');
}
function burst(g,x,y,z,r,kind,angle=0) {
  const c=kind?'#8df7ff':'#ffad45',t=1-(1-z)*(1-z);
  g.save();g.translate(x,y);g.rotate(angle);
  g.globalAlpha*=1-z;
  glow(g,0,0,r*(1+t*.83),c+'97');
  const radius=r*(.27+t*.77);
  dot(g,0,0,radius,null,c,Math.max(1,4.2-z*5));
  for(let j=0;j<11;j++){
    g.save();g.rotate(j*2.396+z*.27);
    const m=.76+Math.cos(j*4.1)*.29;
    const d=(.21+.88*t)*r*m;
    const l=(.18+Math.sin(j)*.06)*r;
    if(j%3===1){
      arc(g,0,0,radius*.92,-.27,.32,'#fffdc8',2.7);
      star(g,d,0,l*.48,'#fffad9');
    }else{
      poly(g,[d*.86,0,d,-2.2,d+l,0,d,2.2],j%2?c:'#fff1ba');
      dot(g,d*.68,-3,2.1,c);
    }
    g.restore();
  }
  // Keep the bright flash smaller than a cockpit so it never hides a threat.
  if(z<.47){
    const peak=Math.min(42,r*.62)*(1-z/.47);
    star(g,0,0,peak*1.7,c,8,.26);star(g,0,0,peak,'#fffbdc',8,.34);
    dot(g,0,0,peak*.28,'#fff');
  }
  g.restore();
}
export function syncEvents(s,fx) {
  const m=fx.mem,now=fx.now;
  if(m.stage!==s.stage) {
    Object.assign(m,{stage:s.stage,particles:[],tip:null,pressed:null,pred:null,evade:null});
  }
  if(s.draft || s.mode===2)m.stick=null;
  if(s.draft){
    const k=s.draft.options[fx.seat][s.draft.choice[fx.seat]];
    const mods=s.p[fx.seat].m;
    if(k!=null&&!mods[k]&&mods[PAIRS[k]])m.recipe=k;
  }else if(m.recipe!=null){
    const k=m.recipe;
    if(s.p[fx.seat].m[k]){
      m.tip={text:'联动激活 · '+BOOSTS[k],end:now+2.35};
      fx.sound('bell');fx.buzz(13);
    }
    m.recipe=null;
  }
  m.particles=m.particles.filter(e=>now-e.at<e.duration);
  for(const [id,k,x,y,v,tick] of s.events) {
    if(id<=(m.seq??0))continue;
    m.seq=id;
    const duration=k===13?2.34:k===22?1.9:k===1||k===4||k===7?1.05:k===5 ? .36:k===28 ? .79:k===18||k>=23 ? .25:.53;
    if(k!==20&&(!fx.reduceMotion || k===1 || k===4 || k===13||k===22))m.particles.push({id,k,x,y,v,at:now,duration});
    if(k===0 && (!m.kill || now-m.kill>.16)) {fx.sound(v===2||v===4?'boom':'pop');m.kill=now;}
    if(k===1)fx.sound(v===1?'good':'coin');
    if(k===2 && v===fx.seat){fx.sound('hit');fx.buzz(24);}
    if(k===3){fx.sound('boom');fx.buzz(80);}
    if(k===4)fx.sound('bell');
    if(k===5 && id%2===0)fx.sound('shoot');
    if(k===6 || k===7){fx.sound('boom');fx.buzz(36);}
    if(k===9)fx.sound('bell');
    if(k===10){fx.sound('good');fx.buzz(35);}
    if(k===11 && v===fx.seat)fx.sound('dash');
    if(k===12){fx.sound(v===0?'shoot':'good');if(v===fx.seat)fx.buzz(15);}
    if(k===13){fx.sound('boom');fx.buzz(48);}
    if(k===15||k===16)fx.sound(k===15?'bell':'good');
    if(k===17)fx.sound('bounce');
    if(k===20)fx.sound('select');
    if(k===21&&v===fx.seat)fx.sound('coin');
    if(k===22){fx.sound('good');fx.buzz(14);m.tip={text:'双翼穿环 · 星羽 '+v+'/12 · 修复并增幅',end:now+1.83};}
    if((k===23||k===25)&&v===fx.seat){fx.sound(k===25?'bounce':'shoot');fx.buzz(8);}
    if(k===26){fx.sound('boom');fx.buzz(18);}
    if(k===28&&v===fx.seat)fx.sound('tick');
    if(k===29&&v===fx.seat){
      m.tip={text:'极限闪避 · 合击能量 +9%',end:now+1.1};
      fx.sound('bell');fx.buzz(15);
    }
    if(!fx.reduceMotion&&((k===2&&v===fx.seat)||k===7||k===13||k===10))
      m.shake={at:now,size:k===13?5:k===7?3:2.4};
  }
  const limit=fx.quality==='low'?20:50;
  if(m.particles.length>limit)m.particles.splice(0,m.particles.length-limit);
  const own=s.p[fx.seat];
  if(own.last[0]!==m.shot && own.last[0]>0 && own.last[1]<1300){
    if(now-(m.lastShot??-5)>.42){fx.sound('shoot');m.lastShot=now;}
    m.shot=own.last[0];
  }
}
export function effects(g,s,fx) {
  for(const e of fx.mem.particles) {
    const {id,k,x,y,v}=e,z=clamp((fx.now-e.at)/e.duration,0,1);
    if(k===0 || k===3 || k===7 || k===19) {
      burst(g,x,y,z,k===7?154:k===19?114:k===3?85:v===2||v===4?72:49,false,id);
    } else if(k===4 || k===12 || k===17) {
      burst(g,x,y,z,k===4?113:k===17?76:67,true,id);
    } else if(k===29){
      g.save();g.globalAlpha=1-z;
      for(let j=0;j<4;j++)arc(g,x,y,57+z*56,j*TAU/4+z,j*TAU/4+.93+z,'#fff6ab',5);
      g.restore();
    } else if(k===28){
      g.save();g.globalAlpha=clamp((1-z)*2,0,1);
      label(g,'打断  +45',x,y-47-z*66,22,'#aeffdf','center',770,'#122138');
      g.restore();
    } else if(k===1) {
      g.save();g.globalAlpha=clamp((1-z)*3,0,1);
      const local=s.p[fx.seat],above=y>235&&Math.abs(y-local.y)>89;
      const freeX=clamp(x+(x<local.x?-1:1)*(61+17*z),78,1204);
      label(g,['合击 +12','双机修复','攻击增强'][v],freeX,y+(above?-1:1)*(38+z*51),21,['#fff099','#8bffcf','#f2b2ff'][v],'center',800,'#132541');
      g.restore();
    } else if(k===5) {
      const p=s.p[0];
      if(z<.6) {
        const f=z/.6,sx=p.x+18,sy=p.y,curve=(v?1:-1)*132;
        const cx=mix(sx,x,f),cy=mix(sy,y,f)+Math.sin(f*Math.PI)*curve;
        const u=Math.max(0,f-.22),tx=mix(sx,x,u),ty=mix(sy,y,u)+Math.sin(u*Math.PI)*curve;
        plasma(g,tx,ty,cx,cy,'#ff7331',5);
        missile(g,cx,cy,Math.PI/2+Math.atan2(cy-ty,cx-tx),.46,'#ffe64e');
      } else burst(g,x,y,(z-.6)/.4,55,false);
    } else if(k===13) {
      for(let n=0;n<9;n++) {
        const f=z*1.6-n*.092;
        if(f>=0&&f<=1)burst(g,x+Math.cos(n*37)*112,y+Math.sin(n*53)*102,f,115+n*8,n%2,n);
      }
    } else if(k===21 || k===22 || k===26 || k===27) {
      burst(g,x,y,z,k===22?146:k===21?82:k===26?88:26,k!==26,id);
    } else if(k===23) {
      const p=s.p[v];
      g.save();g.globalAlpha=1-z;
      const u=p.x+51;
      plasma(g,u,p.y,x,y,'#ffdb8b',8.4);
      star(g,u,p.y,24*(1-z),'#fffbd2');g.restore();
    } else if(k===24) {
      g.save();g.globalAlpha=1-z;
      const cx=x+z*(1270-x);
      for(let j=0;j<3;j++)arc(g,cx-216-j*19,y,237+j*12,-1.07,1.07,j===0?'#f0ffff':'#66caff',8-j*2);
      g.restore();
    } else if(k===25) {
      const p=s.p[v],q=s.p[1-v];
      g.save();g.globalAlpha=1-z;
      lightning(g,p.x+44,p.y,x,y,'#ff80cb',id,5);
      lightning(g,q.x+44,q.y,x,y,'#64eaff',id+1,5);g.restore();
    } else if(k===18) {
      const p=s.p[v];
      g.save();g.globalAlpha=1-z;
      plasma(g,p.x+49,p.y,x,y,'#db73ff',5);g.restore();
    }
  }
}
