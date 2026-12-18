// schaltlab.js – Schaltung (Netzliste) als Schaltplan für SchaltLab (schaltlab.mint-checker.de, Format "schaltplan-editor")
//
// Aus den Verbindungen (Drähte und Steckbrett) entsteht ein neuer Plan: Board in der Mitte, Bauteile in Spalten links/rechts davon (nach Abstand vom Board),
// Masse und Versorgung als Symbole direkt am Anschluss (kein Draht quer durch den Plan), alle anderen Verbindungen als rechtwinklige Leitungen.
// Programmcode gehört nicht in die Datei. Bauteile, die SchaltLab nicht kennt (NeoPixel, Servo, Sensor-Module ...), kommen als beschriftete Kästen
// (`customs` in der Datei, wie eigene Bauteile in SchaltLab).

const G = 20;
const snap = (v) => Math.round(v / G) * G;
const DIRV = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const CS = { 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] };
const xf = (c, x, y) => { if (c.mir) x = -x; const [cs, sn] = CS[c.rot || 0]; return [c.x + x * cs - y * sn, c.y + x * sn + y * cs]; };
const dirOf = (c, d) => { let [vx, vy] = DIRV[d]; if (c.mir) vx = -vx; const [cs, sn] = CS[c.rot || 0]; return [vx * cs - vy * sn, vx * sn + vy * cs]; };

/* Zeichen-Primitive im Format von SchaltLab */
const L = (x1, y1, x2, y2, o) => Object.assign({ t: 'line', x1, y1, x2, y2 }, o);
const R = (x, y, w, h, o) => Object.assign({ t: 'rect', x, y, w, h }, o);
const T = (x, y, text, o) => Object.assign({ t: 'text', x, y, text, size: 14, anchor: 'middle', rt: 1 }, o);

/* Eingebaute Bauteile von SchaltLab: Anschlüsse (Lage, Richtung) je Anschluss-Name in BoardLab */
const BUILTIN = {
  resistor: { type: 'resistor', pins: { 1: { x: -40, y: 0, d: 'W' }, 2: { x: 40, y: 0, d: 'E' } } },
  led: { type: 'led', pins: { A: { x: -40, y: 0, d: 'W' }, K: { x: 40, y: 0, d: 'E' } } },
  button: { type: 'button', pins: { 1: { x: -40, y: 0, d: 'W' }, 2: { x: 40, y: 0, d: 'E' } } },
  pot: { type: 'poti', pins: { 1: { x: -40, y: 0, d: 'W' }, 2: { x: 40, y: 0, d: 'E' }, W: { x: 0, y: -40, d: 'N' } } },
};
BUILTIN.arcade = BUILTIN.button;
const BOARD_TYPE = { picokit: 'mcu_esp32_pico_kit', pico2w: 'mcu_pico2w', c3mini: 'mcu_esp32c3' };   // Boards, die SchaltLab schon mitbringt
const COLOR_DE = { red: 'rot', green: 'grün', yellow: 'gelb', blue: 'blau', white: 'weiß', orange: 'orange' };

export function fmtOhm(v) {
  const f = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
  return v >= 1e6 ? f(v / 1e6) + ' MΩ' : v >= 1000 ? f(v / 1000) + ' kΩ' : f(v) + ' Ω';
}

/* ------------------------------------------------------------- Board */

