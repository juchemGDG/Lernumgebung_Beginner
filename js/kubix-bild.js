// Darstellung der kubix-Würfelwelt auf einem Canvas – Übertragung von kubix/render.py
// (gleiche Maße, Farben und Figur). Spielt die Schlüsselbilder aus kubix.beobachte ab.
//
//   const bild = new KubixBild(canvas)
//   bild.zeige(welt, figuren)                       – Startzustand sofort zeigen
//   await bild.abspielen(ereignisse, {tempo, beiText})  – Bilder animiert abspielen
//   bild.ueberspringen()                            – sofort zum Ende

const TW = 64, TH = 32, BH = 32, PX = 4, RAND = 10, RAND_ABSTAND = 40;

export const MATERIALIEN = {
  gras: [[106, 176, 76], [139, 99, 66], [106, 176, 76]],
  erde: [[139, 99, 66], [139, 99, 66], null],
  stein: [[128, 132, 140], [128, 132, 140], null],
  sand: [[224, 208, 152], [224, 208, 152], null],
  holz: [[176, 132, 78], [160, 118, 68], null],
  ziegel: [[184, 86, 68], [184, 86, 68], null],
  schnee: [[242, 246, 252], [230, 236, 246], null],
  gold: [[244, 204, 64], [244, 204, 64], null],
  wasser: [[74, 134, 214], [74, 134, 214], null],
};

export function fenstergroesse(breite, tiefe, maxHoehe) {
  const ox = RAND_ABSTAND + Math.floor((tiefe * TW) / 2);
  const oy = RAND_ABSTAND + maxHoehe * BH + 40;
  const w = Math.floor(((breite + tiefe) * TW) / 2) + 2 * RAND_ABSTAND;
  const h = oy + Math.floor(((breite + tiefe) * TH) / 2) + RAND_ABSTAND;
  return { w, h, ox, oy };
}

const farbe = (rgb, f = 1) => {
  const [r, g, b] = rgb.map((v) => Math.max(0, Math.min(255, Math.floor(v * f))));
  return `rgb(${r},${g},${b})`;
};

// kleiner, fester Zufallsgenerator (gleiches Rauschen bei jedem Aufruf)
function zufall(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const flaechenCache = new Map();

/** Die drei sichtbaren Flächen eines Blocks als kleine Canvas (mit Pixel-Rauschen). */
function flaechen(material) {
  if (flaechenCache.has(material)) return flaechenCache.get(material);
  const [oben, seite, rand] = MATERIALIEN[material] || MATERIALIEN.stein;
  const rnd = zufall(material);
  const A = [TW / 2, 0], B = [TW, TH / 2], C = [TW / 2, TH], D = [0, TH / 2];
  const polys = {
    oben: [A, B, C, D],
    links: [D, C, [C[0], C[1] + BH], [D[0], D[1] + BH]],
    rechts: [B, C, [C[0], C[1] + BH], [B[0], B[1] + BH]],
  };
  const licht = { oben: 1.0, links: 0.8, rechts: 0.6 };
  const hoehe = TH + BH;
  const ergebnis = {};
  for (const [name, poly] of Object.entries(polys)) {
    const c = new OffscreenCanvasOderCanvas(TW, hoehe);
    const g = c.getContext('2d');
    const grund = name === 'oben' ? oben : seite;
    g.save();
    pfad(g, poly);
    g.clip();
    for (let cy = 0; cy < hoehe; cy += PX)
      for (let cx = 0; cx < TW; cx += PX) {
        const mx = cx + PX / 2, my = cy + PX / 2;
        let basis = grund;
        if (name !== 'oben' && rand) {
          const kante = name === 'links' ? D[1] + mx / 2 : C[1] - (mx - C[0]) / 2;
          if (my - kante < RAND) basis = rand;
        }
        g.fillStyle = farbe(basis, licht[name] * (1 + (rnd() * 0.12 - 0.06)));
        g.fillRect(cx, cy, PX, PX);
      }
    g.restore();
    g.strokeStyle = farbe(grund, licht[name] * 0.6);
    g.lineWidth = 1;
    pfad(g, poly.map(([x, y]) => [Math.min(Math.max(x, 0.5), TW - 0.5), Math.min(Math.max(y, 0.5), hoehe - 0.5)]));
    g.stroke();
    ergebnis[name] = c;
  }
  flaechenCache.set(material, ergebnis);
  return ergebnis;
}

function OffscreenCanvasOderCanvas(w, h) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}

