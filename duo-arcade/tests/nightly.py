"""Watch the shipped canvas over full campaigns with a synthetic player and real timers.
The pilot is attached only to the local QA module. Never to a production room or host."""
from playwright.sync_api import sync_playwright
import time,sys
errors=[]
def attach(p):
 p.add_init_script("""()=>{
 }""")
 p.on('pageerror',lambda e:errors.append('JS: '+str(e)[:200]))
 p.on('console',lambda m:errors.append(m.text[:140]) if m.type=='error' else None)
 p.goto('http://127.0.0.1:4315/')
 p.locator('.spot').wait_for()
 p.evaluate("""()=>{
   const prefs={music:true,sfx:true,haptic:false,reduce:false,fps30:true,quality:'low'}
   localStorage.setItem('duo_prefs',JSON.stringify(prefs))
 }""")
 p.reload();p.locator('.spot').wait_for()
 p.locator('[data-action="me"]').last.tap()
 p.evaluate("""async()=>{
    const {catalog}=await import('./catalog.js')
    for (const [id,g] of Object.entries(catalog)) {
       const step=g.step,draw=g.draw
       g.step=(s,dt)=>{
         let session=arcadeQA.session
         if(session?.solo&&session.state===s){
           const me=session.h
           const a=g.bot(s,me,dt)
           if(a!=null)g.input(s,me,a)
         }
         if(!s.result)step(s,dt)
       }
       g.draw=(c,s,f)=>{
          const before=performance.now()
          draw(c,s,f)
          const spent=performance.now()-before
          const v=window.watch
          v.n++;v.cost+=spent;v.slow+=spent>33;v.max=Math.max(v.max,spent)
       }
    }
    window.openGame=(name,seat)=>{
       const g=catalog[name]
       window.watch={n:0,slow:0,cost:0,max:0}
       arcadeQA.startPractice(name,seat)
       return !!g.landscape
    }
    window.progress=()=>{
       const r=arcadeQA.session
       if(!r)return {bad:'missing'}
       const v=window.watch
       const state={game:r.g.id,n:r.ticks,frame:v.n,avgMs:+(v.cost/Math.max(v.n,1)).toFixed(2),over33:v.slow,max:Math.round(v.max),stage:r.g.saveLabel?.(r.state),done:r.view?.result||null,mem:Math.round(performance.memory.usedJSHeapSize/1048576),active:r.active}
       window.watch={n:0,slow:0,cost:0,max:0}
       return state
    }
 }""")
def run(p,game,seat):
 print(time.strftime('%H:%M:%S'),game,'start',seat,flush=True)
 wide=p.evaluate('([g,i])=>openGame(g,i)',[game,seat])
 p.set_viewport_size({'width':844,'height':390} if wide else {'width':390,'height':844})
 start=time.monotonic();prev=0;report=0
 while True:
    p.wait_for_timeout(15000)
    metrics=p.evaluate('progress()')
    elapsed=time.monotonic()-start
    if elapsed>=report or metrics.get('done') or errors:
      print(time.strftime('%H:%M:%S'),int(elapsed),metrics,errors[:2],flush=True)
      report+=120
    if metrics.get('done'):
      p.locator('[data-action=again]').wait_for()
      p.screenshot(path='inspections/night-'+game+'-end.png')
      p.locator('[data-action=leave]').tap()
      p.set_viewport_size({'width':390,'height':844})
      p.locator('.spot').wait_for()
      break
    assert not errors,errors[-3:]
    assert metrics.get('active') and metrics['n']>prev,metrics
    if prev==0:p.screenshot(path='inspections/night-'+game+'-start.png')
    prev=metrics['n']
    assert elapsed<14300
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--enable-precise-memory-info'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.set_default_timeout(42000)
 try:
    attach(p)
    for j,g in enumerate(sys.argv[1:]):run(p,g,(j+1)%2)
    print('complete',len(sys.argv)-1,'games',flush=True)
 except:
    p.screenshot(path='inspections/night-fail.png')
    print(p.locator('body').inner_text()[:250])
    raise
 finally:b.close()
