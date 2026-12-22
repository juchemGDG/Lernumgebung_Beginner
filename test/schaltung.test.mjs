import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analysiere, phasen, pruefe, pinName, pinText } from '../js/schaltung.js';

// Hilfen: Zustand wie von BoardLab, eine LED Dn mit Widerstand Rn zwischen `oben` und `unten`
function led(n, oben, unten = 'B:GND1', farbe = 'red', { verkehrt = false, ohneR = false } = {}) {
  const [a, k] = verkehrt ? ['K', 'A'] : ['A', 'K'];
  const bauteile = [{ id: `D${n}`, typ: 'led', farbe }];
  const netze = [];
  if (ohneR) netze.push([oben, `D${n}:${a}`]);
  else { bauteile.push({ id: `R${n}`, typ: 'resistor', wert: 220 }); netze.push([oben, `R${n}:1`], [`R${n}:2`, `D${n}:${a}`]); }
  netze.push([unten, `D${n}:${k}`]);
  return { bauteile, netze };
}
function zustand(teile, extra = {}) {
  const bauteile = teile.flatMap((t) => t.bauteile);
  // gleiche Anschlüsse (z. B. GND) zu einem Netz zusammenfassen
  const netze = [];
  for (const g of teile.flatMap((t) => t.netze)) {
    const vorh = netze.find((x) => x.some((k) => g.includes(k) && k.startsWith('B:')));
    if (vorh) vorh.push(...g.filter((k) => !vorh.includes(k))); else netze.push([...g]);
  }
  return { bauteile, netze, leds: {}, pins: {}, warnungen: [], lauf: { laeuft: false, nr: 0, ende: null, fehler: '' }, verlauf: [], code: '', ...extra };
}
const takt = (folge, dt = 500) => folge.map((an, i) => ({ t: i * dt, an }));

test('pinName/pinText', () => {
  assert.equal(pinName('B:GND2'), 'GND');
  assert.equal(pinName('B:VBUS'), '5V');
  assert.equal(pinName('B:GPIO15'), 'GPIO15');
  assert.equal(pinText('GPIO15', 'pico2w'), 'GP15');
  assert.equal(pinText('GPIO15', 'esp32'), 'GPIO15');
  assert.equal(pinText('3V3', 'pico2w'), '3V3');
});

test('analysiere: Anschlüsse, Richtung, Widerstand', () => {
  const [l] = analysiere(zustand([led(1, 'B:GPIO25')]));
  assert.equal(l.art, 'gpio'); assert.equal(l.gpio, 25); assert.ok(l.mitWiderstand);
  assert.equal(analysiere(zustand([led(1, 'B:3V3')]))[0].art, '3v3');
  assert.equal(analysiere(zustand([led(1, 'B:GPIO25', 'B:GND1', 'red', { verkehrt: true })]))[0].art, 'verkehrt');
  const ohne = analysiere(zustand([led(1, 'B:GPIO25', 'B:GND1', 'red', { ohneR: true })]))[0];
  assert.equal(ohne.art, 'gpio'); assert.equal(ohne.mitWiderstand, false);
  // Widerstand auf der Kathodenseite zählt auch
  const z = { bauteile: [{ id: 'D1', typ: 'led' }, { id: 'R1', typ: 'resistor' }], netze: [['B:GPIO4', 'D1:A'], ['D1:K', 'R1:1'], ['R1:2', 'B:GND1']] };
  const k = analysiere(z)[0];
  assert.equal(k.art, 'gpio'); assert.ok(k.mitWiderstand);
  // beide Beine im selben Netz
  assert.equal(analysiere({ bauteile: [{ id: 'D1', typ: 'led' }], netze: [['D1:A', 'D1:K', 'B:GND1']] })[0].art, 'kurz');
  assert.equal(analysiere({ bauteile: [{ id: 'D1', typ: 'led' }], netze: [] })[0].art, 'offen');
});

