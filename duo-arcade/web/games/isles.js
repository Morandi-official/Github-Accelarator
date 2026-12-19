import {create,input,step,view,bot,save,restore,saveLabel} from './isles/rules.js';
import {draw,touch,pulse} from './isles/interface.js';
export default {
 id:'isles',name:'浮光群岛',landscape:true,tagline:'踏遍十二座岛，送出第十三封信',genre:'开放世界',coop:true,duration:'长篇冒险',accent:'#47deb2',
 rules:[
   '左手摇杆移动，走入海中自动扬帆。右下角点按互动，长按连续攻击。点底部任务卡回顾故事或切换航路。',
   '跟着金色航标找白翎。分头寻宝，各自操作同色机关。卡住时点提示。遗迹里跟随金线，双人一起站稳光阵。',
   '岚刃近战，星弓远攻。交替命中破盾，躲开红圈，靠近伙伴释放共鸣。遇到封印先按任务提示解除。',
   '海图能标记星灯、传送到营火或同伴身边。集齐三颗海心后解开最后的谜团。进度自动保存。'
 ],hint:'左手移动 · 点按互动 · 任务卡查看航行手记',create,input,step,view,bot,save,restore,saveLabel,draw,touch,pulse
};
