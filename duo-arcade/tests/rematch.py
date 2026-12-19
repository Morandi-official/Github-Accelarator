from playwright.sync_api import sync_playwright,expect
from subprocess import Popen,PIPE
import json
hub=Popen(['node','tests/rematch-hub.mjs'],stdin=PIPE,stdout=PIPE,text=True)
port=int(hub.stdout.readline())
def reply(line):
 hub.stdin.write(line+'\n');hub.stdin.flush();return hub.stdout.readline().strip()
def tap(p,k):
 p.locator(f'[data-action="{k}"]:visible').first.tap()
def wait(p,k):
 p.locator(f'[data-action="{k}"]:visible').first.wait_for()
def join(p,q):
 tap(p,'detail/hockey');tap(p,'create/hockey')
 code=p.locator('.copycode strong').inner_text()
 tap(q,'join')
 q.fill('#code',code)
 q.locator('#enter button').tap()
 wait(q,'ready')
 tap(p,'ready');tap(q,'ready')
 def active(page):page.wait_for_function("window.arcadeQA?.room?.phase==='play'")
 active(p);active(q)
 return code
def check(p,q):
 p.locator('.dot.ok').first.wait_for()
 code=join(p,q)
 # Two simultaneous movement inputs, 90/s combined, release must survive
 p.evaluate("""async()=>{
 const s=arcadeQA.session
 for(let j=0;j<246;j++){
    s.action({x:240+j%99,y:855})
    await new Promise(r=>setTimeout(r,11))
 }
 s.action({x:240,y:865})
 }""")
 p.wait_for_function('arcadeQA.session.fx.ack>=247')
 print('dual stream stop ack',reply('status'))
 assert reply('end')=='ok'
 wait(p,'again');wait(q,'again')
 p.screenshot(path='inspections/outcome.png')
 tap(p,'again')
 p.wait_for_function("arcadeQA.room.players[0].ready")
 assert q.locator('[data-action=again]').is_visible()
 tap(p,'again')
 p.wait_for_function("!arcadeQA.room.players[0].ready")
 tap(q,'again');tap(p,'again')
 for x in [p,q]:x.wait_for_function("arcadeQA.room?.round===2&&arcadeQA.room.phase==='play'")
 assert reply('end')=='ok'
 wait(p,'again');wait(q,'again')
 tap(q,'chooseNew')
 wait(p,'table')
 assert p.locator('.verdict').inner_text()
 tap(p,'table');wait(p,'ready')
 assert p.locator('.copycode strong').inner_text()==code
 tap(q,'friends');wait(q,'ready')
 tap(p,'ready');tap(q,'ready')
 p.wait_for_function("arcadeQA.room?.round===3&&arcadeQA.room.phase==='play'")
 assert reply('end')=='ok'
 wait(p,'again');wait(q,'again')
 tap(p,'leave')
 wait(q,'table')
 assert '已离开' in q.locator('[data-action=table]').inner_text()
 tap(q,'table');wait(q,'ready')
 tap(q,'quit');tap(q,'leave')
 tap(p,'me');tap(p,'profile')
 assert p.locator('.pick.locked').count()<=10
 tap(p,'avatar/11')
 assert '节奏' in p.locator('#avatar-hint').inner_text()
 tap(p,'avatar/10')
 p.screenshot(path='inspections/mask-progression.png')
 p.locator('#profile-form button').tap()
 p.locator('.dot.ok').first.wait_for(state='attached',timeout=3500) if p.locator('.dot.ok').count() else None
 tap(p,'home')
 p.locator('.dot.ok').first.wait_for()
 code=join(p,q)
 assert q.evaluate('arcadeQA.room.players[0].avatar')==10
 assert p.evaluate("JSON.parse(localStorage.duo_life).online")==3
 assert json.loads(reply('status'))['errors']==0
 print('rematch, cancel, change, leave, 3 game rewards, upload chosen mask, network OK')
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
 errors=[]
 def page():
    p=b.new_page(viewport={'width':375,'height':810},is_mobile=True,has_touch=True)
    p.add_init_script("window.WebSocket=class extends WebSocket{constructor(url){super(url.replace(':4316/',':"+str(port)+"/'))}}")
    p.on('pageerror',lambda msg:errors.append(str(msg)))
    p.set_default_timeout(14000);p.goto('http://127.0.0.1:4315/')
    return p
 try:
    p=page();q=page();check(p,q)
    assert not errors,errors[:2]
 except:
    print(errors[:3])
    for i,x in enumerate([p,q]):
      print(x.locator('body').inner_text()[:220])
      x.screenshot(path=f'inspections/rematch-fail{i}.png')
    raise
 finally:
    b.close();hub.stdin.close();hub.wait(timeout=12)
