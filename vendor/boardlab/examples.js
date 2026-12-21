// examples.js – Beispielschaltungen mit Programm
import { BOARDS, pinLayout } from './boards.js';
import { BB_HOLES } from './breadboard.js';

const L = pinLayout(BOARDS.esp32);
const P = (id, dx = 0, dy = 0) => ({ x: L['B:' + id].x + dx, y: L['B:' + id].y + dy });

// Hilfsfunktion: Bauteil an Position
const comp = (id, type, pos, extra = {}) => ({ id, type, x: pos.x, y: pos.y, ...extra });

// LED mit Vorwiderstand an einem GPIO der rechten Seite: GPIO -> R -> LED -> GND2
function ledChain(gpioId, rId = 'R1', dId = 'D1', color = 'red') {
  const p = P(gpioId);
  return {
    comps: [
      comp(rId, 'resistor', { x: p.x + 130, y: p.y }, { value: 220 }),
      comp(dId, 'led', { x: p.x + 250, y: p.y - 34 }, { color }),
    ],
    wires: [
      { a: 'B:' + gpioId, b: rId + ':1' },
      { a: rId + ':2', b: dId + ':A' },
      { a: dId + ':K', b: 'B:GND2' },
    ],
  };
}

const cBlink = ledChain('GPIO4');
const cButton = ledChain('GPIO4');
cButton.comps.push(comp('S1', 'button', { x: P('GPIO5').x + 130, y: P('GPIO5').y }));
cButton.wires.push({ a: 'B:GPIO5', b: 'S1:1' }, { a: 'S1:2', b: 'B:GND2' });

const cPoti = ledChain('GPIO4');
cPoti.comps.push(comp('P1', 'pot', { x: 40, y: P('GPIO34').y - 66 }, { value: 10000, pos: 500 }));
cPoti.wires.push({ a: 'P1:W', b: 'B:GPIO34' }, { a: 'P1:1', b: 'B:GND1' }, { a: 'P1:2', b: 'B:3V3' });

const cNeo = {
  comps: [comp('N1', 'neopixel', { x: P('GPIO18').x + 80, y: P('GPIO18').y + 40 }, { n: 8 })],
  wires: [{ a: 'B:GPIO18', b: 'N1:DIN' }, { a: 'B:VIN', b: 'N1:VCC' }, { a: 'B:GND2', b: 'N1:GND' }],
};

const cServo = {
  comps: [comp('M1', 'servo', { x: P('GPIO19').x + 80, y: P('GPIO19').y + 40 })],
  wires: [{ a: 'B:GPIO19', b: 'M1:SIG' }, { a: 'B:VIN', b: 'M1:VCC' }, { a: 'B:GND2', b: 'M1:GND' }],
};

const cBuzz = ledChain('GPIO4');
cBuzz.comps = [comp('BZ1', 'buzzer', { x: P('GPIO4').x + 140, y: P('GPIO4').y - 10 }, { kind: 'passive' })];
cBuzz.wires = [{ a: 'B:GPIO4', b: 'BZ1:P' }, { a: 'BZ1:N', b: 'B:GND2' }];

const cArcade = ledChain('GPIO5');
cArcade.comps = [
  comp('BZ1', 'buzzer', { x: P('GPIO4').x + 200, y: P('GPIO4').y - 50 }, { kind: 'passive' }),
  comp('A1', 'arcade', { x: P('GPIO5').x + 130, y: P('GPIO5').y + 80 }, { color: 'green' }),
];
cArcade.wires = [
  { a: 'B:GPIO4', b: 'BZ1:P' }, { a: 'BZ1:N', b: 'B:GND2' },
  { a: 'B:GPIO5', b: 'A1:1' }, { a: 'A1:2', b: 'B:GND2' },
];

// Steckbrett: Bauteil so setzen, dass sein Anschluss (Versatz tx, ty zum Bauteil-Ursprung) im Loch steckt
const BB_AT = { x: 372, y: 120 };
const onHole = (hole, tx, ty) => ({ x: BB_AT.x + BB_HOLES[hole].x - tx, y: BB_AT.y + BB_HOLES[hole].y - ty });
const bbComp = () => comp('BB1', 'breadboard', BB_AT, { split: false });

// LED mit Vorwiderstand auf dem Steckbrett: GPIO4 -> a3 | R1 c3-c8 | LED d8/d9 | a9 -> Schiene (-) -> GND
const cBB = {
  comps: [
    bbComp(),
    comp('R1', 'resistor', onHole('c3', -40, 0), { value: 220 }),
    comp('D1', 'led', onHole('d8', -8, 38), { color: 'red' }),
  ],
  wires: [
    { a: 'B:GPIO4', b: 'BB1:a3' },
    { a: 'BB1:a9', b: 'BB1:tm9' },
    { a: 'B:GND2', b: 'BB1:tm1' },
  ],
};

// Taster und LED mit Masseschiene
const cBB2 = {
  comps: [
    bbComp(),
    comp('R1', 'resistor', onHole('c3', -40, 0), { value: 220 }),
    comp('D1', 'led', onHole('d8', -8, 38), { color: 'green' }),
    comp('S1', 'button', onHole('g14', -40, 0)),
  ],
  wires: [
    { a: 'B:GPIO4', b: 'BB1:a3' },
    { a: 'BB1:a9', b: 'BB1:tm9' },
    { a: 'B:GPIO5', b: 'BB1:f14' },
    { a: 'BB1:f19', b: 'BB1:bm19' },
    { a: 'B:GND2', b: 'BB1:tm1' },
    { a: 'BB1:tm2', b: 'BB1:bm2' },
  ],
};

// Fehlersuche: Draht der Vorwiderstand-Seite landet im unteren Bereich (f-j) statt im oberen (a-e)
const cBBErr = {
  comps: cBB.comps.map((c) => ({ ...c })),
  wires: cBB.wires.map((w) => (w.a === 'B:GPIO4' ? { a: 'B:GPIO4', b: 'BB1:g3' } : { ...w })),
};

