// 云上领地 • 37 axial hexes. Cells are vacant (-1), highland (-2) or held by a seat (0/1).
const hex=[];
for(let r=-3;r<=3;r++)for(let q=-3;q<=3;q++)
  if(Math.abs(q+r)<=3)hex.push([q,r]);
const ids=hex.map((_,k)=>k), reverse=k=>36-k, at=(q,r)=>hex.findIndex(([x,y])=>q===x&&r===y);
function range(a,b){
  const q=hex[a][0]-hex[b][0],r=hex[a][1]-hex[b][1];
  return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
}
const neighbors=ids.map(k=>ids.filter(q=>range(k,q)===1));
const leaps=ids.map(k=>ids.filter(q=>range(k,q)<=2&&q!==k));
const corner=at(-3,3),bases=[corner,at(-2,3),at(-2,2)],starts=[...bases,...bases.map(reverse)];
const turnTime=13;
function random(s){
  let n=s.r=(s.r+0x6D2B79F5)>>>0;
  n=Math.imul(n^(n>>>15),n|1);
  n^=n+Math.imul(n^(n>>>7),n|61);
  return ((n^(n>>>14))>>>0)/4294967296;
}
const pick=(s,list)=>list[Math.floor(list.length*random(s))];
function create(seed){
  const s={r:seed>>>0,turn:0,time:0,wait:0,left:turnTime,aiAt:1.95,board:ids.map(()=>-1),
    gems:[18],forts:[corner,reverse(corner)],uses:[[2,2],[2,2]],score:[3,3],seq:0,last:null,result:null};
  for(const k of bases){s.board[k]=0;s.board[reverse(k)]=1}
  // Antipodal terrain and crystals keep the two starting corners equivalent.
  const peak=pick(s,ids.filter(k=>range(k,18)===2&&starts.every(p=>range(p,k)>1)));
  for(const k of [peak,reverse(peak)])s.board[k]=-2;
  for(let j=0;j<3;j++){
    const options=ids.filter(k=>s.board[k]===-1&&!s.gems.includes(k));
    const spaced=options.filter(k=>s.gems.every(p=>range(p,k)>1));
    const close=spaced.filter(k=>starts.some(p=>range(p,k)===1));
    const far=spaced.filter(k=>!close.includes(k));
    const k=pick(s,(j===0&&close.length)?close:far.length?far:spaced.length?spaced:options);
    s.gems.push(k,reverse(k));
  }
  s.turn=Number(random(s)<.5);
  s.uses[1-s.turn]=[3,3];
  return s;
}
function legal(s,i,m){
  if(m&&!s.uses[i][m-1])return [];
  const open=ids.filter(k=>s.board[k]===-1);
  const border=open.filter(k=>neighbors[k].some(q=>s.board[q]===i));
  if(!border.length)return open;
  return m===1?open.filter(k=>leaps[k].some(q=>s.board[q]===i)):border;
}
const points=(s,k)=>s.gems.includes(k)?3:1;
function convert(s,i,k){
  return neighbors[k].filter(q=>s.board[q]===1-i&&!s.forts.includes(q)&&
    neighbors[q].filter(p=>p===k||s.board[p]===i).length>=2);
}
function input(s,i,a){
  if(!a||s.turn!==i||s.result||s.wait>0||!Number.isInteger(a.k)||a.k<0||a.k>=37||
      !Number.isInteger(a.m)||a.m<0||a.m>2)return;
  const {k,m}=a;
  if(!legal(s,i,m).includes(k))return;
  const taken=convert(s,i,k);
  s.board[k]=i;
  if(m===2)s.forts.push(k);
  if(m)s.uses[i][m-1]--;
  s.score[i]+=points(s,k);
  for(const q of taken){
    s.score[1-i]-=points(s,q);s.score[i]+=points(s,q);
    s.board[q]=i;
  }
  s.last={k,m,i,taken};
  s.seq++;
  s.turn=1-i;
  s.wait=.77;s.left=turnTime;
  s.aiAt=1.97+random(s)*1.05;
  if(!s.board.includes(-1)){
    const [a,b]=s.score;
    s.result={winner:a===b?'draw':a>b?0:1,text:a===b?'群岛已分，双方同分':'领地已占满，总分高者获胜',score:[a,b]};
  }
}
function step(s,dt){
  if(s.result)return;
  s.time+=dt;
  if(s.wait>0){s.wait=Math.max(0,s.wait-dt);return}
  s.left-=dt;
  if(s.left<=0)input(s,s.turn,{k:pick(s,legal(s,s.turn,0)),m:0});
}
function view(s,i){
  return {turn:s.turn,wait:!!s.wait,left:Math.ceil(s.left),board:s.board,gems:s.gems,forts:s.forts,
    uses:s.uses,score:s.score,seq:s.seq,last:s.last,result:s.result};
}
// Estimate immediate gains and exposed flanks, with some variation in risk appetite.
function bot(s,i,dt){
  if(s.result||s.wait>0||s.turn!==i||turnTime-s.left<s.aiAt)return;
  const close=legal(s,i,0), candidates=s.uses[i][0]?legal(s,i,1):close;
  let max=-Infinity,action;
  for(const k of candidates){
    const border=neighbors[k],enemy=border.filter(q=>s.board[q]===1-i);
    const taken=convert(s,i,k);
    const adjacent=close.includes(k),v=points(s,k);
    const danger=enemy.length-taken.length;
    const frontier=border.filter(q=>s.board[q]===-1);
    const behind=frontier.filter(q=>s.gems.includes(q)).length;
    const fort=adjacent&&s.uses[i][1]>0&&((v===3&&border.length>=4)||danger>=2||s.seq>=22);
    let value=v+2*taken.reduce((v,q)=>v+points(s,q),0);
    value+=Math.min(danger,2)*.29+behind*.25+frontier.length*.13;
    if(danger>0&&!fort&&frontier.length&&danger>=2)value-=v*.95;
    if(!adjacent)value-=.55;
    value+=random(s)*1.08;
    if(value>max){max=value;action={k,m:adjacent?(fort?2:0):1}}
  }
  return action;
}

