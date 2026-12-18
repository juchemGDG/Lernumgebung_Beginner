// devices.js – Gerätemodelle für den I2C-Bus (Python, läuft im Worker neben dem Shim aus runtime.js)
//
// Jedes Modell bekommt `slot` (Platz im geteilten Speicher für die Messwerte) und `addr`. Es lebt für einen
// Programmlauf (Zustand wie ein echter Chip: Betriebsmodus, Register …). Messwerte: self.val(k) = k-ter Regler.
// Registrierung: _DEV_CLASSES['chipname'] = Klasse.

export const DEVICES_PY = String.raw`
# ------------------------------------------------------------------ I2C-Gerätemodelle
class _BH1750Dev(_I2CDevice):
    """Lichtsensor: Befehle per writeto (1 Byte), Messwert per readfrom(2)."""
    def __init__(self, slot, addr):
        _I2CDevice.__init__(self, slot, addr)
        self.powered = False
        self.mode = 0x10
        self.mtreg = 69
        self.raw = 0
        self.ready = 0.0

    def _measure_ms(self):
        base = 16.0 if self.mode in (0x13, 0x23) else 120.0
        return base * self.mtreg / 69.0

    def _start(self):
        self.ready = _sim.vnow() + self._measure_ms()

    def _sample(self):
        raw = self.val(0) * 1.2 * self.mtreg / 69.0
        if self.mode in (0x11, 0x21):
            raw *= 2.0
        self.raw = max(0, min(65535, int(round(raw))))

    def writeto(self, data):
        for cmd in data:
            if cmd == 0x00:
                self.powered = False
            elif cmd == 0x01:
                self.powered = True
            elif cmd == 0x07:
                if self.powered:
                    self.raw = 0
            elif cmd in (0x10, 0x11, 0x13, 0x20, 0x21, 0x23):
                self.powered = True
                self.mode = cmd
                self._start()
            elif (cmd & 0xE0) == 0x40:
                self.mtreg = (self.mtreg & 0x1F) | ((cmd & 0x07) << 5)
            elif (cmd & 0xE0) == 0x60:
                self.mtreg = (self.mtreg & 0xE0) | (cmd & 0x1F)
            else:
                raise OSError(5, 'EIO')

    def readfrom(self, n):
        if self.powered and _sim.vnow() >= self.ready:
            self._sample()
            if self.mode in (0x20, 0x21, 0x23):   # Einmalmessung: danach Power-Down
                self.powered = False
        return bytes([(self.raw >> 8) & 0xFF, self.raw & 0xFF][:n]) + bytes(max(0, n - 2))

_DEV_CLASSES['bh1750'] = _BH1750Dev

# ------------------------------------------------------------------ Bosch BME280 / BMP280
# Typische Kalibrierwerte (Datenblatt-Beispiel); die Rohwerte werden aus den Reglerwerten so bestimmt, dass die
# Kompensationsformeln der Bibliothek (Bosch-Integer-Algorithmus) genau diese Werte zurückliefern.
_BOSCH_CAL = dict(T1=27504, T2=26435, T3=-1000, P1=36477, P2=-10685, P3=3024, P4=2855, P5=140, P6=-7, P7=15500, P8=-14600, P9=6000,
                  H1=75, H2=366, H3=0, H4=320, H5=50, H6=30)

def _bosch_t(c, adc_t):
    v1 = ((adc_t >> 3) - (c['T1'] << 1)) * c['T2'] >> 11
    v2 = (((((adc_t >> 4) - c['T1']) * ((adc_t >> 4) - c['T1'])) >> 12) * c['T3']) >> 14
    tf = v1 + v2
    return tf, (tf * 5 + 128) >> 8

def _bosch_p(c, tf, adc_p):
    var1 = tf - 128000
    var2 = var1 * var1 * c['P6']
    var2 = var2 + ((var1 * c['P5']) << 17)
    var2 = var2 + (c['P4'] << 35)
    var1 = ((var1 * var1 * c['P3']) >> 8) + ((var1 * c['P2']) << 12)
    var1 = (((1 << 47) + var1) * c['P1']) >> 33
    if var1 == 0:
        return 0
    p = 1048576 - adc_p
    p = (((p << 31) - var2) * 3125) // var1
    var1 = (c['P9'] * (p >> 13) * (p >> 13)) >> 25
    var2 = (c['P8'] * p) >> 19
    p = ((p + var1 + var2) >> 8) + (c['P7'] << 4)
    return p / 256

def _bosch_h(c, tf, adc_h):
    h = tf - 76800
    h = ((((adc_h << 14) - (c['H4'] << 20) - (c['H5'] * h)) + 16384) >> 15) * \
        (((((((h * c['H6']) >> 10) * (((h * c['H3']) >> 11) + 32768)) >> 10) + 2097152) * c['H2'] + 8192) >> 14)
    h = h - (((((h >> 15) * (h >> 15)) >> 7) * c['H1']) >> 4)
    h = 0 if h < 0 else h
    h = 419430400 if h > 419430400 else h
    return (h >> 12) / 1024.0

def _bisect(f, target, lo, hi):
    # kleinster Rohwert, dessen kompensierter Wert >= target ist (f wächst mit dem Rohwert)
    while lo < hi:
        mid = (lo + hi) // 2
        if f(mid) < target:
            lo = mid + 1
        else:
            hi = mid
    return lo

class _BoschDev(_I2CDevice):
    CHIP = 0x60
    HUM = True

    def __init__(self, slot, addr):
        _I2CDevice.__init__(self, slot, addr)
        self._reset()

    def _reset(self):
        c = _BOSCH_CAL
        r = bytearray(256)
        import struct
        r[0x88:0xA0] = struct.pack('<HhhHhhhhhhhh', c['T1'], c['T2'], c['T3'], c['P1'], c['P2'], c['P3'], c['P4'], c['P5'], c['P6'], c['P7'], c['P8'], c['P9'])
        if self.HUM:
            r[0xA1] = c['H1']
            r[0xE1:0xE3] = struct.pack('<h', c['H2'])
            r[0xE3] = c['H3']
            r[0xE4] = (c['H4'] >> 4) & 0xFF
            r[0xE5] = (c['H4'] & 0x0F) | ((c['H5'] & 0x0F) << 4)
            r[0xE6] = (c['H5'] >> 4) & 0xFF
            r[0xE7] = c['H6'] & 0xFF
        r[0xD0] = self.CHIP
        self.regs = r
        self.snap = None
        self.busy_until = 0.0

    def _adc(self):
        c = _BOSCH_CAL
        t = int(round(self.val(0) * 100))
        adc_t = _bisect(lambda a: _bosch_t(c, a)[1], t, 0, 0xFFFFF)
        tf = _bosch_t(c, adc_t)[0]
        pa = self.val(1) * 100.0
        adc_p = _bisect(lambda a: -_bosch_p(c, tf, a), -pa, 0, 0xFFFFF)     # höherer Rohwert = NIEDRIGERER Druck
        adc_h = _bisect(lambda a: _bosch_h(c, tf, a), self.val(2), 0, 0xFFFF) if self.HUM else 0x8000
        return adc_t, adc_p, adc_h

    def _t_meas(self):
        os_ = (0, 1, 2, 4, 8, 16, 16, 16)
        ot, op = os_[(self.regs[0xF4] >> 5) & 7], os_[(self.regs[0xF4] >> 2) & 7]
        oh = os_[self.regs[0xF2] & 7] if self.HUM else 0
        ms = 1.25 + 2.3 * ot + ((2.3 * op + 0.575) if op else 0) + ((2.3 * oh + 0.575) if oh else 0)
        return ms

    def _fill(self, adc):
        t, p, h = adc
        r = self.regs
        r[0xF7], r[0xF8], r[0xF9] = (p >> 12) & 0xFF, (p >> 4) & 0xFF, (p & 0x0F) << 4
        r[0xFA], r[0xFB], r[0xFC] = (t >> 12) & 0xFF, (t >> 4) & 0xFF, (t & 0x0F) << 4
        if self.HUM:
            r[0xFD], r[0xFE] = (h >> 8) & 0xFF, h & 0xFF

    def _view(self):
        mode = self.regs[0xF4] & 3
        if mode == 3:
            self._fill(self._adc())
        elif self.snap is not None:
            self._fill(self.snap)
        else:
            self._fill((0x80000, 0x80000, 0x8000))        # "Messung übersprungen"
        self.regs[0xF3] = 0x08 if _sim.vnow() < self.busy_until else 0x00
        return self.regs

    def readfrom_mem(self, reg, n):
        if reg < 0 or reg + n > 256:
            raise OSError(5, 'EIO')
        return bytes(self._view()[reg:reg + n])

    def writeto_mem(self, reg, data):
        for i, b in enumerate(data):
            r = reg + i
            if r == 0xE0:
                if b == 0xB6:
                    self._reset()
            elif r == 0xF2 and self.HUM:
                self.regs[0xF2] = b & 0x07
            elif r == 0xF5:
                self.regs[0xF5] = b
            elif r == 0xF4:
                self.regs[0xF4] = b
                mode = b & 3
                if mode in (1, 2):                      # Einzelmessung: danach wieder Sleep
                    self.snap = self._adc()
                    self.busy_until = _sim.vnow() + self._t_meas()
                    self.regs[0xF4] = b & ~3 & 0xFF
                elif mode == 3:
                    self.snap = None
                    self.busy_until = _sim.vnow() + self._t_meas()

class _BME280Dev(_BoschDev):
    CHIP = 0x60
    HUM = True

class _BMP280Dev(_BoschDev):
    CHIP = 0x58
    HUM = False

_DEV_CLASSES['bme280'] = _BME280Dev
_DEV_CLASSES['bmp280'] = _BMP280Dev

# ------------------------------------------------------------------ OLED SSD1306 / SH1106 (I2C)
class _OLEDDev(_I2CDevice):
    """Befehle (Steuerbyte 0x80 / 0x00) und Anzeigedaten (0x40) wie beim echten Controller; das Bild wird in den geteilten
    Speicher geschrieben (Oberfläche zeichnet daraus). SH1106: Seitenmodus, 132 Spalten RAM, sichtbar sind Spalten 2..129."""
    SH1106 = False
    HEIGHT = 64

    def start(self):
        self.ramw = 132
        self.vram = [bytearray(132) for _ in range(8)]
        self.on = 0
        self.invert = 0
        self.contrast = 0x7F
        self.entire = 0
        self.remap = 0
        self.comdir = 0
        self.mux = self.HEIGHT - 1
        self.mode = 2 if self.SH1106 else 0       # 0 horizontal, 1 vertikal, 2 Seite
        self.col0, self.col1 = 0, 127
        self.page0, self.page1 = 0, 7
        self.col = 0
        self.page = 0
        self.pending = None
        self.dirty = True
        self._publish()

    def _publish(self):
        import struct
        d = self.dslot
        off = 2 if self.SH1106 else 0
        _sim.disp_set(d, 1, self.on)
        _sim.disp_set(d, 2, self.invert)
        _sim.disp_set(d, 3, self.contrast)
        _sim.disp_set(d, 4, self.remap | (self.comdir << 1))
        _sim.disp_set(d, 5, self.entire)
        _sim.disp_set(d, 6, self.mux + 1)
        _sim.disp_set(d, 7, 1)
        raw = b''.join(bytes(self.vram[p][off:off + 128]) for p in range(8))
        for i, v in enumerate(struct.unpack('<256i', raw)):
            _sim.disp_set(d, 8 + i, v)
        _sim.disp_commit(d)
        self.dirty = False

    # --- Befehle -----------------------------------------------------------------
    _PARAMS = {0x81: 1, 0x20: 1, 0x21: 2, 0x22: 2, 0xA8: 1, 0xD3: 1, 0xDA: 1, 0xD5: 1, 0xD9: 1, 0xDB: 1, 0x8D: 1, 0xAD: 1}

    def _command(self, b):
        if self.pending is not None:
            cmd, need, got = self.pending
            got.append(b)
            if len(got) >= need:
                self.pending = None
                self._apply(cmd, got)
            return
        if b in self._PARAMS:
            self.pending = (b, self._PARAMS[b], [])
        elif b == 0xAE or b == 0xAF:
            self.on = b & 1
            self.dirty = True
        elif b in (0xA4, 0xA5):
            self.entire = b & 1
            self.dirty = True
        elif b in (0xA6, 0xA7):
            self.invert = b & 1
            self.dirty = True
        elif b in (0xA0, 0xA1):
            self.remap = b & 1
            self.dirty = True
        elif (b & 0xF7) == 0xC0:                  # 0xC0 normal, 0xC8 umgekehrt
            self.comdir = 1 if (b & 0x08) else 0
            self.dirty = True
        elif (b & 0xF0) == 0xB0 and (b & 0x0F) < 8:
            self.page = b & 0x0F
        elif (b & 0xF0) == 0x00:
            self.col = (self.col & 0xF0) | (b & 0x0F)
        elif (b & 0xF0) == 0x10:
            self.col = (self.col & 0x0F) | ((b & 0x0F) << 4)
        # übrige Befehle (Startzeile, Scrollen, ...) ändern das Bild hier nicht

    def _apply(self, cmd, p):
        if cmd == 0x81:
            self.contrast = p[0]
        elif cmd == 0x20:
            self.mode = p[0] & 3
        elif cmd == 0x21:
            self.col0, self.col1 = p[0] & 0x7F, p[1] & 0x7F
            self.col = self.col0
        elif cmd == 0x22:
            self.page0, self.page1 = p[0] & 7, p[1] & 7
            self.page = self.page0
        elif cmd == 0xA8:
            self.mux = p[0] & 0x3F
        self.dirty = True

    # --- Daten -------------------------------------------------------------------
    def _data(self, chunk):
        for b in chunk:
            if self.col < self.ramw and self.page < 8:
                self.vram[self.page][self.col] = b
            if self.mode == 2:                      # Seitenmodus: Spalte läuft, Seite bleibt
                self.col = (self.col + 1) % self.ramw
            elif self.mode == 0:                    # horizontal: Spalte, am Ende nächste Seite
                self.col += 1
                if self.col > self.col1:
                    self.col = self.col0
                    self.page = self.page0 if self.page >= self.page1 else self.page + 1
            else:                                   # vertikal: Seite, am Ende nächste Spalte
                self.page += 1
                if self.page > self.page1:
                    self.page = self.page0
                    self.col = self.col0 if self.col >= self.col1 else self.col + 1
        self.dirty = True

    def writeto(self, data):
        data = bytes(data)
        n, i = len(data), 0
        while i < n:
            ctrl = data[i]
            i += 1
            single = bool(ctrl & 0x80)               # Co = 1: nach einem Byte folgt wieder ein Steuerbyte
            if ctrl & 0x40:
                chunk = data[i:i + 1] if single else data[i:]
                i += len(chunk)
                self._data(chunk)
            else:
                chunk = data[i:i + 1] if single else data[i:]
                i += len(chunk)
                for b in chunk:
                    self._command(b)
        if self.dirty:
            self._publish()

    def readfrom(self, n):
        return bytes([0x00]) + bytes(max(0, n - 1))     # Statusbyte (nicht beschäftigt)

class _SSD1306Dev(_OLEDDev):
    SH1106 = False
    HEIGHT = 64

class _SSD1306_32Dev(_OLEDDev):
    SH1106 = False
    HEIGHT = 32

class _SH1106Dev(_OLEDDev):
    SH1106 = True
    HEIGHT = 64

_DEV_CLASSES['ssd1306'] = _SSD1306Dev
_DEV_CLASSES['ssd1306_32'] = _SSD1306_32Dev
_DEV_CLASSES['sh1106'] = _SH1106Dev

# ------------------------------------------------------------------ LCD HD44780 hinter PCF8574 (I2C-Rucksack)
class _LCDDev(_I2CDevice):
    """PCF8574-Port: P0 = RS, P1 = RW, P2 = EN, P3 = Licht, P4..P7 = D4..D7. Der Controller übernimmt die Daten bei der
    fallenden Flanke von EN, startet im 8-Bit-Modus und wird mit der bekannten Nibble-Folge (3,3,3,2) auf 4 Bit umgestellt."""
    COLS = 16
    ROWS = 2

    def start(self):
        self.last = 0xFF
        self.prev_en = 0
        self.light = 0
        self.four = False
        self.hi = None
        self.ddram = bytearray(b' ' * 128)
        self.cgram = bytearray(64)
        self.addr = 0
        self.cg_mode = False
        self.inc = 1
        self.shift = 0
        self.disp_on = 0
        self.cursor = 0
        self.blink = 0
        self.two = 0
        self._publish()

    def _publish(self):
        import struct
        d = self.dslot
        cur = self._cursor_cell()
        info = bytearray(160)
        info[0], info[1], info[2], info[3], info[4] = self.COLS, self.ROWS, self.light, self.cursor, self.blink
        info[5], info[6] = (cur if cur else (255, 255))
        info[7] = self.disp_on
        info[8:72] = self.cgram
        bases = (0x00, 0x40, 0x14, 0x54)
        linelen = 40 if self.ROWS <= 2 else 20
        rows = self.ROWS if self.two else 1
        for r in range(rows):
            for c in range(self.COLS):
                info[72 + r * self.COLS + c] = self.ddram[(bases[r] + (c + self.shift) % linelen) & 0x7F]
        for i, v in enumerate(struct.unpack('<40i', bytes(info))):
            _sim.disp_set(d, 8 + i, v)
        _sim.disp_set(d, 1, self.disp_on)
        _sim.disp_set(d, 6, self.ROWS)
        _sim.disp_set(d, 7, 2)
        _sim.disp_commit(d)

    def _cursor_cell(self):
        bases = (0x00, 0x40, 0x14, 0x54)
        linelen = 40 if self.ROWS <= 2 else 20
        for r in range(self.ROWS if self.two else 1):
            for c in range(self.COLS):
                if ((bases[r] + (c + self.shift) % linelen) & 0x7F) == self.addr:
                    return (c, r)
        return None

    # --- PCF8574 ---------------------------------------------------------------
    def writeto(self, data):
        changed = False
        for b in bytes(data):
            self.last = b
            light = 1 if (b & 0x08) else 0
            if light != self.light:
                self.light = light
                changed = True
            en = b & 0x04
            if self.prev_en and not en:
                self._latch(b)
                changed = True
            self.prev_en = en
        if changed:
            self._publish()

    def readfrom(self, n):
        return bytes([self.last]) * n

    # --- HD44780 ---------------------------------------------------------------
    def _latch(self, b):
        nib = (b >> 4) & 0x0F
        rs = b & 1
        if not self.four:                         # 8-Bit-Modus: D0..D3 sind nicht angeschlossen (= 0)
            self._exec(nib << 4, rs)
        elif self.hi is None:
            self.hi = (nib, rs)
        else:
            byte = (self.hi[0] << 4) | nib
            rs0 = self.hi[1]
            self.hi = None
            self._exec(byte, rs0)

    def _step(self):
        self.addr = (self.addr + (1 if self.inc else -1)) & (0x3F if self.cg_mode else 0x7F)

    def _exec(self, byte, rs):
        if rs:
            if self.cg_mode:
                self.cgram[self.addr & 63] = byte & 0x1F
            else:
                self.ddram[self.addr & 0x7F] = byte
            self._step()
        elif byte & 0x80:
            self.addr = byte & 0x7F
            self.cg_mode = False
        elif byte & 0x40:
            self.addr = byte & 0x3F
            self.cg_mode = True
        elif byte & 0x20:
            self.four = not (byte & 0x10)
            self.hi = None
            self.two = 1 if (byte & 0x08) else 0
        elif byte & 0x10:
            if byte & 0x08:
                self.shift = (self.shift + (1 if byte & 0x04 else -1)) % 40
            else:
                self.addr = (self.addr + (1 if byte & 0x04 else -1)) & 0x7F
        elif byte & 0x08:
            self.disp_on = 1 if (byte & 0x04) else 0
            self.cursor = 1 if (byte & 0x02) else 0
            self.blink = 1 if (byte & 0x01) else 0
        elif byte & 0x04:
            self.inc = 1 if (byte & 0x02) else 0
        elif byte & 0x02:
            self.addr = 0
            self.shift = 0
            self.cg_mode = False
        elif byte & 0x01:
            self.ddram = bytearray(b' ' * 128)
            self.addr = 0
            self.shift = 0
            self.inc = 1
            self.cg_mode = False

class _LCD1602Dev(_LCDDev):
    COLS = 16
    ROWS = 2

class _LCD2004Dev(_LCDDev):
    COLS = 20
    ROWS = 4

_DEV_CLASSES['lcd1602'] = _LCD1602Dev
_DEV_CLASSES['lcd2004'] = _LCD2004Dev

# ------------------------------------------------------------------ Echtzeituhr DS3231 / DS1307
def _days_from_civil(y, m, d):
    y -= m <= 2
    era = (y if y >= 0 else y - 399) // 400
    yoe = y - era * 400
    doy = (153 * (m + (-3 if m > 2 else 9)) + 2) // 5 + d - 1
    doe = yoe * 365 + yoe // 4 - yoe // 100 + doy
    return era * 146097 + doe - 719468

def _civil_from_days(z):
    z += 719468
    era = (z if z >= 0 else z - 146096) // 146097
    doe = z - era * 146097
    yoe = (doe - doe // 1460 + doe // 36524 - doe // 146096) // 365
    y = yoe + era * 400
    doy = doe - (365 * yoe + yoe // 4 - yoe // 100)
    mp = (5 * doy + 2) // 153
    d = doy - (153 * mp + 2) // 5 + 1
    m = mp + (3 if mp < 10 else -9)
    return (y + (m <= 2), m, d)

def _bcd(v):
    v = max(0, min(99, int(v)))
    return ((v // 10) << 4) | (v % 10)

def _unbcd(b):
    return (b >> 4) * 10 + (b & 0x0F)

class _RTCDev(_I2CDevice):
    """Uhr startet mit der Zeit des PCs und läuft in der Simulationszeit weiter. Zeitregister werden als Ganzes
    ausgewertet (ein Schreibzugriff stellt die Uhr), Wochentag 1 = Montag wie in der Bibliothek."""
    IS3231 = True

    def start(self):
        self.vref = _sim.vnow()
        self.epoch0 = int(_sim.wallclock())
        self.halt = False
        self.frozen = self.epoch0
        days = self.epoch0 // 86400
        self.wday = (days + 3) % 7 + 1
        self.wday_day = days
        self.regs = bytearray(64)
        if self.IS3231:
            self.regs[0x0E] = 0x1C
        self.checked = self.epoch0

    def now(self):
        return self.frozen if self.halt else self.epoch0 + int((_sim.vnow() - self.vref) / 1000.0)

    def _fields(self, t):
        days, secs = divmod(t, 86400)
        y, m, d = _civil_from_days(days)
        wd = (self.wday - 1 + (days - self.wday_day)) % 7 + 1
        return [secs % 60, (secs % 3600) // 60, secs // 3600, wd, d, m, y - 2000]

    def _time_regs(self):
        f = self._fields(self.now())
        return bytes([_bcd(f[0]) | (0x80 if (self.halt and not self.IS3231) else 0), _bcd(f[1]), _bcd(f[2]), f[3], _bcd(f[4]), _bcd(f[5]), _bcd(f[6])])

    def _set_time(self, f):
        days = _days_from_civil(2000 + f[6], max(1, min(12, f[5])), 1) + max(1, min(31, f[4])) - 1
        t = days * 86400 + f[2] * 3600 + f[1] * 60 + f[0]
        self.wday = max(1, min(7, f[3]))
        self.wday_day = days
        self.epoch0 = t - int((_sim.vnow() - self.vref) / 1000.0)
        self.frozen = t
        self.checked = t

    def _alarm_match(self, t, which):
        f = self._fields(t)
        r = self.regs
        if which == 1:
            a = (r[0x07], r[0x08], r[0x09], r[0x0A])
            if not (a[0] & 0x80) and _unbcd(a[0] & 0x7F) != f[0]: return False
            base = 1
        else:
            a = (0, r[0x0B], r[0x0C], r[0x0D])
            if f[0] != 0: return False
            base = 1
        if not (a[1] & 0x80) and _unbcd(a[1] & 0x7F) != f[1]: return False
        if not (a[2] & 0x80) and _unbcd(a[2] & 0x3F) != f[2]: return False
        if not (a[3] & 0x80):
            if a[3] & 0x40:
                if (a[3] & 0x0F) != f[3]: return False
            elif _unbcd(a[3] & 0x3F) != f[4]: return False
        return True

    def _check_alarms(self):
        now = self.now()
        t0 = max(self.checked + 1, now - 7200)
        for t in range(t0, now + 1):
            if self._alarm_match(t, 1): self.regs[0x0F] |= 0x01
            if self._alarm_match(t, 2): self.regs[0x0F] |= 0x02
        self.checked = max(self.checked, now)

    def _size(self):
        return 0x13 if self.IS3231 else 0x40

    def readfrom_mem(self, reg, n):
        size = self._size()
        if self.IS3231:
            self._check_alarms()
        tr = self._time_regs()
        out = bytearray()
        for i in range(n):
            a = (reg + i) % size
            if a < 7:
                out.append(tr[a])
            elif self.IS3231 and a == 0x11:
                t4 = int(round(self.val(0) * 4))
                out.append((t4 >> 2) & 0xFF)
            elif self.IS3231 and a == 0x12:
                out.append(((int(round(self.val(0) * 4))) & 3) << 6)
            else:
                out.append(self.regs[a])
        return bytes(out)

    def writeto_mem(self, reg, data):
        size = self._size()
        f = self._fields(self.now())
        touched = False
        for i, b in enumerate(data):
            a = (reg + i) % size
            if a == 0:
                f[0] = _unbcd(b & 0x7F); touched = True
                if not self.IS3231:
                    if (b & 0x80) and not self.halt:
                        self.frozen = self.now()
                    elif not (b & 0x80) and self.halt:
                        self.epoch0 = self.frozen - int((_sim.vnow() - self.vref) / 1000.0)
                    self.halt = bool(b & 0x80)
            elif a == 1:
                f[1] = _unbcd(b & 0x7F); touched = True
            elif a == 2:
                f[2] = _unbcd(b & 0x1F) % 12 + (12 if b & 0x20 else 0) if (b & 0x40) else _unbcd(b & 0x3F); touched = True
            elif a == 3:
                f[3] = b & 7; touched = True
            elif a == 4:
                f[4] = _unbcd(b & 0x3F); touched = True
            elif a == 5:
                f[5] = _unbcd(b & 0x1F); touched = True
            elif a == 6:
                f[6] = _unbcd(b); touched = True
            elif self.IS3231 and a == 0x0F:
                self.regs[0x0F] = (self.regs[0x0F] & 0x03 & b) | (b & 0x08)    # Alarmflags und OSF lassen sich nur löschen
            elif self.IS3231 and a >= 0x11:
                pass                                                         # Temperatur: nur lesbar
            else:
                self.regs[a] = b
        if touched:
            self._set_time(f)

class _DS3231Dev(_RTCDev):
    IS3231 = True

class _DS1307Dev(_RTCDev):
    IS3231 = False

_DEV_CLASSES['ds3231'] = _DS3231Dev
_DEV_CLASSES['ds1307'] = _DS1307Dev

# ------------------------------------------------------------------ MPU6050 (Beschleunigung, Drehrate, Temperatur)
class _MPU6050Dev(_I2CDevice):
    """Regler: 0 Nicken (Pitch), 1 Rollen (Roll), 2..4 Drehrate x/y/z in Grad/s, 5 Temperatur.
    Schwerkraft: ax = -sin(p), ay = cos(p) sin(r), az = cos(p) cos(r) (in g) - passend zu Pitch/Roll der Bibliothek."""
    def start(self):
        self._reset()

    def _reset(self):
        r = bytearray(256)
        r[0x6B] = 0x40               # nach dem Reset: Sleep-Bit gesetzt
        r[0x75] = 0x68
        self.regs = r
        self.frozen = bytes(14)

    def _sample(self):
        import math
        p, ro = math.radians(self.val(0)), math.radians(self.val(1))
        acc = (-math.sin(p), math.cos(p) * math.sin(ro), math.cos(p) * math.cos(ro))
        a_sens = (16384.0, 8192.0, 4096.0, 2048.0)[(self.regs[0x1C] >> 3) & 3]
        g_sens = (131.0, 65.5, 32.8, 16.4)[(self.regs[0x1B] >> 3) & 3]
        def s16(v):
            v = int(round(max(-32768, min(32767, v))))
            return v & 0xFFFF
        vals = [s16(a * a_sens) for a in acc]
        vals.append(s16((self.val(5) - 36.53) * 340.0))
        vals += [s16(self.val(2 + k) * g_sens) for k in range(3)]
        out = bytearray()
        for v in vals:
            out += bytes([(v >> 8) & 0xFF, v & 0xFF])
        return bytes(out)

    def readfrom_mem(self, reg, n):
        if reg < 0 or reg + n > 256:
            raise OSError(5, 'EIO')
        r = self.regs
        if not (r[0x6B] & 0x40):                        # nur wenn nicht im Sleep-Modus werden Messwerte aktualisiert
            self.frozen = self._sample()
        out = bytearray()
        for i in range(n):
            a = reg + i
            if 0x3B <= a <= 0x48:
                out.append(self.frozen[a - 0x3B])
            else:
                out.append(r[a])
        return bytes(out)

    def writeto_mem(self, reg, data):
        for i, b in enumerate(data):
            a = reg + i
            if a == 0x6B and (b & 0x80):
                self._reset()                          # Geräte-Reset (Bit löscht sich selbst, Sleep-Bit gesetzt)
            elif a in (0x75,) or 0x3B <= a <= 0x48:
                pass                                   # nur lesbar
            elif a < 256:
                self.regs[a] = b

_DEV_CLASSES['mpu6050'] = _MPU6050Dev

# ------------------------------------------------------------------ ADS1015 (12-Bit-ADC) und INA219 (Strom-/Spannungsmonitor)
def _s16(v):
    return v - 0x10000 if v & 0x8000 else v

class _ADS1015Dev(_I2CDevice):
    """Die Eingänge A0..A3 messen die echten Spannungen der Schaltung (Solver). Einzelmessung: OS-Bit startet, Ergebnis nach 1/DR."""
    _FS = (6.144, 4.096, 2.048, 1.024, 0.512, 0.256, 0.256, 0.256)
    _DR = (128, 250, 490, 920, 1600, 2400, 3300, 3300)

    def start(self):
        self.cfg = 0x0583                  # Standard: Einzelmessung, A0-A1, +-2,048 V, 1600 SPS
        self.lo = 0x8000
        self.hi = 0x7FFF
        self.raw = 0
        self.busy_until = 0.0

    def _convert(self):
        mux, pga = (self.cfg >> 12) & 7, (self.cfg >> 9) & 7
        v = [_sim.i2c_input(self.slot, k) for k in range(4)]
        if mux == 0: x = v[0] - v[1]
        elif mux == 1: x = v[0] - v[3]
        elif mux == 2: x = v[1] - v[3]
        elif mux == 3: x = v[2] - v[3]
        else: x = v[mux - 4]
        raw = int(round(x / self._FS[pga] * 2048))
        raw = max(-2048, min(2047, raw))
        return (raw & 0xFFF) << 4

    def readfrom_mem(self, reg, n):
        if reg == 0:
            if not (self.cfg & 0x0100):
                self.raw = self._convert()          # Dauermessung: immer der aktuelle Wert
            val = self.raw
        elif reg == 1:
            val = self.cfg | (0x8000 if _sim.vnow() >= self.busy_until else 0)
        elif reg == 2:
            val = self.lo
        elif reg == 3:
            val = self.hi
        else:
            raise OSError(5, 'EIO')
        return bytes([(val >> 8) & 0xFF, val & 0xFF])[:n] + bytes(max(0, n - 2))

    def writeto_mem(self, reg, data):
        if len(data) < 2:
            raise OSError(5, 'EIO')
        v = (data[0] << 8) | data[1]
        if reg == 1:
            self.cfg = v & 0x7FFF
            if (v & 0x8000) and (v & 0x0100):         # Einzelmessung starten
                self.raw = self._convert()
                self.busy_until = _sim.vnow() + 1000.0 / self._DR[(v >> 5) & 7]
        elif reg == 2:
            self.lo = v
        elif reg == 3:
            self.hi = v

class _INA219Dev(_I2CDevice):
    """VIN+ / VIN- messen den Spannungsabfall am 0,1-Ω-Shunt im Strompfad; Busspannung wird an VIN- gemessen."""
    SHUNT = 0.1

    def start(self):
        self._reset()

    def _reset(self):
        self.cfg = 0x399F
        self.cal = 0

    def _regs(self):
        vp, vm = _sim.i2c_input(self.slot, 0), _sim.i2c_input(self.slot, 1)
        rng = 0.04 * (1 << ((self.cfg >> 11) & 3))
        sh = max(-rng, min(rng, vp - vm))
        shunt_reg = int(round(sh / 10e-6))
        bus_v = max(0.0, vm)
        bus_reg = ((int(bus_v / 0.004) & 0x1FFF) << 3) | 0x02
        if bus_v > (32 if (self.cfg & 0x2000) else 16):
            bus_reg |= 0x01
        cur = (shunt_reg * self.cal) >> 12
        pwr = (cur * (bus_reg >> 3)) // 5000
        return {0: self.cfg, 1: shunt_reg & 0xFFFF, 2: bus_reg, 3: pwr & 0xFFFF, 4: cur & 0xFFFF, 5: self.cal}

    def readfrom_mem(self, reg, n):
        regs = self._regs()
        if reg not in regs:
            raise OSError(5, 'EIO')
        v = regs[reg]
        return bytes([(v >> 8) & 0xFF, v & 0xFF])[:n] + bytes(max(0, n - 2))

    def writeto_mem(self, reg, data):
        if len(data) < 2:
            raise OSError(5, 'EIO')
        v = (data[0] << 8) | data[1]
        if reg == 0:
            if v & 0x8000:
                self._reset()
            else:
                self.cfg = v
        elif reg == 5:
            self.cal = v & 0xFFFE

_DEV_CLASSES['ads1015'] = _ADS1015Dev
_DEV_CLASSES['ina219'] = _INA219Dev

# ------------------------------------------------------------------ GY-261: QMC5883L (Magnetometer) + ADXL345 (Beschleunigung)
def _tilted(slot_val, level):
    """Vektor aus der waagerechten Lage in das gekippte Sensorsystem (R = Ry(Nicken) * Rx(Rollen), Vektor' = R^T * Vektor)."""
    import math
    p, r = math.radians(slot_val(3)), math.radians(slot_val(4))
    sp, cp, sr, cr = math.sin(p), math.cos(p), math.sin(r), math.cos(r)
    x, y, z = level
    return (cp * x - sp * z,
            sp * sr * x + cr * y + cp * sr * z,
            sp * cr * x - sr * y + cp * cr * z)

def _lsb_i16(v):
    v = int(round(max(-32768, min(32767, v)))) & 0xFFFF
    return bytes([v & 0xFF, (v >> 8) & 0xFF])

class _QMC5883LDev(_I2CDevice):
    """Regler: 0 Richtung (Grad, 0 = Nord), 1 waagerechte Feldstärke (mG), 2 senkrechte Feldstärke (mG), 3 Nicken, 4 Rollen.
    Bitbelegung CTRL1 (0x09) wie im Datenblatt: OSR[7:6], RNG[5:4], ODR[3:2], MODE[1:0]; 12 LSB/mG bei +-2 G, 3 LSB/mG bei +-8 G."""
    def start(self):
        self.regs = bytearray(16)
        self.regs[0x0D] = 0xFF           # Chip-ID

    def readfrom_mem(self, reg, n):
        import math
        if reg < 0 or reg + n > 16:
            raise OSError(5, 'EIO')
        psi, h, z = math.radians(self.val(0)), self.val(1), self.val(2)
        bx, by, bz = _tilted(lambda k: self.val(k), (h * math.cos(psi), h * math.sin(psi), z))
        lsb = 3.0 if (self.regs[0x09] >> 4) & 3 == 1 else 12.0
        data = _lsb_i16(bx * lsb) + _lsb_i16(by * lsb) + _lsb_i16(bz * lsb)
        out = bytearray()
        for i in range(n):
            a = reg + i
            if a < 6:
                out.append(data[a])
            elif a == 6:
                out.append(0x01 if (self.regs[0x09] & 3) == 1 else 0x00)      # DRDY nur im Messbetrieb
            else:
                out.append(self.regs[a])
        return bytes(out)

    def writeto_mem(self, reg, data):
        for i, b in enumerate(data):
            a = reg + i
            if 0x09 <= a <= 0x0B:
                self.regs[a] = b
                if a == 0x0A and (b & 0x80):          # Software-Reset
                    self.regs[0x09] = 0

class _ADXL345Dev(_I2CDevice):
    def start(self):
        self.regs = bytearray(64)
        self.regs[0x00] = 0xE5
        self.regs[0x2C] = 0x0A
        self.regs[0x2D] = 0x00
        self.last = bytes(6)

    def readfrom_mem(self, reg, n):
        import math
        if reg < 0 or reg + n > 64:
            raise OSError(5, 'EIO')
        if self.regs[0x2D] & 0x08:                          # nur im Messbetrieb werden Daten aktualisiert
            p, r = math.radians(self.val(3)), math.radians(self.val(4))
            acc = (-math.sin(p), math.cos(p) * math.sin(r), math.cos(p) * math.cos(r))
            fmt = self.regs[0x31]
            lsb_g = 0.0039 if (fmt & 0x08) else (0.0039 * (1 << (fmt & 3)))
            self.last = b''.join(_lsb_i16(a / lsb_g) for a in acc)
        out = bytearray()
        for i in range(n):
            a = reg + i
            out.append(self.last[a - 0x32] if 0x32 <= a <= 0x37 else self.regs[a])
        return bytes(out)

    def writeto_mem(self, reg, data):
        for i, b in enumerate(data):
            a = reg + i
            if a not in (0x00,) and not (0x32 <= a <= 0x37) and a < 64:
                self.regs[a] = b

_DEV_CLASSES['qmc5883l'] = _QMC5883LDev
_DEV_CLASSES['adxl345'] = _ADXL345Dev

# ------------------------------------------------------------------ AS7262 (6-Kanal-Spektralsensor, virtuelle Register)
class _AS7262Dev(_I2CDevice):
    """Zugriff nur über die I2C-Register STATUS (0x00), WRITE (0x01) und READ (0x02); die eigentlichen Register
    (CONTROL_SETUP 0x04, INT_TIME 0x05, TEMP 0x06, LED 0x07, Rohdaten 0x08.., kalibriert 0x14..) liegen dahinter.
    Regler: 0..5 Intensität der Kanäle violett .. rot (%), 6 Temperatur."""
    _GAIN = (1.0, 3.7, 16.0, 64.0)

    def start(self):
        self.v = bytearray(0x30)
        self.v[0x00] = 0x40                       # Hardware-Version
        self.v[0x05] = 0x11                       # Integrationszeit (Standard)
        self.pending_write = None
        self.read_value = None
        self.ready_at = 0.0
        self.raw = [0] * 6
        self.cal = [0.0] * 6

    def _measure(self):
        gain = self._GAIN[(self.v[0x04] >> 4) & 3]
        tint = max(1, self.v[0x05])
        raw, cal = [], []
        for k in range(6):
            base = self.val(k) / 100.0 * 4000.0               # Zählwerte bei Verstärkung 1x und Integrationszeit 50
            raw.append(int(max(0, min(65535, round(base * gain * tint / 50.0)))))
            cal.append(base / 10.0)
        self.raw, self.cal = raw, cal

    def _vreg(self, reg):
        import struct
        if reg == 0x04:
            ready = _sim.vnow() >= self.ready_at
            return (self.v[0x04] & ~0x02) | (0x02 if (ready and self.ready_at > 0) else 0)
        if reg == 0x06:
            return int(round(self.val(6))) & 0xFF
        if 0x08 <= reg <= 0x13:
            val = self.raw[(reg - 0x08) // 2]
            return (val >> 8) & 0xFF if (reg % 2 == 0) else val & 0xFF
        if 0x14 <= reg <= 0x2B:
            return struct.pack('>f', self.cal[(reg - 0x14) // 4])[(reg - 0x14) % 4]
        return self.v[reg] if reg < len(self.v) else 0

    def _vwrite(self, reg, b):
        if reg == 0x04:
            mode = (b >> 2) & 3
            self.v[0x04] = b & ~0x02 & 0xFF
            if mode == 3:                                          # Einzelmessung aller Kanäle
                self._measure()
                self.ready_at = _sim.vnow() + max(1, self.v[0x05]) * 2.8
        elif reg in (0x05, 0x07):
            self.v[reg] = b
        elif reg < len(self.v) and reg not in (0x00, 0x06):
            self.v[reg] = b

    def readfrom_mem(self, reg, n):
        if reg == 0x00:
            return bytes([0x01 if self.read_value is not None else 0x00]) + bytes(n - 1)     # TX_VALID = 0 (frei), RX_VALID
        if reg == 0x02:
            val = self.read_value if self.read_value is not None else 0
            self.read_value = None
            return bytes([val]) + bytes(n - 1)
        raise OSError(5, 'EIO')

    def writeto_mem(self, reg, data):
        if reg != 0x01:
            raise OSError(5, 'EIO')
        for b in data:
            if self.pending_write is not None:
                self._vwrite(self.pending_write, b)
                self.pending_write = None
            elif b & 0x80:
                self.pending_write = b & 0x7F
            else:
                self.read_value = self._vreg(b)

_DEV_CLASSES['as7262'] = _AS7262Dev

# ------------------------------------------------------------------ HC-SR04 Ultraschall-Entfernungsmesser
class _HCSR04(_PinDevice):
    """TRIG: mindestens 10 µs lang HIGH startet eine Messung; ECHO bleibt so lange HIGH wie der Schall hin und zurück braucht.
    Regler: 0 Entfernung (cm), 1 Lufttemperatur (°C)."""
    def start(self):
        self.rise = None
        self.echo_start = 0.0
        self.echo_end = 0.0

    def pin_write(self, name, level):
        if name != 'TRIG':
            return
        now = _sim.vnow()
        if level:
            self.rise = _slept[0]
        elif self.rise is not None:
            width_us = (_slept[0] - self.rise) * 1000.0      # Breite = gewollte Pausen (sleep_us), unabhängig von der Rechenzeit
            self.rise = None
            if width_us >= 8.0:
                self._fire(now)

    def _fire(self, now):
        d = self.val(0)
        v = 331.3 + 0.606 * self.val(1)                       # Schallgeschwindigkeit in m/s
        t_ms = 38.0 if d > 400 else 2.0 * max(d, 2.0) / 100.0 / v * 1000.0     # ohne Hindernis: ca. 38 ms Impuls
        self.echo_start = now + 0.45
        self.echo_end = self.echo_start + t_ms

    def pin_read(self, name):
        if name == 'ECHO':
            now = _sim.vnow()
            return 1 if self.echo_start <= now < self.echo_end else 0
        return None

    def pulse(self, name, level, timeout_us):
        if name != 'ECHO' or level != 1:
            return None
        lim = timeout_us / 1000.0
        now = _sim.vnow()
        if self.echo_end <= now:                                 # kein Impuls unterwegs: bis zum Timeout warten
            _sleep_ms(lim)
            return -2
        if self.echo_start > now:
            wait = self.echo_start - now
            if wait > lim:
                _sleep_ms(lim)
                return -2
            _sleep_ms(wait)
            now = self.echo_start
        dur = self.echo_end - now
        if dur > lim:
            _sleep_ms(lim)
            return -1
        _sleep_ms(dur)
        return int(round(dur * 1000.0))

_PIN_CLASSES['hcsr04'] = _HCSR04

# ------------------------------------------------------------------ HX711 (Wägezellen-Verstärker) und Schrittmotoren
class _HX711(_PinDevice):
    """DT = LOW: Wert bereit. Je steigender SCK-Flanke erscheint das nächste Bit (MSB zuerst); nach 24 Takten wählen 1..3 weitere
    Impulse Kanal/Verstärkung. SCK länger als ~100 µs HIGH = Power-down (SCK LOW weckt). Regler: Last in Gramm."""
    ZERO = 120000
    K = 400.0                     # Zählwerte je Gramm (Beispielwerte einer Wägezelle)

    def start(self):
        self.sck = 0
        self.rise = 0.0
        self.fall = 0.0
        self.pos = 0
        self.word = 0
        self.mode = 1             # Zahl der Zusatzimpulse der letzten Frage: 1 = A128, 2 = B32, 3 = A64
        self.down = False
        self.ready_at = _sim.vnow() + 100.0
        self.seed = 12345 + self.slot

    def _noise(self):
        self.seed = (self.seed * 1103515245 + 12345) & 0x7FFFFFFF
        return (self.seed >> 16) % 7 - 3

    def _raw(self):
        w = self.val(0) * self.K + self.ZERO
        factor = {1: 1.0, 2: 0.25, 3: 0.5}.get(self.mode, 1.0)
        v = int(w * factor) + self._noise() if self.mode != 2 else 8000 + self._noise()
        return max(-8388608, min(8388607, v)) & 0xFFFFFF

    def _finish(self, now):
        n = self.pos - 24
        self.mode = n if n in (1, 2, 3) else 1
        self.pos = 0
        self.ready_at = now + 100.0

    def pin_write(self, name, level):
        if name != 'SCK':
            return
        now = _sim.vnow()
        if level and not self.sck:
            self.sck = 1
            self.rise = now
            if self.down:
                return
            if self.pos >= 25 and now - self.fall > 0.5:       # vorheriger Datenrahmen ist zu Ende
                self._finish(now)
            if self.pos == 0:
                if now < self.ready_at:
                    return                                       # nicht bereit: Takte werden ignoriert
                self.word = self._raw()
            self.pos += 1
        elif not level and self.sck:
            self.sck = 0
            self.fall = now
            if self.down:                                        # SCK wieder LOW: Aufwachen
                self.down = False
                self.pos = 0
                self.ready_at = now + 100.0

    def on_sleep(self, ms):
        if self.sck and ms >= 0.06:                              # SCK bleibt länger als 60 µs HIGH: Power-down
            self.down = True

    def pin_read(self, name):
        if name != 'DT':
            return None
        now = _sim.vnow()
        if self.down:
            return 1
        if self.pos >= 25:
            self._finish(now)
            return 1
        if 1 <= self.pos <= 24:
            return (self.word >> (24 - self.pos)) & 1
        return 0 if now >= self.ready_at else 1

_PIN_CLASSES['hx711'] = _HX711

_HALFSTEP = {(1, 0, 0, 0): 0, (1, 1, 0, 0): 1, (0, 1, 0, 0): 2, (0, 1, 1, 0): 3, (0, 0, 1, 0): 4, (0, 0, 1, 1): 5, (0, 0, 0, 1): 6, (1, 0, 0, 1): 7}

class _ULN2003(_PinDevice):
    """28BYJ-48: Spulenmuster an IN1..IN4; jeder Wechsel zum Nachbarmuster ist ein Halbschritt (4096 je Umdrehung)."""
    def start(self):
        self.lv = {'IN1': 0, 'IN2': 0, 'IN3': 0, 'IN4': 0}
        self.idx = None
        self.pos = 0
        _sim.mout_set(self.slot, 0, 0)

    def pin_write(self, name, level):
        if name not in self.lv:
            return
        self.lv[name] = 1 if level else 0
        idx = _HALFSTEP.get((self.lv['IN1'], self.lv['IN2'], self.lv['IN3'], self.lv['IN4']))
        if idx is None:
            return
        if self.idx is not None and idx != self.idx:
            d = (idx - self.idx) % 8
            if d > 4:
                d -= 8
            if d != 4:
                self.pos += d
                _sim.mout_set(self.slot, 0, self.pos)
        self.idx = idx

    def pin_read(self, name):
        return None

class _StepDir(_PinDevice):
    """STEP/DIR-Treiber (A4988): jede steigende STEP-Flanke ist ein Schritt, DIR bestimmt die Richtung, EN = HIGH sperrt."""
    def start(self):
        self.lv = {'DIR': 0, 'EN': 0, 'STEP': 0}
        self.pos = 0
        _sim.mout_set(self.slot, 0, 0)

    def pin_write(self, name, level):
        if name not in self.lv:
            return
        level = 1 if level else 0
        if name == 'STEP' and level and not self.lv['STEP'] and not self.lv['EN']:
            self.pos += 1 if self.lv['DIR'] else -1
            _sim.mout_set(self.slot, 0, self.pos)
        self.lv[name] = level

    def pin_read(self, name):
        return None

_PIN_CLASSES['uln2003'] = _ULN2003
_PIN_CLASSES['stepdir'] = _StepDir

# ------------------------------------------------------------------ TCS3200 (Farbsensor mit Frequenzausgang)
class _TCS3200(_PinDevice):
    """Ausgang OUT: Rechtecksignal (Tastverhältnis 50 %), Frequenz ~ Helligkeit des gewählten Farbkanals.
    S2/S3 wählen den Filter (00 rot, 11 grün, 01 blau, 10 klar), S0/S1 die Skalierung (01 2 %, 10 20 %, 11 100 %, 00 aus).
    Regler: 0 Rot, 1 Grün, 2 Blau (0..255 = Farbe der Probe), 3 Beleuchtung (%)."""
    F100 = 600000.0

    def start(self):
        self.lv = {'S0': None, 'S1': None, 'S2': 0, 'S3': 0, 'OE': 0}
        self.seed = 424242 + self.slot

    def pin_write(self, name, level):
        if name in self.lv:
            self.lv[name] = 1 if level else 0

    def _scale(self):
        s0, s1 = self.lv['S0'], self.lv['S1']
        if s0 is None or s1 is None:
            return 0.2                                   # Anschlüsse nicht verbunden: Modul-Vorgabe 20 %
        return {(0, 0): 0.0, (0, 1): 0.02, (1, 0): 0.2, (1, 1): 1.0}[(s0, s1)]

    def _freq(self):
        sc = self._scale()
        if sc == 0.0 or self.lv['OE']:
            return 0.0
        r, g, b = self.val(0) / 255.0, self.val(1) / 255.0, self.val(2) / 255.0
        light = max(0.0, min(1.0, self.val(3) / 100.0))
        sel = (self.lv['S2'], self.lv['S3'])
        c = {(0, 0): r, (1, 1): g, (0, 1): b, (1, 0): (r + g + b) / 3.0}[sel]
        return self.F100 * sc * (0.02 + 0.98 * c * light)

    def _jitter(self):
        self.seed = (self.seed * 1103515245 + 12345) & 0x7FFFFFFF
        return 1.0 + ((self.seed >> 16) % 201 - 100) / 20000.0       # +-0,5 %

    def pin_read(self, name):
        if name != 'OUT':
            return None
        f = self._freq()
        if f <= 0:
            return 0
        return 1 if ((_sim.vnow() / 1000.0 * f) % 1.0) < 0.5 else 0

    def pulse(self, name, level, timeout_us):
        if name != 'OUT':
            return None
        f = self._freq()
        half_us = 1e6 / (2.0 * f) * self._jitter() if f > 0 else None
        if half_us is None or half_us > timeout_us:
            _sleep_ms(timeout_us / 1000.0)
            return -2
        _sleep_ms(half_us / 1000.0)
        return int(round(half_us))

_PIN_CLASSES['tcs3200'] = _TCS3200

# ------------------------------------------------------------------ DS18B20 (1-Wire-Temperatursensor)
def _crc8_maxim(data):
    crc = 0
    for b in data:
        for _ in range(8):
            mix = (crc ^ b) & 1
            crc >>= 1
            if mix:
                crc ^= 0x8C
            b >>= 1
    return crc

class _DS18B20(_PinDevice):
    """Ereignismodell: der Bus (_OneWireBus) wertet Reset, Schreib- und Lese-Zeitfenster aus und führt das Protokoll aus."""
    ONEWIRE = True

    def start(self):
        base = bytes([0x28, 0x61, 0x16, 0x04, 0xA0 + self.slot, 0x3C, 0x01 + self.slot])
        self.rom = base + bytes([_crc8_maxim(base)])
        self.scratch = bytearray([0x50, 0x05, 0x4B, 0x46, 0x7F, 0xFF, 0x0C, 0x10, 0])      # Einschaltwert: 85 °C
        self.scratch[8] = _crc8_maxim(self.scratch[:8])
        self.conv_end = 0.0
        self.pending = None

    def rom_bit(self, i):
        return (self.rom[i // 8] >> (i % 8)) & 1

    def bits(self):
        return 9 + ((self.scratch[4] >> 5) & 3)

    def start_conv(self):
        now = _sim.vnow()
        t = self.val(0)
        raw = int(round(t * 16))
        mask = {9: ~0x7, 10: ~0x3, 11: ~0x1, 12: ~0x0}[self.bits()]
        raw = (raw & mask) & 0xFFFF
        self.pending = raw
        self.conv_end = now + {9: 93.75, 10: 187.5, 11: 375.0, 12: 750.0}[self.bits()]

    def busy(self):
        if self.pending is not None and _sim.vnow() >= self.conv_end:
            self.scratch[0], self.scratch[1] = self.pending & 0xFF, (self.pending >> 8) & 0xFF
            self.scratch[8] = _crc8_maxim(self.scratch[:8])
            self.pending = None
        return self.pending is not None

class _OneWireBus:
    def __init__(self):
        self.devs = []
        self.low_at = None
        self.gen = None
        self.req = ('idle',)
        self.presence = False
        self.read_bit = None

    # --- Protokoll als Generator: yield ('w',) erwartet ein Bit vom Master, yield ('r', bit) liefert eines ---
    def _recv(self):
        v = 0
        for i in range(8):
            bit = yield ('w',)
            v |= bit << i
        return v

    def _proto(self):
        cmd = yield from self._recv()
        devs = self.devs
        if cmd == 0xCC:
            sel = list(devs)
        elif cmd == 0x55:
            rom = bytearray()
            for _ in range(8):
                b = yield from self._recv()
                rom.append(b)
            sel = [d for d in devs if d.rom == bytes(rom)]
        elif cmd == 0x33:
            for i in range(64):
                b = 1
                for d in devs:
                    b &= d.rom_bit(i)
                yield ('r', b if devs else 1)
            return
        elif cmd == 0xF0:
            cand = list(devs)
            for i in range(64):
                b, nb = 1, 1
                for d in cand:
                    bit = d.rom_bit(i)
                    b &= bit
                    nb &= 1 - bit
                yield ('r', b)
                yield ('r', nb)
                direction = yield ('w',)
                cand = [d for d in cand if d.rom_bit(i) == direction]
                if not cand:
                    return
            return
        else:
            return
        while True:
            f = yield from self._recv()
            if f == 0x44:
                for d in sel:
                    d.start_conv()
                while True:
                    yield ('r', 0 if any(d.busy() for d in sel) else 1)      # Lesefenster: 0 = Umwandlung läuft, 1 = fertig
            elif f == 0xBE:
                for d in sel:
                    d.busy()
                data = bytearray(b'\xff' * 9)
                for d in sel:
                    for k in range(9):
                        data[k] &= d.scratch[k]
                for byte in data:
                    for i in range(8):
                        yield ('r', (byte >> i) & 1)
            elif f == 0x4E:
                th = yield from self._recv()
                tl = yield from self._recv()
                cfg = yield from self._recv()
                for d in sel:
                    d.scratch[2], d.scratch[3], d.scratch[4] = th, tl, cfg | 0x1F
                    d.scratch[8] = _crc8_maxim(d.scratch[:8])
            elif f == 0xB4:
                while True:
                    yield ('r', 1)                                            # externe Versorgung
            elif f in (0x48, 0xB8):
                pass
            else:
                return

    def _step(self, value):
        if self.gen is None:
            return
        try:
            self.req = self.gen.send(value)
        except StopIteration:
            self.req = ('idle',)
            self.gen = None

    def _reset(self):
        self.gen = self._proto()
        self.req = next(self.gen)
        self.presence = bool(self.devs)

    def pin_write(self, name, level):
        if not level:
            self.low_at = _slept[0]
            return
        if self.low_at is None:
            return
        width_us = (_slept[0] - self.low_at) * 1000.0      # Breite = gewollte Pausen, unabhängig von der Rechenzeit
        self.low_at = None
        if width_us >= 300.0:
            self._reset()
        elif self.req[0] == 'w':
            self._step(0 if width_us >= 45.0 else 1)
        elif self.req[0] == 'r':
            self.read_bit = self.req[1]
            self._step(None)

    def pin_read(self, name):
        if self.presence:
            self.presence = False
            return 0
        if self.read_bit is not None:
            b, self.read_bit = self.read_bit, None
            return b
        return 1

    def on_sleep(self, ms):
        pass

_PIN_CLASSES['ds18b20'] = _DS18B20
class _DS18B20bare(_DS18B20):
    NEEDS_PULLUP = 'DQ'               # nackter Sensor: braucht einen externen Pull-up (4,7 kΩ nach VCC)
_PIN_CLASSES['ds18b20_bare'] = _DS18B20bare
`;
