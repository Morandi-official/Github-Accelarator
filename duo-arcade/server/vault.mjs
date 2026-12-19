import fs from 'node:fs';
import {createHash} from 'node:crypto';
export class Vault {
  constructor(dir) {
    this.dir=dir;this.live=new Map();
    if(dir)fs.mkdirSync(dir,{recursive:true,mode:0o700});
  }
  file(owner,id) {
    return createHash('sha256').update('duo-v1-'+owner+'-'+id).digest('hex')+'.json';
  }
  load(owner,id) {
    const key=this.file(owner,id);
    try{
      const record=this.dir?fs.readFileSync(this.dir+'/'+key,'utf8'):this.live.get(key);
      if(!record)return null;
      const value=JSON.parse(record);
      if(value.v!==1||value.id!==id||!value.data)return null;
      return value;
    } catch {return null}
  }
  store(owner,id,label,data) {
    const key=this.file(owner,id),body=JSON.stringify({v:1,id,label,data,at:Date.now()});
    if(Buffer.byteLength(body)>384*1024)return false;
    if(!this.dir){this.live.set(key,body);return true}
    const dest=this.dir+'/'+key,part=dest+'.tmp';
    try{
      if(!fs.existsSync(dest)&&fs.readdirSync(this.dir).length>=360)return false;
      fs.writeFileSync(part,body,{mode:0o600});
      fs.renameSync(part,dest);
      return true;
    }catch{return false}
  }
}
