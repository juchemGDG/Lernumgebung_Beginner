// runtime.js – gemeinsamer Kern von BoardLab
//  * Speicherlayout des SharedArrayBuffers (Oberfläche <-> Worker)
//  * Python-Shim: machine (Pin, PWM), time/utime (blockierendes sleep), micropython
//  * SimRuntime: verbindet Pyodide mit dem geteilten Speicher und dem Schaltungs-Solver
//
// Der Worker ist während des Programmlaufs durch Python blockiert und kann keine Nachrichten
// empfangen. Deshalb läuft ALLES, was die Oberfläche dem Programm mitteilt (Stopp, Taster,
// Geschwindigkeit, Schaltplan), über den SharedArrayBuffer.

import { compile, evaluate } from './circuit.js';
import { DEVICES_PY } from './devices.js';
import { FRAMEBUF_PY } from './framebuf.js';

/* ------------------------------------------------------------ Speicherlayout */
export const I = {
  STOP: 0,      // (ungenutzt, Stopp läuft über den Interrupt-Puffer)
  STATE: 1,     // 0 = bereit, 1 = läuft
  SPEED: 2,     // Simulationsgeschwindigkeit in Prozent (100 = Echtzeit)
  PINVER: 3,    // Zähler: Worker hat Pin-Zustand geändert
  INVER: 4,     // Zähler: Oberfläche hat Eingabe geändert (Taster)
  WAKE: 5,      // Futex: weckt den Worker aus sleep()
  NETVER: 6,    // Zähler: neuer Schaltplan
  NETLEN: 7,    // Länge des Schaltplan-JSON in Bytes
  BTN: 16,      // 16 Taster-Slots
  PIN: 32,      // je GPIO 4 Werte: mode (0 aus, 1 Eingang, 2 Ausgang, 3 analog), out, pull, duty
  POT: 288,     // 16 Poti-Slots, Stellung 0..1000 (Promille)
  FREQ: 304,    // je GPIO: PWM-Frequenz in Hz (0 = keine)
  DISP: 1280,   // DISP_SLOTS Anzeigen je DISP_STRIDE Werte: Kopf (ver, an, invers, Kontrast, Flags, alles an, Höhe, Art), dann 256 Werte Pixeldaten (Seiten 0-7 x 128 Spalten, 4 Byte je Wert)
  MOUT: 1810,   // 16 Modul-Slots je 4 Werte: Ausgaben der Module an die Oberfläche (Schrittmotor: Position in Schritten)
  SENS: 1024,   // 16 Modul-Slots je SENS_N Messwerte (Wert * 1000)
  NEO: 400,     // NEO_CH Kanäle je NEO_STRIDE Werte: GPIO+1 (0 = frei), n, bpp, Version, dann NEO_MAXPX Pixel (0xWWRRGGBB)
};
export const DISP_SLOTS = 2;
export const DISP_STRIDE = 264;
export const DISP_HEAD = 8;
export const MOUT_N = 4;
export const SENS_SLOTS = 16;
export const SENS_N = 16;
export const NEO_CH = 8;
export const NEO_STRIDE = 68;
export const NEO_HEAD = 4;
export const NEO_MAXPX = 64;
export const MAX_GPIO = 64;
export const NET_OFFSET = 8192;
export const NET_MAX = 56000;
export const SAB_SIZE = 69632;

export function createShared() {
  const sab = new SharedArrayBuffer(SAB_SIZE);
  const intSab = new SharedArrayBuffer(8); // Unterbrechungs-Puffer für Pyodide (setInterruptBuffer)
  const int = new Int32Array(sab);
  int[I.SPEED] = 100;
  for (let s = 0; s < 16; s++) int[I.POT + s] = 500;
  return { sab, intSab };
}

export function writeNetlist(shared, net) {
  const bytes = new TextEncoder().encode(JSON.stringify(net));
  if (bytes.length > NET_MAX) throw new Error('Schaltplan zu groß');
  new Uint8Array(shared.sab, NET_OFFSET, bytes.length).set(bytes);
  const int = new Int32Array(shared.sab);
  Atomics.store(int, I.NETLEN, bytes.length);
  Atomics.add(int, I.NETVER, 1);
  Atomics.add(int, I.WAKE, 1); Atomics.notify(int, I.WAKE);
}

export function readNetlist(shared) {
  const int = new Int32Array(shared.sab);
  const len = Atomics.load(int, I.NETLEN);
  const copy = new Uint8Array(len);
  copy.set(new Uint8Array(shared.sab, NET_OFFSET, len)); // TextDecoder akzeptiert keine Shared-Views
  return len ? JSON.parse(new TextDecoder().decode(copy)) : null;
}

export function readPin(int, gpio) {
  const b = I.PIN + gpio * 4;
  return { mode: Atomics.load(int, b), out: Atomics.load(int, b + 1), pull: Atomics.load(int, b + 2), duty: Atomics.load(int, b + 3), freq: Atomics.load(int, I.FREQ + gpio) };
}

// Pixel-Daten der NeoPixel-Kette an einem GPIO (oder null)
export function readNeo(int, gpio) {
  for (let c = 0; c < NEO_CH; c++) {
    const b = I.NEO + c * NEO_STRIDE;
    if (Atomics.load(int, b) !== gpio + 1) continue;
    const n = Atomics.load(int, b + 1), bpp = Atomics.load(int, b + 2);
    const px = [];
    for (let i = 0; i < n; i++) {
      const v = Atomics.load(int, b + NEO_HEAD + i);
      px.push({ r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255, w: bpp === 4 ? (v >>> 24) & 255 : 0 });
    }
    return { n, bpp, px };
  }
  return null;
}