test('phasen: kurze Zwischenzustände fallen weg, Gleiches wird zusammengefasst', () => {
  const p = phasen([{ t: 0, an: ['D1'] }, { t: 500, an: [] }, { t: 501, an: ['D2'] }, { t: 1000, an: ['D2'] }, { t: 1500, an: [] }]);
  assert.deepEqual(p.map((x) => x.key), ['D1', 'D2', '']);
});

test('leuchtet (b1): an 3V3 mit Widerstand', () => {
  assert.match(pruefe({ art: 'leuchtet' }, zustand([])).hinweis, /Zieh eine LED/);
  assert.match(pruefe({ art: 'leuchtet' }, zustand([led(1, 'B:GPIO25')])).hinweis, /ohne Programm aus/);
  assert.match(pruefe({ art: 'leuchtet' }, zustand([led(1, 'B:3V3', 'B:GND1', 'red', { verkehrt: true })])).hinweis, /falsch herum/);
  assert.match(pruefe({ art: 'leuchtet' }, zustand([led(1, 'B:3V3', 'B:GND1', 'red', { ohneR: true })], { leds: { D1: { hell: 1, zuviel: true } } })).hinweis, /zu viel Strom/);
  const z = zustand([led(1, 'B:3V3')], { leds: { D1: { hell: 0.9 } } });
  assert.deepEqual(pruefe({ art: 'leuchtet' }, z), { geloest: true, hinweis: null });
  assert.match(pruefe({ art: 'leuchtet' }, { bauteile: [{ id: 'D1', typ: 'led' }], netze: [['D1:A', 'B:3V3']] }).hinweis, /kurze Bein \(Kathode\)/);
});

test('schalten (b2): GPIO-Ausgang, Pin passt zum Programm', () => {
  const s = (extra) => pruefe({ art: 'schalten' }, zustand([led(1, 'B:GPIO16')], extra), 'pico2w');
  assert.match(pruefe({ art: 'schalten' }, zustand([led(1, 'B:3V3')])).hinweis, /kann sie so nicht schalten/);
  assert.match(s({}).hinweis, /LED an GP16.*Start/);
  assert.match(s({ lauf: { nr: 1, laeuft: false, fehler: '' }, pins: { 15: { modus: 'ausgang', wert: 1 } } }).hinweis, /schaltet GP15.*an GP16/);
  assert.match(s({ lauf: { nr: 1, laeuft: false, fehler: '' }, pins: {} }).hinweis, /Pin\(16, Pin.OUT\)/);
  assert.match(s({ lauf: { nr: 1, laeuft: false, fehler: '' }, pins: { 16: { modus: 'ausgang', wert: 0 } } }).hinweis, /noch aus/);
  assert.match(s({ lauf: { nr: 1, laeuft: false, fehler: 'NameError' } }).hinweis, /Fehler beendet/);
  assert.ok(s({ lauf: { nr: 1, laeuft: false, fehler: '' }, pins: { 16: { modus: 'ausgang', wert: 1 } }, leds: { D1: { hell: 0.8 } } }).geloest);
});

test('blinken (b3): mehrmals an und aus', () => {
  const b = (verlauf, laeuft = true) => pruefe({ art: 'blinken', mindestens: 3 }, zustand([led(1, 'B:GPIO25')],
    { lauf: { nr: 1, laeuft, fehler: '' }, pins: { 25: { modus: 'ausgang', wert: 0 } }, verlauf }));
  assert.ok(b(takt([[], ['D1'], [], ['D1'], [], ['D1']])).geloest);
  assert.match(b(takt([[], ['D1']])).hinweis, /nicht wieder aus/);
  assert.match(b(takt([['D1'], [], ['D1'], []]), false).hinweis, /2-mal.*while True/);
  assert.match(b(takt([['D1']]), false).hinweis, /blinkt nicht/);
  // zu schnelles Umschalten (kein sleep) zählt nicht als Blinken
  assert.equal(b([{ t: 0, an: ['D1'] }, { t: 1, an: [] }, { t: 2, an: ['D1'] }, { t: 3, an: [] }, { t: 4, an: ['D1'] }, { t: 5, an: [] }], false).geloest, false);
});

