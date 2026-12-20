import {read,store} from '../platform.js';
// These are local playback levels. Neither is applied to the outgoing microphone
// or to the host's pre-fader copy of the Flash soundtrack.
const initial={game:65,call:100};
const levels={...initial};
for(const key of Object.keys(levels)){
 const n=read('level-'+key);
 if(Number.isInteger(n)&&n>=0&&n<=100)levels[key]=n
}
export const volume=kind=>levels[kind]/100;
export function volumeSliders(){
 return '<div class="duo-faders">'+['game','call'].map(k=>{
  const name=k==='game'?'游戏音量':'通话音量';
  return '<label><span>'+name+'</span><input aria-label="'+name+'" type="range" min="0" max="100" step="1" data-level="'+k+'" value="'+levels[k]+'"><output>'+levels[k]+'%</output></label>'
 }).join('')+'</div>'
}
export function listenLevels(onChange){
 document.addEventListener('input',e=>{
  const k=e.target?.dataset?.level;
  if(k!=='game'&&k!=='call')return;
  const v=Math.round(e.target.valueAsNumber);
  if(!Number.isFinite(v)||v<0||v>100)return;
  levels[k]=v;store('level-'+k,v);
  for(const input of document.querySelectorAll('input[data-level="'+k+'"]')){
   if(input!==e.target)input.value=v;
   input.nextElementSibling.textContent=v+'%'
  }
  onChange(k,volume(k))
 })
}
