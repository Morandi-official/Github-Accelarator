from playwright.sync_api import sync_playwright
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':960,'height':540},has_touch=True)
 errors=[]
 p.on('pageerror',lambda msg:errors.append(str(msg)))
 p.goto('http://127.0.0.1:4315/lab.html?game=lantern&frame=0')
 p.wait_for_function('window.lab!=null')
 p.evaluate("""async()=>{
    const {startAt}=await import('./games/lantern/campaign.js')
    window.jump=idx=>{
      const {st,fx,snap}=lab,init=startAt(7801,idx)
      for(const k of Object.keys(st))delete st[k]
      delete st._atlas;Object.assign(st,init)
      snap();snap();fx.alpha=1;fx.mem={}
    }
 }""")
 def tap(x,y):p.touchscreen.tap(x*.75,y*.75)
 for j in range(8):
    p.evaluate('n=>jump(n*20)',j)
    p.wait_for_function('j=>lab.fx.mem.paint?.n===j && lab.fx.mem.paint.image.naturalWidth && lab.fx.now-lab.fx.mem.paint.time>.4',arg=j,timeout=3200)
    p.screenshot(path=f'inspections/sakura-opening-{j}.png')
 p.evaluate('()=>{lab.st.dialog=null;lab.snap()}')
 tap(1104,51);tap(699,114)
 assert p.evaluate('lab.fx.mem.open&&lab.fx.mem.tab===2')
 p.screenshot(path='inspections/lantern-book.png')
 tap(1015,185)
 for j in range(7,-1,-1):
    p.wait_for_function('j=>lab.fx.mem.gallery&&lab.fx.mem.paint?.n===j&&lab.fx.mem.paint.image.naturalWidth',arg=j,timeout=3600)
    if j>0:tap(185,635)
 tap(1113,639)
 p.wait_for_function('lab.fx.mem.paint.n===1')
 p.screenshot(path='inspections/lantern-paper.png')
 tap(664,335)
 assert p.evaluate('lab.fx.mem.clean')
 tap(664,335)
 tap(140,66)
 assert p.evaluate('lab.fx.mem.open&&!lab.fx.mem.gallery')
 assert not errors,errors
 print('8 x full plate, journal controls, clean gallery, navigation ok')
 b.close()
