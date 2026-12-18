// taskfile.js – Aufgabendatei als Markdown: Text + Python-Block (Programm) + ```boardlab-Block (Schaltung)
//
// Die Datei lässt sich in Koalino/MD-Viewer lesen (der Python-Block ist dort importierbar) und in BoardLab öffnen
// (Datei ▸ Laden oder per Drag & Drop): Schaltung, Programm und Aufgabentext werden übernommen.

export const NOTE = '*Diese Datei enthält die Schaltung für BoardLab: „Datei ▸ Laden“ (oder Datei auf BoardLab ziehen).*';

// Zeichenketten-Fence, der länger ist als jede Backtick-Folge im Inhalt
const fenceFor = (s) => '`'.repeat(Math.max(3, ...[...String(s).matchAll(/`+/g)].map((m) => m[0].length + 1)));

// JSON mit einem Eintrag je Zeile (lesbar und diff-freundlich)
function prettyProject(p) {
  const lines = ['{'];
  const keys = Object.keys(p);
  keys.forEach((k, i) => {
    const v = p[k], comma = i < keys.length - 1 ? ',' : '';
    if (Array.isArray(v) && v.length) {
      lines.push(` ${JSON.stringify(k)}: [`);
      v.forEach((it, j) => lines.push('  ' + JSON.stringify(it) + (j < v.length - 1 ? ',' : '')));
      lines.push(' ]' + comma);
    } else lines.push(` ${JSON.stringify(k)}: ${JSON.stringify(v)}${comma}`);
  });
  lines.push('}');
  return lines.join('\n');
}

// project: Projekt-Objekt (wie beim Speichern); opts: { title, text, withCode, locked, image (PNG als data-URL, optional) }
// Die Schaltung steht als HTML-Kommentar in der Datei: im Viewer unsichtbar, BoardLab liest sie beim Öffnen. "--" wird als "-\u002d" geschrieben
// (gültiges JSON, in einem HTML-Kommentar aber erlaubt).
export function buildTaskMd(project, { title = 'Aufgabe', text = '', withCode = true, locked = false, image = '' } = {}) {
  const p = { ...project };
  const code = p.code || '';
  delete p.code; delete p.task; delete p.locked;
  if (locked) p.locked = true;
  const out = [`# ${title.trim() || 'Aufgabe'}`, ''];
  if (text.trim()) out.push(text.trim(), '');
  if (withCode && code.trim()) { const f = fenceFor(code); out.push(f + 'python', code.replace(/\n+$/, ''), f, ''); }
  if (image) out.push(`![Schaltung](${image})`, '');
  out.push(NOTE, '', '<!-- boardlab', prettyProject(p).replace(/--/g, '-\\u002d'), '-->', '');
  return out.join('\n');
}

// Zerlegt Markdown in Blöcke: [{ info, content, from, to }] (Zeilenindizes, to einschließlich)
function fences(lines) {
  const res = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^ {0,3}(`{3,}|~{3,})\s*([\w+-]*)/);
    if (!m) continue;
    let j = i + 1;
    const close = new RegExp('^ {0,3}' + m[1][0] + '{' + m[1].length + ',}\\s*$');
    while (j < lines.length && !close.test(lines[j])) j++;
    res.push({ info: m[2].toLowerCase(), content: lines.slice(i + 1, j).join('\n'), from: i, to: Math.min(j, lines.length - 1) });
    i = j;
  }
  return res;
}

// -> { title, text, code (oder null), project (oder null) } ; null, wenn weder Schaltung noch Programm gefunden wurde
export function parseTaskMd(md) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const blocks = fences(lines);
  let bl = blocks.find((b) => b.info === 'boardlab');
  if (!bl) {   // Schaltung als HTML-Kommentar: <!-- boardlab ... -->
    const from = lines.findIndex((ln, i) => /^<!--\s*boardlab\s*$/.test(ln) && !blocks.some((b) => i >= b.from && i <= b.to));
    if (from >= 0) {
      let to = from + 1;
      while (to < lines.length && !/^\s*-->\s*$/.test(lines[to])) to++;
      bl = { info: 'boardlab', content: lines.slice(from + 1, to).join('\n'), from, to: Math.min(to, lines.length - 1) };
    }
  }
  const py = blocks.find((b) => ['python', 'py', 'micropython'].includes(b.info));
  let project = null;
  if (bl) {
    try { project = JSON.parse(bl.content); } catch (e) { throw new Error('Der BoardLab-Block in der Datei ist beschädigt (kein gültiges JSON).'); }
    if (!project || project.format !== 'boardlab') throw new Error('Der Block „boardlab“ enthält kein BoardLab-Projekt.');
  }
  if (!project && !py) return null;
  const drop = new Set();
  for (const b of [bl, py]) if (b) for (let i = b.from; i <= b.to; i++) drop.add(i);
  if (bl) for (let i = bl.from - 1; i >= 0 && i >= bl.from - 3; i--) if (lines[i].startsWith('*BoardLab-Schaltung') || lines[i].startsWith('*Diese Datei enthält die Schaltung')) drop.add(i);
  lines.forEach((ln, i) => { if (/^!\[Schaltung\]\(data:image\//.test(ln)) drop.add(i); });   // das eingebettete Bild gehört nicht in den Aufgabentext
  let title = '';
  const rest = [];
  lines.forEach((ln, i) => {
    if (drop.has(i)) return;
    if (!title && /^#\s+\S/.test(ln)) { title = ln.replace(/^#\s+/, '').trim(); return; }
    rest.push(ln);
  });
  return { title, text: rest.join('\n').replace(/\n{3,}/g, '\n\n').trim(), code: py ? py.content : null, project };
}

// Sehr kleiner Markdown-Renderer für den Aufgabentext (baut DOM-Knoten, nie HTML-Text: Dateien kommen von außen)
export function renderMd(text, doc = document) {
  const root = doc.createElement('div');
  const inline = (parent, s) => {
    const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)/g;
    let last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) parent.append(s.slice(last, m.index));
      const t = m[0];
      const e = doc.createElement(t.startsWith('`') ? 'code' : t.startsWith('**') ? 'strong' : 'em');
      e.textContent = t.startsWith('**') ? t.slice(2, -2) : t.slice(1, -1);
      parent.append(e);
      last = m.index + t.length;
    }
    if (last < s.length) parent.append(s.slice(last));
  };
  const lines = String(text).split('\n');
  let i = 0, list = null, listKind = '', para = null;
  const flush = () => { list = null; para = null; };
  while (i < lines.length) {
    const ln = lines[i];
    const fm = ln.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fm) {
      flush();
      const buf = []; i++;
      while (i < lines.length && !lines[i].startsWith(fm[1])) buf.push(lines[i++]);
      i++;
      const pre = doc.createElement('pre'); pre.textContent = buf.join('\n'); root.append(pre);
      continue;
    }
    let m;
    if (!ln.trim()) { flush(); i++; continue; }
    if ((m = ln.match(/^(#{1,4})\s+(.*)/))) { flush(); const h = doc.createElement('h' + Math.min(6, m[1].length + 2)); inline(h, m[2]); root.append(h); i++; continue; }
    if ((m = ln.match(/^\s*(?:([-*+])|(\d+)[.)])\s+(.*)/))) {
      const kind = m[1] ? 'ul' : 'ol';
      if (!list || listKind !== kind) { list = doc.createElement(kind); listKind = kind; root.append(list); para = null; }
      const li = doc.createElement('li'); inline(li, m[3]); list.append(li); i++; continue;
    }
    if (!para) { list = null; para = doc.createElement('p'); root.append(para); } else para.append(' ');
    inline(para, ln.trim()); i++;
  }
  return root;
}
