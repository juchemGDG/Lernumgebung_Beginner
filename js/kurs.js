// Aufbau des Kurses: reine Daten. Teile -> Kapitel -> Schritte.
//
// Schritt-Typen:
//   lektion  – Erklärtext (Markdown in inhalte/<nr>_<id>.md, siehe lektionsDatei), gilt als erledigt, wenn „gelesen“ gedrückt wurde
//   aufgabe  – Programmieraufgabe (kubix oder boardlab), erledigt, wenn die Prüfung bestanden ist
//              kubix: Nummer aus der kubix-Sammlung, datei: inhalte/aufgaben/<datei>.kubix.json (eigene Aufgaben),
//              verlangt: zusätzlich geforderte Bausteine (z. B. ['variable'] oder ['while'], geprüft in py/laeufer.py)
//              zufall: Welt bei jedem Ausführen anders (z. B. 'baeche', ZUFALL in py/laeufer.py),
//              schwerer: dasselbe für den Schalter „Noch schwerer“ (Texte: ZUFALL in js/kubix-aufgabe.js)
//              vieleVersuche: ab so vielen Läufen gilt die Aufgabe als schwer gefallen (sonst VIELE_VERSUCHE) –
//              für Aufgaben, die ausdrücklich nach jedem Teilschritt ausgeführt werden sollen
//   quiz     – Verständnisfragen (inhalte/<id>.json), erledigt ab der Bestehensgrenze
//
// pflicht: false  -> Zusatzaufgabe; wird empfohlen, wenn im Kapitel Übungsbedarf erkannt wird.
//
// ziel (am Kapitel): Abkürzung für alle, die es schon können. Ist dieser Schritt ohne Musterlösung geschafft, gelten die
// Pflichtschritte davor als geschafft (uebersprungen in fortschritt.js). Was danach kommt, meist das Quiz, bleibt Pflicht.
//
// Willkommen (erster Eintrag in „teile“) und Abschluss (letzter) stehen außerhalb der Teile (ohneTeil: true):
// ein Kapitel vor bzw. nach Teil 1 und Teil 2, ohne Teilkopf in der Navigation, ohne Teilfarbe und ohne
// Karte auf der Startseite.

