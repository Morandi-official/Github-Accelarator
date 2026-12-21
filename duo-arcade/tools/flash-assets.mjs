import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';

const runtime=path.dirname(createRequire(import.meta.url).resolve('@ruffle-rs/ruffle'));
// Verify both original game files before localizing temporary copies. Read
// only the movie from the offline bundle. Never execute its launcher.
export function packageFlash(dest){
 const root=process.env.DUO_SWF_ROOT||'.';
 const bytes=(name,want)=>{
  const b=fs.readFileSync(path.join(root,name));
  assert.equal(createHash('sha256').update(b).digest('hex'),want,name);
  return b
 };
 const files=[];
 function add(file,name){
  const rel='flash/'+name;
  files.push(rel);
  const output=dest+'/'+rel;
  fs.mkdirSync(path.dirname(output),{recursive:true});
  if(Buffer.isBuffer(file))fs.writeFileSync(output,file);
  else if(path.resolve(file)!==path.resolve(output))fs.copyFileSync(file,output)
 }
 const zip=bytes('双刃战士_离线启动包_Windows.zip','c69826c61eddc42cf5008ec31812eff04abe56c45a219756705b7f631f352903');
 const blade=execFileSync('python3',['-I','-c',
  "import sys,io,zipfile; sys.stdout.buffer.write(zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).read('Double_Edged_Offline/game.swf'))"
 ],{input:zip,maxBuffer:4194304});
 assert.equal(createHash('sha256').update(blade).digest('hex'),'85ef58fee0dcf25e25ec878e99da9e4b589251c99072168f5eb516af532a07ed');
 assert.equal(blade.toString('latin1').split('<FighterLevel>').length-1,12);
 const ice=bytes('坏蛋冰淇淋_44369.swf','8e728a011aef59775f4136e64905a48b40619f79871468b516a43d74104da2cf');
 const dir=fs.mkdtempSync(path.join(path.dirname(dest),'zh-'));
 try{
  fs.writeFileSync(dir+'/blade.swf',blade);
  fs.writeFileSync(dir+'/ice.swf',ice);
  const translate=(tool,input,output)=>execFileSync('python3',['-B','tools/zh/'+tool+'/build.py',dir+'/'+input,dir+'/'+output],{stdio:'inherit'});
  translate('blade','blade.swf','story.swf');
  translate('bladeui','story.swf','warriors.swf');
  translate('ice','ice.swf','frost.swf');
  translate('blademobile','warriors.swf','touch.swf');
  translate('bladehit','touch.swf','reach.swf');
  add(dir+'/reach.swf','blade.swf');
  add(dir+'/frost.swf','ice.swf');
  add('tools/zh/blade/OFL.txt','fonts/OFL.txt');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
 for(const file of fs.readdirSync(runtime))if(file==='ruffle.js'||file.endsWith('.wasm')||file.startsWith('LICENSE_')){
  add(path.join(runtime,file),'ruffle/'+file)
 }
 for(const file of ['runtime.html','bridge.js'])add('web/flash/'+file,file);
 return files
}
