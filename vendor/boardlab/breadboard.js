// breadboard.js – Geometrie und Verbindungslogik des Steckbretts (reine Daten, ohne DOM)
//
// Halbes Steckbrett, waagerecht: 30 Spalten, Reihen a-e (oben) und f-j (unten) mit Mittelsteg,
// dazu je zwei Längsschienen (+ und -) oben und unten. In jeder Spalte sind a-e miteinander
// verbunden und f-j miteinander (nicht über den Mittelsteg). Die Schienen laufen durch
// (optional in der Mitte getrennt).
//
// Lochkennungen: 'a1' ... 'j30', Schienen 'tp7' (oben +), 'tm7' (oben -), 'bp7' (unten +), 'bm7' (unten -).
// Alle Maße in Zeichenpixeln relativ zum Ursprung des Bauteils (= Loch tp1, oben links).

export const BB_PITCH = 16;            // Lochabstand; alle Bauteil-Anschlüsse liegen auf diesem Raster
export const BB_COLS = 30;
export const BB_ROWS_TOP = ['a', 'b', 'c', 'd', 'e'];
export const BB_ROWS_BOTTOM = ['f', 'g', 'h', 'i', 'j'];
export const BB_RAILS = ['tp', 'tm', 'bp', 'bm'];
export const BB_ROW_Y = { tp: 0, tm: 16, a: 48, b: 64, c: 80, d: 96, e: 112, f: 160, g: 176, h: 192, i: 208, j: 224, bp: 272, bm: 288 };
export const BB_W = (BB_COLS - 1) * BB_PITCH;   // 464
export const BB_H = BB_ROW_Y.bm;                // 288
export const BB_PAD = 24;                       // Rand der Platine um das Lochraster
export const BB_SPLIT_AFTER = 15;               // bei getrennten Schienen: Trennung nach Spalte 15

// id -> { x, y, row, col, dir }
export const BB_HOLES = {};
for (const row of [...BB_RAILS, ...BB_ROWS_TOP, ...BB_ROWS_BOTTOM]) {
  const upper = row === 'tp' || row === 'tm' || BB_ROWS_TOP.includes(row);
  for (let col = 1; col <= BB_COLS; col++) {
    BB_HOLES[row + col] = { x: (col - 1) * BB_PITCH, y: BB_ROW_Y[row], row, col, dir: upper ? [0, -1] : [0, 1] };
  }
}
export const BB_HOLE_IDS = Object.keys(BB_HOLES);

// Gruppen miteinander verbundener Löcher
export function bbGroups(split = false) {
  const groups = [];
  for (let col = 1; col <= BB_COLS; col++) {
    groups.push(BB_ROWS_TOP.map((r) => r + col));
    groups.push(BB_ROWS_BOTTOM.map((r) => r + col));
  }
  for (const rail of BB_RAILS) {
    const cols = Array.from({ length: BB_COLS }, (_, i) => i + 1);
    if (split) {
      groups.push(cols.filter((c) => c <= BB_SPLIT_AFTER).map((c) => rail + c));
      groups.push(cols.filter((c) => c > BB_SPLIT_AFTER).map((c) => rail + c));
    } else groups.push(cols.map((c) => rail + c));
  }
  return groups;
}

// Ganzzahlige Schlüssel für Positionsvergleiche (Bauteile sitzen exakt auf dem Raster)
export const posKey = (x, y) => Math.round(x) + ',' + Math.round(y);

// Nächstes Loch zu einem Punkt (lokale Koordinaten) innerhalb von maxDist, sonst null
export function nearestHole(lx, ly, maxDist) {
  let best = null, bd = maxDist;
  for (const id of BB_HOLE_IDS) {
    const h = BB_HOLES[id];
    const d = Math.hypot(h.x - lx, h.y - ly);
    if (d <= bd) { bd = d; best = id; }
  }
  return best;
}
