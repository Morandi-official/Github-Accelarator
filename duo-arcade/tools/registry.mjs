import fs from 'node:fs';
const games='isles rift lantern kitchen sky drift hockey crates tanks bastion orbit fleet pairs counter links beat realm conquest blade ice'.split(' ');
let selected=[];
for(const id of games) {
 const path='web/games/'+id+'.js';
 if (!fs.existsSync(path)||!fs.readFileSync(path,'utf8').includes('export default')) continue;
 try {
   let game=(await import('../'+path)).default;
   if(game.id!==id||!['create','step','input','view','draw','touch','bot'].every(k=>typeof game[k]==='function')) throw Error(id+' game methods');
   selected.push(id);
 }catch(e){console.log(id,e.message)}
}
if(process.argv.includes('--release') && selected.length!==games.length)throw Error('Missing '+games.filter(x=>!selected.includes(x)));
fs.writeFileSync('web/catalog.js',selected.map(k=>'import '+k+' from "./games/'+k+'.js";').join('\n')+'\nexport const catalog={'+selected+'};\n');
console.log(selected);
