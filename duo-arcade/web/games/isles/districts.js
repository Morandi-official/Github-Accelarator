// Each of the four trades is shared by three islands. The third delivery
// changes their facades, street lights and both players' travelling equipment.
export const TRADES=[
 {name:'风铃工坊',art:'belfry',game:'同炉铸铃',tint:'#a14f34',icon:'锤',
  islands:[0,9,3],skill:'鸣刃',gift:'每第 3 次普攻，锻铃放出一道火花，追加 24 点伤害。',
  intro:'旧港的报时钟碎成了三片。石砾留下一对小铜锤，得两人一唱一和才能把它们敲回去。',
  outro:'报时钟响了。远处的船齐齐拉响汽笛，连沉睡的山谷都在回答。'},
 {name:'春眠花房',art:'glasshouse',game:'双蝶访花',tint:'#418055',icon:'花',
  islands:[5,10,4],skill:'双生',gift:'两人的生命上限各增加 24 点，吃莓果时也为搭档回复 18 点。',
  intro:'鹿灵的温室里，种子总是睡过头。一只蝴蝶只能唤醒半座花园，第二只会中途迷路。',
  outro:'花朵次第醒来，映亮了每一面玻璃。孩子们踩着初雪来上第一堂花艺课。'},
 {name:'满月船坞',art:'boatyard',game:'踏浪救鱼',tint:'#217388',icon:'帆',
  islands:[6,2,11],skill:'顺流',gift:'两艘船换上轻帆，航速提高 15%，每次穿过浮标再加速 1 秒。',
  intro:'小银鱼迷失在废弃渔场。泡芙找来两艘救生艇，送它们回家就能找到古船的修复材料。',
  outro:'旧船载着一串银色的影子滑下船台。泡芙把第一张渡船票夹进航海日志。'},
 {name:'星月天台',art:'skyhouse',game:'双星折光',tint:'#664b93',icon:'星',
  islands:[7,8,1],skill:'星轨',gift:'星萤跟随你们旅行。双人合击额外积攒 2 点共鸣。',
  intro:'天文台的镜片散落四方。没有回家的星光，小星萤只好把月亮当作路灯。',
  outro:'星图亮了，两颗小星萤从穹顶上落下。它们不肯回银河了，要和你们一起去送信。'}
];
export const STATIONS=[
 [858,-142,'迎风铜','铃舌藏在束口袋里，每一次落锤，都能听见白翎小时候学吹口哨的声音。'],
 [-604,644,'年轮晶','树梢的镜面有一点暗。绕过古松，让两束星光从石头的另一面碰头。'],
 [650,622,'鲸纹木','礁蟹也来凑热闹，背上还顶着小小的警示牌。尽量别撞翻它。'],
 [620,-477,'熔星砂','岩浆替我们点了炉子。用最后一段明快的鼓点，把余温留在钟口。'],
 [-515,642,'暖雪兰','雪地传来沙沙声，原来小狼把兰花种成了脚印的样子。'],
 [724,134,'晨露蕊','先从路边的花睡莲开始。每朵花只要一滴露水，别漏掉角落那朵。'],
 [-691,180,'银尾帆','银鱼会跟着同色的船。接住它们！红色的礁蟹脾气不太好。'],
 [467,67,'新月镜','收音机里传来窸窣的声音。小星萤在问，有没有人肯借给它一束光。'],
 [469,-13,'织女砂','织女星从海面升起。把光送进同色的镜框，点亮岸边最后一盏灯。'],
 [321,40,'琥珀齿','一对铜槌，敲响春汛之后的第一场雨。留心亮起来的两声合奏。'],
 [-257,-372,'金柚蜜','蜂后在花圃里摆出两条弯弯的小路。捎上两滴蜂蜜，给那只雪地里的小狼。'],
 [-316,392,'落日舵','夕阳下，成群的小鱼向你们游来。海面上那一抹朱红色可不是晚霞。']
].map(([dx,dy,name,text],i)=>{
 const type=TRADES.findIndex(d=>d.islands.includes(i)),tier=TRADES[type].islands.indexOf(i);
 return {i,dx,dy,name,text,type,tier};
});
export const tradeLevel=(fair,j)=>TRADES[j].islands.reduce((n,i)=>n+((fair.won>>i)&1),0);
export const built=(s,j)=>!!(s.fair?.built&(1<<j));
