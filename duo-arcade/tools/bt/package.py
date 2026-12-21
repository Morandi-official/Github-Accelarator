"""Build-time adapter for a local BT 0.9.45 APK and the arcade shell.

No decompiled sources are inputs. The TV dex and XML resources retain their
original bytes and IDs. aapt2 relocates all of our own IDs BEFORE Java and
DEX compilation. Join the two Android resources tables afterwards so both
components use one ordinary 0x7f package, including on API 26.
"""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import re
from struct import pack, unpack_from, pack_into
from subprocess import check_output
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_STORED

HASH = '6c72fdf9dd758924e94891d245d9d3c600ae33dc02f5132194a3ee71da1322a4'
NS = 'http://schemas.android.com/apk/res/android'
PKG = 'cn.twoplay.arcade'
TV = 'com.chinasoul.bt'
# TV resource type IDs. The number of occupied slots is read from its
# type specs (which also include slots removed by the original shrinker).
TYPES = dict(color=5, drawable=7, mipmap=12, raw=14, string=15, style=16, xml=18)
ACTIVITIES = ('NativeMain', 'VideoDetail', 'PgcDetail', 'NativePlayer', 'LivePlayer',
              'UpSpace', 'DynamicDetail', 'CastRemote', 'MessageCenter')


def check(ok, msg='Unexpected resource table layout'):
    if not ok:
        raise ValueError(msg)


def u32(buf, at):
    return unpack_from('<I', buf, at)[0]


def chunk(header, data):
    h = bytearray(header)
    pack_into('<I', h, 4, len(header) + len(data))
    return bytes(h) + data


def children(table):
    off = unpack_from('<H', table, 2)[0]
    while off < len(table):
        tag, header, size = unpack_from('<HHI', table, off)
        check(8 <= header <= size <= len(table) - off)
        yield tag, table[off:off+size]
        off += size


class Table:
    def __init__(self, data):
        check(unpack_from('<HHII', data) == (2, 12, len(data), 1))
        self.header = data[:12]
        (t, self.strings), (p, pkg) = children(data)
        check((t, p, u32(pkg, 8), u32(pkg, 268), u32(pkg, 284)) == (1, 512, 127, 288, 0))
        self.package = pkg[:288]
        (t, self.types), (k, self.keys), *sections = children(pkg)
        check(t == k == 1 and u32(pkg, 276) == 288 + len(self.types))
        self.specs = {}
        self.configs = defaultdict(dict)
        for tag, entry in sections:
            kind = entry[8]
            if tag == 0x202:
                check(len(entry) == 16 + 4 * u32(entry, 12))
                self.specs[kind] = entry
            else:
                # Dense 32-bit offset arrays. Do not silently treat newer
                # compact or sparse encodings as regular entries.
                check(tag == 0x201 and entry[9] == 0 and u32(entry, 20) == 64)
                check(84 + 4 * u32(entry, 12) == u32(entry, 16))
                config = entry[20:84]
                check(config not in self.configs[kind])
                self.configs[kind][config] = entry


def join_pool(old, new):
    for pool in (old, new):
        check(unpack_from('<H', pool, 2)[0] == 28)
        check(u32(pool, 12) == u32(pool, 24) == 0)
        check(u32(pool, 16) == 256 and u32(pool, 20) == 28 + u32(pool, 8)*4)
    x, y = u32(old, 20), u32(new, 20)
    head = bytearray(old[:28])
    pack_into('<I', head, 8, u32(old, 8) + u32(new, 8))
    pack_into('<I', head, 20, x+y-28)
    offsets = b''.join(pack('<I', u32(new, i) + len(old)-x) for i in range(28, y, 4))
    return chunk(head, old[28:x] + offsets + old[x:] + new[y:])


