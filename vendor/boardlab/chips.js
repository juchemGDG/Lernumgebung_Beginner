// chips.js – Beschreibung der I2C-Bausteine (Oberfläche, Solver-Tests): Name, Adressen und einstellbare Messwerte.
// Die Gerätemodelle selbst (Registerverhalten) stehen als Python in devices.js und lesen die Werte aus dem geteilten
// Speicher (Reihenfolge der `params` = Index k in `_sim.sens(slot, k)`).

// Regler: Stellung 0..1000 <-> Wert; log = logarithmisch (für Größen über mehrere Zehnerpotenzen)
export function posToValue(p, pos) {
  const t = Math.max(0, Math.min(1000, pos)) / 1000;
  let v = p.log ? Math.pow(10, t * Math.log10(p.max + 1)) - 1 : p.min + t * (p.max - p.min);
  v = Math.round(v / (p.step || 0.1)) * (p.step || 0.1);
  return Math.max(p.min, Math.min(p.max, +v.toFixed(4)));
}
export function valueToPos(p, v) {
  const x = Math.max(p.min, Math.min(p.max, v));
  return Math.round((p.log ? Math.log10(x + 1) / Math.log10(p.max + 1) : (x - p.min) / (p.max - p.min)) * 1000);
}
export const fmtValue = (p, v) => (p.labels ? p.labels[Math.round(v)] : Number.isInteger(p.step || 0.1) ? String(Math.round(v)) : v.toFixed(1).replace('.', ',')) + (p.unit ? ' ' + p.unit : '');

export const CHIPS = {
  bh1750: {
    name: 'BH1750', title: 'BH1750 Lichtsensor', color: '#7c3aed',
    addrs: [0x23, 0x5C], addr: 0x23,
    params: [{ key: 'lux', label: 'Beleuchtungsstärke', unit: 'lx', min: 0, max: 65000, step: 1, log: true, def: 300 }],
  },
};
const TEMP = { key: 'temp', label: 'Temperatur', short: 'Temp.', unit: '°C', min: -40, max: 85, step: 0.1, def: 21.5 };
const PRESS = { key: 'press', label: 'Luftdruck', short: 'Druck', unit: 'hPa', min: 300, max: 1100, step: 0.1, def: 1013.2 };
const HUM = { key: 'hum', label: 'Luftfeuchte', short: 'Feuchte', unit: '%', min: 0, max: 100, step: 0.5, def: 45 };
CHIPS.bme280 = { name: 'BME280', title: 'BME280 Temperatur, Druck, Feuchte', color: '#0369a1', addrs: [0x76, 0x77], addr: 0x76, params: [TEMP, PRESS, HUM] };
CHIPS.bmp280 = { name: 'BMP280', title: 'BMP280 Temperatur, Druck', color: '#0f766e', addrs: [0x76, 0x77], addr: 0x76, params: [TEMP, PRESS] };

const OLED = (name, title, h) => ({ name, title, color: '#1e293b', addrs: [0x3C, 0x3D], addr: 0x3C, pins: ['GND', 'VCC', 'SCL', 'SDA'], display: { w: 128, h }, params: [] });
CHIPS.ssd1306 = OLED('SSD1306', 'SSD1306 OLED 128×64', 64);
CHIPS.ssd1306_32 = OLED('SSD1306 (128×32)', 'SSD1306 OLED 128×32', 32);
CHIPS.sh1106 = OLED('SH1106', 'SH1106 OLED 128×64', 64);
CHIPS.ds3231 = { name: 'DS3231', title: 'DS3231 Echtzeituhr', color: '#92400e', addrs: [0x68], addr: 0x68, pins: ['SCL', 'SDA', 'VCC', 'GND'],
  params: [{ key: 'temp', label: 'Temperatur', short: 'Temp.', unit: '°C', min: 0, max: 50, step: 0.25, def: 24 }] };
CHIPS.ds1307 = { name: 'DS1307', title: 'DS1307 Echtzeituhr', color: '#78350f', addrs: [0x68], addr: 0x68, pins: ['SCL', 'SDA', 'VCC', 'GND'], params: [] };
CHIPS.mpu6050 = { name: 'MPU6050', title: 'MPU6050 Beschleunigung und Drehrate', color: '#9d174d', addrs: [0x68, 0x69], addr: 0x68,
  params: [
    { key: 'pitch', label: 'Nicken (Pitch)', short: 'Pitch', unit: '°', min: -90, max: 90, step: 1, def: 0 },
    { key: 'roll', label: 'Rollen (Roll)', short: 'Roll', unit: '°', min: -180, max: 180, step: 1, def: 0 },
    { key: 'gx', label: 'Drehrate X', short: 'Gyro X', unit: '°/s', min: -500, max: 500, step: 1, def: 0 },
    { key: 'gy', label: 'Drehrate Y', short: 'Gyro Y', unit: '°/s', min: -500, max: 500, step: 1, def: 0 },
    { key: 'gz', label: 'Drehrate Z', short: 'Gyro Z', unit: '°/s', min: -500, max: 500, step: 1, def: 0 },
    { key: 'temp', label: 'Temperatur', short: 'Temp.', unit: '°C', min: -40, max: 85, step: 0.5, def: 24 },
  ] };
