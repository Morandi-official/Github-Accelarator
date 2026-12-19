import {STICK,BUTTONS,clamp,distance,round} from './flight.js'
export const CARD=[103,469,835];
function direction(m,x,y) {
  const stick=m.stick;
  const dx=x-stick.cx,dy=y-stick.cy,d=distance(dx,dy);
  const scale=clamp((d-8)/57,0,1)/Math.max(d,1);
  stick.x=round(100*dx*scale);stick.y=round(100*dy*scale);
  return {type:'move',x:stick.x,y:stick.y};
}
export function pulse(s,fx) {
  const a=fx.mem.stick;
  if(!a || s.draft || s.result || s.mode===2)return;
  return {type:'move',x:a.x,y:a.y};
}
export function touch(s,e,fx) {
  const m=fx.mem,i=fx.seat;
  if(!s || s.result)return;
  if(e.type==='up'||e.type==='cancel') {
    if(m.stick && e.id===m.stick.id){
      m.stick=null;m.release=fx.now;m.sent=null;
      return {type:'move',x:0,y:0};
    }
    return;
  }
  const {x,y}=e;
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  if(s.draft) {
    m.stick=null;
    if(e.type!=='down'||s.draft.choice[i]>=0||y<142||y>545)return;
    const slot=CARD.findIndex(cx=>x>=cx && x<cx+342);
    if(slot>=0) {
      m.selected={id:s.draft.id,slot,at:fx.now};fx.sound('select');fx.buzz(14);
      return {type:'take',id:s.draft.id,slot};
    }
    return;
  }
  if(s.mode===2)return;
  if(e.type==='down') {
    for(let k=0;k<3;k++) {
      const [cx,cy,r]=BUTTONS[k];
      if(distance(cx-x,cy-y)>r+17)continue;
      m.pressed={k,at:fx.now};
      if(k===2 && s.energy<100) {
        m.tip={text:'靠近队友或拾取星晶，充满后合击',end:fx.now+2};fx.sound('tick');return;
      }
      if(k!==2 && !s.p[i].h) {
        m.tip={text:'向队友移动，靠近后可修复',end:fx.now+2};return;
      }
      if(k===0 && s.p[i].cd || k===1 && s.p[i].d){fx.sound('tick');return;}
      m.tip=null;fx.sound('tap');fx.buzz(9);
      m.action={k,at:fx.now};
      if(k===1){
        const d=m.stick,u=d?distance(d.x,d.y):0;
        const start=m.pred?.stage===s.stage&&m.pred.mode===s.mode?m.pred:s.p[i];
        m.evade={at:fx.now,x:start.x,y:start.y,stage:s.stage,mode:s.mode,
          dx:u>22?d.x/u:0,dy:u>22?d.y/u:(start.y>333?-1:1),walk:0,wx:0,wy:0};
        return {type:'skill',k,x:round(100*m.evade.dx),y:round(100*m.evade.dy)};
      }
      return {type:'skill',k};
    }
    if(x<637 && y>85 && !m.stick) {
      const fixed=distance(x-STICK[0],y-STICK[1])<115;
      m.stick={id:e.id,cx:fixed?STICK[0]:clamp(x,77,590),cy:fixed?STICK[1]:clamp(y,128,647)};
      m.sent=fx.now;
      return direction(m,x,y);
    }
  } else if(e.type==='move' && m.stick?.id===e.id){
    const old={x:m.stick.x,y:m.stick.y},a=direction(m,x,y);
    if(distance(a.x-old.x,a.y-old.y)>48)m.sent=fx.now;
    if(a.x!==old.x||a.y!==old.y)return a;
  }
}
