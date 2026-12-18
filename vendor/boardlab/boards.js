// boards.js – Board-Definitionen (reine Daten, damit weitere Boards leicht ergänzt werden können)

const gpio = (n, tag) => ({ id: 'GPIO' + n, kind: 'gpio', gpio: n, label: 'GPIO' + n, tag });
const gp = (n, tag) => ({ id: 'GPIO' + n, kind: 'gpio', gpio: n, label: 'GP' + n, tag });          // Raspberry Pi Pico: Beschriftung GPn
const gnd = (i) => ({ id: 'GND' + i, kind: 'gnd', label: 'GND' });
const other = (id, label) => ({ id, kind: 'other', label: label || id });                         // nicht nutzbar (Flash, EN, RUN ...)

export const BOARDS = {
  esp32: {
    id: 'esp32',
    name: 'ESP32 DevKit (30 Pin)',
    // Pins von oben (Antenne) nach unten (USB), wie auf dem gängigen 30-poligen DevKit
    left: [
      { id: 'EN', kind: 'other', label: 'EN' },
      gpio(36, 'VP'), gpio(39, 'VN'), gpio(34), gpio(35), gpio(32), gpio(33), gpio(25), gpio(26), gpio(27),
      gpio(14), gpio(12), gpio(13),
      { id: 'GND1', kind: 'gnd', label: 'GND' },
      { id: 'VIN', kind: 'vin', label: 'VIN 5V' },
    ],
    right: [
      gpio(23), gpio(22), gpio(1, 'TX0'), gpio(3, 'RX0'), gpio(21), gpio(19), gpio(18), gpio(5),
      gpio(17, 'TX2'), gpio(16, 'RX2'), gpio(4), gpio(2, 'LED'), gpio(15),
      { id: 'GND2', kind: 'gnd', label: 'GND' },
      { id: '3V3', kind: '3v3', label: '3V3' },
    ],
    inputOnly: [34, 35, 36, 39],
    adc: [32, 33, 34, 35, 36, 39, 0, 2, 4, 12, 13, 14, 15, 25, 26, 27], // ADC1 (32-39) und ADC2
    onboardLed: { gpio: 2, resistor: 1000, color: 'blue', vf: 2.5, iref: 0.0015 }, // SMD-LED: effizienter als eine 5-mm-LED
    look: { chip: 'ESP32-WROOM', antenna: true, buttons: ['EN', 'BOOT'] },
  },
  // ESP32-PICO-KIT (Espressif): ESP32-PICO-D4, USB unten; GPIO 6-8, 11, 16, 17 hängen am Flash im Gehäuse
  picokit: {
    id: 'picokit',
    name: 'ESP32-PICO-KIT',
    left: [
      other('FSD1', 'FLASH 8'), other('FSD3', 'FLASH 7'), other('FCLK', 'FLASH 6'),
      gpio(21), gpio(22), gpio(19), gpio(23), gpio(18), gpio(5), gpio(10), gpio(9),
      gpio(3, 'RX0'), gpio(1, 'TX0'), gpio(35), gpio(34), gpio(38), gpio(37),
      other('EN'), gnd(1), { id: '3V3a', kind: '3v3', label: '3V3' },
    ],
    right: [
      other('FCS', 'FLASH 16'), other('FSD0', 'FLASH 17'), other('FSD2', 'FLASH 11'),
      gpio(36, 'VP'), gpio(39, 'VN'), gpio(25), gpio(26), gpio(32), gpio(33), gpio(27), gpio(14), gpio(12), gpio(13), gpio(15), gpio(2), gpio(4), gpio(0),
      { id: '3V3', kind: '3v3', label: '3V3' }, gnd(2), { id: 'VIN', kind: 'vin', label: '5V' },
    ],
    step: 22,
    inputOnly: [34, 35, 36, 37, 38, 39],
    adc: [32, 33, 34, 35, 36, 37, 38, 39, 0, 2, 4, 12, 13, 14, 15, 25, 26, 27],
    look: { chip: 'ESP32-PICO-D4', antenna: false, buttons: ['EN', 'BOOT'] },     // keine Benutzer-LED an einem GPIO
  },
  // ESP32-C3 SuperMini: USB-C oben, 8 Pins je Seite; die blaue LED liegt an 3V3 und GPIO8 (leuchtet bei LOW)
  c3mini: {
    id: 'c3mini',
    name: 'ESP32-C3 SuperMini',
    left: [{ id: 'VIN', kind: 'vin', label: '5V' }, gnd(1), { id: '3V3', kind: '3v3', label: '3V3' }, gpio(4), gpio(3), gpio(2), gpio(1), gpio(0)],
    right: [gpio(5), gpio(6), gpio(7), gpio(8, 'LED'), gpio(9, 'BOOT'), gpio(10), gpio(20, 'RX'), gpio(21, 'TX')],
    inputOnly: [],
    adc: [0, 1, 2, 3, 4],
    onboardLed: { gpio: 8, resistor: 1000, color: 'blue', vf: 2.5, iref: 0.0015, activeLow: true },
    look: { chip: 'ESP32-C3', antenna: true, buttons: ['RST', 'BOOT'], usbTop: true, small: true },
    i2cDefault: { 0: [9, 8] },
  },
  // Raspberry Pi Pico 2 W (RP2350): USB oben; die LED hängt am WLAN-Chip (Pin("LED")), nicht an einem GPIO-Anschluss
  pico2w: {
    id: 'pico2w',
    name: 'Raspberry Pi Pico 2 W',
    left: [gp(0), gp(1), gnd(1), gp(2), gp(3), gp(4), gp(5), gnd(2), gp(6), gp(7), gp(8), gp(9), gnd(3), gp(10), gp(11), gp(12), gp(13), gnd(4), gp(14), gp(15)],
    right: [
      { id: 'VBUS', kind: 'vin', label: 'VBUS' }, { id: 'VSYS', kind: 'vin', label: 'VSYS' }, gnd(5), other('3V3_EN'),
      { id: '3V3', kind: '3v3', label: '3V3' }, other('ADC_VREF'), gp(28, 'ADC2'), gnd(6), gp(27, 'ADC1'), gp(26, 'ADC0'), other('RUN'),
      gp(22), gnd(7), gp(21), gp(20), gp(19), gp(18), gnd(8), gp(17), gp(16),
    ],
    step: 22,
    inputOnly: [],
    adc: [26, 27, 28],
    virtual: [40],                         // WLAN-Chip-GPIO der LED
    aliases: { LED: 40, WL_GPIO0: 40 },
    onboardLed: { gpio: 40, resistor: 330, color: 'green', vf: 2.1, iref: 0.002, internalOnly: true },
    look: { chip: 'RP2350', antenna: false, buttons: ['BOOTSEL'], usbTop: true, pico: true },
    adcFull: 3.3,                          // kein ATTN: Messbereich 0 ... 3,3 V
    i2cDefault: { 0: [9, 8], 1: [7, 6] },  // id -> [scl, sda]
  },
};