def config_bytes(old, new, n, total, keys, strings):
    # All old entries have IDs [0,n), new entries IDs [n,total).
    head = bytearray((old or new)[:84])
    pack_into('<II', head, 12, total, 84 + 4*total)
    offsets = bytearray(b'\xff' * (4*total))
    data = b''
    if old:
        check(u32(old, 12) == n)
        start = u32(old, 16)
        offsets[:4*n] = old[84:start]
        data = old[start:]
    if new:
        check(u32(new, 12) == total and new[84:84+4*n] == b'\xff' * (4*n))
        add = bytearray(new[u32(new, 16):])
        moved = set()
        for i in range(n, total):
            pos = u32(new, 84+4*i)
            if pos == 0xffffffff:
                continue
            pack_into('<I', offsets, 4*i, len(data)+pos)
            if pos in moved:
                continue
            moved.add(pos)
            size, flags, name = unpack_from('<HHI', add, pos)
            check(not (flags & 8) and size in (8, 16))
            pack_into('<I', add, pos+4, name+keys)
            # Rebase pool references only, never resource IDs.
            count = u32(add, pos+12) if flags & 1 else 1
            for j in range(count):
                at = pos + size + (4 + j*12 if flags & 1 else 0)
                check(unpack_from('<H', add, at)[0] == 8)
                if add[at+3] == 3:
                    pack_into('<I', add, at+4, u32(add, at+4)+strings)
        data += add
    return chunk(head, bytes(offsets) + data)


def combine(old, new):
    check(set(new.specs) == set(TYPES.values()) <= set(old.specs))
    blocks = []
    for typ, spec in old.specs.items():
        conf = old.configs[typ]
        if typ not in new.specs:
            blocks.extend([spec, *conf.values()])
            continue
        shell = new.specs[typ]
        n, total = u32(spec, 12), u32(shell, 12)
        check(total > n)
        merged = dict.fromkeys([*conf, *new.configs[typ]])
        head = bytearray(spec[:16])
        pack_into('<HI', head, 10, len(merged), total)
        blocks.append(chunk(head, spec[16:] + shell[16+4*n:]))
        for key in merged:
            blocks.append(config_bytes(conf.get(key), new.configs[typ].get(key),
                                       n, total, u32(old.keys, 8), u32(old.strings, 8)))
    vals = join_pool(old.strings, new.strings)
    # The two launchers have identically named keys. Rename only the
    # shell's private key, keeping the same UTF-8 length and generated ID.
    check(new.keys.count(b'ic_launcher') == 1)
    names = join_pool(old.keys, new.keys.replace(b'ic_launcher', b'duo_desktop'))
    package = bytearray(old.package)
    package[12:268] = new.package[12:268]
    return chunk(old.header, vals + chunk(package, old.types + names + b''.join(blocks)))


def prepare(tmp, old):
    ET.register_namespace('android', NS)
    tree = ET.parse('android/AndroidManifest.xml')
    manifest = tree.getroot()
    a = '{'+NS+'}'
    app = manifest.find('application')
    check(manifest.get('package') == PKG and app.get(a+'name') is None)
    # Use a separate app ID so removing the short-lived research build
    # never removes game progress from the normal distribution.
    app.set(a+'label', '智齿组合·研究版')
    app.set(a+'name', PKG+'.CinemaApplication')
    check(len(app.findall('activity')) == 1 and app.find('activity').get(a+'name') == '.MainActivity')
    check(app.get(a+'usesCleartextTraffic') == 'false')
    for permission in ('ACCESS_NETWORK_STATE', 'WAKE_LOCK'):
        manifest.insert(1, ET.Element('uses-permission', {a+'name': 'android.permission.'+permission}))
    # Retain only in-app TV entry points. There are no extra launchers,
    # exported receivers, LAN services, app installer or storage permissions.
    for name in ACTIVITIES:
        theme = 'NativePlayerTheme' if name in ('NativePlayer', 'LivePlayer', 'UpSpace', 'DynamicDetail') else 'AppTheme'
        activity = ET.SubElement(app, 'activity', {
            a+'name': TV+'.'+name+'Activity', a+'exported': 'false',
            # BT uses Activity.onBackPressed for its TV navigation. Keep
            # predictive back enabled on our own activity only.
            a+'enableOnBackInvokedCallback': 'false',
            a+'theme': '@*'+TV+':style/'+theme, a+'screenOrientation': 'sensorLandscape',
            a+'configChanges': 'density|smallestScreenSize|screenSize|uiMode|screenLayout|orientation|keyboardHidden|keyboard|locale|layoutDirection|fontScale'
        })
        if name == 'NativeMain':
            activity.set(a+'launchMode', 'singleTop')
    provider = ET.SubElement(app, 'provider', {a+'name': 'androidx.startup.InitializationProvider',
        a+'authorities': PKG+'.watch.androidx-startup', a+'exported': 'false'})
    ET.SubElement(provider, 'meta-data', {a+'name': 'okhttp3.internal.platform.PlatformInitializer',
        a+'value': 'androidx.startup'})
    tree.write(tmp/'AndroidManifest.xml', encoding='utf-8', xml_declaration=True)
    with (tmp/'stable.ids').open('w') as out:
        for line in (tmp/'original.ids').read_text().splitlines():
            key, value = line.split(' = ')
            tid = TYPES[key.split(':')[1].split('/')[0]]
            eid = u32(old.specs[tid], 12) + (int(value, 16) & 0xffff)
            print(f'{key} = 0x7f{tid:02x}{eid:04x}', file=out)