// Lage der Board-Anschlüsse in SchaltLab; Rückgabe { type, def (eigene Definition oder null), pins: Map(BoardLab-Id -> {x,y,d}) }
function boardSymbol(b, boardId) {
  const n = Math.max(b.left.length, b.right.length), y0 = -Math.floor(n / 2) * G, pins = new Map();
  if (BOARD_TYPE[boardId]) {   // SchaltLab zeichnet die Platine von unten: die "linke" Liste liegt rechts
    b.left.forEach((p, i) => pins.set(p.id, { x: 100, y: y0 + i * G, d: 'E', name: p.label }));
    b.right.forEach((p, i) => pins.set(p.id, { x: -100, y: y0 + i * G, d: 'W', name: p.label }));
    return { type: BOARD_TYPE[boardId], def: null, pins };
  }
  const yt = y0 - 34, yb = y0 + (n - 1) * G + 26, prims = [R(-80, yt, 160, yb - yt), T(0, y0 - 16, b.name, { size: 13 })], defPins = [];
  const side = (list, x, d, anchor, tx) => list.forEach((p, i) => {
    const y = y0 + i * G, label = p.label + (p.tag ? ' ' + p.tag : '');
    prims.push(L(x, y, tx, y), T(tx - Math.sign(tx) * 6, y, label, { size: 11, anchor }));
    defPins.push({ x, y, name: label }); pins.set(p.id, { x, y, d, name: label });
  });
  side(b.left, -100, 'W', 'start', -80);
  side(b.right, 100, 'E', 'end', 80);
  prims.push(R(-16, yb - 8, 32, 14, { lw: 1.5 }));
  return { type: 'bl_board_' + boardId, def: { id: 'bl_board_' + boardId, name: b.name, cat: 'BoardLab', prefix: 'MC', value: '', hint: b.name, prims, pins: defPins }, pins };
}

/* ------------------------------------------------------------- Kästen für Bauteile ohne SchaltLab-Symbol */

// left/right: Listen von { key (BoardLab-Anschluss), label }; Rückgabe { type, def, pins: Map(key -> {x,y,d}) }
function blockSymbol(id, name, left, right) {
  const n = Math.max(left.length, right.length, 1), y0 = -Math.floor((n - 1) / 2) * 40, yN = y0 + (n - 1) * 40;
  const prims = [R(-60, y0 - 36, 120, yN - y0 + 66), T(0, y0 - 18, name, { size: 12 })], defPins = [], pins = new Map();
  const side = (list, x, d, tx, anchor) => list.forEach((p, i) => {
    const y = y0 + i * 40;
    prims.push(L(x, y, x + (d === 'W' ? 20 : -20), y), T(tx, y, p.label, { size: 11, anchor }));
    defPins.push({ x, y, name: p.label }); pins.set(p.key, { x, y, d });
  });
  side(left, -80, 'W', -54, 'start');
  side(right, 80, 'E', 54, 'end');
  return { type: id, def: { id, name, cat: 'BoardLab', prefix: 'U', value: '', hint: name, prims, pins: defPins }, pins };
}

/* ------------------------------------------------------------- Hauptfunktion */

