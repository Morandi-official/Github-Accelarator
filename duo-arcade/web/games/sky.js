// 星海双翼 · six skies, two pilots, one light convoy.
import {create,input,step,view,bot,restore,save,saveLabel,BOSS,WORLD,clamp} from './sky/flight.js'
import {touch,pulse} from './sky/stick.js'
import {scenery} from './sky/worlds.js'
import {interpolate,actors} from './sky/aircraft.js'
import {label,star} from './sky/brush.js'
import {workshop,wings,plaque,gauges,controls,bondGauge,syncEvents,effects} from './sky/panel.js'

function draw(g,snapshot,fx){
  syncEvents(snapshot,fx);
  const s=interpolate(snapshot,fx),m=fx.mem;
  m.environment='sky:'+s.stage+':'+(s.draft||s.mode===2?'quiet':s.boss?'boss':'explore');
  const t=s.t*.01+(s.draft?0:clamp(fx.age||0,0,.075));
  if(!m.detail||m.tier!==fx.quality){
    const scale=g.getTransform?.();
    m.tier=fx.quality;
    const detail=fx.quality==='high'?1.5:fx.quality==='low'?1:
      scale&&Math.hypot(scale.a,scale.b)>1.1?1.25:1;
    if(m.detail!==detail){m.detail=detail;m.sprites={};}
  }
  g.lineCap=g.lineJoin='round';
  scenery(g,s,m,fx.reduceMotion?t*.15:t);
  if(s.draft){
    workshop(g,s,fx,fx.reduceMotion?0:fx.now);return;
  }
  g.save();
  if(m.shake&&!fx.reduceMotion){
    const z=fx.now-m.shake.at;
    if(z<.22){
      const k=m.shake.size*(1-z/.22);
      g.translate(Math.cos(z*73)*k,Math.sin(z*116)*k);
    }
  }
  actors(g,s,fx,t);
  effects(g,s,fx);
  g.restore();
  gauges(g,s,fx);
  if(s.mode===2){
    const finale=s.stage===WORLD.length-1;
    const text=finale?'星海重明':'击破 '+BOSS[s.stage];
    const caption=finale?'星门重新开启，双翼凯旋':'即将进入 · '+WORLD[s.stage+1];
    wings(g,640,310,5.4,'#ffce6e','#6a3647');
    plaque(g,449,260,382,102,19,'#152445f2','#ffe49b',3.6);
    label(g,text,640,311,42,'#fff2bb','center',850);
    label(g,caption,640,398,29,'#fff8e2','center',750,'#172648');
    for(let j=0;j<12;j++)star(g,448+j*35,447,j%2?10:13,j<s.feathers?'#ffe590':'#273253',5,.54,'#fff7c8',1.9);
    label(g,'双翼星羽   '+s.feathers+' / 12',640,489,24,'#ffec9d','center',800,'#152143');
    return;
  }
  controls(g,s,fx,t);
  bondGauge(g,s,fx,t);
}

export default {
  id:'sky',name:'星海双翼',tagline:'穿过六重天空，双机合击飞空巨兽',genre:'飞行',coop:true,landscape:true,
  duration:'9–14 分钟',accent:'#58e3ff',
  rules:[
    '左摇杆飞行，战机自动开火。击败六地巨兽即可凯旋，两机同时坠落则失败。',
    '曙隼发射追踪弹，潮鳐展开护翼。闪避冲出预警区，各自穿过同色光环可修复并增强火力。',
    '靠近队友加速充能，满能后先后点合击。靠近坠落的队友或消耗满能量可救援。',
    '十一轮强化，单件可叠三阶。装配成对模块触发联动，关卡开头和首领战前可续玩。'
  ],
  hint:'左手飞行，右手放技能。闪避红线，穿过同色光环',
  create,input,step,view,bot,touch,pulse,draw,save,restore,saveLabel
}
