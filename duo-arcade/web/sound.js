// Original short scores for 智齿组合. Scale degrees, one symbol per eighth
// note. A dash sustains the preceding note, a dot is a rest. Letter degrees
// continue above 9. Each head has a second, reharmonised eight-bar answer.
const scales = {
  sunny:[0,2,4,5,7,9,11], dusk:[0,2,3,5,7,8,10],
  tide:[0,2,3,5,7,9,10], open:[0,2,4,5,7,9,10], air:[0,2,4,6,7,9,11]
};
const themes = {};
function score(id,root,key,bpm,swing,lead,counter,back,groove,chords,head) {
  themes[id]={root,scale:scales[key],pulse:30/bpm,swing,lead,counter,back,groove,
    chords:chords.split('').map(Number),bars:head.split(' ')};
}
// Menu: felt keys with an answering wooden mallet and a little late swing.
score('menu',60,'sunny',101,.12,'felt','wood','velvet','hop','16452345',
  '3-56.5-2 3-18-6.. 6.5-4-21 2--.5.72 4-6.9-86 5.3-7-53 4-6-8-65 2--.7-..');
score('hockey',59,'tide',132,.01,'pulse','pluck','chorus','drive','17451745',
  '1.53.158 7-2..57. 4.86.48a 9-5.2.75 8.5.3-58 7.2.5-7. 6-8.46.8 5-..2-75');
score('orbit',58,'air',76,.03,'glass','pipe','velvet','float','13566451',
  '5---..89 a--.7-5- 2--.59.. 8-----6. 3-6..8-9 b---8-6. 7--.9-52 3-----..');
score('drift',57,'dusk',139,0,'spark','pulse','chorus','race','16731645',
  '5.38-5.3 6.3.8-a. 7.49.7-2 3.57.5-7 8.53.81. a.68.-63 b-84.a86 9-75.2.5');
score('tanks',55,'dusk',116,.04,'pluck','brass','reed','march','14461751',
  '1-1.53.2 4.6.8-4. 68.64.8. 3--.68.6 5-3.1.38 7-42.74. 5.29-752 1-..5.31');
score('bastion',57,'tide',109,.105,'reed','pipe','chorus','gallop','14576741',
  '1-35.8-5 6--.48.6 5-7.9.75 4--.2-47 6-8.a.86 7-9.b-97 8.64.6-2 3---1-..');
score('kitchen',62,'sunny',115,.22,'wood','pluck','felt','shuffle','14251465',
  '5.31.358 6-4.16-4 2.46.492 5.7.2--- 3.58.9a8 6.46.8b6 a-86.3.6 7-5.2-..');
score('links',61,'air',91,.08,'glass','felt','velvet','quiet','14635125',
  '3--.58.3 4.8-.64. 6-.38--. 7---5.37 9.75..92 8-53-1.3 4--6.492 5-----..');
score('crates',58,'open',94,.2,'wood','pipe','pluck','forest','14175421',
  '1-35.321 4-8.6-.4 5.31.35. 7--.42.7 5.97.5.7 6-48.6.4 2-4.64.2 3---1-..');
score('fleet',53,'tide',79,.09,'pipe','glass','reed','sea','17541471',
  '5---.3.5 7-4.2--- 2.5--7.9 8---6-4. 3-5..8-5 4--.68.6 7.42.7.4 5---1-..');
score('realm',60,'open',97,.02,'brass','pipe','reed','court','14513741',
  '1-3.5-8. 6--.48.6 7-9.2.57 8---5-3. 3-5.7-a. 9-74.729 8-6.4.86 5--.3-1-');
score('pairs',63,'sunny',108,.17,'pluck','wood','felt','skip','13652451',
  '3.5.8-53 7.5.3-.. 6.3.68.a 9--.5-2. 2.4.6-94 8.6.4-.. 5.2.79.7 8-5.3-..');
score('isles',59,'open',86,.19,'pluck','glass','velvet','lagoon','15417451',
  '3-5..83. 2-79.5-7 6.48-6.4 5---3.15 7--.42.7 6-48.6-4 5.72.5.9 8-----..');
// Rift: a music-box key and its reflected bowed answer, three beats apart.
score('rift',62,'tide',92,.045,'glass','string','velvet','clock','14736541',
  '1-58.9-5 6--.48-6 7-4.9-72 3---5-a. 8.63.6-8 7-95.2-7 8-64.68- 5---3-1-');
score('sky',59,'tide',126,.04,'brass','glass','string','soar','14672541',
  '1.58-53. 4.68.b86 a-6.386. 7-42.4-7 2.49-624 5-7.9-75 6.8b.864 5--.3-1-');
score('counter',61,'sunny',124,.13,'felt','wood','pluck','hurry','15264125',
  '3.5.31.8 79.52-.. 46.29.64 3.68.a-8 6.48.64- 3.15-853 4.62.496 7-2.5---');
// Each rhythm has its own bass attacks, steps of the arpeggiator, drum hits,
// rim accents, and shaker pattern. The timing grid is musical, not wall time.
const beats={
  soar:   ['1.581..5','.12.3.21','045','26','1357'],
  hurry:  ['1..58.35','..12.3.1','035','26','12467'],
  clock:  ['1...5...','..1..2.1','','',''],
  hop:    ['1..5.1.3','.2.1..3.','0.5.','26','1357'],
  drive:  ['1.815.81','.23..213','0246','26','1357'],
  float:  ['1.......','.1.2.3.1','','',''],
  race:   ['18158158','.3.2.1.2','0246','26','01234567'],
  march:  ['1.5.1.53','..1..12.','0347','26','13'],
  gallop: ['1..51.85','..1.2..1','046','36','1357'],
  shuffle:['1..31.5.','.1..3.2.','04','26','1357'],
  quiet:  ['1...5...','1.2.3.2.','0','','37'],
  forest: ['1..5..3.','..1.3..2','05','37','1256'],
  sea:    ['1....5..','...1..2.','0','6','3'],
  court:  ['1..51.5.','..2..13.','04','26','37'],
  skip:   ['1.5..3.5','.2..3.1.','04','26','1357'],
  lagoon: ['1...5.3.','.1.2..31','05','36','1357']
};
const waves={
  sine:[1],triangle:[1,0,-1/9,0,1/25,0,-1/49,0,1/81],
  string:[1,.29,.143,.091,.055,.028,.016,.009],
  felt:[1,.21,.073,.026,.018],wood:[1,.043,.17,.09,0,.035],glass:[1,.22,.041,.015,.044],
  pluck:[1,.39,.13,.088,.041,.014],pipe:[1,.046,.16,.013,.015],
  pulse:[1,.05,.31,.01,.13,.003,.073],spark:[1,.35,.16,.07,.14,.06,.018],
  reed:[1,.39,.27,.18,.084,.055],brass:[1,.54,.25,.15,.086],
  velvet:[1,.064,.11,.028],chorus:[1,.18,.068,.049,.017],bass:[1,.33,.114,.052],
  harp:[1,.25,.072,.04,0,.027,.008],koto:[1,.31,.213,.038,-.12,.074,.034,0,.021],
  flute:[1,.087,.052,.026,.005],bamboo:[1,.049,.23,.024,.039,.01,.013],
  bow:[1,.36,.14,.113,.016,.029,.009],wave16:[1,.14,.22,.02,.09,.068,.029]
};
// Attack, fraction of note length before its release, sustain level.
const envs={
  string:[.084,.71,.72],
  pulse:[.006,.71,.42],spark:[.006,.58,.47],glass:[.007,.58,.13],wood:[.003,.59,.065],
  pluck:[.004,.55,.095],pipe:[.055,.69,.6],felt:[.008,.56,.17],reed:[.052,.76,.66],
  brass:[.028,.69,.49],velvet:[.14,.68,.77],chorus:[.095,.73,.72],bass:[.009,.66,.53],
  sine:[.004,.54,.19],triangle:[.004,.59,.23],
  harp:[.008,.6,.099],koto:[.004,.58,.085],flute:[.073,.74,.68],
  bamboo:[.055,.76,.47],bow:[.138,.73,.71],wave16:[.019,.7,.42]
};
const hz=m=>440*2**((m-69)/12);
function pitch(song,degree){
  const n=degree-1;
  return song.root+song.scale[((n%7)+7)%7]+12*Math.floor(n/7);
}
const MIX_HEADROOM=.81;
function volume(node,v,at,d=.03){
  const p=node.gain,from=p.value;
  p.cancelScheduledValues(at);p.setValueAtTime(from,at);p.linearRampToValueAtTime(v,at+d);
}
function gain(c,to,v){
  const g=c.createGain();g.gain.value=v;g.connect(to);return g;
}
function channel(c,to,pan){
  if(!c.createStereoPanner)return to;
  const p=c.createStereoPanner();p.pan.value=pan;p.connect(to);return p;
}
function caught(p){p?.catch?.(()=>{});}
// An additive one-period table costs 1 KiB and is reused at every pitch.
// These voices use at most nine harmonics, so no FFT bank, sampler asset
// downloads or per-key PCM allocation are needed on a phone's first gesture.
const cycle=256, tables=Object.create(null), keys=['noise',...Object.keys(waves)];
const sine=new Float32Array(cycle);
for(let j=0;j<cycle;j++)sine[j]=Math.sin(2*Math.PI*j/cycle);
function table(c,key){
  if(tables[key])return tables[key];
  if(key==='noise')return tables.noise=smoothNoise(c);
  const harmonics=waves[key],wave=c.createBuffer(1,cycle,c.sampleRate),v=wave.getChannelData(0);
  let peak=0;
  for(let j=0;j<cycle;j++){
    let sample=0;
    for(let k=0;k<harmonics.length;k++)sample+=sine[(j*(k+1))&(cycle-1)]*harmonics[k];
    v[j]=sample;
    if(Math.abs(sample)>peak)peak=Math.abs(sample);
  }
  for(let j=0;j<cycle;j++)v[j]/=peak;
  return tables[key]=wave;
}
// Populate the tiny PCM cache during spare browser frames. AudioBuffer does
// not open the audio device. The first gesture remains the only context creator.
let warmed=false;
function prewarm(){
  if(warmed||typeof requestIdleCallback!=='function'||typeof AudioBuffer!=='function')return;
  warmed=true;
  const factory={sampleRate:44100,createBuffer:(channels,length,sampleRate)=>
    new AudioBuffer({numberOfChannels:channels,length,sampleRate})};
  let k=0;
  function fill(deadline){
    try{
      const limit=Math.min(k+3,keys.length);
      while(k<limit&&deadline.timeRemaining()>4)table(factory,keys[k++]);
      if(k<keys.length)requestIdleCallback(fill);
    }catch{ /* A synchronous per-instrument fallback is used on older WebViews. */ }
  }
  requestIdleCallback(fill);
}
function smoothNoise(c){
  const rate=Math.min(24000,c.sampleRate);
  const a=c.createBuffer(1,Math.ceil(2.65*rate),rate);
  const v=a.getChannelData(0);
  let seed=91437;
  for(let i=0;i<v.length;i++){
    seed=Math.imul(seed,1664525)+1013904223|0;v[i]=seed/2147483648;
  }
  // Fade the seam in the same shared noise table used for the island breeze.
  for(let j=0;j<90;j++){v[j]*=j/90;v[v.length-1-j]*=j/90;}
  return a;
}

