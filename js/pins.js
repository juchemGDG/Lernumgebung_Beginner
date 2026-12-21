// Pins der Aufgaben in Teil 2 je Board (rein, ohne DOM – geprüft in test/pins.test.mjs).
//
// Die Inhalte (Lektionen, Quizze, inhalte/boardlab/) sind für den ESP32 geschrieben: GPIO 25, 26, 27, 19, 23 –
// die gibt es auf dem ESP32 DevKit und auf dem D1 R32 (16 und 17 nicht auf jedem ESP32-Board; GPIO 32 und 33
// sind beim D1 R32 nur Lötpunkte). Der Pico 2 W hat keinen Anschluss GP23 und GP25; für ihn werden die Nummern
// beim Anzeigen übersetzt. 19 → 19 steht in der Liste, damit aus „GPIO 19“ auf dem Pico „GP19“ wird.

export const PICO_PIN = { 25: 16, 26: 17, 27: 18, 19: 19, 23: 21 };
const NUMMER = '(25|26|27|19|23)(?!\\d|[.,]\\d)';
/** Pins älterer Fassungen (Fußgängerampel an GPIO 32/33): in gemerkten Schaltungen für den Pico umsetzen. */
const ALT_PICO_PIN = { 32: 19, 33: 21 };

/** Inhalt (Text oder beliebig verschachtelte Daten) für das gewählte Board ('esp32' | 'pico'). Zahlen (z. B. x/y) bleiben. */
export function fuerBoard(wert, board) {
  if (board !== 'pico') return wert;
  if (typeof wert === 'string')
    return wert
      .replace(new RegExp(`(^|[^:])GPIO ?${NUMMER}`, 'g'), (_, davor, n) => `${davor}GP${PICO_PIN[n]}`)   // Aufschrift; „B:GPIO25“ bleibt ein BoardLab-Name
      .replace(new RegExp(`(^|[^\\d.,])(?<!ESP)${NUMMER}`, 'g'), (_, davor, n) => davor + PICO_PIN[n]);   // „ESP32“ bleibt
  if (Array.isArray(wert)) return wert.map((w) => fuerBoard(w, board));
  if (wert && typeof wert === 'object') return Object.fromEntries(Object.entries(wert).map(([k, w]) => [k, fuerBoard(w, board)]));
  return wert;
}

/**
 * Gemerkte Schaltung nach einem Wechsel vom ESP32 zum Pico: Hängt sie an Pins, die der Pico nicht hat (23, 25,
 * aus älteren Fassungen 32, 33), werden Drähte und Pin(…) im Programm umgesetzt. Umgekehrt ist nichts nötig
 * (GPIO 16–19 und 21 hat das ESP32 DevKit).
 */
export function projektFuerBoard(projekt, board) {
  const fehlt = /^B:GPIO(23|25|32|33)$/;
  if (board !== 'pico' || !projekt?.wires?.some((w) => fehlt.test(w.a) || fehlt.test(w.b))) return projekt;
  const nummer = (n) => PICO_PIN[n] ?? ALT_PICO_PIN[n];
  const draht = (k) => k.replace(/^B:GPIO(\d+)$/, (alt, n) => (nummer(n) == null ? alt : `B:GPIO${nummer(n)}`));
  return {
    ...projekt,
    wires: projekt.wires.map((w) => ({ ...w, a: draht(w.a), b: draht(w.b) })),
    code: (projekt.code || '').replace(/(\bPin\(\s*)(\d+)(?!\d)/g, (alt, davor, n) => (nummer(n) == null ? alt : davor + nummer(n))),
  };
}

/** SVG-Bild für das gewählte Board: nur die Beschriftung wird übersetzt, Maße und Koordinaten bleiben. */
export const svgFuerBoard = (svg, board) => svg.replace(/>[^<]+</g, (text) => fuerBoard(text, board));

/** Ersetzt im HTML einer Lektion die SVG-Bilder, in denen Pins stehen, durch die Fassung für das Board. */
export async function bilderFuerBoard(html, board) {
  if (board !== 'pico') return html;
  for (const url of new Set([...html.matchAll(/<img src="((?:\.\/)?bilder\/[^"]+\.svg)"/g)].map((m) => m[1]))) {
    const antwort = await fetch(url, { cache: 'no-cache' }).catch(() => null);
    if (!antwort?.ok) continue;   // dann bleibt das Bild, wie es ist
    const svg = await antwort.text();
    const neu = svgFuerBoard(svg, board);
    if (neu !== svg) html = html.replaceAll(`src="${url}"`, `src="data:image/svg+xml,${encodeURIComponent(neu).replace(/'/g, '%27')}"`);
  }
  return html;
}
