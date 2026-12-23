// Kompendium „Kubis Befehle“: Seite #/befehle – und dieselben Bausteine für das PDF (tools/befehle-druck.html).
// Inhalt: inhalte/befehle.json, erzeugt und mit kubix geprüft von tools/baue-befehle.py (npm run befehle).

import { inline, maskiere } from './markdown.js';
import { highlight } from './editor/highlight.js';
import { KubixBild, MATERIALIEN } from './kubix-bild.js';

export const PDF = 'inhalte/kubis-befehle.pdf';

let daten = null;
export async function ladeBefehle(basis = '') {
  if (!daten) {
    const antwort = await fetch(`${basis}inhalte/befehle.json`, { cache: 'no-cache' });
    if (!antwort.ok) throw new Error('Das Kompendium konnte nicht geladen werden.');
    daten = await antwort.json();
  }
  return daten;
}

export const code = (text) => `<pre class="code syntax"><code>${highlight(text)}</code></pre>`;
const aufruf = (text) => `<code class="syntax">${highlight(text)}</code>`;

/** Die Bilder eines Befehls oder Beispiels nebeneinander; gezeichnet werden sie von zeichneBefehle(). */
const bilderReihe = (id, bilder, pfeil) => `<div class="befehl-bilder">${bilder.map((x, i) => `<figure>
    <canvas role="img" data-satz="${id}" data-bild="${i}" aria-label="${maskiere(x.alt)}"></canvas>
    <figcaption>${maskiere(x.titel)}${x.antwort ? ` <span class="befehl-antwort">${maskiere(x.antwort)}</span>` : ''}</figcaption>
  </figure>`).join(pfeil ? '<span class="pfeil" aria-hidden="true">→</span>' : '')}</div>`;

/** Ein Befehl als Karte: Aufruf, was er tut, zwei Bilder (vorher/nachher oder zwei Fälle mit Antwort). */
export function befehlKarte(b, ebene = 3) {
  const ausgabe = b.ausgabe ? `<div class="befehl-ausgabe"><span>Ausgabe</span><pre>${maskiere(b.ausgabe)}</pre></div>` : '';
  // Das Beispiel nur zeigen, wenn es nicht wortgleich im Kopf der Karte steht
  const beispiel = b.beispiel && b.beispiel !== b.aufruf ? `<div class="befehl-beispiel">${code(b.beispiel)}</div>` : '';
  return `<article class="befehl" id="befehl-${b.id}">
      <h${ebene} class="befehl-aufruf">${aufruf(b.aufruf)}</h${ebene}>
      <p class="befehl-kurz">${maskiere(b.kurz)}</p>
      <p class="befehl-text">${inline(b.text)}</p>
      ${beispiel}${ausgabe}${b.bilder ? bilderReihe(b.id, b.bilder, !!b.beispiel) : ''}
    </article>`;
}

/** Zeichnet alle Bilder in `wurzel`. Alle Bilder einer Gruppe bekommen denselben engen Ausschnitt, damit man
 *  vorher und nachher vergleichen kann und die Karten einer Reihe auf gleicher Höhe liegen. */
export function zeichneBefehle(wurzel, d) {
  const saetze = [...d.gruppen.map((g) => g.befehle), [{ id: 'gold', bilder: d.gold.bilder }],
    ...d.bausteine.map((b, i) => [{ id: `baustein-${i}`, bilder: b.bilder }])];
  for (const satz of saetze) {
    const bilder = satz.flatMap(({ id, bilder: liste = [] }) => liste.map((x, i) => ({ ...x,
      ziel: wurzel.querySelector(`canvas[data-satz="${id}"][data-bild="${i}"]`) }))).filter((x) => x.ziel);
    if (bilder.length) zeichneSatz(bilder);
  }
}

function zeichneSatz(bilder) {
  const RAND = 9;
  const welten = bilder.map((x) => {
    const bild = new KubixBild(document.createElement('canvas'), { himmel: false });
    bild.zeige(x.welt, x.figuren);
    return bild;
  });
  const hoehe = Math.max(...welten.map((x) => x.hoeheNoetig)), platz = Math.max(...welten.map((x) => x.platzOben));
  const kasten = [Infinity, Infinity, 0, 0];
  for (const bild of welten) {
    bild.hoeheNoetig = hoehe;
    bild.platzOben = platz;
    bild.groesse();
    bild.zeichne(bild.figuren);
    const { width: w, height: h } = bild.canvas;
    const { data } = bild.g.getImageData(0, 0, w, h);
    for (let i = 3, n = 0; i < data.length; i += 4, n++) {
      if (!data[i]) continue;
      const x = n % w, y = (n - x) / w;
      kasten[0] = Math.min(kasten[0], x); kasten[1] = Math.min(kasten[1], y);
      kasten[2] = Math.max(kasten[2], x + 1); kasten[3] = Math.max(kasten[3], y + 1);
    }
  }
  const rand = RAND * welten[0].canvas.width / welten[0].mass.w;
  const [x, y, w, h] = [kasten[0] - rand, kasten[1] - rand, kasten[2] - kasten[0] + 2 * rand, kasten[3] - kasten[1] + 2 * rand].map(Math.round);
  bilder.forEach(({ ziel }, i) => {
    ziel.width = w;
    ziel.height = h;
    ziel.getContext('2d').drawImage(welten[i].canvas, -x, -y);
  });
}

