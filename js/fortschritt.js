// Lernstand: wird ausschließlich im Browser gespeichert (localStorage), nie an einen Server
// geschickt. Sichern/Übertragen auf ein anderes Gerät nur über Export/Import einer Datei.
//
// Die Bewertungsfunktionen sind rein (ohne DOM/Speicher) und werden in test/ geprüft.

export const SPEICHER_SCHLUESSEL = 'lernumgebung.lernstand.v1';
export const FORMAT = 'lernumgebung-lernstand';
export const VERSION = 1;

/** Ab so vielen Läufen bis zum ersten Erfolg gilt eine Aufgabe als „schwer gefallen“.
 *  (Jedes „Ausführen“ zählt, auch Ausprobieren – daher nicht zu niedrig. Ein Schritt in kurs.js kann mit
 *  „vieleVersuche“ eine eigene Grenze setzen.) */
export const VIELE_VERSUCHE = 5;
/** Ab so vielen aufgedeckten Tipps gilt eine Aufgabe als „schwer gefallen“. */
export const VIELE_TIPPS = 2;
/** Anteil richtiger Antworten, ab dem ein Quiz bestanden ist. */
export const QUIZ_GRENZE = 0.75;

export function leererStand() {
  return { format: FORMAT, version: VERSION, schritte: {}, einstellungen: { board: 'esp32' } };
}

/** Prüft einen eingelesenen Stand (z. B. aus einer Importdatei) und bringt ihn in Form. */
export function normalisiere(roh) {
  if (!roh || typeof roh !== 'object' || roh.format !== FORMAT)
    throw new Error('Das ist keine Lernstand-Datei dieser Lernumgebung.');
  if (typeof roh.version !== 'number' || roh.version > VERSION)
    throw new Error('Diese Lernstand-Datei stammt aus einer neueren Fassung der Lernumgebung.');
  const stand = leererStand();
  const schritte = roh.schritte && typeof roh.schritte === 'object' ? roh.schritte : {};
  for (const [id, e] of Object.entries(schritte)) {
    if (!e || typeof e !== 'object') continue;
    const n = stand.schritte[id] = {
      erledigt: e.erledigt === true,
      versuche: zahl(e.versuche),
      versucheBisErfolg: e.versucheBisErfolg == null ? null : zahl(e.versucheBisErfolg),
      tipps: zahl(e.tipps),
      ersterQuizAnteil: e.ersterQuizAnteil == null ? null : anteil(e.ersterQuizAnteil),
      bestanden: zahl(e.bestanden),
      loesungGesehen: e.loesungGesehen === true,
      zuletzt: typeof e.zuletzt === 'string' ? e.zuletzt : null,
    };
    if (typeof e.code === 'string') n.code = e.code.slice(0, 20000);
    if (e.schwerer === true) n.schwerer = true;
    const projekt = bereinigeProjekt(e.projekt);
    if (projekt) n.projekt = projekt;
  }
  if (roh.einstellungen && ['esp32', 'pico'].includes(roh.einstellungen.board))
    stand.einstellungen.board = roh.einstellungen.board;
  return stand;
}

/** Größte gemerkte BoardLab-Schaltung (Zeichen als JSON). */
export const MAX_PROJEKT = 200000;

/**
 * BoardLab-Schaltung einer Aufgabe (Bauteile, Drähte, Programm) – nur die bekannten Felder,
 * damit eine Importdatei nichts Fremdes in den Lernstand schleust. null, wenn unbrauchbar.
 */
export function bereinigeProjekt(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.comps) || !Array.isArray(p.wires)) return null;
  const sauber = {
    comps: p.comps.filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.type === 'string').slice(0, 200),
    wires: p.wires.filter((w) => w && typeof w.a === 'string' && typeof w.b === 'string').slice(0, 500),
    code: typeof p.code === 'string' ? p.code.slice(0, 20000) : '',
  };
  if (typeof p.hints === 'boolean') sauber.hints = p.hints;
  return JSON.stringify(sauber).length <= MAX_PROJEKT ? JSON.parse(JSON.stringify(sauber)) : null;
}

