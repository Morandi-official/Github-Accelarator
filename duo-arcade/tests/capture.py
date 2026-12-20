"""Generate native-resolution preview stills from actual practice games."""
import sys,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
# Flash versions use their authored menus. Campaign has its own gallery.
stills={'sky':[23,200,491], 'drift':[17,64,125], 'bastion':[25,260,495]}
out=Path('web/previews')
out.mkdir(exist_ok=True)
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 for name in sys.argv[1:] or stills:
    p=b.new_page(viewport={'width':920,'height':510})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:4315/lab.html?game={name}&bots&frame=0')
    p.wait_for_function('window.lab!=null')
    for i,seconds in enumerate(stills[name]):
       state=p.evaluate("""n=>{
          const {game,fx,st,step,snap}=lab
          let m=0
          for(;m<n&&!st.result;m++)step()
          snap();snap()
          fx.mem={};fx.alpha=1
          return [m,game.saveLabel?.(st),st.result?.text]
       }""",(seconds-(stills[name][i-1] if i else 0))*30)
       p.wait_for_timeout(700)
       data=p.evaluate("lab.canvas.toDataURL('image/webp',.951)")
       assert data.startswith('data:image/webp') and len(data)>8000 and not errors,(name,i,len(data),errors)
       (out/f'{name}-{i}.webp').write_bytes(base64.b64decode(data.split(',')[1]))
       print(name,i,state,flush=True)
    p.close()
 b.close()