test('lauflicht (b4): drei LEDs nacheinander, zweimal durch', () => {
  const teile = [led(1, 'B:GPIO25'), led(2, 'B:GPIO26'), led(3, 'B:GPIO27')];
  const pins = { 25: { modus: 'ausgang' }, 26: { modus: 'ausgang' }, 27: { modus: 'ausgang' } };
  const l = (verlauf, laeuft = true) => pruefe({ art: 'lauflicht' }, zustand(teile, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf }));
  assert.ok(l(takt([['D1'], ['D2'], ['D3'], ['D1'], ['D2'], ['D3']])).geloest);
  assert.match(l(takt([['D1', 'D2', 'D3'], []]), false).hinweis, /mehrere LEDs gleichzeitig/);
  assert.match(l(takt([['D1'], ['D2'], ['D1'], ['D2']]), false).hinweis, /D3 hat nie allein/);
  assert.match(pruefe({ art: 'lauflicht' }, zustand([led(1, 'B:GPIO25'), led(2, 'B:GPIO25')])).hinweis, /fehlt noch eine LED/);
  const doppelt = zustand([led(1, 'B:GPIO25'), led(2, 'B:GPIO26'), led(3, 'B:GPIO25')]);
  assert.match(pruefe({ art: 'lauflicht' }, doppelt).hinweis, /selben GPIO/);
});

test('ampel (b5): Farben und Reihenfolge', () => {
  const teile = [led(1, 'B:GPIO25', 'B:GND1', 'red'), led(2, 'B:GPIO26', 'B:GND1', 'yellow'), led(3, 'B:GPIO27', 'B:GND1', 'green')];
  const pins = { 25: { modus: 'ausgang' }, 26: { modus: 'ausgang' }, 27: { modus: 'ausgang' } };
  const a = (verlauf, laeuft = true, t = teile) => pruefe({ art: 'ampel' }, zustand(t, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf }));
  assert.ok(a(takt([['D1'], ['D1', 'D2'], ['D3'], ['D2'], ['D1']])).geloest);
  assert.ok(a(takt([['D3'], ['D2'], [], ['D1'], ['D1', 'D2'], ['D3']])).geloest, 'Start bei Grün, kurz alles aus');
  assert.match(a(takt([['D1'], ['D3'], ['D2'], ['D1']]), false).hinweis, /Rot und Gelb gemeinsam/);
  assert.match(a(takt([['D1', 'D3']])).hinweis, /gleichzeitig/);
  const grau = [led(1, 'B:GPIO25'), led(2, 'B:GPIO26'), led(3, 'B:GPIO27')];
  assert.match(a([], true, grau).hinweis, /rote, eine gelbe und eine grüne/);
});

test('fussgaenger (b5b): nie zweimal Grün, Grün nur mit Rot', () => {
  const teile = [led(1, 'B:GPIO25', 'B:GND1', 'red'), led(2, 'B:GPIO26', 'B:GND1', 'yellow'), led(3, 'B:GPIO27', 'B:GND1', 'green'),
    led(4, 'B:GPIO19', 'B:GND1', 'red'), led(5, 'B:GPIO23', 'B:GND1', 'green')];
  const pins = Object.fromEntries([25, 26, 27, 19, 23].map((g) => [g, { modus: 'ausgang' }]));
  const f = (verlauf, laeuft = true) => pruefe({ art: 'fussgaenger' }, zustand(teile, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf }));
  assert.ok(f(takt([['D3', 'D4'], ['D2', 'D4'], ['D1', 'D4'], ['D1', 'D5'], ['D1', 'D4'], ['D1', 'D2', 'D4'], ['D3', 'D4']])).geloest);
  assert.match(f(takt([['D3', 'D5']])).hinweis, /Beide grünen/);
  assert.match(f(takt([['D3'], ['D1', 'D4']])).hinweis, /kein Signal/);
  assert.match(f(takt([['D3', 'D4'], ['D2', 'D4'], ['D1', 'D4'], ['D3', 'D4']]), false).hinweis, /D5 hat nie/);
});

