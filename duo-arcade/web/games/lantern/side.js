import {chapter,dist,event} from './lib.js'
import {nearFloor} from './atlas.js'

// Optional errands carry over. Any later field can host a traveller from a
// previous chapter. Each player can track a different lead on their own map.
export const errands=[
 ['画师千里',5,'樱花拓纸','我替客人画好了全家像，压在匣底的樱花拓纸却飞走了。','纸角留有半枚猫爪印。','多谢。给这只猫也添张凳子，就齐了。'],
 ['竹匠弥作',6,'小风车','孙子说要替山谷捉一袋风。风车做好了，你见过那只最小的吗？','风车的尾巴是张乘法表。','算术书上的题，跑得比他还快！'],
 ['船娘澪',1,'白陶杯','出海前说好，谁先看到鲸鱼谁洗杯子。可别让我把杯子弄丢了。','杯底有一只歪歪扭扭的鲸。','看，你先看见了！我说笑的，茶我来泡。'],
 ['实习僧宁真',3,'枫叶书签','师父总说我把经书读反了。劳烦帮我找一片剪成箭头的枫叶。','叶脉间还夹着两粒芝麻。','这样，每晚都知道书读到哪儿了。'],
 ['豆腐贩阿满',4,'半边木模','少了这半边模子，一锅豆腐只能做成半轮月亮。','木模里刻着奔跑的小兔。','拼回去了，今夜的月亮管够！'],
 ['幸婆婆',0,'红线团','过冬前给门口的石狐织了两只耳套。还缺第三只。','线尾拴着一个小铜扣。','第三只是给我家瘸耳朵的狗。你可别笑。'],
 ['学徒舟舟',2,'空星瓶','我想收一颗小星星，刚踮起脚，瓶子就滚远了。','瓶里倒映着几千盏人家的灯。','这一瓶分给全班，每个人都能有一颗。'],
 ['弹琴人弦生',7,'旧曲谱','替我找一张写满空拍的曲谱，好吗？我想在它上面记一支歌。','纸背有旧日的潮水声。','第一拍是脚步，第二拍是狐铃。往后就由你们唱。']
].map(([who,face,item,ask,found,end])=>({who,face,item,ask,found,end}))
export const tracked=(s,i)=>s.p[i].note===-1?chapter(s.scene):s.p[i].note
export function extra(s,a,i){
  const c=tracked(s,i),n=s.errands[c]
  if((s.g.mode??s.g.m)!=='field'||n>=3)return null
  const j=(c*7+s.scene*3+(n===1?7:0))%12+1
  const p=a.loc[j],q=nearFloor(a,p.x+(j%2?27:-27),p.y+17)
  return {...q,c,n,desc:errands[c]}
}
export function help(s,a,i){
  const p=s.p[i],q=extra(s,a,i)
  if(!q||p.dead||dist(q,p)>27)return
  s.errands[q.c]++;p.auto=false
  if(q.n===2){
    for(const hero of s.p)hero.gold+=9
    s.stars++
  }
  event(s,q,'favor',q.c*3+q.n)
}