function zahl(v) {
  return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
}
function anteil(v) {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}

function eintrag(stand, id) {
  return (stand.schritte[id] ||= {
    erledigt: false, versuche: 0, versucheBisErfolg: null, tipps: 0, ersterQuizAnteil: null, bestanden: 0,
    loesungGesehen: false, zuletzt: null,
  });
}

// --- Änderungen (verändern den übergebenen Stand und geben ihn zurück) ----------------------

export function markiereGelesen(stand, id, jetzt = new Date()) {
  const e = eintrag(stand, id);
  e.erledigt = true;
  e.zuletzt = jetzt.toISOString();
  return stand;
}

/** Eine Prüfung einer Aufgabe wurde ausgeführt. */
export function vermerkeVersuch(stand, id, geloest, jetzt = new Date()) {
  const e = eintrag(stand, id);
  e.versuche += 1;
  if (geloest && !e.erledigt) {
    e.erledigt = true;
    e.versucheBisErfolg = e.versuche;
  }
  e.zuletzt = jetzt.toISOString();
  return stand;
}

/**
 * Eine Aufgabe wurde gelöst, ohne dass ein eigener Prüflauf gezählt wurde (BoardLab: die Schaltung
 * wird laufend geprüft; Läufe zählen beim Start, der Erfolg kommt danach). Mindestens ein Anlauf.
 */
export function vermerkeErfolg(stand, id, jetzt = new Date()) {
  const e = eintrag(stand, id);
  if (!e.erledigt) {
    e.erledigt = true;
    e.versucheBisErfolg = Math.max(1, e.versuche);
  }
  e.zuletzt = jetzt.toISOString();
  return stand;
}

/** Die Musterlösung wurde angezeigt. Zählt nur, solange die Aufgabe noch nicht gelöst war. */
export function vermerkeLoesung(stand, id) {
  const e = eintrag(stand, id);
  if (!e.erledigt) e.loesungGesehen = true;
  return stand;
}

export function vermerkeTipp(stand, id) {
  eintrag(stand, id).tipps += 1;
  return stand;
}

/**
 * Ein Quiz wurde abgegeben; nur der erste Durchgang zählt für die Einschätzung.
 * bestanden zählt die bestandenen Durchgänge (für das Auflösen von „Übung empfohlen“ ohne Zusatzaufgabe).
 */
export function vermerkeQuiz(stand, id, richtig, gesamt, jetzt = new Date()) {
  const e = eintrag(stand, id);
  const a = gesamt > 0 ? richtig / gesamt : 0;
  if (e.ersterQuizAnteil == null) e.ersterQuizAnteil = a;
  e.versuche += 1;
  if (a >= QUIZ_GRENZE) {
    // Lernstände von vor diesem Zähler: ein erledigtes Quiz war mindestens einmal bestanden
    e.bestanden = (e.erledigt ? Math.max(1, e.bestanden || 0) : e.bestanden || 0) + 1;
    e.erledigt = true;
  }
  e.zuletzt = jetzt.toISOString();
  return stand;
}

export function merkeCode(stand, id, code) {
  eintrag(stand, id).code = code;
  return stand;
}

/** Schalter „Noch schwerer“ einer Aufgabe. */
export function merkeSchwerer(stand, id, an) {
  const e = eintrag(stand, id);
  if (an) e.schwerer = true;
  else delete e.schwerer;
  return stand;
}

export function merkeProjekt(stand, id, projekt) {
  const p = bereinigeProjekt(projekt);
  if (p) eintrag(stand, id).projekt = p;
  return stand;
}

// --- Auswertung ------------------------------------------------------------------------------

/**
 * Abkürzung: Ist die Zielaufgabe eines Kapitels (kurs.js: ziel) ohne Musterlösung geschafft, gelten die offenen
 * Pflichtschritte davor als geschafft. Gibt deren ids zurück.
 */
