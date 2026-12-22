// Kleiner Markdown-Renderer für die Lektionstexte. Bewusst begrenzt und ohne rohes HTML:
// Alles wird zuerst maskiert, danach werden nur die bekannten Auszeichnungen umgesetzt.
//
// Unterstützt: # Überschriften (1-4), Absätze, **fett**, *kursiv*, `Code`, ```python-Blöcke```,
// Tabellen (| a | b | mit Trennzeile |---|---|), Listen (- und 1.), [Links](https://…), ![Bild](bilder/x.svg) und Hinweiskästen:
//   > [!tipp] Titel        > [!achtung]        > [!info]        > [!merke]        > [!mehr]
//   > Text …                                    > [!teil1] (grün)   > [!teil2] (blau): Farben der Kursteile
// Ein normales „> Zitat“ wird als Info-Kasten ohne Titel dargestellt.
// Aufklappbar (wie in Obsidian): „> [!mehr]- Titel“ ist zugeklappt, „> [!mehr]+ Titel“ aufgeklappt.
// „> [!exkurs]- Frage?“: Abstecher über den Kurs hinaus – wie „mehr“, mit der Marke „Exkurs“ vor dem Titel.
// Begriffe mit Erklärung (aus inhalte/begriffe.json, Option „begriffe“): [[Simulator]] oder [[Board|Boards]].
// Ohne passende Erklärung bleibt nur das Wort stehen.
// Erklärung direkt am Wort, nur für diese Stelle: [[ganz links::ohne Leerzeichen davor]], auch an Code:
// [[`kubi.gehe(3)`::Lies das so: …]] (Wort und Erklärung dürfen kein „]“ enthalten, in Tabellen kein „|“).
// „> [!programm]“: Python-Block mit Zeilennummern und Bild nebeneinander (ohne Titel).

import { highlight } from './editor/highlight.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const maskiere = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

const KASTEN = {
  tipp: 'Tipp', achtung: 'Achtung', info: 'Gut zu wissen', merke: 'Merke', mehr: 'Mehr dazu',
  teil1: 'Teil 1', teil2: 'Teil 2', programm: '', exkurs: 'Exkurs',
};
// Kastenarten, deren Name als Marke vor einem eigenen Titel steht
const MARKE = { exkurs: 'Exkurs' };

const AM_WORT = /\[\[([^\]]+?)::([^\]]+)\]\]/g;   // [[Wort::Erklärung]]
const nurWort = (t) => t.replace(AM_WORT, '$1');      // Überschriften und Kastentitel: ohne Erklärung

/** Lesezeit in Minuten für das, was beim Öffnen sichtbar ist (ohne zugeklappte Akkordeons). */
export function lesezeit(text, woerterProMinute = 150) {
  let woerter = 0;
  let zuTiefe = 0;   // > 0: Zeilen eines zugeklappten Kastens dieser Tiefe werden übersprungen
  for (const zeile of String(text).split(/\r?\n/)) {
    const tiefe = (/^(?:\s*>)*/.exec(zeile)[0].match(/>/g) || []).length;
    let rest = zeile.replace(/^(?:\s*>)*\s?/, '').replace(AM_WORT, '$1');   // Erklärung am Wort: erst beim Zeigen
    if (zuTiefe && tiefe >= zuTiefe) continue;
    zuTiefe = 0;
    const kopf = /^\[!\w+\]([+-]?)\s*(.*)$/.exec(rest);
    if (kopf) {
      if (kopf[1] === '-') zuTiefe = tiefe;
      rest = kopf[2];
    }
    woerter += rest.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  }
  return Math.max(1, Math.ceil(woerter / woerterProMinute));
}

