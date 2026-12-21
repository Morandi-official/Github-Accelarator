"""Read APK bytes, enforce packaged CSP and asset types, test rendered release-app and both seats.
The WSS route here uses an isolated local QA server. The package is not changed."""
import asyncio,sys,zipfile,os,re,contextlib,json,mimetypes,time
from pathlib import Path
from urllib.parse import unquote
from playwright.async_api import async_playwright
import websockets
out=Path('inspections')
apk=Path(os.getenv('APK','lab/candidate.apk'))
source=Path('android/src/cn/twoplay/arcade/LocalSite.java').read_text()
# Read the same literal concatenations as Android, including separate policies
# for the game lobby and local movie frame. Do not evaluate Java expressions.
constants={}
for key,expression in re.findall(r'static final String (\w+) = ((?:"[^"]*"|\w+)(?:\s*\+\s*(?:"[^"]*"|\w+))*)\s*;',source):
 constants[key]=''.join(token[1:-1] if token.startswith('"') else constants[token] for token in re.findall(r'"[^"]*"|\w+',expression))
csp=constants['CSP']
flash_csp=constants['FLASH_CSP']
base='https://appassets.androidplatform.net/ui/'
dest='wss://games.example.invalid/v1/play'
games='blade ice conquest sky bastion drift'.split()
movies=('blade','ice')
land=['sky','drift','conquest',*movies]
release=zipfile.ZipFile(apk)
asset={f[7:]:f for f in release.namelist() if f.startswith('assets/')}
assert set(asset).issuperset(['app.js','style.css','index.html'])
assert dest.encode() in release.read(asset['app.js'])
assert 'wss://' in csp and base in csp
assert 'frame-src '+base+'flash/runtime.html;' in csp and 'unsafe-eval' not in csp
assert "script-src "+base+"flash/ 'wasm-unsafe-eval';" in flash_csp
assert "connect-src "+base+"flash/" in flash_csp and 'wss://' not in flash_csp and "'unsafe-eval'" not in flash_csp
assert b'arcadeQA' not in release.read(asset['app.js']) and b'127.0.0.1' not in release.read(asset['app.js'])
verbose=os.getenv('VERBOSE')
faults=[];sockets={};tasks=set();snapshots={};commands={};frames={};call_audio={};call_video={}
def fault(*msg):
 print('ERROR',str(msg)[:350],flush=True);faults.append(msg)
def console(m):
 # This exact legacy advertising request is rejected by Ruffle before
 # a fetch. An actual request to any unbundled resource still fails below.
 if 'Error during movie loading' in m.text and 'BlockedHost("*.mochiads.com")' in m.text:return
 if m.type=='error':fault(m.type,m.text)
 elif verbose:print(m.type,m.text[:90])
mime={'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm',
      '.swf':'application/x-shockwave-flash','.xml':'application/xml'}
