"""Read APK bytes, enforce packaged CSP and asset types, test rendered release-app and both seats.
The WSS route here uses an isolated local QA server. The package is not changed."""
import asyncio,sys,zipfile,os,re,contextlib,json,mimetypes,time
from pathlib import Path
from playwright.async_api import async_playwright
import websockets
out=Path('inspections')
apk=Path(os.getenv('APK','lab/candidate.apk'))
source=Path('android/src/cn/twoplay/arcade/LocalSite.java').read_text()
csp=''.join(re.findall(r'"([^"]*)"',source.split('String CSP =')[1].split('private static')[0])).replace('https:///ui/','https://appassets.androidplatform.net/ui/')
base='https://appassets.androidplatform.net/ui/'
dest='wss://games.example.invalid/v1/play'
games='isles lantern rift kitchen sky hockey drift tanks bastion crates links fleet pairs counter realm orbit beat'.split()
land=games[:5]+['drift']
release=zipfile.ZipFile(apk)
asset={f[7:]:f for f in release.namelist() if f.startswith('assets/')}
assert set(asset).issuperset(['app.js','style.css','index.html'])
assert dest.encode() in release.read(asset['app.js'])
assert 'wss://' in csp and base in csp
assert b'arcadeQA' not in release.read(asset['app.js']) and b'127.0.0.1' not in release.read(asset['app.js'])
verbose=os.getenv('VERBOSE')
faults=[];sockets={};tasks=set()
def fault(*msg):
 print('ERROR',str(msg)[:350],flush=True);faults.append(msg)
async def load(route):
 url=route.request.url
 name=url[len(base):] if url.startswith(base) else ''
 if name not in asset:
  fault('unexpected request',url[:100]);await route.abort();return
 h={'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin'}
 await route.fulfill(status=200,body=release.read(asset[name]),content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream',headers=h)
async def bridge(route,p,queue):
 try:
  async with websockets.connect('ws://127.0.0.1:'+str(int(os.getenv('QA_PORT',4316)))+'/v1/play') as sock:
   sockets[p]=sock
   async def forward():
    while True:
     item=await queue.get()
     if item is None:
      await sock.close()
      return
     await sock.send(item)
   sender=asyncio.create_task(forward())
   try:
    async for msg in sock:route.send(msg)
   finally:
    sender.cancel()
    with contextlib.suppress(asyncio.CancelledError,websockets.ConnectionClosed):await sender
 except websockets.ConnectionClosed:pass
 except Exception as e:fault('bridge',type(e).__name__,str(e)[:130])
 finally:
  with contextlib.suppress(Exception):await route.close(code=1000,reason='test')
def start_bridge(route,p):
 # Install BEFORE returning from the route hook. Otherwise Chromium can
 # send the first message while the harness is still opening localhost.
 queue=asyncio.Queue()
 route.on_message(queue.put_nowait)
 route.on_close(lambda *args:queue.put_nowait(None))
 t=asyncio.create_task(bridge(route,p,queue));tasks.add(t);t.add_done_callback(tasks.discard)
async def browser(play):
 return await play.chromium.launch(executable_path='/usr/bin/chromium',headless=True,
 args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
async def create(b,slot):
 p=await b.new_page(viewport={'width':393,'height':852},is_mobile=True,has_touch=True,device_scale_factor=1)
 p.set_default_timeout(29000)
 p.on('console',lambda m:fault(m.type,m.text) if m.type=='error' else (print(m.type,m.text[:90]) if verbose else None))
 p.on('pageerror',lambda e:fault(e.stack))
 await p.route("**/*",load)
 await p.route_web_socket(dest,lambda route:start_bridge(route,p))
 await p.goto(base+'index.html')
 await p.locator('.spot').wait_for()
 await p.locator('.dot.ok').first.wait_for()
 assert not await p.evaluate("Boolean(window.arcadeQA)")
 return p
async def tap(p,k):
 sel=p.locator('[data-action="'+k+'"]:visible').first
 await sel.tap()
async def shot(p,name):
 await asyncio.sleep(.16)
 await p.screenshot(path=out/('release-'+name+'.png'),animations='disabled')
async def lobby(p,q,k):
 await tap(p,'detail/'+k);await tap(p,'create/'+k)
 code=await p.locator('.copycode strong').inner_text()
 await tap(q,'join')
 await q.locator('#code').fill(code)
 await q.locator('#enter button').tap()
 await q.locator('.room-code').wait_for()
 await asyncio.sleep(.17)
 await tap(p,'ready');await tap(q,'ready')
 await asyncio.gather(*(board(j,k) for j in [p,q]))
async def board(p,k):
 await p.wait_for_selector('#board')
 if k in land:await p.set_viewport_size({'width':844,'height':390})
 await p.locator('#count').wait_for(state='hidden',timeout=37000)
 await asyncio.sleep(.35)
 assert await p.locator('#board').is_visible()
async def quit(p):
 await tap(p,'menu')
 await tap(p,'quit')
 await tap(p,'leave')
 await p.set_viewport_size({'width':393,'height':852})
 await p.locator('.spot').wait_for()
async def point(p,x,y):
 b=await p.locator('#board').bounding_box()
 await p.touchscreen.tap(b['x']+b['width']*x/1280,b['y']+b['height']*y/720)
async def smoke(p,q,k):
 await lobby(p,q,k)
 await shot(p,k+'-net')
 if k=='hockey':
  await sockets[q].close()
  await q.locator('#pause').wait_for(state='visible')
  await q.locator('#pause').wait_for(state='hidden')
  await shot(q,k+'-rejoin')
 await quit(p)
 await q.set_viewport_size({'width':393,'height':852})
 await q.locator('.room-code').wait_for()
 await tap(q,'quit');await tap(q,'leave')
 await q.locator('.spot').wait_for()
 print('room',k,'ok',len(faults),flush=True)
async def practice(p,k,i):
 await tap(p,'detail/'+k)
 await tap(p,'practice/'+k)
 await tap(p,'solo'+str(i%2)+'/'+k)
 await board(p,k)
 await shot(p,k+'-cpu')
 await quit(p)
 print('practice',k,i,flush=True)
async def main():
 async with async_playwright() as play:
  b=await browser(play)
  try:
   p,q=await asyncio.gather(create(b,0),create(b,1))
   await shot(p,'home')
   for k in sys.argv[1:] or ['hockey','rift','drift','kitchen','lantern','isles']:
    await smoke(p,q,k)
   if not sys.argv[1:]:
    for idx,k in enumerate(games):await practice(p,k,idx)
  except:
   for idx,c in enumerate(b.contexts):
    for j in c.pages:
     print((await j.locator('body').inner_text())[:220])
     await shot(j,'fail'+str(idx))
   raise
  finally:
   await b.close()
 assert not faults,faults[:1]
if __name__=='__main__':asyncio.run(main())
