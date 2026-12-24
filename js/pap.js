// Programmablaufplan (PAP) als letzte Hilfe einer Aufgabe: nach allen Tipps, vor der Musterlösung.
// Die Pläne zeichnet tools/baue-pap.py aus den Musterlösungen (bilder/pap-*.svg, Verzeichnis inhalte/pap.json).

import { maskiere } from './markdown.js';

let verzeichnis = null;

/** Pläne einer Aufgabe: [{ bild, text }] – erst das Hauptprogramm, dann eigene Funktionen. Leer, wenn es keine gibt. */
export async function ladePap(id) {
  if (!verzeichnis) {
    const antwort = await fetch('inhalte/pap.json').catch(() => null);
    if (!antwort?.ok) return [];          // ohne Plan bleibt es bei den Tipps
    verzeichnis = await antwort.json();
  }
  return verzeichnis[id] || [];
}

/** Hinweis zum Lesen des Plans, passend zu dem, was darin vorkommt. */
export function papHinweis(plaene) {
  const text = plaene.map((p) => p.text).join(' ');
  return ['Lies den Plan von oben nach unten und übersetze ihn Block für Block in Python.',
    text.includes('Schleife „') && 'Was zwischen zwei gelben Blöcken steht, gehört eingerückt in die Schleife.',
    text.includes('Verzweigung „') && 'Aus der grünen Raute wird ein <code>if</code>.',
    plaene.length > 1 && 'Der zweite Plan zeigt deine eigene Funktion. Sie steht im Programm ganz oben.'].filter(Boolean).join(' ');
}

/** Zuklappbar: Zugeklappt gehört der Platz wieder Programm und Welt (stil.css: .platz-raster, kubix-aufgabe.js: ordnePlan). */
export const papHtml = (plaene) => `
  <details class="pap-hilfe" open>
    <summary>So läuft das Programm ab</summary>
    <div class="pap-inhalt">
    <p>${papHinweis(plaene)}</p>
    <div class="pap-bilder">${plaene.map((p) => `<img src="bilder/${p.bild}" alt="${maskiere(p.text)}">`).join('')}</div>
    </div>
  </details>`;

/**
 * Zeigt die ersten n Hilfen: Tipps, danach den Plan (fertiges HTML oder ''). Der Knopf kündigt an, was als Nächstes kommt.
 * Gibt zurück, ob alle Hilfen zu sehen sind – dann wird die Musterlösung angeboten.
 */
export function zeigeHilfen(wurzel, tipps, plan, n) {
  const alle = tipps.length + (plan ? 1 : 0);
  wurzel.querySelector('.tipp-liste').innerHTML = tipps.slice(0, n).map((t) => `<li>${t}</li>`).join('');
  const platz = wurzel.querySelector('.pap-platz');
  if (plan && n >= alle) {
    if (!platz.childElementCount) platz.innerHTML = plan;
  } else platz.innerHTML = '';
  const knopf = wurzel.querySelector('[data-k="tipp"]');
  knopf.hidden = n >= alle;
  knopf.textContent = plan && n === tipps.length ? '🧭 Letzte Hilfe: Ablaufplan' : n ? '💡 Noch ein Tipp' : '💡 Tipp anzeigen';
  return alle > 0 && n >= alle;
}
