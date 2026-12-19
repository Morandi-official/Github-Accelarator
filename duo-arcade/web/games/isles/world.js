import {STATIONS} from './districts.js';
// All clients generate the coastline and prop placements from the island seed.
// Immutable world geometry is omitted from snapshots and save files.
export const TAU=Math.PI*2, SIDE=18000, STEP=420;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
export const len=(a,b)=>Math.sqrt(sq(a,b));
export const count=mask=>{let n=0;for(;mask;mask&=mask-1)n++;return n};
export const has=(mask,i)=>!!(mask&(1<<i));
export function rand(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let n=Math.imul(seed^seed>>>15,1|seed);n=n+Math.imul(n^n>>>7,61|n)^n;return ((n^n>>>14)>>>0)/4294967296}}
export const NAMES={keeper:'灯塔长 · 阿榆',sage:'林语者 · 莉珂',smith:'锻造师 · 石砾',sailor:'船长 · 泡芙',bud:'刺芽',crab:'礁蟹',wisp:'雾火',beetle:'金甲虫',wolf:'霜狼',guardian:'苍林古像',tide:'深海鸣歌者',ember:'暮焰飞龙',ink:'墨潮鲸',courier:'小邮差 · 白翎'};
export const BOSSES=['guardian','tide','ember','ink'];
export const CHARM=['木之心','潮之心','炎之心'];
export const FOES=['bud','crab','wisp','beetle','wolf',...BOSSES];
export const cfg=[
 // name, center, radii, trees, foe, land, shade, pale, guide
 ['风铃港',8900,9250,2040,1640,'tree','bud','#abda79','#81be64','#dafa92','灯塔长在等你'],
 ['翡翠古森',4600,5730,2110,1880,'pine','beetle','#6bc084','#379574','#abdd85','唤醒林中守护者'],
 ['鲸落海岬',13200,6650,2300,1810,'palm','crab','#b9df89','#75bc78','#f1f394','听潮声穿过石环'],
 ['赤霞山',9450,2600,2140,1570,'ash','wisp','#df905f','#ba6656','#ffcc6b','在火山口追上飞龙'],
 ['雾雪台',2950,10800,1550,1550,'pine','wolf','#d5edf1','#93ccd0','#f5fcff','触摸雪原上的星灯'],
 ['春日谷',6080,14000,1940,1330,'blossom','bud','#b7da88','#8bbf74','#ffeca6','鹿灵守望着花谷'],
 ['月牙湾',11720,13740,1850,1640,'palm','crab','#d4e597','#9ec474','#ffe39a','船长的漂流信'],
 ['夜明礁',15520,11030,1360,1560,'blossom','wisp','#969cd1','#7568a9','#bfd8fb','星灯藏在暮色里'],
 ['远星沙洲',2100,2000,930,850,'palm','beetle','#acd794','#72bc91','#f8eaab','观星人的空白星图'],
 ['琥珀崖',15200,2270,1190,910,'ash','wolf','#e9c16c','#da8b59','#ffec88','被琥珀封住的钟表'],
 ['蜜柚岛',2020,15300,1115,932,'tree','bud','#a2d373','#79b65b','#f3fba0','蜂后正在寻找邮差'],
 ['落日岛',15890,15420,1130,1000,'palm','crab','#e3d874','#d2ad5d','#fff1a4','最后一班渡船搁浅处']
];
export const islands=cfg.map(([name,x,y,w,h,tree,foe,land,shade,pale,guide],i)=>({name,x,y,w,h,tree,foe,land,shade,pale,guide,i}));
export const point=(a,x,y)=>({x:Math.round(a.x+x),y:Math.round(a.y+y),i:a.i});
export function radius(a,t){
 const k=a.i;
 return .98+.072*Math.sin(t*3+k)+.067*Math.cos(t*5+k*2.4)+.032*Math.sin(t*8+k*1.7)+.029*Math.cos(t*13+k*3)+.012*Math.cos(t*22-.8*k);
}
export const off=(a,t,r)=>point(a,Math.cos(t)*a.w*r,Math.sin(t)*a.h*r);
export function ring(a,r=1,steps=192){
 return Array.from({length:steps},(_,i)=>{let t=i*TAU/steps;return off(a,t,radius(a,t)*r)});
}
export function land(x,y) {
 for(const a of islands){
   if(Math.abs(x-a.x)>a.w*1.23||Math.abs(y-a.y)>a.h*1.23)continue;
   const u=(x-a.x)/a.w,v=(y-a.y)/a.h;
   if(u*u+v*v<radius(a,Math.atan2(v,u))**2)return a.i;
 }
 return -1;
}
export const stations=STATIONS.map(({i,dx,dy})=>point(islands[i],dx,dy));
export const spawn=(i=0)=>point(islands[0],(i*2-1)*56,65);
export const camp=a=>a.i===0?point(a,-349,69):point(a,0,Math.round(a.h*.51));
export const altar={...point(islands[0],0,-758),kind:'portal'};
export const gates=islands.slice(1,4).map((a,n)=>[{...point(a,-151,5),n,seat:0},{...point(a,151,5),n,seat:1}]);
export const finalGates=[{...point(altar,-100,90),n:3,seat:0},{...point(altar,100,90),n:3,seat:1}];
export const actors=[
 {...point(islands[0],32,-106),kind:'keeper',id:0},
 {...point(islands[0],409,7),kind:'smith',id:1},
 {...point(islands[5],-99,12),kind:'sage',id:2},
 {...point(islands[6],112,18),kind:'sailor',id:3}
];
export const quests=[
 {title:'重燃航灯',hint:'与灯塔长交谈，接下白翎的委托',reward:'补给两份'},
 {title:'砧上的星屑',hint:'收集 4 块晶矿交给锻造师',reward:'攻击永久提升'},
 {title:'春天的处方',hint:'给春日谷的鹿灵带去 6 颗莓果',reward:'生命上限增加'},
 {title:'船长的收藏',hint:'打开 5 个宝箱后拜访月牙湾',reward:'航速大幅提升'}
];
export function seedPoint(a,k,seed) {return off(a,(a.i*1.57+seed*.0001+k*TAU/3)%TAU,k===0?.55:.71)}
export const cellKey=(x,y)=>Math.floor(x/STEP)+Math.floor(y/STEP)*64;
export function around(w,p,d,cb) {
 const right=Math.floor((p.x+d)/STEP),bottom=Math.floor((p.y+d)/STEP);
 for(let x=Math.floor((p.x-d)/STEP);x<=right;x++){
   for(let y=Math.floor((p.y-d)/STEP);y<=bottom;y++){
     const items=w.bins.get(x+y*64);if(items)for(const o of items)if(sq(o,p)<=d*d)cb(o);
   }
 }
}
const cache=new Map();
export function mapFor(seed){
 if(cache.has(seed))return cache.get(seed);
 const bins=new Map(),items=[],fields=[],treasures=[],shrines=[],trails=[];
 const w={bins,items,fields,treasures,shrines,trails};
 let resource=0;
 function add(p,kind,extras={}) {
   const house=stations[p.i];
   if(house&&Math.abs(p.x-house.x)<192&&p.y>house.y-221&&p.y<house.y+86){
     // Never bury a chest, resource or quest marker behind a workshop.
     const x=house.x+(p.x<house.x?-193:193),y=p.y;
     p={...p,x:land(x,y)===p.i?x:house.x+(p.x<house.x?193:-193)};
   }
   const j=items.length,o={...p,j,kind,variant:(j*13+Math.abs(p.x*p.y))%6,...extras};
   if(kind==='berry'||kind==='ore')o.ri=resource++;
   if(kind==='chest'){o.ti=treasures.length;treasures.push(o)}
   if(kind==='lamp'&&extras.star){o.ti=shrines.length;shrines.push(o)}
   const k=cellKey(o.x,o.y);if(!bins.has(k))bins.set(k,[]);
   bins.get(k).push(o);items.push(o);return o;
 }
 const r=rand(seed);
 for(const a of islands){
   const {i}=a;
   const put=(dx,dy,k,e)=>add(point(a,dx,dy),k,e);
   const post=camp(a);
   add(post,'bonfire',{camp:i});add(point(post,i?-94:-168,i?-53:-33),'tent');
   if(i===0){
     put(-300,-28,'windmill');put(-5,-314,'tower');put(246,-27,'hut');put(515,-52,'forge');
     put(-150,30,'flower');put(202,6,'flower');put(-132,-100,'lamp');put(130,-100,'lamp');
     put(-253,156,'garden');put(272,132,'garden');put(-184,222,'berry');put(238,210,'ore');
     put(134,140,'chest');put(290,-402,'berry');put(-345,-341,'ore');put(55,384,'flower');
     add(altar,'portal');put(-165,-743,'ruin');put(165,-743,'ruin');
     for(const h of [-1,1])for(let j=0;j<4;j++)put(h*((j?334:392)+Math.floor(r()*(j?140:43))),j*-214-(j?108:142),j%2?'tree':'blossom');
   }else if(i<=3){
     put(0,-68,'tower',{idol:i-1});put(-288,-110,'ruin');put(288,-98,'ruin');
     put(535,30,'lamp');put(-535,30,'lamp');
   }else if(i===5||i===6){
     put(0,-84,i===5?'hut':'ship');put(248,-96,i===5?'windmill':'hut');put(-187,-122,'lamp');
   }else {put(0,-50,'ruin');put(160,0,'chest')}
   for(let t=0;t<2;t++){
     const p=off(a,Math.PI*(r()*.74+t)+.1,.6);
     if(!items.some(o=>o.i===i&&sq(o,p)<100**2))add(p,'chest');
   }
   const star=off(a,(i*2.4+.46)%TAU,.72);
   add(star,'lamp',{star:true});
   // winding trails with dense vegetation on the edges, quiet, clear town centers
   const lines=[];
   for(let j=0;j<4;j++){
     const angle=TAU*(j/4+(i===0?0:r()*.07));
     const dist=radius(a,angle)*.94;
     const line=[a];
     for(let z=1;z<=20;z++){
       const dev=Math.sin(z*.43)*.2;
       line.push(off(a,angle+(i===0&&j===3?0:dev),z/20*dist));
     }
     lines.push(...line);trails.push(line);
   }
   if(i!==0)trails.push([a,post]);
   const spots=Math.ceil(a.w*a.h/14100);
   for(let j=0;j<spots*2;j++){
     const angle=r()*TAU,p=off(a,angle,.19+.77*Math.sqrt(r()));
     if(land(p.x,p.y)!==i||len(a,p)<(i<4?580:242)||len(post,p)<210||sq(p,altar)<260**2)continue;
     let skip=false;
     around(w,p,123,o=>{if(o.kind!=='flower')skip=true});
     if(skip||lines.some(o=>sq(o,p)<85**2))continue;
     const val=r(),k=val<.44?a.tree:val<.57?'rock':val<.72?'flower':val<.84?'ore':val<.97?'berry':'ruin';
     add(p,k);
     if(r()<.29)add(point(p,52,9),'flower');
   }
   for(let j=0;j<(i<4?12:6);j++){
     const p=off(a,(j+.58)*2.39996,.55+.18*r());
     if(len(post,p)>350&&sq(p,altar)>400**2&&sq(stations[i],p)>313**2)fields.push({...p,kind:j%4===3?'bud':a.foe});
   }
 }
 if(cache.size>=18)cache.delete(cache.keys().next().value);
 cache.set(seed,w);return w;
}