function releaseVoice(){
  this._group.delete(this);this.disconnect();this._filter?.disconnect();this._env.disconnect();
  this.onended=this._group=this._filter=this._env=null;
}
class Voices{
  constructor(c,output,bank,isMusic,width=isMusic?.37:.24){
    this.c=c;this.out=output;this.bank=bank;
    this.active=new Set();
    this.L=channel(c,output,-width);this.R=channel(c,output,width);
    this.lead=output;
    if(isMusic){
      // Two high-cut stereo reflections. No feedback or long reverb tail.
      const bus=c.createGain();bus.connect(output);this.lead=bus;
      const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=2410;
      bus.connect(filter);
      for(const [delay,dst,v] of [[.166,this.L,.145],[.325,this.R,.083]]){
        const d=c.createDelay(.4);d.delayTime.value=delay;filter.connect(d);d.connect(gain(c,dst,v));
      }
    }
  }
  stop(t,soft=false){
    const now=this.c.currentTime;
    for(const src of this.active)if(src._end>t){
      if(soft&&src._begin>=now){src.stop(now);src._end=now;continue;}
      if(soft)volume(src._env,0,now,Math.max(.002,t-now-.001));
      src.stop(t);src._end=t;
    }
  }
  _add(src,time,duration,last,g){
    src._begin=time;
    src._end=time+duration+.008;
    this.active.add(src);
    src._group=this.active;src._filter=last===src?null:last;src._env=g;
    src.onended=releaseVoice;
    src.start(time);src.stop(src._end);
  }
  note(wave,t,f,d,v,end=0,target=this.out,shape=envs[wave]){
    const c=this.c;
    if(!Number.isFinite(f)||f<15||f>10500)return;
    const src=c.createBufferSource(),g=c.createGain();
    src.buffer=this.bank[wave]||table(c,wave);src.loop=true;
    const scale=cycle/src.buffer.sampleRate;
    src.playbackRate.setValueAtTime(f*scale,t);
    if(end)src.playbackRate.exponentialRampToValueAtTime(end*scale,t+d*.88);
    else if((wave==='flute'||wave==='bamboo'||wave==='bow')&&d>.34){
      // A soft scoop and delayed vibrato without another oscillator per voice.
      const rate=src.playbackRate,base=f*scale,depth=wave==='bamboo'?.006:.0035;
      rate.setValueAtTime(base*(1-depth*4),t);
      rate.linearRampToValueAtTime(base,t+.095);
      for(let i=0;i<16&&.19+i*.102<d;i++){
        rate.linearRampToValueAtTime(base*(1+(i%2?-depth:depth)),t+.19+i*.102);
      }
    }
    const [attack,body,level]=shape||envs.sine;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(d*.24,attack));
    g.gain.exponentialRampToValueAtTime(Math.max(.00005,v*level),t+d*body);
    g.gain.exponentialRampToValueAtTime(.00001,t+d);
    src.connect(g);g.connect(target);this._add(src,t,d,src,g);
  }
  noise(t,d,v,f,end=f,target=this.out,attack=.003,q=.66){
    const c=this.c,src=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();
    src.buffer=this.bank.noise||table(c,'noise');b.type='bandpass';b.Q.value=q;
    b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(end,t+d);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(attack,d*.55));
    g.gain.exponentialRampToValueAtTime(.00002,t+d);
    src.connect(b);b.connect(g);g.connect(target);this._add(src,t,d,b,g);
  }
}
function rhythm(song,m,bar,j,t,q,quiet,strength){
  const style=song.groove;
  const [, ,kick,snare,hat]=beats[style];
  const hot=style==='drive'||style==='race'||style==='march';
  if(style==='clock'&&j%2===0){
    const left=j%4===0;
    m.note('wood',t,left?864:714,.077,.017,left?589:477,left?m.L:m.R);
    m.noise(t,.038,.023,left?2769:2234,865,left?m.R:m.L);
  }
  if(kick.includes(j)&&(!quiet||j===0)){
    m.note('sine',t,hot?169:128,hot?.217:.282,.121*strength,49,m.out,[.003,.61,.29]);
    if(hot)m.noise(t,.039,.038,2300,680);
  }
  if(!quiet&&snare.includes(j)){
    if(['hop','shuffle','skip','forest','lagoon','hurry'].includes(style)){
      m.note('wood',t,style==='forest'?379:571,.084,.066*strength,319,m.L);
      m.noise(t,.091,.063*strength,3200,1800,m.R);
    }else{
      m.noise(t,.165,.097*strength,2700,967);
      m.note('triangle',t,229,.12,.046*strength,140);
      if(hot)m.noise(t+.018,.113,.052,3190,2200,m.R);
    }
  }
  if(hat.includes(j)&&(!quiet||j===3))m.noise(t,j%2?.099:.058,(j%2?.039:.023)*strength,7200,5900,m.R);
  if(!quiet&&j===7&&bar%4===3&&style!=='float'){
    m.noise(t+.48*q,.075,.035,4760,5100,m.L);
    if(hot)m.note('wood',t+.52*q,246,.079,.035,153);
  }
}
function pulse(id,song,m,index,t){
  const q=song.pulse,bar=Math.floor(index/8),j=index%8,stanza=Math.floor(bar/8)%4;
  const slot=bar%8;
  // In the bridge the motif begins two bars later and answers a third lower.
  const b=stanza===2?(slot+2)%8:slot,shift=stanza===2?-2:0;
  const line=song.bars[b],chord=song.chords[b]+shift;
  const intro=bar<2,quiet=intro||stanza===2&&slot<4||stanza===3&&slot===7;
  const swing=j%2?q*song.swing:0;
  const when=t+swing,style=song.groove;
  const fast=style==='drive'||style==='race'||style==='march',air=style==='float'||style==='sea';
  const [bass,arp]=beats[style];
  const rhythmVolume=quiet?.67:stanza===1?1:.89;
  const root=pitch(song,chord);
  if(j===0){
    const voices=fast?[2,4]:[0,2,4];
    const length=q*(air?8.85:fast?4.8:7.62);
    for(let z=0;z<voices.length;z++){
      let midi=pitch(song,chord+voices[z])-12;
      while(midi<48)midi+=12;
      const detune=z===0?.998:1.0018;
      m.note(song.back,t+.017*z,hz(midi)*detune,length,.024,0,z===1?m.R:m.L);
      if(air&&z===1)m.note('velvet',t+.04,hz(midi+12)*.998,length,.012,0,m.L);
    }
    if(id==='fleet'&&bar%4===0){
      m.noise(t,2.25,.069,410,2420,m.L,.69,.79);m.noise(t+.46,1.76,.037,1200,360,m.R,.58,.64);
    }else if((id==='crates'||id==='bastion')&&bar%8===1){
      m.note('pipe',t+.08,1370,.189,.018,1840,m.R);
      m.note('pipe',t+.28,1550,.213,.012,986,m.R);
    }else if(id==='orbit'&&bar%4===1){
      m.note('glass',t,hz(root+19),1.7,.014,hz(root+19)*.992,m.R);
    }
  }
  if(bass[j]!=='.'&&(!quiet||j===0||j===4||fast&&j%2===1)){
    let note=pitch(song,chord+Number(bass[j])-1)-24;
    while(note<31)note+=12;
    const length=air?q*4.3:q*(fast?.97:1.69);
    m.note('bass',when,hz(note),length,.092*rhythmVolume,0,m.out);
  }
  if(arp[j]!=='.'&&(!intro||bar===1)&&(!quiet||air||j%4===1)){
    const delta=Number(arp[j])*2;
    const note=pitch(song,chord+delta)+(stanza===1&&j===7?12:0);
    m.note(song.counter,when+.006,hz(note),q*(air?3:1.63),j%2?.026:.021,0,j%3?m.R:m.L);
  }
  const sym=line[j];
  if(sym!=='.'&&sym!=='-'){
    let ticks=1;while(line[j+ticks]==='-')ticks++;
    const degree=parseInt(sym,16)+shift;
    const freq=hz(pitch(song,degree));
    const length=q*(ticks+(air?1.3:fast?.18:.86))-swing*.73;
    const level=(j%2?.059:.068)*(quiet?.87:1);
    const instrument=stanza===2?song.counter:song.lead;
    m.note(instrument,when,freq,length,level,0,m.lead);
    if(stanza===1&&j%4===0){
      const hi=hz(pitch(song,degree+2));
      m.note('felt',when+.016,hi,length*.88,.021,0,m.R);
    }else if(stanza===3&&ticks>1){
      m.note('velvet',when+.01,freq*.499,length,.026,0,m.L);
    }
    if(instrument==='glass')m.note('sine',when,freq*2.81,.21,.009,0,m.R);
    if(instrument==='wood')m.note('sine',when,freq*3.96,.067,.016,0,m.L);
  }
  if(style==='clock'){
    // The second world echoes the previous figure in the opposite stereo field.
    const echo=song.bars[(b+(j<6?7:0))%8][(j+2)%8];
    if((bar||j>=6)&&echo!=='.'&&echo!=='-'){
      const f=hz(pitch(song,parseInt(echo,16)+shift-2));
      m.note('string',when,f,q*2.89,.021,0,stanza%2?m.L:m.R);
      if(j%2===0)m.note('velvet',when+.015,f*1.004,q*3.45,.013,0,stanza%2?m.R:m.L);
    }
  }
  if(quiet&&j===6&&slot%2===1&&!fast){
    m.note('glass',when,hz(pitch(song,chord+7)),q*2.25,.014,0,m.R);
  }
  rhythm(song,m,bar,j,when,q,quiet,rhythmVolume);
}
// Long-form scores. The four lines of each piece are a call, an answer,
// a contrasting middle and a cadence. They share a meter so the music can
// follow gameplay even when the encounter begins in the middle of a line.
const journeys={lantern:{},sky:{},rift:{},isles:{},kitchen:{}};
function journey(id,zone,root,key,bpm,lead,reply,weather,pattern,chords,...lines){
  journeys[id][zone]={kind:id,zone,root,scale:scales[key],pulse:30/bpm,lead,reply,weather,pattern,
    pixel:id==='lantern',aerial:id==='sky',chords:Array.from(chords,Number),bars:lines.join(' ').split(' ')};
}
// 灯影物语 · Plucked strings and a rounded tracker lead. The post station
// and the eclipse shrine are bookends, with a shared rising three-note call.
journey('lantern',0,62,'sunny',90,'bamboo','koto','stream',2,'1645425113652451',
  '1.35-3.2 3---.68. 6--4.6-8 5---..52',
  '4-6.8-64 2--4.6.4 5-29-5.2 3-----..',
  '5--3.58. a-7.5-3. 6.38--63 2----.52',
  '4.6-9-64 8---6-4. 5.2-5-7. 8-----..');
journey('lantern',1,57,'tide',78,'koto','bamboo','grove',3,'1471145713474751',
  '3-..5-8. 6--.4-6- 7-42---- 3--.1-..',
  '..35-8.5 6-4--.8. 9---.5.2 4----.27',
  '8---.5-3 7-5..357 6--.4-68 7----.42',
  '4--6.8-6 7-4.2--. 5--.2-5. 1-----..');
