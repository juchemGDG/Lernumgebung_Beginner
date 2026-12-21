import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mische, istRichtig, werteAus } from '../js/quiz.js';
import { alleSchritte, lektionsDatei } from '../js/kurs.js';

test('mische: fest, vollständig, nie schon richtig sortiert', () => {
  for (let n = 2; n < 8; n++)
    for (const saat of ['a', 'b', 'quiz-1', 'schleife-quiz-2']) {
      const m = mische(n, saat);
      assert.deepEqual([...m].sort((a, b) => a - b), [...Array(n).keys()]);
      assert.ok(m.some((x, i) => x !== i), `${n} ${saat}`);
      assert.deepEqual(mische(n, saat), m);
    }
});

test('Auswahl und Ordnen bewerten', () => {
  const a = { art: 'auswahl', antworten: ['x', 'y'], richtig: 1 };
  assert.ok(istRichtig(a, 1));
  assert.ok(!istRichtig(a, 0));
  assert.ok(!istRichtig(a, null));
  const o = { art: 'ordnen', zeilen: ['for i in range(2):', '    kubi.gehe()', '    kubi.gehe()', 'kubi.sage(1)'] };
  assert.ok(istRichtig(o, [0, 1, 2, 3]));
  assert.ok(istRichtig(o, [0, 2, 1, 3]), 'gleiche Zeilen sind austauschbar');
  assert.ok(!istRichtig(o, [1, 0, 2, 3]));
  assert.deepEqual(werteAus([a, o], [1, [3, 2, 1, 0]]), { ergebnisse: [true, false], richtig: 1, gesamt: 2 });
});

test('Quizdateien: zu jedem Quiz-Schritt eine gültige Datei', () => {
  const quizze = alleSchritte().filter((s) => s.typ === 'quiz');
  for (const s of quizze) {
    const { fragen } = JSON.parse(readFileSync(new URL(`../inhalte/${s.id}.json`, import.meta.url), 'utf8'));
    assert.ok(fragen.length >= 4, s.id);
    for (const [i, f] of fragen.entries()) {
      const wo = `${s.id} Frage ${i + 1}`;
      assert.ok(f.frage && f.erklaerung, wo);
      if (f.art === 'auswahl') {
        assert.ok(f.antworten.length >= 2 && Number.isInteger(f.richtig) && f.richtig < f.antworten.length, wo);
        assert.equal(new Set(f.antworten).size, f.antworten.length, wo);
      } else {
        assert.equal(f.art, 'ordnen', wo);
        assert.ok(f.zeilen.length >= 3, wo);
      }
    }
  }
});

test('Lektionen: zu jedem Lektionsschritt ein Text, mit „Für deinen Unterricht“ am Ende, Bilder vorhanden', () => {
  const da = new Set(readdirSync(new URL('../inhalte/', import.meta.url)));
  const bilder = new Set(readdirSync(new URL('../bilder/', import.meta.url)));
  for (const s of alleSchritte().filter((s) => s.typ === 'lektion')) {
    assert.ok(da.has(lektionsDatei(s.id)), `${lektionsDatei(s.id)} fehlt – npm run nummern`);
    const text = readFileSync(new URL(`../inhalte/${lektionsDatei(s.id)}`, import.meta.url), 'utf8');
    if (!s.id.startsWith('start-')) assert.match(text, /\n> \[!tipp\] Für deinen Unterricht\n/, s.id);
    for (const [, bild] of text.matchAll(/!\[[^\]]*\]\(bilder\/([^)]+)\)/g)) assert.ok(bilder.has(bild), `${s.id}: ${bild}`);
  }
});

test('Lektionen: keine Markdown-Datei ohne passenden Schritt (alte Nummer?)', () => {
  const soll = new Set(alleSchritte().filter((s) => s.typ === 'lektion').map((s) => lektionsDatei(s.id)));
  for (const f of readdirSync(new URL('../inhalte/', import.meta.url)).filter((f) => f.endsWith('.md'))) {
    assert.ok(soll.has(f), `${f} gehört zu keiner Lektion – npm run nummern`);
  }
});

test('BoardLab-Aufgaben: Datei mit Text, Prüfung, Tipps und Musterlösung', () => {
  for (const s of alleSchritte().filter((s) => s.werkzeug === 'boardlab')) {
    const a = JSON.parse(readFileSync(new URL(`../inhalte/boardlab/${s.id}.json`, import.meta.url), 'utf8'));
    assert.ok(a.text && a.pruefung?.art && a.tipps.length >= 2, s.id);
    assert.ok(Array.isArray(a.loesung.comps) && Array.isArray(a.loesung.wires) && typeof a.loesung.code === 'string', s.id);
  }
});

test('Zusatzaufgaben: Datei zu jedem Schritt', () => {
  const da = new Set(readdirSync(new URL('../inhalte/aufgaben/', import.meta.url)));
  for (const s of alleSchritte().filter((s) => s.datei)) assert.ok(da.has(`${s.datei}.kubix.json`), s.id);
});

test('Begriffe: jedes [[…]] in Lektionen, BoardLab-Aufgaben und Quizzen hat eine Erklärung in inhalte/begriffe.json', () => {
  const begriffe = JSON.parse(readFileSync(new URL('../inhalte/begriffe.json', import.meta.url), 'utf8'));
  for (const [name, text] of Object.entries(begriffe)) assert.ok(typeof text === 'string' && text.trim(), name);
  const bekannt = new Set(Object.keys(begriffe).map((b) => b.toLowerCase()));
  const dateien = [
    ...alleSchritte().filter((s) => s.typ === 'lektion').map((s) => lektionsDatei(s.id)),
    ...alleSchritte().filter((s) => s.typ === 'quiz').map((s) => `${s.id}.json`),
    ...alleSchritte().filter((s) => s.werkzeug === 'boardlab').map((s) => `boardlab/${s.id}.json`),
  ];
  let gefunden = 0;
  for (const datei of dateien) {
    const text = readFileSync(new URL(`../inhalte/${datei}`, import.meta.url), 'utf8');
    for (const [, name] of text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) {
      if (name.includes('::')) {   // Erklärung direkt am Wort: [[Wort::Erklärung]]
        const [wort, erkl] = name.split('::');
        assert.ok(wort.trim() && erkl.trim(), `${datei}: „${name}“ – Wort und Erklärung nötig`);
        continue;
      }
      gefunden++;
      assert.ok(bekannt.has(name.trim().toLowerCase()), `${datei}: „${name}“ fehlt in begriffe.json`);
    }
  }
  assert.ok(gefunden > 10, 'Begriffe werden benutzt');
});

test('Lektionen: „Für deinen Unterricht“ ist nie zugeklappt', () => {
  for (const s of alleSchritte().filter((s) => s.typ === 'lektion')) {
    const text = readFileSync(new URL(`../inhalte/${lektionsDatei(s.id)}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /\[![a-z0-9]+\][+-]\s*Für deinen Unterricht/i, s.id);
  }
});
