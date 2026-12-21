"""Tune both players' melee depth per weapon against regular enemy hurtboxes."""
import argparse
from hashlib import sha256
from pathlib import Path
import zlib

# FightingGameMain.checkConnected(CharacterFinal), method 60. Pin its whole
# body, independent of the text, fonts and CharacterFinal.update patches.
HEADER = bytes.fromhex('3c 06 0c 04 05 9c 11')
SIZE = 0x89c
DIGEST = 'fb951b71d11bd039f73f4a3219af1f14f57e483ce73c62389e6613e765bb3a09'
# Weapon.depthReach = [9, 10, 10, 20, 20, 10, 10, 10]. This table is shared
# with enemy and friendly attacks, so leave it untouched.
WEAPONS = bytes.fromhex('5e d3 07 24 09 24 0a 2a 24 14 2a 24 0a 2a 2a 56 08 61 d3 07 47')
# IDs 0..7: fists, sword, axe, mallet, lion hammer, trident, bow, chicken.
# Pack each difference from 10 in four bits, without allocating at runtime.
REACH = (10, 12, 13, 22, 24, 11, 10, 10)
FORWARD = (2, 4, 5, 5, 6, 3, 0, 0)
VERTICAL = 2
# The supplied ABC has 232 signed integers (index zero is implicit).
# Append indices 233 and 234, so no existing instruction or constant is renumbered.
INT_END = 639
INT_DIGEST = '19487e23bed18a40aba456b6a65f40e6d08dc9f5551ea666f22bcbdf6d940514'
# Keep hitTestObject, Math.abs(attacker.zPos - activeBaddies[i].zPos),
# the comparison's strict inequality and the subsequent facing test.
DEPTH = bytes.fromhex('60 15 d1 66 23 d0 66 2b 62 04 66 05 66 c2 01 a1 46 5d 01')
# At 0x1f2: Weapon.depthReach[attacker.weaponType], lessthan, getlocal 10,
# iftrue 0x0510. Local 10 is initialized once with false at entry. Reuse the
# six bytes of the never-taken branch to keep all code offsets identical.
OLD = bytes.fromhex('60 27 66 d3 07 d1 66 26 66 05 ad 62 0a 11 0d 03 00')
# depth < 10 + ((packed >>> (attacker.weaponType * 4)) & 15).
# pushint 233, getlocal1, getproperty weaponType, pushbyte 4, multiply_i,
# urshift, pushbyte 15, bitand, pushbyte 10, add_i, lessthan. Peak 4 of 6.
NEW = bytes.fromhex('2d e9 01 d1 66 26 24 04 c7 a7 24 0f a8 24 0a c5 ad')
NEXT = bytes.fromhex('12 d0 00 00 d1 66 46')


def uint(value):
    result = bytearray()
    while value >= 128:
        result.append(128 | (value & 127))
        value >>= 7
    result.append(value)
    return bytes(result)


def read(data, pos):
    value = 0
    for shift in range(0, 35, 7):
        if pos >= len(data):
            raise ValueError('Truncated constant pool')
        byte = data[pos]
        pos += 1
        value |= (byte & 127) << shift
        if byte < 128:
            return value, pos
    raise ValueError('Invalid constant pool index')


def packed(values, bits, base=0):
    if len(values) != 8 or any(not 0 <= n - base < 1 << bits for n in values):
        raise ValueError('Unexpected weapon reach')
    return uint(sum((n - base) << (bits * i) for i, n in enumerate(values)))


# AVM2 public names at the end of the existing multiname pool. Do not change
# old names, indices or namespaces. Text and art may vary between builds.
EXTRA = (b'getBounds', b'isEmpty', b'intersects')
NAME_COUNT = 4852
NAMES_SHA = 'f80741869b82c1c583bc75b575e894b022aa1ec8dd5afe80acaea882a4f3355d'


def extend_pool(abc):
    # The unsigned integer and double pools end at the string count.
    if sha256(abc[INT_END:873]).hexdigest() != 'baceb85bfec6e3d52cdef118bc51e622d398b26b3ecae5a59a4ac7d70308b612':
        raise ValueError('Unexpected numeric constant pool')
    count, first = read(abc, 873)
    if not 1 <= count <= 16383:
        raise ValueError('Unexpected string count')
    end = first
    for _ in range(1, count):
        size, end = read(abc, end)
        end += size
    # Pin namespace, namespace-set and multiname data. Public package = 1.
    if sha256(abc[end:end+25547]).hexdigest() != NAMES_SHA:
        raise ValueError('Unexpected property names or namespace layout')
    names = end + 6098
    words = b''.join(uint(len(word)) + word for word in EXTRA)
    props = b''.join(b'\x07\x01' + uint(count+i) for i in range(len(EXTRA)))
    return (abc[:4] + uint(235) + abc[6:INT_END] + packed(REACH, 4, 10) +
            packed(FORWARD, 3) + abc[INT_END:873] + uint(count+len(EXTRA)) +
            abc[first:end] + words + abc[end:names] + uint(NAME_COUNT+len(EXTRA)) +
            abc[names+2:end+25547] + props + abc[end+25547:])


def branch(op, pos, dest):
    return bytes([op]) + (dest - pos - 4).to_bytes(3, 'little', signed=True)


