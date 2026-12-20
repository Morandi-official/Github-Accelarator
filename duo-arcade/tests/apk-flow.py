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
games='isles lantern rift kitchen sky hockey drift tanks bastion crates links fleet pairs counter realm orbit beat conquest'.split()
land=games[:5]+['drift','conquest']
release=zipfile.ZipFile(apk)
asset={f[7:]:f for f in release.namelist() if f.startswith('assets/')}
assert set(asset).issuperset(['app.js','style.css','index.html'])
assert dest.encode() in release.read(asset['app.js'])
assert 'wss://' in csp and base in csp
assert b'arcadeQA' not in release.read(asset['app.js']) and b'127.0.0.1' not in release.read(asset['app.js'])
verbose=os.getenv('VERBOSE')
faults=[];sockets={};tasks=set();snapshots={};commands={}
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
     v=json.loads(item)
     if v.get('t')=='i':commands.setdefault(p,[]).append(v['a'])
     await sock.send(item)
   sender=asyncio.create_task(forward())
   try:
    async for msg in sock:
     frame=json.loads(msg)
     if frame.get('t')=='snap':snapshots[p]=frame['s']
     route.send(msg)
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
async def siege(p,q):
 # Different landscape aspect ratios and touch positions on the two seats.
 async def c(page,w,h,x,y):
  rect=await page.locator('#board').bounding_box()
  assert abs(rect['width']-w)<1 and abs(rect['height']-h)<1,rect
  await page.touchscreen.tap(x*h/720,y*h/720)
  await asyncio.sleep(.18)
 async def wait_both():
  for _ in range(90):
   if all(snapshots.get(j,{}).get('phase')==1 for j in (p,q)):return
   await asyncio.sleep(.1)
  raise RuntimeError('two independent locks did not start the battle')
 await p.set_viewport_size({'width':800,'height':360})
 await q.set_viewport_size({'width':873,'height':402})
 await asyncio.sleep(.4)
 for page,w,h in [(p,800,360),(q,873,402)]:
  width=w*720/h
  await c(page,w,h,width-124,660)
  await c(page,w,h,width/2,570)
 await c(p,800,360,1400,489)
 await c(q,873,402,1485,489)
 await c(q,873,402,1300,647)
 await c(p,800,360,1320,647)
 await wait_both()
 for page in (p,q):
  assert [x['f'] for x in snapshots[page]['p']]==[1,2]
 await c(p,800,360,1400,346)
 await c(q,873,402,1320,346)
 await c(p,800,360,434,250)
 await c(q,873,402,924,190)
 await asyncio.sleep(.8)
 for page,j in [(p,5),(q,9)]:
  assert any(a['t']=='command' and a['j']==j for a in commands[page]),commands[page]
 await shot(p,'conquest-battle')
 await sockets[q].close()
 await q.locator('#pause').wait_for(state='visible')
 await q.locator('#pause').wait_for(state='hidden')
 await asyncio.sleep(.3)
 z=snapshots[q]
 assert z['phase']==1 and [a['target'] for a in z['p']]==[5,9]
 assert all(any(u[1]==i and u[2]==i+1 and u[3]==0 for u in z['units']) for i in (0,1))
 await shot(q,'conquest-rejoin')
 print('conquest two viewports, independent factions, orders and reconnect OK',flush=True)
async def smoke(p,q,k):
 await lobby(p,q,k)
 await shot(p,k+'-net')
 if k=='conquest':await siege(p,q)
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
async def conquest_checkpoint(p):
 # Confirm that practice uses the packaged save and title functions.
 await tap(p,'detail/conquest')
 await tap(p,'practice/conquest')
 await tap(p,'solo0/conquest')
 await board(p,'conquest')
 for x,y in [(1187,660),(640,568),(1115,489),(1112,656),(1100,350)]:
  await point(p,x,y)
  await asyncio.sleep(.35)
 await quit(p)
 await tap(p,'detail/conquest')
 await tap(p,'practice/conquest')
 button=p.locator('[data-action="soloResume/conquest"]:visible')
 assert '兵临城下' in await button.inner_text(timeout=4000)
 await button.tap()
 await board(p,'conquest')
 await shot(p,'conquest-restore')
 await quit(p)
 print('conquest offline save and resume OK',flush=True)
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
   if 'conquest' in sys.argv[1:]:await conquest_checkpoint(p)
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
