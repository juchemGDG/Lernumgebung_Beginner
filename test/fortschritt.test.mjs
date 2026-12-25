import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/fortschritt.js';
import { KURS, alleSchritte, nachbarn } from '../js/kurs.js';

const kapitel = {
  id: 'x', titel: 'X', konzept: 'Schleife',
  schritte: [
    { id: 'l', typ: 'lektion', titel: 'L' },
    { id: 'a', typ: 'aufgabe', titel: 'A' },
    { id: 'q', typ: 'quiz', titel: 'Q' },
    { id: 'z', typ: 'aufgabe', titel: 'Z', pflicht: false },
  ],
};

function alleErledigt(stand, { versuche = 1, tipps = 0, quiz = 1 } = {}) {
  F.markiereGelesen(stand, 'l');
  for (let i = 1; i < versuche; i++) F.vermerkeVersuch(stand, 'a', false);
  F.vermerkeVersuch(stand, 'a', true);
  for (let i = 0; i < tipps; i++) F.vermerkeTipp(stand, 'a');
  F.vermerkeQuiz(stand, 'q', Math.round(quiz * 4), 4);
  if (quiz < F.QUIZ_GRENZE) F.vermerkeQuiz(stand, 'q', 4, 4);
  return stand;
}

test('unberührtes Kapitel ist offen', () => {
  const b = F.bewerteKapitel(kapitel, F.leererStand());
  assert.equal(b.status, 'offen');
  assert.equal(b.pflichtGesamt, 3);
});

test('teilweise erledigt -> begonnen', () => {
  const s = F.markiereGelesen(F.leererStand(), 'l');
  assert.equal(F.bewerteKapitel(kapitel, s).status, 'begonnen');
});

test('fehlgeschlagener Versuch zählt als begonnen', () => {
  const s = F.vermerkeVersuch(F.leererStand(), 'a', false);
  assert.equal(F.bewerteKapitel(kapitel, s).status, 'begonnen');
});

test('glatt durch -> erreicht', () => {
  const b = F.bewerteKapitel(kapitel, alleErledigt(F.leererStand()));
  assert.equal(b.status, 'erreicht');
  assert.deepEqual(b.hinweise, []);
});

test('viele Versuche -> Übung mit Zusatzaufgabe', () => {
  const b = F.bewerteKapitel(kapitel, alleErledigt(F.leererStand(), { versuche: F.VIELE_VERSUCHE }));
  assert.equal(b.status, 'ueben');
  assert.deepEqual(b.empfohlen.map((s) => s.id), ['z']);
  assert.match(b.hinweise[0], /Anläufe/);
});

test('eigene Grenze für Läufe (vieleVersuche), z. B. bei Aufgaben in Teilschritten', () => {
  const k = { ...kapitel, schritte: kapitel.schritte.map((s) => (s.id === 'a' ? { ...s, vieleVersuche: 10 } : s)) };
  assert.equal(F.bewerteKapitel(k, alleErledigt(F.leererStand(), { versuche: 9 })).status, 'erreicht');
  assert.equal(F.bewerteKapitel(k, alleErledigt(F.leererStand(), { versuche: 10 })).status, 'ueben');
});

test('viele Tipps -> Übung', () => {
  const b = F.bewerteKapitel(kapitel, alleErledigt(F.leererStand(), { tipps: F.VIELE_TIPPS }));
  assert.equal(b.status, 'ueben');
});

test('schwacher erster Quizdurchgang -> Übung, auch wenn später bestanden', () => {
  const s = alleErledigt(F.leererStand(), { quiz: 0.5 });
  assert.equal(s.schritte.q.erledigt, true);
  assert.equal(s.schritte.q.ersterQuizAnteil, 0.5);
  assert.equal(F.bewerteKapitel(kapitel, s).status, 'ueben');
});

test('nach erledigter Zusatzaufgabe -> erreicht', () => {
  const s = alleErledigt(F.leererStand(), { versuche: 6 });
  F.vermerkeVersuch(s, 'z', true);
  assert.equal(F.bewerteKapitel(kapitel, s).status, 'erreicht');
});