export const KURS = {
  titel: 'Programmieren mit MicroPython – Einstieg',
  teile: [
    {
      id: 'einstieg',
      titel: 'Willkommen',
      ohneTeil: true,
      kapitel: [
        {
          id: 'start',
          titel: 'Willkommen',
          schritte: [
            { id: 'start-willkommen', typ: 'lektion', titel: 'Worum es geht' },
            { id: 'start-bedienung', typ: 'lektion', titel: 'So arbeitest du hier' },
          ],
        },
      ],
    },
    {
      id: 'teil1',
      titel: 'Teil 1: Grundlagen des Programmierens',
      kurz: 'Mit Kubi in der Würfelwelt',
      kapitel: [
        {
          id: 'reihenfolge',
          titel: 'Befehle nacheinander',
          konzept: 'Reihenfolge (Sequenz)',
          ziel: 'k2',
          schritte: [
            { id: 'reihenfolge-lektion', typ: 'lektion', titel: 'Ein Programm ist eine Folge von Befehlen' },
            { id: 'k1', typ: 'aufgabe', werkzeug: 'kubix', kubix: 1, titel: 'Erste Schritte' },
            { id: 'k2', typ: 'aufgabe', werkzeug: 'kubix', kubix: 2, titel: 'Um die Ecke' },
            { id: 'reihenfolge-fehler', typ: 'lektion', titel: 'Wenn etwas schiefgeht: Fehlermeldungen lesen' },
            { id: 'reihenfolge-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
            { id: 'k2b', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k2b', pflicht: false, titel: 'Zusatz: Der Umweg' },
          ],
        },
        {
          id: 'schleife',
          titel: 'Wiederholen mit Schleifen',
          konzept: 'Schleife (for)',
          ziel: 'k5',
          schritte: [
            { id: 'schleife-lektion', typ: 'lektion', titel: 'Die for-Schleife' },
            { id: 'k3', typ: 'aufgabe', werkzeug: 'kubix', kubix: 3, titel: 'Zickzack' },
            { id: 'k4', typ: 'aufgabe', werkzeug: 'kubix', kubix: 4, titel: 'Die Brücke' },
            { id: 'schleife-bauen', typ: 'lektion', titel: 'Übereinander bauen' },
            { id: 'k5-turm', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k5-turm', titel: 'Treppe 1: Ein Turm' },
            { id: 'k5-stufen', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k5-stufen', vieleVersuche: 10, titel: 'Treppe 2: Stufe für Stufe' },
            { id: 'schleife-zaehlen', typ: 'lektion', titel: 'Zählen und verschachteln' },
            { id: 'k5', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k5', verlangt: ['verschachtelt'], titel: 'Treppe 3: Kurz mit zwei Schleifen' },
            { id: 'schleife-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
            { id: 'k5b', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k5b', pflicht: false, titel: 'Zusatz: Der Zaun' },
          ],
        },
        {
          id: 'solange',
          titel: 'Wiederholen, solange …',
          konzept: 'Schleife (while)',
          ziel: 'solange-weg',
          schritte: [
            { id: 'solange-lektion', typ: 'lektion', titel: 'Die while-Schleife' },
            { id: 'solange-mauer', typ: 'aufgabe', werkzeug: 'kubix', datei: 'solange-mauer', zufall: 'mauern', verlangt: ['while'], titel: 'Bis zur Mauer' },
            { id: 'solange-nicht', typ: 'lektion', titel: 'Solange … nicht' },
            { id: 'solange-weg', typ: 'aufgabe', werkzeug: 'kubix', datei: 'solange-weg', zufall: 'hohe_mauer', verlangt: ['while'], titel: 'Den Weg freiräumen' },
            { id: 'solange-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
          ],
        },
        {
          id: 'bedingung',
          titel: 'Entscheiden mit Bedingungen',
          konzept: 'Bedingung (if)',
          ziel: 'k6',
          schritte: [
            { id: 'bedingung-lektion', typ: 'lektion', titel: 'if und else: falls – sonst' },
            { id: 'k6', typ: 'aufgabe', werkzeug: 'kubix', kubix: 6, titel: 'Hindernisse' },
            { id: 'bedingung-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
            { id: 'k6b', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k6b', zufall: 'baeche', schwerer: 'baeche_gold', pflicht: false, titel: 'Zusatz: Bäche überqueren' },
          ],
        },
        {
          id: 'variable',
          titel: 'Sich etwas merken: Variablen',
          konzept: 'Variable',
          ziel: 'k7',
          schritte: [
            { id: 'k7-treppe', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k7-treppe', zufall: 'treppe', verlangt: ['while'], titel: 'Vorübung: Treppe hinauf' },
            { id: 'variable-lektion', typ: 'lektion', titel: 'Variablen' },
            { id: 'k7', typ: 'aufgabe', werkzeug: 'kubix', kubix: 7, verlangt: ['variable'], titel: 'Stufen zählen' },
            { id: 'variable-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
            { id: 'k7b', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k7b', verlangt: ['variable'], pflicht: false, titel: 'Zusatz: Schritte zählen' },
          ],
        },
        {
          id: 'funktion',
          titel: 'Eigene Befehle: Funktionen',
          konzept: 'Funktion',
          ziel: 'k8',
          schritte: [
            { id: 'funktion-lektion', typ: 'lektion', titel: 'Funktionen' },
            { id: 'k8-tuerme', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k8-tuerme', titel: 'Vorübung: Türme auf Befehl' },
            { id: 'k8', typ: 'aufgabe', werkzeug: 'kubix', kubix: 8, titel: 'Vier Türme' },
            { id: 'funktion-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
            { id: 'k8b', typ: 'aufgabe', werkzeug: 'kubix', datei: 'k8b', pflicht: false, titel: 'Zusatz: Die Mauer' },
          ],
        },
      ],
    },
    {
      id: 'teil2',
      titel: 'Teil 2: Mikrocontroller programmieren',
      kurz: 'LEDs am ESP32 oder Pico',
      kapitel: [
        {
          id: 'strom',
          titel: 'Strom, LED und Widerstand',
          konzept: 'Stromkreis',
          ziel: 'strom-quiz',
          schritte: [
            { id: 'strom-lektion', typ: 'lektion', titel: 'Der Stromkreis' },
            { id: 'strom-led', typ: 'lektion', titel: 'Die LED und ihr Schutzwiderstand' },
            { id: 'strom-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
          ],
        },
        {
          id: 'board',
          titel: 'Das Board',
          konzept: 'Mikrocontroller und Pins',
          ziel: 'board-quiz',
          schritte: [
            { id: 'board-lektion', typ: 'lektion', titel: 'Was ist ein Mikrocontroller?' },
            { id: 'board-pins', typ: 'lektion', titel: 'Die Anschlüsse des Boards' },
            { id: 'board-steckbrett', typ: 'lektion', titel: 'Das Steckbrett' },
            { id: 'board-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
          ],
        },
        {
          id: 'led',
          titel: 'Eine LED anschließen und schalten',
          konzept: 'Ausgang schalten',
          ziel: 'b3',
          schritte: [
            { id: 'led-bruecke', typ: 'lektion', titel: 'Von Kubi zur LED' },
            { id: 'b1', typ: 'aufgabe', werkzeug: 'boardlab', titel: 'LED anschließen' },
            { id: 'b2', typ: 'aufgabe', werkzeug: 'boardlab', titel: 'LED einschalten' },
            { id: 'led-blinken', typ: 'lektion', titel: 'Warten und wiederholen' },
            { id: 'b3', typ: 'aufgabe', werkzeug: 'boardlab', titel: 'LED blinken lassen' },
            { id: 'led-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
            { id: 'b3b', typ: 'aufgabe', werkzeug: 'boardlab', pflicht: false, titel: 'Zusatz: Immer schneller' },
          ],
        },
        {
          id: 'mehrere',
          titel: 'Mehrere LEDs',
          konzept: 'Schleifen und Funktionen am Board',
          ziel: 'b5',
          schritte: [
            { id: 'mehrere-lektion', typ: 'lektion', titel: 'Mehrere Ausgänge' },
            { id: 'b4', typ: 'aufgabe', werkzeug: 'boardlab', titel: 'Lauflicht' },
            { id: 'mehrere-ampel', typ: 'lektion', titel: 'Ampelphasen beschreiben' },
            { id: 'b5', typ: 'aufgabe', werkzeug: 'boardlab', titel: 'Ampel' },
            { id: 'mehrere-quiz', typ: 'quiz', titel: 'Kurz überprüft' },
            { id: 'b5b', typ: 'aufgabe', werkzeug: 'boardlab', pflicht: false, titel: 'Zusatz: Fußgängerampel' },
          ],
        },
      ],
    },
    {
      id: 'ausklang',
      titel: 'Abschluss',
      ohneTeil: true,
      kapitel: [
        {
          id: 'abschluss',
          titel: 'Abschluss',
          schritte: [
            { id: 'abschluss-lektion', typ: 'lektion', titel: 'Geschafft – und wie es weitergeht' },
          ],
        },
      ],
    },
  ],
};

/** Alle Schritte in Kursreihenfolge, jeweils mit Verweis auf Teil und Kapitel. */
export function alleSchritte(kurs = KURS) {
  const liste = [];
  for (const teil of kurs.teile)
    for (const kapitel of teil.kapitel)
      for (const schritt of kapitel.schritte)
        liste.push({ ...schritt, pflicht: schritt.pflicht !== false, teil, kapitel });
  return liste;
}

// Dateiname einer Lektion: laufende Nummer in Kursreihenfolge + id, z. B. „03_reihenfolge-lektion.md“.
// Die Nummer dient nur dem Lesen im Ordner; im Lernstand steht weiter die id.
// Neue oder verschobene Lektion → `npm run nummern` benennt die Dateien passend um.
export function lektionsDatei(id, kurs = KURS) {
  const nr = alleSchritte(kurs).filter((s) => s.typ === 'lektion').findIndex((s) => s.id === id) + 1;
  return nr ? `${String(nr).padStart(2, '0')}_${id}.md` : `${id}.md`;
}

export function findeSchritt(id, kurs = KURS) {
  return alleSchritte(kurs).find((s) => s.id === id) || null;
}

/** Vorheriger und nächster Schritt (für „Weiter“-Knöpfe). */
export function nachbarn(id, kurs = KURS) {
  const liste = alleSchritte(kurs);
  const i = liste.findIndex((s) => s.id === id);
  return { zurueck: i > 0 ? liste[i - 1] : null, weiter: i >= 0 && i < liste.length - 1 ? liste[i + 1] : null };
}
