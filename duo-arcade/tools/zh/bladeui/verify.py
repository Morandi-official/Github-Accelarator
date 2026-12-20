"""Verify the localized SWF keeps all original gameplay bytecode and stage payloads."""
import argparse
from pathlib import Path
import zlib
from build import ABC, CAPTIONS, LABELS, blocks, glyph_classes, word

def inspect(path):
    data = path.read_bytes()
    if data[:3]==b'CWS':
        data = b'FWS'+data[3:8]+zlib.decompress(data[8:])
    assert len(data)==int.from_bytes(data[4:8],"little")
    pos = 8+((data[8]>>3)*4+12)//8+4
    abc = []
    tags = {}
    for k,d in blocks(data,pos):
        if k==82:
            abc.append(d[d.index(0,4)+1:])
        else:
            tags.setdefault((k,word(d)),[]).append(d)
    return data[8:pos],abc,tags

def verify(source,localized):
    hdr,abc,tags = inspect(source)
    hdr2,abc2,tags2 = inspect(localized)
    assert hdr==hdr2 and len(abc)==1 and len(abc2)==2
    original = ABC(abc[0])
    result = ABC(abc2[0])
    # No other methods or fields may have changed, even within the original DoABC.
    assert abc[0][original.end:original.start]==abc2[0][result.end:result.start]
    assert abc[0][original.stop:]==abc2[0][result.stop:]
    assert result.code.endswith(original.code)
    assert [s if s!=" VS " else " : " for s in original.words]==result.words[:len(original.words)]
    assert abc2[0]==original.localized()
    chars = sorted({c for s in LABELS.values() for c in s if not c.isascii()})
    assert abc2[1]==glyph_classes(chars)
    symbols = b"".join(d for (k,_),vals in tags2.items() if k==76 for d in vals)
    for n,ch in enumerate(chars):
        assert ("Text_None_"+ch+"\0").encode() in symbols
        assert (39,50002+3*n) in tags2
    for idx in CAPTIONS:
        assert (11,idx) not in tags2 and (2,idx) in tags2
    replaced = {
        2:{1097,4119}, 22:{4145,4153,4161}, 11:set(CAPTIONS), 74:set(CAPTIONS),
        36:{1101,1104,1111,1120,1123,1126,1131,3659,3668,3677,3888,3891,3894},
        39:{1042,1044,1070,1096},
    }
    for (tag,idx),val in tags.items():
        if idx not in replaced.get(tag,()):
            assert all(d in tags2.get((tag,idx),[]) for d in val), (tag,idx)
    print(f"Verified {len(chars)} new menu glyphs and {len(CAPTIONS)} static captions.")
    print("All original gameplay methods and embedded levels preserved.")

if __name__=="__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input",type=Path)
    parser.add_argument("output",type=Path)
    args = parser.parse_args()
    verify(args.input,args.output)
