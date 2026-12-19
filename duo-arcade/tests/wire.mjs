import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {SnapReader,SnapWriter,changes,applyChanges,standardFrame} from '../web/wire.js';
import {catalog} from '../web/catalog.js';
const seed=56032;
const games=process.argv.length>2?process.argv.slice(2):Object.keys(catalog);
const n=+(process.env.TICKS||3000);
let total=0,bytes=0,count=0,del=0;
const sample=['a','b',null,5,false,'🙌',[],{},[[1,2,3]],[2,3,4],{'数字':12},JSON.parse('{"__proto__":{"x":10},"constructor":2}')];
for(let a of sample)for(let b of sample){
 let d=changes(a,b);
 assert.deepEqual(applyChanges(a,JSON.parse(JSON.stringify(d===undefined?[]:d))),b)
}
assert(!({}).x);
for(let game of games){
 const g=catalog[game];
 const s=g.create(seed);
 const writers=[new SnapWriter(),new SnapWriter()],readers=[new SnapReader(),new SnapReader()];
 let before=0,after=0,k=0,t=0,dec=0,full=0,resync=[false,false],acks=[0,0];
 const wantFrame=()=>resync.forEach((v,h)=>{if(!v)resync[h]=true});
 for(let i=0;i<n&&!s.result;i++){
   for(let h=0;h<2;h++){
     if(s.result)break;
     const act=g.bot(s,h,1/30);if(act!=null){g.input(s,h,act);acks[h]++}
   }
   if(!s.result)g.step(s,1/30);
   for(let h=0;h<2;h++){
     const raw=JSON.stringify(g.view(s,h)),normal=standardFrame(raw,1,i,acks[h]);
     let start=performance.now();
     const comp=writers[h].write(raw,1,i,acks[h],resync[h]||i===0||!!s.result);
     t+=performance.now()-start;resync[h]=false;
     before+=Buffer.byteLength(normal);after+=Buffer.byteLength(comp);k++;
     const prior=readers[h].base;
     let old;
     if(i%110===0)old=JSON.stringify(prior);
     start=performance.now();
     const frame=JSON.parse(comp);
     if(frame.t==='snap')full++;else del++;
     if(i%277===238&&frame.t==='d'&&h===1)continue;
     const m=readers[h].read(frame,wantFrame);
     dec+=performance.now()-start;
     if(!m){assert(readers[h].waiting&&resync[h]);continue}
     if(old)assert.equal(JSON.stringify(prior),old);
     assert.equal(JSON.stringify(m.s),raw,game+' '+i+' '+h);
     assert.equal(m.q,acks[h]);assert.equal(m.n,i)
   }
 }
 count+=k;total+=before;bytes+=after;
 console.log(game,k,'delta',Math.round(100-100*full/k)+'%','size',Math.round(before/k),'to',Math.round(after/k),'saving',Math.round(100-100*after/before)+'%','encode_us',Math.ceil(t*1000/k),'decode_us',Math.ceil(dec*1000/k));
}
console.log(JSON.stringify({count,del,total,bytes,savings:1-bytes/total}));

