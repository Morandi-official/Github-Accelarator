import {create,input,step,view} from './tanks/rules.js'
import {bot} from './tanks/bot.js'
import {touch,pulse,draw} from './tanks/client.js'
export default {
 id:'tanks',name:'坦克对战',tagline:'跨越三张战场，用弹射和伏击取胜',genre:'对战',coop:false,
 duration:'约 3 分钟',accent:'#55d9b6',
 rules:['各选一张地图，共打三场，每场 54 秒。累计击破更多者胜，平分比对敌伤害。',
  '左手拖动移动。按住右键自动瞄准开火，拖动可手动瞄准。钢墙反弹，木箱两炮打碎。',
  '碾过弹药箱自动装填三发特殊弹，中央维修站恢复两格护甲。换场补满护甲。',
  '开盾能反弹炮弹，布雷能伏击对手。地雷闪红后生效，炮弹也能引爆。'],
 hint:'左手移动，右手按住开火，拖动预览弹道',
 create,input,step,view,bot,touch,pulse,draw
}