// I2C-Modul (BH1750): SCL = GPIO22, SDA = GPIO21, Versorgung 3V3 / GND
const i2cMod = (id = 'U1', swapped = false, chip = 'bh1750', addr = 0x23, vals = [300], dx = 120, dy = -10) => ({
  comps: [comp(id, 'i2cmod', { x: P('GPIO22').x + dx, y: P('GPIO22').y + dy }, { chip, addr, vals })],
  wires: [
    { a: 'B:GPIO22', b: id + (swapped ? ':SDA' : ':SCL') }, { a: 'B:GPIO21', b: id + (swapped ? ':SCL' : ':SDA') },
    { a: 'B:3V3', b: id + ':VCC' }, { a: 'B:GND2', b: id + ':GND' },
  ],
});

// ADS1015: Poti am Eingang A0 (Spannungsteiler 0 ... 3,3 V)
const cAds = {
  comps: [
    comp('U1', 'i2cmod', { x: P('GPIO22').x + 150, y: P('GPIO22').y + 60 }, { chip: 'ads1015', addr: 0x48, vals: [] }),
    comp('P1', 'pot', { x: P('GPIO22').x + 360, y: P('GPIO22').y + 30 }, { value: 10000, pos: 400 }),
  ],
  wires: [
    { a: 'B:GPIO22', b: 'U1:SCL' }, { a: 'B:GPIO21', b: 'U1:SDA' }, { a: 'B:3V3', b: 'U1:VCC' }, { a: 'B:GND2', b: 'U1:GND' },
    { a: 'P1:W', b: 'U1:A0' }, { a: 'P1:1', b: 'B:GND2' }, { a: 'P1:2', b: 'B:3V3' },
  ],
};

// INA219: misst den Strom, der von GPIO4 über den Shunt, einen Widerstand und eine LED nach GND fließt
const cIna = {
  comps: [
    comp('U1', 'i2cmod', { x: P('GPIO22').x + 120, y: P('GPIO22').y + 20 }, { chip: 'ina219', addr: 0x40, vals: [] }),
    comp('R1', 'resistor', { x: P('GPIO22').x + 330, y: P('GPIO22').y + 150 }, { value: 220 }),
    comp('D1', 'led', { x: P('GPIO22').x + 470, y: P('GPIO22').y + 110 }, { color: 'red' }),
  ],
  wires: [
    { a: 'B:GPIO22', b: 'U1:SCL' }, { a: 'B:GPIO21', b: 'U1:SDA' }, { a: 'B:3V3', b: 'U1:VCC' }, { a: 'B:GND2', b: 'U1:GND' },
    { a: 'B:GPIO4', b: 'U1:VINP' }, { a: 'U1:VINM', b: 'R1:1' }, { a: 'R1:2', b: 'D1:A' }, { a: 'D1:K', b: 'B:GND2' },
  ],
};

// HC-SR04: 5 V Versorgung (VIN), ECHO über einen Spannungsteiler 1 kΩ / 2 kΩ an GPIO5 (5 V -> 3,3 V)
const cUs = {
  comps: [
    comp('U1', 'i2cmod', { x: P('GPIO22').x + 130, y: P('GPIO22').y + 20 }, { chip: 'hcsr04', vals: [80, 20] }),
    comp('R1', 'resistor', { x: P('GPIO22').x + 360, y: P('GPIO22').y + 90 }, { value: 1000 }),
    comp('R2', 'resistor', { x: P('GPIO22').x + 360, y: P('GPIO22').y + 180 }, { value: 2200 }),
  ],
  wires: [
    { a: 'B:VIN', b: 'U1:VCC' }, { a: 'B:GND2', b: 'U1:GND' }, { a: 'B:GPIO4', b: 'U1:TRIG' },
    { a: 'U1:ECHO', b: 'R1:1' }, { a: 'R1:2', b: 'B:GPIO5' }, { a: 'R1:2', b: 'R2:1' }, { a: 'R2:2', b: 'B:GND2' },
  ],
};

// Analoge Module: Joystick (X/Y an ADC1-Pins, Taster mit Pull-up), GY-61, ACS758, Pulssensor
const cAna = (chip, pins, wires, vals, dx = 0, dy = 0) => ({
  comps: [comp('U1', 'i2cmod', { x: P('GPIO34').x - 40 + dx, y: P('GPIO34').y + 120 + dy }, { chip, vals })],
  wires: pins.map(([mod, board]) => ({ a: 'U1:' + mod, b: 'B:' + board })).concat(wires),
});
const cJoy = cAna('ky023', [['GND', 'GND1'], ['VCC', '3V3'], ['VRX', 'GPIO34'], ['VRY', 'GPIO35'], ['SW', 'GPIO32']], [], [50, 50, 0], 330, -70);
const cGy = cAna('gy61', [['GND', 'GND1'], ['VCC', '3V3'], ['X', 'GPIO34'], ['Y', 'GPIO35'], ['Z', 'GPIO32']], [], [0, 0, 0], 330, -70);
const cAcs = cAna('acs758_50b', [['GND', 'GND1'], ['VCC', 'VIN'], ['VIOUT', 'GPIO34']], [], [0], 330, -70);
const cPuls = cAna('puls', [['GND', 'GND1'], ['VCC', '3V3'], ['SIGNAL', 'GPIO34']], [], [72, 60], 330, -70);

// Waage (HX711) und Schrittmotoren
const cHx = cAna('hx711', [['GND', 'GND2'], ['DT', 'GPIO18'], ['SCK', 'GPIO19'], ['VCC', '3V3']], [], [0], 330, -40);
const cUln = cAna('uln2003', [['IN1', 'GPIO4'], ['IN2', 'GPIO5'], ['IN3', 'GPIO18'], ['IN4', 'GPIO19'], ['VCC', 'VIN'], ['GND', 'GND2']], [], [], 330, -60);
const cStepDir = cAna('stepdir', [['STEP', 'GPIO4'], ['DIR', 'GPIO5'], ['EN', 'GPIO18'], ['VCC', 'VIN'], ['GND', 'GND2']], [], [], 330, -60);