export function resetPins(int) {
  for (let i = I.MOUT; i < I.MOUT + 64; i++) Atomics.store(int, i, 0);
  for (let i = I.DISP; i < I.DISP + DISP_SLOTS * DISP_STRIDE; i++) Atomics.store(int, i, 0);
  for (let i = I.NEO; i < I.NEO + NEO_CH * NEO_STRIDE; i++) Atomics.store(int, i, 0);
  for (let g = 0; g < MAX_GPIO; g++) {
    const b = I.PIN + g * 4;
    Atomics.store(int, b, 0); Atomics.store(int, b + 1, 0); Atomics.store(int, b + 2, 0); Atomics.store(int, b + 3, -1);
    Atomics.store(int, I.FREQ + g, 0);
  }
  Atomics.add(int, I.PINVER, 1);
}

export function setButton(shared, slot, pressed) {
  const int = new Int32Array(shared.sab);
  Atomics.store(int, I.BTN + slot, pressed ? 1 : 0);
  Atomics.add(int, I.INVER, 1);
  Atomics.add(int, I.WAKE, 1); Atomics.notify(int, I.WAKE); // Worker sofort wecken (für Interrupts)
}

// Messwert k des I2C-Moduls in Slot (als Wert * 1000 abgelegt)
// Anzeige (OLED/LCD): Kopf + Bytes aus dem geteilten Speicher lesen
export function readDisplay(int, dslot) {
  const b = I.DISP + dslot * DISP_STRIDE;
  const head = { ver: Atomics.load(int, b), on: Atomics.load(int, b + 1), invert: Atomics.load(int, b + 2), contrast: Atomics.load(int, b + 3), flags: Atomics.load(int, b + 4), entire: Atomics.load(int, b + 5), height: Atomics.load(int, b + 6), kind: Atomics.load(int, b + 7) };
  const bytes = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) {
    const v = Atomics.load(int, b + DISP_HEAD + i);
    bytes[i * 4] = v & 255; bytes[i * 4 + 1] = (v >> 8) & 255; bytes[i * 4 + 2] = (v >> 16) & 255; bytes[i * 4 + 3] = (v >>> 24) & 255;
  }
  return { ...head, bytes };
}
export function dispVersion(int, dslot) { return Atomics.load(int, I.DISP + dslot * DISP_STRIDE); }

// Ausgabewerte eines Moduls (z. B. Schrittmotor-Position) lesen
export function readMout(int, slot) {
  return Array.from({ length: MOUT_N }, (_, k) => Atomics.load(int, I.MOUT + slot * MOUT_N + k));
}

export function setSens(shared, slot, k, value) {
  const int = new Int32Array(shared.sab);
  Atomics.store(int, I.SENS + slot * SENS_N + k, Math.round(value * 1000));
  Atomics.add(int, I.INVER, 1);       // Module an GPIO-Leitungen wirken elektrisch: neu berechnen
}

// Alle Messwerte der Module als [Slot][k] (Fließkomma)
export function readSensAll(int) {
  return Array.from({ length: SENS_SLOTS }, (_, s) => Array.from({ length: SENS_N }, (_, k) => Atomics.load(int, I.SENS + s * SENS_N + k) / 1000));
}

export function setPot(shared, slot, permille) {
  const int = new Int32Array(shared.sab);
  Atomics.store(int, I.POT + slot, Math.max(0, Math.min(1000, Math.round(permille))));
  Atomics.add(int, I.INVER, 1);
}

export function requestStop(shared) {
  const int = new Int32Array(shared.sab);
  Atomics.store(new Uint8Array(shared.intSab), 0, 2);  // SIGINT: Pyodide prüft den Puffer in Python-Schleifen,
                                                       // sleep() verbraucht ihn über _sim.stopped()
  Atomics.add(int, I.WAKE, 1); Atomics.notify(int, I.WAKE);
}

