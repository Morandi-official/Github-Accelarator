// 星海双声部 · Six original arrangements. Lead symbols are scale degrees
// on the eighth-note grid. A dot leaves space for the other player.
const major=[0,2,4,5,7,9,11],dorian=[0,2,3,5,7,9,10],sky=[0,2,4,6,7,9,11];
function song(title,style,bpm,key,scale,level,voices,chords,...lines){
  return {title,style,bpm,key,scale,level,voices,chords:Array.from(chords,k=>Number(k)-1),lines:lines.join(' ').split(' ')};
}
export const songs=[
  song('风过花町','春日小调',84,62,major,0,['harp','wood'],'14651451164124516325465116452451',
    '3...5... 6...4... 3...8... 7...5... 3...1... 4...6... 2...5... 1.......',
    '3.5.8... 6...3.8. 6.4...1. 5...3... 4.6.9... 8...6.4. 5.2...7. 8.......',
    '8...6.3. 5.3.7... 6...4.2. 5.2...5. 6.4.8... a...8.6. 5.7.2... 3...1...',
    '5.3.8... 6.3.8.6. 4...6.8. 5.7.9... 6.4.2... 4.6.8.6. 5...7.2. 8.......'),
  song('蔚蓝来信','深海摇篮曲',92,57,dorian,0,['pearl','felt'],'17411475146745111347567147314651',
    '5...3... 4...7... 6...4... 3....... 1...5... 6...8... 7...4... 5.......',
    '3...5.8. 6.4...6. 3.6.8... 7...4.2. 6.4...8. 5...2... 3.5.8... 1.......',
    '8...5.3. 7.5.3... 6..48... 7...4.2. 5.7.9... 8..63... 4...2.7. 8...5...',
    '6.4.8.6. 7...4.2. 3..57... 8.5.3... 6.4.8... 6..83.6. 5.2.7... 1.......'),
  song('星际邮差','星铃流行',102,60,sky,1,['bell','round'],'15642345136526456351624515634251',
    '3...58.. 7.5...2. 6...3.8. 4...6... 2.4.6... 5...3.7. 8.6...4. 5.......',
    '5.3.58.. 7..53.7. 6.3.86.. 5...7.9. 4.2.46.. 3..68.6. 4.8.64.. 5.......',
    '8..63.6. 7.35..7. 9.5.72.. 8..53.1. 6.38..6. 4.6.92.. 8.64..6. 5..27.9.',
    '8.53.58. 9..57.9. 6.83.68. 7.5.37.. 8..64.8. 6.42.46. 5.7.9.5. 8.......'),
  song('云端列车','日落爵士',109,58,major,1,['reed','wood'],'14156251143564251642535134162551',
    '1.3.5... 6..48... 5.3...1. 2...5.7. 3.6.8... 4..29... 7.5...2. 3...1...',
    '5..38.5. 4.6.8.6. 7.5..37. 9..57.2. 3.6.86.. 8.6..41. 2.49..4. 5...2.5.',
    '8..53.5. 6.38.6.. 8.6.48.. 9..62.4. 5.2..79. a.75..3. 2..57.9. 8...3.5.',
    '7.35.7a. 8..46.8. 5.3.185. 6.38.6.. 9..64.2. 7.52..7. 5.29.75. 3.1...1.'),
  song('萤灯小巷','花火祭鼓',118,59,dorian,2,['flute','lute'],'14711475143764511457136741751471',
    '1.35..8. 6.4.8... 7..42.7. 3...1.5. 8.5.3.1. 4.68..4. 2..47.2. 5...2...',
    '1.35.8.. 6..48.6. 7.53.57. 4.2..47. 8.63.68. 6..48.6. 9.5.72.. 3.1...5.',
    '8.53.58. 6..48.64 5.29..7. 4.27.4.. 3.51.35. 7.53.57. 8.6.386. 7..42.7.',
    '8.64.86. 35.8.5.3 7.4.27.4 5.29.7.. 8.53.51. 46.8.6.4 7.42.74. 3.1...1.'),
  song('极光飞行','冰原电子',126,61,[0,2,3,5,7,8,10],2,['pulse','round'],'16371475167345614613724513761451',
    '5.31.5.. 6...38.6 7.53..7. 4...2.7. 8..53.1. 4.68..4. 7.4.27.. 5...2.5.',
    '8.53.58. 6.38..6. 7.42.74. 5..37.a. 6.48..6. 9.57.25. 6.38.6.. 5.31..5.',
    '6.48.6.4 3.68..63 5.31.58. 7.5.37.a 9.72.74. 6.42.96. 8..46.81 5.29.57.',
    '8.53.58. 7.35.a75 4.27.47. 8.63.86. 5.31.58. 6.48.64. 5.27.97. 8.5.1...')
];
// The lower player has a separate written rhythm. Each pair of patterns is a
// call and answer. Bright attacks shared by both instruments earn a duet.
const bassRhythms=[
  ['1...5...','..1...5.','1...5...','1...8...'],
  ['1...5.3.','1.5...8.','1.3.5...','1...5.8.'],
  ['1.5.3.5.','1..58.5.','1.35..8.','1.5.8..5'],
  ['1.53.58.','1..58.35','1.3.58.5','15.3.5.8']
];
export const RUN_IN=4;
export const lengthOf=song=>(RUN_IN+128)*60/song.bpm+.71;
export function chart(id) {
  const index=id%songs.length,song=songs[index];
  const beat=60/song.bpm,half=beat/2;
  const pitch=n=>song.key+12*Math.floor(n/7)+song.scale[(n%7+7)%7];
  const tracks=[[],[]],backing=[];
  const variant=Math.floor(id/songs.length),count=RUN_IN*2;
  let together=0,holds=0;
  for(let bar=0;bar<32;bar++){
    const p=bar>>3,pos=bar%8,root=song.chords[bar],base=bar*8+count;
    const density=song.level===0?(p?1:0):Math.min(song.level+p-1,song.level+1,3);
    const pattern=bassRhythms[Math.max(0,density)][(pos+p+index)%4];
    const lines=[song.lines[bar],bar===31?'1...8...':pattern];
    for(let i=0;i<2;i++){
      const line=lines[i],track=tracks[i];
      let before=0;
      for(let j=0;j<8;j++){
        if(line[j]==='.')continue;
        const slot=base+j;
        let next=j+1;
        while(next<8&&line[next]==='.')next++;
        const steps=next-j;
        const degree=parseInt(line[j],16)-1+(i?root-7:0);
        // Never repeat a lane for consecutive eighths. Longer phrases can
        // reverse the pattern, like a hand change on a keyboard.
        let lane=(before+pos+i+(variant>>1)+(p>=2&&pos%3===1?1:0)+(variant&1&&pos%4===2?1:0))&1;
        const previous=track[track.length-1];
        if(previous&&slot-previous.slot===1)lane=1-previous.lane;
        const sync=lines[1-i][j]!=='.';
        if(sync&&!i)together++;
        let sustain=0;
        if(steps>=3&&bar>1&&(bar===31||(pos+p+i)%3===0)){
          sustain=half*(Math.min(steps,5)-1.18);holds++;
        }
        const dur=Math.max(sustain+.035,Math.min(beat*1.61,steps*half*1.12));
        track.push({t:slot*half,slot,lane,pitch:pitch(degree),dur,sync,sustain,instrument:song.voices[i]});
        before++;
      }
    }
    const t=base*half;
    const notes=[pitch(root-7),pitch(root-5),pitch(root-3),pitch(root)];
    backing.push({t,type:'pad',notes,dur:beat*4.26});
    const rhythm=[
      ['04','6','15','37'],['05','36','13','57'],['04','26','1357','1357'],
      ['05','26','1357','1367'],['035','26','1247','157'],['0246','26','1357','1357']
    ][index];
    for(let k=0;k<8;k++){
      const time=t+k*half;
      if(rhythm[0].includes(k))backing.push({t:time,type:'kick',deep:index===4});
      if(rhythm[1].includes(k))backing.push({t:time,type:index===0?'stick':'rim'});
      if(rhythm[2].includes(k)||p===3&&index>3)backing.push({t:time,type:'hat',v:(k%2?.71:.43)*(song.level===0?.65:1)});
      if(rhythm[3].includes(k)&&(p||k!==7)){
        const arp=[2,4,7,4,2,7,9,4][(k+bar%2)%8];
        backing.push({t:time,type:'drop',pitch:pitch(root+arp),side:(k+bar)%2});
      }
      if(index===3&&(k===3||k===7)||index===4&&k===6)backing.push({t:time+half*.56,type:'stick'});
      if((p===2||p===3)&&k===4)backing.push({t:time,type:'low',pitch:pitch(root-10)});
    }
  }
  for(let k=0;k<RUN_IN;k++)backing.push({t:k*beat,type:'count'});
  backing.sort((a,b)=>a.t-b.t);
  const possible=tracks[0].length+tracks[1].length+together;
  const target=Math.ceil(possible*[.61,.64,.66][song.level]);
  return {song,tracks,target,backing,beat,end:lengthOf(song),holds,possible};
}