// Geometrie der Platine in der Zeichenfläche
export const GEO = { BX: 70, BY: 25, W: 220, TOP: 62, STEP: 28, BOTTOM: 52 };
export const stepOf = (b) => b.step || GEO.STEP;

export function boardHeight(b) {
  return GEO.TOP + Math.max(b.left.length, b.right.length) * stepOf(b) + GEO.BOTTOM;
}

// GPIO-Nummern, die das Programm ansprechen darf (Anschlüsse plus interne wie die LED des Pico W)
export function allGpios(b) { return [...gpioList(b), ...(b.virtual || [])]; }

// Position (Zeichenfläche) eines Anschlusses: key = 'B:GPIO4'
export function pinLayout(b) {
  const out = {};
  b.left.forEach((p, i) => { out['B:' + p.id] = { x: GEO.BX, y: GEO.BY + GEO.TOP + i * stepOf(b) + stepOf(b) / 2, side: 'L', def: p }; });
  b.right.forEach((p, i) => { out['B:' + p.id] = { x: GEO.BX + GEO.W, y: GEO.BY + GEO.TOP + i * stepOf(b) + stepOf(b) / 2, side: 'R', def: p }; });
  return out;
}

// Für den Solver: {key: {kind, gpio}}
export function pinKinds(b) {
  const m = {};
  for (const p of [...b.left, ...b.right]) m['B:' + p.id] = { kind: p.kind, gpio: p.gpio };
  for (const g of b.virtual || []) m['B:GPIO' + g] = { kind: 'gpio', gpio: g };
  return m;
}

export function gpioList(b) {
  return [...b.left, ...b.right].filter((p) => p.kind === 'gpio').map((p) => p.gpio);
}