function pfad(g, punkte) {
  g.beginPath();
  punkte.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

// Teile der Figur: [vorne_von, vorne_bis, seite_von, seite_bis, z_von, z_bis, Farbe]
const FELL = [150, 156, 168], FELL_DUNKEL = [104, 110, 122];
const TEILE = [
  [-0.10, 0.10, -0.24, -0.04, 0.00, 0.22, FELL_DUNKEL],
  [-0.10, 0.10, 0.04, 0.24, 0.00, 0.22, FELL_DUNKEL],
  [-0.18, 0.18, -0.26, 0.26, 0.22, 0.58, FELL],
  [-0.21, 0.21, -0.25, 0.25, 0.58, 0.98, [166, 172, 184]],
  [-0.06, 0.06, -0.38, -0.20, 0.78, 1.06, FELL_DUNKEL],
  [-0.06, 0.06, 0.20, 0.38, 0.78, 1.06, FELL_DUNKEL],
  [0.21, 0.28, -0.07, 0.07, 0.64, 0.78, [40, 40, 48]],
  [0.21, 0.24, -0.19, -0.11, 0.82, 0.90, [30, 30, 40]],
  [0.21, 0.24, 0.11, 0.19, 0.82, 0.90, [30, 30, 40]],
];
const VORNE = [[0, -1], [1, 0], [0, 1], [-1, 0]];

const kopie = (welt) => ({ ...welt, spalten: welt.spalten.map((s) => s.map((st) => [...st])) });

export class KubixBild {
  /** himmel: false lässt den Himmel durchsichtig (die Seite malt ihn dahinter, über die ganze Fläche) und
   *  schneidet ihn oben auf das Nötige zu, damit die Welt in einer niedrigen Bühne möglichst groß ist. */
  constructor(canvas, { himmel = true } = {}) {
    this.canvas = canvas;
    this.himmel = himmel;
    this.g = canvas.getContext('2d');
    this.welt = null;
    this.figuren = [];
    this.lauf = null;
  }

  zeige(welt, figuren) {
    this.ueberspringen();
    this.welt = kopie(welt);
    this.figuren = figuren.map((f) => ({ ...f }));
    this.hoeheNoetig = noetigeHoehe(this.welt, []);
    this.platzOben = noetigerPlatz(this.welt, []);
    this.groesse();
    this.zeichne(this.figuren);
  }

  groesse() {
    // Über der Welt nur so viel Himmel wie nötig (kubix reserviert max_hoehe Blöcke)
    const hoehe = Math.min(this.welt.max_hoehe, this.hoeheNoetig ?? this.welt.max_hoehe);
    const { w, h, ox, oy } = fenstergroesse(this.welt.breite, this.welt.tiefe, hoehe);
    const zuViel = this.himmel ? 0 : Math.max(0, oy - this.platzOben);
    this.mass = { w, h: h - zuViel, ox, oy: oy - zuViel };
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(this.mass.h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(this.mass.h * dpr);
      this.canvas.style.aspectRatio = `${w} / ${this.mass.h}`;
    }
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Übernimmt ein Schlüsselbild in den Zustand (ohne zu zeichnen). */
  uebernimm(bild) {
    if (bild.welt) {
      this.welt = kopie(bild.welt);
      this.groesse();
    }
    if (bild.spalten && this.welt)
      for (const [k, stapel] of Object.entries(bild.spalten)) {
        const [x, y] = k.split(',').map(Number);
        this.welt.spalten[x][y] = [...stapel];
      }
    this.figuren = bild.figuren.map((f) => ({ ...f }));
  }

  /**
   * Spielt die Ereignisse ab. beiText(text) wird aufgerufen, sobald eine Ausgabe an der Reihe ist.
   * Gibt ein Promise zurück, das am Ende (oder nach ueberspringen()) erfüllt wird.
   */
  abspielen(ereignisse, { tempo = 1, beiText = () => {} } = {}) {
    this.ueberspringen();
    const neu = ereignisse.find((e) => e.welt)?.welt;
    const hoehe = noetigeHoehe(neu || this.welt, ereignisse);
    const platz = noetigerPlatz(neu || this.welt, ereignisse);
    if ((hoehe !== this.hoeheNoetig || platz !== this.platzOben) && this.welt) {
      this.hoeheNoetig = hoehe;
      this.platzOben = platz;
      this.groesse();
    }
    return new Promise((fertig) => {
      const lauf = { i: 0, abbrechen: false, fertig, ereignisse, beiText };
      this.lauf = lauf;
      const naechstes = () => {
        if (lauf.abbrechen) return;
        while (lauf.i < ereignisse.length) {
          const e = ereignisse[lauf.i++];
          if (e.art === 'text') { beiText(e.text); continue; }
          const vorher = this.figuren.map((f) => ({ ...f }));
          this.uebernimm(e);
          const dauer = (e.dauer || 0) * 1000 / tempo;
          if (dauer <= 0) continue;
          const start = performance.now();
          const schritt = (jetzt) => {
            if (lauf.abbrechen) return;
            const t = Math.min(1, (jetzt - start) / dauer);
            this.zeichne(zwischen(vorher, this.figuren, t));
            if (t < 1) requestAnimationFrame(schritt);
            else naechstes();
          };
          requestAnimationFrame(schritt);
          return;
        }
        this.zeichne(this.figuren);
        this.lauf = null;
        fertig();
      };
      naechstes();
    });
  }

  get laeuft() {
    return !!this.lauf;
  }

  ueberspringen() {
    const lauf = this.lauf;
    if (!lauf) return;
    lauf.abbrechen = true;
    while (lauf.i < lauf.ereignisse.length) {
      const e = lauf.ereignisse[lauf.i++];
      if (e.art === 'text') lauf.beiText(e.text);
      else this.uebernimm(e);
    }
    this.lauf = null;
    this.zeichne(this.figuren);
    lauf.fertig();
  }

  // --- Zeichnen ------------------------------------------------------------------------------

  zeichne(figuren) {
    const g = this.g, welt = this.welt;
    if (!welt) return;
    const { w, h, ox, oy } = this.mass;
    if (this.himmel) {
      const verlauf = g.createLinearGradient(0, 0, 0, h);
      verlauf.addColorStop(0, 'rgb(150,200,240)');
      verlauf.addColorStop(1, 'rgb(220,240,250)');
      g.fillStyle = verlauf;
      g.fillRect(0, 0, w, h);
    } else g.clearRect(0, 0, w, h);

    const sortiert = [...figuren].sort((a, b) => a.x + a.y - (b.x + b.y));
    let i = 0;
    for (let d = 0; d < welt.breite + welt.tiefe - 1; d++) {
      for (let x = Math.max(0, d - welt.tiefe + 1); x <= Math.min(welt.breite - 1, d); x++) {
        const y = d - x;
        welt.spalten[x][y].forEach((material, z) => this.block(x, y, z, material));
      }
      // Figur nach der Diagonale zeichnen, die ihr Feld oder das Zielfeld enthält
      while (i < sortiert.length && sortiert[i].x + sortiert[i].y <= d + 1e-6) this.figur(sortiert[i++]);
    }
    while (i < sortiert.length) this.figur(sortiert[i++]);
    for (const f of sortiert) if (f.sagt != null) this.sprechblase(f);
  }

  hoehe(x, y) {
    const w = this.welt;
    return x >= 0 && x < w.breite && y >= 0 && y < w.tiefe ? w.spalten[x][y].length : 0;
  }

  block(x, y, z, material) {
    const { ox, oy } = this.mass;
    const fl = flaechen(material);
    const px = ox + ((x - y) * TW) / 2 - TW / 2;
    const py = oy + ((x + y) * TH) / 2 - (z + 1) * BH;
    if (this.hoehe(x, y + 1) <= z) this.g.drawImage(fl.links, px, py);
    if (this.hoehe(x + 1, y) <= z) this.g.drawImage(fl.rechts, px, py);
    if (z === this.welt.spalten[x][y].length - 1) this.g.drawImage(fl.oben, px, py);
  }

  proj(x, y, z) {
    const { ox, oy } = this.mass;
    return [ox + ((x - y) * TW) / 2, oy + ((x + y) * TH) / 2 - z * BH];
  }

  quader(x0, x1, y0, y1, z0, z1, rgb) {
    const P = (x, y, z) => this.proj(x, y, z);
    const g = this.g;
    const flaeche = (punkte, f) => {
      pfad(g, punkte);
      g.fillStyle = farbe(rgb, f);
      g.fill();
      g.strokeStyle = g.fillStyle;     // schließt feine Lücken zwischen den Flächen
      g.lineWidth = 0.5;
      g.stroke();
    };
    flaeche([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], 1.0);
    flaeche([P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], 0.8);
    flaeche([P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z0)], 0.6);
  }

  figur(f) {
    const [vx, vy] = VORNE[f.richtung % 4];
    const sx = -vy, sy = vx;
    const g = this.g;
    // Schatten
    const [mx, my] = this.proj(f.x + 0.5, f.y + 0.5, f.z);
    g.fillStyle = 'rgba(0,0,0,0.27)';
    g.beginPath();
    g.ellipse(mx, my, TW / 4, TH / 4, 0, 0, Math.PI * 2);
    g.fill();
    const zf = f.z + (f.huepf || 0);
    const teile = TEILE.map(([fv0, fv1, s0, s1, z0, z1, rgb]) => {
      const xs = [f.x + 0.5 + fv0 * vx + s0 * sx, f.x + 0.5 + fv1 * vx + s1 * sx].sort((a, b) => a - b);
      const ys = [f.y + 0.5 + fv0 * vy + s0 * sy, f.y + 0.5 + fv1 * vy + s1 * sy].sort((a, b) => a - b);
      return { k: xs[0] + xs[1] + ys[0] + ys[1], z0, xs, ys, z1, rgb };
    });
    teile.sort((a, b) => a.k - b.k || a.z0 - b.z0);
    for (const t of teile) this.quader(t.xs[0], t.xs[1], t.ys[0], t.ys[1], zf + t.z0, zf + t.z1, t.rgb);
  }

  sprechblase(f) {
    const g = this.g;
    const text = String(f.sagt);
    g.font = '600 17px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const breite = Math.min(g.measureText(text).width, this.mass.w - 40);
    const [bx, by] = this.proj(f.x + 0.5, f.y + 0.5, f.z + 1.25 + (f.huepf || 0));
    const w = breite + 20, h = 30;
    let x = bx - w / 2, y = by - 8 - h;
    x = Math.max(2, Math.min(this.mass.w - w - 2, x));
    y = Math.max(2, y);
    g.fillStyle = '#fff';
    g.strokeStyle = 'rgb(60,60,70)';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x, y, w, h, 10);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(bx - 6, y + h - 1);
    g.lineTo(bx, y + h + 8);
    g.lineTo(bx + 6, y + h - 1);
    g.fill();
    g.stroke();
    g.fillRect(bx - 5, y + h - 3, 10, 3);
    g.fillStyle = 'rgb(30,30,40)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x + w / 2, y + h / 2 + 1, breite);
  }
}