export function uebersprungen(kapitel, stand) {
  const ziel = stand.schritte[kapitel.ziel];
  if (!ziel?.erledigt || ziel.loesungGesehen) return new Set();
  const davor = kapitel.schritte.slice(0, kapitel.schritte.findIndex((s) => s.id === kapitel.ziel));
  return new Set(davor.filter((s) => s.pflicht !== false && !stand.schritte[s.id]?.erledigt).map((s) => s.id));
}

/** Erledigt oder über die Abkürzung übersprungen. */
export const geschafft = (kapitel, id, stand) => !!stand.schritte[id]?.erledigt || uebersprungen(kapitel, stand).has(id);

/**
 * Einschätzung eines Kapitels.
 * status: 'offen' | 'begonnen' | 'erreicht' | 'ueben'
 * hinweise: Sätze für die Rückmeldung, empfohlen: Zusatzschritte, die noch offen sind,
 * wiederholen: bei Kapiteln ohne Zusatzaufgabe die Schritte zum Wiederholen (Lektionen, schwierige Aufgaben, Quiz).
 *
 * Mit Zusatzaufgabe endet „Übung empfohlen“, sobald eine Zusatzaufgabe des Kapitels erledigt ist;
 * ohne Zusatzaufgabe, sobald das Quiz des Kapitels ein weiteres Mal bestanden ist.
 */
export function bewerteKapitel(kapitel, stand) {
  const schritte = kapitel.schritte.map((s) => ({ ...s, pflicht: s.pflicht !== false }));
  const pflicht = schritte.filter((s) => s.pflicht);
  const zusatz = schritte.filter((s) => !s.pflicht);
  const e = (s) => stand.schritte[s.id];
  const erledigt = (s) => !!e(s)?.erledigt;

  const angefangen = schritte.some((s) => e(s) && (e(s).erledigt || e(s).versuche > 0));
  const pflichtErledigt = pflicht.filter((s) => geschafft(kapitel, s.id, stand)).length;
  const ergebnis = {
    status: 'offen', hinweise: [], empfohlen: [], wiederholen: [],
    pflichtErledigt, pflichtGesamt: pflicht.length,
  };
  if (!angefangen) return ergebnis;
  if (pflichtErledigt < pflicht.length) {
    ergebnis.status = 'begonnen';
    return ergebnis;
  }

  const schwer = new Set();
  for (const s of pflicht.filter(erledigt)) {   // übersprungene Schritte sagen nichts darüber, was schwer war
    const x = e(s);
    const hinweis = (text) => { ergebnis.hinweise.push(text); schwer.add(s.id); };
    if (s.typ === 'aufgabe') {
      if (x.loesungGesehen)
        hinweis(`Bei „${s.titel}“ hast du die Musterlösung gebraucht.`);
      else if ((x.versucheBisErfolg ?? 0) >= (s.vieleVersuche ?? VIELE_VERSUCHE))
        hinweis(`„${s.titel}“ hat ${x.versucheBisErfolg} Anläufe gebraucht.`);
      else if (x.tipps >= VIELE_TIPPS)
        hinweis(`Bei „${s.titel}“ hast du ${x.tipps} Tipps gebraucht.`);
    } else if (s.typ === 'quiz' && x.ersterQuizAnteil != null && x.ersterQuizAnteil < QUIZ_GRENZE) {
      hinweis(`Im ersten Durchgang von „${s.titel}“ waren ${Math.round(x.ersterQuizAnteil * 100)} % richtig.`);
    }
  }

  ergebnis.status = 'erreicht';
  if (!ergebnis.hinweise.length) return ergebnis;
  if (zusatz.length) {
    const offeneZusatz = zusatz.filter((s) => !erledigt(s));
    if (offeneZusatz.length === zusatz.length) {
      ergebnis.status = 'ueben';
      ergebnis.empfohlen = offeneZusatz;
    }
    return ergebnis;
  }
  const quiz = pflicht.filter((s) => s.typ === 'quiz');
  if (quiz.length && quiz.every((s) => (e(s)?.bestanden || 0) >= 2)) return ergebnis;
  ergebnis.status = 'ueben';
  ergebnis.wiederholen = pflicht.filter((s) => s.typ === 'lektion' || s.typ === 'quiz' || schwer.has(s.id));
  return ergebnis;
}

