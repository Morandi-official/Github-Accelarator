"""Adapt the statue escape meter in the localized Double Edged offline SWF.

Usage: python3 -B tools/zh/blademobile/build.py warriors.swf blade.swf
"""
import argparse
from hashlib import sha256
from pathlib import Path

# CharacterFinal.update, method 2719, code length 0xc34. Bind to this method,
# not the entire movie: fonts and translated artwork can vary between builds.
HEADER = bytes.fromhex("9f 15 06 07 0a 0b b4 18")
UPDATE_SHA256 = "21bc7c3026773787043ee4b6418b2c556e3a926e426cc67615e83194fc5d694b"
GUARD = bytes.fromhex(
    # if (unstatuefyness > 7) unstatuefyNow(); else if (unstatuefyness > 0) ...
    "d0 66 f4 07 24 07 0e 0f 00 00 d0 4f 88 1b 00 62 06 12 98 00 00 "
    "10 35 00 00 d0 66 f4 07 24 00 0e 1f 00 00 d0 d0 66 f4 07 62 06 "
    "12 03 00 00 2f 03 a1 68 f4 07"
)


def scripts(movie):
    """Locate DoABC payloads using the uncompressed bladeui output format."""
    if (len(movie) < 14 or movie[:4] != b"FWS\x0a" or
            int.from_bytes(movie[4:8], "little") != len(movie)):
        raise ValueError("Expected an intact uncompressed bladeui movie")
    pos = 8 + ((movie[8] >> 3) * 4 + 12) // 8 + 4
    while pos + 2 <= len(movie):
        tag = int.from_bytes(movie[pos:pos + 2], "little")
        pos += 2
        size = tag & 63
        if size == 63:
            size = int.from_bytes(movie[pos:pos + 4], "little")
            pos += 4
        if pos + size > len(movie):
            raise ValueError("Truncated SWF tag")
        if tag >> 6 == 82:
            yield pos, movie[pos:pos + size]
        if tag == 0 and pos == len(movie):
            return
        pos += size
    raise ValueError("Missing final End tag")


def build(movie):
    blocks = list(scripts(movie))
    if len(blocks) != 2 or not blocks[1][1].startswith(b"\x01\0\0\0BladeChi"):
        raise ValueError("Run the bladeui localization step first")
    offset, abc = blocks[0]
    if (abc.count(HEADER) != 1 or abc.count(GUARD) != 1 or
            abc.count(b"unstatuefyness") != 1):
        raise ValueError("Expected one original CharacterFinal statue guard")
    start = abc.index(HEADER) + len(HEADER)
    code = abc[start:start + 0xc34]
    if sha256(code).hexdigest() != UPDATE_SHA256 or not code.startswith(GUARD, 0xb7):
        raise ValueError("Unexpected CharacterFinal.update bytecode")
    # In the statue branch alone, replace pushdouble 0.2 with pushbyte 0.
    # Eight successful alternating inputs now accumulate at touch speed.
    # Keep the health drain, key checks, collision rules and branch offsets.
    pos = offset + start + 0xe5
    if movie[pos:pos + 6] != bytes.fromhex("2f 03 a1 68 f4 07"):
        raise ValueError("Unexpected statue decay instruction")
    return movie[:pos] + b"\x24\0" + movie[pos + 2:]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = build(args.input.read_bytes())
    args.output.write_bytes(result)
    print("Blade: retained alternating inputs during gold and stone escape.")
