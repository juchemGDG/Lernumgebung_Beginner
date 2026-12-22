// circuit.js – kleiner Gleichstrom-Solver für BoardLab
// Wird sowohl im Worker (Pin.value() liest Pegel) als auch in der Oberfläche (LED-Helligkeit,
// Warnungen) verwendet. Reines ES-Modul, keine Abhängigkeiten.
//
// Modell: Knotenanalyse (nodal analysis) mit
//   - Widerständen, Tastern (geschlossen = 0,05 Ω), Potentiometern (zwei Teilwiderstände)
//   - LEDs als abschnittsweise lineare Diode (Schwellspannung Vf, Bahnwiderstand Rd)
//   - GPIO-Ausgang = Spannungsquelle 0 V / 3,3 V mit 25 Ω Innenwiderstand
//   - GPIO-Eingang mit optionalem Pull-up/-down (45 kΩ)
//   - PWM: Mittelung über die beiden Pegel (gewichtet mit dem Tastgrad)

export const VCC = 3.3;
export const VIN = 5.0;
const R_OUT = 25;        // Ω, Innenwiderstand eines GPIO-Ausgangs (vereinfacht)
const R_PULL = 45000;    // Ω, interner Pull-up/-down des ESP32 (ca. 45 kΩ)
const R_BTN = 0.05;      // Ω, geschlossener Taster
const R_POT_MIN = 0.5;     // Ω, Rest-Widerstand an den Endanschlägen des Potentiometers
const LED_RD = 8;        // Ω, differentieller Widerstand der LED im leitenden Zustand
const GMIN = 1e-9;       // S, verhindert singuläre Matrizen bei schwebenden Knoten

export const LED_COLORS = {
  red:    { vf: 1.9, rgb: [255, 40, 40],  name: 'rot' },
  yellow: { vf: 2.0, rgb: [255, 200, 20], name: 'gelb' },
  green:  { vf: 2.1, rgb: [40, 220, 70],  name: 'grün' },
  blue:   { vf: 2.9, rgb: [60, 110, 255], name: 'blau' },
  white:  { vf: 3.0, rgb: [250, 250, 245], name: 'weiß' },
};

/* ---------------------------------------------------------------- compile */