journey('lantern',2,60,'open',100,'wave16','bamboo','shore',0,'1745164734714251',
  '5-3.1.35 7--4.2-4 6.8--6.4 5---.2-5',
  '8-5.3.58 a--8.6-3 4-68-.6. 7---.42.',
  '5.37-a75 8--6.4-6 7.42--.7 8---.53.',
  '6---.486 9-6.4-2. 5--2.5-7 8-----..');
journey('lantern',3,59,'dusk',76,'bamboo','wave16','temple',1,'1671435763146451',
  '5---.3-5 6-8---6. 7---4-2- 3----.1.',
  '4--.6-8- 7--5.37. 9-5---2. 4---.7--',
  '8--.6-3- 5.7.a--- 8---5-3. 4-----..',
  '3-6.8-.3 4-6--.84 5--.2-5. 1-------');
journey('lantern',4,55,'tide',102,'koto','wave16','forge',2,'1147175413474251',
  '1.51.3-5 8---.5.3 4.68-6.4 7---.427',
  '8.58-3.5 7-4.2.47 9.5-2-5. 6--.4-..',
  '8-53.58. a-75.37. 6--4.8-6 7---.42.',
  '4.8-6-4. 2.46-9.6 5--.2-5. 3-1---..');
journey('lantern',5,63,'sunny',66,'glass','bamboo','frost',4,'1642354163526451',
  '3--.58.. 6-----3. 4---8-6. 2-------',
  '5---.7-a 9-----5. 6-4---6- 3-----..',
  '8---.6-3 5--.7--- 2---.5.9 6-----..',
  '3--6.8-- 6---4-6. 5------. 3-1-----');
journey('lantern',6,58,'air',73,'wave16','glass','altitude',1,'1356142573614351',
  '5-.38--- a--.7-5. 9-----7- 8----.36',
  '8---5-3. 6--.8-b. 9---4-6- 5-------',
  '2-47-9-- a--.7-5. 6---3.68 5-----..',
  '4----.68 a---7-3- 5--.7-9. 8-------');
journey('lantern',7,62,'tide',82,'bamboo','koto','eclipse',3,'1471435717344751',
  '1.35-3.2 4---.6.8 7---4-2. 3-----..',
  '6--4.68. 7--.5-3. 2---5-9- 7----.42',
  '3-5.8--- 7---.4.7 a-7-.5-3 4---6--.',
  '8-6.4-6. 7--.2-4- 5---.2.5 1-------');

// 星海双翼 · The dawn launch call is followed by five distinct flight paths.
journey('sky',0,59,'tide',126,'brass','glass','shore',0,'1467254137416451',
  themes.sky.bars.join(' '),'7-53.75a 9.74.927 8.6.4-68 5---3.58',
  'a-8.63.8 6.4-8-64 2-5.9.72 8---5-1-');
journey('sky',1,62,'open',113,'pluck','pipe','grove',3,'1745472164731421',
  '5-3.158. 7.4.2-74 6-81.684 5---.725',
  '4-6.8.46 7-4.2.47 9.6-4-29 8----.35',
  '6-8.3-86 4.68-.64 7.42.479 a---7-5.',
  '8-53.158 6-4.1.86 9-62.946 5---3-1-');
journey('sky',2,56,'dusk',121,'spark','brass','forge',2,'1167147513461741',
  '1.35-1.5 8-53.815 6-3.68.3 7---4.27',
  '8.5.3.58 6-84.1.6 2.5-7.92 1---.315',
  '5.1-3.58 7-53.75a 8-46.8.6 3---6-8.',
  '8.3.51.5 7.4-2-74 6-8.1-64 3-1---..');
journey('sky',3,63,'air',102,'glass','flute','frost',1,'1536142562314651',
  '3-.58--- 9--.7-5. a-7.3.57 8----.63',
  '5.3-8.53 6--.48.6 9-6.429. 5---7-9.',
  'a-68.36. 9--.4-6. 7-3.5-7. 8-------',
  '6-8.4-68 a-8.63.8 9.72.5-7 8-----..');
journey('sky',4,57,'tide',117,'reed','koto','temple',0,'1473435164714751',
  '1.1-5.38 6-4.86.4 7.2-4.27 5---3-57',
  '8-4.6.48 7.53.7-a 9-5.2.57 8---3-5.',
  '6.38.3-6 8-4.6-8. 7.47.9-7 5----.13',
  '4.64.8-6 7.2.47.2 5-9.7.52 1-----..');
journey('sky',5,61,'sunny',124,'pulse','harp','altitude',3,'1645142561354251',
  '3-58.35. 6.38.6-a 8-64.8.6 5---9-75',
  '8.35.a-8 6-4.68.b 9.2-4-69 5---.579',
  'a.8.63.6 5-3.8.15 7.35.a-7 9----.25',
  '6-48.6-4 2.6.49.6 5.72.9-5 8---5-8-');

// 双厨巡游 · Each restaurant gets two statements and a contrasting middle.
journey('kitchen',0,62,'sunny',115,'wood','pluck','kitchen',2,'1425146536414251',
  themes.kitchen.bars.join(' '),'7-5.3.57 8.6-3.86 4.6.8-4. 5---3.1.',
  '4.1.6-84 2.49-6.4 5.2.7-95 3-1---..');
journey('kitchen',1,59,'open',106,'pluck','wood','kitchen',3,'1741457163574251',
  '5--.358. 4.2.7-4. 6--.18.6 3----.15','4--.68.4 2.5.9-7. 4--.27.4 3---1-..',
  '8.63-6.8 7-5.3.57 9--.5.2. 7---4-2.','6-8.6.41 4.62--.4 5.7.9-5. 8---3-1-');
journey('kitchen',2,61,'sunny',93,'felt','glass','kitchen',1,'1641354163524651',
  '3---5-8. 6-.38-6. 4-6.8--. 5----.35','7---5-3. 2-5.7.9. 8-64--.1 3-----..',
  '6-8--.63 5--7.357 9---2-5. 4--.6-2-','8-.6.4.1 3-6.8.6. 7-9.5-2. 3-1---..');
journey('kitchen',3,57,'sunny',118,'reed','felt','kitchen',2,'1451425136412651',
  '1.3-5.83 4-.68.64 5.2-7.95 8---5.3.','6-48.6.4 9.6-42.6 7-52.5.7 8---.5.3',
  '3.57-a75 8-.63.68 8.64-1.4 5---3.1.','2-4.694. 3.68-6.3 2.5-7.92 1---3-1-');
journey('kitchen',4,62,'open',100,'bamboo','koto','kitchen',0,'1471465134712451',
  '3-.5.8-5 6--.4-6. 7-4.2-.4 3---1-..','6-8.4.6. 3-6.8-63 2---5-7. 8-----..',
  '5-7.3.57 6--48.6. 4-72.4.7 8---5.3.','2.46--.9 8---6-4. 5.2-5-7. 1-------');
journey('kitchen',5,56,'tide',111,'koto','reed','kitchen',3,'1746154736412751',
  '1.5-3.15 7-42.4.7 6.4-.8.6 3---8.6.','5-3.1.35 2-7.9-5. 4.68-.46 7---4-..',
  '7-.53.57 8-6.3.68 4-.68.4. 5---3.1.','2.6-94.2 7-42.7.4 5.2.9-75 3-1---..');
journey('kitchen',6,63,'air',119,'pluck','glass','kitchen',2,'1536142543162451',
  '5.8-3.58 9-5.2.57 a.7.5-37 8---6.3.','3-5.8.53 6.4-8-6. 9.24-6.9 5---7.5.',
  '6.8-4-6. 7-3.57.a 8.53-5.8 6---3-..','4.6-92.4 8-6.1.46 7.52.9-7 8-----..');
journey('kitchen',7,60,'sunny',121,'brass','wood','kitchen',2,'1645145136254151',
  '1-35.8.5 6.38-a.6 8-64.8.6 7---.5.2','5-38.5.1 6-4.86.4 2.5-79.5 8---5.3.',
  '7.5.3-57 a-86.38. 4.6-92.6 5---2.57','6.8-4.6. 8.53-1.3 2-5.9-7. 8-----..');
// 浮光群岛 · Landfall, the evening anchorage and the storm guardian.
journey('isles',1,62,'open',92,'pipe','harp','grove',3,'1471564713526451',
  '5--.3.1. 4-6.8-64 7-42--.7 8-----..','9--.5-2. 3-68.6.3 4--.8-6. 7---4-2.',
  '8--.3.5. 7-53--.7 9-5.2-5. 6-----..','3-6.8-.3 4-68.4.6 5.72--.5 8---5-1-');
journey('isles',2,59,'tide',71,'felt','glass','eclipse',4,'1741637542534751',
  '1-----35 7---4--- 6-8---4. 3-----..','3---6--. 5---.7.3 4-2---7. 5-------',
  '8--.6-4. 2-----.. 5--.7-9. a---5---','6---.4.8 7-42--.7 5-----2. 1-------');
journey('isles',3,57,'dusk',94,'bow','brass','forge',0,'1675147314637451',
  '1.35-8.1 6-3.68.3 7-4.27.4 5---.2.5','8-53.1.5 6-41.8-6 7-2.4.7. 5---3-..',
  '5.8-31.5 4.68-4.6 3-6.8-63 5---7-a.','7-42.4.7 6-4.1-68 5.2-7-5. 1-------');
// 镜界双旅 · Clockwork street, polar pass and the last observatory.
journey('rift',1,57,'tide',101,'wood','glass','clock',2,'1475146163752451',
  '1.3-51.8 6-48.6.4 7.42-4.7 5---2.57','8.5-3.1. 4.68-4.6 8-63.6.3 1-----..',
  '3-6.8.63 5.7-a.75 4.2.7-4. 5---2.5.','9.6-4-2. 6-8.1-46 7.5.92-5 8-------');
journey('rift',2,63,'air',82,'flute','glass','clock',1,'1356142563524351',
  '5---8--. 7-a.5-37 9----.75 8-------','3--.5-8. 6---.4-6 9-4.6-2. 5-----..',
  '3---.6-8 a-7.3-5. 7---9-5. 4---6---','8--.6.4. 5-7---3. 2---7.9. 8-------');
journey('rift',3,62,'tide',87,'bow','glass','clock',4,'1746154736412751',
  '1--.5-8. 7-.42-7. 6---4-8. 3----.68','5---.3-5 9---7-2. 8-.6.4.6 7-----..',
  '5-7--.3. 8---6-3. 4--.8-6. 5-----..','6-4.2-.6 7---4-2. 5-7.9-5. 8---1---');
