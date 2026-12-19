"""Check the real album decoder and PCM levels. --all requires all cuts, --first every opener."""
from argparse import ArgumentParser
from pathlib import Path
from statistics import median
from urllib.parse import urlsplit
import json
from playwright.sync_api import sync_playwright

args=ArgumentParser()
args.add_argument('--first',action='store_true',help='require and test the opening track of every region')
args.add_argument('--all',action='store_true',help='require and test every track')
args.add_argument('--follow',action='store_true',help='verify all tracks as the score renderer completes them')
opts=args.parse_args()
web=(Path(__file__).resolve().parents[1]/'web').resolve()
rooms=json.loads((web/'score-rooms.json').read_text())
expected={f"{room['id']}-{room['zone']}" for room in rooms}
def serve(route):
    loc=urlsplit(route.request.url)
    if loc.hostname!='localhost':
        return route.abort()
    if loc.path=='/':
        return route.fulfill(content_type='text/html',body='<button>Decode</button>')
    path=(web/loc.path.lstrip('/')).resolve()
    if web not in path.parents or not path.is_file():
        return route.abort()
    return route.fulfill(path=path,content_type='text/javascript' if path.suffix=='.js' else 'audio/ogg')

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-background-networking'])
    page=browser.new_page()
    page.route('**/*',serve)
    page.goto('http://localhost/')
    cdp=page.context.new_cdp_session(page)
    system=browser.new_browser_cdp_session()
    def collect():
        cdp.send('HeapProfiler.collectGarbage')
        procs=system.send('SystemInfo.getProcessInfo')['processInfo']
        rss=0
        for proc in procs:
            if proc['type']!='renderer':continue
            info=Path('/proc')/str(proc['id'])/'status'
            if not info.is_file():continue
            for line in info.read_text().splitlines():
                if line.startswith('VmRSS:'): rss+=int(line.split()[1])
        return round(rss/1024,1)
    sets=page.evaluate('''async()=>{
      const {recorded}=await import('/album.js'),{suites}=await import('/score-index.js');
      window.weak=[];
      document.querySelector('button').onclick=()=>{window.ctx=new AudioContext({sampleRate:48000});};
      window.readTrack=async ([id,zone,serial])=>{
        const start=performance.now();
        const a=await recorded({id,zone,serial,mood:'explore',ctx});
        if(!a||a.numberOfChannels!==2)throw Error('expected stereo');
        weak.push(new WeakRef(a));
        const cost=performance.now()-start;
        const l=a.getChannelData(0),r=a.getChannelData(1);
        let m=0,s=0,delta=0,dc=0,ll=0,rr=0;
        for(let i=0;i<l.length;i++){
          const x=l[i],y=r[i];
          if(Math.abs(x)>m)m=Math.abs(x);
          if(Math.abs(y)>m)m=Math.abs(y);
          ll+=x*x;rr+=y*y;delta+=(x-y)**2;dc+=x+y;
        }
        const rms=Math.sqrt((ll+rr)/(l.length*2));
        // Compare a short sample from each tenth of a second across all cuts.
        const sig=[];
        for(let i=0;i<l.length;i+=4800)sig.push(Math.round((l[i]+r[i])*16384));
        return {dur:a.duration,peak:m,rms,stereo:Math.sqrt(delta/l.length)/rms,
          balance:Math.sqrt(ll/rr),dc:Math.abs(dc/(l.length*2)),
          cost:Math.round(cost),MB:l.length*8/1048576,sig};
      };
      return suites;
    }''')
    assert set(sets)==expected,'album index and room manifest differ'
    page.click('button')
    page.wait_for_function("ctx.state==='running'")
    mem=[collect()]
    files=[]
    for group,titles in sets.items():
        assert titles and len(set(titles))==len(titles)
        for cut,title in enumerate(titles):
            if opts.first and cut and not opts.all: continue
            path=web/'score'/f'{group}-{cut}.ogg'
            if not path.is_file() and not (opts.first or opts.all or opts.follow): continue
            if not opts.follow: assert path.is_file() and path.stat().st_size>2048,path.name
            files.append((group,cut,title,path))
    assert files
    values=[];seen=set();review=[]
    waiting=sorted(files,key=lambda row:row[1])
    for i in range(len(files)):
        retries=0
        while True:
            index=next((n for n,row in enumerate(waiting) if row[3].is_file()),None)
            if index is not None:break
            retries+=1
            assert retries<90,'missing tracks '+str([row[3].name for row in waiting])
            page.wait_for_timeout(2500)
        group,cut,title,path=waiting.pop(index)
        key,zone=group.split('-')
        a=page.evaluate('x=>readTrack(x)',[key,int(zone),cut])
        signature=tuple(a.pop('sig'))
        assert signature not in seen,'repeated audio in '+path.name
        seen.add(signature)
        values.append(a)
        print(group,cut,title,round(a['dur'],2),'s',round(a['peak'],3),'peak',
              round(a['rms'],4),'rms',round(a['stereo'],3),'side',a['cost'],'ms',flush=True)
        assert 1<=a['dur']<=120 and .07<a['peak']<.55 and .018<a['rms']<.059,a
        if not (.7<a['balance']<1.43 and a['stereo']>.025 and a['dc']<.0008):
            review.append((path.name,a))
        if i%4==0 or i==len(files)-1:
            mem.append(collect())
            assert page.evaluate("weak.filter(w=>w.deref()).length")<=1,'decoded audio retained'
    def stats(k):
        vals=[a[k] for a in values]
        return [round(x,4) for x in (min(vals),median(vals),max(vals))]
    print(len(files),'cuts',round(sum(q['dur'] for q in values)/60,2),'min')
    for k in ('dur','rms','peak','balance','stereo','cost','MB'):print(k,stats(k))
    print('Renderer RSS (MiB) baseline/peak/end',mem[0],max(mem),mem[-1])
    print('Decoded buffers retained',page.evaluate('weak.filter(w=>w.deref()).length'))
    assert not review,review
    page.evaluate('ctx.close()')
    browser.close()
