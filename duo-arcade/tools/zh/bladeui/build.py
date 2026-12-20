"""Translate Double Edged offline menu graphics. Usage: python3 build.py input.swf output.swf"""
import argparse
import os
import struct
import zlib
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
from avm import ABC, LABELS, glyph_classes

def h(n):
    return struct.pack("<H",n)

def i(n):
    return struct.pack("<I",n)

def word(d,at=0):
    return int.from_bytes(d[at:at+2],"little")

def blocks(data,p):
    while p<len(data):
        hdr = word(data,p)
        p += 2
        n = hdr & 63
        if n==63:
            n = int.from_bytes(data[p:p+4],"little")
            p += 4
        if p+n>len(data):
            raise ValueError("Truncated SWF")
        yield hdr>>6,data[p:p+n]
        p += n

def block(k,data):
    return h(k*64+min(63,len(data)))+(i(len(data)) if len(data)>=63 else b'')+data

class Bits:
    def __init__(self):
        self.s = ""
    def put(self,v,n):
        self.s += format(v & ((1<<n)-1),f'0{n}b')
        return self
    def group(self,values):
        n = max(abs(x).bit_length() for x in values)+1
        self.put(n,5)
        for x in values:
            self.put(x,n)
        return self
    def done(self):
        s = self.s+"0"*(-len(self.s)%8)
        return int(s,2).to_bytes(len(s)//8,'big')

def bounds(d):
    n = d[2]>>3
    s = ''.join(format(b,'08b') for b in d[2:2+(n*4+12)//8])[5:]
    return [(int(s[j:j+n],2)-int(s[j])*(1<<n))/20 for j in range(0,n*4,n)]

def shape(idx,bitmap,width,height,x=0,y=0,scale=1):
    x,y,w,t = [round(20*a) for a in (x,y,width/scale,height/scale)]
    rect = Bits().group([x,x+w,y,y+t]).done()
    matrix = Bits().put(1,1).group([round(20*65536/scale)]*2).put(0,1).group([x,y]).done()
    fill = b'\x01\x41'+h(bitmap)+matrix+b'\0'
    edges = Bits().put(0x10,8).put(5,6).group([x,y]).put(1,1)
    for axis,delta in [(0,w),(1,t),(0,-w),(1,-t)]:
        n = abs(delta).bit_length()+1
        edges.put(3,2).put(n-2,4).put(0,1).put(axis,1).put(delta,n)
    return block(2,h(idx)+rect+fill+edges.put(0,6).done())

def lossless(idx,image):
    r,g,b,a = image.convert("RGBa").split()
    argb = Image.merge("RGBA",(a,r,g,b)).tobytes()
    return block(36,h(idx)+b'\5'+h(image.width)+h(image.height)+zlib.compress(argb,9))

def plate(idx,bid,image,x=0,y=0,scale=1):
    return lossless(bid,image)+shape(idx,bid,*image.size,x,y,scale)

@lru_cache(None)
def font(px,serif=False):
    default = "/usr/share/fonts/opentype/noto/Noto"+("Serif" if serif else "Sans")+"CJK-Bold.ttc"
    path = os.getenv("BLADE_SERIF" if serif else "BLADE_SANS",default)
    return ImageFont.truetype(path,px,index=2 if path.endswith('.ttc') else 0)

def ink(text,px,serif=False):
    f = font(px,serif)
    left,top,right,bottom = f.getbbox(text)
    mask = Image.new("L",(right-left,bottom-top))
    ImageDraw.Draw(mask).text((-left,-top),text,font=f,fill=255)
    return mask.crop(mask.getbbox())

def stamp(canvas,mask,x,y,colour):
    if isinstance(colour,str):
        colour = Image.new("RGBA",mask.size,colour)
    part = colour.copy()
    part.putalpha(mask)
    canvas.alpha_composite(part,(int(round(x)),int(round(y))))

def text(canvas,s,x,y,px,colour,maxw=None):
    m = ink(s,px)
    if maxw and m.width>maxw:
        m = m.resize((maxw,m.height),Image.Resampling.LANCZOS)
    stamp(canvas,m,x-m.width/2,y-m.height/2,colour)

def gold(s,w,h,title=False):
    # Match the original ivory-to-bronze highlight bands and dark carved edge.
    outline = max(2,round(h*.045))
    mask = ink(s,h*3,title)
    target_w = w-2*outline-3
    if title:
        target_w = min(target_w,round(h*3.9))
    mask = mask.resize((target_w,h-2*outline-3),Image.Resampling.LANCZOS)
    plain = Image.new('L',(w,h))
    plain.paste(mask,((w-target_w)//2,outline))
    ext = plain.filter(ImageFilter.MaxFilter(2*outline+1))
    tile = Image.new('RGBA',(w,h))
    stamp(tile,ext,0,2,"#431d09")
    stamp(tile,ext,0,0,"#501d10")
    stamp(tile,plain,0,2,"#96330c")
    gradient = Image.new("RGBA",(1,h))
    for y in range(h):
        colour = next(c for stop,c in [(.23,"#fffde5"),(.38,"#ffe8a1"),(.55,"#ffcc54"),
                                        (.68,"#f69c32"),(.86,"#d26422"),(1,"#ffc24b")] if y/h<=stop)
        ImageDraw.Draw(gradient).point((0,y),colour)
    stamp(tile,plain,0,0,gradient.resize((w,h)))
    if title:
        light = ImageChops.subtract(plain,ImageChops.offset(plain,2,2))
        dark = ImageChops.subtract(plain,ImageChops.offset(plain,-2,-2))
        stamp(tile,light,0,0,"#fff6cf")
        stamp(tile,dark,0,0,"#a6400a")
    return tile

def custom_glyphs():
    chars = sorted({c for s in LABELS.values() for c in s if not c.isascii()})
    out = bytearray()
    symbols = bytearray(h(len(chars)))
    for n,c in enumerate(chars):
        idx = 50000+3*n
        tile = gold(c,57 if c!="！" else 27,60)
        out += plate(idx+1,idx,tile,scale=3)
        sprite = block(26,b'\6'+h(1)+h(idx+1)+b'\2\0')+block(1,b'')+block(0,b'')
        out += block(39,h(idx+2)+h(1)+sprite)
        symbols += h(idx+2)+("Text_None_"+c).encode()+b'\0'
    out += block(82,i(1)+b'BladeChineseGlyphs\0'+glyph_classes(chars))
    return out+block(76,symbols)

CAPTIONS = {
    1011:'轻点攻击键加入\n双人请依次加入',1014:'原版外设扩展',1032:'跳跃',1033:'攻击',1034:'移动',1041:'准备！',
    1377:'排行榜仅在官网开放\n\n离线版不提供联网排名',
    3875:'啊！我的雕像！',
    3915:'按下要绑定的按键\n即可替换闪烁的键位',3916:'玩家一按键',3917:'玩家二按键',
    3918:'跳跃',3919:'攻击',3920:'移动',3923:'重置按键',3924:'重置按键',
    3928:'在左侧路线中\n选择已解锁的关卡\n\n或点击「开始游戏」\n从第一关出发',
    3934:'攻',3935:'跳',3936:'攻',3937:'跳',3939:'攻',3940:'跳',
    3941:'↑',3942:'←',3943:'↓',3944:'→',
    3945:'玩家一',3946:'玩家二',
    3949:'并肩击退神话中的敌军和怪物\n\n左手推摇杆移动，右手点按\n攻击或跳跃，连点攻击可连击\n\n同时按攻击和跳跃发动强击\n对白出现时点攻击继续',
    3950:'NITROME 出品\nWWW.NITROME.COM',3951:'游戏程序',3952:'音乐',3953:'美术',
    4089:'本关得分',4090:'总得分',4091:'轻点按钮继续冒险',4096:'轻点重试，再战一次',4099:'最终得分',
    4113:'轻点「继续」返回战斗',4115:'设备连接已中断\n请重新连接或退出游戏',
}
def caption(idx,d):
    l,r,t,b = bounds(d)
    w,h = round(r-l),round(b-t)
    scale = 3
    image = Image.new("RGBA",(w*scale,h*scale))
    fill = "#51281b" if idx!=3924 else "#801c0f"
    lines = CAPTIONS[idx].split('\n')
    px = 12 if h<=12 else 13
    for j,line in enumerate(lines):
        if line:
            y = h*(j+.5)/len(lines)
            text(image,line,image.width/2,y*scale,px*scale,fill,image.width)
    # Centre the new touch symbols in their original rectangular key caps.
    l -= {3934:3,3935:3,3936:3,3937:3,3939:4,3940:4,3941:3,
          3942:2,3943:3,3944:4}.get(idx,0)
    return image,l,t,scale

def tooltip(label,w,h):
    canvas = Image.new("RGBA",(w*3,h*3))
    d = ImageDraw.Draw(canvas)
    x = w*3//2
    d.rounded_rectangle((1,1,w*3-2,h*3-6),radius=8,fill="white",outline="#341906",width=3)
    d.polygon([(x-6,h*3-10),(x+6,h*3-10),(x,h*3-1)],fill="#341906")
    text(canvas,label,x,21,31,"#261604")
    return canvas.resize((w,h),Image.Resampling.LANCZOS)


def mobile_join(d):
    """Keep the keyboard listeners and rebinding controls; suppress the two pre-join key hints."""
    out = bytearray(d[:4])
    for typ,part in blocks(d,4):
        if typ==26 and part[0]==0x26 and word(part,3)==1009:
            # An invisible colour transform on the pre-join text field only.
            end = part.index(b'__',5)
            alpha = Bits().put(1,2).put(2,4).put(0,8).done()
            part = bytes([part[0]|8])+part[1:end]+alpha+part[end:]
        out += block(typ,part)
    return out

def touchy(idx,data):
    """Identify the original optional extension without asking users to connect or install it."""
    w,h = word(data,3),word(data,5)
    im = Image.new("RGBA",(w*3,h*3))
    if idx in (1101,1104,1111):
        assert data[2]==5
        a,r,g,b = Image.frombytes('RGBA',(w,h),zlib.decompress(data[7:])).split()
        art = Image.merge("RGBa",(r,g,b,a)).convert("RGBA")
        ImageDraw.Draw(art).rectangle((35,0,157,14),fill=(0,0,0,0))
        label = "原 版 外 设 扩 展"
        f = font(37)
        width = f.getlength(label)
        ImageDraw.Draw(im).text((288-width/2,19),label,font=f,fill="#fff6e9",anchor='lm',
                                stroke_width=5,stroke_fill="#ad0042")
        art.alpha_composite(im.resize((w,h),Image.Resampling.LANCZOS))
        return art
    if idx==1131:
        labels = ["原版外设扩展","Nitrome Touchy","", "该扩展原用于连接手机或平板，",
                  "提供额外的多人控制与全屏显示。", "", "本版已提供触屏操作，无需外设。",
                  "请返回游戏，使用屏幕上的摇杆和按键。"]
        for j,line in enumerate(labels):
            if line:
                text(im,line,w*1.5,54+j*72,44 if j==0 else 36,"#5e391e")
    else:
        text(im,{1120:"取消",1123:"切换全屏",1126:"切换全屏"}[idx],w*1.5,h*1.5,38,
             "#fff9df" if idx==1126 else "#532111")
    return im.resize((w,h),Image.Resampling.LANCZOS)

def main(src,dst):
    swf = src.read_bytes()
    if swf[:3]==b'CWS':
        swf = b'FWS'+swf[3:8]+zlib.decompress(swf[8:])
    assert swf[:3]==b'FWS' and src.resolve()!=dst.resolve()
    p = 8+((swf[8]>>3)*4+12)//8+4
    parts = list(blocks(swf,p))
    # The vector logo uses a matching bitmap in alternate interaction states.
    extension = next(d for k,d in parts if k==36 and word(d)==1101)
    out = bytearray(swf[:p])
    seen = set()
    new_id = 55000
    for k,d in parts:
        idx = word(d)
        if k==82 and not seen.intersection({'abc'}):
            p = d.index(0,4)+1
            abc = ABC(d[p:])
            out += block(k,d[:p]+abc.localized())
            out += custom_glyphs()
            seen.add("abc")
        elif k==11 and idx in CAPTIONS:
            img,x,y,s = caption(idx,d)
            out += plate(idx,new_id,img,x,y,s)
            new_id += 1
            seen.add(idx)
        elif k==39 and idx in (1042,1044,1070,1096):
            out += block(k,mobile_join(d))
        elif k==2 and idx==1097:
            art = touchy(1101,extension).crop((0,0,194,42))
            out += plate(idx,new_id,art)
            new_id += 1
        elif k==36 and idx in (1101,1104,1111,1120,1123,1126,1131):
            out += lossless(idx,touchy(idx,d))
        elif k==36 and idx in (3891,3894,3888):
            w,ht = word(d,3),word(d,5)
            if idx==3888:
                img = Image.new("RGBA",(w,ht))
                for j,label in enumerate(["双刃","战士"]):
                    m = gold(label,w,ht,True).getchannel("A").resize((w,ht//2)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
                    stamp(img,m,0,j*(ht//2),"#6e5741")
            else:
                img = gold("双刃" if idx==3891 else "战士",w,ht,True)
            out += lossless(idx,img)
        elif k==36 and idx in (3659,3668,3677):
            out += lossless(idx,tooltip({3659:'音乐',3668:'音效',3677:'暂停'}[idx],word(d,3),word(d,5)))
        elif k in (2,22,32) and idx in (4145,4153,4161,4119):
            l,r,t,b = bounds(d)
            label = {4145:"首领现身",4153:"开战！",4161:"过关！",4119:"关卡"}[idx]
            w = round(r-l)
            img = gold(label,w*2,round(b-t)*2)
            if idx==4119:
                # The hyphen is part of the same shape as the original STAGE legend.
                # The independent digits are animated by the SWF in the next layer.
                img = Image.new("RGBA",(w*2,round(b-t)*2))
                img.alpha_composite(gold(label,238,84),(64,2))
                ImageDraw.Draw(img).rectangle((408,42,445,61),fill="#b6460f",outline="#431d09",width=4)
            out += plate(idx,new_id,img,l,t,2)
            new_id += 1
        elif k==74 and idx in CAPTIONS:
            # CSMTextSettings applies only to the replaced DefineText, never its new shape.
            continue
        else:
            out += block(k,d)
    assert not (set(CAPTIONS)-seen) and "abc" in seen
    out[4:8] = i(len(out))
    dst.write_bytes(out)

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("input",type=Path)
    ap.add_argument("output",type=Path)
    args=ap.parse_args()
    main(args.input,args.output)