CHIPS.ads1015 = { name: 'ADS1015', title: 'ADS1015 12-Bit-ADC (4 Kanäle)', color: '#b45309', addrs: [0x48, 0x49, 0x4A, 0x4B], addr: 0x48,
  extra: ['A0', 'A1', 'A2', 'A3'], pins: ['VCC', 'GND', 'SCL', 'SDA', 'A0', 'A1', 'A2', 'A3'], params: [] };
CHIPS.ina219 = { name: 'INA219', title: 'INA219 Strom- und Spannungsmonitor', color: '#4338ca', addrs: [0x40, 0x41, 0x44, 0x45], addr: 0x40,
  extra: ['VINP', 'VINM'], pins: ['VCC', 'GND', 'SCL', 'SDA', 'VINP', 'VINM'], pinLabels: { VINP: 'VIN+', VINM: 'VIN−' }, params: [] };
CHIPS.gy261 = { name: 'GY-261', title: 'GY-261 Kompass (QMC5883L) + Beschleunigung (ADXL345)', color: '#166534', addrs: [0x0D], addr: 0x0D, devices: [[0x0D, 'qmc5883l'], [0x53, 'adxl345']],
  params: [
    { key: 'heading', label: 'Richtung (0° = Nord)', short: 'Richtung', unit: '°', min: 0, max: 359, step: 1, def: 90 },
    { key: 'h', label: 'Feld waagerecht', short: 'Feld waag.', unit: 'mG', min: 0, max: 800, step: 5, def: 200 },
    { key: 'z', label: 'Feld senkrecht', short: 'Feld senkr.', unit: 'mG', min: -800, max: 800, step: 5, def: 430 },
    { key: 'pitch', label: 'Nicken (Pitch)', short: 'Pitch', unit: '°', min: -90, max: 90, step: 1, def: 0 },
    { key: 'roll', label: 'Rollen (Roll)', short: 'Roll', unit: '°', min: -180, max: 180, step: 1, def: 0 },
  ] };
CHIPS.as7262 = { name: 'AS7262', title: 'AS7262 6-Kanal-Spektralsensor', color: '#7e22ce', addrs: [0x49], addr: 0x49,
  params: [
    { key: 'v', label: 'Violett (450 nm)', short: 'Violett', unit: '%', min: 0, max: 100, step: 1, def: 10 },
    { key: 'b', label: 'Blau (500 nm)', short: 'Blau', unit: '%', min: 0, max: 100, step: 1, def: 20 },
    { key: 'g', label: 'Grün (550 nm)', short: 'Grün', unit: '%', min: 0, max: 100, step: 1, def: 40 },
    { key: 'y', label: 'Gelb (570 nm)', short: 'Gelb', unit: '%', min: 0, max: 100, step: 1, def: 30 },
    { key: 'o', label: 'Orange (600 nm)', short: 'Orange', unit: '%', min: 0, max: 100, step: 1, def: 20 },
    { key: 'r', label: 'Rot (650 nm)', short: 'Rot', unit: '%', min: 0, max: 100, step: 1, def: 10 },
    { key: 'temp', label: 'Sensortemperatur', short: 'Temp.', unit: '°C', min: 0, max: 80, step: 1, def: 25 },
  ] };
CHIPS.hcsr04 = { name: 'HC-SR04', title: 'HC-SR04 Ultraschall-Entfernungsmesser', kind: 'pins', look: 'ultrasonic', color: '#0c4a6e', vmin: 4.5, outs: ['ECHO'], addrs: [], addr: 0,
  pins: ['VCC', 'TRIG', 'ECHO', 'GND'],
  params: [
    { key: 'dist', label: 'Entfernung', short: 'Entfernung', unit: 'cm', min: 0, max: 450, step: 0.5, def: 80 },
    { key: 'temp', label: 'Lufttemperatur', short: 'Lufttemp.', unit: '°C', min: -10, max: 40, step: 0.5, def: 20 },
  ] };
