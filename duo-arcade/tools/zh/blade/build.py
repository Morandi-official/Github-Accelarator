"""Localize dialogue from the supplied self-contained SWF without changing AVM2 code.

Usage: python3 tools/zh/blade/build.py INPUT.swf OUTPUT.swf
"""
from pathlib import Path
from struct import pack
from xml.etree import ElementTree as ET
import argparse
import hashlib
import re

from lines import LINES, DYNAMIC

HERE = Path(__file__).resolve().parent
SOURCE_SHA256 = '85ef58fee0dcf25e25ec878e99da9e4b589251c99072168f5eb516af532a07ed'
# String pool indices linked to Level1..Level12 by Controller's initializer.
LEVEL_STRINGS = [130,133,136,132,135,129,131,140,139,134,137,138]
FONT_ID = 64901
SPEECH = re.compile(r'(<BaddieDef_(\d+)_(main|almostDead|dead)Speech\s+data=")([^"]*)(")')
ui = lambda b: int.from_bytes(b,'little')

def uint(n):
    b=bytearray()
    while n>=128:
        b.append((n & 127)|128)
        n>>=7
    b.append(n)
    return b

def readnum(b,p):
    value=0
    for i in range(5):
        v=b[p]
        value|=(v&127)<<(i*7)
        p+=1
        if v<128:break
    return value,p

def tags(d):
    p=8+((d[8]>>3)*4+12)//8+4
    while p<len(d):
        start=p
        packed=ui(d[p:p+2])
        p+=2
        size=packed&63
        if size==63:
            size=ui(d[p:p+4])
            p+=4
        yield packed>>6,start,p,d[p:p+size]
        p+=size

def tag(code,b):
    return pack('<HI',(code<<6)|63,len(b))+b

def checklayout(text,small=False):
    for page in text.replace('<BR>','^').split('|'):
        lines=page.split('^')
        if len(lines)>(1 if small else 3) or max(map(len,lines))>(8 if small else 9):
            raise ValueError('Text may not fit speech field: '+page)

def level(number,source):
    stage=LINES[number].copy()
    def replace(m):
        if not m[4]:return m[0]
        key=m[2]+m[3][0]
        dest=stage.pop(key)
        if dest.count('|')!=m[4].count('|'):
            raise ValueError('Dialogue page mismatch: '+m[4])
        checklayout(dest,m[3]!='main')
        return m[1]+dest+m[5]
    result=SPEECH.sub(replace,source)
    if stage or ET.fromstring(result).tag!='FighterLevel':
        raise ValueError(f'Untranslated lines at level {number}')
    return result

def abc_pool(data):
    p=data.index(0,4)+5
    for pool in range(2):
        count,p=readnum(data,p)
        for _ in range(1,count):_,p=readnum(data,p)
    count,p=readnum(data,p)
    p+=8*max(count-1,0)
    count,p=readnum(data,p)
    for idx in range(1,count):
        start=p
        size,p=readnum(data,p)
        yield idx,start,p,data[p:p+size]
        p+=size

def rewrite_abc(data):
    replacements={src.encode('utf-8'):dest for src,dest in DYNAMIC.items()}
    out=bytearray()
    prev=0
    levels=0
    for idx,start,offset,raw in abc_pool(data):
        if idx in LEVEL_STRINGS:
            levels+=1
            result=level(LEVEL_STRINGS.index(idx)+1,raw.decode('utf-8'))
        elif raw in replacements:
            result=replacements.pop(raw)
            checklayout(result)
        else:
            continue
        text=result.encode('utf-8')
        out.extend(data[prev:start])
        out.extend(uint(len(text)))
        out.extend(text)
        prev=offset+len(raw)
    if replacements or levels!=12:
        raise ValueError('Unexpected script constant pool')
    return out+data[prev:]

def edit_text(b):
    # Keep field bounds, colour, line spacing and alignment. Bind an isolated
    # CJK subset, avoiding any font ID or name changes in the source artwork.
    field=ui(b[:2])
    p=2+((b[2]>>3)*4+12)//8
    flags=b[p:p+2]
    if field==1374:
        initial='你的得分为 0'
    else:
        align='left' if field==1503 else 'center'
        initial=f'<p align="{align}"><font face="Duo Speech SC" size="12" color="#4c3c2c"></font></p>'
    if not (flags[0]&1 and flags[0]&128 and flags[1]&1):
        raise ValueError('Edit field no longer uses embedded glyphs')
    return b[:p+2]+pack('<H',FONT_ID)+b[p+4:p+20]+initial.encode('utf-8')+b'\0'

def build(data):
    if hashlib.sha256(data).hexdigest()!=SOURCE_SHA256:
        raise ValueError('Expected the supplied self-contained offline edition of Double Edged')
    font=(HERE/'DuoSpeechSC.font3').read_bytes()
    notice=(HERE/'OFL.txt').read_bytes()
    if ui(font[:2])!=FONT_ID:raise ValueError('Unexpected font resource')
    out=bytearray()
    cursor=0
    added=False
    fields=set()
    for code,start,p,b in tags(data):
        if code==82:
            replacement=tag(code,rewrite_abc(b))
        elif code==37 and ui(b[:2]) in {1374,1503,2935}:
            replacement=tag(code,edit_text(b))
            fields.add(ui(b[:2]))
            if not added:
                name=pack('<H',FONT_ID)+b'Duo Speech SC\0'+notice+b'\0'
                replacement=tag(75,font)+tag(88,name)+replacement
                added=True
        else:
            continue
        out.extend(data[cursor:start])
        out.extend(replacement)
        cursor=p+len(b)
    out.extend(data[cursor:])
    if len(fields)!=3:raise ValueError('Incomplete text fields')
    out[4:8]=pack('<I',len(out))
    return bytes(out)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    if a.source.resolve()==a.output.resolve():
        p.error('Use a separate output path for the translation')
    data=build(a.source.read_bytes())
    a.output.parent.mkdir(exist_ok=True,parents=True)
    a.output.write_bytes(data)
    print('Localized 12 levels, 142 dialogue fields, 5 dynamic messages. Size:',len(data))

if __name__=='__main__':main()
