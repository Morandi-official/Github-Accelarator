"""Retrieve the CC0 orchestral set published by Versilian Studios.
Only used by the offline build. No network access or standalone samples in the app.
See https://versilian-studios.com/vsco-community/
"""
from pathlib import Path
import os, json,re,subprocess,hashlib,concurrent.futures,urllib.parse
root=Path(__file__).resolve().parents[1]/'lab'/'orchestra'
root.mkdir(exist_ok=True,parents=True)
os.chdir(root)
index=Path(__file__).resolve().parent/'music'
files={k['path'].lower():k for k in json.load(open(index/'samples.json'))['tree']}
rootURL='https://raw.githubusercontent.com/sgossner/VSCO-2-CE/1.1.0/'
names=['Harp','UprightPiano','FluteSusVib','ClarinetSus','OboeSusNV','Glockenspiel','Marimba',
       'CelloEnsSusVib-Quiet','ViolaEnsSusVib','ViolinEnsSusVib-Quiet','ContrabassSusVB-Quiet','ContrabassPizz','SViolinVib-Quiet',
       'CelloEnsPizz','ViolaEnsPizz','ViolinEnsPizz','ViolinEnsSpic','FHornSus','Xylophone','TubularBells','TrumpetStac','BassoonStac','Timpani']
def notes(name):
 src=Path(index/'sfz'/(name+'.sfz')).read_text(encoding='latin1').replace('\\','/')
 base=re.search('default_path=([^\n\r]+)',src)[1]
 data={}
 for s in src.split('<region>')[1:]:
  r=dict(re.findall('([a-zA-Z_]+)=([^\r\n]+)',s))
  f=files.get((base+r.get('sample','')).lower())
  if not f:continue
  tone=int(r.get('pitch_keycenter',r.get('key',60)))
  if not 25<=tone<=99:continue
  vel=int(r.get('lovel',0)),int(r.get('hivel',127))
  value=max(vel[0]-62,0,62-vel[1])
  if tone not in data or data[tone][1]>value:data[tone]=(f,value)
 return list((str(root/'raw'/name/(str(t)+'.wav')),f) for t,(f,_) in sorted(data.items()))
def good(b,f):
 return b[:4]==b'RIFF' and len(b)==f['size'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==f['sha']
def retrieve(q):
 path,f=q;out=Path(path)
 if out.exists() and good(out.read_bytes(),f):return True
 out.parent.mkdir(exist_ok=True,parents=True)
 u=rootURL+urllib.parse.quote(f['path'])
 r=subprocess.run(['curl','--max-time','65','-fsSL','--retry','2',u],capture_output=True)
 if r.returncode==0 and good(r.stdout,f):
  out.write_bytes(r.stdout);return True
 print('unavailable',out.parent.name,out.name,r.returncode,r.stderr[:80],flush=True)
 return False
todo=[v for name in names for v in notes(name)]
print(len(todo),sum(f['size'] for _,f in todo),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 result=[]
 for x in pool.map(retrieve,todo):
  result.append(x)
  if len(result)%24==0:print('available',sum(result),'of',len(result),flush=True)
print(sum(result),len(result),flush=True)
