// 花园里的朋友 · Two rounds, one shared board. Hidden cards never enter a public view.
const TURN = 10, ROUND = 150, PREVIEW = 3.8, PEEK = 2.3;
const clamp = (v, a=0, b=1) => Math.min(b, Math.max(a, v));
const range = n => Array.from({length:n}, (_,i)=>i);
function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
function shuffled(s, arr) {
  for (let n=arr.length-1;n>0;n--) {
    const j = Math.floor(random(s)*(n+1));
    [arr[n],arr[j]] = [arr[j],arr[n]];
  }
  return arr;
}
function nextRound(s) {
  const n = s.r===0?8:10;
  const kinds = shuffled(s, range(14)).slice(0,n);
  s.deck = shuffled(s, [...kinds,...kinds]);
  s.owner = s.deck.map(()=>-1);
  s.peek = [1,1];
  s.private = [];
  s.open = [];
  s.active = s.first ^ s.r;
  s.left = n;
  s.clock = ROUND;
  s.q++;
  s.mode = 'preview';
  s.t = PREVIEW;
  // Simulated players retain just part of the opening spread.
  s.memory = [0,1].map(()=>{
    const memory = s.deck.map(()=>-1);
    for(const k of shuffled(s,range(n*2)).slice(0,4)) memory[k] = s.deck[k];
    return memory;
  });
}
function create(seed) {
  const s={seed:seed>>>0,r:0,score:[0,0],q:0,result:null};
  random(s); random(s);
  s.first = random(s)<.5?0:1;
  nextRound(s);
  return s;
}
function newTurn(s, swap) {
  if (swap) s.active ^= 1;
  s.open = [];
  s.mode = 'turn';
  s.t = TURN;
  s.q++;
  s.think = .95+random(s)*.9;
  for (const mem of s.memory) {
    const known = range(mem.length).filter(k=>mem[k]>=0 && s.owner[k]<0);
    if (known.length>5 || (known.length && random(s)<.19))
      mem[known[Math.floor(random(s)*known.length)]] = -1;
  }
}
function endRound(s) {
  s.private = [];
  s.open = [];
  if (s.r===0) {
    s.mode='break';
    s.t=2.25;
  } else {
    const [a,b] = s.score;
    s.result = {winner:a===b?'draw':a>b?0:1, text:'两轮结束，共找到 '+(a+b)+' 对小动物',score:s.score.slice()};
  }
}
function input(s,i,a) {
  if(!a || typeof a!=='object' || Array.isArray(a) || s.result || s.mode!=='turn' ||
    i!==s.active || a.q!==s.q) return;
  if(a.peek===true && a.c===undefined && s.peek[i] && !s.open.length) {
    const hidden = range(s.deck.length).filter(k=>s.owner[k]<0);
    if(hidden.length<3) return;
    s.peek[i]=0;
    s.private = shuffled(s,hidden).slice(0,3);
    for (const k of s.private) s.memory[i][k]=s.deck[k];
    s.mode='peek';
    s.t=PEEK;
    s.q++;
    return;
  }
  const c = a.c;
  if(a.peek!==undefined || !Number.isInteger(c) || c<0 || c>=s.deck.length ||
    s.owner[c]!==-1 || s.open.includes(c)) return;
  s.open.push(c);
  s.memory[0][c] = s.memory[1][c] = s.deck[c];
  if(s.open.length===1) {
    s.think=.68+random(s)*.78;
    s.t=Math.max(s.t,2.5);
  } else {
    s.q++;
    const [x,y]=s.open;
    if(s.deck[x]===s.deck[y]) {
      s.mode='match';
      s.t=1.08;
      s.owner[x]=s.owner[y]=i;
      s.score[i]++;
      s.left--;
    } else {
      s.mode='miss';
      s.t=1.32;
    }
  }
}
function step(s,dt) {
  if(s.result) return;
  s.t=Math.max(0,s.t-dt);
  if(s.mode==='turn') s.think-=dt;
  if(s.mode!=='preview' && s.mode!=='break') {
    s.clock=Math.max(0,s.clock-dt);
    if(!s.clock) { endRound(s); return; }
  }
  if(s.t>1e-7) return;
  switch(s.mode) {
    case 'break': s.r=1; nextRound(s); break;
    case 'preview': newTurn(s,false); break;
    case 'peek':
      s.private=[];
      newTurn(s,false);
      break;
    case 'turn': s.mode='timeout'; s.t=1; break;
    case 'timeout': case 'miss': newTurn(s,true); break;
    case 'match': if(!s.left) endRound(s); else newTurn(s,false); break;
  }
}
function view(s,i) {
  const {r,score,q,owner,open,peek,mode,left,t,clock,active,result} = s;
  return {
    r,q,active,mode,left,t,clock,result,next:s.first^1,
    score:score.slice(), owner:owner.slice(), open:open.slice(), peek:peek.slice(),
    face:s.deck.map((kind,k)=>(
      mode==='preview' || owner[k]>=0 || open.includes(k) ||
      (i===active && mode==='peek' && s.private.includes(k))
    )?kind:-1)
  };
}
function bot(s,i) {
  if(s.result || i!==s.active || s.mode!=='turn' || s.think>0) return;
  const m=s.memory[i];
  const available = shuffled(s,range(s.owner.length).filter(k=>s.owner[k]<0&&!s.open.includes(k)));
  const unseen=available.filter(k=>m[k]<0);
  if (!s.open.length && s.peek[i] && s.left>=3 && random(s)<.25) return {q:s.q,peek:true};
  const pair=s.open.length
    ?available.find(k=>m[k]===m[s.open[0]])
    :available.find(k=>m[k]>=0 && available.some(j=>j!==k && m[j]===m[k]));
  const c = pair!==undefined && random(s)<.92 ? pair : unseen[0]??available[0];
  return {q:s.q,c};
}

