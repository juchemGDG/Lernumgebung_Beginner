import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/dauer.js';
import { SPEICHER_SCHLUESSEL } from '../js/fortschritt.js';

function speicher() {
  const mem = new Map();
  return { mem, getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
}

/** Uhr mit gestellter Zeit; eingaben: Zeitpunkte in Sekunden. */
function uhrMitZeit() {
  const s = speicher();
  let t = 1000;
  const uhr = new D.Stoppuhr((id, sek, geschafft) => D.zaehleDauer(id, sek, geschafft, s), () => t);
  return { uhr, dauer: () => D.ladeDauer(s), eingaben: (...zeiten) => zeiten.forEach((z) => { t = 1000 + z; uhr.aktiv(); }), stelle: (z) => { t = 1000 + z; } };
}

test('Lücken bis PAUSE_NACH zählen, längere sind Pausen', () => {
  const { uhr, dauer, eingaben, stelle } = uhrMitZeit();
  uhr.beginne('k1');
  eingaben(30, 60, 60 + D.PAUSE_NACH);                       // 240 s am Stück
  eingaben(1000, 1010);                                      // lange Pause, dann 10 s
  stelle(1015);
  uhr.beginne(null);
  assert.deepEqual(dauer(), { k1: { gesamt: 75 + D.PAUSE_NACH, bisErfolg: null } });
});

test('Zeit bis zum Erfolg wird einmal festgehalten, danach zählt nur die Gesamtzeit weiter', () => {
  const { uhr, dauer, eingaben } = uhrMitZeit();
  uhr.beginne('k1');
  eingaben(100);
  uhr.erfolg();
  eingaben(150);
  uhr.erfolg();
  uhr.beginne('k2');
  eingaben(170);
  uhr.beginne(null);
  assert.deepEqual(dauer(), { k1: { gesamt: 150, bisErfolg: 100 }, k2: { gesamt: 20, bisErfolg: null } });
});

test('schon geschaffter Schritt: kein nachträglicher Erfolg', () => {
  const { uhr, dauer, eingaben } = uhrMitZeit();
  uhr.beginne('k1', false);
  eingaben(40);
  uhr.erfolg();
  uhr.pause();
  assert.deepEqual(dauer(), { k1: { gesamt: 40, bisErfolg: null } });
});

test('verborgener Tab zählt nicht, mehrere Besuche werden summiert', () => {
  const { uhr, dauer, eingaben, stelle } = uhrMitZeit();
  uhr.beginne('k1');
  stelle(20);
  uhr.pause();
  eingaben(50);
  stelle(100);
  uhr.weiter();
  eingaben(110);
  uhr.beginne(null);
  assert.equal(dauer().k1.gesamt, 30);
  uhr.beginne('k1');
  eingaben(120);
  uhr.erfolg();
  assert.deepEqual(dauer().k1, { gesamt: 40, bisErfolg: 40 });
});

test('zwei Tabs zählen zusammen, der Lernstand bleibt unberührt', () => {
  const s = speicher();
  D.zaehleDauer('k1', 10, false, s);
  D.zaehleDauer('k1', 5, false, s);
  assert.equal(D.ladeDauer(s).k1.gesamt, 15);
  assert.deepEqual([...s.mem.keys()], [D.DAUER_SCHLUESSEL]);
  assert.notEqual(D.DAUER_SCHLUESSEL, SPEICHER_SCHLUESSEL);
  D.loescheDauer(s);
  assert.deepEqual(D.ladeDauer(s), {});
});

test('Import bereinigt ungültige Zeiten, gesperrter Speicher stört nicht', () => {
  assert.deepEqual(D.normalisiereDauer({ a: { gesamt: -5, bisErfolg: 'x' }, b: { gesamt: 12.4 }, '<b>': { gesamt: 1 }, c: null }),
    { a: { gesamt: 0, bisErfolg: 0 }, b: { gesamt: 12, bisErfolg: null } });
  assert.deepEqual(D.normalisiereDauer(undefined), {});
  const gesperrt = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } };
  D.zaehleDauer('k1', 5, false, gesperrt);
  D.loescheDauer(gesperrt);
  assert.deepEqual(D.ladeDauer(gesperrt), {});
});

test('Dauer als Text', () => {
  assert.deepEqual([0, 20, 720, 3600, 4500].map(D.dauerText), ['–', 'unter 1 Min.', '12 Min.', '1 Std.', '1 Std. 15 Min.']);
  assert.equal(D.summeDauer({ a: { gesamt: 5 }, b: { gesamt: 7 } }, ['a', 'b', 'c']), 12);
});
