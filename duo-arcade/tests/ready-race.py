"""Hold player two's Ready button while the server confirms player one."""
import os,asyncio,importlib.util
from pathlib import Path
os.environ.setdefault('APK','release/DuoPlay.apk')
spec=importlib.util.spec_from_file_location('apkflow',Path(__file__).with_name('apk-flow.py'))
h=importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)
async def trial(b,i):
 p,q=await asyncio.gather(h.create(b,0),h.create(b,1))
 try:
  w,t=[(320,568),(768,1024),(393,852),(360,640)][i%4]
  await q.set_viewport_size(dict(width=w,height=t))
  await h.tap(p,'detail/bastion')
  await h.tap(p,'create/bastion')
  code=await p.locator('.copycode strong').inner_text()
  await h.tap(q,'join')
  await q.locator('#code').fill(code)
  await q.locator('#enter button').tap()
  await q.locator('.room-code').wait_for()
  btn=q.locator('[data-action=ready]')
  await btn.scroll_into_view_if_needed()
  box=await btn.bounding_box()
  cd=await q.context.new_cdp_session(q)
  pt={'x':box['x']+box['width']*.75,'y':box['y']+box['height']*.5,'id':1}
  await cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[pt]})
  await h.tap(p,'ready')
  await q.locator('.player small.ready').wait_for(timeout=6000)
  await asyncio.sleep(.08)
  b2=await btn.bounding_box()
  await cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  await asyncio.sleep(1.5)
  ok=await p.locator('#board').is_visible() and await q.locator('#board').is_visible()
  print(w,t,'button_y',round(box['y']),round(b2['y']),'started',ok,'errors',len(h.faults),flush=True)
  assert ok and not h.faults
  await cd.detach()
  await h.quit(p)
 finally:await asyncio.gather(p.close(),q.close())
async def main():
 async with h.async_playwright() as pl:
  b=await h.browser(pl)
  try:
   for i in range(int(os.getenv('CASES','4'))):await trial(b,i)
  finally:await b.close()
asyncio.run(main())