// net: { boardPins: {key:{kind:'gpio'|'gnd'|'3v3'|'vin'|'other', gpio?}},
//        components: [{id,type,t:[key,key],value?,color?,slot?}],
//        wires: [[keyA,keyB],...] }
export function compile(net) {
  const parent = new Map();
  const find = (k) => {
    if (!parent.has(k)) parent.set(k, k);
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r);
    let c = k;
    while (parent.get(c) !== r) { const n = parent.get(c); parent.set(c, r); c = n; }
    return r;
  };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };

  let gndKey = null, v33Key = null, vinKey = null;
  for (const [k, p] of Object.entries(net.boardPins)) {
    find(k);
    if (p.kind === 'gnd') { if (gndKey) union(gndKey, k); else gndKey = k; }
    if (p.kind === '3v3') { if (v33Key) union(v33Key, k); else v33Key = k; }
    if (p.kind === 'vin') { if (vinKey) union(vinKey, k); else vinKey = k; }
  }
  for (const c of net.components) for (const t of c.t) find(t);
  for (const [a, b] of net.wires) { find(a); find(b); union(a, b); }
  // Steckbrett: Löcher einer Gruppe sind leitend verbunden (components: {type:'breadboard', t:[alle Löcher], groups:[[Loch,...],...]})
  const holeKeys = new Set();
  for (const c of net.components) {
    if (c.type !== 'breadboard') continue;
    for (const k of c.t) holeKeys.add(k);
    for (const g of c.groups) for (let i = 1; i < g.length; i++) union(g[0], g[i]);
  }

  const warnings = [];
  const gndRoot = gndKey && find(gndKey);
  const v33Root = v33Key && find(v33Key);
  const vinRoot = vinKey && find(vinKey);
  if (gndRoot && v33Root && gndRoot === v33Root) warnings.push({ level: 'err', text: 'Kurzschluss: 3V3 ist direkt mit GND verbunden.' });
  if (gndRoot && vinRoot && gndRoot === vinRoot) warnings.push({ level: 'err', text: 'Kurzschluss: VIN (5 V) ist direkt mit GND verbunden.' });
  if (v33Root && vinRoot && v33Root === vinRoot) warnings.push({ level: 'err', text: 'Kurzschluss: VIN (5 V) ist mit 3V3 verbunden – das kann das Board zerstören.' });

  const nodeOfRoot = new Map();
  const nodeOf = (key) => {
    const r = find(key);
    if (!nodeOfRoot.has(r)) nodeOfRoot.set(r, nodeOfRoot.size);
    return nodeOfRoot.get(r);
  };
  const fixedByNode = new Map(); // node -> Spannung
  if (vinRoot) fixedByNode.set(nodeOf(vinKey), VIN);
  if (v33Root) fixedByNode.set(nodeOf(v33Key), VCC);
  if (gndRoot) fixedByNode.set(nodeOf(gndKey), 0); // GND zuletzt: gewinnt bei Kurzschluss

  const gpioNode = new Map();   // gpio -> Knoten
  const gpioKeys = new Map();   // gpio -> Schlüssel
  for (const [k, p] of Object.entries(net.boardPins)) {
    if (p.kind === 'gpio') { gpioNode.set(p.gpio, nodeOf(k)); gpioKeys.set(p.gpio, k); }
  }
  const res = [], leds = [], btns = [], pots = [], neos = [], servos = [], buzzers = [], i2c = [], pinmods = [], motors = [];
  for (const c of net.components) {
    if (c.type === 'breadboard') continue;
    const a = nodeOf(c.t[0]), b = nodeOf(c.t[1]);
    if (c.type === 'pinmod') {       // Modul an GPIO-Leitungen (Ultraschall, Joystick, ...): Anschlüsse nach Namen
      const nodes = {};
      for (const k of c.t) nodes[k.split(':')[1]] = nodeOf(k);
      pinmods.push({ id: c.id, chip: c.chip, slot: c.slot, vmin: c.vmin || 2.7, nodes, outs: (c.outs || []).map((n) => nodes[n]) });
      if (c.chip === 'drv8833') for (const n of Object.keys(nodes)) if (/^GND\d/.test(n)) res.push({ id: c.id + n, a: nodes[n], b: nodes.GND, r: 0.001 });   // die GND-Stifte der Platine sind verbunden
      if (c.chip.startsWith('acs758')) res.push({ id: c.id, a: nodes.IPP, b: nodes.IPM, r: 0.001 });   // Strompfad des Hall-Sensors (1 mΩ)
      continue;
    }
    if (c.type === 'i2cmod') { const ext = c.t.slice(4).map(nodeOf);      // Zusatzanschlüsse (ADS1015: A0..A3, INA219: VIN+, VIN-)
      const sclN = nodeOf(c.t[2]), sdaN = nodeOf(c.t[3]);
      for (const [addr, model] of (c.devs || [[c.addr, c.chip]])) i2c.push({ id: c.id, chip: model, addr, slot: c.slot, dslot: c.dslot, vcc: a, gnd: b, scl: sclN, sda: sdaN, ext });   // ein Modul kann mehrere Bausteine tragen (GY-261: Kompass + Beschleunigung)
      if (c.chip === 'ina219') res.push({ id: c.id, a: ext[0], b: ext[1], r: 0.1 });   // Shunt-Widerstand 0,1 Ω im Strompfad
      continue; }
    if (c.type === 'servo') { servos.push({ id: c.id, gnd: a, vcc: b, sig: nodeOf(c.t[2]) }); continue; }
    if (c.type === 'neopixel') { neos.push({ id: c.id, vcc: a, din: b, gnd: nodeOf(c.t[2]) }); continue; }
    if (c.type === 'pot') pots.push({ id: c.id, a, w: b, b: nodeOf(c.t[2]), r: Math.max(c.value || 10000, 1), slot: c.slot });
    if (c.type === 'resistor') res.push({ id: c.id, a, b, r: Math.max(c.value || 1, 1e-3) });
    else if (c.type === 'led') leds.push({ id: c.id, a, b, vf: c.vf ?? (LED_COLORS[c.color] || LED_COLORS.red).vf, iref: c.iref || 0.012, color: c.color || 'red' });
    else if (c.type === 'button' || c.type === 'arcade') btns.push({ id: c.id, a, b, slot: c.slot });
    else if (c.type === 'dcmotor') { res.push({ id: c.id, a, b, r: R_MOTOR }); motors.push({ id: c.id, a, b }); }
    else if (c.type === 'buzzer') {   // Last im Stromkreis: aktiver Buzzer ~330 Ω (ca. 10 mA), passiver (Piezo) ~2 kΩ
      const active = c.kind === 'active';
      res.push({ id: c.id, a, b, r: active ? 330 : 2000 });
      buzzers.push({ id: c.id, a, b, active, gpio: null });
    }
  }
  // Welcher GPIO treibt den Buzzer? Gesucht wird über Widerstände (z. B. Schutzwiderstand), nicht über feste Spannungen.
  const nodeGpio = new Map();
  for (const [g, n] of gpioNode) if (!nodeGpio.has(n)) nodeGpio.set(n, g);
  for (const bz of buzzers) {
    for (const start of [bz.a, bz.b]) {
      if (bz.gpio !== null || fixedByNode.has(start)) continue;
      const seen = new Set([start]), queue = [start];
      while (queue.length && bz.gpio === null) {
        const n = queue.shift();
        if (nodeGpio.has(n)) { bz.gpio = nodeGpio.get(n); break; }
        for (const r of res) {
          if (r.id === bz.id) continue;
          const o = r.a === n ? r.b : r.b === n ? r.a : -1;
          if (o >= 0 && !seen.has(o) && !fixedByNode.has(o)) { seen.add(o); queue.push(o); }
        }
      }
    }
  }
  // Module an GPIO-Leitungen: welcher GPIO hängt an welchem Anschluss (direkt oder über Widerstände, z. B. Spannungsteiler)
  const reachGpio = (start) => {
    if (nodeGpio.has(start)) return nodeGpio.get(start);
    if (fixedByNode.has(start)) return null;
    const seen = new Set([start]), queue = [start];
    while (queue.length) {
      const n = queue.shift();
      if (nodeGpio.has(n)) return nodeGpio.get(n);
      for (const r of res) {
        const o = r.a === n ? r.b : r.b === n ? r.a : -1;
        if (o >= 0 && !seen.has(o) && !fixedByNode.has(o)) { seen.add(o); queue.push(o); }
      }
    }
    return null;
  };
  for (const m of pinmods) {
    m.gpios = {}; m.direct = {};
    for (const [name, node] of Object.entries(m.nodes)) {
      if (name === 'VCC' || name === 'GND') continue;
      m.direct[name] = nodeGpio.has(node) ? nodeGpio.get(node) : null;
      m.gpios[name] = reachGpio(node);
    }
  }
  // Wie viele Anschlüsse hängen an einem Knoten? (für "schwebend"-Erkennung)
  const degree = new Map();
  for (const k of parent.keys()) {          // Steckbrett-Löcher zählen nicht als Anschluss; keine Knoten für unbenutzte Löcher
    if (holeKeys.has(k)) continue;
    const n = nodeOf(k); degree.set(n, (degree.get(n) || 0) + 1);
  }
  for (const [a, b] of net.wires) { /* Drähte zählen bereits über die Schlüssel */ }

  // Hinweise zur Verdrahtung (abschaltbar in der Oberfläche; level 'hint')
  const NAMES = { resistor: 'Widerstand', led: 'LED', button: 'Taster', arcade: 'Arcade-Taster', pot: 'Potentiometer', buzzer: 'Buzzer' };
  const lonely = (key) => (degree.get(nodeOf(key)) || 0) <= 1;   // am Leiter hängt nur dieser Anschluss selbst
  for (const c of net.components) {
    const name = NAMES[c.type];
    if (!name || c.internal) continue;   // fest eingebaute Teile (Onboard-LED) geben keine Hinweise
    const label = (k) => k.split(':')[1];
    const connected = c.t.filter((k) => !lonely(k));
    if (connected.length) {
      for (const k of c.t) if (lonely(k)) warnings.push({ level: 'hint', text: `${name} ${c.id}: Anschluss ${label(k)} ist mit nichts verbunden – der Stromkreis ist offen.` });
    }
    if (c.t.length === 2 && nodeOf(c.t[0]) === nodeOf(c.t[1]) && connected.length === 2) {
      warnings.push({ level: 'hint', text: `${name} ${c.id}: beide Anschlüsse liegen im selben Leiter (z. B. dieselbe Fünferreihe des Steckbretts oder derselbe Draht) – das Bauteil ist überbrückt, es fließt kein Strom hindurch.` });
    }
  }
  return { nodeCount: nodeOfRoot.size, degreeOf: (key) => degree.get(nodeOf(key)) || 0, nodeOf, fixedByNode, gpioNode, gpioKeys, res, leds, btns, pots, neos, servos, buzzers, i2c, pinmods, motors, timeDep: pinmods.some((m) => m.chip === 'puls'), degree, warnings };
}