test('fussgaenger (b5b): Rollen über die Pins, jede Phase geprüft', () => {
  const teile = [led(1, 'B:GPIO25', 'B:GND1', 'red'), led(2, 'B:GPIO26', 'B:GND1', 'yellow'), led(3, 'B:GPIO27', 'B:GND1', 'green'),
    led(4, 'B:GPIO19', 'B:GND1', 'red'), led(5, 'B:GPIO23', 'B:GND1', 'green')];
  const pins = Object.fromEntries([25, 26, 27, 19, 23].map((g) => [g, { modus: 'ausgang' }]));
  const f = (verlauf, t = teile, p = pins, board = 'esp32') => pruefe({ art: 'fussgaenger' }, zustand(t, { lauf: { nr: 1, laeuft: false, fehler: '' }, pins: p, verlauf }), board);
  const gut = [['D3', 'D4'], ['D2', 'D4'], ['D1', 'D4'], ['D1', 'D5'], ['D1', 'D4'], ['D1', 'D2', 'D4'], ['D3', 'D4']];
  assert.ok(f(takt(gut)).geloest);
  // Fußgänger Grün, Autos ohne Rot (nur Fußgänger-Rot an)
  const ohneAutoRot = [['D3', 'D4'], ['D2', 'D4'], ['D4', 'D5'], ['D1', 'D4'], ['D1', 'D2', 'D4'], ['D3', 'D4']];
  assert.match(f(takt(ohneAutoRot)).hinweis, /nur Grün, während die Autos Rot/);
  // bei Auto-Gelb kein Fußgänger-Signal
  const ohneSignal = [['D3', 'D4'], ['D2'], ['D1', 'D4'], ['D1', 'D5'], ['D1', 'D4'], ['D1', 'D2', 'D4'], ['D3', 'D4']];
  assert.match(f(takt(ohneSignal)).hinweis, /kein Signal/);
  // Auto-Rot und Auto-Grün zusammen
  const rotGruen = [['D1', 'D3', 'D4'], ['D2', 'D4'], ['D1', 'D4'], ['D1', 'D5'], ['D1', 'D4'], ['D1', 'D2', 'D4'], ['D3', 'D4']];
  assert.match(f(takt(rotGruen)).hinweis, /Rot und Grün der Autos/);
  // Fußgänger Rot und Grün zugleich
  const beideFuss = [['D3', 'D4'], ['D2', 'D4'], ['D1', 'D4'], ['D1', 'D4', 'D5'], ['D1', 'D4'], ['D1', 'D2', 'D4'], ['D3', 'D4']];
  assert.match(f(takt(beideFuss)).hinweis, /Rot und Grün der Fußgänger/);
  // kurze Übergänge (zwei Befehle direkt nacheinander) zählen nicht
  const mitUebergang = [{ t: 0, an: ['D1', 'D4'] }, { t: 1000, an: ['D1'] }, { t: 1001, an: ['D1', 'D5'] }, { t: 2000, an: ['D1', 'D4'] },
    { t: 3000, an: ['D1', 'D2', 'D4'] }, { t: 4000, an: ['D3', 'D4'] }, { t: 5000, an: ['D2', 'D4'] }];
  assert.ok(f(mitUebergang).geloest);
  // falsche Pins oder Farben an einem Pin
  const vertauscht = [led(1, 'B:GPIO25', 'B:GND1', 'red'), led(2, 'B:GPIO26', 'B:GND1', 'yellow'), led(3, 'B:GPIO27', 'B:GND1', 'green'),
    led(4, 'B:GPIO19', 'B:GND1', 'green'), led(5, 'B:GPIO23', 'B:GND1', 'red')];
  assert.match(f(takt(gut), vertauscht).hinweis, /An GPIO19 gehört die rote LED der Fußgänger, dort steckt eine grüne/);
  const andererPin = [...teile.slice(0, 4), led(5, 'B:GPIO14', 'B:GND1', 'green')];
  assert.match(f(takt(gut), andererPin, { ...pins, 14: { modus: 'ausgang' } }).hinweis, /GPIO 25, 26, 27, 19 und 23/);
  // Pico: dieselben Rollen an GP16, 17, 18, 19, 21
  const pico = [led(1, 'B:GPIO16', 'B:GND1', 'red'), led(2, 'B:GPIO17', 'B:GND1', 'yellow'), led(3, 'B:GPIO18', 'B:GND1', 'green'),
    led(4, 'B:GPIO19', 'B:GND1', 'red'), led(5, 'B:GPIO21', 'B:GND1', 'green')];
  const picoPins = Object.fromEntries([16, 17, 18, 19, 21].map((g) => [g, { modus: 'ausgang' }]));
  assert.ok(f(takt(gut), pico, picoPins, 'pico2w').geloest);
  assert.match(f(takt(gut), andererPin, { ...pins, 14: { modus: 'ausgang' } }, 'pico2w').hinweis, /GP16, 17, 18, 19 und 21/);
});

