import {bot,step,view,create,input} from './flash/state.js';
import {draw,touch,dispose} from './flash/screen.js';
export default {
 id:'blade',name:'双刃战士',tagline:'两位勇士背靠背，闯过神话世界的十二道险关',genre:'动作',coop:true,landscape:true,adaptive:true,flash:true,accent:'#f5b450',
 duration:'原版 · 12 关',
 rules:[
  '片头后自动加入。若停在菜单，房主点「开始游戏」，两人依次点攻击加入，再由房主点右下角「开始游戏」。在地图上点亮起的关卡即可开战。',
  '房主控制一号，搭档控制二号。左侧摇杆沿街道前后移动，靠近敌人连续点攻击，跳起后也能出招。',
  '能量蓄满后按必杀，等同于同时按下跳跃和攻击。遇到对白点攻击继续，清场后往右走。',
  '原版三大区域共 12 关。联机时请房主保持前台，建议使用稳定的无线网络。'
 ],
 hint:'房主选关，左手移动，右手连击、跳跃和必杀。',
 create,step,view,bot,input,dispose,
 draw:(c,s,fx)=>draw('blade',c,s,fx),
 touch:(s,e,fx)=>touch('blade',s,e,fx)
}