def near_miss():
    """Check a small gap only after the original hitTestObject misses.

    Get temporary Rectangles in the attacking character's local space. The
    character mirrors its X axis when it turns, so +X is always forward.
    No changes to movie clips, hit areas or visible animation are needed.
    """
    out = bytearray()
    emit = out.extend
    def jump(op, target):
        emit(branch(op, SIZE + len(out), target))

    # Entry stack contains false. Skip ranged/joke weapons and off-lane
    # enemies before allocating any rectangles. The normal facing and damage
    # branches remain the sole way to apply damage.
    emit(bytes.fromhex('29 d1 66 26 24 06'))
    jump(0x18, 0x2d7)  # ifge: next enemy
    emit(DEPTH + NEW)
    jump(0x12, 0x2d7)  # iffalse
    # New local slots 12,13 hold independent attack and target rectangles.
    for slot, obj in ((12, 'd1 66 97 02'), (13, 'd0 66 2b 62 04 66 05 66 b9 06')):
        emit(bytes.fromhex(obj))
        emit(b'\xd1\x46' + uint(NAME_COUNT) + b'\x01')  # getBounds(attacker)
        emit(bytes((0x2a, 0x63, slot)))  # dup, setlocal
        emit(b'\x46' + uint(NAME_COUNT+1) + b'\0')  # isEmpty()
        jump(0x11, 0x2d7)  # do not inflate inactive frames
    # attack.inflate(0, 2). Extend its right edge only in local space.
    emit(bytes.fromhex('62 0c 24 00 24') + bytes([VERTICAL]) + bytes.fromhex('4f e3 25 02'))
    # attack.width += (packedForward >>> (weaponType * 3)) & 7.
    emit(bytes.fromhex('62 0c 2a 66 eb 01 2d ea 01 d1 66 26 24 03 c7 a7 24 07 a8 a0 61 eb 01'))
    emit(bytes.fromhex('62 0c 62 0d 46') + uint(NAME_COUNT+2) + b'\x01')
    jump(0x11, 0x1df)  # original depth and facing checks
    jump(0x10, 0x2d7)
    return bytes(out)


def patch_abc(abc):
    if sha256(abc[:INT_END]).hexdigest() != INT_DIGEST:
        raise ValueError('Unexpected offline game integer pool')
    if abc.count(HEADER) != 1 or abc.count(WEAPONS) != 1:
        raise ValueError('Unexpected checkConnected or weapon table')
    head = abc.index(HEADER)
    start = head + len(HEADER)
    body = bytearray(abc[start:start + SIZE])
    if sha256(body).hexdigest() != DIGEST or abc[start+SIZE:start+SIZE+2] != b'\0\0':
        raise ValueError('Unknown or already patched checkConnected method')
    if not body.startswith(DEPTH + OLD + NEXT, 0x1df) or len(OLD) != len(NEW):
        raise ValueError('Unexpected player vs activeBaddies comparison')
    if body[0x1cc:0x1d0] != branch(0x12, 0x1cc, 0x203):
        raise ValueError('Unexpected attack intersection branch')
    body[0x1f2:0x203] = NEW
    body[0x1cc:0x1d0] = branch(0x12, 0x1cc, SIZE)
    body.extend(near_miss())
    # Same max stack (6), two additional locals, no exception handlers.
    header = bytes.fromhex('3c 06 0e 04 05') + uint(len(body))
    return extend_pool(abc[:head]) + header + body + abc[start+SIZE:]


def build(data):
    if len(data) < 9 or data[:3] not in (b'FWS', b'CWS'):
        raise ValueError('Expected an FWS or CWS movie')
    compressed = data[:3] == b'CWS'
    body = zlib.decompress(data[8:]) if compressed else data[8:]
    if len(body) < 6 or len(body) + 8 != int.from_bytes(data[4:8], 'little'):
        raise ValueError('Unexpected SWF size')
    pos = (5 + 4 * (body[0] >> 3) + 7) // 8 + 4
    movies = []
    while pos < len(body):
        if pos + 2 > len(body):
            raise ValueError('Truncated tag')
        tag = int.from_bytes(body[pos:pos+2], 'little')
        pos += 2
        length = tag & 63
        if length == 63:
            length = int.from_bytes(body[pos:pos+4], 'little')
            pos += 4
        end = pos + length
        if end > len(body):
            raise ValueError('Truncated SWF tag payload')
        if tag == 0:
            if end != len(body):
                raise ValueError('Unexpected data after SWF end')
            break
        if tag >> 6 == 82 and body.startswith(b'\x01\0\0\0\0\x10\0\x2e\0', pos, end):
            if length < 63:
                raise ValueError('Expected a long DoABC tag')
            movies.append((pos, end))
        pos = end
    else:
        raise ValueError('Missing SWF end tag')
    if len(movies) != 1:
        raise ValueError('Expected the offline game DoABC')
    start, end = movies[0]
    payload = body[start:start+5] + patch_abc(body[start+5:end])
    result = body[:start-4] + len(payload).to_bytes(4, 'little') + payload + body[end:]
    header = data[:4] + (8 + len(result)).to_bytes(4, 'little')
    return header + (zlib.compress(result, 9) if compressed else result)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    args.output.write_bytes(build(args.input.read_bytes()))
    print('Double Edged player melee depth:', REACH, 'forward:', FORWARD)
