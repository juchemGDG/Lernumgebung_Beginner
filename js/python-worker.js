// Web Worker (Modul): lädt Pyodide aus ./pyodide (eigener Server, kein CDN) und führt Programme
// mit kubix aus. Nachrichten:
//   → {typ: 'init', interrupt?: SharedArrayBuffer}      ← {typ: 'bereit', ms} | {typ: 'kaputt', text}
//   → {typ: 'lauf', id, code, nr?, daten?, extra?, zufall?, nurZeigen?}  ← {typ: 'ergebnis', id, ergebnis} | {typ: 'kaputt', id, text}
import { loadPyodide } from '../pyodide/pyodide.mjs';

let py = null;
let laeufer = null;

async function lies(pfad) {
  const a = await fetch(new URL(pfad, import.meta.url));
  if (!a.ok) throw new Error(`${pfad} nicht gefunden (${a.status})`);
  return a.text();
}

async function init(interrupt) {
  const t0 = performance.now();
  py = await loadPyodide({ indexURL: new URL('../pyodide/', import.meta.url).href });
  if (interrupt) py.setInterruptBuffer(new Uint8Array(interrupt));

  const info = JSON.parse(await lies('../vendor/kubix/aufgaben.json'));
  py.FS.mkdirTree('/lernumgebung/kubix');
  for (const name of info.dateien)
    py.FS.writeFile(`/lernumgebung/kubix/${name}`, await lies(`../vendor/kubix/kubix/${name}`));
  py.FS.writeFile('/lernumgebung/laeufer.py', await lies('../py/laeufer.py'));
  py.runPython(`
import sys
sys.path.insert(0, "/lernumgebung")
sys.modules["pygame"] = None
import laeufer
`);
  laeufer = py.globals.get('laeufer');
  return Math.round(performance.now() - t0);
}

self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.typ === 'init') {
    try {
      self.postMessage({ typ: 'bereit', ms: await init(m.interrupt) });
    } catch (e) {
      self.postMessage({ typ: 'kaputt', text: String(e?.stack || e) });
    }
  } else if (m.typ === 'lauf') {
    try {
      // nur gesetzte Werte übergeben: JS-null käme in Python als jsnull statt None an
      const kw = { nur_zeigen: !!m.nurZeigen };
      if (m.nr != null) kw.nr = m.nr;
      if (m.daten) kw.daten = JSON.stringify(m.daten);
      if (m.zufall) kw.zufall = m.zufall;
      if (m.extra?.length) kw.extra = JSON.stringify(m.extra);
      const text = laeufer.lauf.callKwargs(m.code, kw);
      self.postMessage({ typ: 'ergebnis', id: m.id, ergebnis: JSON.parse(text) });
    } catch (e) {
      self.postMessage({ typ: 'kaputt', id: m.id, text: String(e?.message || e) });
    }
  }
};
