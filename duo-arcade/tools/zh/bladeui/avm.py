"""Localize TextComponent only. Gameplay, navigation labels and network event names stay intact."""
from struct import pack

LABELS = {
    "PLAY":"开始游戏", "HELP":"玩法说明", "SCORES":"排行榜", "CREDITS":"制作团队",
    "JOIN":"加入", "BACK":"返回", "REDEFINE KEYS":"更改按键", "CONFIRM KEYS":"确认按键",
    "PLAYER SELECT":"选择玩家", "MAP":"关卡地图", "LOADING...":"载入中…", "PAUSED":"已暂停",
    "RESUME":"继续", "QUIT":"退出", "NEXT LEVEL":"下一关", "NEXT STAGE":"下一关",
    "RETRY LEVEL":"重玩本关", "BACK TO MAP":"返回地图", "TRY AGAIN":"再试一次",
    "WELL DONE!":"大获全胜！", "DRAW!":"平局！", "STAGE COMPLETE!":"过关了！",
    "1 PLAYER":"单人游戏", "2 PLAYERS":"双人游戏", "GAME OVER":"战斗失败",
    "GAME OVER!":"战斗失败", "SUBMIT SCORE":"提交分数", "ENTER YOUR NAME":"输入名字",
    "CLEAR":"清空", "SUBMIT":"提交", "NEXT":"下一页", "PREV":"上一页",
    "PLAYER":"玩家", "SELECT":"选择", "RETRY":"重试", "MENU":"菜单", "WINNER":"获胜者", "1 VS 0":"1 : 0",
}
for i in range(1,5):
    LABELS[f"PLAYER {i} WINS"] = f"玩家{i}获胜"
    LABELS[f"PLAYER {i} WINS!"] = f"玩家{i}获胜！"

def num(n):
    buf = bytearray()
    while n > 127:
        buf.append(128 | (n & 127))
        n >>= 7
    return bytes(buf) + bytes([n])

def string(s):
    b = s.encode("utf8")
    return num(len(b)) + b

