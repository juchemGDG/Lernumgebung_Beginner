// Packt alles, was auf den Webspace gehört, in den Ordner dist/ (npm run dist).
//
// Enthalten: index.html, css/, js/, py/, inhalte/, bilder/, vendor/ (kubix, BoardLab), pyodide/,
// coi-serviceworker.js, LICENSE, dazu
//   .htaccess  – Apache: MIME-Typen, Cross-Origin-Isolation (COOP/COEP), Browser fragen bei jedem
//                Laden nach Änderungen (Cache-Control: no-cache), damit nach einem Update nie alte
//                und neue Dateien gemischt werden
//   .nojekyll  – GitHub Pages: Dateien unverändert ausliefern
//   serve.py, Start.command, Start.bat – für den Betrieb ohne Internet (z. B. vom USB-Stick)
//   version.json – Stand (Git-Commit, Datum) zur Kontrolle, welche Fassung auf dem Server liegt
//
// Pyodide heißt in dist/ pyodide.js und pyodide.asm.js statt .mjs: manche Webserver (z. B. nginx unter Plesk)
// kennen .mjs nicht und senden keinen JavaScript-Typ, dann lädt der Browser die Module nicht.
//
// Ohne eigene Header (z. B. GitHub Pages) übernimmt coi-serviceworker.js die Cross-Origin-Isolation
// (nur über https oder localhost).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const ziel = join(wurzel, 'dist');
if (!existsSync(join(wurzel, 'pyodide', 'pyodide.mjs'))) {
  console.error('pyodide/ fehlt – zuerst "npm run setup" ausführen.');
  process.exit(1);
}

// Das Impressum mit den echten Angaben liegt nicht in Git, nur lokal
const impressum = join(wurzel, 'inhalte', 'seiten', 'impressum.md');
if (!existsSync(impressum)) {
  console.error('inhalte/seiten/impressum.md fehlt – impressum.vorlage.md kopieren und die Angaben eintragen.');
  process.exit(1);
}
const luecken = readFileSync(impressum, 'utf8').match(/\[\[.*?\]\]/g);
if (luecken) {
  console.error(`Im Impressum fehlen noch Angaben (inhalte/seiten/impressum.md):\n  ${luecken.join('\n  ')}`);
  process.exit(1);
}

rmSync(ziel, { recursive: true, force: true });
mkdirSync(ziel);
const ohneMacMuell = (quelle) => !/(^|\/)(\._[^/]*|\.DS_Store|__pycache__|impressum\.vorlage\.md)$/.test(quelle);
for (const ordner of ['css', 'js', 'py', 'inhalte', 'bilder', 'vendor', 'pyodide'])
  cpSync(join(wurzel, ordner), join(ziel, ordner), { recursive: true, dereference: true, filter: ohneMacMuell });
for (const datei of ['index.html', 'coi-serviceworker.js', 'LICENSE', 'serve.py'])
  copyFileSync(join(wurzel, datei), join(ziel, datei));

// .mjs → .js: Dateien umbenennen und alle Verweise darauf anpassen (nur in dist/)
for (const name of ['pyodide', 'pyodide.asm'])
  renameSync(join(ziel, 'pyodide', `${name}.mjs`), join(ziel, 'pyodide', `${name}.js`));
for (const datei of ['pyodide/pyodide.js', 'pyodide/pyodide.asm.js', 'js/python-worker.js', 'vendor/boardlab/worker.js']) {
  const alt = readFileSync(join(ziel, datei), 'utf8');
  const neu = alt.replace(/\bpyodide(\.asm)?\.mjs\b/g, 'pyodide$1.js');
  if (neu === alt) {
    console.error(`${datei}: kein Verweis auf pyodide.mjs gefunden – Umbenennung in tools/baue-dist.mjs prüfen.`);
    process.exit(1);
  }
  writeFileSync(join(ziel, datei), neu);
}

writeFileSync(join(ziel, '.htaccess'), `# Lernumgebung – Apache-Einstellungen (nur wirksam, wenn der Server .htaccess erlaubt)
AddType text/javascript .js .mjs
AddType application/wasm .wasm
AddType application/json .json
AddType text/markdown;charset=utf-8 .md
AddType image/svg+xml .svg
<IfModule mod_headers.c>
  # Pflicht für Python im Browser (SharedArrayBuffer). Kann der Server die Header nicht setzen,
  # übernimmt coi-serviceworker.js (nur über https).
  Header set Cross-Origin-Opener-Policy "same-origin"
  Header set Cross-Origin-Embedder-Policy "require-corp"
  Header set Cross-Origin-Resource-Policy "same-origin"
  # Bei jedem Laden nachfragen, ob sich etwas geändert hat (sonst passen nach einem Update Teile nicht zusammen)
  Header set Cache-Control "no-cache"
</IfModule>
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/json application/wasm text/markdown image/svg+xml
</IfModule>
`);
writeFileSync(join(ziel, '.nojekyll'), '');
writeFileSync(join(ziel, 'Start.command'), '#!/bin/sh\n# Lernumgebung ohne Internet starten (Mac): Doppelklick\ncd "$(dirname "$0")" && python3 serve.py\n', { mode: 0o755 });
writeFileSync(join(ziel, 'Start.bat'), '@echo off\r\nrem Lernumgebung ohne Internet starten (Windows): Doppelklick\r\ncd /d "%~dp0"\r\npython serve.py\r\npause\r\n');

let git = 'unbekannt';
try { git = execFileSync('git', ['-C', wurzel, 'describe', '--always', '--dirty'], { encoding: 'utf8' }).trim(); } catch { /* kein Git */ }
writeFileSync(join(ziel, 'version.json'), JSON.stringify({ git, gebaut: new Date().toISOString() }, null, 1) + '\n');

const groesse = (d) => readdirSync(d, { withFileTypes: true })
  .reduce((s, e) => s + (e.isDirectory() ? groesse(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
console.log(`dist/ fertig (${git}): ${(groesse(ziel) / 1048576).toFixed(1)} MB`);
