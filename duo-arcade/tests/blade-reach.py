"""Run on the localized SWF before either mobile patch, with no emulator needed."""
from pathlib import Path
import argparse
import sys
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools/zh"))
from bladehit import build as reach
from blademobile import build as statue
from bladeui.avm import ABC

EXPECTED = (10, 12, 13, 22, 24, 11, 10, 10)
FORWARD = (2, 4, 5, 5, 6, 3, 0, 0)


def read_varint(data, pos):
    value = 0
    for shift in range(0, 35, 7):
        byte = data[pos]
        pos += 1
        value |= (byte & 127) << shift
        if byte < 128:
            return value, pos
    raise AssertionError("Malformed integer pool")


def integers(abc):
    count, pos = read_varint(abc, 4)
    result = [0]
    for _ in range(1, count):
        value, pos = read_varint(abc, pos)
        result.append(value)
    return result, pos


def check_depth(code, pool, weapon, distance):
    """Interpret the actual AVM2 depth comparison, including strict inequality."""
    stack = [abs(distance)]
    pos = 0
    while pos < len(code):
        op = code[pos]
        pos += 1
        if op == 0x2d:  # pushint
            index, pos = read_varint(code, pos)
            stack.append(pool[index])
        elif op == 0xd1:  # getlocal1
            stack.append('attacker')
        elif op == 0x66:  # getproperty weaponType
            prop, pos = read_varint(code, pos)
            assert prop == 38 and stack.pop() == 'attacker'
            stack.append(weapon)
        elif op == 0x24:  # pushbyte
            stack.append(int.from_bytes(code[pos:pos+1], 'little', signed=True))
            pos += 1
        elif op in (0xc7, 0xa7, 0xa8, 0xc5, 0xad):
            b, a = stack.pop(), stack.pop()
            if op == 0xc7:
                stack.append(a * b)
            elif op == 0xa7:
                stack.append((a & 0xffffffff) >> (b & 31))
            elif op == 0xa8:
                stack.append(a & b)
            elif op == 0xc5:
                stack.append(a + b)
            else:
                stack.append(a < b)
        else:
            raise AssertionError(f"Unexpected opcode {op:#x}")
        assert len(stack) <= 6
    assert len(stack) == 1 and type(stack[0]) is bool
    return stack[0]


def reject(fn, value):
    try:
        fn(value)
    except ValueError:
        return
    raise AssertionError("Patch accepted a malformed or already patched movie")


def verify_gap(code, pool, ops):
    """Inspect the emitted fallback, including exits and temporary rectangles."""
    def jump(at, opcode, target):
        assert code[at] == opcode
        rel = int.from_bytes(code[at+1:at+4], 'little', signed=True)
        assert at + 4 + rel == target

    jump(0x1cc, 0x12, 0x89c)
    extra = code[0x89c:]
    # Skip bow and chicken, then enforce the exact original lane comparison.
    assert extra[:6] == bytes.fromhex('29 d1 66 26 24 06')
    jump(0x89c + 6, 0x18, 0x2d7)
    assert extra[10:46] == reach.DEPTH + ops
    jump(0x89c + 46, 0x12, 0x2d7)
    # Both bounds are measured relative to the attacking player, who mirrors
    # their local +X when facing left. Reject empty bounds before inflating.
    for stop, slot in ((66, 12), (92, 13)):
        assert extra[stop-12:stop] == (bytes.fromhex('d1 46 f4 25 01 2a 63') +
                                      bytes([slot]) + bytes.fromhex('46 f5 25 00'))
        jump(0x89c + stop, 0x11, 0x2d7)
    assert extra[96:112] == bytes.fromhex('62 0c 24 00 24 02 4f e3 25 02 62 0c 2a 66 eb 01')
    assert extra[125:137] == bytes.fromhex('a0 61 eb 01 62 0c 62 0d 46 f6 25 01')
    jump(0x89c + 137, 0x11, 0x1df)
    jump(0x89c + 141, 0x10, 0x2d7)
    # Compare the computed forward extension with gaps at each boundary.
    forward_ops = extra[112:125] + b'\xad'
    for weapon, extension in enumerate(FORWARD):
        for tenth in range(81):
            assert check_depth(forward_ops, pool, weapon, tenth/10) == (tenth < extension*10)


def verify(source):
    mobile = statue.build(source)
    result = reach.build(mobile)
    assert statue.build(reach.build(source)) == result
    # Gold/stone patch changes only the decay constant, preserving the damage
    # and eight-input threshold. Inspect each byte before the reach patch.
    at = source.index(statue.HEADER) + len(statue.HEADER) + 0xe5
    assert source[at:at+2] == b'\x2f\x03'
    assert mobile == source[:at] + b'\x24\0' + source[at+2:]
    reject(statue.build, result)
    reject(reach.build, result)
    reject(reach.build, source[:-1])
    method = source.index(reach.HEADER) + len(reach.HEADER)
    for pos in (source.index(reach.WEAPONS), source.index(reach.HEADER), method + 0x1df):
        reject(reach.build, source[:pos] + bytes([source[pos] ^ 1]) + source[pos+1:])

    # Only the primary DoABC, its size and the overall movie size may change.
    (start, old), _ = list(statue.scripts(mobile))
    (start2, new), _ = list(statue.scripts(result))
    assert start == start2 and old[:5] == new[:5]
    assert result[:4] == mobile[:4] and result[8:start-4] == mobile[8:start-4]
    assert result[start+len(new):] == mobile[start+len(old):]
    before, after = old[5:], new[5:]
    pool, end = integers(before)
    added, end2 = integers(after)
    assert added[:-2] == pool and before[:4] == after[:4]
    assert before[6:end] == after[6:end] and end2 == end + 6
    old_abc, new_abc = ABC(before), ABC(after)
    assert new_abc.words == old_abc.words + ['getBounds', 'isEmpty', 'intersects']
    assert new_abc.names == old_abc.names + ['getBounds', 'isEmpty', 'intersects']
    # Compare the records following the multiname pool through checkConnected.
    # None of the other methods may change, even inside this DoABC.
    m1 = before.index(reach.HEADER)
    m2 = after.index(bytes.fromhex('3c 06 0e 04 05 ad 12'))
    assert before[old_abc.end+25547:m1] == after[new_abc.end+25547+12:m2]
    first = m1 + len(reach.HEADER)
    second = m2 + 7
    assert before[first+0x89c:] == after[second+0x92d:]
    raw = before[first:first+0x89c]
    code = after[second:second+0x92d]
    # Only the miss jump and depth arithmetic change in the original code.
    assert raw[:0x1cc] == code[:0x1cc]
    assert raw[0x1d0:0x1f2] == code[0x1d0:0x1f2]
    assert raw[0x203:] == code[0x203:0x89c]
    assert after.count(reach.WEAPONS) == 1
    ops = code[0x1f2:0x203]
    verify_gap(code, added, ops)
    for weapon, threshold in enumerate(EXPECTED):
        for hundredths in range(-2800, 2801):
            observed = check_depth(ops, added, weapon, hundredths / 100)
            assert observed == (abs(hundredths) < threshold * 100), (weapon, hundredths)

    compressed = b'CWS' + mobile[3:8] + zlib.compress(mobile[8:])
    patched = reach.build(compressed)
    assert patched[:3] == b'CWS'
    assert b'FWS' + patched[3:8] + zlib.decompress(patched[8:]) == result
    print('Gold and stone, 8 melee depths, directional margins, 45,456 boundary samples, both patch orders OK.')


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Run without -O')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('localized', type=Path)
    verify(parser.parse_args().localized.read_bytes())
