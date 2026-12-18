// libdialog.js – Dialog „Bibliotheken“ (Katalog von GitHub, Installieren/Entfernen, Offline-Import, Beispiele laden)
import * as libs from './libs.js';

const $ = (id) => document.getElementById(id);
const CACHE_KEY = 'boardlab.libs.catalog';

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); }
  for (const k of kids) if (k != null) e.append(k);
  return e;
}

export function initLibDialog({ loadExample, confirmReplace = () => true, onChange = () => {}, fetchFn = (...a) => fetch(...a) }) {
  const dlg = $('libDlg'), list = $('libList'), status = $('libStatus');
  let catalog = [], installed = new Map(), busy = false, openExamples = new Set();
  try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (c && Array.isArray(c.groups)) catalog = c.groups; } catch (e) { /* ignorieren */ }

  const say = (text, cls = '') => { status.textContent = text; status.className = cls; };
  async function refreshInstalled() {
    installed = new Map((await libs.listInstalled()).map((f) => [f.file, f]));
    const groups = new Set([...installed.values()].map((f) => f.group));
    $('libCount').textContent = groups.size ? ` (${groups.size})` : '';
    onChange(installed);
  }
  refreshInstalled();

  function groupState(g) {
    const have = g.libs.filter((l) => installed.has(l.file));
    if (!have.length) return 'none';
    if (have.length < g.libs.length) return 'partial';
    return g.libs.some((l) => l.sha && installed.get(l.file).sha && installed.get(l.file).sha !== l.sha) ? 'update' : 'ok';
  }

  function render() {
    list.replaceChildren();
    // Gruppen, die installiert, aber nicht im Katalog sind (z. B. aus einem Ordner importiert)
    const known = new Set(catalog.flatMap((g) => g.libs.map((l) => l.file)));
    const extra = new Map();
    for (const f of installed.values()) if (!known.has(f.file)) { if (!extra.has(f.group)) extra.set(f.group, { name: f.group, libs: [], examples: [], local: true }); extra.get(f.group).libs.push({ file: f.file, path: '', size: f.size, sha: '' }); }
    const rows = [...catalog, ...extra.values()];
    $('libAll').disabled = busy || !catalog.length;
    if (!rows.length) { list.append(h('div', { class: 'libEmpty' }, 'Noch kein Katalog geladen. „Katalog von GitHub laden“ anklicken – oder ohne Internet einen Ordner mit den Bibliotheken wählen.')); return; }
    for (const g of rows) {
      const st = groupState(g);
      const size = g.libs.reduce((a, l) => a + (l.size || 0), 0);
      const label = { none: '–', ok: '✓ installiert', partial: 'teilweise', update: 'Update verfügbar' }[st];
      const row = h('div', { class: 'libRow', 'data-group': g.name },
        h('div', { class: 'libMain' },
          h('b', {}, g.name),
          h('span', { class: 'libFiles', title: g.libs.map((l) => l.file).join('\n') }, g.libs.map((l) => l.file).join(', ')),
          h('span', { class: 'libSize' }, libs.fmtKB(size)),
          h('span', { class: 'libState ' + st }, label),
          g.local ? null : h('button', { onclick: () => doInstall(g), disabled: busy ? '' : null }, st === 'none' || st === 'partial' ? 'Installieren' : st === 'update' ? 'Aktualisieren' : 'Neu laden'),
          st === 'none' ? null : h('button', { onclick: () => doRemove(g), disabled: busy ? '' : null }, 'Entfernen'),
          g.examples.length ? h('button', { onclick: () => { if (openExamples.has(g.name)) openExamples.delete(g.name); else openExamples.add(g.name); render(); } }, `Beispiele ${openExamples.has(g.name) ? '▴' : '▾'}`) : null));
      if (openExamples.has(g.name)) {
        const ex = h('div', { class: 'libExamples' });
        for (const e of g.examples) ex.append(h('button', { title: 'Beispielprogramm in den Editor laden', onclick: () => doExample(e) }, e.file.replace(/^beispiel_/, '').replace(/\.py$/, '')));
        row.append(ex);
      }
      list.append(row);
    }
  }

  async function guard(fn, okText) {
    if (busy) return;
    busy = true; render();
    try { await fn(); await refreshInstalled(); if (okText) say(okText, 'ok'); }
    catch (err) {
      const offline = err instanceof TypeError;   // fetch ohne Verbindung
      say((offline ? 'Keine Verbindung zu GitHub. ' : '') + (err.message || err) + (offline ? ' Ohne Internet: „Aus Ordner …“ mit dem entpackten Bibliotheks-ZIP verwenden.' : ''), 'err');
    }
    busy = false; render();
  }

  const doCatalog = () => guard(async () => {
    say('Lade Katalog von GitHub …');
    catalog = await libs.fetchCatalog(fetchFn);
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), groups: catalog })); } catch (e) { /* ignorieren */ }
  }, null).then(() => { if (catalog.length && !status.className.includes('err')) say(`${catalog.length} Bibliotheken im Katalog (${libs.REPO.owner}/${libs.REPO.repo}).`, 'ok'); });

  const doInstall = (g) => guard(async () => {
    await libs.installGroup(g, { fetchFn, onProgress: (i, n) => say(`${g.name}: Datei ${i} von ${n} …`) });
  }, null).then(() => { if (!status.className.includes('err')) say(`${g.name} installiert.`, 'ok'); });

  const doRemove = (g) => guard(async () => { await libs.removeFiles(g.libs.map((l) => l.file)); }, `${g.name} entfernt.`);

  const doAll = () => guard(async () => {
    let n = 0;
    for (const g of catalog) {
      if (groupState(g) === 'ok') continue;
      say(`Installiere ${g.name} (${++n}) …`);
      await libs.installGroup(g, { fetchFn });
      await refreshInstalled();
    }
  }, 'Alle Bibliotheken sind installiert.');

  const doExample = async (e) => {
    if (!confirmReplace()) return;
    try {
      say(`Lade ${e.file} …`);
      const text = await libs.fetchText(e.path, fetchFn);
      loadExample(text, e.file);
      say(`${e.file} in den Editor geladen.`, 'ok');
      dlg.close();
    } catch (err) { say((err instanceof TypeError ? 'Keine Verbindung zu GitHub. ' : '') + (err.message || err), 'err'); }
  };

  $('libReload').onclick = doCatalog;
  $('libAll').onclick = doAll;
  $('libFolder').onclick = () => $('libFolderIn').click();
  $('libFolderIn').onchange = (e) => {
    const files = Array.from(e.target.files);   // vor dem Zurücksetzen kopieren: die Liste leert sich mit dem Wert
    e.target.value = '';
    guard(async () => { const n = await libs.importFileList(files); if (!n) throw new Error('Keine nitbw_*.py-Dateien gefunden.'); say(`${n} Datei(en) installiert.`, 'ok'); }, null);
  };
  $('libClose').onclick = () => dlg.close();
  $('bLibs').onclick = async () => {
    await refreshInstalled();
    say(catalog.length ? `${catalog.length} Bibliotheken im Katalog. „Katalog von GitHub laden“ aktualisiert die Liste.` : 'Wähle eine Bibliothek aus dem Katalog von GitHub oder importiere einen Ordner.');
    render();
    dlg.showModal();
    if (!catalog.length) doCatalog();
  };
  return { refreshInstalled, getAll: libs.loadAll };
}
