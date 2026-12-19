// Shared, finger-sized controls and the illustrated field notebook.
import {TAU} from './world.js';
import {star,txt,rect,disk,line,poly,grad,glow,ink,pcolors} from './paint.js';
import {drawVillager,drawFoe} from './cast.js';
import {drawPost,drawInkWhale} from './post.js';
import {drawHero} from './heroes.js';
import {envelope} from './setpieces.js';
const {PI,sin,cos}=Math;
export const dark='#173446',navy='#153345',gold='#ffda80',cream='#fff8df',sepia='#855d39',ocher='#ad7944',green='#1b7971',blue='#346f93',red='#bb5542';
export const inside=(e,x,y,w,h)=>x<=e.x&&e.x<=x+w&&y<=e.y&&e.y<=y+h;
export function panel(g,title=''){
 g.fillStyle='#0d243b85';g.fillRect(0,0,1280,720);
 rect(g,98,53,1084,634,36,'#0d243898');
 rect(g,98,44,1084,634,37,'#ae7746','#563f3f',3.6);
 rect(g,98,37,1084,634,37,grad(g,37,634,'#fff9dd','#f8edca','#efdbac'),'#fffde1',4.5);
 rect(g,110,50,1060,609,29,null,'#c1a777',1.6);
 for(const x of [132,1148]){
   poly(g,[x-7,60,x,54,x+7,60,x,66],'#dfa65b');disk(g,x,60,2,cream);
 }
 if(title){star(g,162,100,17,'#e4993e');txt(g,title,194,100,32,ink,'left')}
 disk(g,1133,94,28,navy,cream,2);
 line(g,1123,84,1143,104,cream,4);line(g,1123,104,1143,84,cream,4);
}
export function button(g,label,x,y,w,active=true,color='#157d80',h=56){
 const c=active?color:'#92958e';
 rect(g,x,y+4,w,h,18,'#715c45');rect(g,x,y,w,h,18,c);
 rect(g,x+4,y+4,w-8,h-8,15,null,'#fff7df38',1.5);
 txt(g,label,x+w/2,y+h/2,23,cream,'center',740,null,w-18);
}
export function lines(g,str,x,y,width,size=22,color=ink,dy=34,weight=600){
 g.font=weight+' '+size+'px system-ui,sans-serif';
 let row='',rows=[];
 for(const ch of str){
   if(ch==='\n'||(g.measureText(row+ch).width>width&&row)){
     if(/[，、！。？’”」]/.test(ch)){rows.push(row+ch);row=''}
     else{rows.push(row);row=ch==='\n'?'':ch}
   }else row+=ch;
 }
 if(row)rows.push(row);
 for(let j=0;j<rows.length;j++)txt(g,rows[j],x,y+j*dy,size,color,'left',weight,null,width+5);
 return rows.length*dy;
}
export function postmark(g,x,y,r,c,letter){
 g.save();g.translate(x,y);g.rotate(-.18);
 disk(g,0,0,r,null,c,3.2);disk(g,0,0,r*.82,null,c,1.8);
 for(let j=0;j<16;j++){const a=j*TAU/16;disk(g,cos(a)*r*.91,sin(a)*r*.91,1.5,c)}
 txt(g,letter,0,0,r*.91,c);
 g.restore();
}
export function portrait(g,x,y,r,art,t,accent=green){
 g.save();g.translate(x,y);
 disk(g,0,5,r+5,'#3d302c42');disk(g,0,0,r+5,'#e9b065','#825a3f',2.4);
 disk(g,0,0,r,grad(g,-r,r*2,'#142745',accent),cream,3);
 g.beginPath();g.arc(0,0,r-1,0,TAU);g.clip();
 glow(g,0,-r*.14,r*1.2,'#ffe5988a');
 for(let j=0;j<20;j++){
   const a=TAU*j/20+t*.07;
   poly(g,[13*cos(a),13*sin(a),r*cos(a-.056),r*sin(a-.056),r*cos(a+.056),r*sin(a+.056)],'#fff7d11b');
   if(j%3===0)star(g,.78*r*cos(a+.12),.78*r*sin(a+.12),r*.056,cream);
 }
 const hero=art==='hero0'||art==='hero1',villager=['keeper','sage','sailor','smith'].includes(art);
 const height=hero?120:villager?88:art==='ink'?202:['tide','guardian','ember'].includes(art)?172:art==='courier'?70:art==='postbox'?98:66;
 const scale=r*(hero?2.67:villager?1.99:1.67)/height;
 const pose={t,move:0,attack:0,hurt:0,dx:.03,dy:1,jog:0,phase:3};
 g.translate(0,-r*.78+height*scale);g.scale(scale,scale);
 if(hero)drawHero(g,Number(art==='hero1'),pose);
 else if(villager)drawVillager(g,art,pose);
 else if(art==='ink')drawInkWhale(g,pose);
 else if(['tide','guardian','ember'].includes(art))drawFoe(g,art,pose);
 else if(art)drawPost(g,art,t,3);
 else envelope(g,0,-34,2);
 g.restore();
}
export function darkPage(g,x,y,w,h){
 rect(g,x,y+4,w,h,25,'#96734e');
 rect(g,x,y,w,h,25,grad(g,y,h,'#1d4658','#1d384c','#152b42'),'#fffde1',2.6);
 rect(g,x+9,y+9,w-18,h-18,19,null,'#bcdfd84b',1.4);
}
export function role(g,x,y,h,active=true){
 const c=pcolors[h];
 disk(g,x,y,14,c,active?cream:'#7d7860',2);
 if(h===0)star(g,x,y,10,navy);
 else poly(g,[x,y-9,x+7,y,x,y+9,x-7,y],navy);
}