/* ---------------------------------------------------------------- Python-Shim */
export const SHIM_PY = String.raw`
import sys, types, time as _time, traceback, json as _json
import _sim
if '/lib' not in sys.path:
    sys.path.insert(0, '/lib')
import os as _os
_listdir = _os.listdir
def _board_listdir(path='.'):
    # /lib enthält in Pyodide auch das Python-Verzeichnis der Standardbibliothek - am Board sieht man dort nur die eigenen Dateien
    names = _listdir(path)
    return [n for n in names if not n.startswith('python')] if str(path).rstrip('/') == '/lib' else names
_os.listdir = _board_listdir

_MASK = (1 << 30) - 1
_HALF = 1 << 29
_cfg = {'gpios': set(), 'input_only': set(), 'adc': set(), 'alias': {}, 'adc_full': None, 'i2c_default': {}}
_hw = {}        # gpio -> [mode, out, pull, duty, freq]
_irqs = {}      # gpio -> [trigger, handler, pin, last]

# ------------------------------------------------------------------ Zeit
def _check_stop():
    if _sim.stopped():
        raise KeyboardInterrupt

_slept = [0.0]                       # Summe aller gewollten Pausen in ms (Impulsbreiten von Modulen werden daran gemessen, nicht an der Rechenzeit)

def _sleep_ms(ms):
    _slept[0] += ms
    if _pin_state:
        for _d in tuple(_pin_state.values()):
            _d.on_sleep(ms)
    if ms < 0.2:                       # Mikro-Pausen (sleep_us): nur die virtuelle Uhr vorstellen, nicht wirklich warten
        _check_stop()
        _sim.vadvance(ms)
        if _irqs:
            _poll_irqs()
        return
    sys.stdout.flush()
    end = _sim.vnow() + ms
    while True:
        _check_stop()
        rem = end - _sim.vnow()
        if rem <= 0:
            break
        _sim.wait(min(rem, 5.0))
        if _irqs:
            _poll_irqs()
    if _irqs:
        _poll_irqs()

def sleep(s):      _sleep_ms(max(float(s), 0.0) * 1000.0)
def sleep_ms(ms):  _sleep_ms(max(float(ms), 0.0))
def sleep_us(us):  _sleep_ms(max(float(us), 0.0) / 1000.0)
def ticks_ms():    return int(_sim.vnow()) & _MASK
def ticks_us():    return int(_sim.vnow() * 1000.0) & _MASK
def ticks_cpu():   return ticks_us()
def ticks_add(t, d): return (t + d) & _MASK
def ticks_diff(a, b):
    d = (a - b) & _MASK
    return d - (_MASK + 1) if d & _HALF else d

for _n, _f in (('sleep', sleep), ('sleep_ms', sleep_ms), ('sleep_us', sleep_us), ('ticks_ms', ticks_ms),
               ('ticks_us', ticks_us), ('ticks_cpu', ticks_cpu), ('ticks_add', ticks_add), ('ticks_diff', ticks_diff)):
    setattr(_time, _n, _f)
sys.modules['utime'] = _time

# ------------------------------------------------------------------ machine
def _push(pin_id, st):
    _sim.pin_set(pin_id, st[0], st[1], st[2], st[3], st[4])

# ------------------------------------------------------------------ Module an GPIO-Leitungen (Ultraschall, ...)
_PIN_CLASSES = {}      # chip -> Modellklasse (devices.js)
_pin_state = {}        # (chip, slot) -> Modell; Zustand gilt für einen Programmlauf
_pin_devs = {}         # gpio -> (Modell, Anschlussname)
_pin_nv = [-1]

class _PinDevice:
    def __init__(self, slot):
        self.slot = slot
        self.start()
    def start(self):
        pass
    def val(self, k):
        return _sim.sens(self.slot, k) / 1000.0
    def pin_write(self, name, level):
        pass
    def pin_read(self, name):
        return None
    def on_sleep(self, ms):
        pass

def _pin_dev(gpio):
    nv = _sim.netver()
    if nv != _pin_nv[0]:
        _pin_nv[0] = nv
        _pin_devs.clear()
        buses = {}
        for m in _json.loads(_sim.pinmod_find()):
            cls = _PIN_CLASSES.get(m['chip'])
            if cls is None or not m['powered']:
                continue
            if getattr(cls, 'NEEDS_PULLUP', None) and not m['pullups'].get(cls.NEEDS_PULLUP):
                continue                                   # ohne Pull-up arbeitet der Bus nicht
            key = (m['chip'], m['slot'])
            dev = _pin_state.get(key)
            if dev is None:
                dev = _pin_state[key] = cls(m['slot'])
            for name, g in m['pins'].items():
                if g is None:
                    continue
                if getattr(cls, 'ONEWIRE', False):
                    buses.setdefault(g, []).append(dev)        # mehrere 1-Wire-Geräte teilen sich eine Leitung
                else:
                    _pin_devs[g] = (dev, name)
        for g, devs in buses.items():
            bkey = ('onewire', g)
            bus = _pin_state.get(bkey)
            if bus is None:
                bus = _pin_state[bkey] = _OneWireBus()
            bus.devs = devs
            _pin_devs[g] = (bus, 'DQ')
    return _pin_devs.get(gpio)

class Pin:
    IN = 0
    OUT = 1
    OPEN_DRAIN = 7
    PULL_UP = 2
    PULL_DOWN = 1
    IRQ_RISING = 1
    IRQ_FALLING = 2

    def __init__(self, id, mode=-1, pull=-1, *, value=None, drive=None, hold=None, alt=None):
        if isinstance(id, str):
            id = _cfg['alias'].get(id, id)
        if not isinstance(id, int) or id not in _cfg['gpios']:
            raise ValueError('invalid pin')
        self.id = id
        self._st = _hw.setdefault(id, [0, 0, 0, -1, 0])
        self.init(mode, pull, value=value)

    def init(self, mode=-1, pull=-1, *, value=None, drive=None, hold=None, alt=None):
        st = self._st
        if value is not None:
            st[1] = 1 if value else 0
        if mode != -1 and mode is not None:
            if mode in (Pin.OUT, Pin.OPEN_DRAIN):
                if self.id in _cfg['input_only']:
                    raise ValueError('pin can only be input')
                st[0] = 2
            else:
                st[0] = 1
                st[3] = -1
        if pull is None:
            st[2] = 0
        elif pull != -1:
            if self.id in _cfg['input_only'] and pull:
                _sim.warn('GPIO%d hat keinen internen Pull-up/Pull-down (nur GPIO 0-33 haben ihn) - die Einstellung wirkt nicht.' % self.id)
                st[2] = 0
            else:
                st[2] = 1 if pull == Pin.PULL_UP else (2 if pull == Pin.PULL_DOWN else 0)
        _push(self.id, st)

    def value(self, x=None):
        st = self._st
        if x is None:
            d = _pin_dev(self.id)
            if d is not None:
                lv = d[0].pin_read(d[1])
                if lv is not None:
                    return lv
            if st[0] == 2:
                return st[1]
            return _sim.pin_get(self.id)
        st[1] = 1 if x else 0
        _push(self.id, st)
        d = _pin_dev(self.id)
        if d is not None:
            d[0].pin_write(d[1], st[1])

    def __call__(self, x=None):
        return self.value(x)

    def on(self):  self.value(1)
    def off(self): self.value(0)
    def high(self): self.value(1)
    def low(self):  self.value(0)
    def toggle(self): self.value(0 if self._st[1] else 1)

    def irq(self, handler=None, trigger=3, *, priority=1, wake=None, hard=False):
        if handler is None:
            _irqs.pop(self.id, None)
            return None
        _irqs[self.id] = [trigger, handler, self, _sim.pin_get(self.id)]
        return None

    def __repr__(self):
        return 'Pin(%d)' % self.id
Pin.__module__ = 'machine'

def _poll_irqs():
    for gid in list(_irqs):
        ent = _irqs.get(gid)
        if ent is None:
            continue
        lvl = _sim.pin_get(gid)
        if lvl != ent[3]:
            edge = 1 if lvl else 2
            ent[3] = lvl
            if ent[0] & edge:
                try:
                    ent[1](ent[2])
                except KeyboardInterrupt:
                    raise
                except BaseException as e:
                    sys.stderr.write('Fehler im IRQ-Handler:\n')
                    _print_exc(e)

class PWM:
    def __init__(self, pin, freq=None, duty=None, duty_u16=None, duty_ns=None):
        if not isinstance(pin, Pin):
            pin = Pin(pin)
        if pin.id in _cfg['input_only']:
            raise ValueError('pin can only be input')
        self._pin = pin
        self._freq = int(freq) if freq else 5000
        self._u16 = 0
        pin._st[0] = 2
        pin._st[3] = 0
        pin._st[4] = self._freq
        if duty is not None:
            self.duty(duty)
        elif duty_u16 is not None:
            self.duty_u16(duty_u16)
        elif duty_ns is not None:
            self.duty_ns(duty_ns)
        else:
            _push(pin.id, pin._st)

    def init(self, *, freq=None, duty=None, duty_u16=None, duty_ns=None):
        if freq is not None: self.freq(freq)
        if duty is not None: self.duty(duty)
        if duty_u16 is not None: self.duty_u16(duty_u16)
        if duty_ns is not None: self.duty_ns(duty_ns)

    def freq(self, f=None):
        if f is None:
            return self._freq
        if not 1 <= f <= 40000000:
            raise ValueError('freq must be within 1Hz-40MHz')
        self._freq = int(f)
        self._pin._st[4] = self._freq
        _push(self._pin.id, self._pin._st)

    def duty_ns(self, ns=None):
        if ns is None:
            return int(self._u16 / 65535.0 / self._freq * 1e9)
        self.duty_u16(int(ns * 1e-9 * self._freq * 65535))

    def duty_u16(self, d=None):
        if d is None:
            return self._u16
        self._u16 = max(0, min(65535, int(d)))
        self._pin._st[0] = 2
        self._pin._st[3] = self._u16
        _push(self._pin.id, self._pin._st)

    def duty(self, d=None):
        if d is None:
            return self._u16 // 64
        self.duty_u16(max(0, min(1023, int(d))) * 65535 // 1023)

    def deinit(self):
        self._pin._st[3] = -1
        _push(self._pin.id, self._pin._st)
PWM.__module__ = 'machine'

_ADC_FULL = (1.1, 1.5, 2.2, 3.3)   # Vollausschlag je Dämpfung in Volt (ATTN_0DB ... ATTN_11DB); 11 dB ~ 3,3 V (am echten ESP32 sättigt der ADC ab ca. 3,1 V)
_ADC_NAME = ('ATTN_0DB', 'ATTN_2_5DB', 'ATTN_6DB', 'ATTN_11DB')
_adc_warned = set()

class ADC:
    ATTN_0DB = 0
    ATTN_2_5DB = 1
    ATTN_6DB = 2
    ATTN_11DB = 3
    WIDTH_9BIT = 0
    WIDTH_10BIT = 1
    WIDTH_11BIT = 2
    WIDTH_12BIT = 3

    def __init__(self, pin, *, atten=0):
        if not isinstance(pin, Pin):
            pin = Pin(pin)
        if pin.id not in _cfg['adc']:
            raise ValueError('invalid pin')
        self._pin = pin
        self._atten = 0
        self._bits = 12
        self.atten(atten)
        pin._st[0] = 3          # analog: kein Pegel, kein Pull
        pin._st[2] = 0
        pin._st[3] = -1
        _push(pin.id, pin._st)

    def atten(self, a):
        if a not in (0, 1, 2, 3):
            raise ValueError('invalid atten')
        self._atten = a

    def width(self, w):
        bits = w + 9 if 0 <= w <= 3 else w
        if bits not in (9, 10, 11, 12):
            raise ValueError('invalid width')
        self._bits = bits

    def _volts(self):
        v = _sim.adc_volts(self._pin.id)
        full = _cfg['adc_full'] or _ADC_FULL[self._atten]
        if v > full + 0.05 and self._pin.id not in _adc_warned:
            _adc_warned.add(self._pin.id)
            tip = '' if self._atten == 3 or _cfg['adc_full'] else ' Tipp: adc.atten(ADC.ATTN_11DB) misst bis ca. 3,3 V.'
            _sim.warn('GPIO%d: %.2f V liegen über dem Messbereich von %s (ca. %.1f V) - der ADC liefert nur den Höchstwert.%s'
                      % (self._pin.id, v, ('ADC' if _cfg['adc_full'] else _ADC_NAME[self._atten]), full, tip))
        return max(0.0, min(v, full)), full

    def read_u16(self):
        v, full = self._volts()
        return int(round(v / full * 65535))

    def read(self):
        v, full = self._volts()
        return int(round(v / full * ((1 << self._bits) - 1)))

    def read_uv(self):
        v, full = self._volts()
        return int(round(v * 1000000))

    def __repr__(self):
        return 'ADC(Pin(%d))' % self._pin.id
ADC.__module__ = 'machine'

# ------------------------------------------------------------------ I2C
_DEV_CLASSES = {}   # chip -> Modellklasse (devices.js)
_i2c_state = {}     # (slot, chip, addr) -> Gerät; der Zustand gilt für einen Programmlauf

class _I2CDevice:
    """Basis der Gerätemodelle: Messwerte aus den Reglern, Standardverhalten ohne Funktion."""
    def __init__(self, slot, addr):
        self.slot = slot
        self.addr = addr
    dslot = 0
    def start(self):
        pass
    def val(self, k):
        return _sim.sens(self.slot, k) / 1000.0
    def writeto(self, data):
        pass
    def readfrom(self, n):
        return bytes(n)
    def readfrom_mem(self, reg, n):
        raise OSError(5, 'EIO')
    def writeto_mem(self, reg, data):
        raise OSError(5, 'EIO')

def _i2c_devices(scl, sda):
    """Geräte, die an genau diesen beiden GPIOs hängen und versorgt sind: {Adresse: Modell}"""
    found = {}
    for addr, chip, slot, dslot in _json.loads(_sim.i2c_find(scl, sda)):
        cls = _DEV_CLASSES.get(chip)
        if cls is None:
            continue
        key = (slot, chip, addr)
        dev = _i2c_state.get(key)
        if dev is None:
            dev = _i2c_state[key] = cls(slot, addr)
            dev.dslot = dslot
            dev.start()
        found[addr] = dev
    return found

class _I2CBus:
    def __init__(self, scl, sda, freq):
        for p in (scl, sda):
            if not isinstance(p, Pin):
                raise TypeError("scl and sda must be Pin objects")
        self.scl = scl
        self.sda = sda
        self.freq = freq
        for p in (scl, sda):
            p._st[0] = 4        # I2C-Leitung (offener Kollektor, Pull-up am Modul)
            p._st[2] = 0
            p._st[3] = -1
            _push(p.id, p._st)

    def init(self, *a, **k):
        pass
    def deinit(self):
        pass

    def _dev(self, addr):
        d = _i2c_devices(self.scl.id, self.sda.id).get(addr)
        if d is None:
            raise OSError(19, 'ENODEV')
        return d

    def scan(self):
        return sorted(_i2c_devices(self.scl.id, self.sda.id))

    def writeto(self, addr, buf, stop=True):
        self._dev(addr).writeto(bytes(buf))
        return len(buf)

    def writevto(self, addr, vector, stop=True):
        data = b''.join(bytes(v) for v in vector)
        self._dev(addr).writeto(data)
        return len(data)

    def readfrom(self, addr, nbytes, stop=True):
        return bytes(self._dev(addr).readfrom(nbytes))

    def readfrom_into(self, addr, buf, stop=True):
        data = self._dev(addr).readfrom(len(buf))
        buf[:] = bytes(data)

    def readfrom_mem(self, addr, memaddr, nbytes, *, addrsize=8):
        return bytes(self._dev(addr).readfrom_mem(memaddr, nbytes))

    def readfrom_mem_into(self, addr, memaddr, buf, *, addrsize=8):
        buf[:] = bytes(self._dev(addr).readfrom_mem(memaddr, len(buf)))

    def writeto_mem(self, addr, memaddr, buf, *, addrsize=8):
        self._dev(addr).writeto_mem(memaddr, bytes(buf))

class I2C(_I2CBus):
    def __init__(self, id=-1, *, scl=None, sda=None, freq=400000):
        if id not in (-1, 0, 1):
            raise ValueError("I2C(%s) doesn't exist" % id)
        if id in (0, 1):       # Hardware-I2C: Standardpins des Boards, wenn keine angegeben sind
            if _cfg['i2c_default'] and id not in _cfg['i2c_default']:
                raise ValueError("I2C(%s) doesn't exist" % id)
            dscl, dsda = _cfg['i2c_default'].get(id) or {0: (18, 19), 1: (25, 26)}[id]
            scl = scl if scl is not None else Pin(dscl)
            sda = sda if sda is not None else Pin(dsda)
        if scl is None or sda is None:
            raise ValueError('scl and sda must be specified')
        _I2CBus.__init__(self, scl, sda, freq)
I2C.__module__ = 'machine'

class SoftI2C(_I2CBus):
    def __init__(self, scl, sda, *, freq=400000, timeout=255):
        _I2CBus.__init__(self, scl, sda, freq)
SoftI2C.__module__ = 'machine'

def _later(name):
    class _Stub:
        def __init__(self, *a, **k):
            raise NotImplementedError('machine.%s wird in einer späteren Ausbaustufe von BoardLab simuliert.' % name)
    _Stub.__name__ = name
    _Stub.__qualname__ = name
    return _Stub

def _time_pulse_us(pin, pulse_level, timeout_us=1000000):
    d = _pin_dev(pin.id)
    if d is not None and hasattr(d[0], 'pulse'):
        res = d[0].pulse(d[1], pulse_level, timeout_us)      # exakte Dauer des vom Modul erzeugten Impulses (ohne Abtastfehler)
        if res is not None:
            return res
    # Dauer eines Impulses am Pin in Mikrosekunden (virtuelle Zeit); -2: Impuls beginnt nicht, -1: endet nicht rechtzeitig
    lim = timeout_us / 1000.0
    t = _sim.vnow()
    while pin.value() != pulse_level:
        _check_stop()
        if _sim.vnow() - t > lim:
            return -2
    t0 = _sim.vnow()
    while pin.value() == pulse_level:
        _check_stop()
        if _sim.vnow() - t0 > lim:
            return -1
    return int((_sim.vnow() - t0) * 1000.0)

def _freq(hz=None):
    return 240000000
def _reset():
    raise SystemExit('machine.reset(): Neustart des Boards (Simulation beendet)')
def _idle():
    _sleep_ms(1)
def _lightsleep(ms=None):
    _sleep_ms(float(ms) if ms else 0)
def _deepsleep(ms=None):
    _sleep_ms(float(ms) if ms else 0)
    raise SystemExit('machine.deepsleep(): Board schläft - Simulation beendet')
def _noop(*a, **k): return 0

machine = types.ModuleType('machine')
machine.Pin = Pin
machine.PWM = PWM
machine.ADC = ADC
machine.I2C = I2C
machine.time_pulse_us = _time_pulse_us
machine.SoftI2C = SoftI2C
for _nm in ('SPI', 'SoftSPI', 'UART', 'Timer', 'RTC', 'TouchPad', 'DAC'):
    setattr(machine, _nm, _later(_nm))
machine.freq = _freq
machine.reset = _reset
machine.soft_reset = _reset
machine.idle = _idle
machine.lightsleep = _lightsleep
machine.deepsleep = _deepsleep
machine.disable_irq = _noop
machine.enable_irq = _noop
machine.unique_id = lambda: b'\xde\xad\xbe\xef\x00\x01'
sys.modules['machine'] = machine

# ------------------------------------------------------------------ neopixel
class NeoPixel:
    ORDER = (1, 0, 2, 3)

    def __init__(self, pin, n, bpp=3, timing=0):
        if not isinstance(pin, Pin):
            raise TypeError("expected Pin object")
        if bpp not in (3, 4):
            raise ValueError('invalid bpp')
        if not 0 < n <= 64:
            raise ValueError('NeoPixel: im Simulator sind 1 bis 64 LEDs je Kette möglich')
        self.pin = pin
        self.n = n
        self.bpp = bpp
        self.timing = timing
        self._px = [(0,) * bpp] * n
        self._ch = _sim.neo_open(pin.id, n, bpp)
        if self._ch < 0:
            raise RuntimeError('NeoPixel: im Simulator sind höchstens 8 verschiedene Datenpins möglich')
        pin._st[0] = 2
        _push(pin.id, pin._st)

    def __len__(self):
        return self.n

    def __setitem__(self, i, v):
        if not -self.n <= i < self.n:
            raise IndexError('index out of range')
        c = []
        for k in range(self.bpp):
            x = v[k]
            if not 0 <= x <= 255:
                raise ValueError('bytes value out of range')
            c.append(int(x))
        self._px[i] = tuple(c)

    def __getitem__(self, i):
        if not -self.n <= i < self.n:
            raise IndexError('index out of range')
        return self._px[i]

    def fill(self, v):
        c = tuple(int(v[k]) for k in range(self.bpp))
        for k in range(self.bpp):
            if not 0 <= c[k] <= 255:
                raise ValueError('bytes value out of range')
        self._px = [c] * self.n

    def write(self):
        for i, c in enumerate(self._px):
            val = (c[0] << 16) | (c[1] << 8) | c[2]
            if self.bpp == 4:
                val |= c[3] << 24
            _sim.neo_px(self._ch, i, val)
        _sim.neo_commit(self._ch)
NeoPixel.__module__ = 'neopixel'

neopixel = types.ModuleType('neopixel')
neopixel.NeoPixel = NeoPixel
sys.modules['neopixel'] = neopixel

micropython = types.ModuleType('micropython')
micropython.const = lambda x: x
micropython.opt_level = _noop
micropython.mem_info = lambda *a: print('mem: total=100000, used=20000, free=80000')
micropython.kbd_intr = _noop
sys.modules['micropython'] = micropython

import gc as _gc
_gc.mem_free = lambda: 80000
_gc.mem_alloc = lambda: 20000

# ------------------------------------------------------------------ Start
def _print_exc(e):
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == 'main.py' or _is_board_lib(f.filename)]
    lines = ['Traceback (most recent call last):']
    for f in frames:
        lines.append('  File "%s", line %d, in %s' % (f.filename.split('/')[-1], f.lineno, f.name))
    if isinstance(e, SyntaxError):
        lines.append('  File "main.py", line %s' % e.lineno)
        lines.append('%s: %s' % (type(e).__name__, e.msg))
    else:
        msg = str(e)
        lines.append('%s: %s' % (type(e).__name__, msg) if msg else type(e).__name__)
    if isinstance(e, ModuleNotFoundError) and (e.name or '').startswith('nitbw_'):
        lines.append("Tipp: '%s' ist nicht auf dem Board installiert - mit dem Knopf 'Bibliotheken' im Kopf installieren." % e.name)
    sys.stderr.write('\n'.join(lines) + '\n')

def _is_board_lib(path):
    # Dateien der installierten Bibliotheken (/lib/nitbw_x.py), nicht die Standardbibliothek von Pyodide (/lib/python3xx.zip/...)
    return str(path or '').startswith('/lib/') and not str(path).startswith('/lib/python')

def _purge_libs():
    # Bibliotheken aus /lib sind bei jedem Start frisch (wie nach einem Soft-Reset des Boards)
    for n in [n for n, m in list(sys.modules.items()) if _is_board_lib(getattr(m, '__file__', ''))]:
        del sys.modules[n]
    sys.path_importer_cache.clear()     # neue/entfernte Dateien in /lib sofort sichtbar (invalidate_caches gibt es in Pyodide nicht)

def _sim_run(src, gpios, input_only, adc, extra='{}'):
    import json
    ex = json.loads(extra)
    _cfg['gpios'] = set(gpios)
    _cfg['input_only'] = set(input_only)
    _cfg['adc'] = set(adc)
    _cfg['alias'] = ex.get('aliases') or {}
    _cfg['adc_full'] = ex.get('adcFull')
    _cfg['i2c_default'] = {int(k): v for k, v in (ex.get('i2cDefault') or {}).items()}
    _adc_warned.clear()
    _i2c_state.clear()
    _pin_state.clear()
    _pin_devs.clear()
    _pin_nv[0] = -1
    _purge_libs()
    _hw.clear()
    _irqs.clear()
    _sim.reset_pins()
    status = 'done'
    try:
        code = compile(src, 'main.py', 'exec')
        exec(code, {'__name__': '__main__'})
    except KeyboardInterrupt:
        status = 'stopped'
    except SystemExit as e:
        status = 'exit'
        if e.code not in (None, 0) and isinstance(e.code, str):
            sys.stderr.write(e.code + '\n')
    except BaseException as e:
        status = 'error'
        _print_exc(e)
    finally:
        _irqs.clear()
        sys.stdout.flush()
        sys.stderr.flush()
    return status
`;

