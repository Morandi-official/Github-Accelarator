"""Check the dialogue build, SWF glyph coverage and preservation of game data."""
from pathlib import Path
from xml.etree import ElementTree as ET
import argparse
import re

from build import DYNAMIC, FONT_ID, LEVEL_STRINGS, LINES, abc_pool, build, tags, ui

def pool(d):
    abc, = (b for t,_,_,b in tags(d) if t==82)
    entries=list(abc_pool(abc))
    _,_,p,last=entries[-1]
    return {i:b for i,_,_,b in entries},abc[p+len(last):]

def glyphs(payload):
    assert payload[2] & 12 == 12
    pos=5+payload[4]
    count=ui(payload[pos:pos+2])
    pos+=2
    starts=[ui(payload[pos+i*4:pos+4+i*4]) for i in range(count+1)]
    codes=pos+starts[-1]
    points=[ui(payload[codes+i*2:codes+i*2+2]) for i in range(count)]
    assert points==sorted(set(points))
    chars=set()
    for i,c in enumerate(points):
        shape=payload[pos+starts[i]:pos+starts[i+1]]
        assert shape and shape[0]==16
        if c!=32:
            assert len(shape)>3, f'Empty shape for {chr(c)}'
        chars.add(chr(c))
    return chars

def verify(source,output):
    assert build(source)==output
    assert ui(output[4:8])==len(output)
    font, = (b for t,_,_,b in tags(output) if t==75 and ui(b[:2])==FONT_ID)
    chars=glyphs(font)
    for t,_,_,data in tags(output):
        if t==37 and ui(data[:2]) in (1374,1503,2935):
            p=4+((data[2]>>3)*4+12)//8
            assert ui(data[p:p+2])==FONT_ID
    before,old_code=pool(source)
    after,new_code=pool(output)
    assert old_code==new_code
    assert set(before)==set(after)
    used=set()
    tested=0
    dynamic=0
    pages=0
    def verify_text(text):
        nonlocal pages
        text=text.replace('<BR>','').replace('^','')
        pages+=text.count('|')+1
        text=text.replace('|','')
        assert text and not re.search('[A-Za-z]',text),text
        assert set(text)<=chars, (text,set(text)-chars)
        used.update(text)
    for idx,old in before.items():
        new=after[idx]
        if old.startswith(b'<FighterLevel>'):
            assert idx in LEVEL_STRINGS
            scene=ET.fromstring(old)
            translation=ET.fromstring(new)
            assert scene.tag==translation.tag and len(scene)==len(translation)
            for a,b in zip(scene,translation):
                assert a.tag==b.tag
                if a.tag.endswith('Speech') and a.attrib['data']:
                    assert a.attrib['data'].count('|')==b.attrib['data'].count('|')
                    verify_text(b.attrib['data'])
                    tested+=1
                else:
                    assert a.attrib==b.attrib, a.tag
        elif old in {k.encode() for k in DYNAMIC}:
            assert new.decode()==DYNAMIC[old.decode()]
            verify_text(new.decode())
            dynamic+=1
        else:
            assert old==new
    assert tested==142 and dynamic==5
    print(f'{len(LEVEL_STRINGS)} levels, {tested} populated dialogue fields, {dynamic} runtime messages, {pages} pages')
    print(f'{len(chars)} glyphs, {len(used)} distinct visible characters, no missing glyphs, no English words')
    print('All non-dialogue XML fields and AVM2 instructions unchanged.')

if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('input',type=Path)
    arg.add_argument('output',type=Path)
    args=arg.parse_args()
    verify(args.input.read_bytes(),args.output.read_bytes())