def assemble(tmp, tv, old):
    with ZipFile(tmp/'app.apk') as shell, ZipFile(tmp/'combined.apk', 'w') as out:
        for entry in shell.infolist():
            data = shell.read(entry)
            if entry.filename == 'resources.arsc':
                data = combine(old, Table(data))
                check(entry.compress_type == ZIP_STORED)
            out.writestr(entry, data)
        out.write(tmp/'dex/classes.dex', 'classes.dex')
        check(len(list((tmp/'dex').glob('*.dex'))) == 1)
        for entry in tv.infolist():
            name = entry.filename
            if name in ('classes.dex', 'classes2.dex'):
                name = 'classes2.dex' if name == 'classes.dex' else 'classes3.dex'
            elif not name.startswith(('res/', 'kotlin/', 'assets/tv_launcher', 'META-INF/androidx/annotation/')):
                continue
            check(name not in out.NameToInfo, 'Duplicate archive member ' + name)
            out.writestr(name, tv.read(entry), compress_type=entry.compress_type)


def resources(apk):
    dump = check_output(['aapt2', 'dump', 'resources', apk]).decode()
    groups = {}
    key = None
    for line in dump.splitlines():
        if line.startswith('    resource 0x'):
            key = line.split()[1]
            check(key not in groups, 'Duplicate resource ID '+key)
            groups[key] = [line]
        elif line.startswith('      ') and key:
            groups[key].append(line)
        else:
            key = None
    return groups


def verify(tmp, source, tv):
    dest = tmp/'aligned.apk'
    names = resources(source)
    own = resources(tmp/'app.apk')
    check(names.keys().isdisjoint(own))
    content = resources(dest)
    check(len(content) == len(names)+len(own))
    for key, value in {**names, **own}.items():
        if key in own:
            value = [line.replace('mipmap/ic_launcher', 'mipmap/duo_desktop') for line in value]
        check(content.get(key) == value, 'Mismatched resource '+key)
    with ZipFile(dest) as out:
        check(len(out.namelist()) == len(set(out.namelist())))
        check(out.read('classes2.dex') == tv.read('classes.dex'))
        check(out.read('classes3.dex') == tv.read('classes2.dex'))
        check(out.read('res/raw/duo_ca.pem') == Path('android/res/raw/duo_ca.pem').read_bytes())
        check(out.getinfo('resources.arsc').compress_type == ZIP_STORED)
        for name in tv.namelist():
            if name.startswith('res/'):
                check(out.read(name) == tv.read(name))
    tree = check_output(['aapt2', 'dump', 'xmltree', '--file', 'AndroidManifest.xml', dest]).decode()
    badges = check_output(['aapt2', 'dump', 'badging', dest]).decode()
    check("package: name='cn.twoplay.arcade.watch'" in badges)
    check(re.findall(r"launchable-activity: name='([^']+)'", badges) == [PKG+'.MainActivity'])
    check(len(re.findall(r'android:exported\(.*?\)=true', tree)) == 1)
    check('REQUEST_INSTALL_PACKAGES' not in badges and 'EXTERNAL_STORAGE' not in badges)
    check("minSdkVersion:'26'" in badges or "sdkVersion:'26'" in badges)
    check('智齿组合' in badges and 'CinemaApplication' in tree)
    check('0x7f100001' in tree and '0x7f100022' in tree)
    print(f'Verified {len(names)} TV and {len(own)} shell resources, two unchanged TV dex files and one launcher.')


if __name__ == '__main__':
    action, folder, src = sys.argv[1:]
    directory = Path(folder)
    source = Path(src)
    check(sha256(source.read_bytes()).hexdigest() == HASH, 'Requires the standard 0.9.45 universal.apk')
    with ZipFile(source) as tv:
        old = Table(tv.read('resources.arsc'))
        if action == 'prepare':
            prepare(directory, old)
        elif action == 'assemble':
            assemble(directory, tv, old)
        elif action == 'verify':
            verify(directory, source, tv)
        else:
            raise ValueError(action)
