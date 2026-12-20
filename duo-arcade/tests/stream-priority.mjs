// Exercise the shipping congestion controller without a live server or camera.
import assert from 'node:assert/strict';
import {Link} from '../web/relay.js';
import {Uplink} from '../web/games/flash/media.js';

let clock=0,active=true;
Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
const link=Object.create(Link.prototype);
Object.assign(link,{ev:{dualVideo:()=>active},match:true,history:[44,39,45,40,47,43,42]});
link.resetMedia();
function sample(ms){
 clock+=500;link.observe(ms);
 link.history.push(ms);link.history.shift()
}
sample(43);sample(85);sample(42);assert(!link.pressured);
sample(83);sample(90);assert(link.pressured);
clock+=7999;assert(link.pressured);clock+=1;assert(!link.pressured);
sample(140);assert(link.pressured);
active=false;sample(280);assert(!link.pressured);
active=true;assert(!link.pressured);
link.match=false;sample(460);assert(!link.pressured);
link.match=true;
let encoder,failConstant=false,calling=true;
const configs=[],frames=[];
globalThis.VideoFrame=class{close(){}};
globalThis.VideoEncoder=class{
 constructor(cb){encoder=this;this.cb=cb;this.encodeQueueSize=0}
 configure(c){
  if(failConstant&&c.bitrateMode==='constant')throw Error('unsupported');
  configs.push(c);this.config=c
 }
 encode(f,options){frames.push(options.keyFrame)}
 close(){this.closed=true}
};
for(const height of [400,550]){
 clock=10;
 link.resetMedia();link.history=[35,37,32,34,30,37,36];
 const net={round:1,calling:()=>calling,pressured:()=>link.pressured,pending:()=>0};
 const stream=new Uplink(net,550,height);
 stream.codec(true);
 assert.equal(encoder.config.bitrate,960000);
 assert.equal(encoder.config.bitrateMode,'constant');
 stream.video({},clock,.037);
 sample(146);stream.video({},clock,.039);
 assert.equal(encoder.config.bitrate,620000);
 assert.equal(frames.at(-1),true);
 const n=configs.length;
 for(let j=0;j<15;j++){sample(37);stream.video({},clock,.035)}
 assert.equal(configs.length,n);
 sample(35);stream.video({},clock,.035);
 assert.equal(encoder.config.bitrate,960000);
 calling=false;clock+=2100;stream.video({},clock,.035);
 assert.equal(encoder.config.bitrate,1250000);
 assert(!encoder.config.bitrateMode);
 stream.close();
 calling=true;
 for(const sync of [true,false]){
  failConstant=sync;
  const old=new Uplink(net,550,height);
  old.codec(true);
  if(!sync)encoder.cb.error(new Error('rejected'));
  assert(!old.failed&&old.vp===encoder);
  assert(!encoder.config.bitrateMode);
  old.video({},clock,.045);
  assert(!old.failed);
  old.close()
 }
}
console.log('Both Flash sizes: pressure, recovery, scope, call exit and legacy VP8 fallback OK');