/* --------------------------------------------------------------- solving */

function gauss(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-30) continue;
    if (p !== i) { [A[p], A[i]] = [A[i], A[p]]; [b[p], b[i]] = [b[i], b[p]]; }
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      if (f === 0) continue;
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = Math.abs(A[i][i]) < 1e-30 ? 0 : s / A[i][i];
  }
  return x;
}

// levels: Map gpio -> 0/1 (für alle Ausgangspins), gminTo: Spannung, zu der schwebende Knoten gezogen werden
// Elektrisches Verhalten der Module an GPIO-Leitungen: Widerstände und Spannungsquellen im Solver.
// v = Messwerte des Moduls (Regler), ctx.t = virtuelle Zeit in ms, ctx.vs = Versorgungsspannung des Moduls
const R_MOTOR = 10;   // Gleichstrommotor als Widerstand (Anlauf-/Lastbetrieb eines kleinen Getriebemotors)
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ELEC = {
  ky023(m, v, ctx) {          // Joystick: zwei Potentiometer (10 kΩ) zwischen VCC und GND, Taster nach GND
    for (const [pin, val] of [['VRX', v[0] ?? 50], ['VRY', v[1] ?? 50]]) {
      const s = clamp01(val / 100);
      ctx.stampG(m.nodes.VCC, m.nodes[pin], 1 / Math.max(10000 * (1 - s), 0.5));
      ctx.stampG(m.nodes[pin], m.nodes.GND, 1 / Math.max(10000 * s, 0.5));
    }
    if ((v[2] ?? 0) >= 0.5) ctx.stampG(m.nodes.SW, m.nodes.GND, 1 / R_BTN);
  },
  gy61(m, v, ctx) {           // ADXL335: ratiometrisch, 0 g = Vs/2, Empfindlichkeit 0,1·Vs je g (0,3 V/g bei 3 V), Ausgangswiderstand 32 kΩ
    const p = ((v[0] ?? 0) * Math.PI) / 180, r = ((v[1] ?? 0) * Math.PI) / 180, extra = v[2] ?? 0;
    const g = { X: -Math.sin(p), Y: Math.cos(p) * Math.sin(r), Z: Math.cos(p) * Math.cos(r) + extra };
    for (const k of ['X', 'Y', 'Z']) ctx.stampG(m.nodes[k], ctx.pseudo(Math.max(0, Math.min(ctx.vs, ctx.vs / 2 + 0.1 * ctx.vs * g[k]))), 1 / 32000);
  },
  puls(m, v, ctx) {           // Pulssensor: Ruhepegel Vs/2 plus Pulswelle mit einstellbarer Frequenz und Stärke
    const bpm = v[0] ?? 72, amp = (v[1] ?? 60) / 100;
    const phase = ((ctx.t / 1000) * bpm / 60) % 1;
    const wave = Math.exp(-(((phase - 0.15) / 0.045) ** 2)) + 0.4 * Math.exp(-(((phase - 0.42) / 0.08) ** 2)) - 0.136;
    ctx.stampG(m.nodes.SIGNAL, ctx.pseudo(Math.max(0, Math.min(ctx.vs, ctx.vs / 2 + 0.9 * amp * wave))), 1 / 1000);
  },
};
// DRV8833: zwei H-Brücken. xIN1/xIN2: 10 = vorwärts, 01 = rückwärts, 11 = Bremse (beide Ausgänge GND), 00 = Leerlauf; nSLEEP (SLP) low = aus
// (unbeschaltet: Pull-up auf dem Modul). Die Ausgänge sind Quellen mit 0,5 Ω; PWM-Mittelung übernimmt die Pegelkombinationen des Solvers.
ELEC.drv8833 = (m, v, ctx) => {
  if (ctx.vs < 2.7) return;
  if (ctx.wired('SLP') && !ctx.level('SLP')) return;
  for (const [i1, i2, o1, o2] of [['AIN1', 'AIN2', 'AO1', 'AO2'], ['BIN1', 'BIN2', 'BO1', 'BO2']]) {
    const a = ctx.level(i1), b = ctx.level(i2);
    if (!a && !b) continue;
    ctx.stampG(m.nodes[o1], ctx.pseudo(a && !b ? ctx.vhi : ctx.vlo), 2);
    ctx.stampG(m.nodes[o2], ctx.pseudo(b && !a ? ctx.vhi : ctx.vlo), 2);
  }
};
const ACS = { acs758_50b: [0.040, 0.5], acs758_50u: [0.060, 0.12], acs758_100b: [0.020, 0.5], acs758_200b: [0.010, 0.5] };   // V/A bei 5 V, Nullpunkt als Anteil von Vs
for (const [chip, [sens, zero]] of Object.entries(ACS)) {
  ELEC[chip] = (m, v, ctx) => {   // Hall-Stromsensor: Vout = Vs·zero + Empfindlichkeit·(Vs/5)·I (I per Regler)
    const out = ctx.vs * zero + sens * (ctx.vs / 5) * (v[0] ?? 0);
    ctx.stampG(m.nodes.VIOUT, ctx.pseudo(Math.max(0, Math.min(ctx.vs, out))), 1 / 100);
  };
}

