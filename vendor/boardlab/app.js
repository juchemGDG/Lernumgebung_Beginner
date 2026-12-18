// app.js – Oberfläche von BoardLab (läuft im Hauptthread)
import { createShared, writeNetlist, setButton, setPot, setSens, readSensAll, readMout, readDisplay, dispVersion, requestStop, readPin, readNeo, resetPins, I } from './runtime.js';
import { compile, evaluate, LED_COLORS } from './circuit.js';
import { editKey, applyEdit } from './editor.js';
import { highlight } from './highlight.js';
import { buildTaskMd, parseTaskMd, renderMd } from './taskfile.js';
import { buildSchaltlab } from './schaltlab.js';
import { BOARDS, GEO, stepOf, boardHeight, pinLayout, pinKinds, allGpios } from './boards.js';
import { EXAMPLES } from './examples.js';
import { initLibDialog } from './libdialog.js';
import { leseLernmodus, filterePalette, netze, LedVerlauf } from './lernmodus.js';
import { glyph, ROM_EXTRA } from './lcdfont.js';
import { CHIPS, posToValue, valueToPos, fmtValue, defaultValues, hex, pinOrder, chipTermPos } from './chips.js';
import { BB_HOLES, BB_HOLE_IDS, BB_PITCH, BB_W, BB_H, BB_PAD, BB_ROW_Y, BB_ROWS_TOP, BB_ROWS_BOTTOM, BB_COLS, BB_SPLIT_AFTER, bbGroups, posKey, nearestHole } from './breadboard.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent = null, text = null) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

/* ----------------------------------------------------------- Bauteil-Typen */
const DEFS = {
  led:      { name: 'LED',        order: ['A', 'K'], hit: [-20, -30, 40, 82],
              terms: { A: { x: -8, y: 38, dir: [0, 1] }, K: { x: 8, y: 38, dir: [0, 1] } } },
  resistor: { name: 'Widerstand', order: ['1', '2'], hit: [-30, -14, 60, 28],
              terms: { 1: { x: -40, y: 0, dir: [-1, 0] }, 2: { x: 40, y: 0, dir: [1, 0] } } },
  button:   { name: 'Taster',     order: ['1', '2'], hit: [-26, -26, 52, 52],
              terms: { 1: { x: -40, y: 0, dir: [-1, 0] }, 2: { x: 40, y: 0, dir: [1, 0] } } },
  pot:      { name: 'Potentiometer', order: ['1', 'W', '2'], hit: [-30, -34, 60, 76],
              terms: { 1: { x: -16, y: 40, dir: [0, 1] }, W: { x: 0, y: 40, dir: [0, 1] }, 2: { x: 16, y: 40, dir: [0, 1] } } },
  neopixel: { name: 'NeoPixel', order: ['VCC', 'DIN', 'GND'], hit: [-32, -34, 100, 84], hitFn: (c) => [-32, -34, neoWidth(c) + 4, 84],
              terms: { VCC: { x: -16, y: 46, dir: [0, 1] }, DIN: { x: 0, y: 46, dir: [0, 1] }, GND: { x: 16, y: 46, dir: [0, 1] } } },
  arcade:   { name: 'Arcade-Taster', order: ['1', '2'], hit: [-36, -38, 72, 72],
              terms: { 1: { x: -48, y: 0, dir: [-1, 0] }, 2: { x: 48, y: 0, dir: [1, 0] } } },
  dcmotor:  { name: 'DC-Motor', order: ['1', '2'], hit: [-34, -36, 68, 96],
              terms: { 1: { x: -8, y: 44, dir: [0, 1] }, 2: { x: 8, y: 44, dir: [0, 1] } } },
  buzzer:   { name: 'Buzzer', order: ['P', 'N'], hit: [-28, -34, 72, 92],
              terms: { P: { x: -8, y: 38, dir: [0, 1] }, N: { x: 8, y: 38, dir: [0, 1] } } },
  servo:    { name: 'Servo', order: ['GND', 'VCC', 'SIG'], hit: [-32, -50, 110, 100],   // Reihenfolge wie am Servo-Stecker: braun, rot, orange
              terms: { GND: { x: -16, y: 46, dir: [0, 1] }, VCC: { x: 0, y: 46, dir: [0, 1] }, SIG: { x: 16, y: 46, dir: [0, 1] } } },
  i2cmod:   { name: 'I²C-Modul', order: ['VCC', 'GND', 'SCL', 'SDA'], hit: [-48, -44, 96, 106], hitFn: (c) => { const d = CHIPS[c.chip] && CHIPS[c.chip].display; const np = pinOrder(c.chip).length; if (CHIPS[c.chip] && CHIPS[c.chip].rows) { const w = CHIPS[c.chip].rows[0].length * 16 + 16; return [-w / 2, -66, w, 132]; } return d ? [-dispBodyW(d) / 2 - 4, -(dispBodyH(d) - 16) - 30, dispBodyW(d) + 8, dispBodyH(d) + 30 + 60] : [-Math.max(48, np * 8 + 8), -44, Math.max(96, np * 16 + 16), 106]; },
              terms: { VCC: { x: -24, y: 46, dir: [0, 1] }, GND: { x: -8, y: 46, dir: [0, 1] }, SCL: { x: 8, y: 46, dir: [0, 1] }, SDA: { x: 24, y: 46, dir: [0, 1] } } },
  breadboard: { name: 'Steckbrett', order: BB_HOLE_IDS, hit: [-BB_PAD, -BB_PAD, BB_W + 2 * BB_PAD, BB_H + 2 * BB_PAD],
              terms: BB_HOLES },
};
const POT_VALUES = [1000, 5000, 10000, 20000, 50000, 100000];
const ARCADE_COLORS = {
  red:    { name: 'rot',   idle: '#e03131', down: '#a61e1e', ring: '#7f1d1d' },
  green:  { name: 'grün',  idle: '#2f9e44', down: '#1f6f30', ring: '#14532d' },
  blue:   { name: 'blau',  idle: '#1c7ed6', down: '#1556a0', ring: '#173a73' },
  yellow: { name: 'gelb',  idle: '#f2c20c', down: '#b88e00', ring: '#7a5d00' },
  white:  { name: 'weiß',  idle: '#f1f3f5', down: '#bfc5cc', ring: '#6b7280' },
};
const NEO_COUNTS = [1, 2, 4, 8, 12, 16];
const neoPitch = (n) => (n <= 8 ? 24 : 14);
const neoWidth = (c) => 60 + neoPitch(c.n || 8) * (c.n || 8);
const CANVAS_W = 860, CANVAS_H = 600;
const maxXOf = (type, n) => (type === 'neopixel' ? CANVAS_W - 10 - neoWidth({ n: n || 8 }) + 28 : type === 'servo' ? CANVAS_W - 100 : type === 'breadboard' ? CANVAS_W - BB_W - BB_PAD : type === 'i2cmod' ? CANVAS_W - 130 : CANVAS_W - 20);   // Bauteil soll in die Zeichenfläche passen
const maxX = (c) => maxXOf(c.type, c.n);
const OLED_K = 1.5;                                         // Anzeige-Vergrößerung in der Zeichnung
const LCD_CW = 16, LCD_CH = 26;                              // Zelle eines LCD-Zeichens in der Zeichnung
const dispSize = (d) => (d.kind === 'lcd' ? { w: d.cols * LCD_CW, h: d.rows * LCD_CH } : { w: 128 * OLED_K, h: d.h * OLED_K });
const dispBodyH = (d) => dispSize(d).h + 36;                // Platine: Bildschirm + Rahmen + Rand
const dispBodyW = (d) => dispSize(d).w + 24;
const R_VALUES = [47, 100, 150, 220, 330, 470, 680, 1000, 2200, 4700, 10000, 22000, 47000, 100000, 1000000];
const BAND = ['#111', '#7b3f00', '#d62828', '#f77f00', '#fcd116', '#2a9d3f', '#1d4ed8', '#8b5cf6', '#8d99ae', '#f8f9fa'];
const WIRE_COLORS = ['#e8590c', '#2f9e44', '#1c7ed6', '#9c36b5', '#f08c00', '#0b7285', '#c2255c'];

function fmtR(v) {
  const f = (x) => String(x).replace('.', ',');
  return v >= 1e6 ? f(v / 1e6) + ' MΩ' : v >= 1000 ? f(v / 1000) + ' kΩ' : f(v) + ' Ω';
}
function bands(v) {
  let exp = Math.floor(Math.log10(v)) - 1, d = Math.round(v / Math.pow(10, exp));
  if (d >= 100) { d = Math.round(d / 10); exp++; }
  const mult = exp >= 0 && exp <= 9 ? BAND[exp] : exp === -1 ? '#d4af37' : '#c0c0c0';
  return [BAND[Math.floor(d / 10)], BAND[d % 10], mult];
}

/* ------------------------------------------------------------------ Zustand */
const state = { board: 'esp32', comps: [], wires: [], sel: null, hints: true, task: null, locked: false };
const board = () => BOARDS[state.board];
// Lernmodus (eingebettet in eine Lernumgebung, siehe lernmodus.js): null im normalen Betrieb
const LERN = leseLernmodus(location.search, Object.keys(DEFS), Object.keys(BOARDS));
if (LERN) document.body.classList.add('lern');
let L = pinLayout(board());

const svg = $('cv');
const gBoard = el('g'), gBB = el('g'), gHoles = el('g'), gComps = el('g'), gWires = el('g'), gTerms = el('g'), gTemp = el('g');
const defs = el('defs');
svg.append(defs, gBoard, gBB, gHoles, gComps, gWires, gTerms, gTemp);   // Steckbrett liegt unter den Bauteilen
for (const [name, c] of Object.entries(LED_COLORS)) {
  const g = el('radialGradient', { id: 'glow-' + name }, defs);
  const rgb = c.rgb.join(',');
  el('stop', { offset: '0%', 'stop-color': `rgb(${rgb})`, 'stop-opacity': 0.95 }, g);
  el('stop', { offset: '35%', 'stop-color': `rgb(${rgb})`, 'stop-opacity': 0.5 }, g);
  el('stop', { offset: '100%', 'stop-color': `rgb(${rgb})`, 'stop-opacity': 0 }, g);
}
const css = document.createElement('style');
css.textContent = `.term .vis{transition:r .1s} .term:hover .vis{stroke:#2563eb;stroke-width:3} .term{cursor:crosshair}
  .term.hole:hover .vis{stroke-width:2;fill:rgba(37,99,235,.25)} .term.hole.used .vis{opacity:0} svg.wiring .term.hole .vis{stroke-width:1.2}
  .term.used .vis{opacity:0} .term.used:hover .vis,svg.wiring .term.used .vis{opacity:1}
  [data-comp]{cursor:grab} [data-comp]:active{cursor:grabbing} [data-press]{cursor:pointer} [data-wire]{cursor:pointer}`;
document.head.appendChild(css);

/* ------------------------------------------------------------- Geometrie */
// Drehung um 90° im Uhrzeigersinn (SVG-Koordinaten, y nach unten)
const rotXY = (rot, x, y) => (rot === 90 ? [-y, x] : rot === 180 ? [-x, -y] : rot === 270 ? [y, -x] : [x, y]);
const compTransform = (c) => `translate(${c.x} ${c.y})${c.rot ? ` rotate(${c.rot})` : ''}`;
// Logische Anschlussnamen eines Bauteils (Reihenfolge der Netzliste). I²C-Module: VCC, GND, SCL, SDA + chipspezifische Zusatzanschlüsse
const termsOf = (c) => (c.type === 'i2cmod' && CHIPS[c.chip] && CHIPS[c.chip].kind === 'pins' ? CHIPS[c.chip].pins : c.type === 'i2cmod' ? ['VCC', 'GND', 'SCL', 'SDA', ...((CHIPS[c.chip] && CHIPS[c.chip].extra) || [])] : DEFS[c.type].order);
function termOffset(c, t) {   // Anschluss relativ zum Bauteil-Ursprung, mit Drehung
  const tt = c.type === 'i2cmod' ? chipTermPos(c.chip, t) : DEFS[c.type].terms[t];   // I²C-Module: Stiftleiste in der Reihenfolge des Moduls
  const [x, y] = rotXY(c.rot || 0, tt.x, tt.y), [dx, dy] = rotXY(c.rot || 0, tt.dir[0], tt.dir[1]);
  return { x, y, dir: [dx, dy] };
}
function termPos(key) {
  if (key.startsWith('B:')) {
    const p = L[key];
    return p ? { x: p.x, y: p.y, dir: p.side === 'L' ? [-1, 0] : [1, 0], bl: p.side === 'L', br: p.side === 'R' } : null;
  }
  const [id, t] = key.split(':');
  const c = state.comps.find((c) => c.id === id);
  if (!c) return null;
  const tt = termOffset(c, t);
  return { x: c.x + tt.x, y: c.y + tt.y, dir: tt.dir };
}
// Draht von einem Boardpin zu einem Ziel auf der anderen Seite der Platine: außen herum (oben oder unten), statt quer über die Beschriftungen
function routeAround(pp, po) {
  const b = board(), H = boardHeight(b), r = 9, sx = pp.bl ? 1 : -1;   // sx: Richtung vom Pin weg zur Platine hin (links: +1)
  const lane = Math.max(0, Math.round((pp.y - (GEO.BY + GEO.TOP)) / stepOf(b))) % 6;
  const xP = pp.x - sx * (16 + lane * 5), xE = (pp.bl ? GEO.BX + GEO.W : GEO.BX) + sx * (14 + lane * 5);
  const top = pp.y + po.y < 2 * GEO.BY + H;
  const yT = top ? GEO.BY - 8 - lane * 3 : GEO.BY + H + 8 + lane * 3, s = yT > pp.y ? 1 : -1;
  const d2 = po.dir || [0, 0], k = Math.max(26, Math.min(90, Math.hypot(po.x - xE, po.y - yT) / 2.5));
  return `M${pp.x} ${pp.y} L${xP + sx * r} ${pp.y} Q${xP} ${pp.y} ${xP} ${pp.y + s * r} L${xP} ${yT - s * r} Q${xP} ${yT} ${xP + sx * r} ${yT} L${xE} ${yT} ` +
    `C${xE + sx * k} ${yT} ${po.x + d2[0] * k} ${po.y + d2[1] * k} ${po.x} ${po.y}`;
}
function wirePath(pa, pb) {
  const left = GEO.BX, right = GEO.BX + GEO.W;
  const far = (pin, o) => (pin.bl ? o.x > right : pin.br ? o.x < left : false);   // Ziel liegt jenseits der Platine
  if ((pa.bl || pa.br) && !pb.bl && !pb.br && far(pa, pb)) return routeAround(pa, pb);
  if ((pb.bl || pb.br) && !pa.bl && !pa.br && far(pb, pa)) return routeAround(pb, pa);
  const k = Math.max(26, Math.min(90, Math.hypot(pb.x - pa.x, pb.y - pa.y) / 2.5));
  const d2 = pb.dir || [0, 0];
  return `M${pa.x} ${pa.y} C${pa.x + pa.dir[0] * k} ${pa.y + pa.dir[1] * k} ${pb.x + d2[0] * k} ${pb.y + d2[1] * k} ${pb.x} ${pb.y}`;
}
function toSvg(e) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}
function wireColor(a, b, idx) {
  const kinds = (k) => (L[k] ? L[k].def.kind : '');
  if (kinds(a) === 'gnd' || kinds(b) === 'gnd') return '#2b2f36';
  if (kinds(a) === '3v3' || kinds(b) === '3v3' || kinds(a) === 'vin' || kinds(b) === 'vin') return '#d9363e';
  return WIRE_COLORS[idx % WIRE_COLORS.length];
}