// Two interludes per movement link the destinations. A traveller's refrain
// picks up the tuning, key, pace and instrumentation of the present region.
const refrain=(chords,call,reply)=>({chords:Array.from(chords,Number),bars:(call+' '+reply).split(' ')});
const travellers={
  kitchen:[
    refrain('14251651','3.58-5.3 6-48.6.4 2-4.96.2 5---7-..','8.53-5.8 6-3.86.3 2.5-7-92 1-------'),
    refrain('64152451','6-8.3-6. 4.68.4.1 3-51.3.5 7---2.5.','4-6.9-62 8.64.6.4 5.2.7-95 8---3-1-')
  ],
  isles:[
    refrain('16457341','5--.3-85 6-8.36.8 4.6-8-4. 2---5---','7-42.7.9 a---7-5. 6-8.46.4 3-1-----'),
    refrain('47213651','6--48.6. 7---4.2. ..24-69- 8-----35','7--53-5. 6-38-a-8 9---5.7. 8---.5.3'),
    refrain('61743541','3---.6-8 5--.31-- 2-4.72.4 6-------','7--.35-a 9--7.5-2 4--.6.8. 5-3.1---')
  ],
  rift:[
    refrain('17453621','1---.5.8 7--.4-2. 6--.8-4. 5-----..','7--.3-5. 8-.63--- 4--.2-6. 5---3-1-'),
    refrain('63217451','8-.36.8. a---7.5. 6.42--.6 5-----..','2.4-7.9- 8--6.4-6 7---2.5. 3---..1.'),
    refrain('54162451','..257-9. 8-64--.8 5-3---.5 6-------','4--.2-6. 8.6---.4 5--2.7-9 8-----..')
  ],
  sky:[
    refrain('14675341','5-31.58. 6.4-1-86 8-63.6-a 7---.47.','9-52.7.9 a.7-53.7 6.8.4-6. 8---5-1-'),
    refrain('64152351','8-63.6.8 4-68.6-4 5-3.1.35 7----.52','9-46.92. a.75.3-5 2-5.9-7. 8---3-1-')
  ],
  lantern:[
    refrain('41715321','4--6.8.6 5---31.5 7-4--.27 8-----..','9.52-5.7 a--.7-5- 4-6.4-2. 3-1---..'),
    refrain('13457151','1-3.5.38 7----.35 6-8.b-86 5---..25','7-42-4.7 8.5.3-5. 2--.5-7- 8-----..'),
    refrain('14513741','8--5.3.1 4---6.81 2-5.9-7. 8-----..','5-37-a-5 4-2-.4.7 6--.4-6- 3---1---')
  ]
};
// The lobby introduces a second movement after the original 32 bars. The
// opening island and mirror songs retain the original themes from bar one.
const suites={};
function suite(id,pattern,reply,chords,first,second,...bridges){
  const head=themes[id];
  const score={...head,kind:id,pattern,reply,chords:head.chords.concat(Array.from(chords,Number)),
    bars:head.bars.concat(first.split(' '),second.split(' '))};
  if(bridges.length)suites[id]={...score,bridges};
  else journeys[id][0]={...score,zone:0,weather:id==='rift'?'clock':'shore'};
}
suite('menu',2,'harp','41563251',
  '6.8.46-4 5-31.5.8 7.97-5.2 3---.68.',
  '7.5-3.75 6-42.4.6 7.2.5-9. 8---3-1-',
  refrain('26413541','2--.46.9 8.6-3.68 4---6-8. 5---3-1.','3.57-.a7 9.5-2-7. 8---6.4. 3-1-----'),
  refrain('36142541','7.5-3-5. 6--.83-6 5.38-.53 4---.8.6','4-69.4.2 5.79--5. 6--.4-68 5-3.1---'));
suite('isles',3,'pipe','74216541',
  '4--.72.7 6.4-8.64 9--.624. 5----.35','8-63.68. 7-.52--. 6-8.4.6. 5---3-1-');
suite('rift',1,'glass','37416451',
  '3-.57-a. 9--.4-27 8-.64-1. 5-----..','6--.8-3. 4-6.8-4. 5---2.79 8-------');