CHIPS.ky023 = { name: 'KY-023 Joystick', title: 'KY-023 Joystick (2 Achsen + Taster)', kind: 'pins', look: 'joystick', color: '#334155', vmin: 2.5, addrs: [], addr: 0,
  pins: ['GND', 'VCC', 'VRX', 'VRY', 'SW'],
  params: [
    { key: 'x', label: 'X-Achse', short: 'X-Achse', unit: '%', min: 0, max: 100, step: 1, def: 50 },
    { key: 'y', label: 'Y-Achse', short: 'Y-Achse', unit: '%', min: 0, max: 100, step: 1, def: 50 },
    { key: 'sw', label: 'Taster (Druck auf den Stick)', short: 'Taster', labels: ['los', 'gedrückt'], min: 0, max: 1, step: 1, def: 0 },
  ] };
CHIPS.gy61 = { name: 'GY-61 (ADXL335)', title: 'GY-61 analoger 3-Achsen-Beschleunigungssensor', kind: 'pins', color: '#9a3412', vmin: 1.8, addrs: [], addr: 0,
  pins: ['VCC', 'X', 'Y', 'Z', 'GND'],
  params: [
    { key: 'pitch', label: 'Nicken (Pitch)', short: 'Pitch', unit: '°', min: -90, max: 90, step: 1, def: 0 },
    { key: 'roll', label: 'Rollen (Roll)', short: 'Roll', unit: '°', min: -180, max: 180, step: 1, def: 0 },
    { key: 'shake', label: 'Zusatzbeschleunigung z', short: 'Z extra', unit: 'g', min: -3, max: 3, step: 0.1, def: 0 },
  ] };
const ACS_PARAM = (a) => [{ key: 'i', label: 'Strom durch den Sensor', short: 'Strom', unit: 'A', min: -a, max: a, step: 0.5, def: 0 }];
for (const [id, name, a] of [['acs758_50b', 'ACS758-50B', 50], ['acs758_50u', 'ACS758-50U', 50], ['acs758_100b', 'ACS758-100B', 100], ['acs758_200b', 'ACS758-200B', 200]])
  CHIPS[id] = { name, title: name + ' Hall-Stromsensor', kind: 'pins', color: '#7f1d1d', vmin: 3.0, addrs: [], addr: 0, pins: ['VCC', 'GND', 'VIOUT', 'IPP', 'IPM'], pinLabels: { IPP: 'IP+', IPM: 'IP−' },
    params: ACS_PARAM(id.endsWith('u') ? a : a).map((p) => (id.endsWith('u') ? { ...p, min: 0 } : p)) };
CHIPS.puls = { name: 'Pulssensor', title: 'Analoger Pulssensor', kind: 'pins', color: '#be123c', vmin: 2.5, addrs: [], addr: 0, pins: ['SIGNAL', 'VCC', 'GND'], pinLabels: { SIGNAL: 'S' },
  params: [
    { key: 'bpm', label: 'Herzfrequenz', short: 'Puls', unit: '1/min', min: 30, max: 200, step: 1, def: 72 },
    { key: 'amp', label: 'Signalstärke', short: 'Stärke', unit: '%', min: 0, max: 100, step: 1, def: 60 },
  ] };
CHIPS.hx711 = { name: 'HX711', title: 'HX711 Wägezellen-Verstärker', kind: 'pins', color: '#365314', vmin: 2.6, outs: ['DT'], addrs: [], addr: 0, pins: ['GND', 'DT', 'SCK', 'VCC'],
  params: [{ key: 'g', label: 'Last auf der Waage', short: 'Last', unit: 'g', min: 0, max: 5000, step: 1, def: 0 }] };
CHIPS.uln2003 = { name: 'Schrittmotor 28BYJ-48', title: '28BYJ-48 mit ULN2003-Treiber', kind: 'pins', look: 'stepper', live: { angle: 4096 }, color: '#1e3a8a', vmin: 3.0, addrs: [], addr: 0,
  pins: ['IN1', 'IN2', 'IN3', 'IN4', 'VCC', 'GND'], params: [] };
CHIPS.stepdir = { name: 'Schrittmotor (STEP/DIR)', title: 'Schrittmotor mit STEP/DIR-Treiber (A4988)', kind: 'pins', look: 'stepper', live: { angle: 200 }, color: '#1e3a8a', vmin: 3.0, addrs: [], addr: 0,
  pins: ['EN', 'STEP', 'DIR', 'VCC', 'GND'], params: [] };
