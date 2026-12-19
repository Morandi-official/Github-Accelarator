import {suites} from './score-index.js';
// Trusted origin maps to read-only APK assets. Keep the cache at one decoded
// recording. During an interlude or a cutscene the live orchestra stays in use.
export async function recorded({id,zone,ctx,serial,signal}){
 const set=id+'-'+zone;
 if(!Object.hasOwn(suites,set))return null;
 const n=suites[set].length;
 const cut=serial%n;
 if(!Number.isInteger(cut)||cut<0)return null;
 const audio=await fetch('score/'+set+'-'+cut+'.ogg',{signal});
 if(!audio.ok)return null;
 return await ctx.decodeAudioData(await audio.arrayBuffer())
}

