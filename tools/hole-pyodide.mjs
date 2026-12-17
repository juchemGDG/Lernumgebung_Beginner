// Kopiert die Pyodide-Laufzeit aus node_modules nach ./pyodide (wird nicht eingecheckt).
// Aufruf: npm run setup
// Pyodide wird bewusst selbst ausgeliefert und nicht von einem CDN geladen (Datenschutz).
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const quelle = join(wurzel, 'node_modules', 'pyodide');
const ziel = join(wurzel, 'pyodide');
const dateien = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];

if (!existsSync(quelle)) {
  console.error('node_modules/pyodide fehlt – zuerst "npm install" ausführen.');
  process.exit(1);
}
mkdirSync(ziel, { recursive: true });
for (const d of dateien) copyFileSync(join(quelle, d), join(ziel, d));
console.log('Pyodide kopiert nach', ziel);
