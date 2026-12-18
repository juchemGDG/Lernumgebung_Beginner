// worker.js – Web Worker (Modul-Worker): lädt Pyodide lokal und führt das Programm aus.
// Pyodide liegt normalerweise in ./pyodide/; eine einbettende Seite (Lernmodus) kann einen anderen Ordner
// angeben (m.pyodide, relativ zu dieser Datei), z. B. um ihre eigene Pyodide-Kopie mitzunutzen.
import { SimRuntime } from './runtime.js';

let rt = null;
const post = (m) => self.postMessage(m);

self.onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === 'init') {
      const t0 = performance.now();
      const basis = new URL(m.pyodide || './pyodide/', import.meta.url).href;
      const { loadPyodide } = await import(new URL('pyodide.mjs', basis).href);
      const pyodide = await loadPyodide({ indexURL: basis });
      rt = new SimRuntime({ pyodide, shared: m.shared, post });
      rt.init();
      post({ type: 'ready', ms: Math.round(performance.now() - t0), version: pyodide.version });
    } else if (m.type === 'run' && rt) {
      rt.run(m.code, m.board, m.libs);
    }
  } catch (e) {
    post({ type: 'fatal', text: String(e && e.stack ? e.stack : e) });
  }
};
