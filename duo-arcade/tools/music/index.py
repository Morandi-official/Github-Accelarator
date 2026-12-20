from pathlib import Path
from motifs import titles
import json,struct,sys
web=Path(__file__).resolve().parents[2]/'web'
rooms=json.loads((web/'score-rooms.json').read_text())
titles=[titles[i] for i in (0,24,25,26,27,28,29)]
songs={}
for i,r in enumerate(rooms):
  code=r['id']+'-'+str(r['zone'])
  def duration(k):
    p=web/'score'/(code+'-'+str(k)+'.ogg')
    if not p.exists() and '--partial' in sys.argv:return 0
    with p.open('rb') as h:
       head=h.read(48)
       assert head[28:35]==b'\x01vorbis' and struct.unpack('<BI',head[39:44])==(2,44100)
       h.seek(-65536,2)
       end=h.read()
       last=end.rindex(b'OggS')
       assert end[last+5]&4
       seconds=struct.unpack_from('<Q',end,last+6)[0]/44100
       assert 30<seconds<120,p
       return round(seconds,2)
  songs[code]=[r['game'],r['title'],[duration(k) for k in range(len(titles[i].split()))]]
(web/'timings.js').write_text('export const timing='+json.dumps(songs,ensure_ascii=False,indent=1)+';\n')
print(len(songs),sum(len(d) for _,_,d in songs.values()),round(sum(sum(d) for _,_,d in songs.values())/60,2),'min')