const charges=[
  refrain('14654251','1.58.35. 6.48.6-4 3-68.a86 9---7.25','4.6.81.4 2-49.6.2 5.7.9257 8---3-1-'),
  refrain('14731451','1.1-3585 6.4.8-46 7-42.479 5---3.75','8.53.158 6-41.684 5.25.975 1---5-1-')
];
// A movement spans 64 bars. Pick a new form and another orchestration
// independently at each turn. The seed depends on musical time alone, so
// resuming halfway through works without replaying earlier decisions.
const forms=['0123012323010123','0101230123230123','0123230101232301','2301012301012323'];
// s solo, r reply, d duet, h harp, a air, l lift, e echo, b breath.
const orchestrations=['srdhaeldserdhldb','slrdbehdasrdhelb','serdhablsredldha','shrladbrehdsrldb'];
const picking=['1.2.3.2.','..13.2.4','1.21.32.','.1.23.12','1...3..2'];
const drive=['12133124','11324132','13212341','21413123','13242131'];
const drumBeats=['035','036','046','025','047'];
const turn=(n,salt)=>{
  let a=Math.imul(n^salt,0x7feb352d);
  a=Math.imul(a^(a>>>15),0x846ca68b);
  return (a^(a>>>16))>>>0;
};
function storyPulse(part,index,now){
  const {song,voices:m,q,mood}=part;
  const boss=mood==='boss',fight=boss||mood==='battle',quiet=mood==='quiet';
  const bar=Math.floor(index/8),j=index%8,phrase=Math.floor(bar/4),section=phrase%16;
  const movement=Math.floor(phrase/16),seed=song.root+song.pattern*11;
  const variant=turn(phrase,seed),roll=turn(bar,seed+17);
  const form=forms[movement===0?0:turn(movement,seed+41)%forms.length];
  const arrange=orchestrations[movement===0?0:turn(movement,seed+67)%orchestrations.length];
  const passage=section%8,interlude=passage===4||passage===5;
  const refrains=song.bridges||travellers[song.kind];
  // A change of mood can arrive on any tick. Finish the bar on the original
  // chord before switching to a battle countertheme at the next downbeat.
  if(j===0||part.bar!==bar){
    part.bar=bar;
    part.charge=fight&&(boss?bar%8<4:bar%16>=12);
  }
  const tune=part.charge?charges[song.pixel?1:0]:
    interlude?refrains[(movement+song.pattern+(section>7?1:0))%refrains.length]:song;
  const pos=part.charge||interlude?bar%8:Number(form[section])*4+bar%4;
  const line=tune.bars[pos],chord=tune.chords[pos];
  const partType=quiet?'hahebhah'[section%8]:fight?(boss?'d':'l'):arrange[section];
  const breath=partType==='b',air=partType==='a',harp=partType==='h';
  const lift=partType==='l',duet=partType==='d',echo=partType==='e';
  const pattern=(song.pattern+(section===0?0:variant%3))%5;
  const v=(quiet?.53:breath?.61:air?.73:fight?.99:.93)*(.958+(roll%91)*.001);
  const cafe=song.kind==='kitchen';
  const t=now+((j&1)?q*(cafe?.177:song.pattern===2?.11:.027):0);
  const left=(variant&4)?m.R:m.L,right=(variant&4)?m.L:m.R;
  const freq=d=>hz(pitch(song,d));
  // Centre the accompaniment below the song even in high inversions.
  const root=chord>4?chord-7:chord;
  const bass=pitch(song,root-7)<48?root-7:root-14;
  const string=song.pixel?'koto':cafe?'felt':'harp';
  const melody=harp?string:partType==='r'?song.reply:echo?'felt':
    part.charge?(song.pixel?'wave16':'brass'):interlude?(song.pixel?'bamboo':'flute'):song.lead;
  if(j===0){
    const span=q*(fight?7.7:9.4);
    if(!breath||bar%2===0){
      m.note(fight?'bow':'velvet',t,freq(bass),span,.039*v,0,m.out);
      m.note('chorus',t+.021,freq(root+4)*.998,span,.021*v,0,left);
    }
    if(!air&&!breath){
      const third=root+2+(root<0?7:0);
      m.note('string',t+.068,freq(third),span*.93,.022*v,0,right);
      if(duet||lift)m.note('velvet',t+.112,freq(root+7)*1.003,span,.016*v,0,left);
    }
    if((bar%4===0||roll%7===2)&&!fight&&!quiet){
      const high=chord<4?chord+11:chord+7;
      m.note('glass',t+.058,freq(high),q*4.5,.013*v,0,right);
      m.note('sine',t+.064,freq(high)*2.016,.39,.004*v,0,left);
    }
  }
  // Fingerpicked broken chords, changing which string rings above the line.
  const step=(fight?drive:picking)[pattern][j];
  if(step!=='.'&&!breath&&(!air||j>3)&&(!quiet||j%2===0||j===3)){
    const d=step==='1'?root:step==='2'?root+4:step==='3'?root+7:root+9;
    const high=harp&&(bar%4===3||quiet);
    m.note(fight?(song.pixel?'wave16':'pluck'):string,t+.009,freq(d+(high?7:0)),
      q*(fight?1.44:3.39),v*(j%3===0?.038:.028),0,j%3?right:left);
  }
  // Breaths create space for foley. Slower phrases turn into a low, echoed
  // answer, with occasional quick bends before a held woodwind note.
  const n=parseInt(line[j],16);
  if(n&&(!breath||bar%4===3)&&(!air||j===0||bar%2)&&(!quiet||j<4||line[j+1]==='-')){
    let count=1;
    while(line[j+count]==='-')count++;
    const wind=melody==='bamboo'||melody==='flute';
    const flick=wind&&count>=3&&(roll+j)%5===1&&!quiet;
    const offset=echo?-7:0;
    const f=freq(n+offset);
    const level=v*(wind||melody==='bow'?.051:melody==='wave16'?.047:.068);
    const when=t+.012+(flick?.073:0),len=q*(count*(fight?.86:.96)+(wind?.19:.58));
    if(flick)m.note(melody,t,freq(n-1),.111,level*.66,f,m.lead);
    m.note(melody,when,f,len,level,0,m.lead);
    if(wind&&count>1)m.noise(when,.176,.014*v,1940,3560,right,.034,1.14);
    if(melody==='koto'||melody==='harp'){
      m.note('sine',when,f*(melody==='koto'?3.034:2.012),.173,level*.18,0,left);
    }
    if(duet&&(count>=2||j===0))m.note(song.pixel?'wave16':'bow',when+.033,f*.5,len,.027*v,0,left);
    else if(echo&&count>=2)m.note(song.reply,when+q*1.52,f*2,len*.81,.023*v,0,right);
    if(lift&&count>=3)m.note('harp',when+q,freq(n+2),q*1.89,.021*v,0,right);
  }
  if((lift||duet||partType==='r')&&j===6&&bar%2&&line[6]==='.'){
    m.note(song.reply,t,freq(root+9),q*1.26,.025*v,0,left);
    m.note(song.reply,t+q,freq(root+7),q*1.41,.027*v,0,right);
  }
  if(!quiet&&!fight&&!breath){
    if(song.kind==='rift'){
      // A pendulum moving across the stereo field, with the opposite player
      // answering the held notes of the first melody a sixth below.
      if(!(j%2)&&(!air||j===0))m.note('wood',t,j%4?587:739,.089,.014*v,j%4?443:518,j%4?left:right);
      if(j===5&&line[0]!=='.'&&bar%2===0)m.note('bow',t,freq(parseInt(line[0],16)-5),q*3.8,.019*v,0,left);
    }
    if(cafe&&j===6)m.note('wood',t,387,.11,.019*v,247,right);
    if(cafe&&j===3&&bar%2)m.note('bass',t,freq(bass+4),q*1.5,.032*v,0,left);
  }
  if(fight){
    // Deep skin drums in 3+3+2 or displaced patterns with an answering rim.
    const down=drumBeats[pattern].includes(j);
    if(down||boss&&j===4){
      m.note('sine',t,j===0?137:162,.326,j===0?.109:.074,j===0?49:71);
      m.noise(t,.09,.041,1420,360,left);
      m.note('bass',t,freq(bass+(j===0?0:4)),q*1.44,.065);
    }
    if(j===2||j===6){
      m.note('wood',t,339,.134,.042,194,right);
      m.noise(t,.147,boss?.064:.039,3110,1266,right);
    }
    if(boss&&bar%4!==2&&(j%2||bar%4===3)){
      const d=root+(j%3?4:7);
      m.note(song.pixel?'koto':'pluck',t+q*.5,freq(d),q*.81,.029,0,left);
      m.noise(t+q*.5,.084,.028,5320,3480,left);
    }
    if(bar%4===3&&j===7){
      for(let i=0;i<3;i++)m.note('triangle',t+q*i/3,231-i*28,.141,.045,114-i*23,i%2?left:right);
    }
  }else if(lift||duet||song.pattern===2&&partType==='s'||song.aerial&&!quiet&&!breath){
    if(j===0||j===5)m.note('sine',t,123,.23,j?.037:.05,61);
    if(j===3||j===7)m.noise(t,.094,.021,4380,2020,left,.011);
  }
}
function scheduleStory(part,now,until){
  const stride=part.song.aerial?{explore:1,battle:.93,boss:.87,quiet:1.24}:{explore:1,battle:.82,boss:.73,quiet:1.12};
  const target=part.song.pulse*stride[part.mood];
  // Preserve the beat through tempo changes. Skip stale grid positions after
  // a delayed WebView frame instead of playing a burst of queued hits.
  const skip=Math.max(0,Math.ceil((now-.035-part.next)/part.q));
  part.index+=skip;part.next+=skip*part.q;
  while(part.next<until){
    part.q+=(target-part.q)*.24;
    storyPulse(part,part.index++,Math.max(now,part.next));
    part.next+=part.q;
  }
}
// Instrumented, short attack sounds have no music look-ahead. Muting the score
// leaves tactile feedback intact. Varied transients avoid a machine-gun timbre.
const intervals={
  tap:.029,tick:.044,select:.045,navigate:.056,ready:.09,start:.2,pause:.11,error:.16,
  hit:.038,pop:.045,shoot:.052,bounce:.052,dash:.095,coin:.067,good:.123,bad:.12,
  boom:.124,bell:.088,win:.85,lose:.85,craft:.114,wood:.082,chop:.095,waves:.68,
  sword:.069,heal:.153,portal:.4,leaf:.073,spark:.092,step:.079
};
function effect(m,name,t,id,count,localSong,chain=0,trim=1){
  const song=localSong||themes[id]||themes.menu;
  const detune=[1,1.046,.965,1.012,.973,1.064][count%6];
  const note=(wave,f,d,v,to=0,delay=0,dst=m.out)=>m.note(wave,t+delay,f,d,v*trim,to,dst);
  const noise=(duration,v,a,b,delay=0,attack=.003,dst=m.out,q=.67)=>m.noise(t+delay,duration,v*trim,a,b,dst,attack,q);
  const run=(pitches,space,voice='glass',vol=.091,length=.35)=>{
    pitches.forEach((pitchN,n)=>{
      const f=hz(pitchN);
      note(voice,f,length,vol,0,n*space,n%2?m.R:m.L);
      note('sine',f*2.006,length*.56,vol*.19,0,n*space);
    });
  };
  const block=(f,v=1)=>{
    note('wood',f*detune,.083,.145*v,f*.69);
    note('sine',f*1.73*detune,.052,.043*v,f*1.45);
    noise(.063,.094*v,2300,740);
  };
  if(/^note[0-7]$/.test(name)){
    run([pitch(song,1+Number(name[4]))],0,localSong?'glass':'felt',.151,.447);
    return;
  }
  if((name==='good'||name==='coin')&&id!=='menu'){
    // Nearby rewards form one short rising phrase in the actual room key.
    const cafe=id==='kitchen'||id==='counter',step=[0,2,4,5,7][chain];
    const tune=name==='good'?[1+step,3+step,5+step]:[5+step,8+step];
    const voice=cafe?'wood':id==='hockey'||id==='bastion'?'pluck':id==='lantern'?'koto':'glass';
    run(tune.map(d=>pitch(song,d)),cafe?.052:.064,voice,name==='good'?.095:.078,.284);
    if(cafe)note('sine',285*detune,.086,.044,352,.032);
    if(chain===4)note('sine',hz(pitch(song,8)),.49,.046,0,.152,m.R);
    return;
  }
  if(id==='kitchen'||id==='counter'){
    if(name==='pop'){
      note('sine',310*detune,.107,.118,732);note('wood',533*detune,.082,.068,712,.043,m.R);
      noise(.178,.041,2940,1740,.046,.036,m.L);return;
    }
    if(name==='dash'){
      noise(.197,.116,920,4430,0,.034,m.L);note('sine',199,.136,.091,644);
      note('felt',489,.104,.043,652,.063,m.R);return;
    }
  }
  if(id==='lantern'||id==='isles'){
    if(name==='hit'||name==='shoot'){
      // A bamboo snap with a quick blade sound or a single plucked bowstring.
      const cut=name==='hit';
      noise(.128,.113,cut?1710:3760,cut?5260:1140,0,.011,m.L);
      note(cut?'wood':'pluck',cut?244*detune:412*detune,.137,.109,cut?104:233);
      note('sine',cut?1205:836,.135,.04,cut?922:1360,.015,m.R);
      return;
    }
    if(name==='bad'){
      note('bass',172,.226,.127,71);noise(.181,.091,1777,396);
      note('triangle',226,.14,.052,132,.062,m.L);return;
    }
  }
  if(id==='rift'){
    if(name==='tick'){note('wood',472*detune,.069,.053,316);return;}
    if(name==='tap'){note('felt',552*detune,.113,.057,699);noise(.082,.023,2600,4100);return;}
    if(name==='dash'){
      noise(.242,.083,712,4620,0,.038,m.L);
      note('sine',hz(pitch(song,3)),.217,.082,hz(pitch(song,8)));
      note('glass',hz(pitch(song,10)),.297,.035,0,.08,m.R);return;
    }
  }
  if(name==='win'&&id!=='menu'&&id!=='beat'){
    run([1,5,8,10,12].map(d=>pitch(song,d)),.091,'glass',.113,.429);
    run([1,3,5].map(d=>pitch(song,d)),.161,'harp',.092,.786);
    note('bass',hz(pitch(song,-6)),.77,.107);
    noise(.398,.036,4331,1880,.38,.082,m.R);
    return;
  }
  if(id==='fleet'&&(name==='bell'||name==='select')){
    const f=name==='select'?681:1023;
    note('sine',f,.39,.132,f*.982);note('sine',f,.38,.049,f*.978,.17,m.R);
    note('sine',f,.31,.024,0,.33,m.L);return;
  }
  if(id==='pairs'&&name==='tap'){
    noise(.103,.101,1230,4260,0,.018);note('wood',632*detune,.098,.098,338,.019);return;
  }
  if((id==='kitchen'||id==='counter')&&name==='select'){
    noise(.29,.107,5650,2740,0,.035);note('sine',947,.24,.083,778);
    note('sine',1708,.16,.027,1560,.018);return;
  }
  if(id==='drift'&&name==='dash'){
    note('reed',77,.45,.081,357);note('pulse',151,.55,.039,764,.046);
    noise(.46,.179,420,5370,0,.078,m.L);noise(.374,.102,2120,597,.097,.085,m.R);return;
  }
  if(id==='crates'&&name==='tap'){block(399,.56);return;}
  if(id==='realm'&&name==='hit')name='sword';
  if((id==='bastion'||id==='sky')&&name==='shoot'){
    noise(.262,.1,4120,880,0,.041);note('glass',1186,.199,.067,493);
    note('sine',127,.225,.101,294);return;
  }
  switch(name){
    case 'tap':note('felt',672*detune,.083,.124,466);noise(.037,.031,4610,2400);break;
    case 'tick':note('wood',1084,.055,.09,767);break;
    case 'select':run([74,81],.054,'pluck',.113,.15);break;
    case 'navigate':run([67,72,79],.038,'felt',.095,.166);break;
    case 'ready':note('sine',559,.225,.13,548);note('sine',1109,.1,.043);break;
    case 'start':run([67,74,79,83],.038,'spark',.105,.397);note('bass',134,.3,.115,82);break;
    case 'pause':run([72,67],.062,'felt',.101,.207);break;
    case 'error':note('pulse',294,.129,.095,225);note('pulse',255,.165,.095,185,.126);break;
    case 'hit':
      if(id==='hockey'){
        block(474,.83);note('sine',1260*detune,.105,.068,1220);note('sine',178,.09,.115,81);
      }else if(id==='crates'||id==='pairs'||id==='kitchen')block(335);
      else {
        note('bass',207,.174,.153,48);noise(.134,.21,2320,360);
        note('triangle',599*detune,.064,.067,113);
      }
      break;
    case 'pop':note('sine',292*detune,.14,.151,1110);note('sine',593,.084,.031,1300);break;
    case 'shoot':
      if(id==='orbit'||id==='rift'){
        note('pulse',1144,.243,.086,175);note('sine',1563,.191,.061,247);
        noise(.24,.08,3700,430);
      }else if(id==='hockey'){
        noise(.129,.113,880,6280,.01,.021);note('sine',196,.107,.122,457);
      }else{
        noise(.156,.249,5520,346);note('triangle',726*detune,.089,.106,89);note('sine',139,.24,.166,44);
      }
      break;
    case 'bounce':block(id==='hockey'?768:456,.58);note('sine',396*detune,.11,.069,735);break;
    case 'dash':noise(.334,.156,510,4960,0,.041,m.L);noise(.27,.104,4670,520,.075,.062,m.R);note('triangle',89,.225,.071,387);break;
    case 'coin':run([83,88],.053,'glass',.108,.262);break;
    case 'good':run([72,76,79],.069,'glass',.111,.328);break;
    case 'bad':note('triangle',392,.213,.121,217);note('triangle',261,.27,.114,158,.095);break;
    case 'boom':
      noise(.588,.339,1430,99);noise(.221,.167,3675,280,.049);
      note('sine',139,.564,.207,37);note('bass',97,.69,.097,44,.048);
      break;
    case 'bell':
      note('glass',855,.792,.119);note('sine',1719,.521,.037);
      note('sine',2519,.213,.018);note('sine',863,.56,.03,0,.071,m.R);break;
    case 'win':
      run([60,67,72,71,76,79,84],.084,'spark',.102,.449);
      run([67,72,76,79],.171,'glass',.077,.854);
      note('bass',131,.633,.104);note('bass',196,.77,.07,0,.488);
      noise(.37,.054,6560,2210,.49);break;
    case 'lose':
      run([69,67,64,60],.143,'felt',.124,.66);
      note('velvet',175,.924,.082);note('velvet',131,1.03,.092,0,.399);break;
    case 'craft':block(553,.69);run([67,74,79],.063,'glass',.109,.396);break;
    case 'wood':block(360,.95);note('sine',146,.143,.11,103);break;
    case 'chop':noise(.111,.09,3380,1000,0,.041);note('wood',421,.092,.164,249,.048);
      noise(.092,.148,1825,475,.044);note('sine',188,.146,.104,103,.04);break;
    case 'waves':
      noise(1.76,.138,430,2700,0,.639,m.L);noise(1.73,.109,1680,365,.322,.716,m.R);
      noise(.694,.057,3670,1760,.628,.12);break;
    case 'sword':
      noise(.212,.151,1510,6650,0,.044,m.L);
      note('sine',1818*detune,.393,.067,1466,.075);note('sine',2383,.263,.04,2185,.07);
      note('wood',444,.124,.082,189,.08);break;
    case 'heal':
      run([69,72,76,81],.069,'glass',.082,.443);
      note('pipe',329,.524,.09,659);break;
    case 'portal':
      noise(.992,.088,490,4220,0,.299);
      note('velvet',116,.851,.102,399);note('pipe',236,.737,.078,790,.055,m.R);
      run([79,83,86],.165,'glass',.06,.711);break;
    case 'leaf':
      noise(.251,.121,3890,1500,0,.023,m.L);
      noise(.214,.079,1960,6410,.066,.036,m.R);break;
    case 'spark':run([83,90,86],.041,'glass',.063,.183);noise(.117,.057,7200,3780);break;
    case 'step':
      note('triangle',154*detune,.087,.071,86,0,count%2?m.R:m.L);
      noise(.089,.072,1640,263,0,.006);break;
  }
}

