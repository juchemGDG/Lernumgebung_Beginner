// Bilder der Würfelwelt für die Lektionen (bilder/kubi-*.png), gezeichnet mit js/kubix-bild.js –
// also genau so, wie Kubi in den Aufgaben aussieht. Dazu der Weg, den das Programm nimmt, mit Marken.
//
// Erzeugen: npm run bilder (tools/baue-kubix-bilder.py öffnet tools/kubix-bilder.html und speichert die PNGs).
// Ansehen: npm start, dann http://localhost:8766/tools/kubix-bilder.html
//
// Eine Szene: Welt (breite × tiefe, Gras, goldene Felder, Blöcke als [x, y, material, anzahl]), Kubis Start
// und die Befehle des Programms – ausgeführt wie in kubix (bauen vor Kubi, eine Stufe rauf oder runter).
// Befehle: ['gehe', n], ['rechts'], ['links'], ['baue', material], ['sage', text]. Als Objekt mit „marke“
// bekommt ein Befehl eine Marke im Bild: bei gehe neben der Strecke (seite: 'unten' legt sie unter statt
// neben den Weg), bei Drehungen in die Ecke, bei baue auf den Block (seite: 'block' legt sie vorne auf den
// Block, für mehrere Marken an einem Turm), bei sage neben die Blase.
// Der Weg wird ohne Unterbrechung gezeichnet, bis Kubi sich dreht; dann beginnt ein neuer Pfeil.
// Szenen so anlegen, dass Kubi nicht hinter hohen Blöcken steht (Kubi wird zuletzt gezeichnet).

import { KubixBild } from '../js/kubix-bild.js';

const NORDEN = 0, OSTEN = 1, SUEDEN = 2;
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
    breite: 3, tiefe: 3,
    start: { x: 0, y: 2, richtung: NORDEN },
    befehle: [1, 2, 3, 4].flatMap((runde) => [
      { befehl: ['gehe', 2], marke: String(runde) },
      { befehl: ['rechts'] },
    ]).concat([{ befehl: ['sage', 'Fertig!'] }]),
  },
  // Lektion „Übereinander bauen“ – Zeilen 1 bis 3: jeder Stein kommt auf den vorigen
  'kubi-turm': {
    breite: 3, tiefe: 3,
    start: { x: 1, y: 2, richtung: NORDEN },
    befehle: ['1', '2', '3'].map((marke) => ({ befehl: ['baue', 'stein'], marke, seite: 'block' })),
  },
  // Lektion „Zählen und verschachteln“ – Türme aus 1, 2, 3 Blöcken rund um Kubi, die Marken zeigen hoehe
  'kubi-tuerme': {
    breite: 3, tiefe: 3,
    start: { x: 1, y: 1, richtung: SUEDEN },
    befehle: [1, 2, 3].flatMap((hoehe) => [
      ...Array.from({ length: hoehe }, (_, i) => ({ befehl: ['baue', 'holz'], marke: i === hoehe - 1 ? String(hoehe) : undefined })),
      { befehl: ['rechts'] },
    ]),
  },
  // Lektion „Zählen und verschachteln“ (Akkordeon) – innen 3 × bauen und gehen, außen 2 Durchgänge (Marken)
  'kubi-verschachtelt': {
    breite: 4, tiefe: 4,
    start: { x: 0, y: 3, richtung: OSTEN },
    geist: true,
    befehle: [1, 2].flatMap((seite) => [0, 1, 2].flatMap((i) => [
      { befehl: ['baue', 'stein'] },
      { befehl: ['gehe', 1], marke: i === 1 ? String(seite) : undefined },
    ]).concat([{ befehl: ['links'] }])),
  },
  // Lektion „if und else“ – Zeile 3 (gehe) oder Zeile 5 (drehe_links), je nachdem, was vor Kubi ist
  'kubi-falls': {
    breite: 3, tiefe: 4, gold: [[0, 1]], bloecke: [[2, 0, 'stein', 2]],
    start: { x: 2, y: 3, richtung: NORDEN },
    geist: true,
    befehle: [
      { befehl: ['gehe', 2], marke: '3' },
      { befehl: ['links'], marke: '5' },
      { befehl: ['gehe', 2], marke: '3' },
    ],
  },
  // Lektion „while“ – Durchgänge 1 bis 3, dann ist vorne eine Mauer
  'kubi-solange': {
    breite: 3, tiefe: 5, bloecke: [[1, 0, 'stein', 2]],
    start: { x: 1, y: 4, richtung: NORDEN },
    geist: true,
    befehle: ['1', '2', '3'].map((marke) => ({ befehl: ['gehe', 1], marke, seite: 'unten' }))
      .concat([{ befehl: ['sage', 'Stopp!'] }]),
  },
  // Lektion „Solange … nicht“ – Durchgänge 1 und 2 (drehen), dann ist vorne frei
  'kubi-solange-nicht': {
    breite: 3, tiefe: 4, bloecke: [[1, 0, 'stein', 2], [0, 1, 'stein', 2]],
    start: { x: 1, y: 1, richtung: NORDEN },
    geist: true,
    befehle: [{ befehl: ['links'], marke: '1' }, { befehl: ['links'], marke: '2' }, { befehl: ['gehe', 2] }],
  },
  // Lektion „Variablen“ – die Marken zeigen den Wert von schritte nach jedem Schritt
  'kubi-zaehler': {
    breite: 5, tiefe: 3,
    start: { x: 0, y: 1, richtung: OSTEN },
    geist: true,
    befehle: ['1', '2', '3', '4'].map((marke) => ({ befehl: ['gehe', 1], marke, seite: 'unten' }))
      .concat([{ befehl: ['sage', '4'] }]),
  },
  // Lektion „Funktionen“ – zwei Aufrufe von turm() (Zeilen 6 und 10), zwei gleiche Türme
  'kubi-funktion': {
    breite: 3, tiefe: 3,
    start: { x: 0, y: 2, richtung: NORDEN },
    geist: true,
    befehle: [
      { befehl: ['baue', 'ziegel'] }, { befehl: ['baue', 'ziegel'] }, { befehl: ['baue', 'ziegel'], marke: '6' },
      { befehl: ['rechts'] },
      { befehl: ['gehe', 2] },
      { befehl: ['links'] },
      { befehl: ['baue', 'ziegel'] }, { befehl: ['baue', 'ziegel'] }, { befehl: ['baue', 'ziegel'], marke: '10' },
    ],
  },
};

