"""Synthetic two-device call regression. Use only with the local dev page.
Start the web and room servers as described in the README. No real camera or
microphone is used. Playback of a camera test pattern is checked at both ends.
"""
import os, asyncio
from pathlib import Path
from playwright.async_api import async_playwright
base='http://127.0.0.1:'+str(int(os.environ.get('WEB_PORT',4315)))+'/'
port=int(os.environ.get('QA_PORT',4316))
out=Path(os.getenv('OUT','inspections'));out.mkdir(exist_ok=True,parents=True)
async def page(b,force):
 p=await b.new_page(viewport={'width':393,'height':852},is_mobile=True,has_touch=True)
 p.set_default_timeout(23000)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:print(m.type,m.text[:150]) if m.type=='error' else None)
 await p.add_init_script("""window.WebSocket=class extends WebSocket{
  constructor(){super("ws://127.0.0.1:%d/v1/play")}
 };
 window.tracks=[];const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
 navigator.mediaDevices.getUserMedia=async v=>{let s=await real(v);tracks.push(...s.getTracks());return s};
 """%port+("window.RTCPeerConnection=undefined;" if force else ""))
 await p.goto(base)
 await p.locator('.dot.ok').first.wait_for()
 return p
async def tap(p,k):
 await p.locator('[data-action="'+k+'"]:visible').first.tap()
async def call(p,k):
 await p.locator('[data-cmd="'+k+'"]:visible').first.tap()
async def shot(p,k):
 await p.screenshot(path=out/('phone-'+k+'.jpg'))
async def run(b,force):
 p,q=await asyncio.gather(page(b,force),page(b,force))
 await tap(p,'detail/drift');await tap(p,'create/drift')
 code=await p.locator('.copycode strong').inner_text()
 await tap(q,'join');await q.fill('#code',code);await q.locator('#enter button').tap()
 await q.locator('.room-code').wait_for()
 await p.wait_for_function('arcadeQA.room.players[1]?.online')
 await shot(p,'lobby')
 await tap(p,'call');await call(p,'video')
 await q.locator('[data-cmd=reject]').wait_for()
 assert await q.evaluate('!tracks.length')
 await shot(q,'incoming')
 await call(q,'reject')
 await p.wait_for_function('!arcadeQA.phone.s && tracks.every(t=>t.readyState==="ended")')
 await tap(p,'call');await call(p,'video');await call(q,'video')
 for j in (p,q):
  await j.wait_for_function('arcadeQA.phone.ready && arcadeQA.phone.s.connected && arcadeQA.phone.s.picture')
  path=await j.evaluate('arcadeQA.phone.s.relay?"relay":"direct"')
  if force or os.environ.get('REQUIRE_RTC'):assert path==('relay' if force else 'direct'),path
  if path=='relay':await j.wait_for_function('document.querySelector(".cw-stage canvas").width>100')
  else:await j.wait_for_function('document.querySelector(".cw-remote").videoWidth>0')
 print(path,'video ok',flush=True)
 await shot(p,path+'-simple')
 assert not await p.locator('.cw-settings').is_visible()
 assert await p.locator('.cw-buttons button:visible').count()==4
 await call(p,'more')
 await p.locator('[data-cmd=flip]').wait_for()
 for key,v in [('call',27),('game',0)]:
  await p.locator('#duocall input[data-level="'+key+'"]').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}",v)
 await asyncio.sleep(.2)
 assert await p.evaluate('Math.abs(arcadeQA.phone.s.output.gain.value-.27)<.01&&localStorage.getItem("duo_level-game")==="0"')
 assert await q.evaluate('arcadeQA.phone.s.output.gain.value===1')
 await call(p,'listen');await asyncio.sleep(.15)
 assert await p.evaluate('arcadeQA.phone.s.output.gain.value<.01')
 await call(p,'listen');await asyncio.sleep(.15)
 assert await p.evaluate('Math.abs(arcadeQA.phone.s.output.gain.value-.27)<.01')
 await p.locator('.cw-options select').select_option('4');assert await p.evaluate('arcadeQA.phone.s.tier===4');await asyncio.sleep(1);await shot(p,path)
 await call(q,'mic');await p.wait_for_function('arcadeQA.phone.s.peer.mute')
 await call(q,'mic');await call(p,'camera');await q.wait_for_function('!arcadeQA.phone.s.peer.video')
 await call(p,'camera');await q.wait_for_function('arcadeQA.phone.s.peer.video')
 await p.locator('.cw-options select').select_option('0');await call(p,'more');assert not await p.locator('.cw-settings').is_visible();await call(p,'close');await call(q,'close')
 await tap(p,'chooseNew');await tap(p,'detail/bastion');await tap(p,'choose/bastion')
 await q.wait_for_function("arcadeQA.room.game==='bastion'")
 await asyncio.sleep(.3)
 await tap(p,'ready');await tap(q,'ready')
 await p.wait_for_function("arcadeQA.room.phase==='play'")
 await shot(p,'play')
 for j in (p,q):assert await j.evaluate("arcadeQA.phone.ready && arcadeQA.phone.s.mini")
 await q.locator('.cw-move').tap();await call(q,'end')
 for j in (p,q):await j.wait_for_function('!arcadeQA.phone.s && tracks.every(t=>t.readyState==="ended")')
 await tap(p,'menu');await tap(p,'call');await call(p,'voice');await call(q,'voice')
 await p.wait_for_function('arcadeQA.phone.ready && arcadeQA.phone.s.connected')
 assert await p.evaluate('tracks.filter(t=>t.readyState==="live").every(t=>t.kind==="audio")')
 await p.evaluate("arcadeQA.visibility(true)")
 for j in (p,q):await j.wait_for_function('!arcadeQA.phone.s && tracks.every(t=>t.readyState==="ended")')
 await p.close();await q.close()
 print(path,'consent, camera, quality, mute, game switch, lobby, voice and teardown ok',flush=True)
errors=[]
async def main():
 async with async_playwright() as driver:
  b=await driver.chromium.launch(executable_path='/usr/bin/chromium',args=['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns','--no-sandbox','--disable-dev-shm-usage','--disable-gpu-compositing','--disable-accelerated-2d-canvas','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required'])
  try:
   for force in [False,True]:await run(b,force)
   assert not errors,errors
  except Exception:
   print(errors[:2])
   for i,c in enumerate(b.contexts):
    for p in c.pages:
     await shot(p,'fail'+str(i))
     print(await p.evaluate('''() => {let s=window.arcadeQA?.phone?.s;return [s?.phase,s?.pc?.connectionState,s?.picture,!!s?.relay]}'''))
   raise
  finally:await b.close()
asyncio.run(main())
