// Bilder der Würfelwelt für die Lektionen (bilder/kubi-*.png), gezeichnet mit js/kubix-bild.js –
// also genau so, wie Kubi in den Aufgaben aussieht. Dazu der Weg, den das Programm nimmt, mit Marken.
//
// Erzeugen: npm run bilder (tools/baue-kubix-bilder.py öffnet tools/kubix-bilder.html und speichert die PNGs).
// Ansehen: npm start, dann http://localhost:8766/tools/kubix-bilder.html
//
// Eine Szene: Welt (breite × tiefe, Gras, goldene Felder), Kubis Start und die Befehle des Programms.
// Befehle: ['gehe', n], ['rechts'], ['links'], ['sage', text]; als Objekt mit „marke“ bekommt der Befehl
// eine nummerierte Marke im Bild (bei gehe neben der Strecke, bei Drehungen an der Ecke, bei sage neben der Blase);
// seite: 'unten' legt die Marke einer Strecke unter statt neben den Weg (wenn dort Kubi steht).

import { KubixBild } from '../js/kubix-bild.js';

const NORDEN = 0;
const VORNE = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // wie in kubix: 0 Norden, 1 Osten, 2 Süden, 3 Westen

export const SZENEN = {
  // Lektion „Ein Programm ist eine Folge von Befehlen“ – Zeilen 1 bis 4 des Beispiels
  'kubi-folge': {
    breite: 4, tiefe: 3, gold: [[2, 0]],
    start: { x: 1, y: 2, richtung: NORDEN },
    geist: true,
    befehle: [
      { befehl: ['gehe', 2], marke: '1' },
      { befehl: ['rechts'], marke: '2' },
      { befehl: ['gehe', 1], marke: '3', seite: 'unten' },
      { befehl: ['sage', 'Angekommen!'], marke: '4' },
    ],
  },
  // Lektion „Die for-Schleife“ – die Marken zählen die Durchgänge
  'kubi-schleife': {
    breite: 3, tiefe: 3, gold: [],
    start: { x: 0, y: 2, richtung: NORDEN },
    geist: false,
    befehle: [1, 2, 3, 4].flatMap((runde) => [
      { befehl: ['gehe', 2], marke: String(runde) },
      { befehl: ['rechts'] },
    ]).concat([{ befehl: ['sage', 'Fertig!'] }]),
  },
};

function welt({ breite, tiefe, gold }) {
  const spalten = Array.from({ length: breite }, (_, x) =>
    Array.from({ length: tiefe }, (_, y) => [gold.some(([gx, gy]) => gx === x && gy === y) ? 'gold' : 'gras']));
  return { breite, tiefe, max_hoehe: 3, spalten };
}

/** Spielt die Befehle durch: Wegpunkte (Feldmitten) und Marken. */
function ablauf(szene) {
  let { x, y, richtung } = szene.start;
  const strecken = [], marken = [];
  let sagt = null;
  for (const { befehl: [art, wert], marke, seite } of szene.befehle) {
    if (art === 'gehe') {
      const [vx, vy] = VORNE[richtung];
      const von = [x, y];
      x += vx * wert;
      y += vy * wert;
      strecken.push([von, [x, y]]);
      if (marke) marken.push({ text: marke, strecke: [von, [x, y]], seite });
    } else if (art === 'rechts' || art === 'links') {
      const rein = VORNE[richtung];
      richtung = (richtung + (art === 'rechts' ? 1 : 3)) % 4;
      const raus = VORNE[richtung];
      // Marke in die freie Ecke: vorwärts weiter, entgegen der neuen Richtung
      if (marke) marken.push({ text: marke, feld: [x + 0.42 * (rein[0] - raus[0]), y + 0.42 * (rein[1] - raus[1])] });
    } else if (art === 'sage') {
      sagt = wert;
      if (marke) marken.push({ text: marke, blase: true });
    }
  }
  return { strecken, marken, ende: { x, y, richtung, sagt } };
}

