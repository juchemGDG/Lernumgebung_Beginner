// framebuf.js – Nachbau des MicroPython-Moduls `framebuf` (Python, läuft im Worker)
//
// Pyodide bringt `framebuf` nicht mit; die nitbw_oled-Bibliothek braucht es. Verhalten und Pixelformate wie in
// MicroPython (MONO_VLSB, MONO_HLSB, MONO_HMSB, GS2_HMSB, GS4_HMSB, GS8, RGB565).
// Die 8x8-Schrift (font_petme128_8x8) stammt aus MicroPython (extmod/font_petme128_8x8.h),
// Copyright (c) 2013, 2014 Damien P. George, MIT-Lizenz.

export const FRAMEBUF_PY = String.raw`
import types as _types

_FONT = bytes.fromhex(
    '00000000000000000000004f4f0000000007070000070700147f7f14147f7f1400242e6b6b3a1200006333180c66630000327f4d4d7772500000000406030100'
    '00001c3e63410000000041633e1c0000082a3e1c1c3e2a080008083e3e080800000080e0600000000008080808080800000000606000000000406030180c0602'
    '003e7f49457f3e000040447f7f40400000627351494f460000226349497f360000181814167f7f1000276745457d3900003e7f49497b3200000303797d070300'
    '00367f49497f360000266f49497f3e000000002424000000000080e46400000000081c3663414100001414141414140000414163361c080000020351590f0600'
    '003e7f414d4f2e00007c7e0b0b7e7c00007f7f49497f3600003e7f4141632200007f7f41633e1c00007f7f4949414100007f7f0909010100003e7f41497b3a00'
    '007f7f08087f7f000000417f7f410000002060417f3f0100007f7f1c36634100007f7f4040404000007f7f060c067f7f007f7f0e1c7f7f00003e7f41417f3e00'
    '007f7f09090f0600001e3f21617f5e00007f7f19396f460000266f49497b32000001017f7f010100003f7f40407f3f00001f3f60603f1f00007f7f3018307f7f'
    '0063771c1c77630000070f78780f0700006171594d47430000007f7f414100000002060c18306040000041417f7f000000080c06060c0800c0c0c0c0c0c0c0c0'
    '000001030604000000207454547c7800007f7f44447c380000387c44446c280000387c44447f7f0000387c54545c580000087e7f090302000098bca4a4fc7c00'
    '007f7f04047c78000000007d7d0000000040c08080fd7d00007f7f30386c44000000417f7f400000007c7c1830187c7c007c7c04047c780000387c44447c3800'
    '00fcfc24243c180000183c2424fcfc00007c7c04040c080000485c545474200004043f7f44642000003c7c40407c3c00001c3c60603c1c00001c7c3018307c1c'
    '00446c38386c4400009cbca0a0fc7c00004464745c4c44000008083e77414100000000ffff000000004141773e0808000002030103020301aa55aa55aa55aa55'
)

class FrameBuffer:
    def __init__(self, buffer, width, height, format, stride=None):
        self.buf = buffer
        self.w = width
        self.h = height
        self.fmt = format
        self.stride = width if stride is None else stride
        if format not in (0, 1, 2, 3, 4, 5, 6):
            raise ValueError('invalid format')

    # --- Pixel ------------------------------------------------------------
    def _set(self, x, y, c):
        f, b, s = self.fmt, self.buf, self.stride
        if f == 0:      # MONO_VLSB
            i = (y >> 3) * s + x
            m = 1 << (y & 7)
            b[i] = (b[i] | m) if c else (b[i] & ~m & 0xFF)
        elif f == 3:    # MONO_HLSB: Bit 7 = linkestes Pixel
            i = (x + y * s) >> 3
            m = 0x80 >> (x & 7)
            b[i] = (b[i] | m) if c else (b[i] & ~m & 0xFF)
        elif f == 4:    # MONO_HMSB: Bit 0 = linkestes Pixel
            i = (x + y * s) >> 3
            m = 1 << (x & 7)
            b[i] = (b[i] | m) if c else (b[i] & ~m & 0xFF)
        elif f == 6:    # GS8
            b[x + y * s] = c & 0xFF
        elif f == 1:    # RGB565
            i = (x + y * s) * 2
            b[i] = c & 0xFF
            b[i + 1] = (c >> 8) & 0xFF
        elif f == 2:    # GS4_HMSB
            i = (x + y * s) >> 1
            if x & 1:
                b[i] = (b[i] & 0xF0) | (c & 0x0F)
            else:
                b[i] = (b[i] & 0x0F) | ((c & 0x0F) << 4)
        else:           # GS2_HMSB
            i = (x + y * s) >> 2
            sh = (x & 3) * 2
            b[i] = (b[i] & ~(3 << sh) & 0xFF) | ((c & 3) << sh)

    def _get(self, x, y):
        f, b, s = self.fmt, self.buf, self.stride
        if f == 0:
            return (b[(y >> 3) * s + x] >> (y & 7)) & 1
        if f == 3:
            return (b[(x + y * s) >> 3] >> (7 - (x & 7))) & 1
        if f == 4:
            return (b[(x + y * s) >> 3] >> (x & 7)) & 1
        if f == 6:
            return b[x + y * s]
        if f == 1:
            i = (x + y * s) * 2
            return b[i] | (b[i + 1] << 8)
        if f == 2:
            v = b[(x + y * s) >> 1]
            return (v & 0x0F) if (x & 1) else (v >> 4)
        return (b[(x + y * s) >> 2] >> ((x & 3) * 2)) & 3

    def pixel(self, x, y, c=None):
        if not (0 <= x < self.w and 0 <= y < self.h):
            return None if c is None else None
        if c is None:
            return self._get(x, y)
        self._set(x, y, c)

    # --- Flächen ----------------------------------------------------------
    def fill(self, c):
        if self.fmt in (0, 3, 4) and self.stride == self.w:
            self.buf[:] = bytes([0xFF if c else 0]) * len(self.buf)
        else:
            self.fill_rect(0, 0, self.w, self.h, c)

    def fill_rect(self, x, y, w, h, c):
        x0, y0 = max(x, 0), max(y, 0)
        x1, y1 = min(x + w, self.w), min(y + h, self.h)
        for yy in range(y0, y1):
            for xx in range(x0, x1):
                self._set(xx, yy, c)

    def hline(self, x, y, w, c):
        self.fill_rect(x, y, w, 1, c)

    def vline(self, x, y, h, c):
        self.fill_rect(x, y, 1, h, c)

    def rect(self, x, y, w, h, c, f=False):
        if f:
            self.fill_rect(x, y, w, h, c)
        elif w > 0 and h > 0:
            self.fill_rect(x, y, w, 1, c)
            self.fill_rect(x, y + h - 1, w, 1, c)
            self.fill_rect(x, y, 1, h, c)
            self.fill_rect(x + w - 1, y, 1, h, c)

    def line(self, x0, y0, x1, y1, c):
        dx, dy = abs(x1 - x0), abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx - dy
        while True:
            self.pixel(x0, y0, c)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 > -dy:
                err -= dy
                x0 += sx
            if e2 < dx:
                err += dx
                y0 += sy

    def ellipse(self, cx, cy, xr, yr, c, f=False, m=0x0F):
        if xr < 0 or yr < 0:
            return
        x, y = 0, yr
        a2, b2 = xr * xr, yr * yr
        err = b2 - a2 * (2 * yr - 1)
        def plot(dx, dy):
            if m & 1: self.pixel(cx + dx, cy - dy, c)
            if m & 2: self.pixel(cx - dx, cy - dy, c)
            if m & 4: self.pixel(cx - dx, cy + dy, c)
            if m & 8: self.pixel(cx + dx, cy + dy, c)
        def span(dx, dy):
            if m & 1: self.hline(cx, cy - dy, dx + 1, c)
            if m & 2: self.hline(cx - dx, cy - dy, dx + 1, c)
            if m & 4: self.hline(cx - dx, cy + dy, dx + 1, c)
            if m & 8: self.hline(cx, cy + dy, dx + 1, c)
        while y >= 0:
            (span if f else plot)(x, y)
            e2 = 2 * err
            if e2 < (2 * x + 1) * b2:
                x += 1
                err += (2 * x + 1) * b2
            if e2 > -(2 * y - 1) * a2:
                y -= 1
                err -= (2 * y - 1) * a2

    def poly(self, x, y, coords, c, f=False):
        pts = [(coords[i], coords[i + 1]) for i in range(0, len(coords) - 1, 2)]
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            self.line(x + a[0], y + a[1], x + b[0], y + b[1], c)

    # --- Text, Kopieren, Verschieben ----------------------------------------
    def text(self, s, x, y, c=1):
        for ch in s:
            code = ord(ch)
            if code < 32 or code > 127:
                code = 127
            glyph = _FONT[(code - 32) * 8:(code - 32) * 8 + 8]
            for col in range(8):
                bits = glyph[col]
                for row in range(8):
                    if (bits >> row) & 1:
                        self.pixel(x + col, y + row, c)
            x += 8

    def blit(self, fbuf, x, y, key=-1, palette=None):
        for yy in range(fbuf.h):
            for xx in range(fbuf.w):
                v = fbuf._get(xx, yy)
                if v == key:
                    continue
                if palette is not None:
                    v = palette.pixel(v, 0)
                self.pixel(x + xx, y + yy, v)

    def scroll(self, xstep, ystep):
        w, h = self.w, self.h
        xs = range(w) if xstep <= 0 else range(w - 1, -1, -1)
        ys = range(h) if ystep <= 0 else range(h - 1, -1, -1)
        for yy in ys:
            for xx in xs:
                sx, sy = xx - xstep, yy - ystep
                if 0 <= sx < w and 0 <= sy < h:
                    self._set(xx, yy, self._get(sx, sy))

def FrameBuffer1(buffer, width, height, stride=None):
    return FrameBuffer(buffer, width, height, 0, stride)

framebuf = _types.ModuleType('framebuf')
framebuf.FrameBuffer = FrameBuffer
framebuf.FrameBuffer1 = FrameBuffer1
framebuf.MONO_VLSB = 0
framebuf.RGB565 = 1
framebuf.GS4_HMSB = 2
framebuf.MONO_HLSB = 3
framebuf.MONO_HMSB = 4
framebuf.GS2_HMSB = 5
framebuf.GS8 = 6
FrameBuffer.__module__ = 'framebuf'
sys.modules['framebuf'] = framebuf
`;
