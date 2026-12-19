// Small fallbacks for older Android System WebViews.
if(!Object.hasOwn)Object.hasOwn=(o,p)=>Object.prototype.hasOwnProperty.call(o,p);
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value(i){return this[i<0?i+this.length:i]}});
if(!window.structuredClone)window.structuredClone=value=>JSON.parse(JSON.stringify(value));
if(!CanvasRenderingContext2D.prototype.roundRect){
 CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,v=0){
   if(!Array.isArray(v))v=[v];
   if(w<0){x+=w;w=-w}if(h<0){y+=h;h=-h}
   let [a,b=a,c=a,d=b]=v.map(z=>Math.min(w/2,h/2,Math.max(0,+z||0)));
   this.moveTo(x+a,y);this.arcTo(x+w,y,x+w,y+h,b);this.arcTo(x+w,y+h,x,y+h,c);
   this.arcTo(x,y+h,x,y,d);this.arcTo(x,y,x+w,y,a);this.closePath();this.moveTo(x,y)
 };
}
export const now=()=>performance.now();
export const native=window.Duo||null;
export const id=k=>document.getElementById(k);
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function read(k,fallback=null){try{return JSON.parse(localStorage.getItem('duo_'+k))??fallback}catch{return fallback}}
export function store(k,v){try{if(v==null)localStorage.removeItem('duo_'+k);else localStorage.setItem('duo_'+k,JSON.stringify(v));return true}catch{return false}}
export function key(){return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(n=>n.toString(16).padStart(2,'0')).join('')}
const glyphs={
 lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3',
 headphones:'M3 15v-3a9 9 0 0 1 18 0v3M3 14q0-2 2-2h2v9H5q-2 0-2-2zM21 14q0-2-2-2h-2v9h2q2 0 2-2z',
 prev:'M6 4v16M19 5 9 12l10 7Z',
 next:'M18 4v16M5 5l10 7-10 7Z',
 pause:'M6 4h3v16H6zM15 4h3v16h-3z',
 loop:'M3 10V9q0-3 3-3h14l-3-3m3 3-3 3M21 14v1q0 3-3 3H4l3 3m-3-3 3-3',
 repeat:'M3 10V9q0-3 3-3h14l-3-3m3 3-3 3M21 14v1q0 3-3 3H4l3 3m-3-3 3-3M11 11l1-1v4',
 shuffle:'M3 18h2C12 18 12 6 18 6h3l-3-3m3 3-3 3M3 6h2q3 0 4 3m6 6q1 3 4 3h2l-3-3m3 3-3 3',
 queue:'M3 5h18M3 11h7M3 17h7M15 11v8l6-4Z',
 plus:'M12 5v14M5 12h14',x:'M5 5l14 14M19 5 5 19',back:'M20 12H4l7-7M4 12l7 7',
 right:'m9 6 6 6-6 6',arrow:'M4 12h16l-7-7m7 7-7 7',
 join:'M14 3h4q3 0 3 3v12q0 3-3 3h-4m-5-4 5-5-5-5m5 5H2',
 save:'M5 5v16l7-4 7 4V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2Z',
 heart:'M12 21C10 19 2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-8 11-10 13Z',
 star:'m12 2 3 6.5 7 1-5.1 5 .95 7.1L12 18.2l-5.9 3.4 1-7.1L2 9.5l7-1Z',
 time:'M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 play:'M6 5q0-2 2-1l12 7q1.8 1 0 2L8 20q-2 1-2-1Z',
 flip:'M16 5h4v4M20 5l-5 5m-10 9h4m-4 0v-4m0 4 5-5M5 9V5h4m6 14h4v-4',
 signal:'M3 20v-3m5.7 3v-7m5.6 7V9M20 20V4',
 dots:'M5 12h.02m7 0h.02m7 0h.02',
 copy:'M11 8h8q2 0 2 2v9q0 2-2 2h-8q-2 0-2-2v-9q0-2 2-2ZM5 16q-2 0-2-2V5q0-2 2-2h8q2 0 2 2',
 people:'M9 13a4.5 4.5 0 1 0 0-9 4.5 4.5 0 1 0 0 9Zm-7 7a7 6 0 0 1 14 0m.5-15a4 4 0 0 1 0 7.4M19 15q3 1 3 5',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 16l2-6 6-2-2 6Z',
 game:'M7 5h10c3 0 4 2 5 9 .7 6-2.7 6.8-5 3l-1-1H8l-1 1c-2.3 3.8-5.7 3-5-3C3 7 4 5 7 5ZM5 10.9h5M7.5 8.5v5M15.5 12h.1m2-2.5h.1',
 me:'M12 12a5 5 0 1 0 0-10 5 5 0 1 0 0 10Zm-9 9a9 7 0 0 1 18 0',
 bag:'M5 21h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2Zm3-15a4 4 0 0 1 8 0M9 14h6',
 cup:'M7 3h10v6a5 5 0 0 1-10 0V3Zm5 11v6m-5 1h10M7 5H2q0 6 5 6m10-6h5q0 6-5 6',
 help:'M9 9q0-3 3-3t3 3q0 1.6-2 2.8-1 .7-1 1.7m0 3.3h.03M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 chat:'M5 4h14q3 0 3 3v8q0 3-3 3H9l-6 4v-4q-1-1-1-3V7q0-3 3-3Zm2 7h.1m4.9 0h.1m4.9 0h.1',
 sound:'M3 9h4l6-5v16l-6-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
 mute:'M3 9h4l6-5v16l-6-5H3Zm14-1 5 8m0-8-5 8',
 settings:'M3 6h4m4 0h10M3 18h10m4 0h4M9 4a2 2 0 1 1 0 4 2 2 0 1 1 0-4ZM15 16a2 2 0 1 1 0 4 2 2 0 1 1 0-4Z',
 check:'M4 12l5 5L20 6',
 leave:'M11 4H5q-2 0-2 2v12q0 2 2 2h6m5-13 5 5-5 5m4-5H9',
 edit:'m4 15 11-11q2-2 4 0l1 1q2 2 0 4L9 20l-6 1Zm9-9 5 5',
 redo:'M4 12a8 8 0 1 0 2-5.5L3 10m0-6v6h6',
 swords:'M4 17 18 3h3v3L7 20m-4-6 7 7m8-4-4-4m-5-4L3 3v4l4 4m10 10 4-4m-1 4-6-6',
 crown:'m3 7 5 5 4-8 4 8 5-5-2 11H5Zm3 14h12',
 pad:'M7 7V5h10v14H7V7Zm4 9h2',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7Z'
};
export function icon(type,size=21,filled=false){
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(['dots','signal'].includes(type)?3:1.95)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[type]+'"/></svg>'
}
export const logo='<svg viewBox="0 0 48 40" width="40" height="35" aria-hidden="true"><g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M14 6h20q8 0 11 22c1 9-7 11-13 1l-1-1H17l-1 1C10 39 2 37 3 28Q6 6 14 6" fill="#e9edff" stroke="#e9edff" stroke-width="2"/><path d="M10 17h10m-5-5v10" stroke="#5141cd" stroke-width="4.1"/><path d="M31 15c-3-6-10 0 1 7 11-7 4-13 0-7z" fill="#ff8862" stroke="#ff8862" stroke-width="1.8"/></g></svg>';
