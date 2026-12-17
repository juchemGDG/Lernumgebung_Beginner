// Kleiner Markdown-Renderer für die Lektionstexte. Bewusst begrenzt und ohne rohes HTML:
// Alles wird zuerst maskiert, danach werden nur die bekannten Auszeichnungen umgesetzt.
//
// Unterstützt: # Überschriften (1-4), Absätze, **fett**, *kursiv*, `Code`, ```python-Blöcke```,
// Tabellen (| a | b | mit Trennzeile |---|---|), Listen (- und 1.), [Links](https://…), ![Bild](bilder/x.svg) und Hinweiskästen:
//   > [!tipp] Titel        > [!achtung]        > [!info]
//   > Text …
// Ein normales „> Zitat“ wird als Info-Kasten ohne Titel dargestellt.

import { highlight } from './editor/highlight.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const maskiere = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

const KASTEN = { tipp: 'Tipp', achtung: 'Achtung', info: 'Gut zu wissen', merke: 'Merke' };

function sichereUrl(url) {
  return /^(https:\/\/|#|bilder\/|\.\/bilder\/)/.test(url) && !/["'<>\s]/.test(url) ? url : null;
}

export function inline(text) {
  // Code-Abschnitte zuerst herauslösen, damit darin nichts weiter umgesetzt wird.
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(`<code>${maskiere(c)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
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
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
}

/** minUeberschrift: kleinste Überschriftsebene (Lektionen: 2, weil die Seite das h1 schon trägt). */
export function markdown(text, { minUeberschrift = 1 } = {}) {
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
      aus.push(`<h${n}>${inline(ueb[2])}</h${n}>`);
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
        aus.push(`<pre class="code syntax" data-sprache="python"><code>${highlight(text)}</code></pre>`);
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
      aus.push(`<table><thead><tr>${kopf.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>` +
        `<tbody>${reihen.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }

    if (z.startsWith('>')) {
      const inhalt = [];
      while (i < zeilen.length && zeilen[i].startsWith('>')) inhalt.push(zeilen[i++].replace(/^>\s?/, ''));
      let art = 'info', titel = '';
      const kopf = /^\[!(\w+)\]\s*(.*)$/.exec(inhalt[0] || '');
      if (kopf && KASTEN[kopf[1].toLowerCase()]) {
        art = kopf[1].toLowerCase();
        titel = kopf[2] || KASTEN[art];
        inhalt.shift();
      }
      const kopfHtml = titel ? `<div class="kasten-titel">${inline(titel)}</div>` : '';
      aus.push(`<aside class="kasten kasten-${art}">${kopfHtml}${markdown(inhalt.join('\n'), { minUeberschrift })}</aside>`);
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
        punkte.push(`<li>${inline(p)}</li>`);
      }
      const tag = geordnet ? 'ol' : 'ul';
      aus.push(`<${tag}>${punkte.join('')}</${tag}>`);
      continue;
    }

    const absatz = [z.trim()];
    i++;
    while (i < zeilen.length && !absatzEnde(zeilen[i])) absatz.push(zeilen[i++].trim());
    aus.push(`<p>${inline(absatz.join(' '))}</p>`);
  }
  return aus.join('\n');
}