test('Musterlösung vor dem Erfolg -> Übung, danach angesehen zählt nicht', () => {
  const s = F.leererStand();
  F.vermerkeLoesung(s, 'a');
  assert.equal(F.bewerteKapitel(kapitel, alleErledigt(s)).status, 'ueben');
  assert.match(F.bewerteKapitel(kapitel, s).hinweise[0], /Musterlösung/);

  const t = alleErledigt(F.leererStand());
  F.vermerkeLoesung(t, 'a');
  assert.equal(t.schritte.a.loesungGesehen, false);
  assert.equal(F.bewerteKapitel(kapitel, t).status, 'erreicht');
});

// Kapitel ohne Zusatzaufgabe (wie strom, board, led in Teil 2)
const ohneZusatz = { ...kapitel, schritte: kapitel.schritte.filter((s) => s.pflicht !== false) };

test('ohne Zusatzaufgabe: schwaches Quiz -> Übung mit Links zum Wiederholen', () => {
  const b = F.bewerteKapitel(ohneZusatz, alleErledigt(F.leererStand(), { quiz: 0.25 }));
  assert.equal(b.status, 'ueben');
  assert.deepEqual(b.empfohlen, []);
  assert.deepEqual(b.wiederholen.map((s) => s.id), ['l', 'q']);
  assert.match(b.hinweise[0], /25 %/);
});

test('ohne Zusatzaufgabe: Musterlösung, viele Läufe -> Übung, Aufgabe zum Wiederholen', () => {
  const s = F.leererStand();
  F.vermerkeLoesung(s, 'a');
  const b = F.bewerteKapitel(ohneZusatz, alleErledigt(s, { versuche: 12 }));
  assert.equal(b.status, 'ueben');
  assert.deepEqual(b.wiederholen.map((x) => x.id), ['l', 'a', 'q']);
});

test('ohne Zusatzaufgabe: Quiz noch einmal bestanden -> erreicht', () => {
  const s = alleErledigt(F.leererStand(), { quiz: 0.25 });
  assert.equal(s.schritte.q.bestanden, 1);
  F.vermerkeQuiz(s, 'q', 2, 4);                    // nicht bestanden: zählt nicht
  assert.equal(F.bewerteKapitel(ohneZusatz, s).status, 'ueben');
  F.vermerkeQuiz(s, 'q', 3, 4);
  assert.equal(s.schritte.q.bestanden, 2);
  const b = F.bewerteKapitel(ohneZusatz, s);
  assert.equal(b.status, 'erreicht');
  assert.deepEqual(b.wiederholen, []);
  assert.equal(F.normalisiere(JSON.parse(F.alsDatei(s))).schritte.q.bestanden, 2);
});

test('mit Zusatzaufgabe: Quiz wiederholen löst die Empfehlung nicht auf', () => {
  const s = alleErledigt(F.leererStand(), { quiz: 0.25 });
  F.vermerkeQuiz(s, 'q', 4, 4);
  assert.equal(F.bewerteKapitel(kapitel, s).status, 'ueben');
});

// Abkürzung: Zielaufgabe des Kapitels (kurs.js: ziel) ohne Musterlösung gelöst
const mitZiel = { ...kapitel, ziel: 'a', schritte: [{ id: 'v', typ: 'aufgabe', titel: 'V' }, ...kapitel.schritte] };

test('Abkürzung: Zielaufgabe gelöst -> Schritte davor geschafft, das Quiz danach bleibt', () => {
  const s = F.vermerkeVersuch(F.leererStand(), 'a', true);
  assert.deepEqual([...F.uebersprungen(mitZiel, s)], ['v', 'l']);
  assert.deepEqual(['v', 'l', 'a', 'q'].map((id) => F.geschafft(mitZiel, id, s)), [true, true, true, false]);
  const b = F.bewerteKapitel(mitZiel, s);
  assert.deepEqual([b.status, b.pflichtErledigt, b.pflichtGesamt], ['begonnen', 3, 4]);
  F.vermerkeQuiz(s, 'q', 4, 4);
  assert.equal(F.bewerteKapitel(mitZiel, s).status, 'erreicht');
  assert.deepEqual(F.teilFortschritt({ kapitel: [mitZiel] }, s), { fertig: 4, gesamt: 4, anteil: 1 });
  assert.equal(s.schritte.v, undefined);           // im Lernstand steht nur, was wirklich gemacht wurde
});

