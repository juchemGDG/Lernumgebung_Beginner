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
  const [l] = analysiere(zustand([led(1, 'B:GPIO16')]));
  assert.equal(l.art, 'gpio'); assert.equal(l.gpio, 16); assert.ok(l.mitWiderstand);
  assert.equal(analysiere(zustand([led(1, 'B:3V3')]))[0].art, '3v3');
  assert.equal(analysiere(zustand([led(1, 'B:GPIO16', 'B:GND1', 'red', { verkehrt: true })]))[0].art, 'verkehrt');
  const ohne = analysiere(zustand([led(1, 'B:GPIO16', 'B:GND1', 'red', { ohneR: true })]))[0];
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
  assert.match(pruefe({ art: 'leuchtet' }, zustand([led(1, 'B:GPIO16')])).hinweis, /ohne Programm aus/);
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
  const b = (verlauf, laeuft = true) => pruefe({ art: 'blinken', mindestens: 3 }, zustand([led(1, 'B:GPIO16')],
    { lauf: { nr: 1, laeuft, fehler: '' }, pins: { 16: { modus: 'ausgang', wert: 0 } }, verlauf }));
  assert.ok(b(takt([[], ['D1'], [], ['D1'], [], ['D1']])).geloest);
  assert.match(b(takt([[], ['D1']])).hinweis, /nicht wieder aus/);
  assert.match(b(takt([['D1'], [], ['D1'], []]), false).hinweis, /2-mal.*while True/);
  assert.match(b(takt([['D1']]), false).hinweis, /blinkt nicht/);
  // zu schnelles Umschalten (kein sleep) zählt nicht als Blinken
  assert.equal(b([{ t: 0, an: ['D1'] }, { t: 1, an: [] }, { t: 2, an: ['D1'] }, { t: 3, an: [] }, { t: 4, an: ['D1'] }, { t: 5, an: [] }], false).geloest, false);
});

test('lauflicht (b4): drei LEDs nacheinander, zweimal durch', () => {
  const teile = [led(1, 'B:GPIO16'), led(2, 'B:GPIO17'), led(3, 'B:GPIO18')];
  const pins = { 16: { modus: 'ausgang' }, 17: { modus: 'ausgang' }, 18: { modus: 'ausgang' } };
  const l = (verlauf, laeuft = true) => pruefe({ art: 'lauflicht' }, zustand(teile, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf }));
  assert.ok(l(takt([['D1'], ['D2'], ['D3'], ['D1'], ['D2'], ['D3']])).geloest);
  assert.match(l(takt([['D1', 'D2', 'D3'], []]), false).hinweis, /mehrere LEDs gleichzeitig/);
  assert.match(l(takt([['D1'], ['D2'], ['D1'], ['D2']]), false).hinweis, /D3 hat nie allein/);
  assert.match(pruefe({ art: 'lauflicht' }, zustand([led(1, 'B:GPIO16'), led(2, 'B:GPIO16')])).hinweis, /fehlt noch eine LED/);
  const doppelt = zustand([led(1, 'B:GPIO16'), led(2, 'B:GPIO17'), led(3, 'B:GPIO16')]);
  assert.match(pruefe({ art: 'lauflicht' }, doppelt).hinweis, /selben GPIO/);
});

test('ampel (b5): Farben und Reihenfolge', () => {
  const teile = [led(1, 'B:GPIO16', 'B:GND1', 'red'), led(2, 'B:GPIO17', 'B:GND1', 'yellow'), led(3, 'B:GPIO18', 'B:GND1', 'green')];
  const pins = { 16: { modus: 'ausgang' }, 17: { modus: 'ausgang' }, 18: { modus: 'ausgang' } };
  const a = (verlauf, laeuft = true, t = teile) => pruefe({ art: 'ampel' }, zustand(t, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf }));
  assert.ok(a(takt([['D1'], ['D1', 'D2'], ['D3'], ['D2'], ['D1']])).geloest);
  assert.ok(a(takt([['D3'], ['D2'], [], ['D1'], ['D1', 'D2'], ['D3']])).geloest, 'Start bei Grün, kurz alles aus');
  assert.match(a(takt([['D1'], ['D3'], ['D2'], ['D1']]), false).hinweis, /Rot und Gelb gemeinsam/);
  assert.match(a(takt([['D1', 'D3']])).hinweis, /gleichzeitig/);
  const grau = [led(1, 'B:GPIO16'), led(2, 'B:GPIO17'), led(3, 'B:GPIO18')];
  assert.match(a([], true, grau).hinweis, /rote, eine gelbe und eine grüne/);
});

test('fussgaenger (b5b): nie zweimal Grün, Grün nur mit Rot', () => {
  const teile = [led(1, 'B:GPIO16', 'B:GND1', 'red'), led(2, 'B:GPIO17', 'B:GND1', 'yellow'), led(3, 'B:GPIO18', 'B:GND1', 'green'),
    led(4, 'B:GPIO19', 'B:GND1', 'red'), led(5, 'B:GPIO21', 'B:GND1', 'green')];
  const pins = Object.fromEntries([16, 17, 18, 19, 21].map((g) => [g, { modus: 'ausgang' }]));
  const f = (verlauf, laeuft = true) => pruefe({ art: 'fussgaenger' }, zustand(teile, { lauf: { nr: 1, laeuft, fehler: '' }, pins, verlauf }));
  assert.ok(f(takt([['D3', 'D4'], ['D2', 'D4'], ['D1', 'D4'], ['D1', 'D5'], ['D1', 'D4'], ['D1', 'D2', 'D4'], ['D3', 'D4']])).geloest);
  assert.match(f(takt([['D3', 'D5']])).hinweis, /Beide grünen/);
  assert.match(f(takt([['D3'], ['D1', 'D4']])).hinweis, /ohne Rot/);
  assert.match(f(takt([['D3', 'D4'], ['D2', 'D4'], ['D1', 'D4'], ['D3', 'D4']]), false).hinweis, /D5 hat nie/);
});