/** Ein Block als SVG (Farben aus kubix-bild.js): bleibt im PDF in jeder Größe scharf. */
export function block(material) {
  const [oben, seite, rand] = MATERIALIEN[material];
  const f = (rgb, hell) => `rgb(${rgb.map((v) => Math.min(255, Math.floor(v * hell))).join()})`;
  const flaeche = (punkte, farbe) => `<path d="M${punkte}Z" fill="${farbe}" stroke="rgb(0 0 0/.28)" stroke-width=".8" stroke-linejoin="round"/>`;
  return `<svg class="block" viewBox="-1 -1 66 66" aria-hidden="true">${flaeche('32 0 64 16 32 32 0 16', f(oben, 1))}` +
    `${flaeche('0 16 32 32 32 64 0 48', f(seite, .82))}${flaeche('32 32 64 16 64 48 32 64', f(seite, .64))}` +
    (rand ? `<path d="M0 16 32 32v10L0 26Z" fill="${f(rand, .82)}"/><path d="M32 32 64 16v10L32 42Z" fill="${f(rand, .64)}"/>` : '') + '</svg>';
}

export const materialListe = (d) => `<ul class="materialien">${d.materialien.map((m) =>
  `<li>${block(m.name)}<code>"${m.name}"</code>${m.hinweis ? `<small>${maskiere(m.hinweis)}</small>` : ''}</li>`).join('')}</ul>`;

export const goldKasten = (d, ebene = 3) => `<aside class="gold-kasten"><div><h${ebene}>${maskiere(d.gold.titel)}</h${ebene}>
  <p>${inline(d.gold.text)}</p>${code(d.gold.code)}<p>${inline(d.gold.danach)}</p></div>${bilderReihe('gold', d.gold.bilder, true)}</aside>`;

export const bausteinKarten = (d, basis = '', ebene = 3) => d.bausteine.map((b, i) => `<article class="baustein-karte">
  <div><h${ebene}>${maskiere(b.titel)}</h${ebene}><p>${inline(b.text)}</p>${code(b.code)}</div>
  ${b.bilder ? bilderReihe(`baustein-${i}`, b.bilder) : `<img src="${basis}bilder/${b.bild}" alt="${maskiere(b.alt)}">`}</article>`).join('');

export const vergleichTabelle = (d) => `<table class="nachschlagen"><thead><tr><th>Zeichen</th><th>Bedeutung</th><th>Beispiel</th></tr></thead>
  <tbody>${d.vergleiche.map(([z, t, b]) => `<tr><td><code>${maskiere(z)}</code></td><td>${maskiere(t)}</td><td>${aufruf(b)}</td></tr>`).join('')}</tbody></table>`;

export const tastenTabelle = (d) => `<table class="nachschlagen tasten"><tbody>${d.tasten.map(([t, was]) =>
  `<tr><th scope="row">${t.split(' + ').map((x) => `<kbd>${maskiere(x)}</kbd>`).join(' + ')}</th><td>${maskiere(was)}</td></tr>`).join('')}</tbody></table>`;

/** Die Seite im Kurs. */
export async function seiteBefehle() {
  const d = await ladeBefehle();
  const abschnitte = [...d.gruppen.map((g) => [g.id, g.titel]), ['material', 'Materialien'], ['bausteine', 'Python-Bausteine'], ['tasten', 'Tasten']];
  const gruppe = (g) => `<section class="befehlsgruppe gruppe-${g.id}" id="k-${g.id}"><h2>${maskiere(g.titel)}</h2>
      <div class="befehle">${g.befehle.map((b) => befehlKarte(b)).join('')}</div>${g.id === 'nachsehen' ? goldKasten(d) : ''}</section>`;
  return {
    html: `<div class="kompendium">
      <h1>Kubis Befehle</h1>
      <p class="einleitung">Alles zum Nachschlagen, was Kubi versteht – mit einem Bild zu jedem Befehl.</p>
      <p><a class="knopf haupt" href="${PDF}" download="Kubis-Befehle.pdf">⬇ Als PDF herunterladen</a>
        <span class="pdf-hinweis">${d.pdf?.seiten ? `${d.pdf.seiten} Seiten A4, zum Ausdrucken` : ''}</span></p>
      <div class="sprungmarken" role="group" aria-label="Zum Abschnitt springen">${abschnitte.map(([id, t]) =>
        `<button class="gruppe-${id}" data-springe="k-${id}">${maskiere(t)}</button>`).join('')}</div>
      ${d.gruppen.map(gruppe).join('')}
      <section class="befehlsgruppe gruppe-material" id="k-material"><h2>Materialien</h2>
        <p>Diese Namen kennt <code>kubi.baue(…)</code>, und so antwortet <code>kubi.material_vorne()</code>:</p>${materialListe(d)}</section>
      <section class="befehlsgruppe gruppe-bausteine" id="k-bausteine"><h2>Python-Bausteine</h2>
        <div class="bausteine">${bausteinKarten(d)}</div>
        <h3>Vergleichen</h3>${vergleichTabelle(d)}</section>
      <section class="befehlsgruppe gruppe-tasten" id="k-tasten"><h2>Tasten im Editor</h2>
        <p>Am Mac nimmst du <kbd>⌘</kbd> statt <kbd>Strg</kbd>.</p>${tastenTabelle(d)}</section>
    </div>`,
    nachher(wurzel) {
      zeichneBefehle(wurzel, d);
      wurzel.querySelector('.sprungmarken').addEventListener('click', (ev) => {
        const ziel = ev.target.closest('[data-springe]')?.dataset.springe;
        if (ziel) document.getElementById(ziel).scrollIntoView({ behavior: 'smooth' });
      });
    },
    breit: true,
    teil: 'teil1',
  };
}