test('lauflicht (b4): überlappende LEDs geben einen Hinweis, Richtung frei', () => {
  const teile = [led(1, 'B:GPIO25'), led(2, 'B:GPIO26'), led(3, 'B:GPIO27')];
  const pins = { 25: { modus: 'ausgang' }, 26: { modus: 'ausgang' }, 27: { modus: 'ausgang' } };
  const l = (verlauf, laeuft = false) => pruefe({ art: 'lauflicht' }, zustand(teile, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf }));
  const ueberlapp = [['D1'], ['D1', 'D2'], ['D2'], ['D2', 'D3'], ['D3'], ['D3', 'D1'], ['D1'], ['D1', 'D2'], ['D2'], ['D2', 'D3'], ['D3']];
  assert.match(l(takt(ueberlapp)).hinweis, /mehrere LEDs gleichzeitig \(D1 und D2\)/);
  assert.match(l(takt(ueberlapp), true).hinweis, /gleichzeitig/);
  assert.ok(l(takt([['D3'], ['D2'], ['D1'], ['D3'], ['D2'], ['D1']])).geloest, 'rückwärts');
  // kurzer Übergang: erst die nächste an, gleich danach die vorige aus
  const kurz = [];
  ['D1', 'D2', 'D3', 'D1', 'D2', 'D3'].forEach((id, i, a) => {
    if (i) kurz.push({ t: i * 500, an: [a[i - 1], id].sort() });
    kurz.push({ t: i * 500 + 1, an: [id] });
  });
  assert.ok(l(kurz).geloest);
});

// Verlauf aus Dauern in Sekunden: [[an?, dauer], …], beginnend bei t = 0 mit „aus“
const dauern = (folge, id = 'D1') => {
  let t = 0;
  return folge.map(([an, s]) => { const e = { t, an: an ? [id] : [] }; t += s * 1000; return e; });
};