export function zeichneSzene(canvas, szene) {
  const bild = new KubixBild(canvas);
  const w = welt(szene);
  const figur = (f, sagt = null) => ({ name: 'Kubi', x: f.x, y: f.y, z: 1, richtung: f.richtung, sagt });
  const { strecken, marken, ende } = ablauf(szene);
  bild.zeige(w, []);   // nur die Welt
  const g = bild.g;
  const P = ([x, y]) => bild.proj(x + 0.5, y + 0.5, 1);

  // Weg: weiße Linie mit dunklem Rand, Pfeilspitze am Ende jeder Strecke
  const linie = (a, b, breite, farbe) => {
    g.beginPath();
    g.moveTo(...P(a));
    g.lineTo(...P(b));
    g.lineWidth = breite;
    g.strokeStyle = farbe;
    g.lineCap = 'round';
    g.stroke();
  };
  for (const [a, b] of strecken) linie(a, b, 9, 'rgba(20,30,40,.35)');
  for (const [a, b] of strecken) linie(a, b, 5, '#ffffff');
  for (const [a, b] of strecken) {
    const [ax, ay] = P(a), [bx, by] = P(b);
    const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l;
    const sx = bx - ux * 14, sy = by - uy * 14;   // Spitze kurz vor der Feldmitte (dort steht ggf. Kubi)
    g.beginPath();
    g.moveTo(sx + ux * 8, sy + uy * 8);
    g.lineTo(sx - ux * 6 - uy * 8, sy - uy * 6 + ux * 8);
    g.lineTo(sx - ux * 6 + uy * 8, sy - uy * 6 - ux * 8);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.strokeStyle = 'rgba(20,30,40,.45)';
    g.lineWidth = 1.5;
    g.fill();
    g.stroke();
  }

  // Kubi: blass am Start (falls er sich bewegt hat), kräftig am Ende mit Sprechblase
  if (szene.geist) {
    g.globalAlpha = 0.4;
    bild.figur(figur(szene.start));
    g.globalAlpha = 1;
  }
  const am_ende = figur(ende, ende.sagt);
  bild.figur(am_ende);
  if (ende.sagt != null) bild.sprechblase(am_ende);

  // Marken: neben den Weg, weg von seiner Mitte
  const punkte = strecken.flat().map(P);
  const mitte = [punkte.reduce((s, q) => s + q[0], 0) / punkte.length, punkte.reduce((s, q) => s + q[1], 0) / punkte.length];
  for (const m of marken) {
    let mx, my;
    if (m.strecke) {
      const [[ax, ay], [bx, by]] = m.strecke.map(P);
      const l = Math.hypot(bx - ax, by - ay);
      let [nx, ny] = [(by - ay) / l, -(bx - ax) / l];
      [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      const weg = m.seite === 'unten' ? ny < 0 : nx * (mx - mitte[0]) + ny * (my - mitte[1]) < 0;
      if (weg) [nx, ny] = [-nx, -ny];
      [mx, my] = [mx + nx * 20, my + ny * 20];
    } else if (m.blase) {
      g.font = '600 17px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      const breite = g.measureText(String(ende.sagt)).width + 20;
      const [bx, by] = bild.proj(ende.x + 0.5, ende.y + 0.5, 1 + 1.25);
      mx = bx - breite / 2 - 18;
      my = by - 8 - 15;
    } else {
      [mx, my] = P(m.feld);
    }
    g.beginPath();
    g.arc(mx, my, 11, 0, Math.PI * 2);
    g.fillStyle = '#1f2937';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = '700 13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(m.text, mx, my + 1);
  }

  // Zuschneiden: oben nur so viel Himmel, wie Kubi und Sprechblase brauchen
  const [, weltOben] = bild.proj(0, 0, 1);
  const [, kubiOben] = bild.proj(ende.x + 0.5, ende.y + 0.5, 2.1);
  const blaseOben = ende.sagt != null ? bild.proj(ende.x + 0.5, ende.y + 0.5, 2.25)[1] - 38 : Infinity;
  const oben = Math.max(0, Math.min(weltOben, kubiOben, blaseOben) - 16);
  const unten = Math.min(bild.mass.h, bild.proj(szene.breite, szene.tiefe, 0)[1] + 16);
  const dpr = canvas.width / bild.mass.w;
  const ausschnitt = g.getImageData(0, Math.round(oben * dpr), canvas.width, Math.round((unten - oben) * dpr));
  canvas.height = ausschnitt.height;
  canvas.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
  canvas.getContext('2d').putImageData(ausschnitt, 0, 0);
}
