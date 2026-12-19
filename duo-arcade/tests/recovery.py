import importlib.util
from pathlib import Path
import os,sys,time,asyncio
os.environ.setdefault('APK','release/DuoPlay.apk')
spec=importlib.util.spec_from_file_location('flow',Path(__file__).with_name('apk-flow.py'))
h=importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)
async def run():
 async with h.async_playwright() as pl:
    b=await h.browser(pl)
    try:
     x,y=await asyncio.gather(h.create(b,0),h.create(b,1))
     await h.lobby(x,y,'lantern')
     series=[]
     for j in range(int(os.getenv('CYCLES','72'))):
        p=x if j%2 else y
        peer=y if j%2 else x
        old=h.sockets[p]
        t=time.monotonic()
        if j%3==0:
            await p.evaluate('window.duoVisibility(true)')
            await peer.locator('#pause').wait_for(state='visible')
            await asyncio.sleep(.42)
            await p.evaluate('window.duoVisibility(false)')
        else:
            await old.close()
            await p.locator('#pause').wait_for(state='visible')
        for z in (p,peer):
            await z.locator('#pause').wait_for(state='hidden')
            assert await z.locator('#board').is_visible()
        if j%3!=0:assert old is not h.sockets[p]
        series.append(time.monotonic()-t)
        if j%6==0:print(time.strftime('%H:%M:%S'),j+1,round(series[-1],3),len(h.faults),flush=True)
        assert not h.faults
        await asyncio.sleep(float(os.getenv('PACE','28')))
     print('cycles',len(series),'average',sum(series)/len(series),'worst',max(series),'faults',len(h.faults),flush=True)
     await h.quit(x)
    finally:
     await b.close()
asyncio.run(run())
