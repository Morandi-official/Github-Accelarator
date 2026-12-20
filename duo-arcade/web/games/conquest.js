import {bot,step,view,create,save,restore,saveLabel,input} from './conquest/rules.js';
import {touch,draw,dispose,back} from './conquest/screen.js';
export default {
 id:'conquest',name:'城邦争霸',tagline:'两位领主各领一军，沿古道攻城略地',genre:'策略',coop:true,landscape:true,adaptive:true,accent:'#ffbd59',
 duration:'三线战役 · 24 关',
 rules:[
  '各自选阵营和首发兵种，允许同阵营。房主选择战场和难度，双方确认后出征。每条战役线有 8 关，可从任一关开局。',
  '点击敌城发兵，占领所有据点获胜。两军同时攻城可破盾。攻下城镇、城堡或法师塔，收入和防线会随之扩大。',
  '个人金币招募新兵，点己方据点设为出兵点。编队可单独指挥一类部队，升阶强化本兵种。法术作用于军旗目标。宝箱奖励双方，战后各选一道敕令。',
  '敌军会回防和反攻。失去全部城池后有 15 秒反夺，单关限时 7 分 30 秒。进度保存到本关开头。原作 Takeover · IriySoft。'
 ],
 hint:'点敌城下令，双军合围破盾。点己方城市设为兵营。',
 create,step,view,bot,save,restore,saveLabel,input,draw,touch,dispose,back
}
