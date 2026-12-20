"""Verify the four AVM2 movement guards against the user-provided SWF."""
from pathlib import Path
import sys, hashlib, zlib, itertools
sys.dont_write_bytecode = True
root=Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'tools/zh/ice'))
import build
def extract(data):
 b=zlib.decompress(data[8:])
 assert len(b)+8==int.from_bytes(data[4:8],'little')
 i=(5+4*(b[0]>>3)+7)//8+4
 return b[:i],list(build.tags(b,i))
def abc(data):
 return next(d for t,d in extract(data)[1] if t==82)
def expect_failure(fn, data):
 try: fn(data)
 except ValueError: return
 raise AssertionError('failed closed check missing')
def flip(data,pos):return data[:pos]+bytes([data[pos]^1])+data[pos+1:]
if not __debug__: raise SystemExit('Run without -O')
source=Path(sys.argv[1]) if len(sys.argv)>1 else root/'坏蛋冰淇淋_44369.swf'
src=source.read_bytes()
assert hashlib.sha256(src).hexdigest()==build.SOURCE_SHA256
a=abc(src)
b=build.patch_walk_guards(a)
assert len(a)==len(b)
def check_blocks(src, dst):
 offsets=[]
 for direction in (0x3c,0x3e,0x46,0x4b):
  orig=bytes.fromhex('60 97 03 24 02 b0 2a 12 09 00 00 29 5d 53 60')+bytes([direction])
  assert src.count(orig)==1
  pos=src.index(orig)
  offsets.append(pos)
  assert dst[pos+24:pos+37]==src[pos+24:pos+37]
  for fire,space,allowed in itertools.product([False,True],repeat=3):
   # Run the discrete opcodes in the new guard as extracted from the SWF.
   p=pos;stack=[];checked=0
   while p < pos+24:
    op=dst[p];p+=1
    if op==0xd0:stack.append('self')
    elif op==0x46:
     idx,p=build.read(dst,p)
     argc,p=build.read(dst,p)
     if idx==1471:
      assert argc==0 and stack.pop()=='self'
      stack.append(fire)
     else:
      assert idx==83 and argc==1 and stack.pop()==direction and stack.pop()=='self'
      checked+=1;stack.append(allowed)
    elif op==0x96:stack.append(not stack.pop())
    elif op==0x60:
     idx,p=build.read(dst,p)
     if idx==565:stack.append(space)
     else:assert idx==direction;stack.append(direction)
    elif op==0xa9:stack.append(int(stack.pop())|int(stack.pop()))
    elif op==0x12:
     distance=int.from_bytes(dst[p:p+3],'little',signed=True);p+=3
     if not stack.pop():p+=distance
    else:raise ValueError(op)
   assert not stack
   assert checked==int(not fire or space)
   assert p==pos+(24 if (not fire or space) and allowed else 31)
   assert dst[pos+31:pos+37]==bytes([0x5e,0x37,0x60,direction,0x68,0x37])
 mask=set(x for at in offsets for x in range(at,at+24))
 changes={i for i,(x,y) in enumerate(zip(src,dst)) if x!=y}
 assert changes<=mask
 print('All 32 direction, ice, previous-ice, walkable cases match. Four 24-byte sites',offsets,'changed bytes',len(changes))
 return offsets
positions=check_blocks(a,b)
for pos in positions:
 expect_failure(build.patch_walk_guards,flip(a,pos+15))
 expect_failure(build.patch_walk_guards,flip(a,pos+34))
for needle in ('46 bf 0b 00','60 b5 04 96 2a 12 05 00 00 29 60 b5 02 96','dc 11 04 03 0c 0d 74 d0 30 60 bc 02 24 01 ab','de 11 05 05 0c 0d c9 03'):
 expect_failure(build.patch_walk_guards,flip(a,a.index(bytes.fromhex(needle))+len(bytes.fromhex(needle))-1))
expect_failure(build.patch_walk_guards,b)
expect_failure(build.build,flip(src,-1))
print('14 deliberately altered inputs rejected.')