// in: { net (buildNet), comps (state.comps), board (BOARDS-Eintrag), boardId, chips (CHIPS), name }
export function buildSchaltlab({ net, comps, board, boardId, chips, name = 'BoardLab-Schaltung' }) {
  /* Netze: Union-Find über Drähte und Steckbrett-Gruppen */
  const parent = new Map();
  const find = (k) => { if (!parent.has(k)) parent.set(k, k); let r = k; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(k) !== r) { const n = parent.get(k); parent.set(k, r); k = n; } return r; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const internal = new Set(net.components.filter((c) => c.internal).map((c) => c.id));
  const holes = new Set();
  for (const c of net.components) if (c.type === 'breadboard') { c.t.forEach((h) => holes.add(h)); for (const g of c.groups) for (let i = 1; i < g.length; i++) union(g[0], g[i]); }
  for (const [a, b] of net.wires) union(a, b);
  const skip = (k) => holes.has(k) || (!k.startsWith('B:') && internal.has(k.split(':')[0]));

  /* Bauteile des Plans */
  const stateById = new Map(comps.map((c) => [c.id, c]));
  const bsym = boardSymbol(board, boardId);
  const customs = new Map();
  if (bsym.def) customs.set(bsym.def.id, bsym.def);
  const parts = new Map();   // id -> { id, sym, comp, pinOf: Map(BoardLab-Anschluss -> {x,y,d}), aliases }
  parts.set('BOARD', { id: 'BOARD', sym: bsym, isBoard: true, pinKey: (k) => k.slice(2), box: { top: -300, bot: 300 } });
  const chipPins = (chip) => (chip.kind === 'pins' ? chip.pins : ['VCC', 'GND', 'SCL', 'SDA', ...(chip.extra || [])]);
  for (const nc of net.components) {
    if (nc.type === 'breadboard' || nc.internal) continue;
    const sc = stateById.get(nc.id) || {};
    const names = nc.t.map((k) => k.split(':')[1]);
    let sym, label = nc.id, value = '', alias = (n) => n, spec = null;
    if (BUILTIN[nc.type]) {
      sym = { type: BUILTIN[nc.type].type, def: null, pins: new Map(Object.entries(BUILTIN[nc.type].pins)) };
      value = nc.type === 'resistor' ? fmtOhm(sc.value || nc.value || 220) : nc.type === 'led' ? (COLOR_DE[sc.color || nc.color] || sc.color || 'rot') : nc.type === 'pot' ? fmtOhm(sc.value || 10000) : '';
    } else {
      // Kasten: Anschlussliste in Reihenfolge; ob ein Anschluss links oder rechts liegt, steht erst nach dem Platzieren fest (Richtung zu den Nachbarn)
      let pl, title, lab = (k) => k;
      if (nc.type === 'pinmod' || nc.type === 'i2cmod') {
        const chip = chips[nc.chip] || { name: nc.chip, pins: names, pinLabels: {} };
        title = chip.name; value = chip.name + (nc.type === 'i2cmod' && chip.addrs && chip.addrs.length ? ' (0x' + (sc.addr || chip.addr).toString(16).toUpperCase() + ')' : '');
        lab = (k) => (chip.pinLabels && chip.pinLabels[k]) || k;
        pl = chipPins(chip).filter((k) => !/^NC\d*$/.test(k));
        if (nc.chip === 'drv8833') {   // die GND-Stifte der Platine sind verbunden: ein GND-Anschluss im Kasten
          alias = (n) => (/^GND\d$/.test(n) ? 'GND' : n);
          pl = ['VCC', 'GND', 'SLP', 'AIN1', 'AIN2', 'BIN1', 'BIN2', 'AO1', 'AO2', 'BO1', 'BO2'].filter((k) => pl.includes(k));
        }
        spec = { base: nc.chip, title };
      } else if (nc.type === 'neopixel') { value = (sc.n || nc.n || 8) + ' LEDs'; title = 'NeoPixel'; pl = names; spec = { base: 'neopixel', title }; }
      else if (nc.type === 'servo') { title = 'Servo'; pl = names; spec = { base: 'servo', title }; }
      else if (nc.type === 'buzzer') { value = nc.kind === 'active' ? 'aktiv' : 'passiv'; title = 'Buzzer'; pl = names; lab = (k) => ({ P: '+', N: '−' }[k] || k); spec = { base: 'buzzer', title }; }
      else if (nc.type === 'dcmotor') { title = 'DC-Motor'; pl = names; spec = { base: 'dcmotor', title }; }
      else { title = nc.type; pl = names; spec = { base: nc.type, title }; }
      spec.pins = pl.map((k) => ({ key: k, label: lab(k) }));
      sym = { type: 'prov', def: null, pins: new Map(spec.pins.map((p, i) => [p.key, { x: -80, y: i * 40, d: 'W' }])) };
    }
    parts.set(nc.id, { id: nc.id, sym, label, value, alias, spec, pinKey: (k) => alias(k.split(':')[1]) });
  }
  const partOf = (k) => (k.startsWith('B:') ? parts.get('BOARD') : parts.get(k.split(':')[0]));
  const pinOfKey = (k) => { const p = partOf(k); return p && p.sym.pins.get(p.pinKey(k)); };

  /* Netze mit ihren Anschlüssen (nur echte Bauteil-Anschlüsse) */
  const nets = new Map();
  const consider = new Set();
  for (const p of net.components) if (!p.internal && p.type !== 'breadboard') p.t.forEach((k) => consider.add(k));
  for (const k of Object.keys(net.boardPins)) consider.add(k);
  for (const k of consider) { if (skip(k) || !pinOfKey(k)) continue; const r = find(k); if (!nets.has(r)) nets.set(r, []); nets.get(r).push(k); }
  // Anschluss-Duplikate (z. B. zwei GND-Stifte eines Moduls, die auf denselben Kasten-Anschluss fallen): nur einmal zeichnen
  for (const [r, list] of nets) { const seen = new Set(); nets.set(r, list.filter((k) => { const p = partOf(k), id = p.id + '|' + p.pinKey(k); if (seen.has(id)) return false; seen.add(id); return true; })); }
  const kindOf = (k) => (k.startsWith('B:') ? (net.boardPins[k] || {}).kind : null);
  const power = new Map(), signal = [];
  for (const [r, list] of nets) {
    const nonBoard = list.filter((k) => !k.startsWith('B:'));
    let pk = null;
    for (const k of list) { const kd = kindOf(k); if (kd === 'gnd') { pk = 'gnd'; break; } if (kd === '3v3') pk = '3v3'; else if (kd === 'vin' && !pk) pk = 'vin'; }
    if (pk) { if (nonBoard.length) power.set(r, { kind: pk, members: list }); }   // reine Board-Verbindungen (GND1-GND2) bekommen keine Symbole
    else if (list.length >= 2) signal.push({ r, members: list });
  }
  const railValue = (kind) => (kind === '3v3' ? '+3,3 V' : '+5 V');

  /* Graph der Bauteile über Signalnetze */
  const adj = new Map([...parts.keys()].map((id) => [id, new Set()]));
  for (const s of signal) {
    const ids = [...new Set(s.members.map((k) => partOf(k).id))];
    for (const a of ids) for (const b of ids) if (a !== b) adj.get(a).add(b);
  }
  const depth = new Map([['BOARD', 0]]), parentOf = new Map(), queue = ['BOARD'];
  while (queue.length) {
    const a = queue.shift();
    for (const b of adj.get(a)) if (!depth.has(b)) { depth.set(b, depth.get(a) + 1); parentOf.set(b, a); queue.push(b); }
  }
  const board0 = parts.get('BOARD');
  board0.comp = { id: 'c1', type: bsym.type, x: 0, y: 0, rot: 0, mir: 0, label: '', value: '', fs: 14 };

  /* Seite (links/rechts) und Wunschhöhe */
  const side = new Map([['BOARD', 'R']]), wantY = new Map([['BOARD', 0]]);
  const boardPinYs = (p) => {   // Höhen der Board-Anschlüsse, mit denen das Bauteil über Signalnetze verbunden ist
    const ys = [], sides = [];
    for (const s of signal) {
      if (!s.members.some((k) => partOf(k) === p)) continue;
      for (const k of s.members) if (k.startsWith('B:')) { const bp = bsym.pins.get(k.slice(2)); ys.push(bp.y); sides.push(Math.sign(bp.x)); }
    }
    return { ys, sides };
  };
  const order = [...parts.values()].filter((p) => !p.isBoard);
  const maxDepth = Math.max(1, ...order.map((p) => depth.get(p.id) || 0));
  for (let d = 1; d <= maxDepth; d++) {
    for (const p of order) {
      if (depth.get(p.id) !== d) continue;
      const par = parentOf.get(p.id);
      if (par === 'BOARD') { const { ys, sides } = boardPinYs(p); side.set(p.id, sides.reduce((a, b) => a + b, 0) < 0 ? 'L' : 'R'); wantY.set(p.id, ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length)); }
      else { side.set(p.id, side.get(par)); wantY.set(p.id, wantY.get(par)); }
    }
  }
  let lastY = Math.max(0, ...[...wantY.values()]) + 120;
  for (const p of order) if (!depth.has(p.id)) { depth.set(p.id, 1); side.set(p.id, 'R'); wantY.set(p.id, lastY); lastY += 120; }

  /* Kästen: Anschlüsse zu Nachbarn, die weiter außen liegen, auf die rechte Seite (vom Board weg), alle übrigen links */
  const variants = new Map();
  for (const p of order) {
    if (!p.spec) continue;
    const dp = depth.get(p.id);
    const right = new Set();
    for (const s of signal) {
      const mine = s.members.filter((k) => partOf(k) === p);
      if (!mine.length) continue;
      const others = s.members.filter((k) => partOf(k) !== p).map((k) => depth.get(partOf(k).id) ?? 0);
      if (others.length && others.every((d) => d > dp)) for (const k of mine) right.add(p.pinKey(k));
    }
    const left = p.spec.pins.filter((q) => !right.has(q.key)), rightPins = p.spec.pins.filter((q) => right.has(q.key));
    const sig = p.spec.base + '|' + rightPins.map((q) => q.key).join(',');
    if (!variants.has(sig)) variants.set(sig, 'bl_' + p.spec.base + (rightPins.length ? '_' + variants.size : ''));
    p.sym = blockSymbol(variants.get(sig), p.spec.title, left, rightPins);
    customs.set(p.sym.def.id, p.sym.def);
  }

  /* Platzieren: je Seite und Tiefe eine Spalte, von oben nach unten ohne Überlappung */
  const extent = (p) => { let t = 0, b = 0; for (const q of p.sym.pins.values()) { t = Math.min(t, q.y); b = Math.max(b, q.y); } return { top: t - 36, bot: b + 36 }; };
  const groups = new Map();
  for (const p of order) { const key = side.get(p.id) + depth.get(p.id); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p); }
  let n = 1;
  const cid = () => 'c' + (++n);
  for (const [key, list] of groups) {
    list.sort((a, b) => wantY.get(a.id) - wantY.get(b.id));
    const sd = key[0], dp = +key.slice(1), x = (sd === 'R' ? 1 : -1) * (300 + (dp - 1) * 300);
    let bottom = -1e9;
    for (const p of list) {
      const ex = extent(p);
      let y = snap(wantY.get(p.id));
      if (y + ex.top < bottom + 40) y = snap(bottom + 40 - ex.top + 19);
      bottom = y + ex.bot;
      // Ausrichtung: der zum Vorgänger gehörende Anschluss soll zur Board-Seite zeigen
      const inbound = [];
      for (const s of signal) {
        if (!s.members.some((k) => partOf(k) === p)) continue;
        if (s.members.some((k) => { const q = partOf(k); return q !== p && (depth.get(q.id) ?? 0) < dp; })) for (const k of s.members) if (partOf(k) === p) inbound.push(p.sym.pins.get(p.pinKey(k)));
      }
      const wantLeft = sd === 'R';   // rechts vom Board: Eingang links
      const xs = inbound.map((q) => q.x).reduce((a, b) => a + b, 0);
      let mir = 0;
      if (p.sym.def) mir = sd === 'L' ? 1 : 0;   // Kästen haben ihre Eingänge links
      else if (inbound.length) mir = (wantLeft ? xs > 0 : xs < 0) ? 1 : 0;
      let rot = 0;
      if (p.sym.type === 'poti' && inbound.includes(p.sym.pins.get('W'))) { rot = sd === 'R' ? 270 : 90; mir = 0; }   // Schleifer zeigt zum Board
      p.comp = { id: cid(), type: p.sym.type, x, y, rot, mir, label: p.label, value: p.value, fs: 14 };
    }
  }

  /* Anschlusspositionen */
  const world = (k) => { const p = partOf(k), q = p.sym.pins.get(p.pinKey(k)); const [x, y] = xf(p.comp, q.x, q.y); const [dx, dy] = dirOf(p.comp, q.d); return { x, y, dx, dy, part: p, idx: [...p.sym.pins.keys()].indexOf(p.pinKey(k)) }; };

  const outComps = [board0.comp, ...order.map((p) => p.comp)], wires = [];
  let wn = 0;
  const wid = () => 'w' + (++wn);

  const verticals = new Map();   // x -> [[y1, y2], ...]: belegte senkrechte Abschnitte (Leitungskanäle und Symbole)
  const reserve = (x, y1, y2) => verticals.set(x, [...(verticals.get(x) || []), [y1, y2]]);

  /* Masse und Versorgung: Symbol am Anschluss */
  for (const [, pw] of power) {
    for (const k of pw.members) {
      const w = world(k);
      const stub = w.part.isBoard ? 40 + 40 * (w.idx % 2) : 40;
      const ex = w.x + w.dx * stub, ey = w.y + w.dy * stub;
      const dkey = `${w.dx},${w.dy}`;
      if (pw.kind === 'gnd') {
        const rot = { '0,-1': 180, '0,1': 0, '-1,0': 90, '1,0': 270 }[dkey] ?? 0;
        outComps.push({ id: cid(), type: 'gnd', x: ex, y: ey, rot, mir: 0, label: '', value: '', fs: 14 });
      } else {
        const vert = w.dx !== 0;
        outComps.push({ id: cid(), type: 'rail', x: vert ? ex : ex - 20, y: vert ? ey - 20 : ey, rot: vert ? 90 : 0, mir: 0, label: '', value: railValue(pw.kind), fs: 14, len: 2 });
      }
      for (const dx of [-20, 0, 20]) reserve(snap(ex) + dx, Math.min(w.y, ey) - 30, Math.max(w.y, ey) + 30);   // Signalleitungen sollen Symbole nicht kreuzen
      wires.push({ id: wid(), pts: [[w.x, w.y], [ex, ey]] });
    }
  }

  /* Signalleitungen: Anschluss -> Stummel -> senkrechter Kanal -> Stummel -> Anschluss */
  const free = (x, y1, y2) => !(verticals.get(x) || []).some(([a, b]) => !(y2 < a || y1 > b));
  const clean = (pts) => {
    const out = [];
    for (const p of pts) { if (out.length && out[out.length - 1][0] === p[0] && out[out.length - 1][1] === p[1]) continue; out.push(p); }
    for (let i = out.length - 2; i > 0; i--) { const a = out[i - 1], b = out[i], c = out[i + 1]; if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) out.splice(i, 1); }
    return out;
  };
  const route = (ka, kb) => {
    const a = world(ka), b = world(kb), SA = 20, SB = 20;
    const a1 = [a.x + a.dx * SA, a.y + a.dy * SA], b1 = [b.x + b.dx * SB, b.y + b.dy * SB];
    const y1 = Math.min(a1[1], b1[1]), y2 = Math.max(a1[1], b1[1]);
    let mid = [];
    if (a1[1] !== b1[1] && a1[0] !== b1[0]) {
      const lo = Math.min(a1[0], b1[0]), hi = Math.max(a1[0], b1[0]), m = (lo + hi) / 2;
      const cands = [];
      for (let x = Math.ceil((lo + 1) / G) * G; x < hi; x += G) cands.push(x);
      cands.sort((p, q) => Math.abs(p - m) - Math.abs(q - m));
      for (let k = 1; k <= 8; k++) cands.push(hi + k * G, lo - k * G);
      const xc = cands.find((x) => free(x, y1, y2)) ?? cands[0] ?? a1[0];
      reserve(xc, y1, y2);
      mid = [[xc, a1[1]], [xc, b1[1]]];
    }
    return clean([[a.x, a.y], a1, ...mid, b1, [b.x, b.y]]);
  };
  for (const s of signal) {
    const ks = [...s.members].sort((p, q) => { const a = world(p), b = world(q); return a.x - b.x || a.y - b.y; });
    for (let i = 0; i + 1 < ks.length; i++) wires.push({ id: wid(), pts: route(ks[i], ks[i + 1]) });
  }

  return { format: 'schaltplan-editor', version: 1, name, grid: 20, comps: outComps, wires, customs: [...customs.values()], n: n + wn };
}
