import {SnapWriter,standardFrame} from '../web/wire.js';
import {randomInt} from 'node:crypto';
import {Vault} from './vault.mjs';
const fast=new Set(['hockey','drift','beat','tanks','isles','rift','kitchen','sky','lantern','conquest']);
const flash=new Set(['blade','ice']);
export const maxMedia=98304;
const stories=new Set(['crates','links','bastion','sky','isles','rift','kitchen','lantern','conquest']);
const validName=s=>typeof s==='string'?Array.from(s.normalize('NFC').replace(/[^\p{L}\p{N}_. -]/gu,'').trim()).slice(0,10).join(''):'';
const num=(x,hi)=>Number.isSafeInteger(x)&&x>=0&&x<=hi;
const each=(arr,run)=>arr.forEach((x,i)=>{if(x)run(x,i)});
const emit=(peer,msg)=>{if(peer?.ws?.readyState===1)peer.ws.send(JSON.stringify(msg))};
function error(p,code,text){emit(p,{t:'err',code,text})}
function newPeer(ws){return {ws,ready:false,key:null,room:null,last:Date.now(),hello:false,budget:80,menu:16,sent:0,ack:0}}
const markOnline=p=>!!(p&&p.ws?.readyState===1&&!p.hidden);
// 8-byte header: 'F', type (still, audio, VP8 key or delta), round u16,
// sequence u32. Keep media out of the JSON queue and never retain frames.
function media(p,b){
 if(!p.flash){p.ws.close(1008);return}
 // Limit packets and bytes separately so small audio blocks do not use
 // up a disproportionate share of the video budget.
 const now=Date.now(),dt=Math.max(0,now-(p.mediaAt??now)),cap=maxMedia*2;
 p.mediaAt=now;
 p.packets=Math.min(48,(p.packets??48)+dt*.22)-1;
 if(p.packets < -96){p.ws.close(1008);return}
 // At most 1,400,000 bytes plus one two-frame burst per second.
 p.bytes=Math.min(cap,(p.bytes??cap)+dt*1400);
 if(p.packets<0||p.bytes<b.length)return;
 p.bytes-=b.length;
 const r=p.room;
 if(!r||!flash.has(r.game)||r.phase!=='play'||r.paused||r.p[r.host]!==p||!r.p.every(markOnline))return;
 if(b.length<=8||b.length>maxMedia||b[0]!==0x46||b[1]<1||b[1]>4||b.readUInt16BE(2)!==(r.round&65535))return;
 const dst=r.p[1-r.host].ws;
 if(dst.bufferedAmount>maxMedia/2)return;
 dst.send(b,{binary:true,compress:false});
}
function clearKeys(r){
 if(!flash.has(r.game)||!r.data)return;
 r.data.keys.fill(0);
 emit(r.p[r.host],{t:'pad',round:r.round,k:0});
}
export class Hub {
 constructor(games,options={}) {
   this.games=games;
   this.vault=new Vault(options.dir);
   this.rooms=new Map();
   this.clients=new Set();
   this.limit=options.limit??16;
   this.grace=options.grace??90000;
   this.countdown=options.countdown??2250;
   this.stats={started:0,ended:0,saves:0,errors:0,snapshots:0,reconnects:0,input:0};
 }
 connect(ws) {
   const peer=newPeer(ws);
   this.clients.add(peer);
   ws.on('message',(b,isBinary)=>{
     if(ws!==peer.ws)return;
     if(isBinary){media(peer,b);return}
     if(b.length>1250){ws.close(b.length>1400?1009:1008);return}
     let m;
     try {m=JSON.parse(b.toString())} catch {ws.close(1008);return}
     if(!m||typeof m.t!=='string'||m.t.length>12)return;
     const now=Date.now(),dt=Math.max(0,now-peer.last);peer.last=now;
     // A pair of thumbs may each send 40 motion updates per second.
     // Discrete actions and releases need headroom over the combined stream.
     const rate=peer.room?.phase==='play'&&!peer.hidden ? .110 : .060;
     peer.budget=Math.min(80,peer.budget+dt*rate)-1;
     if(peer.budget < -35){ws.close(1008);return}
     if(peer.budget<0)return;
     if(m.t!=='i'&&m.t!=='ping'){
       peer.menu=Math.min(16,peer.menu+(now-(peer.opTime||now))*.004)-1;peer.opTime=now;
       if(peer.menu<0){error(peer,'slow','操作太快，请稍等');return}
     }
     try{this.message(peer,m,now)}catch(e){this.failure(peer.room,e)}
   });
   ws.on('error',()=>ws.terminate());
   ws.on('close',()=>{
     this.clients.delete(peer);
     if(ws!==peer.ws)return;
     peer.ws=null;peer.goneAt=Date.now();
     if(peer.room){this.connection(peer.room);this.save(peer.room)}
   });
   return peer;
 }
 failure(r,e) {
   this.stats.errors++;
   console.error('room error',r?.game||'none',String(e?.name).slice(0,42));
   if(r){this.tell(r,{t:'err',code:'round',text:'本局已安全中止，请重新准备'});this.reset(r);this.info(r)}
 }
 tell(r,m){each(r.p,x=>emit(x,m))}
 info(r,now=Date.now()) {
   const players=r.p.map(x=>x?{name:x.name,avatar:x.avatar,ready:x.ready,online:markOnline(x)}:null);
   each(r.p,(x,i)=>emit(x,{t:'room',code:r.code,seat:i,host:r.host,game:r.game,players,phase:r.phase,round:r.round,
     paused:r.paused,tally:r.tally,wait:r.phase==='count'?Math.max(0,Math.ceil(r.begin-now)):0,
     save:r.saveLabel||null,restore:r.restore}));
 }
 prepareSave(r) {
   const mod=this.games[r.game];
   let camp=mod.save?this.vault.load(r.p[r.host].key,r.game):null;
   if(camp&&mod.restore){
     try{const data=mod.restore(camp.data);if(!data||data.result)camp=null}catch{camp=null}
   }
   r.saveLabel=camp?.label||null;
   r.restore=!!camp;
 }
 save(r) {
   if(!r||!stories.has(r.game)||!r.data||!r.owner||!['play','end'].includes(r.phase))return;
   if(r.data.result?.winner==='loss'||r.data.mode==='quick'||!this.games[r.game].save)return;
   const game=this.games[r.game];
   try {
     const packed=game.save(r.data);
     if(!packed){
       if(r.data.result?.winner==='both'&&this.vault.load(r.owner,r.game)){
         if(this.vault.store(r.owner,r.game,null,null))this.stats.saves++;
         else this.tell(r,{t:'err',code:'save',text:'未能清除已通关的进度'});
       }
       return
     }
     const label=(typeof game.saveLabel==='function'?game.saveLabel(r.data):'已保存进度')||'上次进度';
     if(this.vault.store(r.owner,r.game,String(label).slice(0,32),packed))this.stats.saves++;
     else this.tell(r,{t:'err',code:'save',text:'存档空间不足，本次进度未保存'});
   } catch {this.stats.errors++;this.tell(r,{t:'err',code:'save',text:'本次进度未能保存'})}
 }
 reset(r) {
   r.phase='lobby';r.created=Date.now();r.paused=false;r.data=null;r.owner='';r.tick=0;
   each(r.p,x=>{x.ready=false;x.ack=0;x.prev=''});
 }
 leave(peer,explicit=true) {
   const r=peer.room;
   if(!r){if(explicit)emit(peer,{t:'left'});return}
   this.save(r);
   clearKeys(r);
   r.p[peer.seat]=null;peer.room=null;peer.ready=false;peer.hidden=false;peer.goneAt=0;
   if(explicit)emit(peer,{t:'left'});
   if(r.p.every(x=>!x)){this.rooms.delete(r.code);return}
   if(!r.p[r.host])r.host=1-r.host;
   this.reset(r);r.tally=[0,0];this.prepareSave(r);this.info(r);
 }
 attach(r,peer,i) {
   peer.room=r;peer.seat=i;peer.ack=0;peer.prev='';peer.goneAt=0;peer.hidden=false;
   r.p[i]=peer;
 }
 connection(r) {
   if(r.phase==='play'||r.phase==='count'){
     const paused=!r.p.every(markOnline);
     if(paused&&!r.paused&&r.phase==='count')r.delay=Math.max(200,r.begin-Date.now());
     if(!paused&&r.paused&&r.phase==='count')r.begin=Date.now()+(r.delay||500);
     if(paused&&!r.paused)clearKeys(r);
     r.paused=paused;
   }
   this.info(r);
 }
 start(r,now) {
   const mod=this.games[r.game],owner=r.p[r.host].key;
   const prev=stories.has(r.game)&&r.restore?this.vault.load(owner,r.game):null;
   let s;
   try{s=prev&&mod.restore?.(prev.data)}catch{}
   if(r.restore&&(!s||s.result)){
     this.reset(r);this.prepareSave(r);this.info(r);this.tell(r,{t:'err',code:'save',text:'这份进度暂时无法继续，请重新选择'});return
   }
   if(!s||s.result)s=mod.create(randomInt(0x100000000),r.game==='conquest'||flash.has(r.game)?r.host:undefined);
   if(r.game==='conquest'&&s.host!==r.host){
     // Keep the campaign owner's loadout when ownership changes seats.
     s.host=r.host;s.p.reverse();s.h.medals.reverse();
     for(const chapter of s.h.record)chapter.reverse()
   }
   r.owner=owner;r.data=s;r.tick=0;r.round++;r.phase='count';r.paused=false;r.begin=now+this.countdown;
   r.created=now;r.emote=0;
   each(r.p,x=>{x.ack=0;x.prev='';x.lastSnap=0});
   this.stats.started++;
   this.info(r,now);this.snapshot(r,true);
 }
 snapshot(r,force=false,only=null) {
   const game=this.games[r.game];
   each(r.p,(p,i)=>{
     if(only&&p!==only||!markOnline(p)||!r.data)return;
     if(!force&&p.ws.bufferedAmount>16000)return;
     const view=JSON.stringify(game.view(r.data,i));
     if(!force&&p.prev===view&&p.lastAck===p.ack&&r.tick-p.lastSnap<30)return;
     if(!view||view.length>60000)throw Error('snapshot dimensions');
     p.prev=view;p.lastSnap=r.tick;p.lastAck=p.ack;
     const frame=p.stream?p.stream.write(view,r.round,r.tick,p.ack,force):standardFrame(view,r.round,r.tick,p.ack);
     p.ws.send(frame);
     this.stats.snapshots++;
   });
 }
 finish(r) {
   this.stats.ended++;r.phase='end';r.paused=false;r.created=Date.now();
   const w=r.data.result.winner;
   if(w==='both'){r.tally[0]++;r.tally[1]++} else if(w===0||w===1)r.tally[w]++;
   each(r.p,x=>x.ready=false);
   this.save(r);this.prepareSave(r);this.snapshot(r,true);this.info(r);
 }
 message(p,m,now) {
   if(m.t==='hello'){
     if(p.hello)return;
     if(m.v!==1){error(p,'version','需要安装新版应用');return}
     if(typeof m.key!=='string'||!(/^[0-9a-f]{32}$/).test(m.key)){p.ws.close(1008);return}
     p.key=m.key;p.name=validName(m.name)||'旅行者';p.avatar=num(m.avatar,19)?m.avatar:0;
     p.watch=m.watch===1;p.conquest=m.conquest===3;p.flash=m.flash===1;
     p.stream=m.delta===1?new SnapWriter():null;
     p.hello=true;emit(p,{t:'hello',v:1,delta:p.stream?1:0});return;
   }
   if(!p.hello)return;
   if(m.t==='ping'){if(Number.isFinite(m.time))emit(p,{t:'pong',time:m.time});return}
   if(m.t==='leave'){this.leave(p);return}
   const r=p.room;
   const known=typeof m.game==='string'&&Object.hasOwn(this.games,m.game);
   if(flash.has(m.game)&&['create','choose'].includes(m.t)&&(!p.flash||r?.p.some(x=>x&&!x.flash))){
     error(p,'game','这款游戏需要双方更新智齿组合至 1.3.0');return
   }
   if(m.game==='conquest'&&['create','choose'].includes(m.t)&&(!p.conquest||r?.p.some(x=>x&&!x.conquest))){
     error(p,'game','城邦争霸需要双方更新智齿组合至 1.2.1');return
   }
   if(!r){
     if(m.t==='create'){
       if(!known){error(p,'game','当前游戏还未上线');return}
       if(this.rooms.size>=this.limit){error(p,'busy','房间暂时已满，请稍后再试');return}
       for(const other of this.rooms.values())if(other.p.some(x=>x?.key===p.key)){error(p,'occupied','已有房间，请先返回原来的对局');return}
       let code;do code=String(randomInt(100000,1000000));while(this.rooms.has(code));
       const room={code,p:[null,null],host:0,game:m.game,round:0,tally:[0,0],created:now};
       this.rooms.set(code,room);this.attach(room,p,0);this.reset(room);this.prepareSave(room);this.info(room);
     }else if(m.t==='join'){
       const room=typeof m.code==='string'&&this.rooms.get(m.code);
       if(!room){error(p,'missing','房间不存在或已结束');return}
       if(flash.has(room.game)&&!p.flash){error(p,'game','请更新智齿组合至 1.3.0 再加入房间');return}
       if(room.game==='conquest'&&!p.conquest){error(p,'game','请更新智齿组合至 1.2.1 再加入城邦争霸');return}
       const slot=room.p.findIndex(x=>x?.key===p.key);
       if(slot>=0){
         clearKeys(room);
         const old=room.p[slot];old.room=null;
         if(old.ws){old.ws.close(4009,'replaced')}
         p.ready=old.ready;
         this.attach(room,p,slot);this.stats.reconnects++;
         this.connection(room);if(room.data)this.snapshot(room,true);
       }else if(m.resume){error(p,'expired','重连时间已过，请重新加入');return}
       else if(room.p.every(Boolean)||room.phase!=='lobby'){error(p,'full','这个房间已经有两个人了');return}
       else{
         for(const other of this.rooms.values())if(other.p.some(x=>x?.key===p.key)){error(p,'occupied','已在其他房间中');return}
         this.attach(room,p,room.p.indexOf(null));p.ready=false;this.info(room);
       }
     }
     return;
   }
   if(m.t==='sync'&&p.stream&&r.data&&now-(p.resync||0)>500){
     p.resync=now;this.snapshot(r,true,p);return
   }
   if(m.t==='hide'){
     p.hidden=m.on===true;p.goneAt=p.hidden?now:0;this.connection(r);
     if(!p.hidden&&r.data)this.snapshot(r,true);
     else if(p.hidden)this.save(r);
     return;
   }
   if(m.t==='emote'&&num(m.id,7)&&now-(p.emoted||0)>1100){p.emoted=now;this.tell(r,{t:'emote',seat:p.seat,id:m.id});return}
   if(r.phase==='play'&&!r.paused&&m.t==='i'&&m.round===r.round&&num(m.q,1e9)&&m.q>p.ack&&m.a!=null){
     if(flash.has(r.game)){
       if(!r.p.every(markOnline))return;
       if(m.a.sync===1){
         p.ack=m.q;
         if(p.seat!==r.host&&now-(p.refreshAt||0)>=250){
           p.refreshAt=now;emit(r.p[r.host],{t:'refresh',round:r.round})
         }
         return
       }
       if(!num(m.a.k,511))return;
       // Do not coalesce a press and release into a single snapshot.
       if(p.seat!==r.host)emit(r.p[r.host],{t:'pad',round:r.round,k:m.a.k});
     }
     p.ack=m.q;
     this.stats.input++;
     this.games[r.game].input(r.data,p.seat,m.a);
     if(r.data.result)this.finish(r);
     else if(!fast.has(r.game)&&now-(r.immediate||0)>18){r.immediate=now;this.snapshot(r)}
     return;
   }
   if(r.phase==='play'||r.phase==='count')return;
   if(m.t==='choose'&&known){
     if(r.game!==m.game)r.tally=[0,0];
     this.reset(r);r.game=m.game;this.prepareSave(r);this.info(r);
   } else if(m.t==='mode'&&r.phase==='lobby'&&p.seat===r.host&&r.saveLabel){
     r.restore=!!m.restore;each(r.p,x=>x.ready=false);this.info(r);
   } else if(m.t==='ready'||m.t==='again'){
     p.ready=m.t==='again'?m.on!==false:m.on===true;
     r.created=now;
     if(r.p.every(x=>x?.ready&&markOnline(x)))this.start(r,now);
     else this.info(r);
   }
 }
 tick(now=Date.now()){
   for(const r of this.rooms.values()){
     if(r.paused)continue;
     try{
       if(r.phase==='count'&&now>=r.begin){r.phase='play';this.info(r,now);this.snapshot(r,true)}
       if(r.phase!=='play')continue;
       const game=this.games[r.game];r.tick++;
       game.step(r.data,1/30);
       if(r.data.result)this.finish(r);
       else if(!flash.has(r.game)&&r.tick>=30*(stories.has(r.game)?43200:660)){
         r.data.result={winner:game.coop?'loss':'draw',score:[0,0],text:'本局时间已到'};this.finish(r);
       }else{
         if(fast.has(r.game)||r.tick%2===0)this.snapshot(r);
         if(stories.has(r.game)&&r.tick%450===0)this.save(r);
       }
     }catch(e){this.failure(r,e)}
   }
 }
 reap(now=Date.now()){
   for(const r of this.rooms.values())each(r.p,p=>{
     if(p.goneAt&&now-p.goneAt>this.grace)this.leave(p,!!p.ws);
     else if((r.phase==='lobby'||r.phase==='end')&&now-r.created>45*60*1000){error(p,'expired','房间已超时，请重新创建');this.leave(p)}
   });
   for(const p of this.clients){
      const watching=p.watch&&!p.hidden&&['play','count'].includes(p.room?.phase);
      if(now-p.last>(watching?6900:p.hello?36000:8000))p.ws?.terminate();
   }
 }
 shutdown(){for(const r of this.rooms.values())this.save(r);for(const p of this.clients)p.ws?.close(1012)}
}