function welt({ breite, tiefe, gold = [], bloecke = [] }) {
  const spalten = Array.from({ length: breite }, (_, x) =>
    Array.from({ length: tiefe }, (_, y) => [gold.some(([gx, gy]) => gx === x && gy === y) ? 'gold' : 'gras']));
  for (const [x, y, material, anzahl = 1] of bloecke)
    for (let i = 0; i < anzahl; i++) spalten[x][y].push(material);
  return { breite, tiefe, max_hoehe: 12, spalten };   // die nötige Höhe rechnet KubixBild selbst aus
}

/** Spielt die Befehle in der Welt durch: Wege (Punkte [x, y, z] je Feld), Marken und Kubis Ende. */
function ablauf(szene, w) {
  let { x, y, richtung } = szene.start;
  const hoehe = (fx, fy) => w.spalten[fx]?.[fy]?.length ?? 0;
  const wege = [], marken = [];
  let weg = null, sagt = null;
  for (const { befehl: [art, wert], marke, seite } of szene.befehle) {
    const [vx, vy] = VORNE[richtung];
    if (art === 'gehe') {
      if (!weg) wege.push((weg = [[x, y, hoehe(x, y)]]));
      const von = [x, y, hoehe(x, y)];
      for (let i = 0; i < (wert ?? 1); i++) {
        x += vx;
        y += vy;
        if (!hoehe(x, y)) throw new Error(`Szene: Kubi verlässt die Welt bei (${x}|${y})`);
        weg.push([x, y, hoehe(x, y)]);
      }
      if (marke) marken.push({ text: marke, strecke: [von, [x, y, hoehe(x, y)]], seite });
    } else if (art === 'rechts' || art === 'links') {
      weg = null;
      const rein = VORNE[richtung];
      richtung = (richtung + (art === 'rechts' ? 1 : 3)) % 4;
      const raus = VORNE[richtung];
      // Marke in die freie Ecke: vorwärts weiter, entgegen der neuen Richtung
      if (marke) marken.push({ text: marke, punkt: [x + 0.42 * (rein[0] - raus[0]), y + 0.42 * (rein[1] - raus[1]), hoehe(x, y)] });
    } else if (art === 'baue') {
      w.spalten[x + vx][y + vy].push(wert);
      const z = hoehe(x + vx, y + vy);
      // vorne auf dem Block: Mitte der senkrechten Kante, die zum Betrachter zeigt
      if (marke) marken.push({ text: marke, punkt: seite === 'block' ? [x + vx + 0.5, y + vy + 0.5, z - 0.5] : [x + vx, y + vy, z] });
    } else if (art === 'sage') {
      sagt = String(wert);
      if (marke) marken.push({ text: marke, blase: true });
    }
  }
  return { wege, marken, ende: { x, y, richtung, sagt, z: hoehe(x, y) } };
}

