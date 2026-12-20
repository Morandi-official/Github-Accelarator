import {listen} from '../server/network.mjs'
import {catalog} from '../web/catalog.js'
import readline from 'node:readline'
const m=listen(catalog,{countdown:360})
await new Promise(resolve=>m.srv.once('listening',resolve))
console.log(m.srv.address().port)
const input=readline.createInterface({input:process.stdin})
for await(const line of input){
 const r=[...m.hub.rooms.values()][0]
 if(line==='end'&&r?.game==='drift'&&r.phase==='play'){
    r.data.result={winner:0,score:[4000,3900],text:'冲线领先 100 米'}
    m.hub.finish(r)
    console.log('ok')
 }else if(line==='status')console.log(JSON.stringify(m.hub.stats))
 else if(line==='close')break
 else console.log('bad')
}
m.close()
