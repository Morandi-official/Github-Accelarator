// Only authoritative rules run on the server. The Android package contains all visuals.
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {parse} from 'acorn';
import {catalog} from '../web/catalog.js';
import assert from 'node:assert/strict';
const root=path.resolve('.');
const dist=root+'/lab/host';fs.mkdirSync(dist,{recursive:true});
const base={bundle:true,minify:true,platform:'node',format:'cjs',target:'node22',charset:'utf8',legalComments:'none',logLevel:'warning',external:['bufferutil','utf-8-validate']};
const result={};
const keep=['id','coop','step','input','view','create','save','restore','saveLabel','bot'];
const filter={name:'game-server-interface',setup(ctx){
 ctx.onResolve({filter:/^\.\.?\//},({path:p,resolveDir})=>{
  const resolved=path.resolve(resolveDir,p);
  if(resolved.includes('/web/games/'))return {path:resolved,sideEffects:false};
 });
 ctx.onLoad({filter:/\/web\/games\/[a-z]+\.js$/},({path})=>{
  const text=fs.readFileSync(path,'utf8'),tree=parse(text,{ecmaVersion:'latest',sourceType:'module'});
  const obj=tree.body.find(n=>n.type==='ExportDefaultDeclaration')?.declaration;
  if(!obj||obj.type!=='ObjectExpression')throw Error('Unknown module '+path);
  const props=obj.properties.filter(p=>keep.includes(p.key?.name)).map(p=>text.slice(p.start,p.end));
  return {contents:text.slice(0,obj.start)+'{'+props.join(',')+'}'+text.slice(obj.end),loader:'js'};
 });
}};
const filename=id=>dist+'/'+id+'.cjs';
for(const [id,g] of Object.entries(catalog)){
 await build({...base,entryPoints:['web/games/'+id+'.js'],outfile:filename(id),plugins:[filter]});
 const copy=(await import(filename(id))).default.default;
 assert.equal(copy.id,id);
 const s=g.create(12345),u=copy.create(12345);
 for(let n=0;n<180;n++){
   if(n%15===0)for(let h=0;h<2;h++)assert.equal(JSON.stringify(g.view(s,h)),JSON.stringify(copy.view(u,h)),id);
   for(let h=0;h<2;h++){
     const a=g.bot(s,h,1/30),b=copy.bot(u,h,1/30);
     if(a!=null)g.input(s,h,a);if(b!=null)copy.input(u,h,b);
   }
   g.step(s,1/30);copy.step(u,1/30)
 }
 if(id==="conquest"){
   assert.ok(copy.saveLabel(u));const data=copy.save(u);assert.ok(data);
   assert.equal(copy.saveLabel(copy.restore(data)),g.saveLabel(s));
 }
 result[id]=fs.statSync(filename(id)).size;
}
const plugin={name:'local-games',setup(ctx){
 ctx.onLoad({filter:/\/web\/catalog.js$/},()=>({contents:'export const catalog={'+Object.keys(result).map(id=>id+':require("./'+id+'.cjs").default').join(',')+'};'}));
 ctx.onResolve({filter:/^\.\/[a-z]+\.cjs$/},({path})=>({path,external:true}));
}};
for(const file of ['main','verify']){
 if(!fs.existsSync('server/'+file+'.mjs'))continue;
 await build({...base,entryPoints:['server/'+file+'.mjs'],outfile:filename(file),plugins:[plugin]});result[file]=fs.statSync(filename(file)).size
}
console.log(result);
fs.writeFileSync(dist+'/pack.json',JSON.stringify(result));