function solveStatic(C, pinOf, pressed, env, outLevel, gminTo) {
  const pots = env.pots;
  const N = C.nodeCount;
  const fixed = new Array(N).fill(NaN);
  for (const [n, v] of C.fixedByNode) fixed[n] = v;
  const extra = [];           // zusätzliche feste Pseudo-Knoten (Quellspannungen)
  const pseudo = (v) => { extra.push(v); return N + extra.length - 1; };

  const stamps = [];          // {a,b,g,ioff}
  const stampG = (a, b, g, ioff = 0) => stamps.push({ a, b, g, ioff });

  for (const r of C.res) stampG(r.a, r.b, 1 / r.r);
  for (const b of C.btns) if (pressed[b.slot]) stampG(b.a, b.b, 1 / R_BTN);
  for (const p of C.pots) {   // Schleifer bei Stellung s (0..1): R*s zwischen Anschluss 1 und Schleifer, R*(1-s) bis Anschluss 2
    const s = Math.max(0, Math.min(1, (pots[p.slot] ?? 500) / 1000));
    stampG(p.a, p.w, 1 / Math.max(p.r * s, R_POT_MIN));
    stampG(p.w, p.b, 1 / Math.max(p.r * (1 - s), R_POT_MIN));
  }

  for (const m of C.pinmods) {
    const f = ELEC[m.chip];
    if (!f) continue;
    const f0 = fixed[m.nodes.VCC], g0 = fixed[m.nodes.GND];
    const vlo = Number.isNaN(g0) ? 0 : g0, vhi = Number.isNaN(f0) ? VCC : f0;
    const level = (name) => {   // Logikpegel an einem Eingang des Moduls: feste Spannung, GPIO-Ausgang, Pull-up; sonst 0 (Pull-down im Chip)
      const fv = fixed[m.nodes[name]];
      if (!Number.isNaN(fv)) return fv > VCC / 2 ? 1 : 0;
      const g = m.direct[name] ?? m.gpios[name];
      if (g == null) return 0;
      if (outLevel.has(g)) return outLevel.get(g) ? 1 : 0;
      return pinOf(g).pull === 1 ? 1 : 0;
    };
    const wired = (name) => (C.degree.get(m.nodes[name]) || 0) > 1;
    f(m, env.sens[m.slot] || [], { stampG, pseudo, t: env.t, vs: vhi - vlo, vhi, vlo, level, wired });
  }

  const srcs = []; // Ausgangsquellen für Strommessung
  for (const [gpio, node] of C.gpioNode) {
    const st = pinOf(gpio);
    if (st.mode === 2) {
      const v = (outLevel.get(gpio) ? VCC : 0);
      const p = pseudo(v);
      stampG(node, p, 1 / R_OUT);
      srcs.push({ gpio, node, p, v });
    } else if (st.pull === 1) stampG(node, pseudo(VCC), 1 / R_PULL);
    else if (st.pull === 2) stampG(node, pseudo(0), 1 / R_PULL);
  }

  const ledOn = C.leds.map(() => false);
  let V = null;
  for (let it = 0; it < 40; it++) {
    const all = N + extra.length;
    const fx = fixed.concat(extra);
    const idxOf = new Array(all).fill(-1);
    let nf = 0;
    for (let i = 0; i < all; i++) if (Number.isNaN(fx[i])) idxOf[i] = nf++;
    const A = Array.from({ length: nf }, () => new Array(nf).fill(0));
    const b = new Array(nf).fill(0);
    const addG = (x, y, g, ioff) => {
      // Strom, der aus x nach y fließt: g*(Vx-Vy) - ioff
      const ix = idxOf[x], iy = idxOf[y];
      if (ix >= 0) {
        A[ix][ix] += g;
        if (iy >= 0) A[ix][iy] -= g; else b[ix] += g * fx[y];
        b[ix] += ioff;
      }
      if (iy >= 0) {
        A[iy][iy] += g;
        if (ix >= 0) A[iy][ix] -= g; else b[iy] += g * fx[x];
        b[iy] -= ioff;
      }
    };
    for (const s of stamps) addG(s.a, s.b, s.g, s.ioff);
    C.leds.forEach((l, i) => { if (ledOn[i]) addG(l.a, l.b, 1 / LED_RD, vfOff(l)); });
    for (let i = 0; i < nf; i++) { A[i][i] += GMIN; b[i] += GMIN * gminTo; }
    const x = gauss(A, b);
    V = fx.map((v, i) => (idxOf[i] >= 0 ? x[idxOf[i]] : v));
    let changed = false;
    C.leds.forEach((l, i) => {
      const vd = V[l.a] - V[l.b];
      const want = ledOn[i] ? vd > l.vf - 0.02 : vd > l.vf + 0.001;
      if (want !== ledOn[i]) { ledOn[i] = want; changed = true; }
    });
    if (!changed) break;
  }
  const ledI = C.leds.map((l, i) => (ledOn[i] ? Math.max(0, (V[l.a] - V[l.b] - l.vf) / LED_RD) : 0));
  const pinI = new Map();
  for (const s of srcs) pinI.set(s.gpio, (s.v - V[s.node]) / R_OUT);
  return { V, ledI, pinI };
}
function vfOff(l) { return l.vf / LED_RD; }