// A continuous, lightly filtered bed uses the same noise buffer as percussion.
// Everything else is a sparse one-shot on the score's look-ahead clock. World
// changes reuse the bed and automate its colour rather than replacing the graph.
const airSettings={
  ocean:[866,.062,.141],forest:[1570,.034,.098],night:[613,.039,.076],boss:[362,.081,.177]
};
const weatherSettings={
  altitude:[928,.048,.131],
  shore:[721,.049,.101],frost:[1430,.032,.068],
  stream:[1680,.034,.127],grove:[1230,.036,.134],
  temple:[908,.032,.073],forge:[593,.057,.14],eclipse:[474,.042,.048],
  kitchen:[1780,.012,.113],clock:[882,.021,.077]
};
function weatherCall(m,chapter,t,j,span){
  const {song,mood}=chapter,w=song.weather;
  const side=j%2?m.L:m.R,far=j%2?m.R:m.L;
  const draw=turn(j,song.root+song.pattern),variation=.941+(draw%119)/1000;
  const fought=mood==='battle'||mood==='boss';
  const v=(fought?.59:mood==='quiet'?.65:1)*(song.aerial?.7:1);
  // Distant tonal sounds use the local tonic and its fifth. They belong to
  // the effects bus along with wind and water, independently of the score.
  const tonic=hz(song.root);
  if(fought&&j%3===0){
    m.noise(t,1.81,.072,187,523,side,.418,.83);
    if(mood==='boss')m.note('sine',t+.24,94,.86,.028,41,far,hush);
    return;
  }
  if(!fought&&j>0&&draw%14===1&&w!=='kitchen'){
    // A loose chime and its quieter, slightly sharp reflection across the bay.
    const f=tonic*(draw%3?2:1.5);
    m.note('glass',t,f,1.26,.018*v,0,side);
    m.note('sine',t+.052,f*2.016,.85,.005*v,0,far);
    m.note('sine',t+.39,f*1.5,1.03,.009*v,0,far,hush);
  }
  switch(w){
    case 'kitchen':{
      if(mood==='quiet')return;
      // Small sounds behind the counter. Leave long gaps between utensils.
      if(draw%4<2)m.noise(t,1.39,.024,3856,2510,side,.29,.97);
      if(draw%7===3){
        m.note('wood',t+.2,443*variation,.14,.017,241,far);
        m.note('wood',t+.37,491*variation,.115,.014,248,far);
      }else if(draw%6===1){
        for(let k=0;k<3;k++)m.note('sine',t+.18*k,188+49*k,.106,.012,418+101*k,side);
      }else if(draw%9===4){
        m.note('glass',t,tonic*3,.31,.014,0,far);m.note('sine',t+.17,tonic*4,.19,.011,0,far);
      }
      break;
    }
    case 'stream':
    case 'shore':{
      const sea=w==='shore';
      m.noise(t,span*.93,.045*v,sea?526:2145,sea?1910:1053,side,span*.31,.64);
      m.noise(t+span*.33,span*.71,.034*v,2578,sea?611:2940,far,.16,.73);
      if(draw%4===2){
        for(let k=0;k<3;k++){
          const f=variation*(sea?371:578)*(1+k*.21);
          m.note('sine',t+.28+k*.086,f,.092,.011*v,f*1.87,side);
        }
      }
      if(sea&&draw%9===1){
        m.note('pipe',t+.12,619*variation,.242,.011*v,953,far,chirp);
        m.note('pipe',t+.31,942,.53,.012*v,563,far,hush);
      }
      break;
    }
    case 'grove':{
      m.noise(t,1.31,.03*v,1683,3594,side,.41,.91);
      if(draw%6===1||j===0){
        const f=1243*variation;
        m.note('sine',t+.15,f,.14,.011*v,f*1.56,far,chirp);
        m.note('sine',t+.29,f*1.42,.23,.012*v,f*1.09,far,chirp);
        if(j%2)m.note('sine',t+.59,f*.99,.19,.009*v,f*1.41,far,chirp);
      }else if(w==='grove'&&draw%4===0){
        m.note('wood',t+.12,449*variation,.21,.024*v,231,side);
        m.note('sine',t+.53,761,.111,.011*v,1340,far);
      }
      break;
    }
    case 'forge':
      m.noise(t,1.68,.042*v,752,2560,side,.35,.89);
      if(draw%4===0){
        m.note('glass',t,tonic*2,.513,.018*v,0,far);
        m.note('sine',t,tonic*5.91,.27,.011*v,0,far);
        m.noise(t,.212,.032*v,2846,816,far);
      }
      break;
    case 'eclipse':
    case 'temple':
      if(draw%3===0){
        for(let k=0;k<3;k++)m.note('sine',t+.144*k,3127*variation,.089,.004*v,3267*variation,side,chirp);
      }
      if(draw%11===4){
        const high=w==='eclipse'?2:1;
        m.note('sine',t,tonic*high*.5,2.46,.025*v,0,far,hush);
        m.note('glass',t,tonic*high*1.501,1.79,.012*v,0,far);
      }
      break;
    default:{
      const snow=w==='frost',high=w==='altitude';
      m.noise(t,1.83,.04*v,snow?1880:469,snow?625:1485,side,.612,.94);
      if(draw%7===1){
        const f=tonic*(snow?4:high?2:1);
        m.note('sine',t+.12,f,1.28,.012*v,0,far,hush);
        m.note('sine',t+.43,f*1.5,1.17,.009*v,0,side,hush);
      }
    }
  }
}
const tides=[1.84,2.43,1.56,2.19,1.75,2.69,1.96,1.45,2.71,2.01,1.63,2.47];
const hush=[.066,.7,.4],chirp=[.028,.68,.44],woodTone=[.014,.65,.25];
class IslandAir{
  constructor(c,out,bank,mode){
    this.c=c;
    const t=c.currentTime;
    this.mix=gain(c,out,.0001);volume(this.mix,1,t,.51);
    this.m=new Voices(c,this.mix,bank,false,.62);
    const stereo=channel(c,this.mix,0);
    this.wind=gain(c,stereo,0);
    this.bed=c.createBufferSource();this.bed.buffer=bank.noise||table(c,'noise');this.bed.loop=true;
    this.bed.playbackRate.value=.701;
    this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.42;
    this.bed.connect(this.filter);this.filter.connect(this.wind);
    this.lfo=c.createOscillator();
    this.swell=gain(c,this.filter.frequency,208);
    this.lfo.connect(this.swell);
    if(stereo.pan){
      this.pan=stereo;
      this.sway=gain(c,stereo.pan,.17);
      this.lfo.connect(this.sway);
    }
    this.change(mode,true);this.lfo.start(t);this.bed.start(t);
  }
  change(mode,initial=false){
    if(mode===this.mode)return;
    const t=this.c.currentTime,[cut,level,rate]=mode.song?weatherSettings[mode.song.weather]:airSettings[mode];
    const samePlace=mode.song&&mode.song===this.mode?.song;
    this.mode=mode;
    this.filter.frequency.setTargetAtTime(cut,t,initial?.025:.41);
    this.lfo.frequency.setTargetAtTime(rate,t,.056);
    const softness=mode.song?(mode.mood==='quiet'?.48:.69):.82;
    volume(this.wind,level*softness,t,initial?.29:.63);
    if(!samePlace){this.n=0;this.next=t+(initial?.04:.29);}
  }
  stop(fade){
    const t=this.c.currentTime;
    volume(this.mix,0,t,fade);
    this.m.stop(t+fade+.009);this.bed.stop(t+fade+.009);this.lfo.stop(t+fade+.009);
    this.bed.onended=()=>{
      this.bed.onended=null;this.bed.disconnect();this.filter.disconnect();
      this.wind.disconnect();this.lfo.disconnect();this.swell.disconnect();this.mix.disconnect();
      this.pan?.disconnect();this.sway?.disconnect();
    };
  }
  schedule(until){
    const t=this.c.currentTime;
    if(this.next<t-.13)this.next=t+.025;
    while(this.next<until){
      const j=this.n++,interval=tides[j%tides.length]*(.88+(turn(j,317)%235)/1000);
      this.call(Math.max(this.next,t),j,interval);
      this.next+=interval;
    }
  }
  call(t,j,span){
    const m=this.m,mode=this.mode,pan=j%2?m.R:m.L,other=j%2?m.L:m.R;
    if(mode.song){weatherCall(m,mode,t,j,span);return;}
    const weight=.83+span*.092;
    const wind=turn(j,588);
    if(j&&mode!=='boss'&&wind%12===1){
      const tonic=hz(journeys.isles[islandModes.indexOf(mode)]?.root||59);
      m.note('glass',t,tonic*2,1.23,.014,0,pan);
      m.note('sine',t+.17,tonic*3,1.05,.011,0,other);
      m.note('sine',t+.56,tonic*4.005,.93,.006,0,pan);
    }
    if(mode==='ocean'||mode==='night'){
      const gain=mode==='night'?.48:1;
      // Dark first wash, then foam retreating towards the opposite shore.
      m.noise(t,Math.min(2.5,span*1.13),.058*gain,437,1667,pan,span*.33,.55);
      m.noise(t+span*.28,span*.72,.042*gain,2970,681,other,.16,.73);
      if(j%3===0){
        m.note('sine',t+.54,342*weight,.082,.017*gain,686,pan);
        m.note('sine',t+.64,586*weight,.064,.013*gain,1034,other);
      }
    }
    if(mode==='ocean'){
      if(j%5===1){
        // Two short pitching timber strains and the knock of a loose board.
        m.note('reed',t+.097,216*weight,.34,.014,323,pan,woodTone);
        m.noise(t+.076,.324,.045,593,1257,pan,.051,3.5);
        m.note('wood',t+.379,332,.263,.028,224,other,woodTone);
        m.note('sine',t+.58,135,.212,.021,110,other);
      }
      if(j%9===2||j%13===8){
        m.note('pipe',t,923*weight,.21,.016,1486,pan,chirp);
        m.note('pipe',t+.147,1484,.419,.021,822*weight,pan,hush);
        m.note('sine',t+.641,1060,.262,.009,679,other,chirp);
      }
    }else if(mode==='forest'){
      m.noise(t+.16,1.24,.039,1967,3875,pan,.29,.87);
      if(j%4===0||j%5===3){
        const base=1366*weight;
        m.note('sine',t,base,.183,.014,base*1.5,other,chirp);
        m.note('sine',t+.157,base*1.24,.213,.017,base*.93,other,chirp);
        m.note('sine',t+.394,base*1.46,.184,.011,base*1.21,pan,chirp);
      }
      if(j%5===1)m.note('wood',t+.47,512,.16,.023,276,other);
      if(wind%5===3){
        const pitch=1762*(.86+(wind%213)/1e3);
        m.note('sine',t+.84,pitch,.186,.01,pitch*1.27,pan,chirp);
        m.note('sine',t+1.08,pitch*1.31,.32,.008,pitch*.87,pan,hush);
      }
    }else if(mode==='night'){
      if(j%2===0){
        for(let k=0;k<3;k++)m.note('sine',t+.125*k,3277*weight,.087,.0045,3395*weight,pan,chirp);
      }else if(j%7===1){
        m.note('pipe',t,391,.361,.017,307,other,hush);
        m.note('pipe',t+.401,326,.57,.023,228,other,hush);
      }
    }else{
      m.noise(t,1.41,.099,185,509,pan,.31,.93);
      if(j%3===0){
        m.note('sine',t,101,.696,.052,49,pan,hush);
        m.note('triangle',t+.269,75,.923,.042,39,other,hush);
      }
      if(j%5===2)m.noise(t+.41,.4,.073,3187,524,other,.065,1.12);
    }
  }
}