export function zeichneSzene(canvas, szene) {
  const bild = new KubixBild(canvas);
  const w = welt(szene);
  const { wege, marken, ende } = ablauf(szene, w);   // baut dabei in w
  const figur = (f, z, sagt = null) => ({ name: 'Kubi', x: f.x, y: f.y, z, richtung: f.richtung, sagt });
  bild.zeige(w, []);   // nur die Welt (mit allem, was das Programm gebaut hat)
  const g = bild.g;
  const P = ([x, y, z]) => bild.proj(x + 0.5, y + 0.5, z);

  // Weg: weiße Linie mit dunklem Rand, Pfeilspitze am Ende jeder Strecke
  const linie = (punkte, breite, farbe) => {
    g.beginPath();
    punkte.map(P).forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.lineWidth = breite;
    g.strokeStyle = farbe;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
  };
  for (const weg of wege) linie(weg, 9, 'rgba(20,30,40,.35)');
  for (const weg of wege) linie(weg, 5, '#ffffff');
  for (const weg of wege) {
    const [ax, ay] = P(weg.at(-2)), [bx, by] = P(weg.at(-1));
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
  const start = szene.start;
  const startZ = w.spalten[start.x][start.y].length;
  if (szene.geist) {
    g.globalAlpha = 0.4;
    bild.figur(figur(start, startZ));
    g.globalAlpha = 1;
  }
  const am_ende = figur(ende, ende.z, ende.sagt);
  bild.figur(am_ende);
  if (ende.sagt != null) bild.sprechblase(am_ende);

  // Marken: neben den Weg, weg von seiner Mitte
  const punkte = wege.flat().map(P);
  const mitte = punkte.length
    ? [punkte.reduce((s, q) => s + q[0], 0) / punkte.length, punkte.reduce((s, q) => s + q[1], 0) / punkte.length]
    : [0, 0];
  const markenOrte = marken.map((m) => {
    if (m.strecke) {
      const [[ax, ay], [bx, by]] = m.strecke.map(P);
      const l = Math.hypot(bx - ax, by - ay);
      let [nx, ny] = [(by - ay) / l, -(bx - ax) / l];
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      const weg = m.seite === 'unten' ? ny < 0 : nx * (mx - mitte[0]) + ny * (my - mitte[1]) < 0;
      if (weg) [nx, ny] = [-nx, -ny];
      return [mx + nx * 20, my + ny * 20];
    }
    if (m.blase) {
      g.font = '600 17px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      const breite = g.measureText(ende.sagt).width + 20;
      const [bx, by] = bild.proj(ende.x + 0.5, ende.y + 0.5, ende.z + 1.25);
      return [bx - breite / 2 - 18, by - 8 - 15];
    }
    return P(m.punkt);
  });
  marken.forEach((m, i) => {
    const [mx, my] = markenOrte[i];
    g.beginPath();
    g.arc(mx, my, 11, 0, Math.PI * 2);
    g.fillStyle = '#1f2937';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `700 ${m.text.length > 1 ? 12 : 13}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(m.text, mx, my + 1);
  });

  // Zuschneiden: oben nur so viel Himmel, wie Welt, Kubi, Sprechblase und Marken brauchen
  let oben = Infinity;
  for (let x = 0; x < w.breite; x++)
    for (let y = 0; y < w.tiefe; y++) oben = Math.min(oben, bild.proj(x, y, w.spalten[x][y].length)[1]);
  oben = Math.min(oben, bild.proj(ende.x + 0.5, ende.y + 0.5, ende.z + 1.1)[1]);
  if (szene.geist) oben = Math.min(oben, bild.proj(start.x + 0.5, start.y + 0.5, startZ + 1.1)[1]);
  if (ende.sagt != null) oben = Math.min(oben, bild.proj(ende.x + 0.5, ende.y + 0.5, ende.z + 1.25)[1] - 38);
  for (const [, my] of markenOrte) oben = Math.min(oben, my - 13);
  oben = Math.max(0, oben - 16);
  const unten = Math.min(bild.mass.h, bild.proj(szene.breite, szene.tiefe, 0)[1] + 16);
  const dpr = canvas.width / bild.mass.w;
  const ausschnitt = g.getImageData(0, Math.round(oben * dpr), canvas.width, Math.round((unten - oben) * dpr));
  canvas.height = ausschnitt.height;
  canvas.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
  canvas.getContext('2d').putImageData(ausschnitt, 0, 0);
}
