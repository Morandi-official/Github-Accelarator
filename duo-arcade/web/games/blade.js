import {bot,step,view,create,input} from './flash/state.js';
import {draw,touch,dispose} from './flash/screen.js';
export default {
 id:'blade',name:'双刃战士',tagline:'两位勇士背靠背，闯过神话世界的十二道险关',genre:'动作',coop:true,landscape:true,adaptive:true,flash:true,accent:'#f5b450',
 duration:'原版 · 12 关',
 rules:[
  '片头后自动加入。若停在菜单，房主点「开始游戏」，两人依次点攻击加入，再由房主点右下角「开始游戏」。在地图上点亮起的关卡即可开战。',
  '房主是一号，搭档是二号。左手在左侧按住滑动，摇杆跟着手指走。右手点攻击或跳跃，可在「按键布局」里移动按键。',
  '蓄满能量按必杀。遇到对白点攻击继续。靠近雕像点攻击抱起，再点一次把它扔向迈达斯。',
  '三叉戟适合对准直刺。剑和斧能打到略微错开的敌人，重锤更宽，狮头锤最宽。朝着敌人挥击，刀尖差一点也有机会命中。',
  '被点成金像或石化后，按住左侧反复左右拨动，或交替点攻击、跳跃。每次有效换向都会保留进度，尽快挣脱以减少掉血。',
  '手机操作使用默认键位。若曾在原作里改过键位，请在原作设置里重置双方按键。'
 ],
 hint:'左手滑动移动，变成金像或石像时左右拨动挣脱。',
 create,step,view,bot,input,dispose,
 draw:(c,s,fx)=>draw('blade',c,s,fx),
 touch:(s,e,fx)=>touch('blade',s,e,fx)
}