// Auswertung für den aktuellen Zustand
// pinOf(gpio) -> {mode:0|1|2|3 (3 = analog/ADC), out:0|1, pull:0|1|2, duty:-1|0..65535}
// pressed: Array 0/1 je Taster-Slot; pots: Array Stellung 0..1000 je Poti-Slot
export function evaluate(C, pinOf, pressed, pots = [], sens = [], t = 0) {
  const env = { pots, sens, t };
  // PWM-Pins bestimmen
  const pwm = [];
  const staticOut = new Map();
  for (const gpio of C.gpioNode.keys()) {
    const st = pinOf(gpio);
    if (st.mode !== 2) continue;
    if (st.duty >= 0) {
      const d = st.duty / 65535;
      if (d <= 0) staticOut.set(gpio, 0);
      else if (d >= 1) staticOut.set(gpio, 1);
      else if (pwm.length < 4) pwm.push({ gpio, d });
      else staticOut.set(gpio, d >= 0.5 ? 1 : 0);
    } else staticOut.set(gpio, st.out ? 1 : 0);
  }
  const combos = [];
  const rec = (i, lv, w) => {
    if (i === pwm.length) { combos.push({ lv, w }); return; }
    const p = pwm[i];
    rec(i + 1, new Map(lv).set(p.gpio, 1), w * p.d);
    rec(i + 1, new Map(lv).set(p.gpio, 0), w * (1 - p.d));
  };
  rec(0, new Map(staticOut), 1);

  const nL = C.leds.length;
  const ledAvg = new Array(nL).fill(0), ledPeak = new Array(nL).fill(0);
  const pinPeak = new Map();
  const buzPeak = new Map();
  let Vavg = null;
  for (const cb of combos) {
    const r = solveStatic(C, pinOf, pressed, env, cb.lv, 0);
    if (!Vavg) Vavg = r.V.map(() => 0);
    r.V.forEach((v, i) => { Vavg[i] += v * cb.w; });
    r.ledI.forEach((i, k) => { ledAvg[k] += i * cb.w; if (cb.w > 0) ledPeak[k] = Math.max(ledPeak[k], i); });
    if (cb.w > 0) for (const bz of C.buzzers) buzPeak.set(bz.id, Math.max(buzPeak.get(bz.id) || 0, Math.abs(r.V[bz.a] - r.V[bz.b])));
    for (const [g, i] of r.pinI) if (cb.w > 0) pinPeak.set(g, Math.max(pinPeak.get(g) || -1e9, Math.abs(i)));
  }

  // Ausgänge versorgter Module treiben ihre Leitung (z. B. ECHO): kein "schwebender" Eingang
  const driven = new Set();
  for (const m of C.pinmods) if (Vavg[m.nodes.VCC] - Vavg[m.nodes.GND] >= m.vmin) for (const n of m.outs) driven.add(n);

  // Schwebende Eingänge erkennen: Knoten zusätzlich nach 3,3 V "ziehen"
  const floating = new Set();
  const inputsNoPull = [];
  for (const gpio of C.gpioNode.keys()) {
    const st = pinOf(gpio);
    if ((st.mode === 1 || st.mode === 3) && st.pull === 0 && !driven.has(C.gpioNode.get(gpio))) inputsNoPull.push(gpio);
  }
  if (inputsNoPull.length) {
    const first = combos[0];
    const hi = solveStatic(C, pinOf, pressed, env, first.lv, VCC);
    const lo = solveStatic(C, pinOf, pressed, env, first.lv, 0);
    for (const g of inputsNoPull) {
      const n = C.gpioNode.get(g);
      if (Math.abs(hi.V[n] - lo.V[n]) > 1.0) floating.add(g);
    }
  }

  const pinV = new Map(), pinLevel = new Map();
  for (const [gpio, n] of C.gpioNode) {
    pinV.set(gpio, Vavg[n]);
    pinLevel.set(gpio, Vavg[n] > VCC / 2 ? 1 : 0);
  }

  // NeoPixel: Versorgung und Datenleitung (die Pixel selbst sind keine Last im Solver)
  const neos = {};
  const warnings = C.warnings.slice();
  for (const nz of C.neos) {
    let gpio = null;
    for (const [g, n] of C.gpioNode) if (n === nz.din) { gpio = g; break; }
    const supply = Vavg[nz.vcc] - Vavg[nz.gnd];
    const powered = supply >= 2.7;
    neos[nz.id] = { supply, gpio, powered };
    if (gpio !== null && !powered) warnings.push({ level: 'warn', text: `NeoPixel ${nz.id}: keine Versorgung (${supply.toFixed(1).replace('.', ',')} V) – VCC an VIN (5 V) und GND an GND anschließen, sonst leuchtet nichts.` });
    else if (gpio !== null && supply < 4.5) warnings.push({ level: 'warn', text: `NeoPixel ${nz.id}: nur ${supply.toFixed(1).replace('.', ',')} V Versorgung – WS2812 sind für 5 V (VIN) gedacht, an 3,3 V arbeiten sie unzuverlässig.` });
    else if (powered && gpio === null) warnings.push({ level: 'warn', text: `NeoPixel ${nz.id}: DIN ist mit keinem GPIO verbunden – die Pixel bekommen keine Daten.` });
  }

  // Servo: Winkel aus der Pulsbreite des PWM-Signals (0,5 ms = 0°, 2,5 ms = 180°, Periode ca. 20 ms)
  const servos = {};
  for (const sv of C.servos) {
    let gpio = null;
    for (const [g, n] of C.gpioNode) if (n === sv.sig) { gpio = g; break; }
    const supply = Vavg[sv.vcc] - Vavg[sv.gnd];
    const powered = supply >= 3.8;
    let angle = null, pulse = null;
    if (gpio !== null) {
      const st = pinOf(gpio);
      if (st.mode === 2 && st.duty > 0 && st.duty < 65535 && st.freq > 0) {
        if (st.freq >= 30 && st.freq <= 100) {
          pulse = st.duty / 65535 * 1000 / st.freq;
          angle = Math.max(0, Math.min(180, (pulse - 0.5) / 2 * 180));
          if (pulse < 0.45 || pulse > 2.55) warnings.push({ level: 'warn', text: `Servo ${sv.id}: Pulsbreite ${pulse.toFixed(2).replace('.', ',')} ms liegt außerhalb von 0,5 … 2,5 ms – der Servo fährt an den Anschlag.` });
        } else warnings.push({ level: 'warn', text: `Servo ${sv.id}: PWM-Frequenz ${st.freq} Hz – Servos erwarten 50 Hz (PWM(pin, freq=50)), sonst bewegt er sich nicht.` });
      }
    }
    servos[sv.id] = { supply, gpio, powered, angle, pulse };
    if (gpio !== null && supply < 2.7) warnings.push({ level: 'warn', text: `Servo ${sv.id}: keine Versorgung (${supply.toFixed(1).replace('.', ',')} V) – braun an GND, rot an VIN (5 V).` });
    else if (gpio !== null && !powered) warnings.push({ level: 'warn', text: `Servo ${sv.id}: nur ${supply.toFixed(1).replace('.', ',')} V Versorgung – ein Servo braucht 4,8 … 6 V (VIN), an 3,3 V bewegt er sich nicht zuverlässig.` });
    else if (powered && gpio === null) warnings.push({ level: 'warn', text: `Servo ${sv.id}: Signalleitung (orange) ist mit keinem GPIO verbunden.` });
  }

  // I2C-Module: versorgt? mit GPIOs verbunden? (die Busteilnehmer selbst findet die Laufzeit über i2cFind)
  const i2cRes = {};
  for (const m of C.i2c) {
    const supply = Vavg[m.vcc] - Vavg[m.gnd];
    const powered = supply >= 2.7;
    const sclG = [...C.gpioNode].find(([, n]) => n === m.scl), sdaG = [...C.gpioNode].find(([, n]) => n === m.sda);
    i2cRes[m.id] = { supply, powered, scl: sclG ? sclG[0] : null, sda: sdaG ? sdaG[0] : null, inputs: m.ext.map((n) => Vavg[n] - Vavg[m.gnd]) };
    if ((sclG || sdaG) && !powered) warnings.push({ level: 'warn', text: `I²C-Modul ${m.id}: keine Versorgung (${supply.toFixed(1).replace('.', ',')} V) – VCC an 3V3, GND an GND anschließen, sonst antwortet es nicht.` });
    else if (supply > 3.6 && (sclG || sdaG)) warnings.push({ level: 'warn', text: `I²C-Modul ${m.id}: VCC liegt an ${supply.toFixed(1).replace('.', ',')} V. Die Pull-up-Widerstände auf dem Modul ziehen SDA und SCL dann auf diese Spannung, die GPIOs vertragen nur 3,3 V. Modul an 3V3 betreiben.` });
    else if (powered && sclG && !sdaG) warnings.push({ level: 'hint', text: `I²C-Modul ${m.id}: SDA ist mit keinem GPIO verbunden.` });
    else if (powered && sdaG && !sclG) warnings.push({ level: 'hint', text: `I²C-Modul ${m.id}: SCL ist mit keinem GPIO verbunden.` });
  }

  // Module an GPIO-Leitungen: Versorgung, Zuordnung der Anschlüsse zu GPIOs, Spannungen an den Anschlüssen
  const pinmodRes = {};
  for (const m of C.pinmods) {
    const supply = Vavg[m.nodes.VCC] - Vavg[m.nodes.GND];
    const powered = supply >= m.vmin;
    const pins = {}, volts = {};
    for (const [name, node] of Object.entries(m.nodes)) {
      if (name === 'VCC' || name === 'GND') continue;
      pins[name] = m.gpios[name];
      volts[name] = Vavg[node] - Vavg[m.nodes.GND];
    }
    const pullups = {};                         // Widerstand (bis 20 kΩ) zwischen Anschluss und VCC = Pull-up
    for (const [name, node] of Object.entries(m.nodes)) {
      if (name === 'VCC' || name === 'GND') continue;
      pullups[name] = C.res.some((r) => r.r <= 20000 && ((r.a === node && r.b === m.nodes.VCC) || (r.b === node && r.a === m.nodes.VCC)));
    }
    pinmodRes[m.id] = { supply, powered, pins, volts, pullups };
    const wired = Object.values(pins).some((g) => g !== null);
    if (wired && supply < 2.7) warnings.push({ level: 'warn', text: `Modul ${m.id}: keine Versorgung (${supply.toFixed(1).replace('.', ',')} V) – VCC und GND anschließen.` });
    else if (wired && !powered) warnings.push({ level: 'warn', text: `Modul ${m.id}: nur ${supply.toFixed(1).replace('.', ',')} V Versorgung – dieses Modul braucht mindestens ${String(m.vmin).replace('.', ',')} V (VIN) und antwortet sonst nicht.` });
    if (m.chip === 'hcsr04' && powered && supply > 4.5 && m.direct.ECHO !== null && m.direct.ECHO !== undefined)
      warnings.push({ level: 'warn', text: `Ultraschallmodul ${m.id}: Mit 5 V Versorgung liefert ECHO 5 V – der ESP32 verträgt an GPIO${m.direct.ECHO} nur 3,3 V. Spannungsteiler (z. B. 1 kΩ / 2 kΩ) oder Pegelwandler verwenden.` });
  }

  // Zwei Module mit gleicher Adresse am selben Bus stören sich (am echten Bus kommen verfälschte Antworten)
  const seenAddr = new Map();
  for (const m of C.i2c) {
    const key = `${m.scl}|${m.sda}|${m.addr}`;
    if (!i2cRes[m.id].powered || i2cRes[m.id].scl === null || i2cRes[m.id].sda === null) continue;
    if (seenAddr.has(key)) warnings.push({ level: 'warn', text: `I²C: ${seenAddr.get(key)} und ${m.id} haben dieselbe Adresse 0x${(m.addr || 0).toString(16).toUpperCase().padStart(2, '0')} am selben Bus – ein Modul braucht eine andere Adresse (Adresswahl/Jumper am Modul).` });
    else seenAddr.set(key, m.id);
  }

  // Buzzer: aktiv = Gleichspannung genügt (fester Ton), passiv = braucht PWM im Hörbereich
  const buzzers = {};
  for (const bz of C.buzzers) {
    const vpk = buzPeak.get(bz.id) || 0;
    const st = bz.gpio !== null ? pinOf(bz.gpio) : null;
    let hz = null, gain = 0;
    if (bz.active) {
      if (vpk > 2.0) { hz = 2700; gain = 1; }
    } else if (st && st.mode === 2 && st.duty > 0 && st.duty < 65535 && st.freq > 0) {
      if (st.freq >= 20 && st.freq <= 20000 && vpk > 1.0) { hz = st.freq; gain = Math.max(0.15, 1 - Math.abs(2 * st.duty / 65535 - 1)); }
    } else if (st && st.mode === 2 && vpk > 1.5) {
      warnings.push({ level: 'warn', text: `Buzzer ${bz.id} (passiv): Gleichspannung erzeugt keinen Ton – ein passiver Buzzer braucht ein PWM-Signal mit der gewünschten Frequenz (PWM(pin, freq=440, duty=512)).` });
    }
    buzzers[bz.id] = { gpio: bz.gpio, vpeak: vpk, hz, gain, sounding: hz !== null };
  }

  // Ergebnis + Warnungen
  const leds = {};
  C.leds.forEach((l, k) => {
    const mA = ledAvg[k] * 1000, peakMA = ledPeak[k] * 1000;
    const b = Math.min(1, Math.pow(Math.min(1, ledAvg[k] / l.iref), 0.6));
    leds[l.id] = { current: ledAvg[k], peak: ledPeak[k], brightness: b, over: peakMA > 30 };
    if (peakMA > 30) warnings.push({ level: 'err', text: `LED ${l.id}: ${peakMA.toFixed(0)} mA – viel zu viel (max. ca. 20 mA). Es fehlt ein Vorwiderstand oder er ist zu klein.` });
  });
  for (const [g, i] of pinPeak) {
    const mA = i * 1000;
    if (mA > 40) warnings.push({ level: 'err', text: `GPIO${g}: ${mA.toFixed(0)} mA am Ausgang – Kurzschluss? (max. 40 mA, empfohlen < 12 mA)` });
    else if (mA > 20) warnings.push({ level: 'warn', text: `GPIO${g}: ${mA.toFixed(0)} mA am Ausgang – an der oberen Belastungsgrenze.` });
  }
  const echoG = new Set(C.pinmods.map((m) => m.direct && m.direct.ECHO).filter((g) => g != null));
  for (const [g, v] of pinV) {   // Spannung an einem GPIO über 3,3 V (z. B. 5-V-Ausgang eines Sensors oder VIN direkt am Pin)
    if (v > 3.6 && !echoG.has(g)) warnings.push({ level: 'err', text: `GPIO${g} liegt auf ${v.toFixed(1).replace('.', ',')} V – die GPIOs vertragen nur 3,3 V und können Schaden nehmen. Spannungsteiler oder Pegelwandler verwenden bzw. nicht an VIN/5 V anschließen.` });
  }
  for (const [g, n] of C.gpioNode) {
    if (pinOf(g).mode === 2 && (C.degree.get(n) || 0) <= 1) warnings.push({ level: 'hint', text: `GPIO${g} ist als Ausgang gesetzt, aber mit keinem Bauteil verbunden.` });
  }
  for (const g of floating) {
    const n = C.gpioNode.get(g);
    const wired = (C.degree.get(n) || 0) > 1;
    if (pinOf(g).mode === 3) {
      warnings.push({ level: 'warn', text: wired
        ? `GPIO${g} (ADC) ist nicht über einen festen Weg mit einer Spannung verbunden – der Messwert ist undefiniert.`
        : `GPIO${g} (ADC) ist mit nichts verbunden – der Messwert ist undefiniert.` });
      continue;
    }
    warnings.push({ level: 'warn', text: wired
      ? `GPIO${g} (Eingang) schwebt zeitweise: ohne Pull-up/Pull-down ist der Pegel bei offenem Taster undefiniert. Tipp: Pin.PULL_UP verwenden.`
      : `GPIO${g} ist als Eingang ohne Pull-up/Pull-down konfiguriert und nicht verbunden – der Pegel ist undefiniert.` });
  }
  const motors = {};
  for (const mo of C.motors) {
    const vm = Vavg[mo.a] - Vavg[mo.b];
    motors[mo.id] = { v: vm, i: vm / R_MOTOR };
    for (const [g, n] of C.gpioNode) if ((n === mo.a || n === mo.b) && pinOf(g).mode === 2)
      warnings.push({ level: 'warn', text: `Motor ${mo.id} hängt direkt an GPIO${g}: Ein GPIO liefert höchstens 20 … 40 mA, ein Motor braucht ein Vielfaches. Einen Motortreiber (z. B. DRV8833) verwenden.` });
  }
  return { leds, neos, servos, buzzers, motors, i2c: i2cRes, pinmods: pinmodRes, pinV, pinLevel, pinI: pinPeak, floating, warnings, nodeV: (key) => Vavg[C.nodeOf(key)] };
}
