// v1 compact snapshots. Operates on each seat's already-filtered JSON view,
// never on internal game state. A new reader/writer belongs to ONE socket.
// Changes are an ordered list of key offsets and replacements. A one-element
// list replaces an entire container. Empty means the acknowledgement changed.
const container=x=>x!==null&&typeof x==='object';
export function changes(before,after){
 if(before===after)return undefined;
 if(!container(after))return after;
 const array=Array.isArray(after);
 if(!container(before)||array!==Array.isArray(before))return [after];
 let count,keys;
 if(array){
   count=after.length;
   if(count!==before.length)return [after]
 }else{
   keys=Object.keys(after);
   const oldKeys=Object.keys(before);
   count=keys.length;
   if(count!==oldKeys.length)return [after];
   for(let i=0;i<count;i++)if(oldKeys[i]!==keys[i])return [after]
 }
 let patch;
 for(let i=0;i<count;i++){
   const name=array?i:keys[i];
   if(before[name]===after[name])continue;
   const v=changes(before[name],after[name]);
   if(v!==undefined)(patch??=[]).push(i,v)
 }
 // Dense changes (positions, colours, action bursts) cost less as an array.
 if(array&&patch&&patch.length>count*1.55&&count<20&&!container(after[0]))return [after];
 return patch
}
export function applyChanges(old,patch,depth=0){
 if(!Array.isArray(patch))return patch;
 if(!patch.length)return old;
 if(patch.length===1)return patch[0];
 if((patch.length&1)!==0||depth>44||!container(old))throw Error('Invalid frame');
 const array=Array.isArray(old),keys=array?null:Object.keys(old),count=array?old.length:keys.length;
 const fresh=array?old.slice():{...old};
 let last=-1;
 for(let n=0;n<patch.length;n+=2){
    const at=patch[n];
    if(!Number.isInteger(at)||at<=last||at>=count)throw Error('Invalid index');
    const key=array?at:keys[at];
    fresh[key]=applyChanges(old[key],patch[n+1],depth+1);last=at
 }
 return fresh
}
const prefix=(tag,round,tick,q)=>'{"t":"'+tag+'","round":'+round+',"n":'+tick+',"q":'+q;
export function standardFrame(view,round,tick,q){
 return prefix('snap',round,tick,q)+',"s":'+view+'}'
}
export class SnapWriter{
 constructor(){this.id=0;this.fullAt=-500;this.base=null;this.round=null}
 write(view,round,tick,q,force=false){
   const id=this.id+1;
   let wire=prefix('snap',round,tick,q)+',"j":'+id+',"s":'+view+'}';
   const next=JSON.parse(view);
   if(!force&&this.base&&this.round===round&&tick-this.fullAt<75&&view.length>100){
      const diff=changes(this.base,next);
      const mini=prefix('d',round,tick,q)+',"j":'+id+',"d":'+JSON.stringify(diff===undefined?[]:diff)+'}';
      if(mini.length+6<wire.length)wire=mini;
      else this.fullAt=tick
   }else this.fullAt=tick;
   this.id=id;this.round=round;this.base=next;
   return wire
 }
}
export class SnapReader{
 constructor(){this.id=0;this.round=-1;this.base=null;this.waiting=false}
 read(m,refresh=()=>{}){
   if(m.t==='snap'){
     this.base=m.s;this.round=m.round;this.id=m.j||0;this.waiting=false;
     return m
   }
   if(m.t!=='d')return m;
   if(this.waiting)return null;
   try{
     if(!this.base||m.j!==this.id+1||m.round!==this.round)throw Error('Missing frame');
     this.base=applyChanges(this.base,m.d);this.id=m.j;
     return {t:'snap',round:m.round,n:m.n,q:m.q,s:this.base}
   }catch{
     this.base=null;this.waiting=true;refresh();return null
   }
 }
}
