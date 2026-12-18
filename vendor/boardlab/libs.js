// libs.js – Bibliotheken (nitbw_*.py) aus GitHub holen und im Browser ablegen
//
// Entspricht dem "/lib" auf dem Board: Was hier installiert ist, kann das Programm per import laden.
// Quelle wie in Koalino: github.com/juchemGDG/NIT_Bibliotheken. Statt je Ordner eine API-Anfrage zu stellen
// (Koalino) genügt hier EIN Aufruf der Tree-API; die Dateien selbst kommen von raw.githubusercontent.com
// (ohne API-Limit). Abgelegt wird in IndexedDB; ohne IndexedDB (z. B. privates Fenster) im Arbeitsspeicher.

export const REPO = { owner: 'juchemGDG', repo: 'NIT_Bibliotheken', branch: 'main' };
export const API_TREE = `https://api.github.com/repos/${REPO.owner}/${REPO.repo}/git/trees/${REPO.branch}?recursive=1`;
export const RAW_BASE = `https://raw.githubusercontent.com/${REPO.owner}/${REPO.repo}/${REPO.branch}/`;
export const REPO_URL = `https://github.com/${REPO.owner}/${REPO.repo}`;

/* ------------------------------------------------------------- Katalog */

// GitHub-Tree -> [{ name, libs: [{path, file, size, sha}], examples: [{path, file}] }] (nur Ordner mit nitbw_-Dateien)
export function parseCatalog(tree) {
  const groups = new Map();
  for (const e of tree || []) {
    if (e.type !== 'blob') continue;
    const parts = e.path.split('/');
    if (parts.length !== 2 || parts[0].startsWith('.')) continue;
    const [dir, file] = parts;
    if (!file.endsWith('.py')) continue;
    if (!groups.has(dir)) groups.set(dir, { name: dir, libs: [], examples: [] });
    const g = groups.get(dir);
    if (file.startsWith('nitbw_')) g.libs.push({ path: e.path, file, size: e.size || 0, sha: e.sha || '' });
    else if (file.startsWith('beispiel')) g.examples.push({ path: e.path, file });
  }
  return [...groups.values()].filter((g) => g.libs.length).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export async function fetchCatalog(fetchFn = fetch) {
  const r = await fetchFn(API_TREE, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(r.status === 403 ? 'GitHub-Zugriffslimit erreicht – bitte später erneut versuchen.' : `GitHub antwortet mit Fehler ${r.status}.`);
  const data = await r.json();
  return parseCatalog(data.tree);
}

export async function fetchText(path, fetchFn = fetch) {
  const r = await fetchFn(RAW_BASE + path.split('/').map(encodeURIComponent).join('/'));
  if (!r.ok) throw new Error(`${path}: Fehler ${r.status}`);
  return r.text();
}

/* ------------------------------------------------------------- Ablage */

const DB = 'boardlab-libs', STORE = 'libs';
let dbPromise = null;
const mem = new Map();   // Rückfall ohne IndexedDB

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'file' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch (e) { resolve(null); }
  });
  return dbPromise;
}
const wrap = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });

// Alle installierten Dateien: [{file, group, text, size, sha}]
export async function loadAll() {
  const db = await openDb();
  if (!db) return [...mem.values()];
  return wrap(db.transaction(STORE).objectStore(STORE).getAll());
}
export async function listInstalled() {
  return (await loadAll()).map(({ file, group, size, sha }) => ({ file, group, size, sha }));
}
export async function putFiles(files) {
  const db = await openDb();
  if (!db) { for (const f of files) mem.set(f.file, f); return; }
  const tx = db.transaction(STORE, 'readwrite'), os = tx.objectStore(STORE);
  for (const f of files) os.put(f);
  await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
}
export async function removeFiles(names) {
  const db = await openDb();
  if (!db) { for (const n of names) mem.delete(n); return; }
  const tx = db.transaction(STORE, 'readwrite'), os = tx.objectStore(STORE);
  for (const n of names) os.delete(n);
  await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
}

/* ------------------------------------------------------------- Installieren */

// Eine Bibliotheks-Gruppe (Ordner des Katalogs) von GitHub installieren
export async function installGroup(group, { fetchFn = fetch, onProgress = () => {} } = {}) {
  const files = [];
  let done = 0;
  for (const l of group.libs) {
    const text = await fetchText(l.path, fetchFn);
    files.push({ file: l.file, group: group.name, text, size: text.length, sha: l.sha });
    onProgress(++done, group.libs.length);
  }
  await putFiles(files);
  return files.length;
}

// Offline-Weg: Dateien aus einem Ordner (entpacktes Bibliotheks-ZIP) oder einzelne .py-Dateien
export async function importFileList(fileList) {
  const files = [];
  for (const f of Array.from(fileList)) {
    if (!/^nitbw_.*\.py$/.test(f.name)) continue;
    const rel = (f.webkitRelativePath || '').split('/');
    const group = rel.length >= 2 ? rel[rel.length - 2] : 'Eigene';
    const text = await f.text();
    files.push({ file: f.name, group, text, size: text.length, sha: '' });
  }
  await putFiles(files);
  return files.length;
}

export const fmtKB = (n) => (n / 1024 < 10 ? (n / 1024).toFixed(1).replace('.', ',') : Math.round(n / 1024)) + ' KB';