/** Pixel über der hinteren Ecke, damit in der Welt und in allen folgenden Bildern auf jedem Feld noch Kubi mit
 *  Sprechblase Platz hat. Felder weiter vorne liegen tiefer im Bild und brauchen weniger. */
function noetigerPlatz(welt, ereignisse) {
  const KUBI_MIT_BLASE = 1.4 * BH + 42;   // wie in sprechblase(): 1,25 Blöcke, Hüpfen, Abstand, Blase und Rand
  let platz = 0;
  const feld = (x, y, stapel) => {
    platz = Math.max(platz, stapel.length * BH + KUBI_MIT_BLASE - ((x + y + 1) * TH) / 2);
  };
  welt.spalten.forEach((spalte, x) => spalte.forEach((stapel, y) => feld(x, y, stapel)));
  for (const e of ereignisse)
    for (const [k, stapel] of Object.entries(e.spalten || {})) feld(...k.split(',').map(Number), stapel);
  return Math.ceil(platz);
}

/** Höchster Turm (in Blöcken) in der Welt und in allen folgenden Bildern, plus Platz für Kubi und Sprechblase. */
function noetigeHoehe(welt, ereignisse) {
  let max = 1;
  const pruefe = (stapel) => (max = Math.max(max, stapel.length));
  welt?.spalten.forEach((sp) => sp.forEach(pruefe));
  for (const e of ereignisse) {
    if (e.welt) e.welt.spalten.forEach((sp) => sp.forEach(pruefe));
    if (e.spalten) Object.values(e.spalten).forEach(pruefe);
  }
  return max + 1;
}

/** Zwischenzustand der Figuren bei t (0..1) – mit Hüpfen beim Gehen und Drehen zur Hälfte. */
export function zwischen(vorher, nachher, t) {
  return nachher.map((n, i) => {
    const v = vorher[i];
    if (!v) return n;
    const bewegt = v.x !== n.x || v.y !== n.y || v.z !== n.z;
    return {
      ...n,
      x: v.x + (n.x - v.x) * t,
      y: v.y + (n.y - v.y) * t,
      z: v.z + (n.z - v.z) * t,
      huepf: bewegt ? Math.sin(Math.PI * t) * 0.12 : 0,
      richtung: t >= 0.5 ? n.richtung : v.richtung,
    };
  });
}