/** Geschaffte Pflichtschritte eines Kursteils (Summe über seine Kapitel). */
export function teilFortschritt(teil, stand) {
  let gesamt = 0, fertig = 0;
  for (const k of teil.kapitel)
    for (const s of k.schritte)
      if (s.pflicht !== false) {
        gesamt += 1;
        if (geschafft(k, s.id, stand)) fertig += 1;
      }
  return { fertig, gesamt, anteil: gesamt ? fertig / gesamt : 0 };
}

/** Gesamtfortschritt über alle Pflichtschritte. */
export function gesamtFortschritt(kurs, stand) {
  let gesamt = 0, fertig = 0;
  for (const teil of kurs.teile) {
    const t = teilFortschritt(teil, stand);
    gesamt += t.gesamt;
    fertig += t.fertig;
  }
  return { fertig, gesamt, anteil: gesamt ? fertig / gesamt : 0 };
}

/** Rückfrage vor der Musterlösung, solange die Aufgabe noch nicht gelöst ist – passend dazu, was das Kapitel dann empfiehlt. */
export function loesungsWarnung(kapitel, schritt) {
  const anfang = 'Probier ruhig noch etwas weiter – mit den Tipps klappt es oft.';
  if (schritt.pflicht === false) return `${anfang}\n\nMusterlösung anzeigen?`;
  const folge = kapitel.schritte.some((s) => s.pflicht === false)
    ? 'eine Zusatzaufgabe zum Üben'
    : 'die Lektion, die Aufgabe und das Quiz zu wiederholen';
  return `${anfang}\n\nWenn du dir die Musterlösung jetzt ansiehst, empfiehlt dir der Kurs am Ende des Kapitels ${folge}. Musterlösung anzeigen?`;
}

// --- Speicher ---------------------------------------------------------------------------------

export function lade(speicher = globalThis.localStorage) {
  try {
    const text = speicher?.getItem(SPEICHER_SCHLUESSEL);
    return text ? normalisiere(JSON.parse(text)) : leererStand();
  } catch {
    return leererStand();
  }
}

export function speichere(stand, speicher = globalThis.localStorage) {
  try {
    speicher?.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(stand));
    return true;
  } catch {
    return false; // z. B. privater Modus mit gesperrtem Speicher
  }
}

/** Löscht den Lernstand und die Anzeige-Einstellungen des eingebetteten BoardLab (Schlüssel „boardlab.…“). */
export function loesche(speicher = globalThis.localStorage) {
  speicher?.removeItem(SPEICHER_SCHLUESSEL);
  try {
    for (const k of Object.keys(speicher ?? {})) if (k.startsWith('boardlab.')) speicher.removeItem(k);
  } catch { /* Speicher gesperrt */ }
}

/** dauer: Zeiten je Schritt (dauer.js), damit sie auf ein anderes Gerät mitkommen. */
export function alsDatei(stand, dauer = {}) {
  return JSON.stringify({ ...stand, dauer, exportiert: new Date().toISOString() }, null, 2);
}

export const FORMAT_AUSWERTUNG = 'lernumgebung-auswertung';
const ZAEHLER = ['erledigt', 'versuche', 'versucheBisErfolg', 'tipps', 'ersterQuizAnteil', 'bestanden', 'loesungGesehen'];

/**
 * Für die freiwillige Abgabe (tools/auswertung.py): nur Zähler und Zeiten, bewusst ohne Programme, Schaltungen und
 * Zeitpunkte. Als Lernstand lässt sich die Datei nicht einlesen.
 */
export function alsAuswertung(stand, dauer = {}) {
  const schritte = Object.fromEntries(Object.entries(stand.schritte).map(([id, e]) =>
    [id, Object.fromEntries(ZAEHLER.map((k) => [k, e[k] ?? null]))]));
  return JSON.stringify({ format: FORMAT_AUSWERTUNG, version: VERSION, schritte, dauer }, null, 2);
}
