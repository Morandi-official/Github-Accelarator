from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':375,'height':812},is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://127.0.0.1:4315/')
 p.locator('.spot').wait_for()
 games=p.evaluate("Array.from(document.querySelectorAll('.tile'),v=>v.dataset.action.split('/')[1])")
 assert len(games)==17
 for g in games:
    p.evaluate("k=>arcadeQA.handle('detail',k)",g)
    p.wait_for_function("[...document.querySelectorAll('.framethumb img')].filter(x=>x.naturalWidth).length===3")
    if g in ('lantern','rift','bastion'):
       p.evaluate("Promise.all([...document.querySelectorAll('.framethumb img')].map(x=>x.decode()))")
       p.wait_for_timeout(200)
       p.screenshot(path='inspections/gallery-'+g+'.png')
    p.locator('.framethumb').first.tap()
    for n in [0,1,2,0]:
       p.wait_for_function("name=>document.querySelector('#lightbox img')?.src.endsWith(name)&&document.querySelector('#lightbox img')?.naturalWidth",arg=f'{g}-{n}.webp')
       if n!=0 or len(p.locator('.imgclose').all())==1:
          p.locator('[data-action="photo/1"]').tap()
    p.evaluate('duoBack()')
    assert not p.locator('#lightbox').count() and p.locator('.actions').is_visible()
    p.evaluate('duoBack()')
    print('OK',g,flush=True)
 assert not errors,errors
 b.close()