// DC-Motor am Treiber DRV8833: AIN1/AIN2 an GPIO4/5, Motor an AO1/AO2, Versorgung (VM) 5 V (VIN)
const cDrv = (() => {
  const c = cAna('drv8833', [['VCC', 'VIN'], ['GND', 'GND2'], ['AIN1', 'GPIO4'], ['AIN2', 'GPIO5']], [], [], 430, -40);
  c.comps.push(comp('MO1', 'dcmotor', { x: P('GPIO34').x + 650, y: P('GPIO34').y + 150 }));
  c.wires.push({ a: 'U1:AO1', b: 'MO1:1' }, { a: 'U1:AO2', b: 'MO1:2' });
  return c;
})();

// Farbsensor TCS3200 (GY-31) und Temperatursensor DS18B20
const cTcs = cAna('tcs3200', [['S0', 'GPIO4'], ['S1', 'GPIO5'], ['S2', 'GPIO18'], ['S3', 'GPIO19'], ['OUT', 'GPIO21'], ['OE', 'GND2'], ['GND', 'GND2'], ['VCC', '3V3']], [], [200, 60, 40, 100], 330, -90);
const cDs = cAna('ds18b20', [['GND', 'GND2'], ['DQ', 'GPIO4'], ['VCC', '3V3']], [], [21.5], 330, -90);
const cDsBare = {
  comps: [
    comp('U1', 'i2cmod', { x: P('GPIO4').x + 200, y: P('GPIO4').y - 80 }, { chip: 'ds18b20_bare', vals: [21.5] }),
    comp('R1', 'resistor', { x: P('GPIO4').x + 160, y: P('GPIO4').y + 70 }, { value: 4700 }),
  ],
  wires: [{ a: 'U1:GND', b: 'B:GND2' }, { a: 'U1:DQ', b: 'B:GPIO4' }, { a: 'U1:VCC', b: 'B:3V3' }, { a: 'R1:1', b: 'B:GPIO4' }, { a: 'R1:2', b: 'B:3V3' }],
};

const cNoRes = {
  comps: [comp('D1', 'led', { x: P('GPIO4').x + 160, y: P('GPIO4').y - 34 }, { color: 'red' })],
  wires: [{ a: 'B:GPIO4', b: 'D1:A' }, { a: 'D1:K', b: 'B:GND2' }],
};

const cFloat = ledChain('GPIO4');
cFloat.comps.push(comp('S1', 'button', { x: P('GPIO5').x + 130, y: P('GPIO5').y }));
cFloat.wires.push({ a: 'B:GPIO5', b: 'S1:1' }, { a: 'S1:2', b: 'B:GND2' });

