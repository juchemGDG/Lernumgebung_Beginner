// Pins der Aufgaben in Teil 2 je Board (rein, ohne DOM – geprüft in test/pins.test.mjs).
//
// Die Inhalte (Lektionen, Quizze, inhalte/boardlab/) sind für den ESP32 geschrieben: GPIO 25, 26, 27, 32, 33 –
// die gibt es auf praktisch jedem ESP32-Board (16 und 17 dagegen nicht). Der Pico 2 W hat keinen Anschluss
// GP25, GP32 und GP33; für ihn werden die Nummern beim Anzeigen übersetzt.
// Bilder mit Pin-Nummern gibt es zweimal: bilder/<name>-esp32.svg (darauf verweisen die Inhalte) und
// bilder/<name>-pico.svg (erzeugt mit npm run bilder:pico) – für den Pico wird der Dateiname umgesetzt.

export const PICO_PIN = { 25: 16, 26: 17, 27: 18, 32: 19, 33: 21 };
const NUMMER = '(25|26|27|32|33)(?!\\d|[.,]\\d)';

/** Inhalt (Text oder beliebig verschachtelte Daten) für das gewählte Board ('esp32' | 'pico'). Zahlen (z. B. x/y) bleiben. */
export function fuerBoard(wert, board) {
  if (board !== 'pico') return wert;
  if (typeof wert === 'string')
    return wert
      .replace(new RegExp(`(^|[^:])GPIO ?${NUMMER}`, 'g'), (_, davor, n) => `${davor}GP${PICO_PIN[n]}`)   // Aufschrift; „B:GPIO25“ bleibt ein BoardLab-Name
      // „B:GPIO25“ (BoardLab) ja, „ESP32“ und andere Wörter mit Zahl nein
      .replace(new RegExp(`(^|[^\\w.,]|GPIO)${NUMMER}`, 'g'), (_, davor, n) => davor + PICO_PIN[n])
      .replace(/-esp32\.svg\b/g, '-pico.svg');
  if (Array.isArray(wert)) return wert.map((w) => fuerBoard(w, board));
  if (wert && typeof wert === 'object') return Object.fromEntries(Object.entries(wert).map(([k, w]) => [k, fuerBoard(w, board)]));
  return wert;
}

/** SVG-Bild für den Pico: übersetzt wird nur der Text (Beschriftungen, Titel), nie Koordinaten wie x="25". */
export const svgFuerPico = (svg) => svg.replace(/>([^<]+)</g, (_, text) => `>${fuerBoard(text, 'pico')}<`);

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