/* ------------------------------------------------------------------ Laufzeit */
const MAX_LAG_MS = 50;            // mehr holt wait() nicht nach (z. B. nach dem Ruhezustand des Rechners)

export class SimRuntime {
  // post(msg) schickt Nachrichten an die Oberfläche
  constructor({ pyodide, shared, post }) {
    this.py = pyodide;
    this.shared = shared;
    this.post = post;
    this.int = new Int32Array(shared.sab);
    this.vt = 0;
    this.lag = 0;                 // zu lang gewartete virtuelle ms, siehe wait()
    this.lastReal = performance.now();
    this.cacheKey = '';
    this.compiled = null;
    this.result = null;
    this.netVer = -1;
    this.outBuf = '';
    this.errBuf = '';
    this.lastFlush = 0;
    this.dec = new TextDecoder();
  }

  init() {
    const { py, int } = this;
    const self = this;
    py.registerJsModule('_sim', {
      stopped: () => {                      // einmaliges Verbrauchen der Stopp-Anforderung
        if (Atomics.compareExchange(self.intBuf, 0, 2, 0) === 2) return true;
        return false;
      },
      vnow: () => self.vnow(),
      vadvance: (ms) => { self.vnow(); self.vt += ms; },
      wallclock: () => (Date.now() - new Date().getTimezoneOffset() * 60000) / 1000,   // lokale Uhrzeit des PCs in Sekunden
      wait: (vms) => self.wait(vms),
      warn: (t) => { self.flush(); self.post({ type: 'warn', text: String(t) }); },
      reset_pins: () => resetPins(int),
      pin_set: (g, mode, out, pull, duty, freq) => {
        const b = I.PIN + g * 4;
        Atomics.store(int, I.FREQ + g, freq);
        Atomics.store(int, b, mode); Atomics.store(int, b + 1, out); Atomics.store(int, b + 2, pull); Atomics.store(int, b + 3, duty);
        Atomics.add(int, I.PINVER, 1);
      },
      pin_get: (g) => self.pinGet(g),
      adc_volts: (g) => self.pinVolts(g),
      i2c_find: (scl, sda) => self.i2cFind(scl, sda),
      sens: (slot, k) => Atomics.load(int, I.SENS + slot * SENS_N + k),
      i2c_input: (slot, k) => self.i2cInput(slot, k),
      pinmod_find: () => self.pinmodFind(),
      netver: () => Atomics.load(int, I.NETVER),
      disp_set: (d, i, v) => Atomics.store(int, I.DISP + d * DISP_STRIDE + i, v),
      disp_commit: (d) => Atomics.add(int, I.DISP + d * DISP_STRIDE, 1),
      mout_set: (slot, k, v) => Atomics.store(int, I.MOUT + slot * MOUT_N + k, v),
      neo_open: (g, n, bpp) => {            // -> Kanal oder -1 (alle Kanäle belegt)
        let ch = -1;
        for (let c = 0; c < NEO_CH && ch < 0; c++) if (Atomics.load(int, I.NEO + c * NEO_STRIDE) === g + 1) ch = c;
        for (let c = 0; c < NEO_CH && ch < 0; c++) if (Atomics.load(int, I.NEO + c * NEO_STRIDE) === 0) ch = c;
        if (ch < 0) return -1;
        const b = I.NEO + ch * NEO_STRIDE;
        Atomics.store(int, b, g + 1); Atomics.store(int, b + 1, n); Atomics.store(int, b + 2, bpp);
        return ch;
      },
      neo_px: (ch, i, v) => Atomics.store(int, I.NEO + ch * NEO_STRIDE + NEO_HEAD + i, v),
      neo_commit: (ch) => {
        Atomics.add(int, I.NEO + ch * NEO_STRIDE + 3, 1);
        Atomics.add(int, I.PINVER, 1);
      },
    });
    const mkSink = (kind) => ({
      write: (buf) => {
        const t = self.dec.decode(buf, { stream: true });
        if (kind === 'out') self.outBuf += t; else self.errBuf += t;
        if (performance.now() - self.lastFlush > 30) self.flush();
        return buf.length;
      },
      isatty: false,
    });
    py.setStdout(mkSink('out'));
    py.setStderr(mkSink('err'));
    this.intBuf = new Uint8Array(this.shared.intSab);
    py.setInterruptBuffer(this.intBuf);
    py.runPython(SHIM_PY);
    py.runPython(FRAMEBUF_PY);
    py.runPython(DEVICES_PY);
    this.simRun = py.runPython('_sim_run');
  }

