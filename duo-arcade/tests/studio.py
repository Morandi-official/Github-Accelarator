from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import time,sys,json
def init(p):
 p.set_default_timeout(22000)
 p.goto('http://127.0.0.1:4315/')
 p.locator('[data-action=me]').last.tap()
 p.locator('[data-action=studio]').tap()
 expect(p.locator('.cut')).to_have_count(172)
def check(p):
 t=lambda k:p.locator(f'button[data-track="{k}"]').first
 shot=lambda name:p.screenshot(path=f'inspections/studio-{name}.png')
 p.wait_for_timeout(600)
 shot('initial')
 t('listen').tap()
 expect(p.locator('.spinning')).to_be_visible()
 p.wait_for_timeout(1260)
 assert p.locator('#at').inner_text()!='0:00'
 t('like').tap()
 t('next').tap()
 expect(p.locator('.spinning')).to_be_visible()
 t('prev').tap()
 expect(p.locator('.spinning')).to_be_visible()
 t('listen').tap()
 expect(p.locator('.spinning')).to_have_count(0)
 p.locator('#needle').fill('660')
 assert int(p.locator('#needle').input_value())==660
 t('listen').tap()
 expect(p.locator('.spinning')).to_be_visible()
 t('@lantern').tap()
 t('lantern-0-0').tap()
 expect(p.locator('.spinning')).to_be_visible()
 t('like').tap()
 shot('lantern')
 t('@heart').tap()
 expect(p.locator('.cut')).to_have_count(2)
 t('next').tap()
 expect(p.locator('.spinning')).to_be_visible()
 assert p.locator('#tune').inner_text()=='风与纸飞机'
 for _ in range(3):t('mode').tap()
 t('locate').tap()
 p.locator('#needle').fill('994')
 expect(p.locator('#tune')).not_to_have_text('风与纸飞机')
 p.evaluate('window.duoVisibility(true)')
 p.wait_for_timeout(670)
 val=p.locator('#at').inner_text()
 p.wait_for_timeout(1500)
 assert p.locator('#at').inner_text()==val
 p.evaluate('window.duoVisibility(false)')
 p.wait_for_timeout(1500)
 assert p.locator('#at').inner_text()!=val
 p.evaluate('window.duoBack()')
 expect(p.locator('.profile')).to_be_visible()
 p.locator('[data-action=studio]').tap()
 t('@heart').tap()
 expect(p.locator('.cut')).to_have_count(2)
 for n in range(14):p.evaluate("()=>document.querySelector('[data-track=next]').click()")
 expect(p.locator('.spinning')).to_be_visible()
 t('listen').tap()
 expect(p.locator('.spinning')).to_have_count(0)
 for w,h in [(320,603),(414,916),(800,1030)]:
    p.set_viewport_size({'width':w,'height':h})
    t('@all').tap()
    shot(str(w))
    assert p.locator('.scroll').evaluate("e=>e.scrollWidth<=e.clientWidth")
 print('Reading, seek, favorites, mode, next at end, background, Android back, rapid switches, narrow screens ok')
def mar(p):
 start=time.monotonic()
 p.locator('#listen').tap()
 expected=p.locator('.cut b').all_inner_texts()
 last=''
 seen=0
 when=0
 while time.monotonic()-start<5*3600:
    p.wait_for_timeout(8000)
    elapsed=int(time.monotonic()-start)
    data=p.evaluate("""()=>({name:document.querySelector('#tune').innerText,at:document.querySelector('#at').innerText,dur:document.querySelector('#dur').innerText,curr:document.querySelector('.current').dataset.track,active:!!document.querySelector('.spinning'),heap:performance.memory?.usedJSHeapSize})""")
    assert elapsed-when<152,data
    if last!=data['curr']:
      last=data['curr']
      print(time.strftime('%H:%M:%S'),seen,elapsed,data,flush=True)
      when=elapsed
      assert data['name']==expected[seen%len(expected)]
      seen+=1
      if seen==len(expected)+1:break
 assert seen==173,seen
 print('Full album loop OK',seen,elapsed,flush=True)
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-background-timer-throttling','--disable-dev-shm-usage','--disable-renderer-backgrounding'])
 p=b.new_page(viewport={'width':393,'height':852},is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda msg:errors.append(str(msg)))
 p.on('console',lambda m:errors.append(m.text[:110]) if m.type=='error' else None)
 try:
    init(p)
    if 'long' in sys.argv:mar(p)
    else:check(p)
    assert not errors,errors[:2]
 finally:
    if errors:print(errors[:3])
    p.screenshot(path='inspections/studio-last.png')
    b.close()
