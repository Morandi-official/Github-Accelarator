import {ranks,trees,rewardXP,goals} from './original.js';
export const valid=(k,n)=>Number.isInteger(k)&&k>=0&&k<n;
export const book=n=>Math.floor(n/8);
export const factions=['西境公国','猩红部落','冰谷教团','亡灵帝国'];
export const missions='兵临城下 浩劫 闪电突袭 意外的对手 西港风暴 远古宿敌 混战 帝国万岁 尚未结束 复仇 向东进军 腹背受敌 分而治之 富饶的北方 黑暗秘密 重生 世界尽头 帝国的终结 是敌是友 新的瘟疫 光明与魔法 致命一击 合围 最终决战'.split(' ');
export const grades=['未通关','铜章','银章','金章'];
export const titles=[
 ['领主教堂','公爵领地','召集十字军','城镇公会','狂热者教团','机械研究室','英雄史诗','骑士比武','皇家军团'],
 ['嗜血圣殿','宣战令','与兽交谈','三日劫掠','古墓突袭','毒药研究','黑暗教义','恐怖机械','掘开古墓'],
 ['神秘冰霜','独立宣言','技工公会','叛军','魔法图书馆','解放军','魔法学院','驯服巨龙','巨型工程']
];
export const descriptions=[
 ['解锁神圣战旗','战旗持续时间 +#%'],['解锁基础部队','初始金币 +#'],['解锁领主审判','领主审判伤害 +#%'],['步兵晋升剑士','要塞生命 +#%'],['僧侣晋升狂热者','终极法术冷却 −#%'],['弓箭手晋升强弩手','弓兵和攻城伤害 +#%'],['解锁英雄战旗','初始士气 +#%'],['骑士晋升圣殿骑士','冲锋伤害 +#%'],['步兵晋升皇家军团','步兵生命 +#%'],
 ['解锁嗜血战旗','对要塞伤害 +#%'],['解锁基础部队','部队移速 +#%'],['解锁召唤石虫','额外召唤 # 条石虫'],['骑兵晋升劫掠骑兵','占领要塞获得 # 金'],['步兵晋升长生军','长生军每队 +# 人'],['射手晋升蛇牙射手','毒素伤害 +#'],['解锁破土重生','每损失一队终极充能 +#%'],['解锁剧毒投石车','攻城器械移速 +#%'],['骑兵晋升远古铁骑','长生军和远古铁骑费用 −#%'],
 ['解锁寒冰爆裂','冻结时间 +# 秒'],['解锁基础部队','矿井与方尖碑造价 −#%'],['射手晋升枪械傀儡','机械部队双倍伤害概率 #％'],['步兵晋升重矛手','步兵有 #％ 概率冻结敌人'],['解锁寒霜附魔','法术消耗 −#%'],['解锁解放战旗','小队经验 +#%'],['祭司晋升大法师','魔法塔金、魔法和人口 +#'],['骑兵晋升龙枪骑士','骑兵生命 +#%'],['射手晋升巨型机甲','巨型机甲每秒恢复 #％ 生命']
];
export function describe(f,k,l){
 return descriptions[f*9+k][l===1?0:1].replace('#',Math.abs(trees[f][k][l][1]))
}
export const badges='西境之勇 南方之怒 北境自由 神圣之王 伟大可汗 先知 神圣正义 草原律法 教团庇护 我来我见我征服 安居乐业 工匠之国 魔法王国 全民动员 旌旗招展 坚定信仰 我的宝贝 猛攻 史诗之战 国库充盈 浩荡大军 易手之间'.split(' ');
export const details=['通关西境战役','通关部落战役','通关冰谷战役','西境全金章','部落全金章','冰谷全金章','西境九项敕令均加点','部落九项敕令均加点','冰谷九项敕令均加点','首次获得金章','同时拥有十座农场','同时拥有十座矿井','同时拥有十座方尖碑','单关招募十队','单关插下五面战旗','单关施放五次终极法术','打开一个宝箱','单关消灭三十队','单关十次进入英雄状态','单关获得一万金币','同时指挥二十队','单关占领十次要塞'];
export const rank=x=>ranks.filter(n=>n<=x).length;
export const blank=()=>[1,1,0,0,0,0,0,0,0];
export const spent=a=>a.reduce((t,v)=>t+v,-2);
export const available=(history,b)=>b===0||history.best[1]>0||history.access[0]>=2;
export function completed(h,b){let n=0;while(n<8&&h.best[b*8+n])n++;return n}
export function unlocked(h,n){return valid(n,24)&&available(h,book(n))&&n%8<=Math.max(h.access[book(n)],completed(h,book(n)))}
export const profile=()=>({
 access:[0,0,0],best:Array(24).fill(0),xp:[0,0,0],record:[0,0,0].map(()=>[0,1].map(()=>[0,1,2].map(blank))),
 medals:[0,1].map(()=>goals.map(()=>0))
});
export const xp=s=>s.h.xp[book(s.n)];
export const ink=(s,i)=>s.h.record[book(s.n)][i][s.p[i].f];
export const free=(s,i)=>3*(rank(xp(s))-1)-spent(ink(s,i));
export const medalTime=t=>t===0?0:t<2400?3:t<4200?2:1;
export function badge(s,i,k,n){
 const a=s.h.medals[i];a[k]=Math.max(a[k],Math.min(n,goals[k]))
}
export function canBuy(s,i,k){
 const f=s.p[i].f,a=ink(s,i),tree=trees[f][k];
 return tree&&spent(a)>=tree[0]&&free(s,i)>0&&a[k]<tree.length-1
}
export function buy(s,i,k){
 if(valid(k,9)&&canBuy(s,i,k)){
  const a=ink(s,i);a[k]++;badge(s,i,6+s.p[i].f,a.filter((v,j)=>v>+(j<2)).length)
 }
}
export function bonuses(f,points){
 const b=Array(44).fill(0);
 points.forEach((v,k)=>{
  for(let t=1;t<=v;t++){
   const [id,n]=trees[f][k][t];b[id]=Math.max(b[id],n);
   if(n<0)b[id]=n
  }
 });
 return b
}
export function victory(s){
 const c=book(s.n),t=Math.max(1,s.t),h=s.h;
 s.grade=medalTime(t);s.before=xp(s);s.reward=rewardXP[s.n%8];
 h.xp[c]=Math.min(ranks[ranks.length-1],xp(s)+s.reward);
 h.best[s.n]=Math.min(h.best[s.n]||Infinity,t);
 for(let i=0;i<2;i++){
  badge(s,i,c,completed(h,c));badge(s,i,3+c,h.best.slice(8*c,8*c+8).filter(t=>medalTime(t)===3).length);
  badge(s,i,9,s.grade===3?1:0)
 }
}
const array=(a,n,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
export function checked(h){
 return h&&array(h.access,3,v=>valid(v,8))&&array(h.xp,3,v=>valid(v,43001))&&array(h.best,24,v=>valid(v,1e7))
 &&array(h.medals,2,row=>array(row,22,(v,k)=>valid(v,goals[k]+1)))
 &&array(h.record,3,(chapter,c)=>array(chapter,2,row=>array(row,3,(a,f)=>{
   if(!array(a,9,(v,k)=>valid(v,trees[f][k].length)&&v>=+(k<2)))return false;
   let used=0;
   for(let k=0;k<9;k++){
    const n=a[k]-Number(k<2);if(n&&used<trees[f][k][0])return false;used+=n
   }
   return used<=3*(rank(h.xp[c])-1)
 })))
}
