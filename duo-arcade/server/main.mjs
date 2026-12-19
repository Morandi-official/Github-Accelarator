import fs from 'node:fs';
import {listen} from './network.mjs';
import {catalog} from '../web/catalog.js';
import {probe} from './probe.mjs';
if(process.argv.includes('--probe')){
 probe(catalog).catch(e=>{console.error('probe failed',e.name,e.code||'');process.exitCode=1});
}else{
const cred=process.env.CREDENTIALS_DIRECTORY;
const release=!!cred;
const server=listen(catalog,{
 port:release?443:4316,
 dir:process.env.STATE_DIRECTORY||null,
 tls:release?{cert:fs.readFileSync(cred+'/server.pem'),key:fs.readFileSync(cred+'/server.key')}:null,
 ready:port=>console.log('DUO',port,Object.keys(catalog).length)
});
setInterval(()=>{
 const {hub,perf}=server;
 console.log('stats',JSON.stringify({rooms:hub.rooms.size,peers:hub.clients.size,...hub.stats,ticks:perf.ticks,avg:Math.round(1e3*perf.ms/Math.max(1,perf.ticks)),late:perf.late,max:Math.round(perf.maxTick),rss:Math.round(process.memoryUsage().rss/1048576)}));
},300000).unref();
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>{server.close();setTimeout(()=>process.exit(0),800).unref()});

}
