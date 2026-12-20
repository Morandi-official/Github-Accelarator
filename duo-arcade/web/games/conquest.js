import {bot,step,view,create,save,restore,saveLabel,input} from './conquest/rules.js';
import {touch,draw,dispose,back} from './conquest/screen.js';
export default {
 id:'conquest',name:'城邦争霸',tagline:'两位领主各领一军，沿古道攻城略地',genre:'策略',coop:true,landscape:true,adaptive:true,accent:'#ffbd59',
 duration:'三线战役 · 24 关',
 rules:[
  '先完成西境公国的前两关，解锁猩红部落和冰谷教团战役。房主选关，两人可各自选择阵营和王座厅敕令。',
  '双方就绪后，点己方据点招募。城镇招步兵和弓兵，城堡还可招骑兵和攻城部队，魔法塔可招步兵和法师。',
  '点敌城、道路或宝箱指挥全军。可在军队中选择小队，也能直接拖动小队下令。点己方城池后选驻守，点空地建设。法术选好后点战场施放。',
  '占领全部敌方据点获胜，失去全部据点战败。四分钟内获金章，七分钟内获银章。每升一级各得三点敕令点数，进度保存至关卡起点。'
 ],
 hint:'先在据点招兵，再点敌城进军。点空地可建农场。',
 create,step,view,bot,save,restore,saveLabel,input,draw,touch,dispose,back
}
