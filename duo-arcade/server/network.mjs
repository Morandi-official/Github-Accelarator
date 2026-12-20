import {createServer as http} from 'node:http';
import {createServer as https} from 'node:https';
import {WebSocketServer} from 'ws';
import {Hub,maxMedia} from './hub.mjs';
import {performance} from 'node:perf_hooks';
export function listen(games,opts={}) {
 const local=!opts.tls;
 const hub=new Hub(games,opts);
 const health=JSON.stringify({service:'duo',protocol:1,games:Object.keys(games)});
 function request(req,res){
   res.setHeader('Cache-Control','no-store');
   res.setHeader('X-Content-Type-Options','nosniff');
   if(req.url==='/v1/health'&&req.method==='GET'){
     res.setHeader('Content-Type','application/json');res.end(health);return
   }
   res.statusCode=404;res.end();
 }
 const srv=local?http(request):https({minVersion:'TLSv1.2',handshakeTimeout:6500,...opts.tls},request);
 srv.headersTimeout=7500;srv.requestTimeout=9000;srv.keepAliveTimeout=4000;srv.maxConnections=110;
 const rates=new Map();
 // Shared envelope for game frames and consenting call peers. Hub enforces
 // separate limits for ordinary controls, SDP/ICE and media packets.
 const wss=new WebSocketServer({noServer:true,maxPayload:maxMedia,perMessageDeflate:false,clientTracking:false});
 const perf={ticks:0,maxTick:0,big:0,late:0,ms:0};
 const deny=(socket,code)=>{socket.end('HTTP/1.1 '+code+' Rejected\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')};
 srv.on('upgrade',(req,sock,head)=>{
   sock.on('error',()=>sock.destroy());sock.setNoDelay(true);
   if(req.url!=='/v1/play'||req.method!=='GET')return deny(sock,404);
   if(!local&&req.headers.origin!=='https://appassets.androidplatform.net')return deny(sock,403);
   const now=Date.now(), ip=sock.remoteAddress, slot=rates.get(ip)||{budget:40,time:now};
   slot.budget=Math.min(40,slot.budget+Math.max(0,now-slot.time)/1600)-1;slot.time=now;rates.set(ip,slot);
   if(hub.clients.size>=66||slot.budget<0)return deny(sock,429);
   wss.handleUpgrade(req,sock,head,ws=>hub.connect(ws));
 });
 srv.on('clientError',(_e,socket)=>socket.destroy());
 let then=performance.now(),debt=0,timer,stopped=false;
 const dt=1000/30;
 function run(){
   if(stopped)return;
   const now=performance.now();
   debt+=Math.min(4*dt,now-then);
   then=now;
   if(debt>dt*1.6)perf.late++;
   while(debt>=dt){
     const start=performance.now();
     hub.tick();debt-=dt;
     const used=performance.now()-start;
     perf.ms+=used;perf.ticks++;perf.maxTick=Math.max(perf.maxTick,used);if(used>dt)perf.big++;
   }
   timer=setTimeout(run,Math.max(1,Math.floor(dt-debt-(performance.now()-now))));
 }
 const reaper=setInterval(()=>{
   hub.reap();
   for(const [ip,rate] of rates)if(Date.now()-rate.time>120000)rates.delete(ip);
 },2000);
 srv.listen(opts.port??0,local?'127.0.0.1':'0.0.0.0',()=>{then=performance.now();run();opts.ready?.(srv.address().port)});
 function close(){
   stopped=true;clearTimeout(timer);clearInterval(reaper);
   hub.shutdown();wss.close();srv.close();
 }
 return {hub,srv,close,perf};
}