function sichereUrl(url) {
  return /^(https:\/\/|#|bilder\/|\.\/bilder\/)/.test(url) && !/["'<>\s]/.test(url) ? url : null;
}

/** Erklärung zu einem Begriff (Groß-/Kleinschreibung egal) oder null. */
export function erklaerung(begriffe, name) {
  if (!begriffe) return null;
  if (Object.hasOwn(begriffe, name)) return begriffe[name];
  const k = Object.keys(begriffe).find((b) => b.toLowerCase() === name.toLowerCase());
  return k ? begriffe[k] : null;
}

let begriffNr = 0;   // für eindeutige ids auf der Seite

/** Wort (HTML) mit Erklärung (HTML), die bei Maus, Antippen und Tastaturfokus erscheint (js/begriffe.js). */
function erklaertHtml(wortHtml, textHtml) {
  const id = `begriff-${++begriffNr}`;
  return `<span class="begriff"><button type="button" class="begriff-wort" aria-expanded="false" ` +
    `aria-describedby="${id}">${wortHtml}</button><span class="begriff-text" role="tooltip" id="${id}">` +
    `${textHtml}</span></span>`;
}

function begriffHtml(name, wort, begriffe) {
  const text = erklaerung(begriffe, name);
  return text ? erklaertHtml(maskiere(wort), inline(text)) : maskiere(wort);
}

export function inline(text, begriffe = null) {
  // Erklärungen am Wort, Code-Abschnitte und Begriffe zuerst herauslösen, damit darin nichts weiter umgesetzt wird.
  const teile = [];
  const merke = (html) => `\u0000${teile.push(html) - 1}\u0000`;
  let s = text.replace(AM_WORT, (_, wort, erkl) => merke(erklaertHtml(inline(wort.trim()), inline(erkl.trim()))));
  s = s.replace(/`([^`]+)`/g, (_, c) => merke(`<code>${maskiere(c)}</code>`));
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
    (_, name, wort) => merke(begriffHtml(name.trim(), (wort ?? name).trim(), begriffe)));
  s = maskiere(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) => {
    // Bilder nur von hier (keine Fremdserver, Datenschutz)
    const u = /^(\.\/)?bilder\//.test(url) ? sichereUrl(url) : null;
    return u ? `<img src="${u}" alt="${alt}" loading="lazy">` : m;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, url) => {
    const u = sichereUrl(url);
    if (!u) return m;
    const extern = u.startsWith('https://') ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${u}"${extern}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => teile[+i]);
}

/** minUeberschrift: kleinste Überschriftsebene (Lektionen: 2, weil die Seite das h1 schon trägt).
 *  begriffe: { Begriff: Erklärung } für [[Begriff]]. */
export function markdown(text, { minUeberschrift = 1, begriffe = null } = {}) {
  const ein = (t) => inline(t, begriffe);
  const zeilen = String(text).replace(/\r\n?/g, '\n').split('\n');
  const aus = [];
  let i = 0;

  const absatzEnde = (z) =>
    z.trim() === '' || /^(#{1,4}\s|```|>|\||\s*[-*]\s|\s*\d+\.\s)/.test(z);
  const zellen = (z) => z.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

  while (i < zeilen.length) {
    const z = zeilen[i];

    if (z.trim() === '') { i++; continue; }

    const ueb = /^(#{1,4})\s+(.*)$/.exec(z);
    if (ueb) {
      const n = Math.min(6, Math.max(minUeberschrift, ueb[1].length));
      aus.push(`<h${n}>${inline(nurWort(ueb[2]))}</h${n}>`);
      i++;
      continue;
    }

    const block = /^```(\w*)\s*$/.exec(z);
    if (block) {
      const code = [];
      i++;
      while (i < zeilen.length && !/^```\s*$/.test(zeilen[i])) code.push(zeilen[i++]);
      i++; // schließende ```
      const text = code.join('\n');
      if (block[1] === 'python') {
        // Zeile für Zeile, damit ein Kasten „programm“ Zeilennummern zeigen kann
        const zeilenHtml = code.map((z) => `<span class="zeile">${highlight(z)}</span>`).join('\n');
        aus.push(`<pre class="code syntax" data-sprache="python"><code>${zeilenHtml}</code></pre>`);
      } else {
        const sprache = block[1] ? ` data-sprache="${maskiere(block[1])}"` : '';
        aus.push(`<pre class="code"${sprache}><code>${maskiere(text)}</code></pre>`);
      }
      continue;
    }

    if (z.startsWith('|') && /^\|?\s*:?-{3,}/.test(zeilen[i + 1] || '')) {
      const kopf = zellen(z);
      i += 2;
      const reihen = [];
      while (i < zeilen.length && zeilen[i].trim().startsWith('|')) reihen.push(zellen(zeilen[i++]));
      aus.push(`<table><thead><tr>${kopf.map((c) => `<th>${ein(c)}</th>`).join('')}</tr></thead>` +
        `<tbody>${reihen.map((r) => `<tr>${r.map((c) => `<td>${ein(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }

    if (z.startsWith('>')) {
      const inhalt = [];
      while (i < zeilen.length && zeilen[i].startsWith('>')) inhalt.push(zeilen[i++].replace(/^>\s?/, ''));
      let art = 'info', titel = '', klappe = '', marke = '';
      const kopf = /^\[!(\w+)\]([+-]?)\s*(.*)$/.exec(inhalt[0] || '');
      if (kopf && Object.hasOwn(KASTEN, kopf[1].toLowerCase())) {
        art = kopf[1].toLowerCase();
        klappe = kopf[2];
        titel = kopf[3] || KASTEN[art];
        if (kopf[3] && MARKE[art]) marke = `<span class="kasten-marke">${MARKE[art]}</span>`;
        inhalt.shift();
      }
      const rumpf = markdown(inhalt.join('\n'), { minUeberschrift, begriffe });
      // mit Marke: Titel in eigenem span, damit er im Flex-Kopf ein Stück bleibt
      const titelHtml = marke ? `${marke}<span>${inline(nurWort(titel))}</span>` : inline(nurWort(titel));
      if (klappe) {
        // Akkordeon: Überschrift immer sichtbar, Inhalt auf Klick (keine Begriffe im Titel – Knopf im Knopf)
        aus.push(`<details class="kasten kasten-${art}"${klappe === '+' ? ' open' : ''}>` +
          `<summary class="kasten-titel">${titelHtml}</summary>${rumpf}</details>`);
      } else {
        const kopfHtml = titel ? `<div class="kasten-titel">${titelHtml}</div>` : '';
        aus.push(`<aside class="kasten kasten-${art}">${kopfHtml}${rumpf}</aside>`);
      }
      continue;
    }

    const liste = /^\s*([-*]|\d+\.)\s+/.exec(z);
    if (liste) {
      const geordnet = /\d/.test(liste[1]);
      const muster = geordnet ? /^\s*\d+\.\s+(.*)$/ : /^\s*[-*]\s+(.*)$/;
      const punkte = [];
      while (i < zeilen.length && muster.test(zeilen[i])) {
        let p = muster.exec(zeilen[i++])[1];
        // eingerückte Folgezeilen gehören zum Punkt
        while (i < zeilen.length && /^\s{2,}\S/.test(zeilen[i]) && !/^\s*([-*]|\d+\.)\s/.test(zeilen[i]))
          p += ' ' + zeilen[i++].trim();
        punkte.push(`<li>${ein(p)}</li>`);
      }
      const tag = geordnet ? 'ol' : 'ul';
      aus.push(`<${tag}>${punkte.join('')}</${tag}>`);
      continue;
    }

    const absatz = [z.trim()];
    i++;
    while (i < zeilen.length && !absatzEnde(zeilen[i])) absatz.push(zeilen[i++].trim());
    aus.push(`<p>${ein(absatz.join(' '))}</p>`);
  }
  return aus.join('\n');
}
