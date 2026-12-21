"""Check the actual public player API used by BtPlayer in a built APK.

Run after sourcing tools/emu.env, passing the APK path. The script does
not execute any Android code, unpack assets or print application content.
"""
import argparse
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET


def verify(apk, dexdump):
    activities = 'com.chinasoul.bt.'
    fields = {
        activities + 'NativePlayerActivity': {
            'k': 'a.gl', 'I0': 'java.lang.String', 'J0': 'long', 'L0': 'long',
            'M0': 'long', 'Q0': 'long', 'T0': 'java.lang.String',
            'U0': 'java.lang.String', 'b1': 'boolean',
        },
        activities + 'LivePlayerActivity': {'l': 'a.gl', 'O0': 'int'},
        'a.ZH': {'a': 'float'},
        'a.gl': {'w': 'a.sw'},
        'a.sw': {'a': 'java.lang.Thread', 'h': 'boolean'},
    }
    methods = {
        activities + 'LivePlayerActivity': {'n': ('long',)},
        'a.gl': {
            'B': ('long',), 'u': ('long',), 'G': ('long',), 'J': ('int',), 'N': ('boolean',),
            'H': ('boolean',), 'I': ('a.ZH',), 'V': ('void', 'a.nI'),
        },
        'a.sw': {'a': ('void', 'java.lang.Object')},
        'a.nI': {
            'u': ('void', 'int'), 'q': ('void', 'int', 'boolean'),
            'I': ('void', 'boolean'), 'h': ('void', 'int', 'a.oI', 'a.oI'),
            'G': ('void', 'a.kA', 'int'), 'n': ('void', 'a.ZH'),
        },
        'a.g6': {
            'g': ('boolean',), 'j': ('void',), 'i': ('void',),
            'l': ('void', 'long', 'int'), 'q': ('void', 'float'),
        },
    }

    api = subprocess.check_output([dexdump, '-l', 'xml', str(apk.resolve())])
    needed = set(fields) | set(methods)
    classes = {}
    for package in ET.fromstring(api).iter('package'):
        for item in package.findall('class'):
            name = package.get('name') + '.' + item.get('name')
            if name in needed:
                if name in classes or item.get('visibility') != 'public':
                    raise ValueError(f'Duplicate or nonpublic class {name}')
                classes[name] = item
    missing = sorted(needed - set(classes))
    if missing:
        raise ValueError(f'Missing classes {missing}')
    if classes['a.gl'].get('extends') != 'a.g6':
        raise ValueError('Unexpected player hierarchy')
    listener = classes['a.nI']
    if listener.get('interface') != 'true' or any(
            m.get('return') != 'void' for m in listener.findall('method')):
        raise ValueError('Unexpected playback listener contract')

    for kind, contract in [('field', fields), ('method', methods)]:
        for name, required in contract.items():
            observed = set()
            for item in classes[name].findall(kind):
                if item.get('visibility') != 'public' or item.get('static') != 'false':
                    continue
                signature = item.get('type') if kind == 'field' else (
                    item.get('return'), *(p.get('type') for p in item.findall('parameter')))
                observed.add((item.get('name'), signature))
            for key, value in required.items():
                if (key, value) not in observed:
                    raise ValueError(f'Unexpected {kind} {name}.{key}')
    print('BT public player and event ABI verified for VOD, episodes and live rooms.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path)
    parser.add_argument('--dexdump', default='dexdump')
    args = parser.parse_args()
    verify(args.apk, args.dexdump)