  flush() {
    if (this.outBuf) { this.post({ type: 'out', text: this.outBuf }); this.outBuf = ''; }
    if (this.errBuf) { this.post({ type: 'err', text: this.errBuf }); this.errBuf = ''; }
    this.lastFlush = performance.now();
  }

  speed() { return Math.max(1, Atomics.load(this.int, I.SPEED)) / 100; }

  vnow() {
    const r = performance.now();
    this.vt += (r - this.lastReal) * this.speed();
    this.lastReal = r;
    return this.vt;
  }

  // wartet vms virtuelle Millisekunden; wird vorzeitig geweckt (Stopp, Taster, neuer Schaltplan).
  // Atomics.wait wartet oft länger als verlangt, unter Windows immer mindestens ~16 ms. Der Überhang zählt deshalb nicht
  // zur virtuellen Uhr, sondern wird von den nächsten Pausen abgezogen: Im Programm stimmen die Zeiten, das Tempo im Mittel.
  wait(vms) {
    this.vnow();
    const skip = Math.min(this.lag, vms);
    this.lag -= skip; this.vt += skip;
    if (skip === vms) return;
    const end = this.vt + vms - skip;
    this.flush();
    const cur = Atomics.load(this.int, I.WAKE);
    Atomics.wait(this.int, I.WAKE, cur, (vms - skip) / this.speed());
    const over = Math.min(this.vnow() - end, MAX_LAG_MS * this.speed());
    if (over > 0) { this.vt -= over; this.lag += over; }
  }