export const EXAMPLES = [
  {
    id: 'onboard',
    title: '1 · Blinken mit der Onboard-LED',
    comps: [], wires: [],
    code: `# Die blaue LED auf dem Board hängt an GPIO2
from machine import Pin
from time import sleep

led = Pin(2, Pin.OUT)

while True:
    led.on()
    print("LED an")
    sleep(0.5)
    led.off()
    print("LED aus")
    sleep(0.5)
`,
  },
  {
    id: 'extled',
    title: '2 · Externe LED mit Vorwiderstand',
    ...cBlink,
    code: `# GPIO4 -> Widerstand 220 Ohm -> LED -> GND
from machine import Pin
from time import sleep

led = Pin(4, Pin.OUT)

while True:
    led.on()
    sleep(0.3)
    led.off()
    sleep(0.3)
`,
  },
  {
    id: 'button',
    title: '3 · Taster schaltet LED',
    ...cButton,
    code: `# Taster zwischen GPIO5 und GND: gedrückt = 0, offen = 1 (wegen PULL_UP)
from machine import Pin
from time import sleep_ms

led = Pin(4, Pin.OUT)
taster = Pin(5, Pin.IN, Pin.PULL_UP)

while True:
    if taster.value() == 0:
        led.on()
    else:
        led.off()
    sleep_ms(10)
`,
  },
  {
    id: 'irq',
    title: '4 · Taster mit Interrupt',
    ...cButton,
    code: `# Der Interrupt-Handler läuft bei jedem Drücken (fallende Flanke)
from machine import Pin
from time import sleep

led = Pin(4, Pin.OUT)
taster = Pin(5, Pin.IN, Pin.PULL_UP)
zaehler = 0

def gedrueckt(pin):
    global zaehler
    zaehler += 1
    led.toggle()

taster.irq(trigger=Pin.IRQ_FALLING, handler=gedrueckt)

while True:
    print("Anzahl Tastendrücke:", zaehler)
    sleep(1)
`,
  },
  {
    id: 'pwm',
    title: '5 · LED dimmen mit PWM',
    ...cBlink,
    code: `# PWM: die LED "atmet" (Tastgrad 0 ... 1023)
from machine import Pin, PWM
from time import sleep_ms

pwm = PWM(Pin(4), freq=1000)

while True:
    for duty in range(0, 1024, 16):
        pwm.duty(duty)
        sleep_ms(10)
    for duty in range(1023, -1, -16):
        pwm.duty(duty)
        sleep_ms(10)
`,
  },
  {
    id: 'adc',
    title: '6 · Poti dimmt LED (ADC)',
    ...cPoti,
    code: `# Das Potentiometer teilt 3,3 V: Schleifer (Mitte) -> GPIO34
from machine import Pin, ADC, PWM
from time import sleep_ms

poti = ADC(Pin(34))
poti.atten(ADC.ATTN_11DB)        # Messbereich bis ca. 3,3 V (Standard wäre nur ca. 1,1 V!)
led = PWM(Pin(4), freq=1000)

while True:
    wert = poti.read()            # 0 ... 4095 (bei 3,3 V etwas weniger)
    spannung = poti.read_uv() / 1000000
    led.duty(min(1023, wert // 3))
    print("ADC:", wert, " Spannung: %.2f V" % spannung)
    sleep_ms(200)
`,
  },
  {
    id: 'neopixel',
    title: '7 · NeoPixel-Lauflicht',
    ...cNeo,
    code: `# Ein Lichtpunkt wandert über den Streifen (WS2812, Datenleitung an GPIO18, Versorgung 5 V)
from machine import Pin
from neopixel import NeoPixel
from time import sleep_ms

N = 8
np = NeoPixel(Pin(18), N)

pos = 0
while True:
    np.fill((0, 0, 0))            # alles aus (nur im Puffer)
    np[pos] = (0, 40, 0)          # ein Pixel grün, bewusst nicht zu hell
    np.write()                    # erst jetzt wird der Puffer auf den Streifen gesendet
    pos = (pos + 1) % N
    sleep_ms(120)
`,
  },
  {
    id: 'servo',
    title: '8 · Servo fährt Winkel an',
    ...cServo,
    code: `# Servo: braun = GND, rot = 5 V (VIN), orange = Signal (GPIO19)
# Das Signal ist ein PWM mit 50 Hz (Periode 20 ms). Die Pulsbreite bestimmt den Winkel:
# 0,5 ms = 0 Grad ... 1,5 ms = 90 Grad ... 2,5 ms = 180 Grad
from machine import Pin, PWM
from time import sleep

servo = PWM(Pin(19), freq=50)

def winkel(grad):
    ms = 0.5 + grad / 180 * 2.0              # Pulsbreite in Millisekunden
    servo.duty_u16(int(ms / 20 * 65535))     # Anteil an der Periode von 20 ms

while True:
    for w in (0, 90, 180, 90):
        winkel(w)
        print("Winkel:", w)
        sleep(1)
`,
  },
  {
    id: 'buzzer',
    title: '9 · Buzzer spielt eine Tonleiter',
    ...cBuzz,
    code: `# Passiver Buzzer: der Ton entsteht durch die PWM-Frequenz (Duty 512 = 50 % ergibt den lautesten Ton)
from machine import Pin, PWM
from time import sleep

buzzer = PWM(Pin(4), freq=440, duty=0)

tonleiter = (262, 294, 330, 349, 392, 440, 494, 523)   # c' d' e' f' g' a' h' c''

for f in tonleiter:
    buzzer.freq(f)
    buzzer.duty(512)
    print("Ton:", f, "Hz")
    sleep(0.4)

buzzer.duty(0)       # Pause: Tastgrad 0 = Stille
print("fertig")
`,
  },
  {
    id: 'arcade',
    title: '10 · Arcade-Taster löst Ton aus',
    ...cArcade,
    code: `# Arcade-Taster an GPIO5 (gegen GND, PULL_UP): gedrückt = 0. Solange er gedrückt ist, piept der Buzzer.
from machine import Pin, PWM
from time import sleep_ms

taster = Pin(5, Pin.IN, Pin.PULL_UP)
buzzer = PWM(Pin(4), freq=880, duty=0)

while True:
    if taster.value() == 0:
        buzzer.duty(512)
    else:
        buzzer.duty(0)
    sleep_ms(10)
`,
  },
  {
    id: 'breadboard',
    title: '11 · Steckbrett: LED mit Vorwiderstand',
    ...cBB,
    code: `# Auf dem Steckbrett sind die fünf Löcher a-e mit derselben Zahl verbunden, eine Fünferreihe (ebenso f-j),
# die obere und die untere Hälfte sind durch den Mittelsteg getrennt.
# Weg des Stroms: GPIO4 -> Fünferreihe 3 -> Widerstand -> Fünferreihe 8 -> LED -> Fünferreihe 9 -> Schiene (-) -> GND
from machine import Pin
from time import sleep

led = Pin(4, Pin.OUT)

while True:
    led.on()
    sleep(0.5)
    led.off()     
    sleep(0.5)
`,
  },
  {
    id: 'breadboard2',
    title: '12 · Steckbrett: Taster, LED und Schiene',
    ...cBB2,
    code: `# Taster (Fünferreihen 14 und 19, untere Hälfte) schaltet die LED. Beide Seiten nutzen die Masseschiene (-).
from machine import Pin
from time import sleep_ms

led = Pin(4, Pin.OUT)
taster = Pin(5, Pin.IN, Pin.PULL_UP)

while True:
    led.value(1 - taster.value())
    sleep_ms(10)
`,
  },
  {
    id: 'bh1750',
    title: '13 · Lichtsensor BH1750 (I2C)',
    ...i2cMod(),
    code: `# BH1750 am I2C-Bus: SCL = GPIO22, SDA = GPIO21. Regler am Modul (anklicken) ändert die Helligkeit.
# Vorher einmalig: Knopf "Bibliotheken" -> BH1750 installieren (nitbw_bh1750.py)
from machine import I2C, Pin
from time import sleep
from nitbw_bh1750 import BH1750

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
print("Gefundene I2C-Geräte:", [hex(a) for a in i2c.scan()])
sensor = BH1750(i2c)

while True:
    print("Helligkeit: %.0f lx" % sensor.read_lux())
    sleep(1)
`,
  },
  {
    id: 'bme280',
    title: '14 · Wetterstation BME280 (I2C)',
    ...i2cMod('U1', false, 'bme280', 0x76, [21.5, 1013.2, 45]),
    code: `# BME280: Temperatur, Luftdruck, Luftfeuchte. Die Regler am Modul (anklicken) ändern die Messwerte.
# Vorher einmalig: Knopf "Bibliotheken" -> BME280 installieren (nitbw_bme280.py)
from machine import I2C, Pin
from time import sleep
from nitbw_bme280 import BME280

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
sensor = BME280(i2c, addr=0x76)

while True:
    t = sensor.read_temperature()
    p = sensor.read_pressure()
    h = sensor.read_humidity()
    print("%.1f °C   %.1f hPa   %.0f %% rF   Höhe: %.0f m" % (t, p, h, sensor.calculate_altitude()))
    sleep(1)
`,
  },
  {
    id: 'oled',
    title: '15 · OLED-Display SSD1306 (I2C)',
    ...i2cMod('U1', false, 'ssd1306', 0x3C, [], 190, 150),
    code: `# OLED 128x64 am I2C-Bus (SSD1306): GND, VCC, SCL = GPIO22, SDA = GPIO21
# Vorher einmalig: Knopf "Bibliotheken" -> OLED installieren (nitbw_oled.py)
from machine import I2C, Pin
from time import sleep
from nitbw_oled import OLED

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
oled = OLED(i2c, chip='ssd1306', logo=False)

oled.print('Hallo NIT!', 0, 0)
oled.print('BoardLab', 0, 14, scale=2)
oled.line(0, 36, 127, 36, 1)
oled.draw_rect(0, 42, 128, 20, 1)

zaehler = 0
while True:
    oled.fill_rect(2, 44, 124, 16, 0)
    oled.print('Zaehler: %d' % zaehler, 6, 48)
    oled.show()
    zaehler += 1
    sleep(1)
`,
  },
  {
    id: 'lcd',
    title: '16 · LCD 16x2 mit I2C-Rucksack',
    ...i2cMod('U1', false, 'lcd1602', 0x27, [], 250, 150),
    code: `# LCD 16x2 (HD44780) mit I2C-Rucksack (PCF8574): Pins GND, VCC, SDA, SCL - Achtung: SDA/SCL stehen
# hier in anderer Reihenfolge als bei den Sensoren! Adresse meist 0x27 oder 0x3F (scan zeigt sie).
# Vorher einmalig: Knopf "Bibliotheken" -> LCD installieren (nitbw_lcd.py)
from machine import I2C, Pin
from time import sleep
from nitbw_lcd import LCD

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
print("I2C-Geräte:", [hex(a) for a in i2c.scan()])
lcd = LCD(i2c, addr=0x27, zeilen=2, spalten=16, begruessung=False)

lcd.print("Hallo NIT", 0, 0)
n = 0
while True:
    lcd.print("Zaehler: %4d" % n, 0, 1)
    n += 1
    sleep(1)
`,
  },
  {
    id: 'rtc',
    title: '17 · Echtzeituhr DS3231 (I2C)',
    ...i2cMod('U1', false, 'ds3231', 0x68, [24]),
    code: `# DS3231: Uhrzeit, Datum, Temperatur. Die Uhr startet mit der Zeit des Computers.
# Vorher einmalig: Knopf "Bibliotheken" -> RTC installieren (nitbw_rtc.py)
from machine import I2C, Pin
from time import sleep
from nitbw_rtc import RTC

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
rtc = RTC(i2c, chip='DS3231')

# Zeit stellen (auskommentieren, wenn die Uhr schon richtig läuft):
# rtc.set(2026, 6, 30, 23, 59, 50)

while True:
    d = rtc.aktuelleDaten()
    print("%02d.%02d.%d  %02d:%02d:%02d   %.2f °C" % (d['tag'], d['monat'], d['jahr'], d['stunden'], d['minuten'], d['sekunden'], rtc.temperatur()))
    sleep(1)
`,
  },
  {
    id: 'mpu6050',
    title: '18 · Neigung messen mit dem MPU6050 (I2C)',
    ...i2cMod('U1', false, 'mpu6050', 0x68, [0, 0, 0, 0, 0, 24]),
    code: `# MPU6050: Beschleunigung (Lage im Raum), Drehrate und Temperatur. Regler am Modul: Nicken, Rollen, Drehraten.
# Vorher einmalig: Knopf "Bibliotheken" -> MPU6050 installieren (nitbw_mpu6050.py)
from machine import I2C, Pin
from time import sleep
from nitbw_mpu6050 import MPU6050

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
mpu = MPU6050(i2c)

while True:
    pitch, roll = mpu.read_pitch_roll()
    gx, gy, gz = mpu.read_gyro()
    print("Pitch %6.1f°  Roll %6.1f°   Drehrate z: %6.1f °/s   %s" % (pitch, roll, gz, mpu.read_orientation_text()))
    sleep(0.5)
`,
  },
  {
    id: 'ads1015',
    title: '19 · Präzisions-ADC ADS1015 (I2C)',
    ...cAds,
    code: `# ADS1015: 12-Bit-ADC am I2C-Bus, misst die Spannung am Poti-Schleifer (A0) - viel genauer als der ADC des ESP32.
# Vorher einmalig: Knopf "Bibliotheken" -> ADS1015 installieren (nitbw_ads1015.py)
from machine import I2C, Pin
from time import sleep
from nitbw_ads1015 import ADS1015

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
adc = ADS1015(i2c, addr=0x48)

while True:
    print("A0: %.3f V" % adc.read_voltage(0))
    sleep(0.5)
`,
  },
  {
    id: 'ina219',
    title: '20 · Strom messen mit dem INA219 (I2C)',
    ...cIna,
    code: `# INA219: misst Strom und Spannung. Der Strom fließt von GPIO4 durch den Shunt (0,1 Ohm im Modul), Widerstand und LED nach GND.
# Vorher einmalig: Knopf "Bibliotheken" -> INA219 installieren (nitbw_ina219.py)
from machine import I2C, Pin
from time import sleep
from nitbw_ina219 import INA219

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
ina = INA219(i2c, addr=0x40, shunt_ohms=0.1)
last = Pin(4, Pin.OUT)
last.on()                                  # Strom einschalten

while True:
    print("Strom: %.2f mA   Spannung: %.2f V   Leistung: %.1f mW" % (ina.read_current_ma(), ina.read_bus_voltage_v(), ina.read_power_mw()))
    sleep(1)
`,
  },
  {
    id: 'compass',
    title: '21 · Kompass GY-261 (I2C)',
    ...i2cMod('U1', false, 'gy261', 0x0D, [90, 200, 430, 0, 0]),
    code: `# GY-261: Kompass (QMC5883L, Adresse 0x0D) und Beschleunigungssensor (ADXL345, Adresse 0x53) auf einer Platine.
# Regler am Modul: Richtung (0 = Nord), Magnetfeld, Nicken und Rollen.
# Vorher einmalig: Knopf "Bibliotheken" -> COMPASS installieren (nitbw_compass.py)
from machine import I2C, Pin
from time import sleep
from nitbw_compass import Compass

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
print("Gefundene Geräte:", [hex(a) for a in i2c.scan()])
kompass = Compass(i2c)

while True:
    print("Richtung: %5.1f Grad (%s)" % (kompass.read_heading(), kompass.read_heading_direction()))
    sleep(1)
`,
  },
  {
    id: 'as7262',
    title: '22 · Farbmessung mit dem AS7262 (I2C)',
    ...i2cMod('U1', false, 'as7262', 0x49, [5, 10, 80, 40, 20, 5, 25]),
    code: `# AS7262: sechs Farbkanäle (violett ... rot). Regler am Modul: Intensität je Kanal.
# Vorher einmalig: Knopf "Bibliotheken" -> AS7262 installieren (nitbw_as7262.py)
from machine import I2C, Pin
from time import sleep
from nitbw_as7262 import AS7262

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
sensor = AS7262(i2c, integrationszeit=50, gain=1)

while True:
    werte = sensor.messen_roh()
    print(werte)
    print("Dominante Farbe:", sensor.dominanter_kanal())
    sleep(1)
`,
  },
  {
    id: 'ultraschall',
    title: '23 · Entfernung messen mit dem HC-SR04',
    ...cUs,
    code: `# HC-SR04: TRIG = GPIO4 (Ausgang), ECHO = GPIO5 (Eingang). Der Sensor wird mit 5 V (VIN) betrieben,
# deshalb gehört ECHO über einen Spannungsteiler (1 kOhm + 2,2 kOhm) an den ESP32.
# Regler am Modul: Entfernung des Hindernisses und Lufttemperatur.
# Vorher einmalig: Knopf "Bibliotheken" -> ULTRASCHALL installieren (nitbw_ultraschall.py)
from time import sleep
from nitbw_ultraschall import Ultraschall

sensor = Ultraschall(trigger=4, echo=5)

while True:
    cm = sensor.messen_cm()
    if cm < 0:
        print("kein Echo (zu weit weg oder zu nah)")
    else:
        print("Entfernung: %.1f cm" % cm)
    sleep(0.5)
`,
  },
  {
    id: 'err-us',
    title: 'Fehlersuche I · HC-SR04 liefert immer -1',
    comps: cUs.comps.filter((c) => c.id === 'U1').map((c) => ({ ...c })),
    wires: [{ a: 'B:3V3', b: 'U1:VCC' }, { a: 'B:GND2', b: 'U1:GND' }, { a: 'B:GPIO4', b: 'U1:TRIG' }, { a: 'B:GPIO5', b: 'U1:ECHO' }],
    hints: false,
    code: `# Der Sensor ist angeschlossen, aber messen_cm() gibt immer -1 zurück. Lies die Warnung unter der Schaltung.
from time import sleep
from nitbw_ultraschall import Ultraschall

sensor = Ultraschall(trigger=4, echo=5)
for i in range(5):
    print(sensor.messen_cm())
    sleep(0.5)
`,
  },
  {
    id: 'joystick',
    title: '24 · Joystick KY-023 (analog)',
    ...cJoy,
    code: `# KY-023: zwei Potentiometer (X, Y) liefern 0 ... 3,3 V an zwei ADC-Pins, der Druck auf den Stick schaltet nach GND.
# Regler am Modul: X-Achse, Y-Achse, Taster.
# Vorher einmalig: Knopf "Bibliotheken" -> KY023 installieren (nitbw_ky023.py)
from time import sleep
from nitbw_ky023 import KY023

stick = KY023(vrx_pin=34, vry_pin=35, sw_pin=32)
stick.kalibrieren_mitte()          # Stick dabei in Ruhe lassen

while True:
    d = stick.lesen_normiert()
    print("x=%5.2f  y=%5.2f  %s  %s" % (d['x'], d['y'], stick.richtung(), "GEDRÜCKT" if d['sw'] else ""))
    sleep(0.3)
`,
  },
  {
    id: 'gy61',
    title: '25 · Beschleunigungssensor GY-61 (analog)',
    ...cGy,
    code: `# GY-61 (ADXL335): drei analoge Ausgänge X, Y, Z (Ruhepegel = halbe Versorgung, 0,3 V je g).
# Regler am Modul: Nicken, Rollen, Zusatzbeschleunigung in z.
# Vorher einmalig: Knopf "Bibliotheken" -> GY61 installieren (nitbw_gy61.py)
from time import sleep
from nitbw_gy61 import GY61

sensor = GY61(x_pin=34, y_pin=35, z_pin=32)
sensor.kalibrieren_ruhelage()      # Sensor dabei waagerecht und ruhig halten

while True:
    x, y, z = sensor.lesen_g()
    print("x=%5.2f g  y=%5.2f g  z=%5.2f g" % (x, y, z))
    sleep(0.5)
`,
  },
  {
    id: 'acs758',
    title: '26 · Stromsensor ACS758 (analog)',
    ...cAcs,
    code: `# ACS758-50B: Hall-Sensor, bis 50 A in beide Richtungen. Ausgang = Vcc/2 + 40 mV/A. Regler am Modul: Strom in A.
# Mit den Bauteilen im Simulator fließen nur mA - darum gibt es den Regler. Der Sensor wird mit 5 V (VIN) betrieben.
# Vorher einmalig: Knopf "Bibliotheken" -> ACS758 installieren (nitbw_acs758.py)
from time import sleep
from nitbw_acs758 import ACS758

sensor = ACS758(34, variante="50B", vcc=5.0)
sensor.nullpunkt_kalibrieren()     # ohne Strom

while True:
    print("Strom: %.2f A" % sensor.messen_a())
    sleep(0.5)
`,
  },
  {
    id: 'puls',
    title: '27 · Pulssensor (analog)',
    ...cPuls,
    code: `# Pulssensor: das analoge Signal schwankt im Takt des Herzschlags. Regler am Modul: Herzfrequenz und Signalstärke.
# Vorher einmalig: Knopf "Bibliotheken" -> PULS installieren (nitbw_puls.py)
from nitbw_puls import Pulssensor

sensor = Pulssensor(34)
while True:
    bpm = sensor.messen_puls(dauer_s=10)      # 10 Sekunden messen
    print("Puls:", bpm, "Schläge pro Minute" if bpm > 0 else "(keine stabile Messung)")
`,
  },
  {
    id: 'waage',
    title: '28 · Waage mit Wägezelle und HX711',
    ...cHx,
    code: `# HX711: 24-Bit-Verstärker für Wägezellen. Regler am Modul: Last in Gramm.
# Erst tarieren (leere Waage), dann mit bekanntem Gewicht kalibrieren, dann messen.
# Vorher einmalig: Knopf "Bibliotheken" -> HX711AD installieren (nitbw_hx711ad.py)
from time import sleep
from nitbw_hx711ad import HX711AD

waage = HX711AD(dt_pin=18, sck_pin=19)
waage.tara()                       # Waage ist leer
waage.set_skala(400.0)             # Rohwerte pro Gramm (aus einer Kalibrierung mit bekanntem Gewicht)

while True:
    print("Gewicht: %.1f g" % waage.messen_gewicht())
    sleep(0.5)
`,
  },
  {
    id: 'schrittmotor',
    title: '29 · Schrittmotor 28BYJ-48 mit ULN2003',
    ...cUln,
    code: `# 28BYJ-48: vier Spulen (IN1 ... IN4), 4096 Halbschritte pro Umdrehung. Versorgung 5 V (VIN).
# Vorher einmalig: Knopf "Bibliotheken" -> STEPPER installieren (nitbw_stepper.py)
from time import sleep
from nitbw_stepper import StepperULN, VOR, ZURUECK

motor = StepperULN(4, 5, 18, 19, geschwindigkeit=400)

while True:
    motor.winkel(90, VOR)          # 90 Grad im Uhrzeigersinn
    sleep(0.5)
    motor.winkel(180, ZURUECK)     # 180 Grad zurück
    sleep(0.5)
    motor.winkel(90, VOR)
    sleep(1)
`,
  },
  {
    id: 'stepdir',
    title: '30 · Schrittmotor mit STEP/DIR-Treiber',
    ...cStepDir,
    code: `# Treiber (A4988/DRV8825): jeder Impuls an STEP ist ein Schritt, DIR bestimmt die Richtung, EN = HIGH sperrt den Treiber.
# Vorher einmalig: Knopf "Bibliotheken" -> STEPPER installieren (nitbw_stepper.py)
from time import sleep
from nitbw_stepper import StepperDir, VOR, ZURUECK

motor = StepperDir(step_pin=4, dir_pin=5, enable_pin=18, schritte_pro_umdrehung=200, geschwindigkeit=400)

while True:
    motor.umdrehungen(1, VOR)      # 200 Schritte = eine Umdrehung
    sleep(0.5)
    motor.umdrehungen(1, ZURUECK)
    sleep(0.5)
`,
  },
  {
    id: 'tcs3200',
    title: '31 · Farbsensor TCS3200 (GY-31)',
    ...cTcs,
    code: `# TCS3200: der Ausgang OUT ist ein Rechtecksignal, dessen Frequenz mit der Helligkeit des gewählten Farbfilters wächst.
# S2/S3 wählen den Filter, S0/S1 die Frequenzskalierung (hier 2 %). Regler am Modul: Farbe der Probe (R, G, B) und Beleuchtung.
# Vorher einmalig: Knopf "Bibliotheken" -> TCS3200 installieren (nitbw_tcs3200.py)
from time import sleep
from nitbw_tcs3200 import TCS3200

sensor = TCS3200(out=21, s2=18, s3=19, s0=4, s1=5)

while True:
    print("Frequenzen:", sensor.messen_rohwerte())
    print("Farbe:", sensor.dominante_farbe())
    sleep(1)
`,
  },
  {
    id: 'ds18b20',
    title: '32 · Temperatursensor DS18B20 (1-Wire)',
    ...cDs,
    code: `# DS18B20: ein einziger Datenpin (1-Wire). Das Modul hat den nötigen 4,7-kOhm-Pull-up schon eingebaut. Regler am Modul: Temperatur.
# Vorher einmalig: Knopf "Bibliotheken" -> DS18B20 installieren (nitbw_ds18b20.py)
from machine import Pin
from time import sleep
from nitbw_ds18b20 import DS18B20

sensor = DS18B20(Pin(4))
print("Sensoren am Bus:", [sensor.rom_to_string(r) for r in sensor.search_roms()])

while True:
    print("Temperatur: %.2f °C" % sensor.messen())     # braucht ca. 750 ms für die Umwandlung
    sleep(1)
`,
  },
  {
    id: 'dcmotor',
    title: '33 · DC-Motor mit Treiber DRV8833',
    ...cDrv,
    code: `# DRV8833: Motor an AO1/AO2, Steuerung über AIN1 (GPIO4) und AIN2 (GPIO5), Versorgung VM = 5 V (VIN).
#   AIN1 = PWM, AIN2 = 0  -> vorwärts      AIN1 = 0, AIN2 = PWM  -> rückwärts
#   beide 1 -> Bremse                      beide 0 -> Leerlauf (Motor läuft aus)
# Das Tastverhältnis (duty_u16, 0 ... 65535) bestimmt die mittlere Spannung am Motor und damit die Drehzahl.
from machine import Pin, PWM
from time import sleep

ain1 = PWM(Pin(4), freq=1000, duty_u16=0)
ain2 = PWM(Pin(5), freq=1000, duty_u16=0)

def vorwaerts(tempo):          # tempo: 0 ... 100 %
    ain2.duty_u16(0)
    ain1.duty_u16(tempo * 65535 // 100)

def rueckwaerts(tempo):
    ain1.duty_u16(0)
    ain2.duty_u16(tempo * 65535 // 100)

def bremse():
    ain1.duty_u16(65535)
    ain2.duty_u16(65535)

while True:
    vorwaerts(50); sleep(2)
    vorwaerts(100); sleep(2)
    bremse(); sleep(1)
    rueckwaerts(60); sleep(2)
    bremse(); sleep(1)
`,
  },
  {
    id: 'err-ds18b20',
    title: 'Fehlersuche J · DS18B20 wird nicht gefunden',
    comps: cDsBare.comps.filter((c) => c.id === 'U1').map((c) => ({ ...c })),
    wires: cDsBare.wires.filter((w) => !w.a.startsWith('R1')),
    hints: false,
    code: `# Der nackte DS18B20-Sensor (TO-92) ist angeschlossen - trotzdem meldet das Programm "kein Sensor".
# Der 1-Wire-Bus braucht einen Widerstand zwischen Datenleitung und 3,3 V. Welchen? Baue ihn ein!
from machine import Pin
from nitbw_ds18b20 import DS18B20

sensor = DS18B20(Pin(4))
if sensor.sensor_vorhanden():
    print("Temperatur: %.2f °C" % sensor.messen())
else:
    print("kein Sensor gefunden")
`,
  },
  {
    id: 'err-led',
    title: 'Fehlersuche A · LED ohne Vorwiderstand',
    ...cNoRes,
    code: `# Was zeigt die Warnung unter der Schaltung? Was fehlt?
from machine import Pin

led = Pin(4, Pin.OUT)
led.on()
print("LED ist an")
`,
  },
  {
    id: 'err-adc',
    title: 'Fehlersuche C · ADC liefert immer 4095',
    ...cPoti,
    code: `# Drehe am Potentiometer: Der Wert springt schon bei kleiner Spannung auf Anschlag.
# Warum? Lies die Warnung in der Ausgabe.
from machine import Pin, ADC
from time import sleep_ms

poti = ADC(Pin(34))              # <- hier fehlt etwas

while True:
    print(poti.read())
    sleep_ms(300)
`,
  },
  {
    id: 'err-neo',
    title: 'Fehlersuche D · NeoPixel bleibt dunkel',
    ...cNeo,
    code: `# Der Streifen soll rot leuchten - tut er aber nicht. Was fehlt?
from machine import Pin
from neopixel import NeoPixel

np = NeoPixel(Pin(18), 8)
np.fill((60, 0, 0))
print("Streifen ist rot")
`,
  },
  {
    id: 'err-servo',
    title: 'Fehlersuche E · Servo bewegt sich nicht',
    ...cServo,
    code: `# Der Servo soll auf 90 Grad fahren - tut er aber nicht. Lies die Warnung unter der Schaltung.
from machine import Pin, PWM

servo = PWM(Pin(19))              # <- hier fehlt etwas
servo.duty(77)
print("Servo sollte jetzt auf 90 Grad stehen")
`,
  },
  {
    id: 'err-buzzer',
    title: 'Fehlersuche F · Buzzer bleibt stumm',
    ...cBuzz,
    code: `# Der passive Buzzer soll piepen - es kommt aber kein Ton. Lies die Warnung unter der Schaltung.
from machine import Pin
from time import sleep

buzzer = Pin(4, Pin.OUT)
buzzer.on()                       # <- reicht das für einen passiven Buzzer?
sleep(1)
`,
  },
  {
    id: 'err-bb',
    title: 'Fehlersuche G · Steckbrett: LED bleibt dunkel',
    ...cBBErr,
    hints: false,   // die Verdrahtungs-Hinweise würden den Fehler verraten
    code: `# Das Programm ist in Ordnung - trotzdem leuchtet die LED nicht.
# Verfolge den Weg des Stroms Loch für Loch. Wo ist er unterbrochen?
from machine import Pin
from time import sleep

led = Pin(4, Pin.OUT)

while True:
    led.toggle()
    sleep(0.5)
`,
  },
  {
    id: 'err-i2c',
    title: 'Fehlersuche H · I2C: scan() findet nichts',
    ...i2cMod('U1', true),
    hints: false,
    code: `# Der Sensor ist angeschlossen und hat Strom - trotzdem bleibt die Liste leer. Woran liegt es?
from machine import I2C, Pin

i2c = I2C(0, scl=Pin(22), sda=Pin(21))
print("Gefundene I2C-Geräte:", i2c.scan())
if not i2c.scan():
    print("Nichts gefunden - prüfe Adresse, Versorgung und die Leitungen SCL / SDA")
`,
  },
  {
    id: 'err-5v',
    title: 'Fehlersuche K · Sensor läuft, aber die Anzeige warnt',
    comps: i2cMod('U1').comps,
    wires: i2cMod('U1').wires.map((w) => (w.a === 'B:3V3' ? { ...w, a: 'B:VIN' } : w)),
    hints: false,
    code: `# Das Programm liest den Lichtsensor korrekt - trotzdem zeigt der Simulator eine Warnung unter der Schaltung.
# Lies sie genau: Was wird hier beschädigt, obwohl alles zu funktionieren scheint?
from machine import I2C, Pin
from nitbw_bh1750 import BH1750

sensor = BH1750(I2C(0, scl=Pin(22), sda=Pin(21)))
print("Helligkeit: %.0f lx" % sensor.read_lux())
`,
  },
  {
    id: 'err-pull',
    title: 'Fehlersuche B · Taster ohne Pull-up',
    ...cFloat,
    code: `# Die LED soll nur leuchten, solange der Taster gedrückt ist - tut sie das?
from machine import Pin
from time import sleep_ms

led = Pin(4, Pin.OUT)
taster = Pin(5, Pin.IN)          # <- hier stimmt etwas nicht

while True:
    led.value(not taster.value())
    sleep_ms(10)
`,
  },
];
