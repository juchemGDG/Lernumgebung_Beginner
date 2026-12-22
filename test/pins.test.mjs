import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fuerBoard, projektFuerBoard, svgFuerBoard } from '../js/pins.js';
import { BOARDS } from '../vendor/boardlab/boards.js';

const ordner = new URL('../inhalte/boardlab/', import.meta.url);
const pinsVon = (b) => new Set([...BOARDS[b].left, ...BOARDS[b].right].map((p) => `B:${p.id}`));

test('fuerBoard: ESP32 unverändert, Pico übersetzt', () => {
  const t = 'an **GPIO 25, 26 und 27**, GPIO23, GPIO 19: `Pin(25, Pin.OUT)`, sleep(0.25), 250, 220 Ω';
  assert.equal(fuerBoard(t, 'esp32'), t);
  assert.equal(fuerBoard(t, 'pico'), 'an **GP16, 17 und 18**, GP21, GP19: `Pin(16, Pin.OUT)`, sleep(0.25), 250, 220 Ω');
  assert.deepEqual(fuerBoard({ x: 25, w: [{ a: 'B:GPIO23' }] }, 'pico'), { x: 25, w: [{ a: 'B:GPIO21' }] });
  assert.equal(fuerBoard(null, 'pico'), null);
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

test('projektFuerBoard: Fußgängerampel an GPIO 19/23, ältere Schaltungen an GPIO 32/33', () => {
  const neu = { comps: [], wires: [{ a: 'B:GPIO19', b: 'R4:1' }, { a: 'R5:1', b: 'B:GPIO23' }], code: 'f = Pin(19, Pin.OUT)\ng = Pin(23, Pin.OUT)\nsleep(23)' };
  const n = projektFuerBoard(neu, 'pico');
  assert.deepEqual(n.wires, [{ a: 'B:GPIO19', b: 'R4:1' }, { a: 'R5:1', b: 'B:GPIO21' }]);
  assert.equal(n.code, 'f = Pin(19, Pin.OUT)\ng = Pin(21, Pin.OUT)\nsleep(23)');
  const alt = { comps: [], wires: [{ a: 'B:GPIO32', b: 'R4:1' }, { a: 'B:GPIO33', b: 'R5:1' }, { a: 'B:GPIO25', b: 'R1:1' }], code: 'Pin(32)\nPin(33)\nPin(25)' };
  const a = projektFuerBoard(alt, 'pico');
  assert.deepEqual(a.wires.map((w) => w.a), ['B:GPIO19', 'B:GPIO21', 'B:GPIO16']);
  assert.equal(a.code, 'Pin(19)\nPin(21)\nPin(16)');
});

test('fuerBoard: Pins in Begriffen und Erklärungen am Wort', () => {
  assert.equal(fuerBoard('**[[GPIO|GPIO 25]]** und [[GPIO 25, 26, 27, 19 und 23::Text]]', 'pico'),
    '**[[GPIO|GP16]]** und [[GP16, 17, 18, 19 und 21::Text]]');
});

test('fuerBoard: „ESP32“ bleibt, Pins werden weiter übersetzt', () => {
  assert.equal(fuerBoard('ESP32 DevKit, ESP32-Board, GPIO 25, `Pin(23, Pin.OUT)`, GPIO 25, 26, 27, 19 und 23', 'pico'),
    'ESP32 DevKit, ESP32-Board, GP16, `Pin(21, Pin.OUT)`, GP16, 17, 18, 19 und 21');
  assert.deepEqual(fuerBoard({ a: 'B:GPIO23' }, 'pico'), { a: 'B:GPIO21' });
});

test('Alle Inhalte für den Pico: nirgends „ESP“ mit einer anderen Zahl als 32', () => {
  const inhalte = new URL('../inhalte/', import.meta.url);
  const dateien = [
    ...readdirSync(inhalte).filter((f) => /\.(md|json)$/.test(f)).map((f) => new URL(f, inhalte)),
    ...readdirSync(ordner).map((f) => new URL(f, ordner)),
  ];
  for (const datei of dateien) {
    const text = fuerBoard(readFileSync(datei, 'utf8'), 'pico');
    for (const [stelle] of text.matchAll(/ESP\d+/g)) assert.equal(stelle, 'ESP32', `${datei.pathname.split('/').pop()}: ${stelle}`);
  }
});

test('svgFuerBoard: nur die Beschriftung, keine Maße', () => {
  const svg = '<svg><circle r="32" cx="25"/><text x="26">GPIO 25</text></svg>';
  assert.equal(svgFuerBoard(svg, 'pico'), '<svg><circle r="32" cx="25"/><text x="26">GP16</text></svg>');
  assert.equal(svgFuerBoard(svg, 'esp32'), svg);
});

test('Teil 2 nennt nur die vereinbarten Pins (für den Pico übersetzbar)', () => {
  const texte = [
    ...readdirSync(new URL('../inhalte/', import.meta.url)).filter((f) => /\.(md|json)$/.test(f)).map((f) => `inhalte/${f}`),
    ...readdirSync(ordner).map((f) => `inhalte/boardlab/${f}`),
    ...readdirSync(new URL('../bilder/', import.meta.url)).filter((f) => f.endsWith('.svg')).map((f) => `bilder/${f}`),
  ];
  for (const datei of texte) {
    const text = readFileSync(new URL(`../${datei}`, import.meta.url), 'utf8');
    for (const [stelle, nr] of text.matchAll(/(?:\bPin\(|\bGPIO ?|\bGP|\bPin )(\d+)/g))
      assert.ok([25, 26, 27, 19, 23, 2, 4, 13, 34].includes(Number(nr)), `${datei}: ${stelle}`);   // 2, 4, 13, 34: nur als Beispiele im Text
  }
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

test('Steckbrett: die fünf verbundenen Löcher heißen „Fünferreihe“ (wie auf py.nitbw.de), nie „Spalte“', () => {
  const wurzel = new URL('../', import.meta.url);
  const dateien = [
    ...readdirSync(new URL('inhalte/', wurzel)).filter((f) => /^(1\d|20)_.*\.md$|^(strom|board|led|mehrere)-quiz\.json$|^begriffe\.json$/.test(f)).map((f) => `inhalte/${f}`),
    ...readdirSync(ordner).map((f) => `inhalte/boardlab/${f}`),
    'bilder/steckbrett.svg', 'js/schaltung.js',
  ];
  for (const datei of dateien)
    assert.doesNotMatch(readFileSync(new URL(datei, wurzel), 'utf8'), /Spalte|Reihe [a-j]\b|in Reihe a/, datei);
  assert.match(readFileSync(new URL('inhalte/15_board-steckbrett.md', wurzel), 'utf8'), /Fünferreihe/);
});