  ensureSolved() {
    const int = this.int;
    const nv = Atomics.load(int, I.NETVER);
    const key = nv + ':' + Atomics.load(int, I.PINVER) + ':' + Atomics.load(int, I.INVER) + (this.compiled && this.compiled.timeDep ? ':' + Math.floor(this.vnow() / 4) : '');
    if (key === this.cacheKey) return;
    if (nv !== this.netVer) {
      const net = readNetlist(this.shared);
      this.compiled = net ? compile(net) : null;
      this.netVer = nv;
    }
    this.cacheKey = key;
    if (!this.compiled) { this.result = null; return; }
    const pressed = Array.from({ length: 16 }, (_, i) => Atomics.load(int, I.BTN + i));
    const pots = Array.from({ length: 16 }, (_, i) => Atomics.load(int, I.POT + i));
    this.result = evaluate(this.compiled, (g) => readPin(int, g), pressed, pots, readSensAll(int), this.vnow());
  }

  pinGet(g) {
    this.ensureSolved();
    if (!this.result) return 0;
    const lv = this.result.pinLevel.get(g);
    return lv === undefined ? 0 : lv;
  }

  // I2C-Module, die an genau diesen beiden GPIO-Leitungen hängen und versorgt sind: JSON [[adresse, chip, slot], ...]
  i2cFind(scl, sda) {
    this.ensureSolved();
    const C = this.compiled, res = this.result;
    if (!C || !res) return '[]';
    const ns = C.gpioNode.get(scl), nd = C.gpioNode.get(sda);
    if (ns === undefined || nd === undefined || ns === nd) return '[]';
    const out = [];
    for (const d of C.i2c) if (d.scl === ns && d.sda === nd && res.i2c[d.id] && res.i2c[d.id].powered) out.push([d.addr, d.chip, d.slot, d.dslot ?? 0]);
    return JSON.stringify(out);
  }

