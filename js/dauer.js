// Zeit je Schritt – wie der Lernstand nur in diesem Browser (localStorage), nie an einen Server geschickt.
//
// Gezählt wird nur Zeit, in der jemand arbeitet: Zwischen zwei Eingaben (Maus, Tastatur, Scrollen) dürfen höchstens
// PAUSE_NACH Sekunden liegen, sonst war es eine Pause. Ist der Tab nicht zu sehen, zählt nichts.
//
// Die Zeiten stehen unter einem eigenen Schlüssel, nicht im Lernstand: Ein zweiter offener Tab lädt seine Seite neu, sobald
// sich der Lernstand ändert (app.js, storage) – das soll nicht bei jedem Wechsel des Tabs passieren.

export const DAUER_SCHLUESSEL = 'lernumgebung.dauer.v1';
/** Längste Lücke zwischen zwei Eingaben in Sekunden, die noch als Arbeitszeit zählt (z. B. Lesen ohne Scrollen). */
export const PAUSE_NACH = 180;
const HOECHSTENS = 360000;   // 100 Stunden je Schritt

const sekunden = (v) => (Number.isFinite(v) && v >= 0 ? Math.min(HOECHSTENS, Math.round(v)) : 0);

/** Zeiten aus Speicher oder Importdatei in Form bringen: { id: { gesamt, bisErfolg } } in Sekunden, bisErfolg null = offen. */
export function normalisiereDauer(roh) {
  const dauer = {};
  for (const [id, e] of Object.entries(roh && typeof roh === 'object' ? roh : {}))
    if (/^[\w-]+$/.test(id) && e && typeof e === 'object')
      dauer[id] = { gesamt: sekunden(e.gesamt), bisErfolg: e.bisErfolg == null ? null : sekunden(e.bisErfolg) };
  return dauer;
}

export function ladeDauer(speicher = globalThis.localStorage) {
  try {
    return normalisiereDauer(JSON.parse(speicher?.getItem(DAUER_SCHLUESSEL) || '{}'));
  } catch {
    return {};
  }
}

export function speichereDauer(dauer, speicher = globalThis.localStorage) {
  try {
    speicher?.setItem(DAUER_SCHLUESSEL, JSON.stringify(dauer));
  } catch { /* Speicher gesperrt: ohne Zeiten geht alles andere weiter */ }
}

export function loescheDauer(speicher = globalThis.localStorage) {
  try {
    speicher?.removeItem(DAUER_SCHLUESSEL);
  } catch { /* Speicher gesperrt */ }
}

/** Zählt Sekunden zu einem Schritt dazu (liest vorher neu ein: andere Tabs zählen auch). geschafft: hier endet „bisErfolg“. */
export function zaehleDauer(id, s, geschafft = false, speicher = globalThis.localStorage) {
  const dauer = ladeDauer(speicher);
  const e = (dauer[id] ||= { gesamt: 0, bisErfolg: null });
  e.gesamt = sekunden(e.gesamt + s);
  if (geschafft && e.bisErfolg == null) e.bisErfolg = e.gesamt;
  speichereDauer(dauer, speicher);
}

/** Summe über Schritte in Sekunden. */
export const summeDauer = (dauer, ids) => ids.reduce((s, id) => s + (dauer[id]?.gesamt || 0), 0);

/** 0 → „–“, 50 → „unter 1 Min.“, 720 → „12 Min.“, 4500 → „1 Std. 15 Min.“ */
export function dauerText(s) {
  if (!s) return '–';
  const min = Math.round(s / 60);
  if (min < 1) return 'unter 1 Min.';
  return min < 60 ? `${min} Min.` : `${Math.floor(min / 60)} Std.${min % 60 ? ` ${min % 60} Min.` : ''}`;
}

/** Misst die Arbeitszeit an einem Schritt. zaehle(id, sekunden, geschafft) bekommt das Ergebnis, jetzt() liefert Sekunden. */
export class Stoppuhr {
  constructor(zaehle = zaehleDauer, jetzt = () => Date.now() / 1000) {
    Object.assign(this, { zaehle, jetzt, id: null, summe: 0, letzte: 0, laeuft: false, offen: false });
  }

  /** Neuer Schritt (null: keine Messung). offen: noch nicht geschafft, der Erfolg wird also festgehalten. */
  beginne(id, offen = true) {
    this.pause();
    Object.assign(this, { id, offen, summe: 0 });
    this.weiter();
  }

  /** Eine Eingabe: Die Zeit seit der letzten zählt, wenn die Lücke nicht zu groß ist. */
  aktiv() {
    if (!this.laeuft || !this.id) return;
    const t = this.jetzt(), luecke = t - this.letzte;
    if (luecke > 0 && luecke <= PAUSE_NACH) this.summe += luecke;
    this.letzte = t;
  }

  /** Der Schritt ist geschafft – gemessen wird trotzdem weiter. */
  erfolg() {
    if (!this.offen) return;
    this.aktiv();
    this.sichere(true);
    this.offen = false;
  }

  /** Tab nicht mehr zu sehen oder Seite verlassen. */
  pause() {
    this.aktiv();
    this.laeuft = false;
    if (this.id && this.summe >= 1) this.sichere(false);
  }

  weiter() {
    this.letzte = this.jetzt();
    this.laeuft = true;
  }

  sichere(geschafft) {
    if (this.id) this.zaehle(this.id, this.summe, geschafft);
    this.summe = 0;
  }
}

const EINGABEN = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'touchmove'];

/** Meldet der Uhr Eingaben in einem Fenster (auch im eingebetteten BoardLab, gleiche Herkunft). */
export function beobachteEingaben(uhr, fenster) {
  uhr.beiEingabe ||= () => uhr.aktiv();          // dieselbe Funktion: doppeltes Anmelden bleibt ohne Folgen
  for (const art of EINGABEN) fenster.addEventListener(art, uhr.beiEingabe, { capture: true, passive: true });
}