class ABC:
    """Read only the table indexes and method boundaries needed by the label setter."""
    def __init__(self, data):
        self.data = data
        self.pos = 4
        for _ in range(2):
            for _ in range(1,self.u()):
                self.u()
        nd = self.u()
        self.pos += max(0,nd-1)*8
        self.pool = self.pos
        self.words = [""] + [self.take(self.u()).decode("utf8","surrogateescape")
                             for _ in range(1,self.u())]
        self.end = self.pos
        for _ in range(1,self.u()):
            self.byte()
            self.u()
        for _ in range(1,self.u()):
            self.skipn(self.u())
        self.names = [""]
        for _ in range(1,self.u()):
            k = self.byte()
            s = ""
            if k in (7,13):
                self.u()
                s = self.words[self.u()]
            elif k in (15,16,27,28):
                self.u()
            elif k in (17,18):
                pass
            elif k in (9,14):
                s = self.words[self.u()]
                self.u()
            elif k == 29:
                self.u()
                self.skipn(self.u())
            else:
                raise ValueError(("Unexpected multiname",k))
            self.names.append(s)
        for _ in range(self.u()):
            n = self.u()
            self.skipn(n+2)
            flags = self.byte()
            if flags & 8:
                for _ in range(self.u()):
                    self.u()
                    self.byte()
            if flags & 128:
                self.skipn(n)
        for _ in range(self.u()):
            self.u()
            self.skipn(2*self.u())
        total = self.u()
        self.setter = None
        for _ in range(total):
            name = self.names[self.u()]
            self.u()
            if self.byte()&8:
                self.u()
            self.skipn(self.u())
            self.u()
            self.traits(name)
        assert self.setter is not None, "Expected the original TextComponent setter"
        for _ in range(total):
            self.u()
            self.traits()
        for _ in range(self.u()):
            self.u()
            self.traits()
        for _ in range(self.u()):
            method = self.u()
            max_stack = self.u()
            self.skipn(3)
            start = self.pos
            code = self.take(self.u())
            stop = self.pos
            exceptions = self.u()
            self.skipn(exceptions*5)
            self.traits()
            if method == self.setter:
                assert max_stack >= 2 and not exceptions
                self.start, self.stop, self.code = start,stop,code
        assert self.pos==len(data)
    def byte(self):
        self.pos+=1
        return self.data[self.pos-1]
    def take(self,n):
        self.pos+=n
        return self.data[self.pos-n:self.pos]
    def u(self):
        v = 0
        shift = 0
        while True:
            c = self.byte()
            v |= (c&127)<<shift
            if c<128:
                return v
            shift += 7
    def skipn(self,n):
        for _ in range(n):
            self.u()
    def traits(self,owner=""):
        for _ in range(self.u()):
            name = self.names[self.u()]
            tag = self.byte()
            kind = tag&15
            self.u()
            index = self.u()
            if kind in (0,6) and self.u():
                self.byte()
            if kind==3 and name=="text" and owner=="TextComponent":
                self.setter = index
            if tag&64:
                self.skipn(self.u())
    def resolve(self,s):
        if s not in self.words:
            self.words.append(s)
        return num(self.words.index(s))
    def localized(self):
        # Each replacement is a self-contained if-branch ahead of the original method.
        # No stage transition or Touchy signal is translated.
        prefix = bytearray()
        if " VS " in self.words:
            self.words[self.words.index(" VS ")] = " : "
        original = set(self.words)
        replacements = {s:LABELS[s.upper()] for s in original if s.upper() in LABELS}
        replacements.update({s:t for s,t in LABELS.items() if s.startswith("PLAYER ")})
        for a,b in sorted(replacements.items()):
            branch = b'\x2c'+self.resolve(b)+b'\xd5'
            prefix += b'\xd1\x2c'+self.resolve(a)+b'\x14'+len(branch).to_bytes(3,"little")+branch
        code = bytes(prefix)+self.code
        return (self.data[:self.pool]+num(len(self.words))+b''.join(string(s) for s in self.words[1:])+
                self.data[self.end:self.start]+num(len(code))+code+self.data[self.stop:])

def glyph_classes(chars):
    """A tiny Sprite subclass with no behavior per new pictorial glyph."""
    n = len(chars)
    bases = ["Object","EventDispatcher","DisplayObject","InteractiveObject","DisplayObjectContainer","Sprite"]
    words = ["flash.events","flash.display"]+bases+["Text_None_"+c for c in chars]
    out = bytearray(pack("<HH",16,46)+b'\1\1\1'+num(len(words)+1))
    out.extend(b''.join(string(w) for w in words))
    out.extend(b'\4\x16\0\x16\1\x16\2\1')
    out.extend(num(n+7))
    for i in range(n+6):
        out.extend(bytes([7,(1,2,3,3,3,3)[i] if i<6 else 1])+num(i+3))
    out.extend(num(3*n)+bytes(4)*3*n)
    out.extend(b'\0'+num(n))
    for i in range(n):
        out.extend(num(7+i)+b'\6\0\0'+num(3*i)+b'\0')
    for i in range(n):
        out.extend(num(3*i+1)+b'\0')
    out.extend(num(n))
    for i in range(n):
        out.extend(num(3*i+2)+b'\1'+num(7+i)+b'\4\1'+num(i))
    out.extend(num(3*n))
    def body(idx,stack,initial,maximum,code):
        out.extend(num(idx)+bytes([stack,1,initial,maximum])+num(len(code))+code+b'\0\0')
    for i in range(n):
        body(3*i,1,8,9,b'\xd0\x30\xd0\x49\0\x47')
        body(3*i+1,1,7,8,b'\xd0\x30\x47')
        parents = b''.join(b'\x60'+num(x)+b'\x30' for x in range(1,7))
        body(3*i+2,2,0,7,b'\xd0\x30\x65\0'+parents+b'\x60\6\x58'+num(i)+
             b'\x1d'*6+b'\x68'+num(7+i)+b'\x47')
    return bytes(out)
