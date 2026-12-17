// Übernommen aus BoardLab (github.com/juchemGDG/boardlab, MIT), Stand 3087964 – dort ändern und neu kopieren.
// highlight.js – Syntaxfärbung für Python (Farben wie PyDev/Eclipse), reine Funktion ohne DOM
//
// highlight(src) -> HTML-String (maskiert); Klassen: hk Schlüsselwort, hs Zeichenkette, hc Kommentar,
// hn Zahl, hd Dekorator, hf Name nach def/class, hb Eigenname (self, cls).

const KEYWORDS = new Set(['and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield', 'None', 'True', 'False']);
const SELF = new Set(['self', 'cls']);
const NUM = /^(?:0[xXbBoO][0-9a-fA-F_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?[jJ]?)/;
const IDENT = /^[A-Za-z_]\w*/;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Ende einer Zeichenkette ab Position i (hinter dem öffnenden Anführungszeichen); gibt den Index hinter dem Ende zurück
function stringEnd(src, i, quote) {
  const triple = quote.length === 3;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') { i += 2; continue; }
    if (triple) { if (src.startsWith(quote, i)) return i + 3; }
    else if (ch === quote) return i + 1;
    else if (ch === '\n') return i;       // unvollständige Zeichenkette endet am Zeilenende
    i++;
  }
  return src.length;
}

export function highlight(src) {
  let out = '', i = 0, expectName = false, lineHead = true;
  const put = (cls, text) => { out += cls ? `<span class="${cls}">${esc(text)}</span>` : esc(text); };
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\n') { put('', ch); i++; lineHead = true; continue; }
    if (ch === ' ' || ch === '\t') { put('', ch); i++; continue; }
    const wasHead = lineHead; lineHead = false;
    if (ch === '#') {
      let e = src.indexOf('\n', i); if (e < 0) e = src.length;
      put('hc', src.slice(i, e)); i = e; continue;
    }
    if (ch === '"' || ch === "'") {
      const q = src.startsWith(ch.repeat(3), i) ? ch.repeat(3) : ch;
      const e = stringEnd(src, i + q.length, q);
      put('hs', src.slice(i, e)); i = e; expectName = false; continue;
    }
    if (ch === '@' && wasHead) {
      const m = /^@[\w.]*/.exec(src.slice(i, i + 80));
      put('hd', m[0]); i += m[0].length; continue;
    }
    const rest = src.slice(i, i + 40);
    const id = IDENT.exec(rest);
    if (id) {
      let w = id[0];
      if (w.length <= 2 && /^[rbfuRBFU]{1,2}$/.test(w) && (src[i + w.length] === '"' || src[i + w.length] === "'")) {
        const qc = src[i + w.length], q = src.startsWith(qc.repeat(3), i + w.length) ? qc.repeat(3) : qc;
        const e = stringEnd(src, i + w.length + q.length, q);
        put('hs', src.slice(i, e)); i = e; expectName = false; continue;
      }
      if (w.length === 40) w = /^\w+/.exec(src.slice(i))[0];      // sehr lange Namen vollständig lesen
      if (expectName) { put('hf', w); expectName = false; }
      else if (KEYWORDS.has(w)) { put('hk', w); expectName = w === 'def' || w === 'class'; }
      else if (SELF.has(w)) put('hb', w);
      else put('', w);
      i += w.length; continue;
    }
    const num = NUM.exec(rest);
    if (num && /[\d]/.test(num[0])) {
      const prev = src[i - 1];
      if (!prev || !/[\w]/.test(prev)) { put('hn', num[0]); i += num[0].length; continue; }
    }
    put('', ch); i++;
  }
  return out;
}
