"""
Draws the ParishNext app icon (gold gradient tile with a white Latin cross, as in the sidebar) without any
image library, and writes:
  deploy/installer/ParishNext.ico   – installer, shortcuts, Apps list (16–256 px)
  web/public/favicon.ico            – browser tab
  web/public/icon-192.png           – larger browser/app icon
Run:  python -I deploy/installer/make-icon.py
"""
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GOLD_A = (0xF6, 0xC5, 0x6B)   # top-left
GOLD_B = (0xC9, 0x84, 0x1E)   # bottom-right (slightly deeper than the UI gradient, for contrast at 16 px)
SS = 4                        # supersampling for smooth edges


def inside_round_rect(x, y, size, radius):
    r = radius
    cx = min(max(x, r), size - r)
    cy = min(max(y, r), size - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def inside_cross(x, y, size):
    # Latin cross: long vertical beam, cross-beam in the upper third.
    w = size * 0.13                        # beam thickness
    cx = size / 2
    v_top, v_bot = size * 0.20, size * 0.80
    h_y = size * 0.38
    h_left, h_right = size * 0.29, size * 0.71
    vertical = abs(x - cx) <= w / 2 and v_top <= y <= v_bot
    horizontal = abs(y - h_y) <= w / 2 and h_left <= x <= h_right
    return vertical or horizontal


def render(size):
    big = size * SS
    radius = big * 0.23
    px = bytearray()
    for y in range(size):
        for x in range(size):
            r = g = b = a = 0.0
            for sy in range(SS):
                for sx in range(SS):
                    X = x * SS + sx + 0.5
                    Y = y * SS + sy + 0.5
                    if not inside_round_rect(X, Y, big, radius):
                        continue
                    t = (X + Y) / (2 * big)   # diagonal gradient
                    col = [GOLD_A[i] + (GOLD_B[i] - GOLD_A[i]) * t for i in range(3)]
                    # soft top highlight, like the glass badges
                    if Y < big * 0.45:
                        k = 0.10 * (1 - Y / (big * 0.45))
                        col = [c + (255 - c) * k for c in col]
                    if inside_cross(X, Y, big):
                        col = [255, 255, 255]
                    elif inside_cross(X - big * 0.018, Y - big * 0.025, big):
                        col = [c * 0.82 for c in col]   # subtle shadow under the cross
                    r += col[0]; g += col[1]; b += col[2]; a += 255
            n = SS * SS
            if a:
                cover = a / 255
                px += bytes((round(r / cover), round(g / cover), round(b / cover), round(a / n)))
            else:
                px += b'\x00\x00\x00\x00'
    return bytes(px)


def png(size, rgba):
    raw = b''.join(b'\x00' + rgba[y * size * 4:(y + 1) * size * 4] for y in range(size))

    def chunk(kind, data):
        c = kind + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xFFFFFFFF)

    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def ico(images):
    # PNG-compressed entries (supported by Windows Vista and later for all sizes).
    header = struct.pack('<HHH', 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries, blobs = b'', b''
    for size, data in images:
        entries += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
        blobs += data
    return header + entries + blobs


if __name__ == '__main__':
    pngs = {s: png(s, render(s)) for s in (16, 24, 32, 48, 64, 128, 192, 256)}
    app_ico = ico([(s, pngs[s]) for s in (16, 24, 32, 48, 64, 128, 256)])
    with open(os.path.join(ROOT, 'deploy', 'installer', 'ParishNext.ico'), 'wb') as f:
        f.write(app_ico)
    with open(os.path.join(ROOT, 'web', 'public', 'favicon.ico'), 'wb') as f:
        f.write(ico([(s, pngs[s]) for s in (16, 32, 48)]))
    with open(os.path.join(ROOT, 'web', 'public', 'icon-192.png'), 'wb') as f:
        f.write(pngs[192])
    print('icons written:', {s: len(d) for s, d in pngs.items()})
