import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {suites} from '../web/score-index.js';
import {catalog} from '../web/catalog.js';
import {packageFlash} from './flash-assets.mjs';
const lean=process.argv.includes('--lean');
const prod='wss://games.example.invalid/v1/play';
const laboratory=process.argv.includes('--lab');
if(!laboratory && prod.includes('.invalid/'))throw Error('Select a game service with python3 tools/service.py first');
const host=laboratory?'ws://127.0.0.1:4316/v1/play':prod;
assert.equal(Object.keys(catalog).length,20);
const dest=path.resolve(lean?'lab/leanweb':laboratory?'lab/fixture':'lab/assets');
fs.mkdirSync(dest,{recursive:true});
const bundle=await build({entryPoints:['web/app.js'],bundle:true,minify:true,charset:'utf8',format:'iife',
 platform:'browser',legalComments:'none',target:'chrome73',define:{__PLAY_HOST__:JSON.stringify(host)},write:false});
let code=bundle.outputFiles[0].text;
assert.ok(code.includes(host));
assert.ok(!code.includes('arcadeQA'));
if(!laboratory){
 assert.ok(!code.includes('ws://127.0.0.1'));
 assert.ok(!code.includes('PRIVATE KEY'));
}
for(const game of Object.values(catalog))assert.ok(code.includes(game.name),game.name);
fs.writeFileSync(dest+'/app.js',code);
const html=fs.readFileSync('web/index.html','utf8').replace('type="module" ','');
fs.writeFileSync(dest+'/index.html',html);
await build({entryPoints:['web/style.css'],minify:true,charset:'utf8',bundle:false,target:'chrome73',outfile:dest+'/style.css'});
const media=['art/duo.webp',
 ...fs.readdirSync('web/art/conquest').filter(f=>/^[a-z0-9]+\.(webp|ogg|webm)$/.test(f)).map(f=>'art/conquest/'+f),
 ...Array.from({length:12},(_,i)=>'portraits/'+(i+8)+'.webp'),
 ...Array.from({length:8},(_,i)=>'portraits/'+i+'.svg'),
 ...['one','two','lantern','rift','isles','flight'].map(k=>'art/'+k+'.png')
];
for (const [k,n] of Object.entries({kitchen:8,isles:5,lantern:8,studio:1}))for(let i=0;i<n;i++)media.push('art/'+k+'/'+i+'.webp');
for(const k of Object.keys(catalog))for(let n=0;n<3;n++)media.push('previews/'+k+'-'+n+'.webp')
const tracks=Object.entries(suites).flatMap(([slug,songs])=>songs.map((song,i)=>'score/'+slug+'-'+i+'.ogg'));
assert.equal(tracks.length,172);
assert.equal(new Set(tracks).size,tracks.length);
assert(tracks.every(s=>/^score\/[a-z]+-\d+-\d+\.ogg$/.test(s)));
if(!lean)media.push(...tracks);
for(const f of media){
 const file='web/'+f;
 assert(fs.lstatSync(file).isFile(),f);
 assert(fs.statSync(file).size>80,f);
 fs.mkdirSync(path.dirname(dest+'/'+f),{recursive:true});
 fs.copyFileSync(file,dest+'/'+f)
}
const flash=packageFlash(dest);
const files=fs.readdirSync(dest,{recursive:true,withFileTypes:true}).filter(f=>!f.isDirectory());
const expected=new Set(['app.js','index.html','style.css',...media,...flash]);
assert.equal(files.length,expected.size);
assert(files.every(f=>f.isFile() && expected.has(path.relative(dest,path.join(f.parentPath,f.name)))));
console.log({target:host,games:Object.keys(catalog).length,assetCount:files.length,bundleBytes:Buffer.byteLength(code),music:lean?0:tracks.length});