async def load(route):
 url=route.request.url
 name=unquote(url[len(base):].partition('?')[0]) if url.startswith(base) else ''
 runtime=url==constants['RUNTIME']
 if route.request.method!='GET' or name not in asset or (name.endswith('.html') and name!='index.html' and not runtime):
  fault('unexpected request',url[:100]);await route.abort();return
 h={'Content-Security-Policy':flash_csp if runtime else csp,'X-Frame-Options':'SAMEORIGIN' if runtime else 'DENY',
    'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin',
    'Referrer-Policy':'no-referrer','Permissions-Policy':('camera=(self), microphone=(self)' if name=='index.html' else 'camera=(), microphone=()')+', geolocation=(), payment=(), usb=()'}
 content_type=mime.get(Path(name).suffix.lower()) or mimetypes.guess_type(name)[0] or 'application/octet-stream'
 await route.fulfill(status=200,body=release.read(asset[name]),content_type=content_type,headers=h)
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
     if isinstance(item,str):
      v=json.loads(item)
      if v.get('t')=='i':commands.setdefault(p,[]).append(v['a'])
     await sock.send(item)
   sender=asyncio.create_task(forward())
   try:
    async for msg in sock:
     if isinstance(msg,str):
      frame=json.loads(msg)
      if frame.get('t')=='snap':snapshots[p]=frame['s']
     elif msg[:1]==b'C':
      bucket=call_audio if msg[1] in (2,5) else call_video
      bucket[p]=bucket.get(p,0)+1
     elif msg[:1]==b'F' and msg[1] in (1,3,4):
      frames[p]=frames.get(p,0)+1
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
 args=(['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'] if '--calls' in sys.argv else [])+['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding',
       '--disable-gpu-compositing','--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
async def create(b,slot,storage=None):
 p=await b.new_page(storage_state=storage,viewport={'width':393,'height':852},is_mobile=True,has_touch=True,device_scale_factor=1)
 p.set_default_timeout(29000)
 p.on('console',console)
 p.on('pageerror',lambda e:fault(e.stack))
 await p.route("**/*",load)
 await p.route_web_socket(dest,lambda route:start_bridge(route,p))
 if '--cinema' in sys.argv:
  await p.add_init_script("""window.br=[];window.prepared=true;window.Duo={cinemaReady:()=>window.prepared,cinema:(s,k,v)=>{window.sessionID=s;br.push({k,v})},buzz(){},landscape(){},edgeToEdge(){},capturePrompt(){return false}}""")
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
async def movie_ready(p):
 # Only the host owns the child frame. Give WASM time to start before
 # capturing the canvas or exiting the room during a cold load.
 await p.wait_for_function("""() => {
  const frame=document.querySelector('iframe[src="flash/runtime.html"]')
  const canvas=frame?.contentWindow?.duoMovie?.surface()
  return canvas?.width===550 && [400,550].includes(canvas.height)
 }""",timeout=35000)
 await asyncio.sleep(.5)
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
 commands.clear();snapshots.clear()
 before=frames.get(q,0)
 await lobby(p,q,k)
 if k in movies:
  await movie_ready(p)
  for _ in range(160):
   if frames.get(q,0)>before+2:break
   await asyncio.sleep(.1)
  assert frames.get(q,0)>before+2,'missing guest video'
  await shot(q,k+'-guest')
 await shot(p,k+'-net')
 if k=='conquest':await siege(p,q)
 if k=='drift':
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
 await tap(p,'solo'+str(0 if k in movies else i%2)+'/'+k)
 await board(p,k)
 if k in movies:await movie_ready(p)
 await shot(p,k+'-cpu')
 await quit(p)
 print('practice',k,i,flush=True)
async def talk(p,q):
 game='ice' if '--ice' in sys.argv else 'blade'
 # Two independent synthetic devices. Test signed assets with the Android
 # frame policies and an actual game + video + audio in the same room.
 async def do(j,k):await j.locator('[data-cmd="'+k+'"]:visible').first.tap()
 await tap(p,'friends')
 await p.locator('[data-action^="create/"]').first.tap()
 code=await p.locator('.copycode strong').inner_text()
 await tap(q,'join');await q.fill('#code',code);await q.locator('#enter button').tap()
 await q.locator('.room-code').wait_for()
 await p.locator('.lineup .absent').wait_for(state='hidden')
 await tap(p,'call');await do(p,'video');await do(q,'video')
 for page in (p,q):
  await page.wait_for_function('() => document.querySelector(".cw-stage canvas").width>100&&document.querySelector(".cw-silhouette").hidden')
  await do(page,'close')
 await tap(p,'chooseNew');await tap(p,'detail/'+game);await tap(p,'choose/'+game)
 await q.locator('.roomcard').filter(has_text='坏蛋冰淇淋' if game=='ice' else '双刃战士').wait_for()
 await tap(p,'ready');await tap(q,'ready')
 await asyncio.gather(board(p,game),board(q,game))
 await movie_ready(p)
 call_video.clear();call_audio.clear();frames.clear()
 for i in range(120):
  if all(call_video.get(j,0)>2 and call_audio.get(j,0)>3 for j in [p,q]) and frames.get(q,0)>2:break
  await asyncio.sleep(.15)
 else:raise RuntimeError('Missing concurrent media')
 await shot(q,'call-mini')
 await q.locator('.cw-move').tap()
 assert not await q.locator('.cw-settings').is_visible()
 await shot(q,'call-compact')
 await do(q,'more')
 await q.locator('.cw-options select').select_option('1')
 assert await q.evaluate('localStorage.getItem("duo_callQuality")==="1"')
 await shot(q,'call-landscape')
 for kind,n in [('game',19),('call',74)]:
  slider=q.locator('#duocall [data-level="'+kind+'"]')
  await slider.fill(str(n))
  assert await q.evaluate('(k)=>localStorage.getItem("duo_level-"+k)',kind)==str(n)
 await do(q,'end')
 await p.locator('#duocall').wait_for(state='hidden')
 assert not faults,faults[:2]
 print(game,'Signed assets: simultaneous call audio/video, game, orientation, faders and hangup OK',flush=True)
async def blade_controls(b,p):
 await tap(p,'detail/blade')
 for n in range(7):
  await tap(p,'myths/'+str(n))
  assert str(n+1)+' / 7' in await p.locator('.myth-page').inner_text()
 await tap(p,'close')
 await tap(p,'arrange')
 await p.locator('.ba-turned').wait_for()
 await p.set_viewport_size({'width':844,'height':390})
 await p.locator('.ba-turned').wait_for(state='hidden')
 async def drag(x,y,x2,y2):
  await p.mouse.move(x,y);await p.mouse.down()
  await p.mouse.move(x2,y2,steps=6);await p.mouse.up()
 async def keys():
  return await p.evaluate("JSON.parse(localStorage.getItem('duo_prefs')||'{}').bladeKeys||null")
 await drag(774,298,695,294)
 await shot(p,'blade-layout')
 await p.locator('.ba-save').tap()
 saved=await keys()
 assert saved and len(saved)==3 and saved[0][0]<.45,saved
 await p.set_viewport_size({'width':393,'height':852})
 # Recreate the client from persistent storage without copying session state.
 state=await p.context.storage_state()
 await p.context.close()
 p=await create(b,0,state)
 await tap(p,'detail/blade');await tap(p,'practice/blade');await tap(p,'solo0/blade')
 await board(p,'blade')
 await movie_ready(p)
 f=p.frames[1]
 await f.wait_for_function("duoMovie.surface()?.width===550")
 await f.evaluate("window.events=[];window.addEventListener('keydown',e=>events.push(e.code),true)")
 await p.touchscreen.tap(695,294)
 await asyncio.sleep(.15)
 assert 'Comma' in await f.evaluate('events'), 'saved attack button was inactive'
 await tap(p,'menu');await tap(p,'arrange')
 await p.locator('.ba-reset').tap();await tap(p,'close')
 assert await keys()==saved
 await tap(p,'menu');await tap(p,'arrange')
 await p.locator('.ba-reset').tap();await p.locator('.ba-save').tap()
 assert await keys() is None
 await quit(p)
 print('Blade: seven myths, rotated editor, saved hitbox, cancel and reset OK',flush=True)

async def cinema(p,q):
 # The bridge reports Android player samples and a synthetic browsing image.
 # WebView UI, signed application assets, calls, protocol and relay are real.
 async def bt(j,name):
  await j.locator('[data-bt="'+name+'"]:visible').first.tap()
 async def inject(j,name,value):
  await j.evaluate('([k,v])=>window.duoBT(sessionID,k,k==="sample"?{...v,stamp:Date.now()}:v)',[name,value])
 await p.evaluate('window.prepared=false')
 await tap(p,'cinema');await shot(p,'cinema-first')
 assert await p.locator('[data-bt=local]').is_visible()
 assert not await p.locator('[data-bt=create]').count()
 await bt(p,'close')
 await p.evaluate('window.prepared=true')
 await tap(p,'cinema');await shot(p,'cinema-intro')
 await bt(p,'create')
 code=await p.locator('.copycode strong').inner_text()
 await tap(q,'join');await q.fill('#code',code);await q.locator('#enter button').tap()
 await q.locator('.room-code').wait_for()
 await p.locator('.lineup .absent').wait_for(state='hidden')
 await tap(p,'call')
 for j in (p,q):await j.locator('[data-cmd="video"]:visible').first.tap()
 for j in (p,q):
  await j.wait_for_function('() => document.querySelector(".cw-stage canvas").width>100&&document.querySelector(".cw-silhouette").hidden')
  await j.locator('[data-cmd=close]').tap()
 await q.evaluate('window.prepared=false')
 await tap(p,'cinema');await bt(p,'invite')
 await q.locator('[data-bt=local]').wait_for()
 assert not await q.locator('[data-bt=accept]').count()
 assert await q.evaluate('br.length===0')
 await bt(q,'close')
 await p.locator('#cinema').wait_for(state='hidden')
 await q.evaluate('window.prepared=true')
 await tap(p,'cinema');await shot(p,'cinema-invite')
 await bt(p,'invite');await bt(q,'accept')
 for j,role in ((p,'host'),(q,'guest')):
  await j.wait_for_function('(name)=>br.some(v=>v.k==="begin"&&v.v===name)',arg=role)
  await j.set_viewport_size({'width':844,'height':390})
 call_audio.clear();call_video.clear()
 await inject(p,'surface',True);await inject(p,'mode','browse')
 await p.wait_for_function('()=>br.some(v=>v.k==="rects" && JSON.parse(v.v).length===2)')
 await bt(p,'menu');await bt(p,'keys');await bt(p,'k23')
 assert await p.evaluate('br.some(v=>v.k==="key"&&v.v==="23")')
 for color in ('#3a4593','#45bac8','#eab032'):
  frame=await p.evaluate("""color=>{
   const c=document.createElement('canvas');c.width=1024;c.height=480;
   const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,1024,480);
   return c.toDataURL('image/jpeg').split(',')[1]
  }""",color)
  prev=await q.locator('.bt-screen').get_attribute('src')
  await inject(p,'jpeg',frame)
  await q.wait_for_function('(prev)=>{const e=document.querySelector(".bt-screen");return e.src!==prev && e.naturalWidth===1024}',arg=prev)
  await asyncio.sleep(.18)
 # Once the guest acknowledges an unchanged frame it needs no retransmit.
 await asyncio.sleep(.6)
 prev=await q.locator('.bt-screen').get_attribute('src')
 await inject(p,'jpeg',frame);await asyncio.sleep(.35)
 assert prev and await q.locator('.bt-screen').get_attribute('src')==prev
 await bt(p,'menu');await bt(p,'hide')
 await q.locator('.bt-screen').wait_for(state='hidden')
 await inject(p,'jpeg',frame);await asyncio.sleep(.25)
 assert not await q.locator('.bt-screen').get_attribute('src')
 await bt(p,'menu');await bt(p,'hide')
 await inject(p,'mode','player')
 s=dict(id='vod:BV1xx411c79H:13:0',bvid='BV1xx411c79H',aid=2,cid=13,ep=0,room=0,live=False,
        ready=True,speed=1,ms=12000,duration=450000,play=True,running=True)
 await inject(p,'sample',s)
 await q.wait_for_function('()=>br.some(v=>v.k==="open" && JSON.parse(v.v).cid===13)')
 await inject(q,'surface',True);await inject(q,'mode','player')
 await inject(q,'sample',dict(s,ms=1800))
 await q.wait_for_function('()=>br.some(v=>v.k==="adjust" && JSON.parse(v.v).ms>=12000)')
 for n in range(14):
  if n%4==0:await inject(p,'sample',dict(s,ms=28000,play=False,running=False))
  await asyncio.sleep(.115)
  await inject(q,'sample',dict(s,ms=12400+115*n))
  if await q.evaluate('br.some(v=>v.k==="adjust" && JSON.parse(v.v).ms===28000 && !JSON.parse(v.v).play)'):break
 else:raise AssertionError('Missing pause/seek command')
 await inject(p,'mode','browse')
 await q.wait_for_function('()=>br.some(v=>v.k==="browse")')
 await inject(q,'surface',False)
 for j in (p,q):assert call_audio.get(j,0)>0 and call_video.get(j,0)>0
 await bt(q,'menu');await bt(q,'end')
 for j in (p,q):
  await j.locator('#cinema').wait_for(state='hidden')
  assert await j.locator('#duocall').is_visible()
  assert await j.evaluate('br.some(v=>v.k==="end")')
 await q.locator('.cw-move').tap();await q.locator('[data-cmd=end]').first.tap()
 await p.locator('#duocall').wait_for(state='hidden')
 assert not faults,faults[:2]
 print('Cinema: two consenting clients, concurrent call, screen changes, shield, remote, follow, seek/pause and exit OK.')


async def main():
 async with async_playwright() as play:
  b=await browser(play)
  try:
   p,q=await asyncio.gather(create(b,0),create(b,1))
   if '--cinema' in sys.argv:return await cinema(p,q)
   if '--calls' in sys.argv:return await talk(p,q)
   if '--blade-controls' in sys.argv:return await blade_controls(b,p)
   await shot(p,'home')
   for k in sys.argv[1:] or games:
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