test('Abkürzung: nicht mit Musterlösung, nicht ohne Erfolg, nicht ohne ziel', () => {
  const s = F.vermerkeVersuch(F.leererStand(), 'a', false);
  assert.equal(F.uebersprungen(mitZiel, s).size, 0);
  F.vermerkeLoesung(s, 'a');
  F.vermerkeVersuch(s, 'a', true);
  assert.equal(F.uebersprungen(mitZiel, s).size, 0);
  assert.equal(F.uebersprungen(kapitel, F.vermerkeVersuch(F.leererStand(), 'a', true)).size, 0);
});

test('Abkürzung: abgebrochene Versuche davor zählen nicht als schwer, die Zielaufgabe selbst schon', () => {
  const s = F.leererStand();
  F.vermerkeLoesung(s, 'v');                       // Musterlösung der Vorübung angesehen, nicht gelöst
  F.vermerkeVersuch(s, 'a', true);
  F.vermerkeQuiz(s, 'q', 4, 4);
  assert.deepEqual(F.bewerteKapitel(mitZiel, s).hinweise, []);
  const t = F.leererStand();
  for (let i = 1; i < F.VIELE_VERSUCHE; i++) F.vermerkeVersuch(t, 'a', false);
  F.vermerkeVersuch(t, 'a', true);
  F.vermerkeQuiz(t, 'q', 4, 4);
  assert.equal(F.bewerteKapitel(mitZiel, t).status, 'ueben');
});

test('Kurs: jedes Kapitel mit Inhalt hat eine Zielaufgabe, das Quiz folgt darauf oder ist es selbst', () => {
  for (const k of KURS.teile.filter((t) => !t.ohneTeil).flatMap((t) => t.kapitel)) {
    const i = k.schritte.findIndex((s) => s.id === k.ziel);
    assert.ok(i > 0, k.id);
    assert.notEqual(k.schritte[i].pflicht, false, k.id);
    assert.ok(k.schritte.slice(i).some((s) => s.typ === 'quiz'), k.id);
  }
});

test('Hinweis vor der Musterlösung passt zum Kapitel', () => {
  assert.match(F.loesungsWarnung(kapitel, kapitel.schritte[1]), /Zusatzaufgabe/);
  const ohne = F.loesungsWarnung(ohneZusatz, ohneZusatz.schritte[1]);
  assert.doesNotMatch(ohne, /Zusatzaufgabe/);
  assert.match(ohne, /wiederholen/);
  assert.doesNotMatch(F.loesungsWarnung(kapitel, kapitel.schritte[3]), /Zusatzaufgabe|wiederholen/);   // die Zusatzaufgabe selbst
});

test('Kurs: Teil-2-Kapitel ohne Zusatzaufgabe enden mit einem Quiz (zum Auflösen der Empfehlung)', () => {
  for (const k of KURS.teile.flatMap((t) => t.kapitel).filter((k) => k.konzept && k.schritte.every((s) => s.pflicht !== false)))
    assert.equal(k.schritte.at(-1).typ, 'quiz', k.id);
});

test('Erfolg nach Erfolg ändert versucheBisErfolg nicht', () => {
  const s = F.leererStand();
  F.vermerkeVersuch(s, 'a', false);
  F.vermerkeVersuch(s, 'a', true);
  F.vermerkeVersuch(s, 'a', false);
  assert.equal(s.schritte.a.versucheBisErfolg, 2);
  assert.equal(s.schritte.a.versuche, 3);
  assert.equal(s.schritte.a.erledigt, true);
});

test('Export/Import-Rundreise', () => {
  const s = alleErledigt(F.leererStand());
  s.einstellungen.board = 'pico';
  F.merkeCode(s, 'a', 'kubi.gehe(4)\n');
  const zurueck = F.normalisiere(JSON.parse(F.alsDatei(s)));
  assert.deepEqual(zurueck.schritte, s.schritte);
  assert.equal(zurueck.einstellungen.board, 'pico');
});

