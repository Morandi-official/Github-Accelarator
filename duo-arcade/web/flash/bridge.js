// A local child frame owns one Ruffle instance. No microphone, screen capture,
// external pages, or script calls from the SWF are permitted.
'use strict';
(()=>{
 const config={backgroundExecutionMode:'none',autoplay:'on',unmuteOverlay:'hidden',allowScriptAccess:false,allowNetworking:'internal',openUrlMode:'deny',
  showSwfDownload:false,splashScreen:false,contextMenu:'off',logLevel:'error',letterbox:'on',scale:'showAll',polyfills:false};
 window.RufflePlayer={config};
 // Some movies try to load a promotion after entering the first stage.
 // Do not start a request for anything outside the packaged directory.
 const root=new URL('./',location.href).href,request=window.fetch.bind(window);
 window.fetch=(resource,options)=>{
  const target=new URL(resource?.url||resource,location.href);
  if(!target.href.startsWith(root))return Promise.reject(new TypeError('External movie disabled'));
  return request(resource,options)
 };
 // Avoid rendering a pixel-art movie at 3-4x resolution and reading it back
 // at that resolution. Keep WebGL color after present for the video encoder.
 try{Object.defineProperty(window,'devicePixelRatio',{value:1})}catch{}
 const context=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(type,opts){
  return context.call(this,type,/webgl/.test(type)?{...opts,preserveDrawingBuffer:true}:opts)
 };
 const connect=AudioNode.prototype.connect;
 let level=1,audio,output,graph,tap,muted=false,halt=false,player,api,canvas,game,ready=false;
 let sample=null;
 AudioNode.prototype.connect=function(dest,...rest){
  if(dest instanceof AudioDestinationNode&&this!==output&&this!==tap){
   if(!graph){
    audio=dest.context;graph=audio.createGain();output=audio.createGain();
    output.gain.value=muted?0:level;
    connect.call(graph,output);connect.call(output,dest);
    // Split the original mix before applying local mute. ScriptProcessor is
    // used for compatibility with Android WebViews without AudioWorklet.
    if(sample&&audio.createScriptProcessor){
     tap=audio.createScriptProcessor(1024,1,1);
     tap.onaudioprocess=e=>{
      if(!sample||halt)return;
      sample(e.inputBuffer.getChannelData(0),audio.sampleRate)
     };
     connect.call(graph,tap);connect.call(tap,dest)
    }
   }
   connect.call(this,graph,...rest);return
  }
  return connect.call(this,dest,...rest)
 };
 function container(){return player?.shadowRoot?.querySelector('#container')||player}
 function surface(){return canvas||=player?.shadowRoot?.querySelector('canvas')}
 function wake(){if(audio?.state==='suspended'&&!halt)audio.resume().catch(()=>{})}
 // A physical tap can be shorter than one 30 Hz game tick. Queue each
 // transition and keep both edges visible to a game polling held keys.
 const arrows=[['ArrowUp',38],['ArrowDown',40],['ArrowLeft',37],['ArrowRight',39]];
 const wasd=[['KeyW',87],['KeyS',83],['KeyA',65],['KeyD',68]];
 const table=[],held=new Map(),pending=new Map(),edges=new Map();
 function send(k,on){
  const [code,keyCode]=table[k>>3][k&7]||[];if(!code||!player)return;
  const target=container();
  if(!target)return;
  const key=code.startsWith('Key')?code[3].toLowerCase():({Space:' ',Comma:',',Period:'.'}[code]||code);
  target.focus({preventScroll:true});
  target.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{bubbles:true,composed:true,cancelable:true,key,code,keyCode,which:keyCode,charCode:0}));
  held.set(k,on);edges.set(k,performance.now())
 }
 function drain(k){
  const q=pending.get(k);if(!q||!q.length)return;
  const left=(held.get(k)?65:36)-(performance.now()-(edges.get(k)??-1000));
  if(left>1){setTimeout(()=>{if(pending.get(k)===q)drain(k)},left);return}
  send(k,q.shift());if(q.length)drain(k)
 }
 // Ice has a single direction. Blade can combine vertical and horizontal
 // but an opposite direction must replace the old one in the same event.
 // Give short taps a sample even if key down/up arrive in one network burst.
 const steer=Array.from({length:4},()=>({key:-1,timer:0}));
 function direction(side,axis,dirs,cancel){
  const stick=steer[side*2+axis],old=stick.key;
  const next=dirs?side*8+31-Math.clz32(dirs&-dirs):-1;
  if(next===old){
   if(stick.timer){clearTimeout(stick.timer);stick.timer=0}
   return
  }
  if(old!==-1){
   const left=(game==='ice'?36:65)-(performance.now()-edges.get(old));
   if(next===-1&&!cancel&&left>0){
    if(!stick.timer)stick.timer=setTimeout(()=>{
     stick.timer=0;stick.key=-1;send(old,false)
    },left);
    return
   }
   clearTimeout(stick.timer);stick.timer=0;
   send(old,false)
  }
  stick.key=next;
  if(next!==-1)send(next,true)
 }
 function pad(side,bits,cancel=false){
  if(!ready||halt||!table[side])return;
  if(game==='ice')direction(side,0,bits&15,cancel);
  else{
   direction(side,0,bits&3,cancel);
   direction(side,1,bits&12,cancel)
  }
  for(let j=4;j<7;j++){
   if(!table[side]?.[j])continue;
   const k=side*8+j,on=!!(bits&(1<<j));
   let q=pending.get(k);if(!q){q=[];pending.set(k,q)}
   const prev=q.length?q[q.length-1]:!!held.get(k);
   if(prev===on)continue;
   if(q.length>3)q.length=1;
   q.push(on);if(q.length===1)drain(k)
  }
 }
 function clear(){
  for(const stick of steer){clearTimeout(stick.timer);stick.timer=0;stick.key=-1}
  pending.clear();
  for(const [k,on] of held)if(on)send(k,false);
  edges.clear()
 }
 function cursor(type,x,y){
  const screen=surface();if(!screen||!ready)return;
  const rect=screen.getBoundingClientRect(),down=type==='pointerdown';
  const opts={bubbles:true,composed:true,cancelable:true,view:window,pointerType:'mouse',pointerId:1,isPrimary:true,
   button:0,buttons:down?1:0,clientX:rect.left+x*rect.width/550,clientY:rect.top+y*rect.height/(game==='ice'?550:400)};
  screen.dispatchEvent(new PointerEvent(type,opts))
 }
 let click=0;
 function tapAt(x,y){
  if(!ready||halt)return;
  wake();const n=++click;cursor('pointermove',x,y);
  setTimeout(()=>{if(click!==n||halt)return;cursor('pointerdown',x,y);
   setTimeout(()=>{cursor('pointerup',x,y)},90)
  },64)
 }
 async function load(id,sink){
  if(player||!['blade','ice'].includes(id))throw Error('Unexpected movie');
  game=id;sample=sink;
  table.push(id==='blade'?[...arrows,['Comma',188],['Period',190],['Space',32]]:[...arrows,['Space',32],null,['KeyP',80]]);
  table.push(id==='blade'?[...wasd,['KeyG',71],['KeyH',72]]:[...wasd,['KeyF',70]]);
  player=window.RufflePlayer.newest().createPlayer();
  document.body.appendChild(player);api=player.ruffle();
  await api.load({url:id+'.swf',...config,preferredRenderer:id==='ice'?'wgpu-webgl':'canvas'});
  ready=true;
  if(halt)api.suspend();
  return !!surface()
 }
 function freeze(stop){
  if(halt===stop)return;
  halt=stop;
  if(!ready)return;
  if(stop){clear();api.suspend()}else{api.resume();wake()}
 }
 function volume(amount){level=amount;mute(muted)}
 function mute(on){
  muted=on;if(output)output.gain.value=muted?0:level
 }
 function end(){
  sample=null;clear();halt=true;ready=false;
  if(tap)tap.onaudioprocess=null;
  try{api?.suspend();player?.remove()}catch{}
  if(audio?.state!=='closed')audio?.close().catch(()=>{});
  canvas=api=player=null
 }
 window.duoMovie={load,pad,tap:tapAt,surface,wake,freeze,mute,volume,clear,end};
})();
