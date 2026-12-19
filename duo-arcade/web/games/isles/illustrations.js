// Chapter paintings are downloaded on demand. Arrival is never a prerequisite
// for playing. Keep the interactive, illustrated letter as the offline fallback.
import {BOOKS,CHAPTERS,SPEAKERS,ART} from './story.js';
import {rect,txt,line,grad,star,glow} from './paint.js';
import {inside,button,portrait,panel,postmark,lines,cream,sepia,navy,gold} from './paper.js';
const images=new Map();
export function warmArt(book){
 if(!Number.isInteger(book)||book<0||book>=BOOKS.length||typeof Image==='undefined')return;
 if(!images.has(book)){
   const img=new Image();
   img.decoding='async';img.src='art/isles/'+book+'.webp';images.set(book,img);
 }
 const image=images.get(book);
 return image.complete&&image.naturalWidth?image:null;
}
function painting(g,img,x,y,w,h,r=12){
 g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();
 // Preserve the whole painting for near-matching source aspect ratios.
 const f=Math.max(w/img.naturalWidth,h/img.naturalHeight),dw=img.naturalWidth*f,dh=img.naturalHeight*f;
 g.drawImage(img,x+(w-dw)*.5,y+(h-dh)*.5,dw,dh);
 g.restore();rect(g,x,y,w,h,r,null,'#fffbeb',3.4);
}
export function chapter(g,o,fx,mode='desk'){
 const {now:t,mem:m}=fx,b=BOOKS[o.book],img=warmArt(o.book);
 const picked=mode==='log'?m.album===o.book:m.album===o.book+10;
 if(!img&&mode==='desk')return false;
 panel(g,b.name);
 if(picked&&img){
   rect(g,107,45,1066,617,27,'#122a3d');
   painting(g,img,185,69,910,510,14);
   postmark(g,178,613,26,gold,b.crest);
   txt(g,b.name,218,613,25,cream,'left');
   txt(g,'轻触画面返回',1087,613,22,gold,'right');
   return true;
 }
 const c=b.color;
 txt(g,b.short+'   /   第 1 节',1068,99,22,sepia,'right');
 rect(g,135,142,620,465,20,'#845b3c71');
 rect(g,135,138,620,465,20,grad(g,138,466,'#35566a','#132d41'),cream,2.4);
 if(img)painting(g,img,151,154,588,329,12);
 else portrait(g,442,310,145,ART[o.voice],t,c);
 txt(g,b.quote,169,526,22,cream,'left',630,null,556);
 txt(g,img?'点插画放大':'航行手记',169,570,20,gold,'left');
 for(let k=0;k<5;k++)star(g,580+k*33,569,o.book===k?15:9,o.book===k?gold:'#97a9af');
 portrait(g,826,207,42,ART[o.voice],t,c);
 txt(g,SPEAKERS[o.voice],897,184,20,c,'left');
 txt(g,o.name,896,225,27,navy,'left',800,null,241);
 line(g,788,269,1124,269,'#c7a96d',1.8);
 lines(g,o.text,791,312,325,24,navy,36,620);
 button(g,mode==='log'?'返回手记':mode==='keepsake'?'继续探索':'收好这页',793,532,329,true,c,65);
 txt(g,'可在手记的「信件回顾」中重读',954,632,19,sepia);
 return true;
}
export function zoomPage(o,e,fx,mode='desk'){
 const m=fx.mem,id=o.book+(mode==='log'?0:10);
 if(m.album===id){m.album=null;return true}
 if(o.type==='read'&&o.page===0&&inside(e,138,149,608,445)&&warmArt(o.book)){
   m.album=id;fx.sound('select');return true;
 }
 return false;
}
export function gallery(g,s,fx){
 const o=CHAPTERS[fx.mem.cover][0];
 chapter(g,o,fx,'log');
}
export function galleryInput(e,fx){
 const m=fx.mem;
 if(zoomPage(CHAPTERS[m.cover][0],e,fx,'log'))return;
 if(inside(e,783,510,361,107))m.cover=null;
}
