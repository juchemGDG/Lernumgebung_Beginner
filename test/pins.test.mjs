import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fuerBoard, projektFuerBoard, svgFuerPico } from '../js/pins.js';
import { BOARDS } from '../vendor/boardlab/boards.js';

const ordner = new URL('../inhalte/boardlab/', import.meta.url);
const pinsVon = (b) => new Set([...BOARDS[b].left, ...BOARDS[b].right].map((p) => `B:${p.id}`));

test('fuerBoard: ESP32 unverändert, Pico übersetzt', () => {
  const t = 'an **GPIO 25, 26 und 27**, GPIO33: `Pin(25, Pin.OUT)`, sleep(0.25), 250, 220 Ω';
  assert.equal(fuerBoard(t, 'esp32'), t);
  assert.equal(fuerBoard(t, 'pico'), 'an **GP16, 17 und 18**, GP21: `Pin(16, Pin.OUT)`, sleep(0.25), 250, 220 Ω');
  assert.deepEqual(fuerBoard({ x: 25, w: [{ a: 'B:GPIO32' }] }, 'pico'), { x: 25, w: [{ a: 'B:GPIO19' }] });
  assert.equal(fuerBoard(null, 'pico'), null);
  // Wörter mit Zahl bleiben, Bilder mit Pins gibt es je Board
  assert.equal(fuerBoard('ESP32 DevKit: ![LED](bilder/led-an-esp32.svg)', 'pico'), 'ESP32 DevKit: ![LED](bilder/led-an-pico.svg)');
});

test('Bilder mit Pins: zu jedem -esp32.svg ein passendes -pico.svg (npm run bilder:pico)', () => {
  const bilder = new URL('../bilder/', import.meta.url);
  const namen = readdirSync(bilder);
  const esp32 = namen.filter((n) => n.endsWith('-esp32.svg'));
  assert.ok(esp32.length >= 3);
  for (const n of esp32) {
    const pico = n.replace(/-esp32\.svg$/, '-pico.svg');
    assert.ok(namen.includes(pico), `${pico} fehlt – npm run bilder:pico`);
    const soll = svgFuerPico(readFileSync(new URL(n, bilder), 'utf8'));
    assert.equal(readFileSync(new URL(pico, bilder), 'utf8'), soll, `${pico} ist veraltet – npm run bilder:pico`);
  }
  assert.equal(svgFuerPico('<rect x="25"/><text x="25">GPIO 25</text>'), '<rect x="25"/><text x="25">GP16</text>');
});

test('projektFuerBoard: gemerkte ESP32-Schaltung läuft auf dem Pico', () => {
  const p = { comps: [], wires: [{ a: 'B:GPIO25', b: 'R1:1' }, { a: 'B:GPIO26', b: 'R2:1' }], code: 'a = Pin(25, Pin.OUT)\nsleep(25)\nb = Pin( 26)' };
  const n = projektFuerBoard(p, 'pico');
  assert.deepEqual(n.wires.map((w) => w.a), ['B:GPIO16', 'B:GPIO17']);
  assert.equal(n.code, 'a = Pin(16, Pin.OUT)\nsleep(25)\nb = Pin( 17)');
  assert.equal(projektFuerBoard(p, 'esp32'), p);
  const eigen = { comps: [], wires: [{ a: 'B:GPIO26', b: 'R1:1' }], code: 'Pin(26)' };   // GP26 gibt es auf dem Pico
  assert.equal(projektFuerBoard(eigen, 'pico'), eigen);
  assert.equal(projektFuerBoard(undefined, 'pico'), undefined);
});

test('Start- und Musterschaltungen nutzen nur Pins, die das Board hat, passend zum Programm', () => {
  for (const datei of readdirSync(ordner)) {
    const roh = JSON.parse(readFileSync(new URL(datei, ordner), 'utf8'));
    for (const [board, name] of [['esp32', 'esp32'], ['pico', 'pico2w']]) {
      const a = fuerBoard(roh, board);
      for (const teil of [a.start, a.loesung].filter(Boolean)) {
        const pins = teil.wires.flatMap((w) => [w.a, w.b]).filter((k) => k.startsWith('B:'));
        for (const p of pins) assert.ok(pinsVon(name).has(p), `${datei} ${board}: ${p}`);
        const imCode = [...teil.code.matchAll(/Pin\((\d+)/g)].map((m) => `B:GPIO${m[1]}`).sort();
        assert.deepEqual(imCode, pins.filter((p) => p.startsWith('B:GPIO')).sort(), `${datei} ${board}`);
      }
    }
  }
});
