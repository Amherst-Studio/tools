"""Fast, read-only preflight for the Unity 6 macOS player used by Amherst.

Run with python3 -IB scripts/check-unityfs.py "Amherst.app".
Read only the header and block directory. Signing, payload comparisons
and the native startup check are independent release tests.
"""
from pathlib import Path
import struct
import sys


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def aligned(n):
    return (n + 15) & ~15


def directory(data, size, mode):
    # UnityFS uses one raw or LZ4 block for the small directory. No LZ4
    # package or Unity runtime is needed for this preflight.
    if mode == 0:
        require(len(data) == size, 'invalid uncompressed directory size')
        return data
    require(mode in (2, 3), 'unsupported directory compression')
    out = bytearray()
    i = 0

    def length(n):
        nonlocal i
        if n == 15:
            while True:
                n += data[i]
                i += 1
                if data[i - 1] != 255:
                    break
        return n

    while i < len(data):
        token = data[i]
        i += 1
        count = length(token >> 4)
        require(i + count <= len(data) and len(out) + count <= size, 'bad directory literals')
        out.extend(data[i:i + count])
        i += count
        if i == len(data):
            break
        back, = struct.unpack_from('<H', data, i)
        i += 2
        count = 4 + length(token & 15)
        require(0 < back <= len(out) and len(out) + count <= size, 'bad directory match')
        chunk = out[len(out) - back:len(out) - back + count]
        out.extend((chunk * ((count + back - 1) // back))[:count])
    require(len(out) == size, 'incomplete block directory')
    return out


def check(player):
    path = Path(player) / 'Contents/Resources/Data/data.unity3d'
    temporary = sorted(p.name for p in path.parent.glob('*.tmp'))
    require(not temporary, 'unfinished player data: ' + ', '.join(temporary))
    stat = path.stat()
    with path.open('rb') as fp:
        header = fp.read(256)
        require(header[:8] == b'UnityFS\0', 'missing UnityFS header')
        version, = struct.unpack_from('>I', header, 8)
        require(version == 9, f'unsupported UnityFS layout {version}, review the build format')
        offset = 12
        for _ in range(2):
            end = header.index(0, offset)
            require(end > offset, 'empty Unity version string')
            offset = end + 1
        total, packed, raw, flags = struct.unpack_from('>QIII', header, offset)
        require(stat.st_size == total, f'data.unity3d is {stat.st_size} bytes, header expects {total}')
        require(flags & ~63 == 0x240, f'unsupported UnityFS flags {flags:#x}')
        start = aligned(offset + 20)
        body = aligned(start + packed)
        require(0 < packed <= 32 << 20 and 24 < raw <= 32 << 20 and body < total, 'invalid directory lengths')
        fp.seek(start)
        data = directory(fp.read(packed), raw, flags & 63)
    blocks, = struct.unpack_from('>I', data, 16)
    p = 20 + 18 * blocks
    require(blocks and p + 4 < raw, 'invalid block count')
    payload = uncompressed = 0
    for n, c, kind, location in struct.iter_unpack('>IIHQ', memoryview(data)[20:p]):
        require(n and c and location == payload and kind in (0, 2, 3), 'invalid block index')
        require(kind or n == c, 'invalid raw block size')
        payload += aligned(c)
        uncompressed += n
    require(body + payload == total, 'blocks do not match archive length')
    entries, = struct.unpack_from('>I', data, p)
    p += 4
    require(0 < entries <= (raw - p) // 21, 'invalid directory entry count')
    for _ in range(entries):
        start, size, _ = struct.unpack_from('>QQI', data, p)
        require(start + size <= uncompressed, 'directory entry outside payload')
        p = data.index(0, p + 20) + 1
    require(p == raw, 'unexpected trailing directory data')
    require(path.stat().st_mtime_ns == stat.st_mtime_ns, 'archive changed during inspection')
    return total, blocks, entries


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(f'Usage: {sys.argv[0]} PLAYER.app')
    try:
        size, blocks, files = check(sys.argv[1])
    except (OSError, ValueError, IndexError, struct.error) as error:
        sys.exit(f'UnityFS preflight failed for {sys.argv[1]}: {error}')
    print(f'UnityFS structure OK: {size} bytes, {blocks} blocks, {files} files')