const tau=Math.PI*2,root3=Math.sqrt(3),R=51.0,D=R*root3,centerY=452;
const xof=k=>360+(hex[k][0]+hex[k][1]*.5)*D;
const yof=k=>centerY+hex[k][1]*1.5*R;
const face=(k,i)=>i===0?k:reverse(k);
const bx=m=>25+226*m;
const ink='#303751';
const palettes=[
  {top:'#78d5fc',bottom:'#4098ea',rim:'#c6f1ff',wall:'#2b73aa',dark:'#245178',flag:'#245cd7',fold:'#1f419f',trim:'#97e1ff',label:'#175caa'},
  {top:'#ffbb82',bottom:'#ed7559',rim:'#ffe3a4',wall:'#bc5541',dark:'#963f38',flag:'#d94242',fold:'#9e2738',trim:'#ffc18c',label:'#b73e32'}
];
function fill(g,c,b,w=1){if(c){g.fillStyle=c;g.fill()}if(b){g.strokeStyle=b;g.lineWidth=w;g.stroke()}}
function oval(g,x,y,rx,ry,c,b,w){g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);fill(g,c,b,w)}
function disk(g,x,y,r,c,b,w){oval(g,x,y,r,r,c,b,w)}
function box(g,x,y,w,h,r,c,b,t){g.beginPath();g.roundRect(x,y,w,h,r);fill(g,c,b,t)}
function poly(g,a,c,b,t,closed=true){
  g.beginPath();g.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);
  if(closed)g.closePath();fill(g,c,b,t);
}
function path(g,d,c,b,t){
  const p=new Path2D(d);
  if(c){g.fillStyle=c;g.fill(p)}if(b){g.lineWidth=t||1;g.strokeStyle=b;g.stroke(p)}
}
function grad(g,y,h,...colors){
  const v=g.createLinearGradient(0,y,0,y+h);
  colors.forEach((c,i)=>v.addColorStop(i/(colors.length-1),c));return v;
}
function text(g,s,x,y,size,c=ink,w=800,align='center'){
  g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;g.font=w+' '+size+'px system-ui,sans-serif';g.fillText(s,x,y);
}
function cloud(g,x,y,v,c){
  g.save();g.translate(x,y);g.scale(v,v);
  path(g,'M-114 0Q-104 -26 -69 -18C-63 -60 -28 -68 -5 -41C19 -97 86 -68 79 -20Q118 -28 130 0Q36 13 -114 0Z',c);
  g.restore();
}
function pine(g,x,y,h){
  g.save();g.translate(x,y);g.scale(h/30,h/30);
  oval(g,2,0,12,4,'#35594e52');
  box(g,-2,-12,4,12,1,'#75462f');
  path(g,'M0 -32L8 -18L5 -19L11 -11L8 -12L13 -4Q0 1 -13 -4L-8 -12L-11 -11L-5 -19L-8 -18Z','#296756');
  path(g,'M0 -32L0 -3L-13 -4L-8 -12L-11 -11L-5 -19L-8 -18Z','#46a068');
  path(g,'M0 -32L8 -18L5 -19L0 -22L-8 -18Z','#88c768');
  g.restore();
}
function cloudIsland(g,x,y,v){
  g.save();g.translate(x,y);g.scale(v,v);
  path(g,'M-91 0L-76 29L-54 39L-42 75L-19 62L1 100L19 78L28 57L63 53L77 21L89 0Z','#5f9eae');
  path(g,'M-91 0L-76 29L-54 39L-42 75L-34 40L-49 0M1 100L19 78L28 57L39 23L10 14Z','#7ab6be');
  oval(g,0,1,91,27,'#57a78b');oval(g,0,-7,88,25,'#8cd198');
  path(g,'M-23 5Q-13 30 -30 108L-9 126Q11 39 3 6Z','#8edbe8');
  path(g,'M-16 5Q-7 30 -19 100',null,'#c9f9f8',5);
  for(let j=0;j<4;j++)pine(g,-60+j*37,-8-5*Math.cos(j),41+(j*27)%41);
  g.restore();
}
function sky(g){
  g.lineJoin=g.lineCap='round';
  box(g,0,0,720,1000,0,grad(g,0,1000,'#6bbfe5','#91dcea','#cdf3e6','#6cc3da'));
  for(let j=0;j<7;j++){
    const a=105+j*118;
    poly(g,[a-160,0,a-118,0,a+120,760,a-16,760],'#fff9c614');
  }
  cloud(g,60,180,1.24,'#ecffff99');cloud(g,598,235,1.65,'#e6fffcac');cloud(g,200,293,1,'#fffefac2');
  cloud(g,410,385,1.81,'#d8ffffa1');cloud(g,0,504,1.54,'#f7ffffba');cloud(g,679,541,1.42,'#e3ffffb3');
  cloudIsland(g,35,250,.73);cloudIsland(g,713,625,.84);cloudIsland(g,34,685,.5);
  cloud(g,0,343,.85,'#fffcf6bf');cloud(g,710,756,1.5,'#e7ffffbd');cloud(g,12,774,1.33,'#e7ffffbc');
  for(const [x,y,v] of [[75,381,.7],[48,354,.84],[646,178,.84],[682,156,.57],[624,155,.46]]){
    g.save();g.translate(x,y);g.scale(v,v);
    path(g,'M-18 -7Q-4 -7 0 2Q5 -6 17 -5Q5 -3 0 7Q-5 -3 -18 -7','#3b7190');
    g.restore();
  }
}
// Grass terraces over a layered rock shelf, backed by distant floating islands.
function hexagon(g,r,d,c,b,w){
  const x=r*root3/2,h=r/2;
  poly(g,[0,d-r,x,d-h,x,d+h,0,d+r,-x,d+h,-x,d-h],c,b,w);
}
function cliff(g,k){
  const r=R-.6,x=r*root3*.5,h=r*.5,v=16+(k*17)%22;
  poly(g,[-x,h,0,r,x,h,x,h+v,x*.69,h+v+11,12,h+v+16,2,r+v+2,-17,r+v-3,-24,h+v+7,-x,h+v-4],'#795645','#745044',2);
  poly(g,[0,r,x,h,x,h+v,x*.69,h+v+11,12,h+v+16,2,r+v+2],'#805b4b');
  poly(g,[-x,h,0,r,2,r+v+2,-17,r+v-3,-24,h+v+7,-x,h+v-4],'#b97e57');
  poly(g,[-36,h+11,-21,h+24,-23,h+v+6,-34,h+v-2],'#e8a568');
  poly(g,[11,r,31,h+14,27,h+v+7,15,h+v+16],'#a47655');
  if(k===34||k===31){
    path(g,'M-34 36L-17 46C-15 69 -9 88 -24 126L-49 126Q-27 66 -34 36','#58bbdc');
    path(g,'M-29 41Q-19 86 -38 121',null,'#bfedfd',5);
  }
}
function mountains(g){
  oval(g,0,9,39,16,'#45605178');
  path(g,'M-40 10L-18 -32L-6 -22L2 -11L-8 14L-25 17Z','#7c8590','#4f686b',2);
  path(g,'M-40 10L-18 -32L-17 -1L-26 14Z','#b5c8c5');
  path(g,'M-29 -12L-18 -32L-7 -21L-2 -12L-18 -19L-19 -14Z','#fff9ec');
  path(g,'M-22 17L5 -45L27 0L34 16L12 24L-7 26Z','#596383','#48626c',2);
  path(g,'M-22 17L5 -45L11 -3L0 3L-6 25Z','#899bb3');
  path(g,'M-9 -13L5 -45L19 -16L12 -22L10 -14L4 -18L-4 -10L-2 -18Z','#fffdf5');
  path(g,'M-17 13L-8 -2L-11 11L-9 9L-11 17Z','#b7cfce');
  path(g,'M13 20L28 -14L43 12L33 22Z','#65778a');
  path(g,'M13 20L28 -14L30 5L22 18Z','#a3b2ba');
  pine(g,-29,20,23);pine(g,-17,27,18);pine(g,25,29,19);
}
function terrace(g,k,id){
  const p=palettes[id],r=R-2.8;
  const bottom=p?p.bottom:['#80be65','#87c76a','#89c469','#7ec570'][k%4];
  const top=p?p.top:['#cbe784','#bee87b','#b5e67d','#c4eb8a'][k%4];
  hexagon(g,r+1,9,p?p.wall:'#59915b','#456748',2.25);
  hexagon(g,r+1,4,p?p.wall:'#6fa558');
  hexagon(g,r,0,grad(g,-r,2*r,top,bottom),p?p.rim:'#ddf8a1',2.5);
  if(id===-2){mountains(g);return}
  if(id===-1){
    for(let j=0;j<6;j++){
      const x=22*Math.cos(j*1.1+k),y=29*Math.sin(j*1.1+k);
      poly(g,[x-3,y-2,x,y,x+4,y-4],null,'#4f925b66',2.3,false);
    }
    if(k%4===2||k%4===0){
      const d=k%3?1:-1;
      pine(g,25*d,13,24);pine(g,17*d,19,15);
    }
    for(let j=0;j<3;j++)disk(g,-21+j*4,14+Math.cos(k+j*2)*5,2.1,j%2?'#fff9cb':'#ffe16c');
  }else{
    poly(g,[-30,-15,-12,-25,1,-33,27,-15],null,'#fff8d852',2,false);
  }
}
function gem(g,x,y,z){
  g.save();g.translate(x,y);g.scale(z,z);
  oval(g,0,16,18,6,'#7f583e75');
  poly(g,[-19,-5,-10,-16,10,-16,19,-5,0,16],'#ffb936','#9e6326',3.5);
  poly(g,[-18,-5,-10,-15,10,-15,18,-5],'#ffe577');
  poly(g,[-18,-5,0,-4,0,15],'#ef941d');
  poly(g,[18,-5,0,-4,0,15],'#c96b1c');
  poly(g,[-9,-5,0,-13,9,-5,0,14],'#ffdf55');
  poly(g,[-9,-5,0,-13,0,14],'#fff295');
  poly(g,[-13,-10,-9,-15,2,-15,-2,-10],'#fffbd5');
  g.restore();
}
function flag(g,x,y,p,v,t){
  g.save();g.translate(x,y);g.scale(v,v);
  const wave=Math.sin(t)*2.8;
  path(g,'M-11 17L-11 -27',null,'#453342',5.5);
  path(g,'M-12 14L-12 -25',null,'#f6d184',2.5);
  g.beginPath();g.moveTo(-9,-25);g.bezierCurveTo(6,-31,10,-16+wave,28,-24+wave);
  g.lineTo(22,-11+wave);g.lineTo(29,-2+wave);
  g.bezierCurveTo(9,5+wave,9,-10,-9,-3);g.closePath();fill(g,p.flag,p.dark,2.7);
  g.beginPath();g.moveTo(-8,-21);g.bezierCurveTo(4,-26,11,-13+wave,21,-19+wave);fill(g,null,p.trim,2.5);
  poly(g,[4,-18,11,-12,4,-6,-2,-12],'#fffbe7');
  disk(g,-11,-29,4,'#ffc65b','#815131',2);
  g.restore();
}
function tower(g,x,y,p,v){
  g.save();g.translate(x,y);g.scale(v,v);
  path(g,'M-24 18L-21 -8L-25 -13L-25 -24H-16V-17H-9V-24H1V-17H8V-24H17V-17H23V-24H28V-13L24 -7L27 18Z','#a9b4c7','#383e55',3);
  path(g,'M-23 15L-20 -8L-23 -14H9L7 15Z','#fff1ca');
  path(g,'M-21 -9H24L24 -3H-21Z','#66718d');
  path(g,'M-20 -8H9V-4H-20Z','#cab799');
  path(g,'M-8 17V5C-8 -4 8 -4 8 5V17Z',p.dark,'#644641',2);
  path(g,'M-18 1H-13M-21 9H-12M15 2H20M10 8H15',null,'#836f69',2);
  box(g,-27,14,56,6,2,'#ded2bc','#4c4752',2.4);
  g.restore();
}
function horse(g,x,y,p){
  g.save();g.translate(x,y);
  path(g,'M-25 27Q-4 7 -6 -5L-22 5L-32 -6L-15 -29L-16 -40L-5 -35Q27 -38 28 17L24 26Z',p.flag,p.dark,3);
  path(g,'M-18 25Q5 4 -3 -10L-19 1L-28 -6L-12 -27L-13 -36L-6 -30Q19 -31 13 4L17 25Z','#fff0ca','#635346',2.5);
  path(g,'M-15 -2Q-1 -12 4 -17Q5 3 -2 10Z','#c7ad8d');
  disk(g,-11,-20,3,'#473947');
  path(g,'M-25 -11L-18 -2M-17 16L15 16',null,p.flag,4);
  box(g,-26,21,52,9,2,'#efa75c','#624439',3);g.restore();
}
function landscape(g,s,i){
  sky(g);
  for(const d of ids){
    const k=face(d,i);
    g.save();g.translate(xof(d),yof(d));
    cliff(g,d);
    terrace(g,k,s.board[k]);
    g.restore();
  }
  cloud(g,122,794,1.1,'#effefbd9');
  cloud(g,340,804,1.06,'#ddf9f4c9');
  cloud(g,603,807,1.28,'#effffad9');
}
function highlight(g,x,y,c,w){
  g.save();g.translate(x,y);hexagon(g,R-5,0,null,c,w);g.restore();
}
function target(g,x,y,t,crystal,capture){
  const pulse=Math.sin(t)*2.3;
  g.save();g.translate(x,y);
  hexagon(g,R-6,0,'#feffa62d','#fff5b3',4.2);
  if(!crystal){
    disk(g,0,0,18+pulse,'#325e59ad','#fffece',3);
    path(g,'M-8 0H8M0 -8V8',null,'#fffce1',4);
  }else{
    disk(g,0,0,25+pulse,'#80591d4a','#fffbd4',3);
  }
  if(capture){
    disk(g,26,-16,15,'#8b3934','#ffe5a1',2);
    path(g,'M19 -25L23 -23L31 -14L28 -11L20 -20Z M34 -25L33 -20L24 -11L21 -14L30 -23Z','#fff4d8');
    path(g,'M19 -16L26 -9M21 -11L19 -9M27 -9L34 -16M32 -11L34 -9',null,'#ffca5c',2.6);
  }
  g.restore();
}
function sparkle(g,x,y,r){
  poly(g,[x-r,y,x-r*.24,y-r*.25,x,y-r*1.4,x+r*.24,y-r*.25,x+r,y,x+r*.24,y+r*.25,x,y+r*1.4,x-r*.24,y+r*.25],'#ffffed');
}
function hud(g,s,i,t){
  const j=1-i,turn=s.turn===i;
  for(let side=0;side<2;side++){
    const who=side?j:i,p=palettes[who],x=side?414:22;
    box(g,x,22,284,82,22,'#39647c50');
    box(g,x,16,284,82,22,grad(g,16,82,'#fffdec','#fff0cf'),'#fffdf5',3);
    box(g,x+9,24,66,66,17,p.bottom,p.dark,2.5);
    flag(g,x+39,65,p,1.08,t*3);
    text(g,side?'对手':'我方',x+124,55,29,p.label,850);
    text(g,s.score[who],x+207,54,43,ink,900);
    text(g,'分',x+250,59,22,'#6f6152',750);
  }
  disk(g,360,62,45,'#457b91a6');
  disk(g,360,57,46,'#fff3d2','#fffdeb',3);
  disk(g,360,57,38,'#293f5e');
  g.beginPath();g.arc(360,57,37,-Math.PI/2,-Math.PI/2+tau*s.left/turnTime);
  fill(g,null,s.left<=4?'#ff8d6e':palettes[s.turn].top,6);
  text(g,s.left,360,55,34,s.left<=4?'#ffab93':'#ffffff',850);
  box(g,135,112,450,51,25,'#173a5be8');
  const who=s.wait?s.last.i:s.turn;
  disk(g,166,137,8,palettes[who].top,'#fff4d4',2);
  const news=s.wait?(who===i?'我方':'对手')+(s.last.taken.length?'夺旗 ×'+s.last.taken.length:'占领 +'+points(s,s.last.k)):(turn?'轮到你了':'对手回合');
  text(g,news,251,136,25,'#fffae4',800);
  box(g,333,125,2,24,1,'#92d9e58c');
  gem(g,363,137,.66);
  text(g,'3 分',401,135,22,'#ffe4a6',780);
  text(g,'余 '+(29-s.seq)+' 格',505,135,23,'#ecffff',740);
}
function panel(g,s,i,m,tip,t){
  const p=palettes[i];
  box(g,13,756,694,230,29,'#668a9470');
  box(g,13,750,694,230,29,grad(g,750,230,'#fffce9','#fee8c2'),'#fffef0',4);
  text(g,tip,360,783,25,ink,770);
  for(let a=0;a<3;a++){
    const x=bx(a),on=m===a,y=815,off=a&&!s.uses[i][a-1];
    g.save();if(off)g.globalAlpha=.48;
    box(g,x,y+7,216,138,21,on?p.dark:'#c9a47a');
    box(g,x,y,216,138,21,on?grad(g,y,138,p.top,p.bottom):grad(g,y,138,'#fffcdf','#ffdda5'),on?p.dark:'#dbb681',3.5);
    if(a===0){
      oval(g,x+103,y+75,35,6,'#85614155');flag(g,x+105,y+55,p,1.34,t*3);
    }else if(a===1)horse(g,x+107,y+49,p);
    else{
      flag(g,x+114,y+31,p,.75,t*3);
      tower(g,x+105,y+59,p,1.12);
    }
    const name=['插旗','骑兵','筑城'][a];
    text(g,name,x+108,y+111,29,ink,850);
    if(a){
      disk(g,x+184,y+28,18,on?p.dark:'#73583c');
      text(g,s.uses[i][a-1],x+184,y+27,24,'#fffbe7',800);
    }
    g.restore();
  }
}
function mode(s,fx){const m=fx.mem.mode||0;return m&&!s.uses[fx.seat][m-1]?0:m}
function cell(x,y,i){
  let best=1e9,k=-1;
  for(const d of ids){
    const dx=Math.abs(x-xof(d)),dy=Math.abs(y-yof(d));
    const dist=dx*dx+dy*dy;
    if(dist<best&&dx<=D*.5&&dy+dx/root3<=R){
      best=dist;k=face(d,i);
    }
  }
  return k;
}
function touch(s,e,fx){
  if(!s||s.result)return;
  const i=fx.seat,mem=fx.mem,{x,y}=e;
  function note(t){mem.note=t;mem.until=fx.now+1.35}
  if(e.type==='cancel'){if(e.id===mem.ptr){mem.ptr=null;mem.hover=null}return}
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const k=cell(x,y,i);
  if(e.type==='down'&&mem.ptr==null){
    if(y>=804&&y<=975&&x>=bx(0)&&x<bx(3)){
      const m=Math.floor((x-bx(0))/226);
      if(m&&!s.uses[i][m-1])return note('本局次数已用完');
      mem.mode=m;mem.until=0;fx.sound('select');return;
    }
    if(k<0)return;
    if(s.turn!==i)return note('等待对手落子');
    if(s.wait)return note('即将轮到你');
    mem.ptr=e.id;mem.downSeq=s.seq;mem.hover=k;mem.until=0;return;
  }
  if(mem.ptr!==e.id)return;
  if(e.type==='move'){mem.hover=k;return}
  if(e.type!=='up')return;
  mem.ptr=null;mem.hover=null;
  if(s.turn!==i||s.wait||s.seq!==mem.downSeq||k<0)return;
  const m=mode(s,fx);
  if(!legal(s,i,m).includes(k)){
    if(s.board[k]===-2)return note('山峰无法占领');
    if(s.board[k]!==-1)return note('请点亮起的空地');
    if(m!==1&&legal(s,i,1).includes(k))return note('这块地较远，试试骑兵');
    return note('请点亮起的空地');
  }
  mem.sent={k,seq:s.seq,t:fx.now};mem.mode=0;
  fx.sound('tap');fx.buzz(10);return {k,m};
}
function draw(g,s,fx){
  const {mem,seat:i,now}=fx,t=fx.reduceMotion?0:now,active=s.turn===i&&!s.wait;
  const m=mode(s,fx),p=palettes[i],options=legal(s,i,m),last=s.last;
  if(!mem.bg&&typeof document!=='undefined'){
    const bg=document.createElement('canvas');bg.width=720;bg.height=1000;mem.bg=bg;
  }
  if(mem.seq!==s.seq){
    if(last&&mem.seq!=null){
      mem.start=now;
      fx.sound(last.i===i?(last.taken.length?'good':s.gems.includes(last.k)?'coin':'pop'):last.taken.length?'bad':'select');
      if(last.taken.length)fx.buzz(26);
    }
    if(mem.bg)landscape(mem.bg.getContext('2d'),s,i);
    mem.seq=s.seq;
  }
  if(mem.bg)g.drawImage(mem.bg,0,0);else landscape(g,s,i);
  g.lineJoin=g.lineCap='round';
  const dt=mem.start==null||fx.reduceMotion?3:now-mem.start;
  const hover=active&&options.includes(mem.hover)?mem.hover:-1;
  const taken=hover>=0?convert(s,i,hover):[];
  for(const d of ids){
    const k=face(d,i),x=xof(d),y=yof(d),who=s.board[k],fort=s.forts.includes(k),gold=s.gems.includes(k);
    const anim=last&&(last.k===k||last.taken.includes(k))&&dt<.76;
    if(active&&options.includes(k))target(g,x,y,t*4+k*.09,gold,convert(s,i,k).length);
    if(last?.k===k)highlight(g,x,y,'#fff59a',5);
    if(hover===k||taken.includes(k)){
      g.save();g.translate(x,y);hexagon(g,R-4,0,p.bottom+'aa','#fffbea',5);g.restore();
    }
    if(who>=0){
      const pal=palettes[who];
      const lift=anim?Math.sin(Math.min(1,dt/.57)*Math.PI)*14:0;
      oval(g,x,y+19,fort?29:21,7,'#102c4a49');
      if(fort){
        flag(g,x+6,y-17-lift,pal,.8,t*3+k);
        tower(g,x-1,y+7-lift,pal,.92);
      }else flag(g,x-2,y+2-lift,pal,1.08,t*3+k);
    }
    if(gold){
      const a=x+(who>=0?25:0),b=y+(who>=0?15:0);
      gem(g,a,b,who>=0?.58:1.03);
      if(who<0)sparkle(g,a+11,b-12,5+3*Math.sin(t*4+k));
    }
    if(anim){
      const f=dt/.76;
      g.save();g.globalAlpha=1-f;
      for(let j=0;j<8;j++){
        const a=j*tau/8,r=11+f*46;
        disk(g,x+Math.cos(a)*r,y+Math.sin(a)*r-22*Math.sin(f*Math.PI),3.9,j%2?'#ffe16d':'#fff4cf');
      }
      g.restore();
    }
    if(mem.sent?.k===k&&mem.sent.seq===s.seq&&now-mem.sent.t<.8)highlight(g,x,y,p.flag,5);
  }
  hud(g,s,i,t);
  let tip=['点亮格插旗 · 两面包围就能夺旗','骑兵可跨越山峰，占领两格内的空地','在相邻空地筑城，永久守住此地'][m];
  if(s.turn!==i&&!s.wait&&m===0)tip='两面围住相邻敌旗即可夺地，城堡除外';
  if(last&&s.wait&&last.taken.length)tip=(last.i===i?'我方':'对手')+'夺下 '+last.taken.length+' 面旗，共获得 '+(points(s,last.k)+last.taken.reduce((sum,k)=>sum+points(s,k),0))+' 分';
  if(hover>=0)tip='此手 +'+(points(s,hover)+taken.reduce((sum,k)=>sum+points(s,k),0))+' 分'+(taken.length?'  ·  可夺 '+taken.length+' 面敌旗':'  ·  松手确认');
  if(now<mem.until)tip=mem.note;
  panel(g,s,i,m,tip,t);
}
export default {
  id:'realm',name:'云上领地',tagline:'抢占宝石，夹击夺旗',genre:'策略',coop:false,duration:'2–3 分钟',accent:'#65be7e',
  rules:[
    '各自从下方出发，轮流占领亮起的空地。普通地 1 分，宝石地 3 分，山峰不可占。全部占满时高分获胜。',
    '落子后，若相邻的敌旗有至少两面与我方接壤，就能夺走该地。只判定新落子四周，城堡不可夺。',
    '插旗和筑城可占相邻空地，骑兵可选两格内空地。骑兵和筑城各有 2 次，后手各多 1 次。',
    '13 秒未落子会自动插旗。没有相邻空地时，可选任意空地。'
  ],hint:'按住亮起的地块预览得分，松手占领',create,input,step,view,bot,touch,draw
};