test('Schalter „Noch schwerer“ übersteht Export/Import, ungültige Werte nicht', () => {
  const s = F.leererStand();
  F.merkeSchwerer(s, 'k6b', true);
  assert.equal(F.normalisiere(JSON.parse(F.alsDatei(s))).schritte.k6b.schwerer, true);
  F.merkeSchwerer(s, 'k6b', false);
  assert.equal('schwerer' in s.schritte.k6b, false);
  s.schritte.k6b.schwerer = 'ja';
  assert.equal('schwerer' in F.normalisiere(JSON.parse(F.alsDatei(s))).schritte.k6b, false);
});

test('Datei für die Auswertung: Zähler und Zeiten, keine Programme, Schaltungen oder Zeitpunkte', () => {
  const s = alleErledigt(F.leererStand());
  F.merkeCode(s, 'a', 'GEHEIM');
  F.merkeProjekt(s, 'a', { comps: [{ id: 'D1', type: 'led' }], wires: [] });
  const text = F.alsAuswertung(s, { a: { gesamt: 90, bisErfolg: 60 } });
  const datei = JSON.parse(text);
  assert.deepEqual(Object.keys(datei), ['format', 'version', 'schritte', 'dauer']);
  assert.deepEqual(datei.schritte.a, { erledigt: true, versuche: 1, versucheBisErfolg: 1, tipps: 0, ersterQuizAnteil: null, bestanden: 0, loesungGesehen: false });
  assert.deepEqual(datei.dauer, { a: { gesamt: 90, bisErfolg: 60 } });
  assert.doesNotMatch(text, /GEHEIM|D1|\d{4}-\d{2}-\d{2}/);
  assert.throws(() => F.normalisiere(datei), /keine Lernstand-Datei/);
});

test('Import lehnt fremde und neuere Dateien ab', () => {
  assert.throws(() => F.normalisiere({ foo: 1 }), /keine Lernstand-Datei/);
  assert.throws(() => F.normalisiere({ format: F.FORMAT, version: F.VERSION + 1 }), /neueren Fassung/);
});

test('Import bereinigt ungültige Werte', () => {
  const s = F.normalisiere({
    format: F.FORMAT, version: 1,
    schritte: { a: { erledigt: 'ja', versuche: -3, tipps: 2.7, ersterQuizAnteil: 7 }, b: null },
    einstellungen: { board: 'arduino' },
  });
  assert.equal(s.schritte.a.erledigt, false);
  assert.equal(s.schritte.a.versuche, 0);
  assert.equal(s.schritte.a.tipps, 2);
  assert.equal(s.schritte.a.ersterQuizAnteil, 1);
  assert.equal(s.schritte.b, undefined);
  assert.equal(s.einstellungen.board, 'esp32');
});

test('Speicher: laden, speichern, defekte Daten', () => {
  const mem = new Map();
  const speicher = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  assert.deepEqual(F.lade(speicher), F.leererStand());
  const s = F.markiereGelesen(F.leererStand(), 'l', new Date('2026-12-17T10:00:00Z'));
  assert.ok(F.speichere(s, speicher));
  assert.equal(F.lade(speicher).schritte.l.zuletzt, '2026-12-17T10:00:00.000Z');
  mem.set(F.SPEICHER_SCHLUESSEL, '{kaputt');
  assert.deepEqual(F.lade(speicher), F.leererStand());
});

test('Kurs: eindeutige Schritt-IDs, jedes Konzeptkapitel hat Pflichtschritte', () => {
  const ids = alleSchritte().map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of KURS.teile) for (const k of t.kapitel)
    assert.ok(k.schritte.some((s) => s.pflicht !== false), k.id);
  const kubix = alleSchritte().filter((s) => s.kubix).map((s) => s.kubix);
  assert.deepEqual(kubix, [1, 2, 3, 4, 6, 7, 8]);   // 5 (Treppe) steht in drei eigenen Schritten im Kurs
  assert.deepEqual(ids.filter((id) => id.startsWith('k5')), ['k5-turm', 'k5-stufen', 'k5', 'k5b']);
  assert.deepEqual(ids.filter((id) => /^k[78]/.test(id)), ['k7-treppe', 'k7', 'k7b', 'k8-tuerme', 'k8', 'k8b']);
});

test('Kurs: Nachbarn', () => {
  const ids = alleSchritte().map((s) => s.id);
  assert.equal(nachbarn(ids[0]).zurueck, null);
  assert.equal(nachbarn(ids[0]).weiter.id, ids[1]);
  assert.equal(nachbarn(ids.at(-1)).weiter, null);
});