// Drift's motor and tyres share the PCM cache. A speed update only retargets
// parameters, even on extended slides. Neither voice is allocated on menus.
const gears=[0,62,106,149,182,238,364];
function driveHint(label){
  const match=/^drift:(\d{1,3}):(run|slide|boost|rough|idle)$/.exec(label);
  if(!match)return null;
  return {label,speed:Math.min(364,+match[1]),state:match[2]};
}
class Motor{
  constructor(c,out,hint){
    this.c=c;
    this.mix=gain(c,out,0);
    this.body=gain(c,this.mix,0);this.road=gain(c,this.mix,0);
    this.hum=c.createBufferSource();this.hum.buffer=table(c,'bass');this.hum.loop=true;
    this.tyres=c.createBufferSource();this.tyres.buffer=table(c,'noise');this.tyres.loop=true;
    this.filter=c.createBiquadFilter();this.filter.type='bandpass';this.filter.Q.value=.83;
    this.hum.connect(this.body);
    this.tyres.connect(this.filter);this.filter.connect(this.road);
    this.change(hint);this.schedule();
    this.hum.start(c.currentTime);this.tyres.start(c.currentTime);
    volume(this.mix,1,c.currentTime,.23);
  }
  change(hint){this.pending=hint}
  schedule(){
    const hint=this.pending;if(!hint)return;
    this.pending=null;
    const {speed,state}=hint,t=this.c.currentTime;
    let gear=0;while(gear<5&&speed>=gears[gear+1])gear++;
    const rpm=(speed-gears[gear])/(gears[gear+1]-gears[gear]);
    const slide=state==='slide',rough=state==='rough',boost=state==='boost';
    const f=69+gear*9+42*rpm+(boost?16:0);
    this.hum.playbackRate.setTargetAtTime(f*cycle/this.hum.buffer.sampleRate,t,.071);
    this.tyres.playbackRate.setTargetAtTime(.54+.002*speed,t,.096);
    this.filter.frequency.setTargetAtTime(slide?2470:rough?384:boost?1360:812,t,.071);
    this.filter.Q.setTargetAtTime(slide?3.9:rough?1.6:.76,t,.053);
    this.body.gain.setTargetAtTime((.017+.014*Math.min(1,speed/150))*(boost?1.27:1),t,.062);
    this.road.gain.setTargetAtTime(slide?.092:rough?.073:boost?.045:.014*Math.min(1,speed/100),t,.056);
  }
  stop(fade){
    const t=this.c.currentTime;
    volume(this.mix,0,t,fade);
    this.hum.stop(t+fade+.008);this.tyres.stop(t+fade+.008);
    this.tyres.onended=()=>{
      this.tyres.onended=null;
      for(const n of [this.hum,this.tyres,this.filter,this.body,this.road,this.mix])n.disconnect();
    };
  }
}
const islandModes=['ocean','forest','night','boss'];
// environment('sky:0'), environment('sky:battle') keeps the sky theme,
// environment('sky:0:quiet'), environment('lantern:3:boss'). Chapter IDs
// are zero based. A bare region selects exploration. Unknown hints do nothing.
function readChapter(id,label,current){
  if(id==='isles'&&Object.hasOwn(airSettings,label)){
    return {song:journeys.isles[islandModes.indexOf(label)],mood:label==='boss'?'boss':'explore',label};
  }
  const [game,zone,mood,extra]=label.split(':');
  if(game!==id||extra!==undefined)return null;
  const regions=journeys[id];
  const song=Object.hasOwn(regions,zone)?regions[zone]:null;
  const state=song?(mood??'explore'):zone;
  if(!['explore','battle','boss','quiet'].includes(state)||!song&&(mood!==undefined||!current))return null;
  return {song:song||current.song,mood:state,label};
}
// One context per desk. Suppress the internal score for games which bring
// their own clocked arrangements. Rift adds its own cues to an internal score.
export class SoundDesk{
  constructor(){
    this._id='menu';this._mode='ocean';this._air=null;
    this._chapter=null;this._changeAt=0;this._bookmarks=new Map();this._drive=null;
    this._provider=null;this._loading=null;this._request=null;this._serials=new Map();
    this._studioOpen=false;this._studioBus=null;
    prewarm();
    this._music=true;this._sfx=true;this._asleep=false;
    this._gameVolume=1;this._call=false;
    this._ctx=null;this._bus=null;this._part=null;
    this._timer=null;this._last=new Map();this._count=0;this._reward=-9;this._chain=0;
  }
  get bus(){return this._bus;}
  // This fader is downstream of both mute/duck buses. It also covers the
  // album, external game scores and a guest's streamed game sound. Calls
  // have an independent context. Keep the setting across context restarts.
  gameVolume(value){
    if(typeof value==='string'&&value.trim())value=Number(value);
    if(!Number.isFinite(value))return this._gameVolume;
    const next=Math.max(0,Math.min(1,value));
    if(next===this._gameVolume)return next;
    this._gameVolume=next;
    const c=this._ctx;
    if(c&&c.state!=='closed'){
      // Apply immediately while suspended so resume cannot leak the old level.
      volume(this._main,MIX_HEADROOM*next,c.currentTime,c.state==='running'?.018:0);
    }
    return next;
  }
  // Explicit listening is independent of the game's score preference. The
  // player owns its source and receives a fresh output for each visit.
  studio(enabled){
    const open=!!enabled,changed=this._studioOpen!==open;
    this._studioOpen=open;
    if(open)this.unlock();
    const c=this._ctx;
    if(!c||c.state==='closed')return null;
    if(open){
      if(this._studioBus)return this._studioBus;
      this._retire(.056);
      if(this._air){this._air.stop(.047);this._air=null;}
      volume(this._musicGain,0,c.currentTime,.042);
      const output=gain(c,this._main,0);
      volume(output,1,c.currentTime,.062);
      this._studioBus=Object.freeze({ctx:c,output});
      return this._studioBus;
    }
    if(changed){
      if(this._studioBus)volume(this._studioBus.output,0,c.currentTime,.04);
      this._studioBus=null;
      volume(this._musicGain,this._music?(this._call?.24:1):0,c.currentTime,.088);
      this._sync();
    }
    return null;
  }
  _cancelLoad(detach=false){
    this._request?.abort();
    this._request=null;
    // decodeAudioData cannot itself be aborted. Keep that job as the
    // single-flight barrier until it settles or the watchdog expires.
    if(detach)this._loading=null;
  }
  // The optional album loader supplies decoded PCM only. This same desk owns
  // the source, volume, mute, ducking and musical clock for both arrangements.
  recordings(provider){
    const next=typeof provider==='function'?provider:null;
    if(next===this._provider)return;
    this._provider=next;
    this._cancelLoad(true);
    if(this._part){
      this._returnToScore(this._part);
      this._part.offer=this._ctx.currentTime+.51;
    }
  }
  _eligible(part){
    return this._provider&&this._music&&this._part===part&&(part.id==='menu'||
      this._chapter?.song===part.song&&part.mood==='explore'&&!(part.id==='isles'&&part.song.zone===3));
  }
  _setBeat(part,at){
    if(part.song.weather)part.next=at;
    else part.epoch=at-part.index*part.song.pulse;
  }
  _returnToScore(part){
    this._cancelLoad();
    part.ready=null;
    const record=part.record;
    if(!record)return;
    const now=this._ctx.currentTime;
    part.record=null;
    volume(record.gain,0,now,.29);
    record.src.stop(now+.31);
    volume(part.orchestra,1,now,.36);
    this._setBeat(part,now+.07);
    part.offer=now+4.5;
  }
  _cue(part,at){
    const c=this._ctx,t=c.currentTime,data=part.ready;
    part.ready=null;
    const src=c.createBufferSource(),level=gain(c,part.mix,0);
    try{
      src.buffer=data.buffer;src.connect(level);
      src.onended=()=>{
        if(part.record?.src===src)part.record=null;
        src.disconnect();level.disconnect();src.onended=null;
      };
      src.start(at);
    }catch{
      src.disconnect();level.disconnect();src.onended=null;part.offer=t+15;return;
    }
    const end=at+data.buffer.duration,ramp=Math.min(.34,data.buffer.duration*.22);
    this._serials.set(data.key,data.serial+1);
    part.record={src,gain:level};
    // Finish the live phrase. No silent synthesizer continues under the PCM.
    // Its next full bar is anchored to the tail of the recording.
    volume(part.orchestra,0,t,at-t+.067);
    level.gain.setValueAtTime(0,at);
    level.gain.linearRampToValueAtTime(1,at+.117);
    level.gain.setValueAtTime(1,end-ramp);
    level.gain.linearRampToValueAtTime(0,end);
    part.orchestra.gain.setValueAtTime(0,end-ramp);
    part.orchestra.gain.linearRampToValueAtTime(1,end);
    this._setBeat(part,end-ramp*.49);
    part.offer=end+part.song.pulse*39;
  }
  _recordingTick(part,now){
    if(!this._eligible(part)||part.record||this._asleep||now<part.offer)return;
    if(part.ready){
      const at=part.next??part.epoch+part.index*part.song.pulse;
      if(part.index>0&&part.index%32===0&&at<=now+.39&&at>=now-.026){
        this._cue(part,Math.max(now+.01,at));
      }
      return;
    }
    // A stalled decoder should not block the next destination indefinitely.
    // Expire jobs on this clock, without background watchdog timers.
    if(this._loading){
      if(now<this._decodeUntil)return;
      this._cancelLoad(true);
      part.offer=now+9;return;
    }
    const ctx=this._ctx,id=part.id,zone=part.song.zone??0;
    const key=id+'/'+zone,serial=this._serials.get(key)||0,provider=this._provider;
    const controller=typeof AbortController==='function'?new AbortController():null;
    this._request=controller;
    const current=()=>!controller?.signal.aborted&&this._provider===provider&&this._ctx===ctx&&this._eligible(part);
    // Single-flight decode. A late completion from a different room cannot
    // install a source on the new desk or steal its next album slot.
    this._decodeUntil=now+24;
    const task=Promise.resolve().then(()=>this._loading===task&&current()?provider({id,zone,mood:'explore',ctx,serial,signal:controller?.signal}):null)
      .catch(()=>null).then(buffer=>{
        if(this._loading!==task)return;
        this._loading=null;this._request=null;
        if(!current())return;
        if(buffer?.duration>=1&&buffer.duration<=120&&buffer.numberOfChannels<=2&&typeof buffer.getChannelData==='function'){
          part.ready={buffer,key,serial};
        }else{
          part.offer=ctx.currentTime+23;
          this._serials.set(key,serial+1);
        }
      });
    this._loading=task;
  }
  _connect(c){
    this._ctx=c;this._studioBus=null;
    const main=gain(c,c.destination,MIX_HEADROOM*this._gameVolume);
    this._main=main;
    this._musicGain=gain(c,main,this._music&&!this._studioOpen?(this._call?.24:1):0);
    this._effectsGain=gain(c,main,this._sfx?(this._call?.55:1):0);
    this._external=gain(c,this._musicGain,this._externalGame()?1:0);
    this._bus=Object.freeze({ctx:c,out:this._external,effects:this._effectsGain});
    const bank=tables;
    this._bank=bank;
    this._effects=new Voices(c,this._effectsGain,bank,false);
    c.onstatechange=()=>{
      if(this._ctx!==c)return;
      if(c.state==='running')this._sync();
      else this._clearTimer();
    };
  }
  _externalGame(){return this._id==='beat'||this._id==='rift'||this._id==='conquest'||this._id==='blade'||this._id==='ice';}
  unlock(){
    if(this._asleep)return;
    if(!this._ctx||this._ctx.state==='closed'){
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Audio)return;
      try{
        this._clearTimer();this._part=null;this._air=null;this._cancelLoad(true);this._last.clear();
        this._connect(new Audio({latencyHint:'interactive'}));
      }catch{
        this._ctx=null;this._bus=null;return;
      }
    }
    this.resume();
  }
  _clearTimer(){
    if(this._timer!==null){clearInterval(this._timer);this._timer=null;}
  }
  _retire(fade=.123,keepClock=false){
    if(!keepClock)this._clearTimer();
    this._cancelLoad();
    const part=this._part;
    if(!part)return;
    if(part.song?.weather||suites[part.id])this._bookmarks.set(part.song,Math.ceil(part.index/8)*8);
    this._part=null;
    const t=this._ctx.currentTime;
    part.ready=null;
    if(part.record){part.record.src.stop(t+fade+.003);part.record=null;}
    volume(part.mix,0,t,fade);
    part.voices.stop(t+fade+.005);
  }
  _sequence(){
    const c=this._ctx,chapter=this._chapter,song=chapter?.song||themes[this._id];
    const mix=gain(c,this._musicGain,.001);
    volume(mix,1,c.currentTime,chapter?.73:.19);
    const orchestra=gain(c,mix,1);
    this._part={song,id:this._id,mix,orchestra,voices:new Voices(c,orchestra,this._bank,true),
      index:0,epoch:c.currentTime+.094,offer:c.currentTime+.92,record:null,ready:null};
    this._part.index=this._bookmarks.get(song)||0;
    if(chapter){
      this._part.mood=chapter.mood;this._part.q=song.pulse;
      this._part.next=this._part.epoch;
    }else if(suites[this._id]){
      this._part.epoch-=this._part.index*song.pulse;
      this._part.suite={song:suites[this._id],q:song.pulse,voices:this._part.voices};
    }
  }
  _schedule(until){
    if(this._studioOpen)return;
    if(this._air)this._air.schedule(until);
    if(this._chapter&&this._part){
      const now=this._ctx.currentTime;
      // A short dwell avoids starting a new arrangement every time a player
      // glides back and forth across a region boundary.
      if(this._part.song!==this._chapter.song&&now>=this._changeAt){
        this._retire(.79,true);this._sequence();
      }
      if(this._provider)this._recordingTick(this._part,now);
      scheduleStory(this._part,now,until);
      return;
    }
    const part=this._part;
    if(!part)return;
    if(this._provider)this._recordingTick(part,this._ctx.currentTime);
    const {song,id,voices,epoch}=part,q=song.pulse,now=this._ctx.currentTime;
    // Recover from WebView throttling without bursting a backlog. Every beat
    // is derived from the original audio-clock epoch, so JS timer drift is harmless.
    part.index=Math.max(part.index,Math.ceil((now-.035-epoch)/q));
    while(epoch+q*part.index<until){
      const j=part.index++;
      const t=Math.max(now,epoch+q*j);
      if(j>=256&&part.suite){
        part.suite.mood='explore';
        storyPulse(part.suite,j-256,t);
      }else pulse(id,song,voices,j,t);
    }
  }
  _sync(){
    const c=this._ctx;
    if(!c||this._asleep||this._studioOpen||c.state!=='running')return;
    if(this._music&&!this._part&&(this._chapter||Object.hasOwn(themes,this._id)))this._sequence();
    if(this._sfx&&!this._air){
      if(this._chapter&&this._id!=='rift'){
        this._air=new IslandAir(c,this._effectsGain,this._bank,this._id==='isles'?this._mode:this._chapter);
      }else if(this._drive&&this._drive.state!=='idle')this._air=new Motor(c,this._effectsGain,this._drive);
    }
    if(!this._part&&!this._air){this._clearTimer();return;}
    // The first chord is prepared off the interaction stack on the next
    // look-ahead tick. Short input feedback goes straight to play().
    if(this._timer===null)this._timer=setInterval(()=>this._schedule(c.currentTime+.174),64);
  }
  duck(on){
    this._call=on;
    if(this._ctx){
      volume(this._musicGain,this._music&&!this._studioOpen?(on?.24:1):0,this._ctx.currentTime,.08);
      volume(this._effectsGain,this._sfx?(on?.55:1):0,this._ctx.currentTime,.06)
    }
  }
  set(musicBool,sfxBool){
    const music=!!musicBool,sfx=!!sfxBool;
    if(music===this._music&&sfx===this._sfx)return;
    this._music=music;this._sfx=sfx;
    const c=this._ctx;if(!c||c.state==='closed')return;
    volume(this._musicGain,music&&!this._studioOpen?(this._call?.24:1):0,c.currentTime,.026);
    volume(this._effectsGain,sfx?(this._call?.55:1):0,c.currentTime,.016);
    if(!music)this._retire(.029);
    if(!sfx){
      this._effects.stop(c.currentTime+.017);
      if(this._air){this._air.stop(.019);this._air=null;}
    }
    this._sync();
  }
  environment(mode){
    if(this._id==='drift'){
      if(typeof mode!=='string'||mode===this._drive?.label)return;
      const hint=driveHint(mode);
      if(!hint)return;
      this._drive=hint;
      if(hint.state==='idle'){
        if(this._air){this._air.stop(.15);this._air=null;this._sync();}
      }else if(this._air)this._air.change(hint);
      else if(this._sfx)this._sync();
      return;
    }
    if(this._chapter){
      if(typeof mode!=='string'||mode===this._chapter.label)return;
      const next=readChapter(this._id,mode,this._chapter);
      if(!next)return;
      const old=this._chapter;
      this._chapter=next;
      if(old.song===next.song&&old.mood===next.mood)return;
      if(this._part){
        if(next.song===this._part.song){
          this._part.mood=next.mood;
          if(next.mood!=='explore')this._returnToScore(this._part);
        }
        else if(next.song!==old.song)this._changeAt=this._ctx.currentTime+(this._part.index?.26:0);
      }
      if(this._id==='isles')this._mode=islandModes[next.song.zone];
      if(this._air)this._air.change(this._id==='isles'?this._mode:next);
      return;
    }
  }
  scene(id){
    if(typeof id!=='string')return;
    if(!Object.hasOwn(themes,id)&&!Object.hasOwn(journeys,id)&&id!=='beat'&&id!=='rift'&&id!=='conquest'&&id!=='blade'&&id!=='ice')id='silent';
    if(id===this._id)return;
    const retiringOutput=this._externalGame();
    this._id=id;this._drive=null;this._mode='ocean';
    this._chapter=Object.hasOwn(journeys,id)?readChapter(id,id+':0'):null;
    this._changeAt=0;
    const c=this._ctx;if(!c||c.state==='closed')return;
    this._retire(id==='silent'?.047:.129);
    this._last.clear();this._reward=-9;this._chain=0;
    this._effects.stop(c.currentTime+.042,true);
    if(this._air){this._air.stop(id==='silent'?.048:.24);this._air=null;}
    if(retiringOutput){
      // The previous game's already-scheduled notes may last several beats.
      // Never raise their gain again, even if the next round starts at once.
      volume(this._external,0,c.currentTime,.02);
      this._external=gain(c,this._musicGain,0);
      this._bus=Object.freeze({ctx:c,out:this._external,effects:this._effectsGain});
    }
    if(this._externalGame())volume(this._external,1,c.currentTime,.02);
    this._sync();
  }
  play(name){
    const c=this._ctx;
    if(!this._sfx||this._asleep||!c||c.state==='closed'||typeof name!=='string')return;
    const named=Object.hasOwn(intervals,name);
    if(!named&&!/^note[0-7]$/.test(name))return;
    const t=c.currentTime,previous=this._last.get(name)??-10;
    if(t-previous<(named?intervals[name]:.023))return;
    const important=name==='win'||name==='lose'||name==='start';
    if(this._effects.active.size>34&&!important)return;
    this._last.set(name,t);
    if(this._part&&important){
      const mix=this._part.mix;
      volume(mix,.39,t,.05);
      mix.gain.linearRampToValueAtTime(1,t+1.47);
    }else if(this._part&&this._chapter&&(this._id==='isles'||this._chapter.mood==='quiet')&&/^note[0-7]$/.test(name)){
      // Make call-and-response puzzle notes intelligible over the arrangement.
      const mix=this._part.mix;
      volume(mix,.41,t,.021);
      mix.gain.setValueAtTime(.41,t+.39);
      mix.gain.linearRampToValueAtTime(1,t+.93);
    }
    const reward=name==='coin'||name==='good';
    if(reward){
      this._chain=t-this._reward<1.46?(this._chain+1)%5:0;
      this._reward=t;
    }
    const repeated=t-previous<.198;
    const busy=Math.max(0,this._effects.active.size-6);
    const trim=important?1:Math.max(.43,(repeated?.73:1)/(1+busy*.043));
    effect(this._effects,name,t+.001,this._id,this._count++,this._chapter?.song,this._chain,trim);
  }
  suspend(){
    if(this._asleep)return;
    this._asleep=true;
    const c=this._ctx;
    if(!c||c.state==='closed')return;
    // AudioContext time freezes on suspend. Keep the phrase and its scheduled
    // notes in place so a quick app switch doesn't restart the score.
    this._clearTimer();this._effects.stop(c.currentTime+.012);this._last.clear();
    if(c.suspend){
      const pending=c.suspend();
      caught(pending?.then?.(()=>{if(!this._asleep&&this._ctx===c)this.resume();}));
    }
  }
  resume(){
    this._asleep=false;
    const c=this._ctx;
    if(!c||c.state==='closed')return;
    if(c.state!=='running'&&c.resume)caught(c.resume());
    this._sync();
  }
}