// DRV8833-Platine (rotes Breakout): zwei Reihen mit je 8 Stiften wie auf der Platine (Ansicht von der Beschriftungsseite): oben GND NC BIN2 BIN1 STBY AIN1 AIN2 NC,
// unten GND BO1 BO2 AO2 AO1 GND NC VM. Die drei GND-Stifte sind auf der Platine verbunden (GND2/GND3 hängen im Solver über 1 mΩ an GND).
const DRV_ROWS = [['GND2', 'NC1', 'BIN2', 'BIN1', 'SLP', 'AIN1', 'AIN2', 'NC2'], ['GND3', 'BO1', 'BO2', 'AO2', 'AO1', 'GND', 'NC3', 'VCC']];
CHIPS.drv8833 = { name: 'DRV8833', title: 'DRV8833 Motortreiber (2 H-Brücken)', kind: 'pins', color: '#b91c1c', vmin: 2.7, addrs: [], addr: 0,
  rows: DRV_ROWS, pins: [...DRV_ROWS[0], ...DRV_ROWS[1]],
  pinLabels: { VCC: 'VM', SLP: 'STBY', GND2: 'GND', GND3: 'GND', NC1: 'NC', NC2: 'NC', NC3: 'NC' }, params: [] };
CHIPS.tcs3200 = { name: 'TCS3200', title: 'TCS3200 Farbsensor (GY-31)', kind: 'pins', color: '#0f172a', vmin: 2.7, outs: ['OUT'], addrs: [], addr: 0,
  pins: ['S0', 'S1', 'S2', 'S3', 'OUT', 'OE', 'GND', 'VCC', 'LED'],
  params: [
    { key: 'r', label: 'Probe: Rot', short: 'Rot', unit: '', min: 0, max: 255, step: 1, def: 200 },
    { key: 'g', label: 'Probe: Grün', short: 'Grün', unit: '', min: 0, max: 255, step: 1, def: 60 },
    { key: 'b', label: 'Probe: Blau', short: 'Blau', unit: '', min: 0, max: 255, step: 1, def: 40 },
    { key: 'light', label: 'Beleuchtung', short: 'Licht', unit: '%', min: 0, max: 100, step: 1, def: 100 },
  ] };
const DS_PARAM = [{ key: 't', label: 'Temperatur', short: 'Temp.', unit: '°C', min: -55, max: 125, step: 0.1, def: 21.5 }];
CHIPS.ds18b20 = { name: 'DS18B20 (Modul)', title: 'DS18B20 Temperatursensor mit Pull-up auf dem Modul', kind: 'pins', color: '#0e7490', vmin: 3.0, addrs: [], addr: 0, pins: ['GND', 'DQ', 'VCC'], params: DS_PARAM };
CHIPS.ds18b20_bare = { name: 'DS18B20 (Sensor)', title: 'DS18B20 im TO-92-Gehäuse (ohne Pull-up)', kind: 'pins', color: '#334155', vmin: 3.0, addrs: [], addr: 0, pins: ['GND', 'DQ', 'VCC'], pinLabels: { VCC: 'VDD' }, params: DS_PARAM };
const LCD = (name, title, cols, rows) => ({ name, title, color: '#365314', addrs: [0x27, 0x3F], addr: 0x27, pins: ['GND', 'VCC', 'SDA', 'SCL'], display: { kind: 'lcd', cols, rows }, params: [] });
CHIPS.lcd1602 = LCD('LCD 16×2', 'LCD 1602 mit I²C-Rucksack', 16, 2);
CHIPS.lcd2004 = LCD('LCD 20×4', 'LCD 2004 mit I²C-Rucksack', 20, 4);
// Lage eines Anschlusses relativ zum Bauteil-Ursprung (vor der Drehung): einreihige Module unten, Module mit `rows` in zwei Reihen oben/unten
export function chipTermPos(chip, t) {
  const c = CHIPS[chip], P = 16;
  if (c && c.rows) {
    const r = c.rows.findIndex((row) => row.includes(t)), row = c.rows[r < 0 ? 1 : r], i = Math.max(0, row.indexOf(t));
    return { x: (i - (row.length - 1) / 2) * P, y: r === 0 ? -34 : 46, dir: r === 0 ? [0, -1] : [0, 1] };
  }
  const pins = pinOrder(chip);
  return { x: (pins.indexOf(t) - (pins.length - 1) / 2) * P, y: 46, dir: [0, 1] };
}
export const pinOrder = (chip) => (CHIPS[chip] && CHIPS[chip].pins) || ['VCC', 'GND', 'SCL', 'SDA'];

export const defaultValues = (chip) => CHIPS[chip].params.map((p) => p.def);
export const hex = (n) => '0x' + n.toString(16).toUpperCase().padStart(2, '0');
