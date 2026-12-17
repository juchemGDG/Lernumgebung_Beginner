// Übernommen aus BoardLab (github.com/juchemGDG/boardlab, MIT), Stand 3087964 – dort ändern und neu kopieren.
// editor.js – Einrückungs-Verhalten des Programmeditors (reine Funktionen, ohne DOM)
//
// editKey(value, start, end, key, shift) -> null (Standardverhalten des Browsers) oder
//   { from, to, text, selStart, selEnd }: Bereich [from, to) durch text ersetzen, danach Auswahl setzen.

export const INDENT = 4;
const spaces = (n) => ' '.repeat(Math.max(0, n));
const lineStart = (v, i) => v.lastIndexOf('\n', i - 1) + 1;
const lineEnd = (v, i) => { const k = v.indexOf('\n', i); return k < 0 ? v.length : k; };

// Code einer Zeile ohne Kommentar und Leerraum am Ende (grob: '#' außerhalb von Zeichenketten)
function codePart(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '#') return line.slice(0, i).trimEnd();
  }
  return line.trimEnd();
}

export function editKey(v, s, e, key, shift = false) {
  if (key === 'Tab') {
    const a = lineStart(v, s), b = e > s && v[e - 1] === '\n' ? e - 1 : e;
    if (s === e && !shift) {                       // einfügen bis zur nächsten Vier-Spalte
      const col = s - lineStart(v, s), n = INDENT - (col % INDENT);
      return { from: s, to: s, text: spaces(n), selStart: s + n, selEnd: s + n };
    }
    if (s !== e && !v.slice(s, e).includes('\n') && !shift) {   // Auswahl innerhalb einer Zeile: ersetzen
      const col = s - lineStart(v, s), n = INDENT - (col % INDENT);
      return { from: s, to: e, text: spaces(n), selStart: s + n, selEnd: s + n };
    }
    // Mehrere Zeilen (oder Shift+Tab): jede Zeile ein-/ausrücken
    const lines = v.slice(a, lineEnd(v, b)).split('\n');
    let first = 0, total = 0;
    const out = lines.map((ln, i) => {
      let d;
      if (shift) { const m = ln.match(/^ */)[0].length; d = -Math.min(m, m % INDENT || INDENT); }
      else d = ln.trim() ? INDENT : 0;
      if (i === 0) first = d;
      total += d;
      return d >= 0 ? spaces(d) + ln : ln.slice(-d);
    });
    const text = out.join('\n');
    return { from: a, to: lineEnd(v, b), text, selStart: s === a ? a : Math.max(a, s + first), selEnd: Math.max(a, e + total) };
  }

  if (key === 'Backspace' && s === e && s > 0) {
    const ls = lineStart(v, s), before = v.slice(ls, s);
    if (before.length && /^ +$/.test(before)) {   // nur Leerraum vor dem Cursor: eine ganze Einrückungsstufe löschen
      const n = before.length % INDENT || INDENT;
      return { from: s - n, to: s, text: '', selStart: s - n, selEnd: s - n };
    }
    return null;
  }

  if (key === 'Enter') {
    const ls = lineStart(v, s), before = v.slice(ls, s);
    const indent = before.match(/^ */)[0].length;
    const code = codePart(before);
    let n = Math.min(indent, s - ls);
    if (code.endsWith(':')) n = indent + INDENT;
    else if (/^\s*(return|pass|break|continue|raise)\b/.test(code) && !/[(\[{]\s*$/.test(code) && n >= INDENT) n = indent - INDENT;
    else if (/[(\[{]$/.test(code)) n = indent + INDENT;   // offene Klammer
    const rest = v.slice(e, lineEnd(v, e));
    const text = '\n' + spaces(n);
    // Cursor vor schließender Klammer: Klammer in eigene Zeile
    if (/^[)\]}]/.test(rest) && /[(\[{]$/.test(code)) {
      const t2 = '\n' + spaces(n) + '\n' + spaces(indent);
      return { from: s, to: e, text: t2, selStart: s + 1 + n, selEnd: s + 1 + n };
    }
    return { from: s, to: e, text, selStart: s + text.length, selEnd: s + text.length };
  }
  return null;
}

// Wendet editKey auf ein Textfeld an (Rückgängig bleibt möglich, soweit der Browser es erlaubt)
export function applyEdit(ta, r) {
  ta.focus();
  ta.setSelectionRange(r.from, r.to);
  let done = false;
  try { done = document.execCommand('insertText', false, r.text); } catch (e) { done = false; }
  if (!done || ta.value.slice(r.from, r.from + r.text.length) !== r.text) ta.setRangeText(r.text, r.from, r.to, 'end');
  ta.setSelectionRange(r.selStart, r.selEnd);
}
