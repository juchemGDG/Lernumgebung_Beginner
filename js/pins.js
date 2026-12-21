// Pins der Aufgaben in Teil 2 je Board (rein, ohne DOM – geprüft in test/pins.test.mjs).
//
// Die Inhalte (Lektionen, Quizze, inhalte/boardlab/) sind für den ESP32 geschrieben: GPIO 25, 26, 27, 32, 33 –
// die gibt es auf praktisch jedem ESP32-Board (16 und 17 dagegen nicht). Der Pico 2 W hat keinen Anschluss
// GP25, GP32 und GP33; für ihn werden die Nummern beim Anzeigen übersetzt.

export const PICO_PIN = { 25: 16, 26: 17, 27: 18, 32: 19, 33: 21 };
const NUMMER = '(25|26|27|32|33)(?!\\d|[.,]\\d)';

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
 * Gemerkte Schaltung nach einem Wechsel vom ESP32 zum Pico: Hängt sie an Pins, die der Pico nicht hat, werden
 * Drähte und Pin(…) im Programm umgesetzt. Umgekehrt ist nichts nötig (GPIO 16–19 und 21 hat das ESP32 DevKit).
 */
export function projektFuerBoard(projekt, board) {
  if (board !== 'pico' || !projekt?.wires?.some((w) => /^B:GPIO(25|32|33)$/.test(w.a) || /^B:GPIO(25|32|33)$/.test(w.b))) return projekt;
  return {
    ...projekt,
    wires: fuerBoard(projekt.wires, board),
    code: (projekt.code || '').replace(new RegExp(`(\\bPin\\(\\s*)${NUMMER}`, 'g'), (_, davor, n) => davor + PICO_PIN[n]),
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
