"""Regenerate the OFL Simplified Chinese subset using Noto Sans CJK SC.

Optional maintainer command: python3 font.py [NotoSansCJK-Regular.ttc]
Requires fonttools. The regular SWF build uses only the standard library.
"""
from pathlib import Path
from struct import pack
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.cu2quPen import Cu2QuPen
from lines import LINES,DYNAMIC

def bits(*coords):
    return max((v if v>=0 else ~v).bit_length()+1 for v in coords)

class Bits:
    def __init__(self):
        self.fields = []
    def write(self,v,w):
        assert -(1<<(w-1))<=v<(1<<w)
        self.fields.append(format(v & ((1<<w)-1),f'0{w}b'))
    def build(self):
        s=''.join(self.fields)
        s+='0'*(-len(s)%8)
        return int(s,2).to_bytes(len(s)//8,'big')

class Glyph(BasePen):
    def __init__(self,scale):
        super().__init__(None)
        self.scale=scale
        self.records=Bits()
        self.points=[(0,0)]
        self.pos=(0,0)
    def pt(self,p):
        point=(round(self.scale*p[0]), -round(self.scale*p[1]))
        self.points.append(point)
        return point
    def _moveTo(self,p):
        self.pos=self.first=self.pt(p)
        width=bits(*self.pos)
        self.records.write(3,6) # StyleChange, FillStyle0, MoveTo
        self.records.write(width,5)
        for v in self.pos: self.records.write(v,width)
        self.records.write(1,1)
    def line(self,q):
        if self.pos==q: return
        delta=q[0]-self.pos[0],q[1]-self.pos[1]
        width=max(2,bits(*delta))
        self.records.write(3,2)
        self.records.write(width-2,4)
        self.records.write(1,1)
        for v in delta: self.records.write(v,width)
        self.pos=q
    def _lineTo(self,p): self.line(self.pt(p))
    def _qCurveToOne(self,a,b):
        c,q=self.pt(a),self.pt(b)
        d=c[0]-self.pos[0],c[1]-self.pos[1],q[0]-c[0],q[1]-c[1]
        w=max(2,bits(*d))
        self.records.write(2,2)
        self.records.write(w-2,4)
        for v in d:self.records.write(v,w)
        self.pos=q
    def _closePath(self):
        self.line(self.first)
    def shape(self):
        self.records.write(0,6)
        return b'\x10'+self.records.build()
    def bounds(self):
        x,y=zip(*self.points)
        v=min(x),max(x),min(y),max(y)
        w=bits(*v)
        rect=Bits()
        rect.write(w,5)
        for value in v: rect.write(value,w)
        return rect.build()

def generate(path):
    face=TTFont(path,fontNumber=2)
    if face['name'].getDebugName(1)!='Noto Sans CJK SC':
        raise ValueError('Expected Noto Sans CJK SC at index 2')
    chars=set(''.join(DYNAMIC.values())+''.join(v for stage in LINES.values() for v in stage.values()))
    chars.update(chr(i) for i in range(32,127))
    chars=sorted(chars)
    cmap=face.getBestCmap()
    glyphs=face.getGlyphSet()
    scale=20480/face['head'].unitsPerEm
    shapes,adv,bounds=[],[],[]
    for ch in chars:
        gly=glyphs[cmap[ord(ch)]]
        out=Glyph(scale)
        gly.draw(Cu2QuPen(out,max_err=1.5))
        shapes.append(out.shape())
        adv.append(round(gly.width*scale))
        bounds.append(out.bounds())
    n=len(chars)
    offsets=[4*(n+1)]
    for shape in shapes:
        offsets.append(offsets[-1]+len(shape))
    family=b'Duo Speech SC\x00'
    payload=(
        pack('<HBBB',64901,0x8c,4,len(family))+family+pack('<H',n)
        +pack('<'+str(n+1)+'I',*offsets)+b''.join(shapes)
        +''.join(chars).encode('utf-16le')
        +pack('<hhh',17800,2680,0)
        +pack('<'+str(n)+'h',*adv)
        +b''.join(bounds)+pack('<H',0)
    )
    Path(__file__).with_name('DuoSpeechSC.font3').write_bytes(payload)
    print(len(chars),'characters,',len(payload),'bytes')

if __name__=='__main__':
    generate(sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')