// Tiny, original single-cycle instruments. Every note reuses the same PCM on a
// device, including previews. Faster than rebuilding a wavetable per attack.
const harmonics={
  sine:[1],pad:[1,.121,.043,.036],bass:[1,.38,.12,.049],
  harp:[1,.33,.15,.06,0,.055,.022],wood:[1,.154,.145,0,.044,.067],pearl:[1,.16,.045,.12],
  felt:[1,.228,.064,.035],bell:[1,.32,.108,.024,.067],round:[1,.281,.136,.061,.019],
  reed:[1,.25,.26,.11,.065,.025],flute:[1,.047,.14,.03,.041,.018],
  lute:[1,.421,.27,.046,.162,.061],pulse:[1,.074,.255,.031,.11,.007,.038]
};
const hz=m=>440*2**((m-69)/12);
const banks=new WeakMap();
function wave(ctx,kind){
  let bank=banks.get(ctx);
  if(!bank){bank={};banks.set(ctx,bank);}
  if(bank[kind])return bank[kind];
  const len=kind==='brush'?Math.ceil(ctx.sampleRate*.16):256;
  const buffer=ctx.createBuffer(1,len,ctx.sampleRate);
  const a=buffer.getChannelData(0);
  if(kind==='brush'){
    let u=479;
    for(let j=0;j<len;j++){u=(Math.imul(u,1664525)+1013904223)>>>0;a[j]=u/2147483648-1;}
  }else{
    const h=harmonics[kind];
    let peak=0;
    for(let j=0;j<len;j++){
      for(let k=0;k<h.length;k++)a[j]+=Math.sin(2*Math.PI*(k+1)*j/len)*h[k];
      peak=Math.max(peak,Math.abs(a[j]));
    }
    for(let j=0;j<len;j++)a[j]/=peak;
  }
  return bank[kind]=buffer;
}
function pan(ctx,dst,p){
  if(!ctx.createStereoPanner)return dst;
  const channel=ctx.createStereoPanner();channel.pan.value=p;channel.connect(dst);
  return channel;
}
function band(a,vol){
  if(!a?.ctx||!a.out||a.ctx.state==='closed')return;
  const c=a.ctx;
  const out=c.createGain();out.gain.value=vol;out.connect(a.out);
  const sides=[pan(c,out,-.29),pan(c,out,.29)];
  return {c,out,sides,bus:a.out};
}
function stop(b){
  if(!b)return;
  const now=b.c.currentTime;
  b.out.gain.cancelScheduledValues(now);
  b.out.gain.setTargetAtTime(.00001,now,.014);
}
function endVoice(){
  this.disconnect();this._eq?.disconnect();this._vol.disconnect();
  this._eq=this._vol=this.onended=null;
}
function play(b,kind,t,f,d,v,side=-1,attack=.004,tail=.05,to=0){
  const {c}=b,src=c.createBufferSource(),g=c.createGain();
  src.buffer=wave(c,kind);
  if(kind==='brush'){
    const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=f;
    src.connect(hp);hp.connect(g);src._eq=hp;
  }else{
    src.loop=true;
    const unit=256/src.buffer.sampleRate;
    src.playbackRate.setValueAtTime(f*unit,t);
    if(to>0)src.playbackRate.exponentialRampToValueAtTime(to*unit,t+.72*d);
    else if((kind==='flute'||kind==='reed')&&d>.31){
      src.playbackRate.setValueAtTime(f*unit*.984,t);
      src.playbackRate.linearRampToValueAtTime(f*unit,t+.044);
      for(let j=0;j<8&&j*.1+.13<d;j++)src.playbackRate.linearRampToValueAtTime(f*unit*(j%2?1.004:.997),t+.13+j*.1);
    }
    src.connect(g);
  }
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(v,t+Math.min(attack,d*.23));
  g.gain.exponentialRampToValueAtTime(Math.max(.00002,v*tail),t+d*.82);
  g.gain.exponentialRampToValueAtTime(.00001,t+d);
  g.connect(side<0?b.out:b.sides[side]);src._vol=g;src.onended=endVoice;
  src.start(t);src.stop(t+d+.008);
}
function backing(b,n,t){
  switch(n.type){
    case 'pad':
      n.notes.forEach((midi,k)=>play(b,'pad',t+.013*k,hz(midi),n.dur,k===3?.013:.029,k%2,.127,.51));
      play(b,'bass',t,hz(n.notes[0]-12),n.dur,.049,-1,.074,.37);break;
    case 'kick':
      play(b,'sine',t,n.deep?118:146,n.deep?.32:.234,.143,-1,.003,.033,n.deep?43:49);
      if(n.deep)play(b,'wood',t,222,.135,.047,0,.004,.13,126);
      break;
    case 'rim':
      play(b,'brush',t,2010,.137,.071,1,.002,.012);
      play(b,'wood',t,247,.134,.051,-1,.003,.014,141);break;
    case 'hat':play(b,'brush',t,6970,.084,n.v*.069,0,.002,.007);break;
    case 'stick':play(b,'wood',t,614,.101,.047,1,.003,.02,328);break;
    case 'low':play(b,'bass',t,hz(n.pitch),.52,.047);break;
    case 'drop':
      play(b,'felt',t,hz(n.pitch),.413,.036,n.side);
      play(b,'sine',t,hz(n.pitch)*2.012,.193,.012,1-n.side);break;
    case 'count':play(b,'wood',t,960,.12,.087,-1,.004,.02,831);break;
  }
}
function lead(b,n,t,i,volume=1){
  const f=hz(n.pitch),d=n.dur,w=n.instrument;
  const wind=w==='reed'||w==='flute',bell=w==='bell'||w==='pearl';
  play(b,w,t,f,d+.19,volume*(wind?.123:.16),i,wind?.02:.004,wind?.48:.087);
  if(i===1)play(b,'sine',t+.003,f*.5,d+.25,volume*.088,i,.012,.095);
  else if(bell)play(b,'sine',t+.078,f*1.003,d+.29,volume*.03,1,.02,.19);
  play(b,'sine',t,f*(bell?2.012:2.002),d*.65,volume*.043,i,.005,.036);
  if(wind)play(b,'brush',t,2300,.101,volume*.026,i,.014,.011);
  else play(b,'sine',t,f*(bell?3.038:3.003),.139,volume*.026,i);
  if(n.sustain)play(b,'pad',t+.031,f*1.002,n.sustain+.22,volume*.068,-1,.098,.83);
}
function getBand(fx){
  const m=fx.mem;
  if(!fx.audio?.ctx||!fx.audio.out)return;
  if(!m.band||m.band.c!==fx.audio.ctx||m.band.bus!==fx.audio.out)m.band=band(fx.audio,.92);
  return m.band;
}
export function perform(fx,n,i,other=false){
  const b=getBand(fx);
  if(b)lead(b,n,b.c.currentTime+.001,i,other?.8:1);
  else fx.sound('note'+(n.pitch%8));
}
export function brush(fx){
  const b=getBand(fx);
  if(b)play(b,'brush',b.c.currentTime,3670,.051,.048);
}
export function release(fx){
  const b=getBand(fx);
  if(!b)return;
  const f=hz(fx.mem.hold.pitch),t=b.c.currentTime;
  play(b,'pearl',t,f*2,.194,.045,0);
  play(b,'sine',t+.045,f*3,.214,.027,1);
}
export function schedule(fx,t){
  const m=fx.mem,track=m.sheet.backing,b=getBand(fx);
  if(!b)return;
  const now=b.c.currentTime;
  const lag=Math.max(0,Math.min(.235,(b.c.outputLatency||0)+(b.c.baseLatency||0)));
  while(m.cursor<track.length&&track[m.cursor].t<t+lag+.165){
    const n=track[m.cursor++];
    if(n.t>=t-.092)backing(b,n,now+Math.max(0,n.t-t-lag));
  }
}
export function stopPreview(fx){
  const m=fx.mem;
  if(m.preview)stop(m.preview.b);
  m.preview=null;
}
export function preview(fx,index){
  stopPreview(fx);
  const b=band(fx.audio,.59);
  if(!b){fx.sound('select');return;}
  const sheet=chart(index);
  // A four-bar excerpt from the second movement.
  const start=sheet.beat*(RUN_IN+32),end=start+sheet.beat*16;
  const excerpt=[];
  for(const [part,track] of [...sheet.tracks,sheet.backing].entries()){
    for(const n of track)if(n.t>=start-.001&&n.t<end-.001)excerpt.push({at:n.t-start,n,part});
  }
  excerpt.sort((a,b)=>a.at-b.at);
  fx.mem.preview={b,excerpt,index,cursor:0,origin:b.c.currentTime+.012,duration:end-start};
  audition(fx);
}
export function audition(fx){
  const a=fx.mem.preview;
  if(!a)return -1;
  const t=a.b.c.currentTime-a.origin;
  while(a.cursor<a.excerpt.length&&a.excerpt[a.cursor].at<t+.16){
    const p=a.excerpt[a.cursor++];
    if(p.at<t-.09)continue;
    const when=a.origin+Math.max(t,p.at);
    if(p.part===2)backing(a.b,p.n,when);
    else lead(a.b,p.n,when,p.part,.85);
  }
  if(t>a.duration){stopPreview(fx);return -1;}
  return a.index;
}
