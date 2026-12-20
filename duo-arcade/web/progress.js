import {read,store} from './platform.js';
const data=read('life',{xp:0,history:[],games:{},recent:[],badges:[]});
const level=x=>Math.floor((Math.sqrt(9+x*.1)-3)/2)+1;
const xpAt=l=>40*(l-1)*(l+2);
export const life=()=>({...data,level:level(data.xp),need:xpAt(level(data.xp)+1),base:xpAt(level(data.xp))});
export const badges=[
 ['初次相逢','在线完成第一局','people',d=>d.online>=1],
 ['合拍搭档','在线合作通关三次','heart',d=>d.coop>=3],
 ['游乐达人','体验六款不同游戏','game',d=>Object.keys(d.games).length>=6],
 ['旗开得胜','首次在线对战获胜','cup',d=>d.duels>=1],
 ['掌间星海','完成五款不同的合作游戏','star',d=>Object.values(d.games).filter(g=>g.team>0).length>=5],
 ['远方来信','通关一部长篇冒险','compass',d=>['rift','lantern','isles','conquest'].some(k=>d.games[k]?.team>0)],
 ['常胜拍档','在线赢下十场合作挑战','crown',d=>d.coop>=10],
 ['星光满载','收获 2000 颗星光','bolt',d=>d.xp>=2000]
];
// First-completion rewards are cosmetics only. They never affect matches.
const masks=[
 ['浪花水手','在线完成一局',d=>d.online>0],
 ['星星队长','累计获得 160 颗星光',d=>d.xp>=160],
 ['林间骑士','赢得一场在线对战',d=>d.duels>0],
 ['金羽乐手','赢得一次节奏合奏',d=>d.games.beat?.wins>0],
 ['柴犬主厨','在协作送餐完成营业并一起收工',d=>d.games.kitchen?.wins>0],
 ['月影蝶','携手穿越镜界双旅终点',d=>d.games.rift?.wins>0],
 ['灯丸','完成灯影物语八章',d=>d.games.lantern?.wins>0],
 ['蓝湾信使','完成浮光群岛主线',d=>d.games.isles?.wins>0],
 ['青空飞龙','赢得一次星海双翼',d=>d.games.sky?.wins>0],
 ['晨曦狮王','赢得一次双人守塔',d=>d.games.bastion?.wins>0],
 ['谜语法师','双人推箱和连线解谜各胜一次',d=>d.games.crates?.wins>0&&d.games.links?.wins>0],
 ['花冠兔','集齐八枚旅程徽章',d=>d.badges.length>=badges.length]
]
export const trophies=()=>masks.map(([name,hint,test],j)=>({id:8+j,name,hint,open:!!test(data)}))
export function record(game,room,practice,ticks=0){
 const {seat,code,round}=room,summary=room.outcome;
 if(!summary)return null;
 const ref=(practice?'solo-':'net-')+code+'-'+round+'-'+game.id;
 if(data.recent.includes(ref))return data.last?.ref===ref?data.last:null;
 const won=summary.winner===seat||summary.winner==='both',draw=summary.winner==='draw';
 const before=trophies();
 const score=summary.score?.[seat]||0;
 const extra=Math.min(280,Math.floor(Math.max(0,ticks)/1800)*4);
 let xp=extra+(practice?12:28)+(won?22:draw?8:0);
 const slot=data.games[game.id]||{count:0,wins:0,best:null,team:0};
 const best=slot.best!=null&&score>slot.best;
 if(best)xp+=8;
 if(!slot.count)xp+=12;
 const old=level(data.xp);
 slot.count++;if(won){slot.wins++;if(game.coop)slot.team++}
 slot.best=slot.best===null?score:Math.max(slot.best,score);data.games[game.id]=slot;
 if(!practice){
   data.online=(data.online||0)+1;
   if(won){let k=game.coop?'coop':'duels';data[k]=(data[k]||0)+1}
 }
 data.xp+=xp;
 let medals=[];
 badges.forEach((a,j)=>{if(!data.badges.includes(j)&&a[3](data)){data.badges.push(j);medals.push(j)}});
 data.recent=[ref,...data.recent].slice(0,32);
 data.history=[{id:game.id,score,won,draw,practice,date:Date.now()},...data.history].slice(0,17);
 const unlocked=trophies().filter((q,j)=>q.open&&!before[j].open).map(q=>q.id);
 data.last={ref,xp,extra,unlocked,newLevel:level(data.xp)>old?level(data.xp):null,medals,best};
 store('life',data);return data.last;
}
