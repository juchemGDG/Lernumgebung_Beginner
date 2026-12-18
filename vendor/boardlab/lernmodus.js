// lernmodus.js – BoardLab eingebettet in eine Lernumgebung (iframe, gleiche Herkunft).
// Aufruf: index.html?lernmodus=1&board=esp32&teile=breadboard,led,resistor[&pyodide=../pfad/]
//
// Im Lernmodus
//   * zeigt die Bauteilleiste nur die erlaubten Teile (teile=…), Board-Auswahl, Beispiele, Bibliotheken,
//     Datei-Menü und Fußzeile sind ausgeblendet;
//   * speichert BoardLab das Projekt nicht selbst: die einbettende Seite bekommt jede Änderung
//     ({boardlab:'geaendert', projekt}) und gibt Projekte vor ({boardlab:'laden', projekt});
//   * meldet BoardLab den Zustand der Schaltung ({boardlab:'zustand', zustand}): Bauteile, Netze
//     (welche Anschlüsse leitend verbunden sind), Helligkeit der LEDs, Pins, Warnungen, Programmlauf
//     und den Verlauf, welche LEDs seit dem letzten Start wann leuchteten. Die Bewertung macht die
//     einbettende Seite – BoardLab bleibt aufgabenneutral.
//
// Nachrichten an BoardLab: {boardlab:'laden', projekt}, {boardlab:'zustand?', id}, {boardlab:'start'}, {boardlab:'stopp'}
// Nachrichten von BoardLab: {boardlab:'bereit'}, {boardlab:'python', bereit}, {boardlab:'geaendert', projekt},
//                           {boardlab:'zustand', id?, zustand}

export const LED_AN = 0.25;          // ab dieser Helligkeit gilt eine LED als „an“
export const VERLAUF_MAX = 400;      // so viele Zustandswechsel werden je Lauf gemerkt

/** Einstellungen aus der Adresse (URLSearchParams oder Suchtext). null = kein Lernmodus. */
export function leseLernmodus(search, bekannteTeile, bekannteBoards) {
  const q = new URLSearchParams(search);
  if (!q.has('lernmodus') || q.get('lernmodus') === '0') return null;
  const teile = (q.get('teile') || 'breadboard,led,resistor').split(',').map((t) => t.trim()).filter((t) => bekannteTeile.includes(t));
  const board = bekannteBoards.includes(q.get('board')) ? q.get('board') : null;
  const pyodide = q.get('pyodide');
  // nur relative Pfade derselben Herkunft (kein Laden fremder Skripte über die Adresse)
  const pyodideOk = pyodide && /^[\w./-]+\/$/.test(pyodide) && !pyodide.includes('//') ? pyodide : null;
  return { teile: teile.length ? teile : ['led', 'resistor'], board, pyodide: pyodideOk };
}

/** Bauteilleiste auf die erlaubten Teile beschränken (Gruppen ohne Teile entfallen). */
export function filterePalette(palette, teile) {
  return palette.map(({ group, items }) => ({ group, items: items.filter((i) => teile.includes(i)) })).filter((g) => g.items.length);
}

/**
 * Netze der Schaltung: Gruppen leitend verbundener Anschlüsse („D1:A“, „R1:2“, „B:GPIO15“, „B:GND1“ …).
 * Steckbrett-Löcher und interne Teile (Onboard-LED) werden weggelassen; nur Gruppen mit mindestens zwei Anschlüssen.
 */
export function netze(net, compiled) {
  const intern = new Set(net.components.filter((c) => c.internal).map((c) => c.id));
  const loecher = new Set(net.components.filter((c) => c.type === 'breadboard').flatMap((c) => c.t));
  const keys = [...Object.keys(net.boardPins), ...net.components.filter((c) => !intern.has(c.id) && c.type !== 'breadboard').flatMap((c) => c.t)];
  const gruppen = new Map();
  for (const k of keys) {
    if (loecher.has(k)) continue;
    const n = compiled.nodeOf(k);
    if (!gruppen.has(n)) gruppen.set(n, []);
    gruppen.get(n).push(k);
  }
  return [...gruppen.values()].filter((g) => g.length > 1).map((g) => g.sort());
}

/** Merkt, welche LEDs seit dem letzten Start wann leuchteten (nur Wechsel). */
export class LedVerlauf {
  constructor() { this.neu(0); }
  neu(t0) { this.t0 = t0; this.liste = []; this.letzt = null; this.voll = false; }
  /** leds: {id: {brightness}}; t: Zeit in ms. Liefert true, wenn sich die Menge der leuchtenden LEDs geändert hat. */
  melde(leds, t) {
    const an = Object.entries(leds).filter(([id, r]) => id !== 'OB' && r.brightness >= LED_AN).map(([id]) => id).sort();
    const key = an.join(',');
    if (key === this.letzt) return false;
    this.letzt = key;
    if (this.liste.length >= VERLAUF_MAX) { this.voll = true; return true; }
    this.liste.push({ t: Math.max(0, Math.round(t - this.t0)), an });
    return true;
  }
}
