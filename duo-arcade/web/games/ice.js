import {bot,step,view,create,input} from './flash/state.js';
import {draw,touch,dispose} from './flash/screen.js';
export default {
 id:'ice',name:'坏蛋冰淇淋',tagline:'一起造冰封路，在怪物追击下收齐水果',genre:'益智',coop:true,landscape:true,adaptive:true,flash:true,accent:'#83e6ff',
 duration:'原版 · 40 关',
 rules:[
  '片头后会自动选择双人。也可由房主点 CLICK TO LICK → PLAY → 2 PLAYERS。单人练习选左边 1 PLAYER。',
  '左列为房主，右列为搭档。点选不同口味，房主也可以代选。房主点关卡数字进入，遇到教学时点右下箭头继续。',
  '左手滑动选择四个方向。右手按造冰键，前方已有冰墙时会击碎一整排。用冰墙分隔怪物，给队友留出通道。',
  '在时间耗尽前收齐每批水果，注意躲避敌人。房主保持前台，建议使用稳定的无线网络和新版系统 WebView。'
 ],
 hint:'各选一种口味，房主选关。造冰挡怪，破冰找水果。',
 create,step,view,bot,input,dispose,
 draw:(c,s,fx)=>draw('ice',c,s,fx),
 touch:(s,e,fx)=>touch('ice',s,e,fx)
}