test('BoardLab-Projekt: nur bekannte Felder, übersteht Export/Import', async () => {
  const F = await import('../js/fortschritt.js');
  const stand = F.leererStand();
  F.merkeProjekt(stand, 'b1', { format: 'boardlab', board: 'esp32', comps: [{ id: 'D1', type: 'led', x: 1, y: 2 }, { kaputt: 1 }],
    wires: [{ a: 'B:3V3', b: 'R1:1', c: '#f00' }, 'x'], code: 'print(1)', boese: '<script>' });
  assert.deepEqual(stand.schritte.b1.projekt, { comps: [{ id: 'D1', type: 'led', x: 1, y: 2 }], wires: [{ a: 'B:3V3', b: 'R1:1', c: '#f00' }], code: 'print(1)' });
  const wieder = F.normalisiere(JSON.parse(F.alsDatei(stand)));
  assert.deepEqual(wieder.schritte.b1.projekt, stand.schritte.b1.projekt);
  assert.equal(F.bereinigeProjekt({ comps: 'x', wires: [] }), null);
  assert.equal(F.bereinigeProjekt({ comps: [{ id: 'D1', type: 'led', n: 'x'.repeat(F.MAX_PROJEKT) }], wires: [] }), null);
});

test('vermerkeErfolg: Läufe davor zählen, mindestens 1, nur beim ersten Mal', () => {
  const s = F.leererStand();
  F.vermerkeErfolg(s, 'b1');
  assert.equal(s.schritte.b1.versucheBisErfolg, 1);
  F.vermerkeVersuch(s, 'b2', false); F.vermerkeVersuch(s, 'b2', false); F.vermerkeVersuch(s, 'b2', false);
  F.vermerkeErfolg(s, 'b2');
  F.vermerkeVersuch(s, 'b2', false);
  F.vermerkeErfolg(s, 'b2');
  assert.equal(s.schritte.b2.versucheBisErfolg, 3);
  assert.ok(s.schritte.b2.erledigt);
});

test('loesche entfernt Lernstand und BoardLab-Einstellungen, sonst nichts', () => {
  const daten = { [F.SPEICHER_SCHLUESSEL]: '{}', 'boardlab.zoom': '1.5', 'boardlab.muted': '1', 'anderes': 'x' };
  const speicher = Object.create({ removeItem(k) { delete this[k]; } });
  Object.assign(speicher, daten);
  F.loesche(speicher);
  assert.deepEqual(Object.keys(speicher), ['anderes']);
});

test('teilFortschritt: Summe der Pflichtschritte je Teil, zusammen gleich dem Gesamtfortschritt', () => {
  const stand = F.leererStand();
  F.markiereGelesen(stand, 'start-willkommen');
  F.markiereGelesen(stand, 'strom-lektion');
  F.markiereGelesen(stand, 'reihenfolge-lektion');
  F.markiereGelesen(stand, 'abschluss-lektion');
  const [t0, t1, t2, t3] = KURS.teile.map((t) => F.teilFortschritt(t, stand));
  assert.deepEqual(KURS.teile.map((t) => t.id), ['einstieg', 'teil1', 'teil2', 'ausklang']);
  assert.deepEqual(KURS.teile.map((t) => !!t.ohneTeil), [true, false, false, true],
    'Willkommen steht vor, Abschluss nach Teil 1 und Teil 2');
  assert.deepEqual([t0.fertig, t0.gesamt], [1, 2]);
  assert.equal(t1.fertig, 1);
  assert.equal(t2.fertig, 1);
  assert.deepEqual([t3.fertig, t3.gesamt], [1, 1]);
  const pflicht = (teil) => alleSchritte().filter((s) => s.teil === teil && s.pflicht).length;
  assert.equal(t1.gesamt, pflicht(KURS.teile[1]));
  assert.equal(t2.gesamt, pflicht(KURS.teile[2]));
  const g = F.gesamtFortschritt(KURS, stand);
  assert.deepEqual([g.fertig, g.gesamt], [4, t0.gesamt + t1.gesamt + t2.gesamt + t3.gesamt]);
});