  // Module an GPIO-Leitungen: JSON [{chip, slot, powered, supply, pins: {NAME: gpio|null}, volts: {NAME: V}}]
  pinmodFind() {
    this.ensureSolved();
    const C = this.compiled, res = this.result;
    if (!C || !res) return '[]';
    return JSON.stringify(C.pinmods.map((m) => ({ chip: m.chip, slot: m.slot, ...res.pinmods[m.id] })));
  }

  // Spannung (V gegen GND) an einem Zusatzanschluss eines I2C-Moduls (ADS1015: A0..A3, INA219: VIN+, VIN-)
  i2cInput(slot, k) {
    this.ensureSolved();
    const C = this.compiled, res = this.result;
    if (!C || !res) return 0;
    const d = C.i2c.find((x) => x.slot === slot);
    const v = d && res.i2c[d.id] && res.i2c[d.id].inputs[k];
    return v === undefined ? 0 : v;
  }

  pinVolts(g) {
    this.ensureSolved();
    if (!this.result) return 0;
    const v = this.result.pinV.get(g);
    return v === undefined ? 0 : v;
  }

  // Installierte Bibliotheken [{file, text}] nach /lib schreiben (alles andere in /lib wird entfernt)
  syncLibs(libs) {
    const FS = this.py.FS;
    try { FS.mkdir('/lib'); } catch (e) { /* existiert */ }
    const want = new Set((libs || []).map((l) => l.file));
    for (const f of FS.readdir('/lib')) if (f !== '.' && f !== '..' && !want.has(f)) { try { FS.unlink('/lib/' + f); } catch (e) { /* ignorieren */ } }
    for (const l of libs || []) FS.writeFile('/lib/' + l.file, l.text);
  }

  // Programm ausführen; gibt 'done' | 'stopped' | 'error' | 'exit' zurück
  run(code, board, libs) {
    this.syncLibs(libs);
    const int = this.int;
    Atomics.store(this.intBuf, 0, 0);
    Atomics.store(int, I.STATE, 1);
    this.post({ type: 'state', running: true });
    this.cacheKey = '';
    this.lastReal = performance.now();
    this.vt = 0;
    this.lag = 0;
    let status = 'error';
    try {
      status = this.simRun(code, board.gpios, board.inputOnly, board.adc || [], JSON.stringify({ aliases: board.aliases || {}, adcFull: board.adcFull || null, i2cDefault: board.i2cDefault || null }));
    } catch (e) {
      this.errBuf += String(e && e.message ? e.message : e) + '\n';
    }
    this.flush();
    Atomics.store(int, I.STATE, 0);
    Atomics.store(this.intBuf, 0, 0);
    this.post({ type: 'done', status });
    this.post({ type: 'state', running: false });
    return status;
  }
}
