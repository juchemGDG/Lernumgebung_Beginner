import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mische, istRichtig, werteAus } from '../js/quiz.js';
import { alleSchritte } from '../js/kurs.js';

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
  const o = { art: 'ordnen', zeilen: ['for i in range(2):', '    figur.gehe()', '    figur.gehe()', 'figur.sage(1)'] };
  assert.ok(istRichtig(o, [0, 1, 2, 3]));
  assert.ok(istRichtig(o, [0, 2, 1, 3]), 'gleiche Zeilen sind austauschbar');
  assert.ok(!istRichtig(o, [1, 0, 2, 3]));
  assert.deepEqual(werteAus([a, o], [1, [3, 2, 1, 0]]), { ergebnisse: [true, false], richtig: 1, gesamt: 2 });
});

test('Quizdateien: zu jedem Quiz-Schritt eine gültige Datei', () => {
  const quizze = alleSchritte().filter((s) => s.typ === 'quiz' && s.teil.id === 'teil1');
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

test('Lektionen: zu jedem Lektionsschritt von Teil 1 ein Text', () => {
  const da = new Set(readdirSync(new URL('../inhalte/', import.meta.url)));
  for (const s of alleSchritte().filter((s) => s.typ === 'lektion' && s.teil.id === 'teil1'))
    assert.ok(da.has(`${s.id}.md`), s.id);
});

test('Zusatzaufgaben: Datei zu jedem Schritt', () => {
  const da = new Set(readdirSync(new URL('../inhalte/aufgaben/', import.meta.url)));
  for (const s of alleSchritte().filter((s) => s.datei)) assert.ok(da.has(`${s.datei}.kubix.json`), s.id);
});