/* ------------------------------------------------------------ Zeichnen */
let i2cEls = new Map(), ledEls = new Map(), btnEls = new Map(), potEls = new Map(), neoEls = new Map(), servoEls = new Map(), servoAngle = new Map(), buzzEls = new Map(), motorEls = new Map(), pillEls = new Map(), compEls = new Map(), wireEls = [], termEls = new Map();
let obLed = null;

function drawBoard() {
  gBoard.replaceChildren();
  pillEls = new Map();
  const b = board(), H = boardHeight(b), { BX, BY, W } = GEO;
  $('boardSel').value = state.board;
  const lk = b.look || {}, top = !!lk.usbTop, mx = BX + W / 2;
  el('rect', { x: BX, y: BY, width: W, height: H, rx: 12, fill: lk.pico ? '#14532d' : '#1c2a4d', stroke: lk.pico ? '#0b2e18' : '#0e1730', 'stroke-width': 2 }, gBoard);
  // Antenne
  if (lk.antenna) {
    const ay = top ? BY + H - 20 : BY + 30;
    const d = top ? `M${BX + 46} ${ay - 10} V${ay + 8} H${BX + 62} V${ay - 8} H${BX + 78} V${ay + 8} H${BX + 94} V${ay - 8} H${BX + 110} V${ay + 8} H${BX + 126} V${ay - 8} H${BX + 142}`
      : `M${BX + 46} ${BY + 30} V${BY + 12} H${BX + 62} V${BY + 28} H${BX + 78} V${BY + 12} H${BX + 94} V${BY + 28} H${BX + 110} V${BY + 12} H${BX + 126} V${BY + 28} H${BX + 142}`;
    el('path', { d, fill: 'none', stroke: '#c9a227', 'stroke-width': 3 }, gBoard);
  }
  // Chip/Modul (schmal, damit die Beschriftungen frei bleiben)
  if (lk.pico) {
    const cy = BY + H / 2 - 20;
    el('rect', { x: mx - 28, y: cy - 28, width: 56, height: 56, rx: 4, fill: '#1f2937', stroke: '#4b5563' }, gBoard);
    el('text', { x: mx, y: cy, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 10, 'font-weight': 700, fill: '#e5e7eb' }, gBoard, lk.chip);
    el('rect', { x: mx - 20, y: cy + 44, width: 40, height: 18, rx: 3, fill: '#cfd4dc', stroke: '#8f98a5' }, gBoard);
    el('text', { x: mx, y: cy + 73, 'text-anchor': 'middle', 'font-size': 8, fill: '#bbf7d0' }, gBoard, 'CYW43 WLAN');
  } else {
    const my0 = top ? BY + H / 2 - 60 : BY + 66, my = my0 + 60;
    el('rect', { x: mx - 17, y: my0, width: 34, height: lk.small ? 90 : 120, rx: 4, fill: '#cfd4dc', stroke: '#8f98a5' }, gBoard);
    el('text', { x: mx, y: lk.small ? my0 + 45 : my, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#3b4252', transform: `rotate(-90 ${mx} ${lk.small ? my0 + 45 : my})` }, gBoard, lk.chip);
  }
  // USB
  const uy = top ? BY - 14 : BY + H - 8;
  el('rect', { x: mx - 24, y: uy, width: 48, height: 24, rx: 3, fill: '#aeb6c1', stroke: '#7a8392' }, gBoard);
  el('rect', { x: mx - 17, y: top ? uy + 2 : uy + 5, width: 34, height: 13, rx: 2, fill: '#6b7380' }, gBoard);
  // Tasten (RST/EN, BOOT)
  const by = top ? BY + 22 : BY + H - 38;
  (lk.buttons || []).forEach((t, i, arr) => {
    const x = arr.length === 1 ? mx - 10 : (i === 0 ? BX + 34 : BX + W - 54);
    el('rect', { x, y: by, width: 20, height: 20, rx: 3, fill: '#2b3a63', stroke: '#9aa5bd' }, gBoard);
    el('circle', { cx: x + 10, cy: by + 10, r: 6, fill: '#cfd4dc' }, gBoard);
    el('text', { x: x + 10, y: by - 4, 'text-anchor': 'middle', 'font-size': 8, fill: '#9aa5bd' }, gBoard, t);
  });
  // Onboard-LED
  if (b.onboardLed) {
    const cx = top ? mx + 50 : mx, cy = top ? BY + 32 : BY + H - 30;
    const glow = el('circle', { cx, cy, r: 20, fill: 'url(#glow-' + b.onboardLed.color + ')', opacity: 0, 'pointer-events': 'none' }, gBoard);
    const dome = el('rect', { x: cx - 6, y: cy - 4, width: 12, height: 8, rx: 2, fill: '#2a3a66', stroke: '#0e1730' }, gBoard);
    el('text', { x: cx, y: cy + 17, 'text-anchor': 'middle', 'font-size': 8, fill: '#9aa5bd' }, gBoard, b.aliases ? 'LED · Pin("LED")' : 'LED · GPIO' + b.onboardLed.gpio);
    obLed = { glow, dome, rgb: LED_COLORS[b.onboardLed.color].rgb, dim: '#2a3a66' };
  }
  // Pins
  const pillBase = { gnd: '#111827', '3v3': '#b91c1c', vin: '#c2410c', other: '#374151' };
  for (const [key, p] of Object.entries(L)) {
    const d = p.def, left = p.side === 'L';
    const txt = d.kind === 'gpio' ? d.label + (d.tag ? ' ' + d.tag : '') : d.label;
    const w = txt.length * 6.7 + 12;
    const x = left ? p.x + 10 : p.x - 10 - w;
    const g = el('g', {}, gBoard);
    const rect = el('rect', { x, y: p.y - 9, width: w, height: 18, rx: 9, fill: d.kind === 'gpio' ? 'rgba(255,255,255,.08)' : pillBase[d.kind] || '#374151' }, g);
    const text = el('text', { x: x + w / 2, y: p.y + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-family': 'ui-monospace,Menlo,Consolas,monospace', fill: '#e7ecf6' }, g, txt);
    const title = el('title', {}, g, txt);
    const inOnly = d.kind === 'gpio' && board().inputOnly.includes(d.gpio);
    if (inOnly) { rect.setAttribute('stroke', '#8fa0c4'); rect.setAttribute('stroke-dasharray', '3 2'); title.textContent = txt + ' – nur Eingang'; }
    if (d.kind === 'gpio') pillEls.set(d.gpio, { rect, text, title, name: txt + (inOnly ? ' (nur Eingang)' : '') });
  }
}

function drawComp(c) {
  const g = el('g', { transform: compTransform(c), 'data-comp': c.id }, c.type === 'breadboard' ? gBB : gComps);
  const def = DEFS[c.type];
  const [hx, hy, hw, hh] = def.hitFn ? def.hitFn(c) : def.hit;
  const sel = el('rect', { x: hx - 4, y: hy - 4, width: hw + 8, height: hh + 8, rx: 8, fill: 'rgba(37,99,235,.06)', stroke: '#2563eb', 'stroke-width': 1.5, 'stroke-dasharray': '5 4', visibility: 'hidden' }, g);
  el('rect', { x: hx, y: hy, width: hw, height: hh, fill: 'transparent' }, g); // Griff
  const rec = { g, sel };
  if (c.type === 'led') {
    const col = LED_COLORS[c.color || 'red'];
    el('line', { x1: -8, y1: 8, x2: -8, y2: 38, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('line', { x1: 8, y1: 8, x2: 8, y2: 38, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    const glow = el('circle', { cx: 0, cy: -8, r: 34, fill: 'url(#glow-' + (c.color || 'red') + ')', opacity: 0, 'pointer-events': 'none' }, g);
    const dome = el('path', { d: 'M-12 10 V-6 A12 12 0 0 1 12 -6 V10 Z', fill: '#777', stroke: '#444', 'stroke-width': 1.2 }, g);
    el('rect', { x: -15, y: 8, width: 30, height: 4, rx: 1.5, fill: '#bbb', stroke: '#444', 'stroke-width': 1 }, g);
    el('ellipse', { cx: -4, cy: -8, rx: 2.5, ry: 5, fill: 'rgba(255,255,255,.45)', 'pointer-events': 'none' }, g);
    el('text', { x: -8, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, 'A');
    el('text', { x: 8, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, 'K');
    el('text', { x: 0, y: -28, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, c.id + ' · ' + col.name);
    ledEls.set(c.id, { glow, dome, rgb: col.rgb });
  } else if (c.type === 'resistor') {
    el('line', { x1: -40, y1: 0, x2: 40, y2: 0, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('rect', { x: -26, y: -8, width: 52, height: 16, rx: 8, fill: '#e9d3a8', stroke: '#b59a66' }, g);
    const bd = bands(c.value || 220);
    [-14, -6, 2].forEach((x, i) => el('rect', { x, y: -8, width: 4.5, height: 16, fill: bd[i], 'pointer-events': 'none' }, g));
    el('rect', { x: 14, y: -8, width: 4.5, height: 16, fill: '#d4af37', 'pointer-events': 'none' }, g);
    el('text', { x: 0, y: -16, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, c.id + ' · ' + fmtR(c.value || 220));
  } else if (c.type === 'button') {
    el('line', { x1: -40, y1: 0, x2: -20, y2: 0, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('line', { x1: 20, y1: 0, x2: 40, y2: 0, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('rect', { x: -22, y: -22, width: 44, height: 44, rx: 5, fill: '#2f3542', stroke: '#1b1f27' }, g);
    const cap = el('circle', { cx: 0, cy: 0, r: 14, fill: '#d63031', stroke: '#8f1d1e', 'stroke-width': 2, 'data-press': c.id }, g);
    el('text', { x: 0, y: -30, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, c.id + ' · Taster');
    btnEls.set(c.id, { cap, idle: '#d63031', down: '#9b1c1c', ring: '#8f1d1e', r: 14 });
  } else if (c.type === 'arcade') {
    const col = ARCADE_COLORS[c.color] || ARCADE_COLORS.red;
    el('line', { x1: -48, y1: 0, x2: -30, y2: 0, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('line', { x1: 30, y1: 0, x2: 48, y2: 0, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('rect', { x: -30, y: -30, width: 60, height: 60, rx: 8, fill: '#1f2937', stroke: '#0b1220', 'stroke-width': 1.5 }, g);
    el('circle', { cx: 0, cy: 0, r: 25, fill: '#0f172a', 'pointer-events': 'none' }, g);
    const cap = el('circle', { cx: 0, cy: 0, r: 21, fill: col.idle, stroke: col.ring, 'stroke-width': 2, 'data-press': c.id }, g);
    el('ellipse', { cx: -7, cy: -9, rx: 7, ry: 4, fill: 'rgba(255,255,255,.4)', 'pointer-events': 'none' }, g);
    el('text', { x: 0, y: -38, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, c.id + ' · Arcade-Taster');
    btnEls.set(c.id, { cap, idle: col.idle, down: col.down, ring: col.ring, r: 21 });
  } else if (c.type === 'dcmotor') {
    for (const x of [-8, 8]) el('line', { x1: x, y1: 22, x2: x, y2: 44, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('circle', { cx: 0, cy: 0, r: 27, fill: '#aab2bd', stroke: '#5b6573', 'stroke-width': 2 }, g);
    el('circle', { cx: 0, cy: 0, r: 19, fill: '#7a8492', stroke: '#5b6573' }, g);
    const rotor = el('g', { 'pointer-events': 'none' }, g);
    el('rect', { x: -15, y: -3, width: 30, height: 6, rx: 3, fill: '#f1f5f9', stroke: '#475569' }, rotor);
    el('circle', { cx: 12, cy: 0, r: 3, fill: '#dc2626' }, rotor);
    el('circle', { cx: 0, cy: 0, r: 4, fill: '#334155', 'pointer-events': 'none' }, g);
    el('text', { x: -8, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, '1');
    el('text', { x: 8, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, '2');
    el('text', { x: 0, y: -34, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, c.id + ' · DC-Motor');
    const readout = el('text', { x: 34, y: 4, 'font-size': 10.5, fill: '#334155', 'pointer-events': 'none' }, g, '');
    motorEls.set(c.id, { rotor, readout, angle: motorEls.has(c.id) ? 0 : 0, omega: 0 });
  } else if (c.type === 'buzzer') {
    el('line', { x1: -8, y1: 18, x2: -8, y2: 38, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('line', { x1: 8, y1: 18, x2: 8, y2: 38, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    const waves = el('g', { opacity: 0, 'pointer-events': 'none' }, g);
    for (const r of [28, 36, 44]) el('path', { d: `M${r * 0.5} ${-r * 0.5} A${r} ${r} 0 0 1 ${r * 0.5} ${r * 0.5}`, fill: 'none', stroke: '#2563eb', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, waves);
    el('circle', { cx: 0, cy: 0, r: 22, fill: '#1f2937', stroke: '#0b1220', 'stroke-width': 1.5 }, g);
    el('circle', { cx: 0, cy: 0, r: 6, fill: '#0b1220', 'pointer-events': 'none' }, g);
    el('text', { x: -13, y: -8, 'font-size': 12, 'font-weight': 700, fill: '#e5e7eb', 'pointer-events': 'none' }, g, '+');
    el('text', { x: -8, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, '+');
    el('text', { x: 8, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, '−');
    el('text', { x: 0, y: -30, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, `${c.id} · Buzzer (${c.kind === 'active' ? 'aktiv' : 'passiv'})`);
    buzzEls.set(c.id, { waves });
  } else if (c.type === 'pot') {
    for (const x of [-16, 0, 16]) el('line', { x1: x, y1: 20, x2: x, y2: 40, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('rect', { x: -28, y: -28, width: 56, height: 50, rx: 6, fill: '#2b5fb3', stroke: '#173a73', 'stroke-width': 1.5 }, g);
    el('circle', { cx: 0, cy: -4, r: 21, fill: '#e9edf3', stroke: '#9aa5b4', 'stroke-width': 1.5 }, g);
    const knob = el('g', { 'data-knob': c.id }, g);
    el('circle', { cx: 0, cy: -4, r: 15, fill: '#cfd6e0', stroke: '#7a8392', 'stroke-width': 1.5 }, knob);
    const mark = el('line', { x1: 0, y1: -4, x2: 0, y2: -16, stroke: '#1f2937', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, knob);
    el('text', { x: -16, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, '1');
    el('text', { x: 0, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, 'W');
    el('text', { x: 16, y: 58, 'text-anchor': 'middle', 'font-size': 10, fill: '#64707f', 'pointer-events': 'none' }, g, '2');
    const label = el('text', { x: 0, y: -36, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, '');
    const title = el('title', {}, g);
    potEls.set(c.id, { mark, label, title });
    applyPotVisual(c);
  } else if (c.type === 'neopixel') {
    const n = c.n || 8, pitch = neoPitch(n), W = neoWidth(c);
    for (const x of [-16, 0, 16]) el('line', { x1: x, y1: 18, x2: x, y2: 46, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('rect', { x: -28, y: -20, width: W, height: 40, rx: 5, fill: '#1f2937', stroke: '#0b1220', 'stroke-width': 1.5, 'pointer-events': 'none' }, g);
    el('rect', { x: -28, y: -20, width: 56, height: 40, rx: 5, fill: '#2b3647', 'pointer-events': 'none' }, g);
    [[-16, '5V'], [0, 'DIN'], [16, 'GND']].forEach(([x, t]) => el('text', { x, y: 60, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#64707f', 'pointer-events': 'none' }, g, t));
    const px = [];
    for (let i = 0; i < n; i++) {
      const cx = 28 + pitch * (i + 0.5), s = pitch - 6;
      el('rect', { x: cx - s / 2, y: -s / 2 - 2, width: s, height: s, rx: 3, fill: '#e5e7eb', stroke: '#9aa3ad', 'pointer-events': 'none' }, g);
      const glow = el('circle', { cx, cy: -2, r: pitch * 0.85, fill: '#fff', opacity: 0, 'pointer-events': 'none' }, g);
      const dot = el('circle', { cx, cy: -2, r: s / 2 - 2.5, fill: '#3a4150', 'pointer-events': 'none' }, g);
      px.push({ glow, dot });
    }
    el('text', { x: -28, y: -28, 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, `${c.id} · NeoPixel (${n} LED${n > 1 ? 's' : ''})`);
    neoEls.set(c.id, { px });
  } else if (c.type === 'servo') {
    [-16, 0, 16].forEach((x, i) => el('line', { x1: x, y1: 22, x2: x, y2: 46, stroke: ['#7b4a1e', '#d9363e', '#f08c00'][i], 'stroke-width': 3, 'stroke-linecap': 'round' }, g));
    el('rect', { x: -28, y: -26, width: 84, height: 48, rx: 4, fill: '#2f6fd6', stroke: '#173a73', 'stroke-width': 1.5, 'pointer-events': 'none' }, g);
    el('rect', { x: 56, y: -12, width: 8, height: 24, rx: 2, fill: '#2f6fd6', stroke: '#173a73', 'pointer-events': 'none' }, g);
    [[-16, 'GND'], [0, '5V'], [16, 'SIG']].forEach(([x, t]) => el('text', { x, y: 60, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#64707f', 'pointer-events': 'none' }, g, t));
    const arm = el('g', { 'pointer-events': 'none' }, g);
    el('rect', { x: 0, y: -7, width: 44, height: 10, rx: 5, fill: '#f1f5f9', stroke: '#64748b', 'stroke-width': 1.2 }, arm);
    el('circle', { cx: 38, cy: -2, r: 10, fill: '#f1f5f9', stroke: '#64748b', 'stroke-width': 1.5 }, g);
    el('circle', { cx: 38, cy: -2, r: 3, fill: '#64748b', 'pointer-events': 'none' }, g);
    const label = el('text', { x: -28, y: -34, 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, '');
    servoEls.set(c.id, { arm, label, id: c.id });
    setServoVisual(c.id, servoAngle.has(c.id) ? servoAngle.get(c.id).cur : 90);
  } else if (c.type === 'i2cmod') {
    const chip = CHIPS[c.chip] || CHIPS.bh1750, pins = pinOrder(c.chip), disp = chip.display;
    const px = (i) => (i - (pins.length - 1) / 2) * 16;
    if (chip.rows) {   // Platine mit zwei Stiftreihen (DRV8833)
      const w = chip.rows[0].length * 16 + 8;
      el('rect', { x: -w / 2, y: -26, width: w, height: 60, rx: 4, fill: chip.color, stroke: '#7f1d1d', 'stroke-width': 1.5, 'pointer-events': 'none' }, g);
      chip.rows.forEach((row, r) => row.forEach((t, i) => {
        const x = (i - (row.length - 1) / 2) * 16;
        el('line', { x1: x, y1: r === 0 ? -34 : 34, x2: x, y2: r === 0 ? -26 : 46, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round', 'pointer-events': 'none' }, g);
        el('text', { x, y: r === 0 ? -15 : 27, 'text-anchor': 'middle', 'font-size': 6, 'font-weight': 600, fill: '#fee2e2', 'pointer-events': 'none' }, g, (chip.pinLabels && chip.pinLabels[t]) || t);
      }));
      el('rect', { x: -16, y: -8, width: 32, height: 22, rx: 2, fill: '#1f2937', 'pointer-events': 'none' }, g);
      el('text', { x: 0, y: 7, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#e5e7eb', 'pointer-events': 'none' }, g, chip.name);
      el('text', { x: -w / 2, y: -46, 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, `${c.id} · ${chip.name}`);
      const rec3 = { readout: el('text', { x: 0, y: 0, opacity: 0 }, g, ''), title: el('title', {}, g) };
      i2cEls.set(c.id, rec3);
    } else {
    for (let i = 0; i < pins.length; i++) el('line', { x1: px(i), y1: 14, x2: px(i), y2: 46, stroke: '#9aa3ad', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    pins.forEach((t, i) => el('text', { x: px(i), y: 60, 'text-anchor': 'middle', 'font-size': pins.length > 8 ? 6.5 : 8, fill: '#64707f', 'pointer-events': 'none' }, g, (chip.pinLabels && chip.pinLabels[t]) || t));
    el('text', { x: disp ? -dispBodyW(disp) / 2 : -44, y: disp ? 16 - dispBodyH(disp) - 6 : -38, 'font-size': 11, 'font-weight': 600, fill: '#334155', 'pointer-events': 'none' }, g, `${c.id} · ${chip.name}${chip.addrs.length ? ` (${hex(c.addr || chip.addr)})` : ''}`);
    const rec2 = {};
    if (disp) {
      const bh = dispBodyH(disp), bw = dispBodyW(disp), top = 16 - bh, sz = dispSize(disp), lcd = disp.kind === 'lcd';
      el('rect', { x: -bw / 2, y: top, width: bw, height: bh, rx: 6, fill: lcd ? '#1e4d2b' : '#1e3a5f', stroke: '#0b1b33', 'stroke-width': 1.5, 'pointer-events': 'none' }, g);
      el('rect', { x: -bw / 2 + 4, y: top + 8, width: bw - 8, height: sz.h + 16, rx: 3, fill: lcd ? '#10241a' : '#05080d', 'pointer-events': 'none' }, g);
      const fo = el('foreignObject', { x: -sz.w / 2, y: top + 16, width: sz.w, height: sz.h, 'pointer-events': 'none' }, g);
      const cv = document.createElement('canvas');
      cv.width = lcd ? sz.w * 2 : 128; cv.height = lcd ? sz.h * 2 : disp.h;
      cv.style.cssText = `width:${sz.w}px;height:${sz.h}px;display:block;${lcd ? '' : 'image-rendering:pixelated;'}pointer-events:none`;
      fo.appendChild(cv);
      rec2.canvas = cv; rec2.ctx = cv.getContext('2d'); rec2.h = disp.h; rec2.disp = disp; rec2.ver = -1; rec2.powered = false;
    } else {
      const hw = chip.look === 'ultrasonic' ? 58 : chip.look === 'stepper' ? Math.max(46, pins.length * 8 + 4) : Math.max(44, pins.length * 8 + 4);
      el('rect', { x: -hw, y: -30, width: hw * 2, height: 46, rx: 5, fill: chip.color, stroke: '#2e1065', 'stroke-width': 1.5, 'pointer-events': 'none' }, g);
      if (chip.look !== 'ultrasonic' && chip.look !== 'stepper') el('rect', { x: -hw + 10, y: -22, width: 28, height: 20, rx: 2, fill: '#1f2937', 'pointer-events': 'none' }, g);
      if (chip.look !== 'ultrasonic' && chip.look !== 'stepper') el('text', { x: hw - 30, y: -9, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: '#f5f3ff', 'pointer-events': 'none' }, g, chip.name);
      if (chip.look === 'stepper') {          // Motor: Gehäuse mit Achse, die sich dreht
        el('circle', { cx: 0, cy: -14, r: 30, fill: '#cbd5e1', stroke: '#475569', 'stroke-width': 2, 'pointer-events': 'none' }, g);
        el('circle', { cx: 0, cy: -14, r: 22, fill: '#e2e8f0', stroke: '#94a3b8', 'pointer-events': 'none' }, g);
        rec2.arm = el('g', { 'pointer-events': 'none' }, g);
        el('rect', { x: -3, y: -33, width: 6, height: 19, rx: 3, fill: '#dc2626' }, rec2.arm);
        el('circle', { cx: 0, cy: -14, r: 5, fill: '#475569', 'pointer-events': 'none' }, g);
      }
      if (chip.look === 'ultrasonic') for (const x of [-30, 30]) {      // zwei Ultraschallwandler
        el('circle', { cx: x, cy: -8, r: 17, fill: '#cbd5e1', stroke: '#475569', 'stroke-width': 2, 'pointer-events': 'none' }, g);
        el('circle', { cx: x, cy: -8, r: 11, fill: '#1f2937', 'pointer-events': 'none' }, g);
        el('circle', { cx: x, cy: -8, r: 5, fill: '#64748b', 'pointer-events': 'none' }, g);
      }
      rec2.readout = el('text', { x: 0, y: chip.look === 'stepper' ? 12 : 9, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#ede9fe', 'pointer-events': 'none' }, g, '');
      rec2.title = el('title', {}, g);
    }
    i2cEls.set(c.id, rec2);
    }
    if (!disp) applyI2cReadout(c);
  } else if (c.type === 'breadboard') {
    drawBreadboard(c, g);
  }
  if (c.rot) for (const t of g.querySelectorAll('text')) t.setAttribute('transform', `rotate(${-c.rot} ${t.getAttribute('x')} ${t.getAttribute('y')})`);
  compEls.set(c.id, rec);
}
function applyI2cReadout(c) {
  const e = i2cEls.get(c.id), chip = CHIPS[c.chip];
  if (!e || !chip || !e.readout) return;
  const vals = c.vals || defaultValues(c.chip);
  const all = chip.params.map((p, k) => fmtValue(p, vals[k] ?? p.def));
  e.readout.textContent = all[0] ?? (chip.addrs.length ? hex(c.addr || chip.addr) : chip.live ? '0° · 0 Schritte' : '');
  e.title.textContent = chip.params.map((p, k) => `${p.label}: ${all[k]}`).join('\n');
}
function setServoVisual(id, deg) {
  const e = servoEls.get(id);
  if (!e) return;
  e.arm.setAttribute('transform', `rotate(${deg.toFixed(1)} 38 -2)`);   // 0° = Horn zeigt nach links, 90° = oben, 180° = rechts
  e.label.textContent = `${id} · Servo · ${Math.round(deg)}°`;
}
const POT_SWEEP = 270; // Drehwinkel des Potentiometers in Grad (Stellung 0 = links unten, 1 = rechts unten)
function applyPotVisual(c) {
  const p = potEls.get(c.id);
  if (!p) return;
  p.mark.setAttribute('transform', `rotate(${(c.pos ?? 500) / 1000 * POT_SWEEP - POT_SWEEP / 2} 0 -4)`);
  p.label.textContent = `${c.id} · ${Math.round((c.pos ?? 500) / 10)} %`;
  p.title.textContent = `${c.id}: ${fmtR(c.value || 10000)}, Stellung ${Math.round((c.pos ?? 500) / 10)} %`;
}

function drawWires() {
  gWires.replaceChildren();
  wireEls = [];
  state.wires.forEach((w, i) => {
    const pa = termPos(w.a), pb = termPos(w.b);
    if (!pa || !pb) { wireEls.push(null); return; }
    const d = wirePath(pa, pb);
    const g = el('g', { 'data-wire': i }, gWires);
    el('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 16, 'stroke-linecap': 'round' }, g);
    const vis = el('path', { d, fill: 'none', stroke: w.c, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.95, 'pointer-events': 'none' }, g);
    wireEls.push(vis);
  });
  applySelection();
  updateTermUse();
}
function updateTermUse() {   // Anschlüsse mit Draht brauchen keinen sichtbaren Punkt mehr
  const used = new Set();
  for (const w of state.wires) { used.add(w.a); used.add(w.b); }
  for (const k of plugMap().keys()) used.add(k);   // Anschlüsse, die im Steckbrett stecken
  for (const [k, g] of termEls) g.classList.toggle('used', used.has(k));
}

function drawTerms() {
  gTerms.replaceChildren();
  gHoles.replaceChildren();
  termEls = new Map();
  const add = (key, board) => {
    const p = termPos(key);
    const g = el('g', { class: 'term', 'data-term': key }, gTerms);
    el('circle', { cx: p.x, cy: p.y, r: 11, fill: 'transparent' }, g);
    const vis = el('circle', { class: 'vis', cx: p.x, cy: p.y, r: 5.5, fill: board ? '#d4a017' : '#fff', stroke: board ? '#7a5a06' : '#475569', 'stroke-width': 2 }, g);
    termEls.set(key, g);
  };
  const addHole = (key) => {   // Steckbrett-Löcher: kleine Trefferfläche, unter den Bauteilen
    const p = termPos(key);
    const g = el('g', { class: 'term hole', 'data-term': key }, gHoles);
    el('circle', { cx: p.x, cy: p.y, r: 7, fill: 'transparent' }, g);
    el('circle', { class: 'vis', cx: p.x, cy: p.y, r: 4, fill: 'rgba(37,99,235,.12)', stroke: '#2563eb', 'stroke-width': 0 }, g);
    termEls.set(key, g);
  };
  for (const k of Object.keys(L)) add(k, true);
  for (const c of state.comps) for (const t of termsOf(c)) (c.type === 'breadboard' ? addHole : (k) => add(k, false))(c.id + ':' + t);
  updateTermUse();
}
function moveTerms(c) {
  for (const t of termsOf(c)) {
    const g = termEls.get(c.id + ':' + t), p = termPos(c.id + ':' + t);
    if (g) for (const ci of g.querySelectorAll('circle')) { ci.setAttribute('cx', p.x); ci.setAttribute('cy', p.y); }
  }
}

/* ---------------------------------------------------------- Steckbrett */
// Lochposition (Zeichenfläche) -> Lochschlüssel 'BB1:a5'
function holePosMap() {
  const m = new Map();
  for (const bb of state.comps) {
    if (bb.type !== 'breadboard') continue;
    for (const id of BB_HOLE_IDS) m.set(posKey(bb.x + BB_HOLES[id].x, bb.y + BB_HOLES[id].y), bb.id + ':' + id);
  }
  return m;
}
// Bauteil-Anschluss -> Loch, wenn der Anschluss genau in einem Loch steckt
function plugMap() {
  const m = new Map(), hp = holePosMap();
  if (!hp.size) return m;
  for (const c of state.comps) {
    if (c.type === 'breadboard') continue;
    for (const t of termsOf(c)) {
      const p = termPos(c.id + ':' + t), h = p && hp.get(posKey(p.x, p.y));
      if (h) m.set(c.id + ':' + t, h);
    }
  }
  return m;
}
// Rastet ein Bauteil, das an (x, y) losgelassen wird, in ein Steckbrett ein? -> {x, y, holes} oder null
function trySnap(comp, x, y) {
  const def = DEFS[comp.type];
  if (comp.type === 'breadboard') return null;
  const tt = termsOf(comp).map((t) => termOffset(comp, t));
  const taken = new Set();
  for (const [k, h] of plugMap()) if (!k.startsWith(comp.id + ':')) taken.add(h);
  let best = null;
  for (const bb of state.comps) {
    if (bb.type !== 'breadboard') continue;
    for (let a = 0; a < tt.length; a++) {            // jeder Anschluss darf der "Ankerstift" sein
      const lx = x + tt[a].x - bb.x, ly = y + tt[a].y - bb.y;
      const h0 = nearestHole(lx, ly, 12);
      if (!h0) continue;
      const dx = BB_HOLES[h0].x - lx, dy = BB_HOLES[h0].y - ly;
      const holes = [];
      let ok = true;
      for (let i = 0; i < tt.length && ok; i++) {
        const h = nearestHole(x + dx + tt[i].x - bb.x, y + dy + tt[i].y - bb.y, 1.5);
        if (!h || holes.includes(h) || taken.has(bb.id + ':' + h)) ok = false; else holes.push(h);
      }
      const d = Math.hypot(dx, dy);
      if (ok && (!best || d < best.d)) best = { x: x + dx, y: y + dy, d, holes: holes.map((h) => bb.id + ':' + h) };
    }
  }
  return best;
}
function drawBreadboard(c, g) {
  const ne = (tag, attrs, parent = g, text = null) => el(tag, { 'pointer-events': 'none', ...attrs }, parent, text);
  ne('rect', { x: -BB_PAD, y: -BB_PAD, width: BB_W + 2 * BB_PAD, height: BB_H + 2 * BB_PAD, rx: 8, fill: '#efe9dc', stroke: '#bdb39a', 'stroke-width': 1.5 });
  ne('rect', { x: -BB_PAD + 8, y: 126, width: BB_W + 2 * BB_PAD - 16, height: 20, rx: 3, fill: '#ddd5c2' });
  for (const [y, col] of [[-9, '#d9363e'], [25, '#1c7ed6'], [263, '#d9363e'], [297, '#1c7ed6']]) ne('line', { x1: -6, y1: y, x2: BB_W + 6, y2: y, stroke: col, 'stroke-width': 1.6, opacity: 0.8 });
  for (const [y, t, col] of [[BB_ROW_Y.tp, '+', '#d9363e'], [BB_ROW_Y.tm, '−', '#1c7ed6'], [BB_ROW_Y.bp, '+', '#d9363e'], [BB_ROW_Y.bm, '−', '#1c7ed6']]) ne('text', { x: -14, y: y + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: col }, g, t);
  for (const r of [...BB_ROWS_TOP, ...BB_ROWS_BOTTOM]) ne('text', { x: -14, y: BB_ROW_Y[r] + 3, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#8a8168' }, g, r);
  for (let col = 1; col <= BB_COLS; col++) if (col === 1 || col % 5 === 0) for (const y of [36, 252]) ne('text', { x: (col - 1) * BB_PITCH, y: y + 3, 'text-anchor': 'middle', 'font-size': 8.5, fill: '#8a8168' }, g, String(col));
  let d = '';
  for (const id of BB_HOLE_IDS) { const h = BB_HOLES[id]; d += `M${h.x - 3} ${h.y - 3}h6v6h-6z`; }
  ne('path', { d, fill: '#4a4d55' });
  if (c.split) for (const y of [0, 16, 272, 288]) ne('line', { x1: (BB_SPLIT_AFTER - 0.5) * BB_PITCH, y1: y - 9, x2: (BB_SPLIT_AFTER - 0.5) * BB_PITCH, y2: y + 9, stroke: '#c0392b', 'stroke-width': 2, 'stroke-dasharray': '3 2' });
  ne('text', { x: -BB_PAD, y: -BB_PAD - 6, 'font-size': 11, 'font-weight': 600, fill: '#334155' }, g, `${c.id} · Steckbrett${c.split ? ' (Schienen getrennt)' : ''}`);
}

function render() {
  i2cEls = new Map(); ledEls = new Map(); btnEls = new Map(); potEls = new Map(); neoEls = new Map(); servoEls = new Map(); buzzEls = new Map(); motorEls = new Map(); compEls = new Map(); obLed = null;
  L = pinLayout(board());
  drawBoard();
  gBB.replaceChildren();
  gComps.replaceChildren();
  state.comps.forEach(drawComp);
  drawWires();
  drawTerms();
  applySelection();
  renderProps();
  lastKey = '';
}

/* -------------------------------------------------------------- Auswahl */
function select(sel) { state.sel = sel; applySelection(); renderProps(); }
function applySelection() {
  for (const [id, r] of compEls) r.sel.setAttribute('visibility', state.sel && state.sel.kind === 'comp' && state.sel.id === id ? 'visible' : 'hidden');
  wireEls.forEach((v, i) => { if (v) { const s = state.sel && state.sel.kind === 'wire' && state.sel.i === i; v.setAttribute('stroke-width', s ? 7 : 4); v.setAttribute('opacity', s ? 1 : 0.95); } });
}
function renderProps() {
  const box = $('props');
  box.replaceChildren();
  const panel = $('sensorPanel');
  panel.replaceChildren(); panel.style.display = 'none';
  const s = state.sel;
  if (!s) { const h = document.createElement('span'); h.className = 'hintTxt'; h.textContent = 'Bauteil oder Draht anklicken, um Eigenschaften zu ändern.'; box.appendChild(h); return; }
  const mk = (tag, props = {}, parent = box, text) => { const e = document.createElement(tag); Object.assign(e, props); if (text) e.textContent = text; parent.appendChild(e); return e; };
  if (s.kind === 'comp') {
    const c = state.comps.find((c) => c.id === s.id);
    if (!c) return;
    mk('span', { className: 'lbl' }, box, `${c.id}: `);
    if (c.type === 'resistor') {
      const sel = mk('select', {}, box);
      const vals = R_VALUES.includes(c.value) ? R_VALUES : [...R_VALUES, c.value].sort((a, b) => a - b);
      for (const v of vals) mk('option', { value: v, selected: v === c.value }, sel, fmtR(v));
      sel.onchange = () => { c.value = +sel.value; render(); netChanged(); };
    } else if (c.type === 'button' || c.type === 'arcade') {
      if (c.type === 'arcade') {
        const sel = mk('select', {}, box);
        for (const [k, v] of Object.entries(ARCADE_COLORS)) mk('option', { value: k, selected: k === (c.color || 'red') }, sel, v.name);
        sel.onchange = () => { c.color = sel.value; render(); netChanged(); };
      }
      const lab = mk('label', { className: 'lbl' }, box);
      const cb = mk('input', { type: 'checkbox', checked: !!(held.get(c.id) && held.get(c.id).latched) }, lab);
      lab.append(' festhalten');
      cb.onchange = () => { const h = held.get(c.id) || { down: false, latched: false }; held.set(c.id, h); h.latched = cb.checked; applyButtonVisual(c.id); syncButtons(); };
    } else if (c.type === 'pot') {
      const sel = mk('select', {}, box);
      const vals = POT_VALUES.includes(c.value) ? POT_VALUES : [...POT_VALUES, c.value].sort((a, b) => a - b);
      for (const v of vals) mk('option', { value: v, selected: v === (c.value || 10000) }, sel, fmtR(v));
      sel.onchange = () => { c.value = +sel.value; applyPotVisual(c); netChanged(); };
      const rng = mk('input', { type: 'range', min: 0, max: 1000, step: 5, value: c.pos ?? 500, title: 'Stellung' }, box);
      rng.oninput = () => { c.pos = +rng.value; applyPotVisual(c); syncPots(); scheduleSave(); };
    } else if (c.type === 'i2cmod') {
      const chip = CHIPS[c.chip] || CHIPS.bh1750;
      const cs = mk('select', { title: 'Baustein' }, box);
      for (const [k, v] of Object.entries(CHIPS)) mk('option', { value: k, selected: k === c.chip }, cs, v.name);
      cs.onchange = () => { c.chip = cs.value; c.addr = CHIPS[c.chip].addr; c.vals = defaultValues(c.chip); render(); netChanged(); };
      if (chip.addrs.length > 1) {
        const as = mk('select', { title: 'I²C-Adresse' }, box);
        for (const a of chip.addrs) mk('option', { value: a, selected: a === (c.addr || chip.addr) }, as, hex(a));
        as.onchange = () => { c.addr = +as.value; render(); netChanged(); };
      }
      if (chip.params.length) {            // Messwert-Regler in einer schwebenden Karte (die Leiste bleibt dadurch immer gleich hoch)
        panel.style.display = 'block';
        mk('h4', {}, panel, `${c.id} · ${chip.name}: Messwerte einstellen`);
        chip.params.forEach((p, k) => {
          const vals = c.vals || (c.vals = defaultValues(c.chip));
          const row = mk('div', { className: 'row' }, panel);
          mk('span', { title: p.label }, row, p.short || p.label);
          const rng = mk('input', { type: 'range', min: 0, max: 1000, step: 1, value: valueToPos(p, vals[k] ?? p.def), 'aria-label': p.label }, row);
          const out = mk('span', { className: 'v' }, row, fmtValue(p, vals[k] ?? p.def));
          rng.oninput = () => { vals[k] = posToValue(p, +rng.value); out.textContent = fmtValue(p, vals[k]); applyI2cReadout(c); syncSens(); scheduleSave(); };
        });
      }
    } else if (c.type === 'breadboard') {
      const lab = mk('label', { className: 'lbl' }, box);
      const cb = mk('input', { type: 'checkbox', checked: !!c.split }, lab);
      lab.append(' Schienen in der Mitte getrennt');
      cb.onchange = () => { c.split = cb.checked; render(); netChanged(); };
    } else if (c.type === 'buzzer') {
      const sel = mk('select', {}, box);
      for (const [k, t] of [['passive', 'passiv (Ton per PWM)'], ['active', 'aktiv (Gleichspannung)']]) mk('option', { value: k, selected: k === (c.kind || 'passive') }, sel, t);
      sel.onchange = () => { c.kind = sel.value; render(); netChanged(); };
    } else if (c.type === 'neopixel') {
      const sel = mk('select', {}, box);
      for (const v of NEO_COUNTS) mk('option', { value: v, selected: v === (c.n || 8) }, sel, v === 1 ? '1 LED' : v + ' LEDs');
      sel.onchange = () => { c.n = +sel.value; c.x = Math.max(20, Math.min(maxX(c), c.x)); render(); netChanged(); };
    } else if (c.type === 'led') {
      const sel = mk('select', {}, box);
      for (const [k, v] of Object.entries(LED_COLORS)) mk('option', { value: k, selected: k === (c.color || 'red') }, sel, v.name);
      sel.onchange = () => { c.color = sel.value; render(); netChanged(); };
    }
  } else mk('span', { className: 'lbl' }, box, 'Draht: ');
  if (s.kind === 'comp') {
    const c = state.comps.find((x) => x.id === s.id);
    if (c && c.type !== 'breadboard' && !state.locked) { const rb = mk('button', { title: 'Bauteil um 90° drehen (Taste R)' }, box, '⟳ Drehen'); rb.onclick = rotateSel; }
  }
  if (!state.locked) { const del = mk('button', {}, box, 'Löschen'); del.onclick = deleteSel; }
}
function rotateSel() {
  if (state.locked) return;
  const s = state.sel;
  const c = s && s.kind === 'comp' && state.comps.find((x) => x.id === s.id);
  if (!c || c.type === 'breadboard') return;
  const first = termsOf(c)[0];
  const before = termPos(c.id + ':' + first);
  c.rot = ((c.rot || 0) + 90) % 360;
  const after = termPos(c.id + ':' + first);
  c.x += before.x - after.x; c.y += before.y - after.y;     // gedreht wird um den ersten Anschluss: steckt er im Loch, bleibt er dort
  render(); netChanged();
}
function deleteSel() {
  const s = state.sel;
  if (!s || state.locked) return;
  if (s.kind === 'comp') {
    state.comps = state.comps.filter((c) => c.id !== s.id);
    state.wires = state.wires.filter((w) => !w.a.startsWith(s.id + ':') && !w.b.startsWith(s.id + ':'));
  } else state.wires.splice(s.i, 1);
  state.sel = null;
  render(); netChanged();
}

/* --------------------------------------------------- Netzliste / Solver */
let compiled = null, netVerLocal = 0, lastKey = '';
const lern = { nr: 0, ende: null, fehler: '', res: null, verlauf: new LedVerlauf(), meldT: null };   // Lernmodus: Lauf und LED-Verlauf
const shared = (() => { try { return createShared(); } catch (e) { return null; } })();
const int = shared ? new Int32Array(shared.sab) : null;

function buildNet() {
  const comps = [];
  let slot = 0, potSlot = 0, sensSlot = 0, dispSlot = 0;
  for (const c of state.comps) {
    const t = termsOf(c).map((k) => c.id + ':' + k);
    if (c.type === 'resistor') comps.push({ id: c.id, type: 'resistor', t, value: c.value || 220 });
    else if (c.type === 'led') comps.push({ id: c.id, type: 'led', t, color: c.color || 'red' });
    else if (c.type === 'button' || c.type === 'arcade') comps.push({ id: c.id, type: c.type, t, slot: slot++ });
    else if (c.type === 'dcmotor') comps.push({ id: c.id, type: 'dcmotor', t });
    else if (c.type === 'buzzer') comps.push({ id: c.id, type: 'buzzer', t, kind: c.kind || 'passive' });
    else if (c.type === 'servo') comps.push({ id: c.id, type: 'servo', t });
    else if (c.type === 'i2cmod' && CHIPS[c.chip].kind === 'pins') comps.push({ id: c.id, type: 'pinmod', t, chip: c.chip, slot: sensSlot++, vmin: CHIPS[c.chip].vmin, outs: CHIPS[c.chip].outs });
    else if (c.type === 'i2cmod') comps.push({ id: c.id, type: 'i2cmod', t, chip: c.chip, addr: c.addr || CHIPS[c.chip].addr, devs: CHIPS[c.chip].devices, slot: sensSlot++, dslot: CHIPS[c.chip].display ? Math.min(1, dispSlot++) : 0 });
    else if (c.type === 'breadboard') comps.push({ id: c.id, type: 'breadboard', t, groups: bbGroups(!!c.split).map((g) => g.map((h) => c.id + ':' + h)) });
    else if (c.type === 'neopixel') comps.push({ id: c.id, type: 'neopixel', t, n: c.n || 8 });
    else if (c.type === 'pot') comps.push({ id: c.id, type: 'pot', t, value: c.value || 10000, slot: potSlot++ });
  }
  const wires = state.wires.map((w) => [w.a, w.b]);
  for (const [k, h] of plugMap()) wires.push([k, h]);   // Bauteile, die im Steckbrett stecken
  const ob = board().onboardLed;
  if (ob) {
    comps.push({ id: 'OBR', type: 'resistor', t: ['OBR:1', 'OBR:2'], value: ob.resistor, internal: true });
    const gnd = [...board().left, ...board().right].find((p) => p.kind === 'gnd');
    if (ob.activeLow) {   // LED zwischen 3V3 und GPIO: leuchtet bei LOW
      const v33 = [...board().left, ...board().right].find((p) => p.kind === '3v3');
      comps.push({ id: 'OB', type: 'led', t: ['OB:A', 'OB:K'], color: ob.color, vf: ob.vf, iref: ob.iref, internal: true });
      wires.push(['B:' + v33.id, 'OB:A'], ['OB:K', 'OBR:1'], ['OBR:2', 'B:GPIO' + ob.gpio]);
    } else {
      comps.push({ id: 'OB', type: 'led', t: ['OBR:2', 'OB:K'], color: ob.color, vf: ob.vf, iref: ob.iref, internal: true });
      wires.push(['B:GPIO' + ob.gpio, 'OBR:1'], ['OB:K', 'B:' + gnd.id]);
    }
  }
  return { boardPins: pinKinds(board()), components: comps, wires };
}
const held = new Map(); // Taster-ID -> {down, latched}
function syncButtons() {
  if (!int) return;
  let slot = 0;
  const on = new Set();
  for (const c of state.comps) if (c.type === 'button' || c.type === 'arcade') { const h = held.get(c.id); if (h && (h.down || h.latched)) on.add(slot); slot++; }
  for (let s = 0; s < 16; s++) setButton(shared, s, on.has(s));
}
function syncSens() {   // Messwerte der I²C-Module in den geteilten Speicher
  if (!int) return;
  let slot = 0;
  for (const c of state.comps) {
    if (c.type !== 'i2cmod' || slot >= 16) continue;
    (c.vals || defaultValues(c.chip)).forEach((v, k) => setSens(shared, slot, k, v));
    slot++;
  }
}
function syncPots() {
  if (!int) return;
  let slot = 0;
  for (const c of state.comps) if (c.type === 'pot' && slot < 16) setPot(shared, slot++, c.pos ?? 500);
}
function netChanged() {
  const net = buildNet();
  compiled = compile(net);
  if (shared) { writeNetlist(shared, net); syncButtons(); syncPots(); syncSens(); }
  netVerLocal++;
  lastKey = '';
  scheduleSave();
}

/* ------------------------------------------------------- Interaktion */
let drag = null, wiring = null, knobDrag = null;

/* ------------------------------------------------------------------ Zoom */
const wrap = $('canvasWrap');
let zoom = 1;
if (!LERN) try { zoom = Math.max(0.5, Math.min(3, +localStorage.getItem('boardlab.zoom') || 1)); } catch (e) { /* ignorieren */ }
function setZoom(z, cx = null, cy = null) {   // (cx, cy): Bildschirmpunkt, der beim Zoomen an seiner Stelle bleibt
  z = Math.max(0.5, Math.min(3, z));
  const wr = wrap.getBoundingClientRect(), r0 = svg.getBoundingClientRect();
  const ax = cx ?? wr.left + wr.width / 2, ay = cy ?? wr.top + wr.height / 2;
  const fx = (ax - r0.left) / r0.width, fy = (ay - r0.top) / r0.height;
  zoom = z;
  svg.style.width = (z * 100) + '%';
  const r1 = svg.getBoundingClientRect();
  wrap.scrollLeft += r1.left + fx * r1.width - ax;
  wrap.scrollTop += r1.top + fy * r1.height - ay;
  $('zVal').textContent = Math.round(z * 100) + ' %';
  if (!LERN) try { localStorage.setItem('boardlab.zoom', String(z)); } catch (e) { /* ignorieren */ }
}
// Lernmodus: Ansicht auf Board und Bauteile einpassen statt auf die ganze (meist leere) Zeichenfläche.
// Bereich: alles Gezeichnete, mindestens aber das Board plus Platz rechts daneben für neue Bauteile.
let lernEingepasst = true;   // false, sobald selbst gezoomt wurde – dann passt eine Größenänderung nicht neu ein
function lernEinpassen() {
  const ww = wrap.clientWidth, wh = wrap.clientHeight;
  if (!ww || !wh) return;
  let box = null;
  for (const g of [gBoard, gBB, gComps, gWires]) {
    const b = g.getBBox();
    if (!b.width && !b.height) continue;
    box = box ? { x1: Math.min(box.x1, b.x), y1: Math.min(box.y1, b.y), x2: Math.max(box.x2, b.x + b.width), y2: Math.max(box.y2, b.y + b.height) } : { x1: b.x, y1: b.y, x2: b.x + b.width, y2: b.y + b.height };
  }
  if (!box) return;
  box.x2 = Math.max(box.x2, box.x1 + 560);   // Platz für Widerstand und LED neben dem Board
  const pad = 12, bw = box.x2 - box.x1 + 2 * pad, bh = box.y2 - box.y1 + 2 * pad;
  const ppu1 = ww / CANVAS_W;                 // Pixel je Einheit bei Zoom 1 (SVG so breit wie der Bereich)
  setZoom(Math.min(ww / (bw * ppu1), wh / (bh * ppu1)));
  const ppu = svg.getBoundingClientRect().width / CANVAS_W;
  wrap.scrollLeft = Math.max(0, (box.x1 - pad) * ppu - Math.max(0, (ww - bw * ppu) / 2));
  wrap.scrollTop = Math.max(0, (box.y1 - pad) * ppu);
  lernEingepasst = true;
}
setZoom(zoom);
$('zIn').onclick = () => { lernEingepasst = false; setZoom(zoom * 1.25); };
$('zOut').onclick = () => { lernEingepasst = false; setZoom(zoom / 1.25); };
$('zFit').onclick = () => { if (LERN) { lernEinpassen(); return; } setZoom(1); wrap.scrollLeft = 0; wrap.scrollTop = 0; };
if (LERN) {
  $('zFit').title = 'Board und Bauteile einpassen';
  let rT = null;
  new ResizeObserver(() => { clearTimeout(rT); rT = setTimeout(() => { if (lernEingepasst) lernEinpassen(); }, 120); }).observe(wrap);
}
wrap.addEventListener('wheel', (e) => {   // Strg/⌘ + Mausrad und Trackpad-Spreizen (sendet ctrlKey)
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  lernEingepasst = false;
  setZoom(zoom * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
}, { passive: false });
const touches = new Map();      // Zwei-Finger-Geste (Zoom) auf dem Tablet
let pinchDist = 0, pan = null;  // pan: Verschieben der Ansicht durch Ziehen auf freier Fläche
svg.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); }, true);
const touchEnd = (e) => { touches.delete(e.pointerId); pinchDist = 0; pan = null; };
window.addEventListener('pointerup', touchEnd);
window.addEventListener('pointercancel', touchEnd);
function viewMove(e) {          // true, wenn die Bewegung von Zoom/Verschieben verbraucht wurde
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) {
    drag = null; wiring = null; knobDrag = null; pan = null;
    const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist) { lernEingepasst = false; setZoom(zoom * d / pinchDist, (a.x + b.x) / 2, (a.y + b.y) / 2); }
    pinchDist = d;
    return true;
  }
  if (pan) { wrap.scrollLeft = pan.sl - (e.clientX - pan.x); wrap.scrollTop = pan.st - (e.clientY - pan.y); return true; }
  return false;
}
svg.addEventListener('pointerdown', (e) => {
  if (e.button > 0 && e.pointerType === 'mouse') return;
  if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();   // sonst fängt ein Auswahlfeld Entf/R ab
  const t = e.target;
  const term = t.closest('[data-term]');
  if (term) { e.preventDefault(); if (!state.locked) startWire(term.dataset.term, e); return; }
  const knob = t.closest('[data-knob]');
  if (knob) {
    e.preventDefault();
    const comp = state.comps.find((x) => x.id === knob.dataset.knob);
    select({ kind: 'comp', id: comp.id });
    knobDrag = { comp, y0: e.clientY, x0: e.clientX, pos0: comp.pos ?? 500 };
    return;
  }
  const press = t.closest('[data-press]');
  if (press) { e.preventDefault(); pressButton(press.dataset.press, e); select({ kind: 'comp', id: press.dataset.press }); return; }
  const w = t.closest('[data-wire]');
  if (w) { e.preventDefault(); select({ kind: 'wire', i: +w.dataset.wire }); return; }
  const c = t.closest('[data-comp]');
  if (c) {
    e.preventDefault();
    const comp = state.comps.find((x) => x.id === c.dataset.comp);
    const p = toSvg(e);
    select({ kind: 'comp', id: comp.id });
    if (state.locked) return;
    drag = { comp, dx: comp.x - p.x, dy: comp.y - p.y, x0: comp.x, y0: comp.y, mates: [] };
    if (comp.type === 'breadboard') {   // eingesteckte Bauteile wandern mit
      const mates = new Set();
      for (const [k, h] of plugMap()) { const m = state.comps.find((x) => x.id === k.split(':')[0]); if (m && h.startsWith(comp.id + ':')) mates.add(m); }
      drag.mates = [...mates].map((m) => ({ m, x0: m.x, y0: m.y }));
    }
    return;
  }
  select(null);
  pan = { x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop };   // freie Fläche: Ansicht verschieben
});
window.addEventListener('pointermove', (e) => {
  if (viewMove(e)) return;
  if (palDrag) { palMove(e); return; }
  if (knobDrag) {   // nach rechts/oben ziehen = größer, 200 Pixel = voller Bereich
    const d = (e.clientX - knobDrag.x0) - (e.clientY - knobDrag.y0);
    knobDrag.comp.pos = Math.max(0, Math.min(1000, Math.round((knobDrag.pos0 + d * 5) / 5) * 5));
    applyPotVisual(knobDrag.comp); syncPots(); renderProps();
  } else if (drag) {
    const p = toSvg(e);
    const isBB = drag.comp.type === 'breadboard';
    let nx = Math.max(isBB ? 30 : 20, Math.min(maxX(drag.comp), Math.round(p.x + drag.dx)));
    let ny = Math.max(isBB ? 40 : 40, Math.min(isBB ? CANVAS_H - BB_H - BB_PAD : 570, Math.round(p.y + drag.dy)));
    const sn = isBB ? null : trySnap(drag.comp, nx, ny);   // rastet im Steckbrett ein, sobald ein Anschluss nahe genug an einem freien Loch ist
    if (sn) { nx = sn.x; ny = sn.y; }
    drag.comp.x = nx; drag.comp.y = ny;
    compEls.get(drag.comp.id).g.setAttribute('transform', compTransform(drag.comp));
    moveTerms(drag.comp);
    for (const mt of drag.mates) {
      mt.m.x = mt.x0 + (nx - drag.x0); mt.m.y = mt.y0 + (ny - drag.y0);
      compEls.get(mt.m.id).g.setAttribute('transform', compTransform(mt.m));
      moveTerms(mt.m);
    }
    drawWires();
  } else if (wiring) {
    const p = toSvg(e), a = termPos(wiring.from);
    wiring.path.setAttribute('d', wirePath(a, { x: p.x, y: p.y, dir: [0, 0] }));
    const under = termUnder(e);
    for (const [k, g] of termEls) g.querySelector('.vis').setAttribute('r', k === under && k !== wiring.from ? 8 : 5.5);
  }
});
function termUnder(e) {
  const n = document.elementFromPoint(e.clientX, e.clientY);
  const t = n && n.closest ? n.closest('[data-term]') : null;
  return t ? t.dataset.term : null;
}
function endPointer(e) {
  palDrop(e);
  if (drag) { drag = null; netChanged(); }   // Steckverbindungen neu bestimmen
  if (knobDrag) { knobDrag = null; scheduleSave(); }
  if (wiring) {
    const to = e.type === 'pointerup' ? termUnder(e) : null;
    const from = wiring.from;
    gTemp.replaceChildren();
    wiring = null;
    svg.classList.remove('wiring');
    for (const g of termEls.values()) g.querySelector('.vis').setAttribute('r', 5.5);
    if (to && to !== from && !state.wires.some((w) => (w.a === from && w.b === to) || (w.a === to && w.b === from))) {
      state.wires.push({ a: from, b: to, c: wireColor(from, to, state.wires.length) });
      select({ kind: 'wire', i: state.wires.length - 1 });
      drawWires(); netChanged();
    }
  }
  for (const [id, h] of held) if (h.down) { h.down = false; applyButtonVisual(id); }
  syncButtons();
}
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);
window.addEventListener('blur', () => endPointer({ type: 'blur' }));

function startWire(from, e) {
  const a = termPos(from), p = toSvg(e);
  const path = el('path', { d: wirePath(a, { x: p.x, y: p.y, dir: [0, 0] }), fill: 'none', stroke: '#2563eb', 'stroke-width': 3, 'stroke-dasharray': '6 5', 'stroke-linecap': 'round', 'pointer-events': 'none' }, gTemp);
  wiring = { from, path };
  svg.classList.add('wiring');
}
function pressButton(id, e) {
  const h = held.get(id) || { down: false, latched: false };
  held.set(id, h);
  if (e.shiftKey) h.latched = !h.latched; else h.down = true;
  applyButtonVisual(id);
  syncButtons();
  renderProps();
}
function applyButtonVisual(id) {
  const h = held.get(id), b = btnEls.get(id);
  if (!b) return;
  const on = h && (h.down || h.latched);
  b.cap.setAttribute('fill', on ? b.down : b.idle);
  b.cap.setAttribute('r', on ? b.r - 1.5 : b.r);
  b.cap.setAttribute('stroke', h && h.latched ? '#2563eb' : b.ring);
}

function addComp(type, at = null, preset = {}) {
  if (state.locked) return;
  const nums = state.comps.filter((c) => c.type === type).map((c) => +c.id.replace(/\D+/g, ''));
  let n = 1; while (nums.includes(n)) n++;
  const id = { led: 'D', resistor: 'R', button: 'S', pot: 'P', neopixel: 'N', servo: 'M', arcade: 'A', buzzer: 'BZ', dcmotor: 'MO', breadboard: 'BB', i2cmod: 'U' }[type] + n;
  let pos = at ? { x: Math.max(20, Math.min(maxXOf(type, 8), Math.round(at.x))), y: Math.max(40, Math.min(type === 'breadboard' ? CANVAS_H - BB_H - BB_PAD : 570, Math.round(at.y))) } : null;
  if (!pos && type === 'breadboard') pos = { x: maxXOf('breadboard'), y: 110 + 40 * state.comps.filter((c) => c.type === 'breadboard').length };
  outer: if (!pos) for (let x = 340; x < CANVAS_W - 80; x += 110) for (let y = 70; y < 540; y += 100) {
    if (!state.comps.some((c) => Math.abs(c.x - x) < 90 && Math.abs(c.y - y) < 80)) { pos = { x, y }; break outer; }
  }
  pos = pos || { x: 600, y: 80 };
  const c = { id, type, x: pos.x, y: pos.y };
  c.x = Math.min(c.x, maxXOf(type, 8));
  if (type === 'breadboard') c.split = false;
  if (type === 'i2cmod') { c.chip = preset.chip || 'bh1750'; c.addr = CHIPS[c.chip].addr; c.vals = defaultValues(c.chip); }
  else { const sn = trySnap(c, c.x, c.y); if (sn) { c.x = sn.x; c.y = sn.y; } }   // frei abgelegt nahe am Steckbrett: einrasten
  if (type === 'resistor') c.value = 220;
  if (type === 'led') c.color = 'red';
  if (type === 'pot') { c.value = 10000; c.pos = 500; }
  if (type === 'neopixel') c.n = 8;
  if (type === 'arcade') c.color = 'red';
  if (type === 'buzzer') c.kind = 'passive';
  state.comps.push(c);
  render(); select({ kind: 'comp', id }); netChanged();
}

/* ---------------------------------------------------- Bauteil-Leiste (links) */
// Gruppen der Bauteil-Leiste (neue Bauteile hier einsortieren)
const PALETTE = [
  { group: 'Grundbauteile', items: ['resistor', 'led', 'pot'] },
  { group: 'Eingabe', items: ['button', 'arcade'] },
  { group: 'Ausgabe', items: ['neopixel', 'servo', 'buzzer'] },
  { group: 'Sensoren (I²C)', items: ['i2c:bh1750', 'i2c:bme280', 'i2c:bmp280', 'i2c:ds3231', 'i2c:ds1307', 'i2c:mpu6050', 'i2c:gy261', 'i2c:as7262', 'i2c:ads1015', 'i2c:ina219'] },
  { group: 'Sensoren (Pins)', items: ['mod:hcsr04', 'mod:ky023', 'mod:gy61', 'mod:acs758_50b', 'mod:puls', 'mod:hx711', 'mod:tcs3200', 'mod:ds18b20', 'mod:ds18b20_bare'] },
  { group: 'Motoren', items: ['dcmotor', 'mod:drv8833', 'mod:uln2003', 'mod:stepdir'] },
  { group: 'Displays (I²C)', items: ['i2c:ssd1306', 'i2c:ssd1306_32', 'i2c:sh1106', 'i2c:lcd1602', 'i2c:lcd2004'] },
  { group: 'Verdrahtung', items: ['breadboard'] },
];
function paletteIcon(type, chip) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('width', 56); s.setAttribute('height', 40); s.setAttribute('viewBox', '0 0 56 40');
  const line = (x1, y1, x2, y2) => el('line', { x1, y1, x2, y2, stroke: '#9aa3ad', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, s);
  if (type === 'led') {
    line(23, 22, 23, 36); line(33, 22, 33, 36);
    el('path', { d: 'M17 24 V13 A11 11 0 0 1 39 13 V24 Z', fill: '#e5484d', stroke: '#7f1d1d', 'stroke-width': 1.5 }, s);
    el('rect', { x: 15, y: 23, width: 26, height: 3, rx: 1, fill: '#bbb' }, s);
  } else if (type === 'resistor') {
    line(3, 20, 53, 20);
    el('rect', { x: 11, y: 12, width: 34, height: 16, rx: 8, fill: '#e9d3a8', stroke: '#b59a66' }, s);
    [[19, '#7b3f00'], [26, '#111'], [33, '#d62828']].forEach(([x, f]) => el('rect', { x, y: 12, width: 4, height: 16, fill: f }, s));
  } else if (type === 'button') {
    line(3, 20, 14, 20); line(42, 20, 53, 20);
    el('rect', { x: 14, y: 8, width: 28, height: 24, rx: 4, fill: '#2f3542' }, s);
    el('circle', { cx: 28, cy: 20, r: 8.5, fill: '#d63031', stroke: '#8f1d1e', 'stroke-width': 1.5 }, s);
  } else if (type === 'pot') {
    line(18, 28, 18, 38); line(28, 28, 28, 38); line(38, 28, 38, 38);
    el('rect', { x: 10, y: 3, width: 36, height: 26, rx: 4, fill: '#2b5fb3' }, s);
    el('circle', { cx: 28, cy: 16, r: 11, fill: '#e9edf3', stroke: '#9aa5b4' }, s);
    el('line', { x1: 28, y1: 16, x2: 34, y2: 8, stroke: '#1f2937', 'stroke-width': 3, 'stroke-linecap': 'round' }, s);
  } else if (type === 'arcade') {
    line(3, 20, 12, 20); line(44, 20, 53, 20);
    el('rect', { x: 12, y: 6, width: 32, height: 28, rx: 5, fill: '#1f2937' }, s);
    el('circle', { cx: 28, cy: 20, r: 10.5, fill: '#2f9e44', stroke: '#14532d', 'stroke-width': 1.5 }, s);
  } else if (type === 'buzzer') {
    line(22, 28, 22, 38); line(34, 28, 34, 38);
    el('circle', { cx: 28, cy: 16, r: 13, fill: '#1f2937', stroke: '#0b1220' }, s);
    el('circle', { cx: 28, cy: 16, r: 3.5, fill: '#0b1220' }, s);
    el('path', { d: 'M46 8 A12 12 0 0 1 46 24', fill: 'none', stroke: '#60a5fa', 'stroke-width': 2, 'stroke-linecap': 'round' }, s);
  } else if (type === 'i2cmod') {
    const cc = CHIPS[chip] || CHIPS.bh1750;
    for (const x of [14, 22, 30, 38]) line(x, 26, x, 37);
    if (cc.display && cc.display.kind === 'lcd') {
      el('rect', { x: 3, y: 4, width: 50, height: 24, rx: 3, fill: '#1e4d2b', stroke: '#0b1b33' }, s);
      el('rect', { x: 6, y: 7, width: 44, height: cc.display.rows === 2 ? 14 : 18, fill: '#9cc43a' }, s);
      el('text', { x: 28, y: cc.display.rows === 2 ? 17 : 19, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#1a2508' }, s, cc.display.cols + '×' + cc.display.rows);
    } else if (cc.display) {
      el('rect', { x: 4, y: 2, width: 48, height: 26, rx: 3, fill: '#1e3a5f', stroke: '#0b1b33' }, s);
      el('rect', { x: 8, y: 5, width: 40, height: cc.display.h === 32 ? 10 : 18, fill: '#05080d' }, s);
      el('text', { x: 28, y: cc.display.h === 32 ? 12 : 17, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#aad7ff' }, s, 'OLED');
    } else {
      el('rect', { x: 6, y: 4, width: 44, height: 24, rx: 3, fill: cc.color, stroke: '#2e1065' }, s);
      if (cc.look === 'stepper') { el('circle', { cx: 28, cy: 15, r: 11, fill: '#cbd5e1', stroke: '#475569' }, s); el('rect', { x: 26, y: 5, width: 4, height: 10, rx: 2, fill: '#dc2626' }, s); }
      else if (cc.look === 'ultrasonic') for (const x of [18, 38]) { el('circle', { cx: x, cy: 14, r: 8, fill: '#cbd5e1', stroke: '#475569' }, s); el('circle', { cx: x, cy: 14, r: 4.5, fill: '#1f2937' }, s); }
      else {
        el('rect', { x: 10, y: 8, width: 14, height: 10, rx: 1.5, fill: '#1f2937' }, s);
        el('text', { x: 38, y: 20, 'text-anchor': 'middle', 'font-size': 6.5, 'font-weight': 700, fill: '#f5f3ff' }, s, cc.name);
      }
    }
  } else if (type === 'dcmotor') {
    el('circle', { cx: 28, cy: 20, r: 15, fill: '#aab2bd', stroke: '#5b6573', 'stroke-width': 1.5 }, s);
    el('circle', { cx: 28, cy: 20, r: 10, fill: '#7a8492' }, s);
    el('rect', { x: 18, y: 18, width: 20, height: 4, rx: 2, fill: '#f1f5f9', stroke: '#475569', transform: 'rotate(-30 28 20)' }, s);
    el('circle', { cx: 28, cy: 20, r: 2.5, fill: '#334155' }, s);
  } else if (type === 'breadboard') {
    el('rect', { x: 3, y: 5, width: 50, height: 30, rx: 3, fill: '#efe9dc', stroke: '#bdb39a' }, s);
    el('rect', { x: 6, y: 18, width: 44, height: 4, fill: '#ddd5c2' }, s);
    for (let i = 0; i < 8; i++) for (const y of [11, 14, 26, 29]) el('rect', { x: 8 + i * 5.2, y, width: 2.4, height: 2.4, fill: '#4a4d55' }, s);
    el('line', { x1: 6, y1: 8, x2: 50, y2: 8, stroke: '#d9363e', 'stroke-width': 1 }, s);
    el('line', { x1: 6, y1: 33, x2: 50, y2: 33, stroke: '#1c7ed6', 'stroke-width': 1 }, s);
  } else if (type === 'servo') {
    el('rect', { x: 4, y: 12, width: 38, height: 24, rx: 3, fill: '#2f6fd6', stroke: '#173a73' }, s);
    el('rect', { x: 42, y: 18, width: 5, height: 12, rx: 1, fill: '#2f6fd6', stroke: '#173a73' }, s);
    el('rect', { x: 28, y: 4, width: 8, height: 22, rx: 4, fill: '#f1f5f9', stroke: '#64748b', transform: 'rotate(40 40 24)' }, s);
    el('circle', { cx: 40, cy: 24, r: 5, fill: '#f1f5f9', stroke: '#64748b' }, s);
  } else if (type === 'neopixel') {
    el('rect', { x: 2, y: 8, width: 52, height: 24, rx: 4, fill: '#1f2937' }, s);
    [['#ff4d4d', 12], ['#4dff7a', 28], ['#5b8cff', 44]].forEach(([f, x]) => {
      el('circle', { cx: x, cy: 20, r: 9, fill: f, opacity: 0.3 }, s);
      el('circle', { cx: x, cy: 20, r: 5.5, fill: f }, s);
    });
  }
  return s;
}
let palDrag = null, palGhost = null;
let collapsed = new Set();
const DEFAULT_COLLAPSED = ['Sensoren (I²C)', 'Sensoren (Pins)', 'Motoren', 'Displays (I²C)'];   // Neulinge sehen zuerst nur die Grundbauteile
try { const st = localStorage.getItem('boardlab.palette.collapsed'); collapsed = new Set(st === null ? DEFAULT_COLLAPSED : JSON.parse(st)); } catch (e) { collapsed = new Set(DEFAULT_COLLAPSED); }
const palGroups = [];
for (const { group, items } of (LERN ? filterePalette(PALETTE, LERN.teile) : PALETTE)) {
  const head = document.createElement('div');
  head.className = 'pgroup'; head.dataset.group = group;
  const body = document.createElement('div');
  body.className = 'pbody';
  const setOpen = (open) => { head.textContent = (open ? '▾ ' : '▸ ') + group; body.style.display = open ? '' : 'none'; };
  setOpen(LERN ? true : !collapsed.has(group));
  palGroups.push({ head, body, group, setOpen });
  head.onclick = () => {
    const open = body.style.display === 'none';
    setOpen(open);
    if (open) collapsed.delete(group); else collapsed.add(group);
    try { localStorage.setItem('boardlab.palette.collapsed', JSON.stringify([...collapsed])); } catch (e) { /* ignorieren */ }
  };
  for (const item of items) {
    const [type, chip] = item.split(':').length === 2 && /^(i2c|mod):/.test(item) ? ['i2cmod', item.slice(item.indexOf(':') + 1)] : [item, null];
    const card = document.createElement('div');
    card.className = 'pcard'; card.dataset.type = type; if (chip) card.dataset.chip = chip;
    const label = document.createElement('span'); label.textContent = chip ? CHIPS[chip].name : DEFS[type].name;
    card.append(paletteIcon(type, chip), label);
    body.appendChild(card);
  }
  $('palCards').append(head, body);
}
// Suche: zeigt nur passende Bauteile (alle Gruppen, auch eingeklappte); leeres Feld stellt den gemerkten Zustand wieder her
$('palSearch').oninput = () => {
  const q = $('palSearch').value.trim().toLowerCase();
  for (const g of palGroups) {
    const cards = [...g.body.querySelectorAll('.pcard')];
    let any = false;
    for (const c of cards) { const hit = !q || c.textContent.toLowerCase().includes(q) || (c.dataset.chip || '').includes(q) || g.group.toLowerCase().includes(q); c.style.display = hit ? '' : 'none'; any = any || hit; }
    if (q) { g.head.style.display = any ? '' : 'none'; g.body.style.display = any ? '' : 'none'; g.head.textContent = '▾ ' + g.group; }
    else { g.head.style.display = ''; g.setOpen(!collapsed.has(g.group)); }
  }
};
$('palCards').addEventListener('pointerdown', (e) => {
  const card = e.target.closest('.pcard');
  if (state.locked || !card || (e.button > 0 && e.pointerType === 'mouse')) return;
  e.preventDefault();
  palDrag = { type: card.dataset.type, chip: card.dataset.chip, x0: e.clientX, y0: e.clientY, moved: false };
});
function palMove(e) {
  if (!palDrag) return;
  if (!palDrag.moved && Math.hypot(e.clientX - palDrag.x0, e.clientY - palDrag.y0) > 6) {
    palDrag.moved = true;
    palGhost = document.createElement('div');
    palGhost.className = 'pghost'; palGhost.textContent = palDrag.chip ? CHIPS[palDrag.chip].name : DEFS[palDrag.type].name;
    document.body.appendChild(palGhost);
  }
  if (palGhost) { palGhost.style.left = e.clientX + 'px'; palGhost.style.top = e.clientY + 'px'; }
}
function palDrop(e) {
  if (!palDrag) return;
  const { type, moved, chip } = palDrag;
  palDrag = null;
  if (palGhost) { palGhost.remove(); palGhost = null; }
  if (e.type !== 'pointerup') return;
  if (!moved) { addComp(type, null, { chip }); return; }
  const r = svg.getBoundingClientRect();
  if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) addComp(type, toSvg(e), { chip });
}
window.addEventListener('keydown', (e) => {
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  if ((e.key === 'Delete' || e.key === 'Backspace') && !['TEXTAREA', 'INPUT', 'SELECT'].includes(tag)) { e.preventDefault(); deleteSel(); }
  if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !['TEXTAREA', 'INPUT', 'SELECT'].includes(tag)) { e.preventDefault(); rotateSel(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); start(); }
});

/* --------------------------------------------------- Anzeige (Frames) */
function pillLook(st, lvl, v) {
  if (st.mode === 2) {
    if (st.duty > 0 && st.duty < 65535) return { fill: '#f08c00', tip: `Ausgang PWM ${Math.round(st.duty / 655.35)} %${st.freq ? ' · ' + st.freq + ' Hz' : ''}` };
    const hi = st.duty >= 0 ? st.duty >= 65535 : st.out === 1;
    return hi ? { fill: '#e5484d', tip: 'Ausgang HIGH (1)' } : { fill: '#4b5563', tip: 'Ausgang LOW (0)' };
  }
  if (st.mode === 4) return { fill: '#0d9488', tip: 'I²C-Leitung (Pull-up am Modul)' };
  if (st.mode === 3) return { fill: '#8b5cf6', tip: `Analogeingang (ADC): ${v === undefined ? '?' : v.toFixed(2).replace('.', ',')} V` };
  if (st.mode === 1) return lvl ? { fill: '#2f9e44', tip: 'Eingang: 1' + (st.pull === 1 ? ' (Pull-up)' : st.pull === 2 ? ' (Pull-down)' : '') } : { fill: '#1c7ed6', tip: 'Eingang: 0' + (st.pull === 1 ? ' (Pull-up)' : st.pull === 2 ? ' (Pull-down)' : '') };
  return null;
}
function setLed(e, b, over) {
  e.glow.setAttribute('opacity', b.toFixed(3));
  const mix = (v) => Math.round(v * (0.28 + 0.72 * b) + 150 * (1 - b) * 0.55 * (1 - 0.28));
  e.dome.setAttribute('fill', `rgb(${e.rgb.map(mix).join(',')})`);
  e.dome.setAttribute('stroke', over ? '#dc2626' : '#444');
  e.dome.setAttribute('stroke-width', over ? 3 : 1.2);
}
function setNeoPixel(p, d) {
  const dark = [58, 65, 80];
  const rgb = d ? [d.r + d.w, d.g + d.w, d.b + d.w].map((v) => Math.min(255, v)) : [0, 0, 0];
  const m = Math.max(...rgb);
  if (m === 0) { p.dot.setAttribute('fill', `rgb(${dark})`); p.glow.setAttribute('opacity', 0); return; }
  const k = Math.pow(m / 255, 0.45), full = rgb.map((v) => Math.round(v / m * 255));
  p.dot.setAttribute('fill', `rgb(${full.map((v, i) => Math.round(v * k + dark[i] * (1 - k)))})`);
  p.glow.setAttribute('fill', `rgb(${full})`);
  p.glow.setAttribute('opacity', (0.42 * k).toFixed(3));
}
/* ------------------------------------------------------------------ Ton */
let audio = null, muted = false;
try { muted = localStorage.getItem('boardlab.muted') === '1'; } catch (e) { /* ignorieren */ }
const tones = new Map();   // Buzzer-ID -> {hz, gain} (angeforderter Ton, auch für Tests lesbar)
function ensureAudio() {
  try {
    if (!audio) { const AC = window.AudioContext || window.webkitAudioContext; audio = { ctx: new AC(), voices: new Map() }; }
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
  } catch (e) { audio = null; }
}
function applyTone(id, hz, gain) {
  const on = !!hz && !muted && running;
  tones.set(id, { hz: on ? hz : null, gain });   // tatsächlich hörbarer Ton
  if (!audio) return;
  let v = audio.voices.get(id);
  if (!v) {
    const osc = audio.ctx.createOscillator(), g = audio.ctx.createGain();
    osc.type = 'square'; g.gain.value = 0;
    osc.connect(g); g.connect(audio.ctx.destination); osc.start();
    v = { osc, g }; audio.voices.set(id, v);
  }
  const t = audio.ctx.currentTime;
  if (on) v.osc.frequency.setTargetAtTime(hz, t, 0.005);
  v.g.gain.setTargetAtTime(on ? 0.04 * gain : 0, t, 0.01);
}
function silenceAll() { for (const id of [...tones.keys()]) applyTone(id, null, 0); lastKey = ''; }
function updateSoundButton() { $('bSound').textContent = muted ? '🔇' : '🔊'; $('bSound').title = muted ? 'Ton ist aus – anklicken zum Einschalten' : 'Ton ist an – anklicken zum Ausschalten'; }
$('bSound').onclick = () => {
  muted = !muted;
  try { localStorage.setItem('boardlab.muted', muted ? '1' : '0'); } catch (e) { /* ignorieren */ }
  if (!muted) ensureAudio();
  updateSoundButton(); silenceAll();
};
updateSoundButton();

function applyVisuals(res) {
  for (const [id, e] of buzzEls) {
    const r = res.buzzers[id];
    e.waves.setAttribute('opacity', r && r.sounding ? 1 : 0);
    applyTone(id, r && r.sounding ? r.hz : null, r ? r.gain : 0);
  }
  for (const [id, e] of motorEls) {
    const r = res.motors && res.motors[id], vm = r ? r.v : 0, run = Math.abs(vm) >= 0.5;
    e.omega = run ? Math.sign(vm) * Math.min(720, Math.abs(vm) * 140) : 0;
    const rpm = run ? Math.round(((Math.abs(vm) - 0.4) * 900) / 10) * 10 : 0;
    e.readout.replaceChildren();
    const l1 = document.createElementNS(NS, 'tspan'); l1.textContent = Math.abs(vm) < 0.05 ? '' : `${vm.toFixed(1).replace('.', ',')} V ${run ? (vm > 0 ? '↻' : '↺') : ''}`; e.readout.append(l1);
    if (run) { const l2 = document.createElementNS(NS, 'tspan'); l2.setAttribute('x', 34); l2.setAttribute('dy', 13); l2.textContent = `≈ ${rpm}/min`; e.readout.append(l2); }
  }
  for (const [id, e] of ledEls) { const r = res.leds[id]; setLed(e, r ? r.brightness : 0, r && r.over); }
  if (obLed) {
    const r = res.leds.OB, b = r ? r.brightness : 0;
    obLed.glow.setAttribute('opacity', b.toFixed(3));
    obLed.dome.setAttribute('fill', `rgb(${obLed.rgb.map((v, i) => Math.round(v * (0.2 + 0.8 * b) + [42, 58, 102][i] * (1 - b))).join(',')})`);
  }
  for (const [id] of servoEls) {
    const r = res.servos[id];
    let a = servoAngle.get(id);
    if (!a) { a = { cur: 90, target: 90 }; servoAngle.set(id, a); }
    if (r && r.powered && r.angle !== null) a.target = r.angle;   // ohne Signal/Versorgung bleibt der Servo stehen
  }
  for (const [id, e] of i2cEls) { const r = res.i2c[id]; if (e.canvas) e.powered = !!(r && r.powered); }
  for (const [id, e] of neoEls) {
    const r = res.neos[id];
    const data = r && r.powered && r.gpio !== null ? readNeo(int, r.gpio) : null;
    e.px.forEach((p, i) => setNeoPixel(p, data && data.px[i]));
  }
  for (const [g, p] of pillEls) {
    const st = readPin(int, g), look = pillLook(st, res.pinLevel.get(g), res.pinV.get(g));
    p.rect.setAttribute('fill', look ? look.fill : 'rgba(255,255,255,.08)');
    p.title.textContent = p.name + (look ? ' – ' + look.tip : ' – nicht konfiguriert');
  }
  const box = $('warn');
  const seen = new Set(), items = [];
  for (const w of res.warnings) if (!seen.has(w.text) && (w.level !== 'hint' || state.hints)) { seen.add(w.text); items.push(w); }
  box.style.display = items.length ? 'block' : 'none';
  box.replaceChildren(...items.slice(0, 8).map((w) => { const d = document.createElement('div'); d.className = w.level; d.textContent = (w.level === 'err' ? '⛔ ' : w.level === 'hint' ? '💡 ' : '⚠ ') + w.text; return d; }));
}
let lastFrameT = 0;
function stepServos(now) {   // das Horn fährt mit endlicher Geschwindigkeit (ca. 500 °/s)
  const dt = Math.min(0.1, (now - lastFrameT) / 1000);
  lastFrameT = now;
  for (const e of motorEls.values()) if (e.omega) { e.angle = (e.angle + e.omega * dt) % 360; e.rotor.setAttribute('transform', `rotate(${e.angle.toFixed(1)})`); }
  for (const [id, a] of servoAngle) {
    if (!servoEls.has(id) || a.cur === a.target) continue;
    const d = a.target - a.cur, step = 500 * dt;
    a.cur = Math.abs(d) <= step ? a.target : a.cur + Math.sign(d) * step;
    setServoVisual(id, a.cur);
  }
}
function drawOled(e, d) {
  const W = 128, H = e.h, img = e.ctx.createImageData(W, H), px = img.data;
  const lit = e.powered && d.on, remap = d.flags & 1, comdir = (d.flags >> 1) & 1, mux = Math.max(8, Math.min(64, d.height || H));
  const bright = 0.4 + 0.6 * (d.contrast / 255);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const col = remap ? x : 127 - x, row = comdir ? y : mux - 1 - y;     // Bild liegt aufrecht bei Segment-Umkehr (0xA1) und COM-Richtung 0xC8
      let on = 0;
      if (lit && y < mux) {
        on = d.entire ? 1 : (d.bytes[(row >> 3) * 128 + col] >> (row & 7)) & 1;
        if (d.invert) on ^= 1;
      }
      const o = (y * W + x) * 4;
      if (on) { px[o] = 170 * bright; px[o + 1] = 215 * bright; px[o + 2] = 255 * bright; } else { px[o] = 5; px[o + 1] = 8; px[o + 2] = 13; }
      px[o + 3] = 255;
    }
  }
  e.ctx.putImageData(img, 0, 0);
}
function drawLcd(e, d, phase) {
  const ctx = e.ctx, disp = e.disp, cols = disp.cols, rows = disp.rows, lit = e.powered && d.bytes[2] === 1, on = e.powered && d.bytes[7] === 1;
  const W = cols * LCD_CW, H = rows * LCD_CH, pitch = 2.6, dot = 2.2;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = !e.powered ? '#1c2410' : lit ? '#9cc43a' : '#3d4a22';
  ctx.fillRect(0, 0, W, H);
  if (!on) return;
  const ink = lit ? '#1a2508' : '#2c3519';
  const rowsOf = (code) => {
    if (code < 8) return Array.from({ length: 8 }, (_, k) => d.bytes[8 + code * 8 + k] & 31);
    if (code === 0x5C) return [0b10001, 0b01010, 0b11111, 0b00100, 0b11111, 0b00100, 0b00100, 0];   // ¥ wie im HD44780-ROM
    const gl = glyph(code);
    if (gl) return Array.from({ length: 8 }, (_, k) => (k < 7 ? [0, 1, 2, 3, 4].reduce((a, j) => a | (((gl[j] >> k) & 1) << (4 - j)), 0) : 0));
    return ROM_EXTRA[code] || [0, 0, 0, 0, 0, 0, 0, 0];
  };
  const cell = (c, r, bits, color) => {
    ctx.fillStyle = color;
    for (let k = 0; k < 8; k++) for (let j = 0; j < 5; j++) if ((bits[k] >> (4 - j)) & 1) ctx.fillRect(c * LCD_CW + 1.5 + j * pitch, r * LCD_CH + 2.5 + k * pitch, dot, dot);
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const code = d.bytes[72 + r * cols + c];
    if (code !== 0x20) cell(c, r, rowsOf(code), ink);
  }
  const cc = d.bytes[5], cr = d.bytes[6];
  if (cc !== 255) {
    if (d.bytes[4] && phase) { ctx.fillStyle = ink; ctx.fillRect(cc * LCD_CW + 1, cr * LCD_CH + 2, 5 * pitch + 1, 8 * pitch + 0.5); }
    else if (d.bytes[3]) cell(cc, cr, [0, 0, 0, 0, 0, 0, 0, 31], ink);
  }
}
function refreshModuleOut() {   // Ausgaben der Module an die Oberfläche (Schrittmotor: Stellung der Achse)
  if (!int) return;
  let slot = 0;
  for (const c of state.comps) {
    if (c.type !== 'i2cmod') continue;
    const s = slot++, e = i2cEls.get(c.id), chip = CHIPS[c.chip];
    if (!e || !e.arm || !chip || !chip.live) continue;
    const pos = readMout(int, s)[0];
    if (pos === e.pos) continue;
    e.pos = pos;
    const deg = pos * 360 / chip.live.angle;
    e.arm.setAttribute('transform', `rotate(${(deg % 360).toFixed(2)} 0 -14)`);
    e.readout.textContent = `${Math.round(((deg % 360) + 360) % 360)}° · ${pos} Schritte`;
  }
}
function refreshDisplays(now = 0) {
  if (!int) return;
  let slot = 0;
  for (const c of state.comps) {
    const e = c.type === 'i2cmod' && i2cEls.get(c.id);
    if (!e || !e.canvas) continue;
    const dslot = Math.min(1, slot++), v = dispVersion(int, dslot);
    const lcd = e.disp && e.disp.kind === 'lcd', phase = lcd ? Math.floor(now / 500) % 2 : 0;
    if (v === e.ver && e.drawnPower === e.powered && (!lcd || e.phase === phase)) continue;
    e.ver = v; e.drawnPower = e.powered; e.phase = phase;
    const d = readDisplay(int, dslot);
    if (lcd) drawLcd(e, d, phase); else drawOled(e, d);
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  stepServos(now || performance.now());
  refreshDisplays(now || performance.now());
  refreshModuleOut();
  if (!int || !compiled) return;
  const key = netVerLocal + ':' + Atomics.load(int, I.PINVER) + ':' + Atomics.load(int, I.INVER);
  if (key === lastKey) return;
  lastKey = key;
  const pressed = Array.from({ length: 16 }, (_, i) => Atomics.load(int, I.BTN + i));
  const pots = Array.from({ length: 16 }, (_, i) => Atomics.load(int, I.POT + i));
  const res = evaluate(compiled, (g) => readPin(int, g), pressed, pots, readSensAll(int), 0);
  applyVisuals(res);
  lern.res = res;
  lern.verlauf.melde(res.leds, performance.now());
  lernMelden();
}

/* ------------------------------------------------------------- Konsole */
const con = $('console');
let conQueue = [], conScheduled = false, conChars = 0, lastSpan = null, lastCls = null;
function log(text, cls = '') {
  conQueue.push([text, cls]);
  if (!conScheduled) { conScheduled = true; requestAnimationFrame(flushCon); }
}
function flushCon() {
  conScheduled = false;
  const stick = con.scrollTop + con.clientHeight >= con.scrollHeight - 30;
  for (const [t, cls] of conQueue) {
    if (lastSpan && lastCls === cls) lastSpan.textContent += t;
    else { lastSpan = document.createElement('span'); lastSpan.className = cls; lastSpan.textContent = t; con.appendChild(lastSpan); lastCls = cls; }
    conChars += t.length;
  }
  conQueue = [];
  while (conChars > 60000 && con.firstChild && con.firstChild !== lastSpan) { conChars -= con.firstChild.textContent.length; con.removeChild(con.firstChild); }
  if (stick) con.scrollTop = con.scrollHeight;
}
function clearCon() { con.replaceChildren(); conChars = 0; lastSpan = null; lastCls = null; conQueue = []; }

/* -------------------------------------------------------------- Worker */
let worker = null, ready = false, running = false, hardTimer = null, readyMs = 0;
function setStatus(text, dot) { $('statusText').textContent = text; $('dot').className = dot || ''; }
function updateButtons() {
  $('bStart').disabled = !ready || running;
  $('bStop').disabled = !running;
  $('bReset').disabled = !ready || running;
}
function startWorker() {
  ready = false; running = false; updateButtons();
  setStatus('Python (Pyodide) wird geladen …', '');
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (ev) => {
    const m = ev.data;
    if (m.type === 'out') log(m.text);
    else if (m.type === 'err') { log(m.text, 'err'); lern.fehler = (lern.fehler + m.text).slice(-2000); }
    else if (m.type === 'warn') log('⚠ ' + m.text + '\n', 'warn');
    else if (m.type === 'ready') { ready = true; readyMs = m.ms; setStatus(`Bereit · Python ${m.version} (${(m.ms / 1000).toFixed(1)} s)`, 'ready'); updateButtons(); lernSende({ boardlab: 'python', bereit: true }); }
    else if (m.type === 'state') { running = m.running; if (!running) silenceAll(); updateButtons(); if (m.running) setStatus('Programm läuft …', 'run'); lernMelden(); }
    else if (m.type === 'done') {
      clearTimeout(hardTimer);
      const txt = { done: 'Programm beendet.', stopped: 'Programm gestoppt.', error: 'Programm mit Fehler beendet.', exit: 'Programm beendet (Exit).' }[m.status] || m.status;
      log('— ' + txt + '\n', 'sys');
      setStatus('Bereit', 'ready');
      lern.ende = m.status; lernMelden();
    }
    else if (m.type === 'fatal') { log(m.text + '\n', 'err'); setStatus('Fehler beim Start des Simulators', 'bad'); }
  };
  worker.onerror = (e) => { log('Worker-Fehler: ' + (e.message || e) + '\n', 'err'); setStatus('Fehler im Simulator', 'bad'); };
  worker.postMessage({ type: 'init', shared, ...(LERN && LERN.pyodide ? { pyodide: LERN.pyodide } : {}) });
}
function restartWorker() {
  if (worker) worker.terminate();
  resetPins(int);
  startWorker();
}
async function start() {
  if (!ready || running) return;
  const b = board();
  log('— Start —\n', 'sys');
  ensureAudio();
  running = true; updateButtons();
  lern.nr++; lern.ende = null; lern.fehler = ''; lern.verlauf.neu(performance.now()); if (lern.res) lern.verlauf.melde(lern.res.leds, performance.now());
  let installedLibs = [];
  try { installedLibs = await libDialog.getAll(); } catch (e) { log('Bibliotheken konnten nicht gelesen werden: ' + e.message + '\n', 'err'); }
  worker.postMessage({ type: 'run', code: $('code').value, board: { gpios: allGpios(b), inputOnly: b.inputOnly, adc: b.adc || [], aliases: b.aliases || {}, adcFull: b.adcFull || null, i2cDefault: b.i2cDefault || null }, libs: installedLibs.map(({ file, text }) => ({ file, text })) });
}
function stop() {
  if (!running) return;
  requestStop(shared);
  clearTimeout(hardTimer);
  hardTimer = setTimeout(() => {
    if (running) { log('Programm reagiert nicht auf Stopp – Simulator wird neu gestartet …\n', 'err'); restartWorker(); }
  }, 1500);
}
$('bStart').onclick = start;
$('bStop').onclick = stop;
$('bReset').onclick = () => { if (!running) { resetPins(int); log('— Reset: alle Pins zurückgesetzt —\n', 'sys'); } };
$('bClear').onclick = clearCon;
$('speed').onchange = (e) => { if (int) Atomics.store(int, I.SPEED, +e.target.value); };

/* --------------------------------------------------- Editor / Projekt */
let libDialog = null;
const code = $('code'), gutter = $('gutter'), hl = $('hl');
hl.parentNode.classList.add('hlOn');
function updateGutter() {
  hl.innerHTML = highlight(code.value) + '\n';
  hl.scrollTop = code.scrollTop; hl.scrollLeft = code.scrollLeft;
  const n = code.value.split('\n').length;
  gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n');
  gutter.scrollTop = code.scrollTop;
}
code.addEventListener('input', () => { updateGutter(); scheduleSave(); });
code.addEventListener('scroll', () => { gutter.scrollTop = code.scrollTop; hl.scrollTop = code.scrollTop; hl.scrollLeft = code.scrollLeft; });
code.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  const r = editKey(code.value, code.selectionStart, code.selectionEnd, e.key, e.shiftKey);
  if (!r) return;
  e.preventDefault();
  applyEdit(code, r);
  updateGutter(); scheduleSave();
});

const KEY = 'boardlab.project.v1';
let saveT = null;
function project() { return { format: 'boardlab', version: 1, layout: 2, hints: state.hints, board: state.board, comps: state.comps, wires: state.wires, code: code.value, ...(state.task ? { task: state.task } : {}), ...(state.locked ? { locked: true } : {}) }; }
function scheduleSave() {
  clearTimeout(saveT);
  if (LERN) { saveT = setTimeout(() => lernSende({ boardlab: 'geaendert', projekt: project() }), 400); return; }   // die Lernumgebung speichert
  saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(project())); } catch (e) { /* Speicher nicht verfügbar */ } }, 400);
}
function applyProject(p) {
  if (running) { requestStop(shared); }
  state.board = LERN && LERN.board ? LERN.board : BOARDS[p.board] ? p.board : 'esp32';
  state.hints = p.hints !== false;
  state.task = p.task && typeof p.task.text === 'string' ? { title: String(p.task.title || ''), text: p.task.text } : null;
  state.locked = !!p.locked;
  $('hintsCb').checked = state.hints;
  state.comps = (p.comps || []).filter((c) => DEFS[c.type]).map((c) => ({ ...c }));
  if (!p.layout) for (const c of state.comps) c.x = Math.max(20, c.x - 170);   // ältere Projekte: Platine liegt jetzt weiter links
  L = pinLayout(board());
  const valid = (k) => (k.startsWith('B:') ? !!L[k] : state.comps.some((c) => k.startsWith(c.id + ':')));
  state.wires = (p.wires || []).filter((w) => valid(w.a) && valid(w.b)).map((w, i) => ({ a: w.a, b: w.b, c: w.c || wireColor(w.a, w.b, i) }));
  state.sel = null;
  held.clear();
  code.value = p.code || '';
  updateGutter();
  render(); netChanged();
  refreshTask();
}
for (const b of Object.values(BOARDS)) $('boardSel').append(new Option(b.name, b.id));
$('boardSel').value = state.board;
$('boardSel').onchange = (e) => {
  const id = e.target.value;
  if (!BOARDS[id] || id === state.board) return;
  const old = state.wires.length;
  applyProject({ ...project(), layout: 2, board: id });
  const lost = old - state.wires.length;
  clearCon();
  log(`— Board: ${BOARDS[id].name}.` + (lost ? ` ${lost} Leitung(en) zu Anschlüssen, die es auf diesem Board nicht gibt, wurden entfernt.` : '') + ' —\n', 'sys');
};
$('hintsCb').onchange = (e) => { state.hints = e.target.checked; lastKey = ''; scheduleSave(); };
libDialog = initLibDialog({
  confirmReplace: () => !code.value.trim() || confirm('Das Programm im Editor wird durch das Beispiel ersetzt. Fortfahren?'),
  loadExample: (text, name) => { code.value = text; updateGutter(); scheduleSave(); clearCon(); log(`— ${name} aus der Bibliothek geladen. Schaltung passend aufbauen und starten —\n`, 'sys'); },
});
const sel = $('examples');
sel.append(new Option('Beispiel laden …', ''), ...EXAMPLES.map((e) => new Option(e.title, e.id)));
sel.onchange = () => {
  const ex = EXAMPLES.find((e) => e.id === sel.value);
  sel.value = '';
  if (ex) { applyProject({ layout: 2, hints: ex.hints, board: 'esp32', comps: ex.comps, wires: ex.wires, code: ex.code }); clearCon(); }
};
const fileMenu = $('fileMenu');
$('bFile').onclick = (e) => { e.stopPropagation(); fileMenu.classList.toggle('open'); };
document.addEventListener('click', () => fileMenu.classList.remove('open'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fileMenu.classList.remove('open'); });
$('bNew').onclick = () => { applyProject({ layout: 2, board: 'esp32', comps: [], wires: [], code: '# Neues Programm\nfrom machine import Pin\nfrom time import sleep\n\n' }); clearCon(); };
$('bSave').onclick = () => {
  const blob = new Blob([JSON.stringify(project(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'boardlab-projekt.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('bLoad').onclick = () => $('fileIn').click();
/* ---------------------------------------------------- Aufgabendateien (Markdown) */
function refreshTask() {
  const t = state.task;
  $('cardTask').hidden = !t;
  $('lockBadge').hidden = !state.locked;
  $('boardSel').disabled = state.locked;
  $('palette').style.opacity = state.locked ? 0.4 : '';
  $('palette').style.pointerEvents = state.locked ? 'none' : '';
  if (t) {
    $('taskTitle').textContent = t.title ? 'Aufgabe: ' + t.title : 'Aufgabe';
    $('taskBody').replaceChildren(renderMd(t.text));
  }
  if (state.sel) renderProps();
}
$('taskHead').onclick = () => { const c = $('cardTask').classList.toggle('collapsed'); $('taskToggle').textContent = c ? '▸' : '▾'; };
$('bUnlock').onclick = () => { state.locked = false; refreshTask(); scheduleSave(); };

// Datei öffnen: .json (Projekt) oder .md (Aufgabe: Schaltung + Programm + Text; ohne Schaltungsblock nur Programm und Text)
async function openFile(f) {
  const text = await f.text();
  if (/\.json$/i.test(f.name) || /^\s*\{/.test(text)) {
    const p = JSON.parse(text);
    if (p.format !== 'boardlab') throw new Error('Kein BoardLab-Projekt');
    applyProject(p); clearCon(); return;
  }
  const r = parseTaskMd(text);
  if (!r) throw new Error('Die Datei enthält weder einen BoardLab-Schaltungsblock noch einen Python-Block.');
  const base = r.project || { ...project(), layout: 2 };
  const p = { ...base, layout: base.layout || 2, code: r.code !== null ? r.code : base.code ?? code.value };
  p.task = r.title || r.text ? { title: r.title, text: r.text } : null;
  if (!r.project) p.locked = false;
  applyProject(p); clearCon();
  log(`— Aufgabe geöffnet${r.title ? ': ' + r.title : ''}${r.project ? '' : ' (nur Programm und Text – die Schaltung bleibt wie sie ist)'}${state.locked ? '. Die Schaltung ist vorgegeben' : ''} —\n`, 'sys');
}
$('fileIn').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try { await openFile(f); } catch (err) { log('Laden fehlgeschlagen: ' + err.message + '\n', 'err'); }
};
window.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
window.addEventListener('drop', async (e) => {
  const f = e.dataTransfer && e.dataTransfer.files[0];
  if (!f) return;
  e.preventDefault();
  try { await openFile(f); } catch (err) { log('Laden fehlgeschlagen: ' + err.message + '\n', 'err'); }
});

// Schaltplan für SchaltLab (schaltlab.mint-checker.de): ohne Programmcode, Verbindungen aus Drähten und Steckbrett
const schaltlabJson = () => buildSchaltlab({ net: buildNet(), comps: state.comps, board: board(), boardId: state.board, chips: CHIPS, name: (state.task && state.task.title) || 'BoardLab-Schaltung' });
$('bSchaltlab').onclick = () => {
  try {
    const doc = schaltlabJson();
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'schaltplan-' + (state.task && state.task.title ? state.task.title.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-+|-+$/g, '') : 'boardlab') + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    log(`— Schaltplan gespeichert (${doc.comps.length} Symbole, ${doc.wires.length} Leitungen). In SchaltLab (schaltlab.mint-checker.de) über „Laden“ öffnen; Leitungen und Anordnung lassen sich dort nachbessern. —\n`, 'sys');
  } catch (e) { log('Schaltplan-Export fehlgeschlagen: ' + e.message + '\n', 'err'); }
};
const taskDlg = $('taskDlg');
// Bild der Schaltung (PNG als data-URL): SVG der Zeichenfläche ohne Anschlusspunkte und ohne eingebettete Canvas-Anzeigen
async function circuitPng(scale = 2) {
  const hide = [gTerms, gHoles, gTemp];
  hide.forEach((g) => { g.style.display = 'none'; });
  let box = null, markup = '';
  try {
    for (const g of [gBoard, gBB, gComps, gWires]) {
      const b = g.getBBox();
      if (!b.width && !b.height) continue;
      box = box ? { x1: Math.min(box.x1, b.x), y1: Math.min(box.y1, b.y), x2: Math.max(box.x2, b.x + b.width), y2: Math.max(box.y2, b.y + b.height) } : { x1: b.x, y1: b.y, x2: b.x + b.width, y2: b.y + b.height };
    }
    const clone = svg.cloneNode(true);
    clone.querySelectorAll('foreignObject').forEach((f) => f.remove());
    if (box) {
      const pad = 14, w = box.x2 - box.x1 + 2 * pad, h = box.y2 - box.y1 + 2 * pad;
      clone.setAttribute('viewBox', `${box.x1 - pad} ${box.y1 - pad} ${w} ${h}`);
      clone.setAttribute('width', Math.round(w * scale)); clone.setAttribute('height', Math.round(h * scale));
      clone.removeAttribute('style');
      const bg = document.createElementNS(NS, 'rect');
      bg.setAttribute('x', box.x1 - pad); bg.setAttribute('y', box.y1 - pad); bg.setAttribute('width', w); bg.setAttribute('height', h); bg.setAttribute('fill', '#ffffff');
      clone.insertBefore(bg, clone.firstChild);
      clone.setAttribute('font-family', 'Helvetica, Arial, sans-serif');
    }
    markup = new XMLSerializer().serializeToString(clone);
  } finally { hide.forEach((g) => { g.style.display = ''; }); }
  if (!box) return '';
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  cv.getContext('2d').drawImage(img, 0, 0);
  return cv.toDataURL('image/png');
}
const taskMd = async () => buildTaskMd(project(), { title: $('taskTitleIn').value, text: $('taskTextIn').value, withCode: $('taskCode').checked, locked: $('taskLock').checked,
  image: $('taskImg').checked ? await circuitPng().catch(() => '') : '' });
const taskSay = (t, err) => { $('taskMsg').textContent = t; $('taskMsg').className = err ? 'err' : ''; };
$('bTask').onclick = () => {
  $('taskTitleIn').value = state.task ? state.task.title : '';
  $('taskTextIn').value = state.task ? state.task.text : '';
  $('taskLock').checked = state.locked;
  taskSay('');
  taskDlg.showModal();
};
$('taskClose').onclick = () => taskDlg.close();
$('taskDownload').onclick = async () => {
  const title = $('taskTitleIn').value.trim() || 'Aufgabe';
  const blob = new Blob([await taskMd()], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = title.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-+|-+$/g, '') + '.md'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  taskSay('Datei gespeichert.');
};
$('taskCopy').onclick = async () => {
  try { await navigator.clipboard.writeText(await taskMd()); taskSay('In die Zwischenablage kopiert.'); }
  catch (e) { taskSay('Kopieren nicht möglich – bitte „Als .md-Datei speichern“ verwenden.', true); }
};

/* ---------------------------------------------------------------- Start */
function banner(text) { const b = $('banner'); b.textContent = text; b.style.display = 'block'; }
(function boot() {
  let p = null;
  if (LERN) p = { format: 'boardlab', layout: 2, board: LERN.board || 'esp32', comps: [], wires: [], code: '' };
  else try { p = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* ignorieren */ }
  if (!p || p.format !== 'boardlab') { const ex = EXAMPLES.find((e) => e.id === 'button'); p = { layout: 2, board: 'esp32', comps: ex.comps, wires: ex.wires, code: ex.code }; }
  applyProject(p);
  requestAnimationFrame(frame);
  if (LERN) requestAnimationFrame(lernEinpassen);
  lernSende({ boardlab: 'bereit', isoliert: !!(shared && window.crossOriginIsolated) });
  if (!shared || !window.crossOriginIsolated) {
    const local = location.protocol === 'file:';
    banner(local
      ? 'Die Seite wurde direkt aus dem Dateisystem geöffnet. Bitte über serve.py (python3 serve.py) starten – der Simulator braucht einen lokalen Webserver mit Cross-Origin-Isolation.'
      : 'Die Seite ist nicht „cross-origin-isolated“ (nötig für das blockierende sleep). Entweder mit serve.py starten oder den Webserver so konfigurieren, dass er die Header Cross-Origin-Opener-Policy: same-origin und Cross-Origin-Embedder-Policy: require-corp sendet. Falls gerade ein Service Worker installiert wurde: Seite einmal neu laden.');
    setStatus('Simulator nicht startbar', 'bad');
    return;
  }
  startWorker();
})();
/* ---------------------------------------------------- Lernmodus: Austausch mit der einbettenden Seite */
function lernSende(m) { if (LERN && window.parent !== window) window.parent.postMessage(m, location.origin); }
function lernZustand() {
  const res = lern.res;
  const pins = {};
  if (int) for (const g of allGpios(board())) { const st = readPin(int, g); if (st.mode) pins[g] = { modus: ['aus', 'eingang', 'ausgang', 'analog', 'i2c'][st.mode] || String(st.mode), wert: st.out, pwm: st.duty >= 0 ? st.duty / 65535 : null }; }
  return {
    board: state.board,
    bauteile: state.comps.map((c) => ({ id: c.id, typ: c.type, ...(c.type === 'led' ? { farbe: c.color || 'red' } : {}), ...(c.type === 'resistor' ? { wert: c.value || 220 } : {}) })),
    netze: compiled ? netze(buildNet(), compiled) : [],
    leds: res ? Object.fromEntries(Object.entries(res.leds).filter(([id]) => id !== 'OB').map(([id, r]) => [id, { hell: Math.round(r.brightness * 1000) / 1000, zuviel: !!r.over }])) : {},
    pins,
    warnungen: res ? res.warnings.map((w) => ({ stufe: w.level, text: w.text })) : [],
    lauf: { laeuft: running, nr: lern.nr, ende: lern.ende, fehler: lern.fehler },
    verlauf: lern.verlauf.liste.slice(), verlaufVoll: lern.verlauf.voll,
    code: code.value,
  };
}
function lernMelden() {
  if (!LERN || lern.meldT) return;
  lern.meldT = setTimeout(() => { lern.meldT = null; lernSende({ boardlab: 'zustand', zustand: lernZustand() }); }, 150);
}
if (LERN) window.addEventListener('message', (e) => {
  if (e.source !== window.parent || e.origin !== location.origin || !e.data || typeof e.data.boardlab !== 'string') return;
  const m = e.data;
  if (m.boardlab === 'laden' && m.projekt) { applyProject({ layout: 2, comps: [], wires: [], code: '', ...m.projekt, format: 'boardlab' }); clearCon(); lern.verlauf.neu(performance.now()); lernMelden(); requestAnimationFrame(lernEinpassen); }
  else if (m.boardlab === 'zustand?') lernSende({ boardlab: 'zustand', id: m.id, zustand: lernZustand() });
  else if (m.boardlab === 'start') start();
  else if (m.boardlab === 'stopp') stop();
});
window.__boardlab = { schaltlabJson: () => schaltlabJson(), state, shared, tones, get muted() { return muted; }, get running() { return running; }, get ready() { return ready; } }; // für automatische Tests

/* ---------------------------------------------------- Trennleisten (Breite/Höhe ändern) */
{
  const main = document.querySelector('main'), KEYS = LERN ? 'boardlab.lern.split.v1' : 'boardlab.split.v1';
  let sp = { v: null, h: null };
  try { sp = { ...sp, ...JSON.parse(localStorage.getItem(KEYS) || '{}') }; } catch (e) { /* ignorieren */ }
  const save = () => { try { localStorage.setItem(KEYS, JSON.stringify(sp)); } catch (e) { /* ignorieren */ } };
  const applyV = () => { main.style.gridTemplateColumns = sp.v ? `minmax(0, ${sp.v}fr) 10px minmax(0, ${1 - sp.v}fr)` : ''; };
  const applyH = () => { $('cardCode').style.flex = sp.h ? `${sp.h} 1 0` : '1.2 1 0'; $('cardOut').style.flex = sp.h ? `${1 - sp.h} 1 0` : '.8 1 0'; };
  applyV(); applyH();
  const drag = (handle, onMove, reset) => {
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.classList.add('drag');
      const mv = (ev) => { onMove(ev); };
      const up = () => { handle.classList.remove('drag'); handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); save(); };
      handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    });
    handle.addEventListener('dblclick', () => { reset(); save(); });
  };
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  drag($('splitV'), (ev) => { const r = main.getBoundingClientRect(); sp.v = clamp((ev.clientX - r.left - 10) / (r.width - 30), 0.3, 0.8); applyV(); },
    () => { sp.v = null; applyV(); });
  drag($('splitH'), (ev) => { const r = $('colR').getBoundingClientRect(); sp.h = clamp((ev.clientY - r.top) / (r.height - 10), 0.15, 0.85); applyH(); },
    () => { sp.h = null; applyH(); });
}