// A miniature cut-paper illustration kit. Everything is painted in local coordinates.
const TAU=Math.PI*2;
const paper='#fff9e9', ink='#443038', cream='#fff3d8', pink='#ff9c8c';
function oval(g,x,y,w,h,color,angle=0) {
  g.fillStyle=color;
  g.beginPath();g.ellipse(x,y,w,h,angle,0,TAU);g.fill();
}
function path(g,d,fill,stroke,width=2) {
  const p=new Path2D(d);
  if(fill) {g.fillStyle=fill;g.fill(p);}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
}
function box(g,x,y,w,h,r,color,line,lw=2) {
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(color){g.fillStyle=color;g.fill();}
  if(line){g.strokeStyle=line;g.lineWidth=lw;g.stroke();}
}
function grad(g,top,bottom,a,b) {
  const c=g.createLinearGradient(0,top,0,bottom);
  c.addColorStop(0,a); c.addColorStop(1,b);
  return c;
}
function label(g,t,x,y,size,color,w=700,align='center') {
  g.textAlign=align;g.textBaseline='middle';
  g.font=w+' '+size+'px system-ui, sans-serif';
  g.fillStyle=color;g.fillText(t,x,y);
}
function star(g,x,y,r,color) {
  g.save();g.translate(x,y);g.scale(r,r);
  path(g,'M0 -1 Q.1 -.12 1 0 Q.1 .12 0 1 Q-.1 .12 -1 0 Q-.1 -.12 0 -1',color);
  g.restore();
}
function pair(g,fn) {
  g.save();fn();g.scale(-1,1);fn();g.restore();
}
function flower(g,x,y,r,c,center) {
  g.save();g.translate(x,y);
  for(let n=0;n<5;n++) {oval(g,0,-r*.56,r*.38,r*.49,c);g.rotate(TAU/5);}
  oval(g,0,0,r*.33,r*.33,center);
  g.restore();
}
function sprout(g,x,y,a,k,leaf,shadow) {
  g.save(); g.translate(x,y); g.rotate(a); g.scale(k,k);
  path(g,'M0 7 Q -6 -6 -19 -7 Q-19 8 0 9 Q18 9 23 -12 Q3 -12 0 7',leaf);
  path(g,'M0 17 Q-1 6 11 0 M0 10 L-10 0',null,shadow,2.7);
  g.restore();
}
const animals=[
  // head, dusk shading, accent, sky, grass
  ['#ff9f47','#d96b32','#bd6333','#ffe4ad','#ffb76c'], // fox
  ['#fffdf4','#f2d5ca','#ffa3aa','#ffdce5','#ffa1ba'], // rabbit
  ['#a3c4dc','#7696b1','#91a6d8','#d9f2ff','#9dceef'], // koala
  ['#bd7c4e','#945330','#ffd08d','#ffe6b6','#eab887'], // bear
  ['#a18bdd','#735697','#f3ba5d','#efe6ff','#c8adee'], // owl
  ['#97d458','#599947','#80bb52','#ecfcc1','#b2d877'], // frog
  ['#385581','#243d65','#ffa943','#d4f3fe','#85bee7'], // penguin
  ['#e47652','#a84730','#683823','#ffdcd2','#fa9b83'], // red panda
  ['#ffcb66','#df9942','#ed9251','#fff8bf','#ffda70'], // hamster
  ['#a3b1ae','#6a807f','#f0a99a','#def5e6','#99c8b3'], // raccoon
  ['#f6ae66','#db7b44','#a75336','#fff0ca','#edbe8f'], // tabby
  ['#fffdf6','#d9e3df','#343747','#d8fcde','#8bd8ae'], // panda
  ['#ffdd59','#efa637','#e77727','#fcffb5','#ffe17b'], // duck
  ['#f2a6b7','#d87890','#d46777','#ffeaef','#ffb5c4'], // pig
];
function animal(g,id) {
  const [c,d,a]=animals[id];
  const fox=id===0, bunny=id===1, koala=id===2, owl=id===4, frog=id===5,
    puff=id===6, red=id===7, hamster=id===8, racoon=id===9, cat=id===10, panda=id===11, duck=id===12, pig=id===13;
  const y=bunny?8:2;
  g.save();g.translate(0,y);
  const head=grad(g,-34,38,c,d);
  // Coat and flippers
  oval(g,0,40,31,28,d);
  oval(g,0,42,21,22,cream);
  pair(g,()=>{
    oval(g,32,36,12,19,d,-.6);
    oval(g,35,35,9,17,c,-.6);
  });
  // Ears, crown feathers and crests
  pair(g,()=>{
    if(bunny){
      oval(g,19,-35,12,31,d,.24); oval(g,19,-37,11,29,c,.24);
      oval(g,19,-38,6,20,a,.24);
    } else if(fox||red||cat||racoon||owl) {
      path(g,'M12 -25 Q24 -43 39 -47 Q45 -47 46 -13 L43 2 Z',owl?d:fox?a:c,d,2);
      path(g,'M23 -26 Q33 -39 39 -40 Q42 -31 40 -13Z',owl?c:racoon?ink:fox?cream:pink);
    } else if(pig) {
      path(g,'M15 -30 Q43 -48 48 -26 Q50 -12 45 -8 Q29 -19 15 -30',d);
      path(g,'M20 -29 Q42 -45 46 -15 Z',c);
    } else if(frog){
      oval(g,23,-22,18,21,d); oval(g,23,-23,18,20,c);
      oval(g,23,-23,12,13,paper);
    } else if(!puff&&!duck) {
      const r=koala?21:hamster?12:15;
      oval(g,34,-24,r+1,r+1,panda?a:d);
      oval(g,34,-25,r,r,panda?ink:c);
      oval(g,35,-25,r*.65,r*.65,panda?'#5a4e55':koala?cream:pink);
    }
  });
  if(duck||puff) path(g,'M-8 -29 Q-13 -41 -8 -46 Q-3 -45 1 -39 Q5 -47 13 -46 Q15 -43 7 -33',c,d,2);
  // Face silhouette
  if(fox||red||racoon||cat) {
    path(g,'M-45 -5 Q-43 -34 0 -34 Q43 -34 45 -5 L51 9 L45 9 L51 17 Q30 38 0 38 Q-30 38 -51 17 L-45 9 L-51 9Z',head,d,2);
  } else {
    const height=frog?30:36, w=hamster?48:44;
    oval(g,0,3,w,height+1,d);
    oval(g,0,0,w,height,head);
  }
  if(frog) oval(g,0,16,36,16,'#dbf68b');
  if(owl||puff) pair(g,()=>oval(g,14,7,24,26,cream,.23));
  if(fox||red||racoon||hamster||cat) {
    path(g,'M-45 11 Q-31 5 -22 13 Q-13 20 0 9 Q13 20 22 13 Q31 5 45 11 Q36 33 0 36 Q-36 33 -45 11',cream);
  }
  if(hamster) oval(g,0,0,12,28,cream);
  if(racoon||panda||red) pair(g,()=>{
    oval(g,21,3,panda?12:red?9:20,panda?16:red?16:11,panda?ink:racoon?'#424553':cream,red?.36:panda?-.46:.21);
    if(red) oval(g,17,-14,8,4,cream,.26);
  });
  if(cat) {
    for(const j of [-1,0,1]) oval(g,j*10,-24,3,j===0?10:7,a,j*.28);
    pair(g,()=>path(g,'M31 16 L50 12 M32 20 L50 23',null,ink,1.6));
  }
  if(owl) pair(g,()=>{
    oval(g,17,2,16,17,a);
    oval(g,17,1,13,14,paper);
  });
  if(koala||id===3) oval(g,0,14,18,15,cream);
  if(panda||red) oval(g,0,17,14,11,cream);
  pair(g,()=>{
    const ex=frog?23:owl?17:18, ey=frog?-23:2;
    const ew=owl||frog||panda?7:5.2;
    oval(g,ex,ey,ew,ew+1.5,ink);
    oval(g,ex-1.4,ey-2,2.1,2.4,'white');
    oval(g,ex+2,ey+2.6,.9,.9,'#fce6c5');
    oval(g,28,frog?5:14,6.8,3.7,pink,.04);
  });
  // Noses and smiles
  if(frog) {
    path(g,'M-16 11 Q0 24 16 11',null,ink,2.4);
    pair(g,()=>oval(g,4,1,1.6,1.9,d));
  } else if(duck||puff||owl) {
    if(duck) {
      oval(g,0,14,15,9,a); oval(g,0,12,15,7,'#ff9d36');
      path(g,'M-11 14 Q0 18 11 14',null,a,2.2);
    } else path(g,'M-7 12 Q0 6 7 12 Q0 25 -7 12',a,'#c67c35',1.3);
  } else if(pig) {
    oval(g,0,14,16,11,d);oval(g,0,13,16,10,'#ffbcc8');
    pair(g,()=>oval(g,5,13,2.2,4,a));
  } else {
    path(g,'M-9 16 Q-5 21 0 16 L0 11 M0 16 Q5 21 9 16',null,ink,2.2);
    if(koala) oval(g,0,6,8,10,ink);
    else path(g,'M-5 10 Q-5 6 0 7 Q5 6 5 10 Q0 17 -5 10',bunny||cat?pink:ink);
  }
  if(fox||bunny||frog||panda) flower(g,-25,-27,8.6,fox||frog?paper:'#ff8f90','#f4b337');
  if(koala||pig||hamster) sprout(g,0,-40,.17,.7,'#77bf61','#52885c');
  if(id===3||puff||red||racoon||cat) {
    path(g,'M-24 32 Q0 40 24 32 L22 42 Q0 50 -22 42Z',red||cat?'#34a698':'#e9625e');
    oval(g,11,39,4,4,'#ffd572');
  }
  g.restore();
}
function layout(r) {
  const rows = r?5:4;
  const y=168, h=r?123:157, w=151;
  return {w,h,cell(k){return [111+166*(k%4), y+h/2+Math.floor(k/4)*(h+13)];}};
}
function paperCard(g, w, h, id, night) {
  const up = id>=0;
  const x=-w/2, y=-h/2;
  const edge=night?'#483f76':'#3d9572';
  const high=night?'#9182e7':'#36b593', low=night?'#6356bf':'#11847d';
  const [, , , sky,grass]=animals[Math.max(0,id)];
  box(g,x,y+7,w,h,20,up?'#d9ae77':edge);
  box(g,x,y,w,h,20,up?paper:grad(g,y,-y,high,low),up?'#fffefd':night?'#bfb7ff':'#83ddb6',2);
  if(up) {
    g.save();g.beginPath();g.roundRect(x+6,y+6,w-12,h-12,16);g.clip();
    g.fillStyle=grad(g,y,-y,sky,grass);
    g.fillRect(x,y,w,h);
    oval(g,0,0,h*.38,h*.38,'#ffffff4d');
    star(g,-w*.32,-h*.25,8,paper);star(g,w*.32,-h*.12,5,paper);
    oval(g,44,-h*.3,3,3,paper);
    oval(g,-53,7,3,3,paper);
    g.save();
    const scale=Math.min(w/122,h/119);
    g.translate(0,id===1?12:3);
    g.scale(scale,scale);
    animal(g,id);
    g.restore();
    pair(g,()=>{
      oval(g,w*.39,h*.35,12,23,'#ffffff64',.69);
      oval(g,w*.28,h*.45,14,24,'#ffffffad',-.62);
    });
    g.restore();
  } else {
    const border=night?'#ddd7ff':'#bceecf';
    g.save();g.beginPath();g.roundRect(x+6,y+6,w-12,h-12,15);g.clip();
    for(let u=-w;u<w*2;u+=23) {
      path(g,'M'+u+' '+y+'l-'+h+' '+h,null,'#ffffff09',11);
    }
    g.restore();
    g.setLineDash([5,6]);
    box(g,x+8,y+8,w-16,h-16,13,null,border,1.7);
    g.setLineDash([]);
    g.save();g.scale(h/153,h/153);
    // Double leaf seal
    oval(g,0,1,39,39,'#ffffff0b');
    oval(g,0,5,34,34,'#1434572f');
    oval(g,0,0,34,34,night?'#c8beff':'#a9e6ba');
    oval(g,0,-1,31,31,night?'#e6deff':'#d1f4c8');
    g.translate(0,-4);g.rotate(-.20);
    sprout(g,0,0,0,1.07,night?'#8071db':'#16a085',edge);
    g.restore();
    pair(g,()=>{
      star(g,w*.33,-h*.31,5,border);
      star(g,w*.33,h*.31,5,border);
      oval(g,w*.35,0,2.2,2.2,border);
    });
  }
}
function paintCard(g,m,k,w,h,r) {
  const key=k+1;
  if(!m.sprites[key] && typeof document!=='undefined') {
    const c=document.createElement('canvas');
    c.width=(w+6)*2;c.height=(h+16)*2;
    const a=c.getContext('2d');
    if(a) {
      a.translate(c.width/2,c.height/2-7);a.scale(2,2);
      a.lineCap='round';a.lineJoin='round';
      paperCard(a,w,h,k,r);
      m.sprites[key]=c;
    }
  }
  const img=m.sprites[key];
  if(img) g.drawImage(img,-w/2-3,-h/2-4.5,img.width/2,img.height/2);
  else paperCard(g,w,h,k,r);
}
const players = ['#176aba','#c84943'], soft = ['#dbf0ff','#ffe1d6'];
function backdrop(g,r) {
  g.fillStyle=grad(g,0,1000,r?'#27265d':'#dff6e5',r?'#665988':'#f5efc4');g.fillRect(0,0,720,1000);
  if(r){
    for(let k=1;k<=53;k++) star(g,(k*319)%719,(k*183)%957,2+(k%4),'#fff5cda8');
    oval(g,360,477,355,437,'#d59bff0d');
  } else {
    path(g,'M0 151 Q155 96 293 143 Q515 55 720 148 L720 560 L0 560Z','#fffbe54a');
    for(let n=0;n<22;n++) {
      oval(g,20+n*34,129+16*Math.sin(n*.78),27,14,'#fffbe54a');
    }
  }
  const c=r?'#675d9e':'#cee99e';
  oval(g,48,954,474,154,c);oval(g,602,1005,385,202,c);
  pairAroundBoard(g,()=>{
    for(let n=0;n<9;n++) {
      const y=93+99*n;
      sprout(g,10,y,.3*n,1.2,r?'#8980c6':'#97d49a',r?'#665c9a':'#70b98d');
      if(n%2) flower(g,22,y+5,10,r?'#f3b5c8':'#fffcef','#efac37');
    }
    for(let k=0;k<11;k++) {
      oval(g,25+k*32,998,24,25+k%3*5,r?'#8296b2':'#abd896');
      if(k%3===0) flower(g,21+k*32,989,10,r?'#fccad4':'#fffceb','#efac37');
    }
  });
}
function pairAroundBoard(g,fn) {
  fn();g.save();g.translate(720,0);g.scale(-1,1);fn();g.restore();
}
function tick(g,x,y,c) {
  g.save();g.translate(x,y);
  oval(g,0,2,16,16,'#211e332e');
  oval(g,0,0,16,16,paper);
  oval(g,0,0,13.5,13.5,c);
  path(g,'M-6 0 L-2 4 L6 -5',null,'#fff',3.6);
  g.restore();
}
function hud(g,s,i,clock) {
  const dark=s.r?'#fff8dc':'#205448';
  const muted=s.r?'#d0cdeb':'#4c7b68';
  for(const side of [0,1]) {
    const who=side^i;
    const x=side?597:123, color=players[who], active=who===s.active&&s.mode!=='preview'&&s.mode!=='break';
    box(g,x-88,37,176,94,25,'#28474532');
    box(g,x-88,31,176,94,25,paper,active?color:'#ffffff80',active?4:2);
    box(g,x-77,42,73,72,20,active?color:soft[who]);
    label(g,side?'对手':'我',x-40,77,side?24:30,active?'white':color);
    label(g,s.score[who],x+40,74,47,color,800);
  }
  const mine=s.active===i;
  const text={
    preview:'记住位置', turn:mine?s.open.length?'再翻一张':'轮到你啦':'对手翻牌中',
    peek:mine?'记住这三张':'对手偷看中',miss:'没配成一对',match:mine?'配对成功！':'对手配对成功',
    timeout:'时间到',break:'第一轮结束',
  }[s.mode];
  label(g,text,360,53,text.length>5?29:33,dark);
  const stage = s.mode==='turn'?TURN:s.mode==='preview'?PREVIEW:s.mode==='peek'?PEEK:0;
  if(stage>0){
    box(g,259,94,143,13,8,s.r?'#fff1d939':'#94c9b080');
    const fill=clock/stage;
    if(fill>.01) box(g,259,94,143*fill,13,8,clock<2&&s.mode==='turn'?'#e46455':s.r?'#ffdd8a':'#159d83');
    label(g,Math.ceil(clock)+'秒',437,99,23,muted,700);
  } else {
    const note=s.mode==='match'?s.left?'＋1 对 · 继续翻':'本轮全找齐了':s.mode==='break'?'交换先手':'换另一位翻牌';
    label(g,note,360,100,23,muted);
  }
  const low=s.clock<30;
  box(g,35,885,309,81,23,paper);
  label(g,'第 '+(s.r+1)+' / 2 轮',55,924,24,'#275344',700,'left');
  label(g,'剩 '+s.left+' 对',257,924,25,'#257f6d');
  if(low) {
    box(g,299,128,122,32,14,'#b84a44');
    label(g,'本轮 '+Math.ceil(s.clock)+' 秒',360,144,20,paper);
  }
  const has=!!s.peek[i], allowed=canPeek(s,i);
  const color=has?'#90512a':'#6f7a6c';
  box(g,364,889,321,81,25,allowed?'#ce783f':'#62776677');
  box(g,364,882,321,81,25,allowed?'#ffd26b':has?'#ffebbd':'#e6eadc',allowed?'#fff6b9':'#ffffffaa',3);
  g.save();g.translate(422,922);
  path(g,'M-25 0 Q0 -30 25 0 Q0 30 -25 0',paper,color,3);
  oval(g,0,0,10,10,color);oval(g,-3,-3,3,3,paper);
  if(!has)path(g,'M-20 18 L20 -18',null,color,4);
  else star(g,18,-15,9,allowed?'#ff9846':'#ddac7e');
  g.restore();
  label(g,has?'偷看 3 张':'偷看已用',537,921,28,color);
  if(has) {
    oval(g,641,921,21,21,allowed?'#ef993e':'#e7c180');
    label(g,'1',641,920,25,paper);
  }
}
function canPeek(s,i) {
  return s.mode==='turn'&&s.active===i&&s.peek[i]&&s.left>1&&!s.open.length;
}
function touch(s,e,fx) {
  if(!s||s.result||e.type!=='down'||!Number.isFinite(e.x)||!Number.isFinite(e.y))return;
  const {x,y}=e, i=fx.seat, m=fx.mem;
  if(x>=360&&x<=693&&y>=874&&y<=975) {
    if(canPeek(s,i)) {
      fx.sound('bell');fx.buzz(10);
      return {peek:true,q:s.q};
    }
    m.tip={until:fx.now+1.55,text:!s.peek[i]?'本轮偷看机会已用完':s.left<=1?'最后一对直接翻开吧':'轮到你时，翻第一张前使用'};
    return;
  }
  if(s.mode!=='turn'||s.active!==i)return;
  const {w,h,cell}=layout(s.r);
  for(let c=0;c<s.face.length;c++){
    if(s.face[c]!==-1)continue;
    const [cx,cy]=cell(c);
    if(Math.abs(x-cx)>w/2+4||Math.abs(y-cy)>h/2+5)continue;
    if(!m.press)m.press={};
    if(fx.now-(m.press[c]??-1)<.19)return;
    m.press[c]=fx.now;
    fx.sound('tap');fx.buzz(8);
    return {c,q:s.q};
  }
}
function draw(g,s,fx) {
  const {seat:i,mem:m,now}=fx;
  const {w,h,cell}=layout(s.r);
  const init=m.round!==s.r;
  if(init) {
    m.round=s.r;
    m.sprites=[];
    m.press={};
    m.cards=s.face.map((id,k)=>({id,from:id,since:now-1}));
    m.tip=null;
  }
  const mine=i===s.active;
  if(m.mode!==s.mode) {
    m.mode=s.mode;m.changed=now;
    if(s.mode==='match'){fx.sound(mine?'good':'coin');if(mine)fx.buzz(19);}
    if(s.mode==='miss')fx.sound('bounce');
    if(s.mode==='turn'&&mine)fx.sound('select');
    if(s.mode==='preview'&&!init)fx.sound('bell');
    if(s.mode==='timeout'&&mine)fx.sound('bad');
    if(s.mode!=='turn')m.tip=null;
  }
  const elapsed=now-m.changed;
  const clock=Math.max(0,s.t-(fx.age||0));
  g.lineJoin='round';g.lineCap='round';
  backdrop(g,s.r);
  for(let k=0;k<s.face.length;k++) {
    const [x,y]=cell(k);
    const id=s.face[k], card=m.cards[k];
    if(card.id!==id) {
      card.from=card.id;card.id=id;card.since=now;
      if(id>=0 && !mine && s.open.includes(k))fx.sound('tap');
    }
    const speed=fx.reduceMotion?.045:.24;
    const t=clamp((now-card.since)/speed);
    const show=t<.5?card.from:id;
    const open = s.open.includes(k), pairNow=s.mode==='match'&&open;
    const marked=s.owner[k]>=0 && !pairNow;
    const flash= s.mode==='peek' && mine && id>=0 && !marked;
    const lift=fx.reduceMotion?0:Math.sin(Math.PI*t);
    const press=fx.reduceMotion?0:Math.sin(Math.PI*clamp((now-(m.press[k]??-1))/.22));
    const bounce=fx.reduceMotion||!pairNow?0:Math.sin(TAU*clamp((elapsed-.13)/.52));
    g.save();
    g.translate(x,y-5*lift+5*press-6*bounce);
    if(open||flash) {
      const color=pairNow||flash?'#ffd058':soft[s.active];
      box(g,-w/2-4,-h/2-5,w+8,h+17,25,color,flash||pairNow?'#efad2a':players[s.active],3);
    }
    if(marked)g.globalAlpha=.57;
    const scale=(marked?.94:1)-press*.032+bounce*.024;
    g.scale(scale*(fx.reduceMotion?1:Math.max(.012,Math.abs(Math.cos(t*Math.PI)))),scale);
    paintCard(g,m,show,w,h,s.r);
    g.globalAlpha=1;
    if(marked)tick(g,w/2-12,-h/2+14,players[s.owner[k]]);
    if(pairNow&&!fx.reduceMotion){
      const p=clamp((elapsed-.13)/.79);
      for(let a=0;a<7;a++){
        const angle=TAU*a/7+1.6;
        const d=35+76*p;
        star(g,Math.cos(angle)*d,Math.sin(angle)*d+35*p*p-36*p,12*Math.sin(p*Math.PI),a%2?'#fffdf6':'#ffcd47');
      }
    }
    g.restore();
  }
  hud(g,s,i,clock);
  if(m.tip&&now<m.tip.until){
    box(g,151,778,418,67,21,'#273d43ee');
    label(g,m.tip.text,360,811,24,paper);
  }
  if(s.mode==='break'){
    g.fillStyle='#181a3459';g.fillRect(0,0,720,1000);
    box(g,105,392,510,205,34,'#393464',paper,5);
    star(g,160,457,17,'#f6d086');star(g,560,457,17,'#f6d086');
    label(g,'夜幕降临',360,453,45,paper);
    label(g,'第二轮有 10 对，'+(s.next===i?'你':'对手')+'先翻',360,533,28,'#ffdb9b');
  }
}
export default {
  id:'pairs',name:'翻牌配对',tagline:'记住小动物，翻出更多对',genre:'记忆',coop:false,
  duration:'1–3 分钟',accent:'#27ab88',
  rules:[
    '先记住小动物的位置。轮到你时，点开两张牌，找到相同的小动物。',
    '配成一对得 1 分并继续翻。配错或 10 秒未翻牌，就换对手。',
    '每轮有一次偷看机会。轮到你时，在翻第一张前使用，只有你能看见三张随机牌。',
    '两轮交换先手，分别有 8 对和 10 对。每轮翻牌限时 150 秒，两轮总分高者获胜。'
  ],
  hint:'轮到你时翻两张，配对成功就能继续翻',
  create,input,step,view,bot,touch,draw
};
