#!/usr/bin/env python3
"""Localize the supplied 44369 build of Bad Ice-Cream and tune touch movement.

Requires Pillow + Noto Sans CJK Bold (Debian fonts-noto-cjk or set ICE_FONT).
Usage: python3 tools/zh/ice/build.py INPUT.swf OUTPUT.swf

The game stores dynamic text in custom bitmaps. Append one glyph per translated
phrase to the original sprite font and retarget display-string instructions.
Adjust four walk guards in Player.keyUpdate for first-frame touch movement.
Retain the control frames, tile collision rules, portal checks and sounds.
Fixed instructional DefineText labels are replaced by matching bitmap shapes.
"""
from __future__ import annotations
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont
import argparse
import hashlib
import os
import re
import struct
import zlib

SOURCE_SHA256 = "8e728a011aef59775f4136e64905a48b40619f79871468b516a43d74104da2cf"
FONT = os.environ.get("ICE_FONT", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc")
TEXT = {
    "click to lick": "点此开吃",
    "play": "开始游戏",
    "scores": "排行榜",
    "credits": "制作人员",
    "help": "玩法教学",
    "how many scoops?": "选择人数",
    "1 Player": "单人",
    "2 Players": "双人",
    "choose your flavour!": "选个喜欢的口味吧！",
    "player 1": "玩家一",
    "player 2": "玩家二",
    "1p": "一号",
    "2p": "二号",
    "back": "返回",
    "back to menu": "返回菜单",
    "back to title": "返回标题",
    "continue": "继续",
    "restart": "重新挑战",
    "game paused": "游戏暂停",
    "level select": "选择关卡",
    "level complete!": "顺利过关！",
    "congratulations!": "恭喜通关！",
    "total meltdown!": "冰淇淋全化了！",
    "draw!": "平局！",
    "player 1 wins!": "玩家一获胜！",
    "player 2 wins!": "玩家二获胜！",
    "Overall Player 1 Win!": "最终获胜：玩家一",
    "Overall Player 2 Win!": "最终获胜：玩家二",
    "Overall draw!": "最终打成平手！",
    "total score = 00000000": "总分 ",
    "Total Score = ": "总分 ",
    "score =": "得分",
    "YOUR SCORE IS ": "得分 ",
    "submit score": "提交分数",
    "submit": "提交",
    "clear": "清空",
    "name": "名字",
    "enter text": "得分 ",
    "message": "关卡 ",
    "Level ": "关卡 ",
    "help 1": "教学 1  移动",
    "help 2": "教学 2  造冰",
    "help 3": "教学 3  破冰",
    "help 4": "教学 4  收集",
    "help 5": "教学 5  躲避",
    "hot tiles": "炽热地砖",
    "Invisible blocks": "隐形冰墙",
    "Campfires": "营火",
    "Arrow Tiles": "箭头地砖",
    "art|jay d smith|jon annal|markus heinel": "美术|Jay D Smith|Jon Annal|Markus Heinel",
    "music|dave cowen": "音乐|Dave Cowen",
    "programming|ignat zuk|chris burt-brown": "程序|Ignat Zuk|Chris Burt-Brown",
}
FIXED = {
    4366: "排行榜仅在|nitrome.com 开放|点击前往官网|挑战最高分！",
    4378: "此游戏已启用网址锁定！|如果你看到这条消息，说明此版本|未经 Nitrome 事先授权，|被盗用并发布在其他网站上。|授权咨询请联系|enquiries@nitrome.com",
    4389: "返回选关",
    4397: "点“继续”回到游戏",
    4540: "按住左侧方向键移动|两位玩家各自控制一个冰淇淋",
    4656: "点右侧「造冰 · 破冰」键|向前筑起一道冰墙",
    4732: "面向冰墙，再点一次就能破冰",
    4755: "收集所有水果|就能过关！",
    4832: "小心躲开敌人，别被压扁！",
    4836: "地上的炽热地砖|会融化你造出的冰",
    4837: "碰到营火会丧命！|朝营火造冰|可以暂时灭火|趁机赶紧通过|小心火焰再次燃起！",
    4839: "冰墙遇到箭头地砖|就会沿着箭头转弯",
    4841: "敌人能穿过这些冰墙|你却过不去！",
    5317: "Nitrome 出品|www.nitrome.com",
}
# Signatures are unique in the pinned DoABC. Identically spelled frame names
# ("credits", "help", "play", ...) must NOT be changed in the constant pool.
DYNAMIC = {
    "Overall Player 1 Win!": "61d20110",
    "Overall Player 2 Win!": "61d20110",
    "Overall draw!": "61d20160",
    "Level ": "601066dc01",
    "YOUR SCORE IS ": "60eb01668f",
    "Total Score = ": "60b20260eb",
}


def vu(n):
    if n < 128:
        return bytes([n])
    return bytes([(n & 127) | 128]) + vu(n >> 7)


def read(d, i):
    a = 0
    for off in range(5):
        v = d[i + off]
        a |= (v & 127) << (7 * off)
        if v < 128:
            return a, i + off + 1
    raise ValueError("invalid SWF integer")


def parse_abc(d):
    i = d.index(b'\0', 4) + 5
    for mode in range(3):
        n, i = read(d, i)
        if mode == 2:
            i += 8 * (n - 1)
            break
        for _ in range(n - 1):
            _, i = read(d, i)
    count = i
    n, i = read(d, i)
    pos = i
    st = ['']
    for _ in range(n - 1):
        k, i = read(d, i)
        st.append(d[i:i+k].decode())
        i += k
    return st, count, pos, i


def patch_walk_guards(d):
    """Change only four equal-length AVM2 blocks in the pinned Player class."""
    # Method 2270, stack 5, locals 5, scope 12..13, code length 0x1c9.
    header = bytes.fromhex('de 11 05 05 0c 0d c9 03')
    if d.count(header) != 1:
        raise ValueError("unexpected Player.keyUpdate method")
    start = d.index(header) + len(header)
    # The original shot handler calls the private, read-only holdingShoot()
    # and checks spaceKey (the previous frame's button state).
    call = bytes.fromhex('46 bf 0b 00')
    handler = bytes.fromhex('5d bf 0b') + call + bytes.fromhex(
        '12 24 00 00 60 b5 04 96 2a 12 05 00 00 29 60 b5 02 96')
    if d.count(call) != 1 or not d.startswith(handler, start + 0x192):
        raise ValueError("unexpected holdingShoot or spaceKey check")
    # Pin the actual getter as well as its call site. It polls the arrow or
    # WASD player's ice button without changing any game state.
    getter = bytes.fromhex('dc 11 04 03 0c 0d 74')
    pos = d.find(getter) + len(getter)
    if d.count(getter) != 1 or hashlib.sha256(d[pos:pos+0x74]).hexdigest() != (
            'eadb03edb78056a13d2e6b69092305781daf61de99b6fe9a5380fa8dbca9fb44'
    ):
        raise ValueError("unexpected Player.holdingShoot method")

    timer = bytes.fromhex('60 97 03 24 02 b0')
    if d.count(timer) != 4:
        raise ValueError("expected four turnTimer guards")
    result = bytearray(d)
    # LEFT, RIGHT, UP, DOWN. Check the adjacent walk and facing instructions
    # too, so each branch is tied unambiguously to the matching direction.
    for offset, direction in ((0x3d, '3c'), (0x85, '3e'), (0xc9, '46'), (0x111, '4b')):
        at = start + offset
        original = timer + bytes.fromhex(
            f'2a 12 09 00 00 29 5d 53 60 {direction} 46 53 01 76 12 07 00 00')
        follow = bytes.fromhex(
            f'5d 7e 60 {direction} 4f 7e 01 5e 37 60 {direction} 68 37')
        if not d.startswith(original + follow, at):
            raise ValueError(f"unexpected walk guard at keyUpdate+{offset:#x}")
        # getlocal0 / callproperty holdingShoot,0 / not / getlex spaceKey /
        # bitor. Both values are Boolean. Only a new ice press skips walk and
        # goes straight to lastDirection, allowing a stationary aimed shot.
        # Otherwise call this.checkWalkable(dir) and keep the original jump.
        replacement = b'\xd0' + call + bytes.fromhex(
            '96 60 b5 04 a9 12 11 00 00 '
            f'd0 60 {direction} 46 53 01 12 07 00 00')
        if len(replacement) != len(original):
            raise ValueError("walk patch must preserve AVM2 branch offsets")
        result[at:at+len(original)] = replacement
    return result


def patch_abc(d, phrases):
    st, count, pos, tail = parse_abc(d)
    additions = bytearray()
    dest = patch_walk_guards(d)
    # Winner field uses the "..." placeholder on the designer timeline.
    for old, new in dict(TEXT, **{"...": "..."}).items():
        i = max(i for i, value in enumerate(st) if value == old)
        needle = b'\x2c' + vu(i)  # AVM2 pushstring
        replacement = '|'.join(phrases[v] for v in new.split('|')) if old != '...' else old
        s = replacement.encode()
        new_id = vu(len(st))
        assert len(vu(i)) == len(new_id)
        st.append(replacement)
        additions += vu(len(s)) + s
        matched = 0
        for m in re.compile(re.escape(needle)).finditer(d, tail):
            end = m.end()
            if old in DYNAMIC:
                if not d.startswith(bytes.fromhex(DYNAMIC[old]), end):
                    continue
            else:
                # setproperty previewText; getlex <id>; pushbyte <scale>; setproperty scale
                if not d.startswith(b'\x61\x45\x60', end):
                    continue
                _, at = read(d, end + 3)
                assert d[at] == 0x24 and d[at+2:at+4] == b'\x61\x43'
                if old not in ("message", "total score = 00000000", "enter text"):
                    dest[at+1] = 1
            dest[m.start()+1:end] = new_id
            matched += 1
        if not matched:
            raise ValueError(f"missing display string {old!r}")
    return d[:count] + vu(len(st)) + d[pos:tail] + additions + dest[tail:]


def u16(d, i=0):
    return int.from_bytes(d[i:i+2], "little")


def ui(n):
    return struct.pack('<H', n)


def tags(d, i):
    while i < len(d):
        m = u16(d, i)
        n = m & 63
        i += 2
        if n == 63:
            n = int.from_bytes(d[i:i+4], "little")
            i += 4
        yield m >> 6, d[i:i+n]
        i += n


def tag(k, d=b''):
    if len(d) < 63:
        return ui(k << 6 | len(d)) + d
    return ui(k << 6 | 63) + struct.pack('<I', len(d)) + d


def rect(d, i):
    n = d[i] >> 3
    bits = ''.join(f'{v:08b}' for v in d[i:i+(5+n*4+7)//8])[5:]
    return [int(bits[j:j+n], 2) - (1 << n if bits[j] == '1' else 0)
            for j in range(0, n*4, n)]


def bitpack(bits):
    bits += '0' * (-len(bits) % 8)
    return int(bits, 2).to_bytes(len(bits) // 8, 'big')


def signed(*values):
    n = max(abs(v).bit_length() for v in values) + 1
    return f'{n:05b}' + ''.join(f'{v % (1 << n):0{n}b}' for v in values)


def edge(v, vertical=False):
    n = max(2, abs(v).bit_length() + 1)
    return f'11{n-2:04b}0{int(vertical)}{v % (1 << n):0{n}b}'


def bitmap(sid, im):
    # DefineBitsLossless2 format 5 is premultiplied ARGB
    rgb = im.convert('RGBa')
    r, g, b, a = rgb.split()
    raw = Image.merge('RGBA', (a, r, g, b)).tobytes()
    return tag(36, struct.pack('<HBHH', sid, 5, *im.size) + zlib.compress(raw, 9))


def shape(sid, bid, im, x=0, y=0):
    w, h = im.width * 20, im.height * 20
    box = bitpack(signed(x, x+w, y, y+h))
    matrix = bitpack('1' + signed(20 << 16, 20 << 16) + '0' + signed(x, y))
    fill = b'\x01\x43' + ui(bid) + matrix + b'\x00\x10'
    path = bitpack('000101' + signed(x, y) + '1' +
                   edge(w) + edge(h, True) + edge(-w) + edge(-h, True) + '000000')
    return tag(2, ui(sid) + box + fill + path)


def place(sid, depth=1, name=''):
    return tag(26, bytes([38 if name else 6]) + ui(depth) + ui(sid) +
               b'\x02\x00' + (name.encode() + b'\0' if name else b''))


@lru_cache(None)
def font(n):
    return ImageFont.truetype(FONT, n, index=2 if FONT.endswith('.ttc') else 0)


# An intentional 9x9 microfont for the parts doubled by the Flash timeline.
# Prefixes share the original bitmap renderer with the game's numeric HUD.
PIXEL = {
    '单': ('..#...#..', '.#######.', '.#..#..#.', '.#######.', '.#..#..#.',
           '.#######.', '....#....', '#########', '....#....'),
    '双': ('.........', '####.####', '...#.#..#', '#..#.#..#', '.##..#..#',
           '..#...##.', '.#.#..##.', '.#...#..#', '#...#...#'),
    '人': ('....#....', '....#....', '....#....', '....#....', '...#.#...',
           '...#.#...', '..#...#..', '.#.....#.', '#.......#'),
    '关': ('..#...#..', '...#.#...', '.#######.', '....#....', '#########',
           '....#....', '...#.#...', '..#...#..', '##.....##'),
    '卡': ('....#....', '....#####', '....#....', '#########', '....#....',
           '....##...', '....#.##.', '....#....', '....#....'),
    '总': ('..#...#..', '...#.#...', '.#######.', '.#.....#.', '.#######.',
           '....#....', '.#.#.#.#.', '#..#....#', '...####..'),
    '分': ('...#.#...', '..#...#..', '.#.....#.', '#.......#', '.#######.',
           '...#...#.', '...#...#.', '..#....#.', '.#...##..'),
    '得': ('..#..####', '.#...#..#', '#....####', '..#..#..#', '.#...####',
           '##.....#.', '.#..#####', '.#..#..#.', '.#....##.'),
}


def pixel_label(value):
    from PIL import ImageFilter
    mask = Image.new('L', (11 * len(value.rstrip()) + (2 if value.endswith(' ') else 0), 11))
    for i, c in enumerate(value.rstrip()):
        for y, row in enumerate(PIXEL[c]):
            for x, cell in enumerate(row):
                if cell == '#':
                    mask.putpixel((1 + 11*i + x, y+1), 255)
    im = Image.new('RGBA', mask.size)
    im.paste('#452305', (0,0,*im.size), mask.filter(ImageFilter.MaxFilter(3)))
    im.paste('#fffdf0', (0,0,*im.size), mask)
    return im


def phrase(value):
    # The two player-count buttons are already doubled in their parent clip.
    if value in ("单人", "双人", "关卡 ", "总分 ", "得分 "):
        return pixel_label(value)
    size = 14 if value in ("一号", "二号") else 17
    face = font(size)
    outline = 2
    fg = {'一号':'#fff875', '二号':'#ff8bb8'}.get(value, '#fffdf0')
    l, t, r, b = face.getbbox(value, stroke_width=outline)
    im = Image.new('RGBA', (r-l, max(b-t, 20)))
    ImageDraw.Draw(im).text((-l, (im.height-b-t)//2), value, font=face, fill=fg,
                            stroke_width=outline, stroke_fill='#452305')
    return im


def static_text(ident, bounds):
    x0, x1, y0, y1 = bounds
    width, height = round((x1-x0)/20), round((y1-y0)/20)
    lines = FIXED[ident].split('|')
    line_height = height / len(lines)
    size = min(18, round(line_height))
    while max(font(size).getlength(line) for line in lines) > width:
        size -= 1
    im = Image.new('RGBA', (width, height))
    draw = ImageDraw.Draw(im)
    for i, line in enumerate(lines):
        l, t, r, b = font(size).getbbox(line)
        pos = (round((width-r-l)/2), round((line_height*(2*i+1)-b-t)/2))
        draw.text(pos, line, font=font(size), fill='#412509')
    return im


TOOLTIPS = {4321: '暂停', 4326: '重来', 4333: '音乐', 4341: '音效'}
ARROWS = {4442: '↓', 4487: '←', 4532: '↑', 4535: '→'}


def unpack_rgba(d):
    assert d[2] == 5
    w, h = struct.unpack_from('<HH', d, 3)
    a, r, g, b = Image.frombytes('RGBA', (w, h), zlib.decompress(d[7:])).split()
    return Image.merge('RGBa', (r, g, b, a)).convert('RGBA')


def tip(sid, d):
    im = unpack_rgba(d)
    dr = ImageDraw.Draw(im)
    dr.rectangle((1, 4, im.width-2, 14), fill='white')
    text = TOOLTIPS[sid]
    dr.text((im.width//2, 9), text, font=font(11), anchor='mm', fill='#15110b')
    return im


def arrow(sid):
    # The animated keyboard hints become matching arrows on both touch devices.
    im = Image.new('RGBA', (17,18))
    dr = ImageDraw.Draw(im)
    dr.ellipse((0,1,16,17), fill='#402108')
    dr.ellipse((0,0,16,16), fill='#fffbdd', outline='#402108', width=2)
    dr.polygon([(8,3),(3,8),(6,8),(6,12),(10,12),(10,8),(13,8)], fill='#492706')
    return im.rotate({'↑':0, '←':90, '↓':180, '→':270}[ARROWS[sid]])


def logo_mask(text, width, height):
    face = font(60)
    l, t, r, b = face.getbbox(text)
    mask = Image.new('L', (r-l, b-t))
    ImageDraw.Draw(mask).text((-l,-t), text, font=face, fill=255)
    return mask.resize((width, height), Image.Resampling.LANCZOS).point(
        lambda v: 255 if v >= 100 else 0)


def logo(d):
    # 5287 is a single BMP including the original ice cream and traffic sign.
    # Reconstruct the sign's hidden lower stripe, then typeset the Chinese
    # wordmark. 5289 etc. are animated shine stencils, not static images.
    from PIL import ImageFilter
    im = unpack_rgba(d)
    dr = ImageDraw.Draw(im)
    dr.rectangle((70,127,157,162), fill='#1d141e')
    dr.rectangle((70,163,157,163), fill='#302031')
    dr.rectangle((15,190,213,222), fill=(0,0,0,0))
    for y in range(164,190):
        for x in range(15 if y>=173 else 70,214 if y>=173 else 158):
            pal = ('#ffe09b','#fab92f','#ffe09b','#98711d','#9b885f','#1d141e')
            if (x + (y-164)*1.4 - 32) % 76 < 38:
                pal = ('#907782','#7a536b','#907782','#47313f','#484951','#1d141e')
            im.putpixel((x,y), bytes_rgba(pal[0 if y==164 else 1 if y<180 else
                                      2 if y<183 else 3 if y<187 else 4 if y==187 else 5]))
    stencils = {}
    for text, size, xy, fill, shade, edge_col, ids in (
            ('坏蛋', (85,36), (72,128), '#ffce11','#ac4a18','#fff2ae',(5292,5295)),
            ('冰淇淋', (151,38), (39,174), '#f4cad9','#844657','#fffafa',(5289,5293))):
        mask = logo_mask(text, *size)
        pad = Image.new('L', im.size)
        pad.paste(mask,xy)
        wide = pad.filter(ImageFilter.MaxFilter(5))
        if text == '冰淇淋':
            im.paste((12,109,131,115), (0,7,im.width,im.height+7), wide)
        for dy, dx, color, m in ((3,1,'#231321',wide),(2,0,'#231321',wide),
                                 (0,0,'#231321',wide),(3,0,shade,pad),
                                 (1,0,shade,pad),(-1,0,edge_col,pad),(0,0,fill,pad)):
            im.paste(color,(dx,dy,im.width+dx,im.height+dy),m)
        # The clipping masks and flash overlays must match the new outlines.
        stencils[ids[0]] = stencil(ids[0], mask, 20*(xy[0]-27), 20*(xy[1]-18))
        stencils[ids[1]] = stencil(ids[1], mask, -10*size[0], -10*size[1])
    return im, stencils


def bytes_rgba(code):
    return tuple(bytes.fromhex(code[1:]))+(255,)


def stencil(sid, mask, x, y):
    # Solid run-length paths work as real SWF clipDepth masks, including in
    # renderers which ignore bitmap alpha when a shape is used as a mask.
    w, h = mask.size
    header = ui(sid) + bitpack(signed(x, x+w*20, y, y+h*20))
    fill = b'\x01\x00\xff\xff\xff\x00\x10'
    path = []
    for yy in range(h):
        data = mask.crop((0,yy,w,yy+1)).tobytes()
        for m in re.finditer(b'\xff+', data):
            length = 20 * (m.end()-m.start())
            path.extend(('000101', signed(x+m.start()*20, y+yy*20), '1',
                         edge(length), edge(20, True), edge(-length), edge(-20, True)))
    return tag(2, header + fill + bitpack(''.join(path) + '000000'))


def build(data):
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA256:
        raise ValueError("expected original 44369 SWF")
    b = zlib.decompress(data[8:])
    start = (5+4*(b[0]>>3)+7)//8 + 4
    out = bytearray(b[:start])
    phrases = {}
    for text in TEXT.values():
        for line in text.split('|'):
            phrases.setdefault(line, chr(0xe000 + len(phrases)))
    fresh = 6000
    stencils = {}
    seen = set()
    for k, d in tags(b, start):
        sid = u16(d)
        if k == 82:
            d = patch_abc(d, phrases)
        elif k == 36 and sid in TOOLTIPS:
            out += bitmap(sid, tip(sid, d))
            continue
        elif k == 36 and sid in ARROWS:
            out += bitmap(sid, arrow(sid))
            continue
        elif k == 36 and sid == 5287:
            im, stencils = logo(d)
            out += bitmap(sid, im)
            continue
        elif k in (2,32) and sid in stencils:
            out += stencils[sid]
            continue
        elif k == 39 and sid in (157, 287, 417):
            glyphs = bytearray()
            assert d.endswith(tag(1) + tag(0))
            for line, code in phrases.items():
                if sid != 287 and (sid, line) not in ((157,'二号'), (417,'一号')):
                    continue
                im = phrase(line)
                out += bitmap(fresh, im) + shape(fresh+1, fresh, im)
                out += tag(39, ui(fresh+2) + ui(1) + place(fresh+1) + tag(1) + tag(0))
                glyphs += place(fresh+2, 101+ord(code)-0xe000, code)
                fresh += 3
            d = d[:-4] + glyphs + d[-4:]
        elif k in (11,33) and sid in FIXED:
            seen.add(sid)
            bounds = rect(d,2)
            im = static_text(sid, bounds)
            out += bitmap(fresh, im) + shape(sid, fresh, im, bounds[0], bounds[2])
            fresh += 1
            continue
        out += tag(k, d)
    assert seen == FIXED.keys()
    return data[:4] + struct.pack('<I', len(out)+8) + zlib.compress(out, 9)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    args = parser.parse_args()
    if args.source.resolve() == args.target.resolve():
        parser.error("use a separate output path")
    result = build(args.source.read_bytes())
    args.target.parent.mkdir(parents=True, exist_ok=True)
    args.target.write_bytes(result)
    print(f"{len(TEXT)} runtime strings and {len(FIXED)} fixed labels -> {args.target} ({len(result)} bytes)")