test('blinken mit Zeiten (b3): kurzer Blitz alle zwei Sekunden', () => {
  const pruefung = { art: 'blinken', mindestens: 3, an: [0.03, 0.3], aus: [1.5, 2.5] };
  const b = (verlauf, laeuft = true) => pruefe(pruefung, zustand([led(1, 'B:GPIO25')],
    { lauf: { nr: 1, laeuft, fehler: '' }, pins: { 25: { modus: 'ausgang', wert: 0 } }, verlauf }));
  const blitz = (an, aus, n = 3) => [[false, 0.2], ...Array.from({ length: n }, () => [[true, an], [false, aus]]).flat(), [true, an]];
  assert.ok(b(dauern(blitz(0.1, 1.9))).geloest);
  assert.match(b(dauern(blitz(0.5, 0.5))).hinweis, /0,5 s.*kurz/);
  assert.match(b(dauern(blitz(0.1, 0.5))).hinweis, /Pause.*0,5 s.*2 Sekunden/);
  assert.match(b(dauern(blitz(0.1, 3))).hinweis, /Pause.*3,0 s/);
  assert.match(b(dauern([[false, 0.2], [true, 0.5]])).hinweis, /nicht wieder aus|kurz/);
  // ohne Zeitangaben in der Prüfung: jedes Tempo zählt (wie bisher)
  assert.ok(pruefe({ art: 'blinken', mindestens: 3 }, zustand([led(1, 'B:GPIO25')],
    { lauf: { nr: 1, laeuft: true, fehler: '' }, pins: { 25: { modus: 'ausgang' } }, verlauf: dauern(blitz(0.5, 0.5)) })).geloest);
});

test('schneller (Zusatz b3b): Pausen werden kürzer und beginnen wieder von vorn', () => {
  const s = (verlauf, laeuft = true) => pruefe({ art: 'schneller' }, zustand([led(1, 'B:GPIO25')],
    { lauf: { nr: 1, laeuft, fehler: '' }, pins: { 25: { modus: 'ausgang', wert: 0 } }, verlauf }));
  const mit = (pausen) => [[false, 0.2], ...pausen.flatMap((p) => [[true, 0.1], [false, p]]), [true, 0.1]];
  assert.ok(s(dauern(mit([1.0, 0.8, 0.6, 0.4, 1.0]))).geloest);
  assert.ok(s(dauern(mit([0.5, 0.4, 0.3, 0.2, 0.1, 0.5]))).geloest);
  assert.match(s(dauern(mit([0.5, 0.5, 0.5, 0.5]))).hinweis, /gleich lang.*kürzer/);
  assert.match(s(dauern(mit([1.0, 0.8, 0.6, 0.4, 0.3, 0.2]))).hinweis, /von vorn.*if/);
  assert.match(s(dauern(mit([1.0]))).hinweis, /Warte/);
  assert.match(s(dauern([[false, 0.2], [true, 0.5]]), false).hinweis, /blinkt nicht/);
  // Pause wird länger statt kürzer
  assert.match(s(dauern(mit([0.2, 0.4, 0.6, 0.8]))).hinweis, /länger.*kürzer/);
});

test('lauflicht hin und zurück (b4)', () => {
  const teile = [led(1, 'B:GPIO25'), led(2, 'B:GPIO26'), led(3, 'B:GPIO27')];
  const pins = { 25: { modus: 'ausgang' }, 26: { modus: 'ausgang' }, 27: { modus: 'ausgang' } };
  const l = (folge, laeuft = true) => pruefe({ art: 'lauflicht', hinUndZurueck: true },
    zustand(teile, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf: takt(folge.map((n) => (n ? [`D${n}`] : []))) }));
  assert.ok(l([1, 2, 3, 2, 1, 2, 3]).geloest);
  assert.ok(l([3, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 0, 1]).geloest, 'andere Richtung, mit Pausen');
  assert.match(l([1, 2, 3, 1, 2, 3]).hinweis, /nur in eine Richtung.*zurück/);
  assert.match(l([1, 2, 3, 2, 1]).hinweis, /Warte/);
  assert.match(l([1, 2, 1, 2, 1, 2, 1], false).hinweis, /D3 hat nie allein/);
  assert.match(l([1, 2, 3, 2, 1], false).hinweis, /hin und zurück/);
});
