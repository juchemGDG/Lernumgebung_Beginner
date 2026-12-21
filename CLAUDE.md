# Lernumgebung MicroPython (Lernumgebung_Beginner)

Selbstlernkurs im Browser für Lehrkräfte ohne Programmiererfahrung, **vorgeschaltet vor eine
Präsenzfortbildung** (dort erst echte Boards). Sprache Deutsch, Anrede **du**.

* Teil 1: Grundlagen des Programmierens mit **kubix** (github.com/juchemGDG/kubix), Aufgaben 1–8 alle Pflicht
  (Reihenfolge, Schleife, Bedingung, Variable, Funktion), dazu Zusatzaufgaben und Verständnisfragen.
* Teil 2: LEDs an ESP32 DevKit oder Raspberry Pi Pico 2 W (wählbar) mit **BoardLab**
  (github.com/juchemGDG/boardlab) im Lernmodus.

## Entscheidungen (nicht ohne Grund ändern)

* **DSGVO:** Kein Server, kein Konto, keine Cookies, kein Tracking, **keine Fremdserver** (keine CDNs,
  Webfonts, eingebetteten Videos; Bilder nur aus `bilder/`). Lernstand nur in `localStorage`
  (`lernumgebung.lernstand.v1`), Übertragung nur per Export/Import einer JSON-Datei.
* **Zugang:** ein gemeinsames Passwort (kein Konto) vor dem Kurs, geprüft im Browser (`js/zugang.js`, PBKDF2-Hash,
  Freischaltung in `sessionStorage`). Kein echter Schutz, die Dateien bleiben abrufbar. Das Repo ist öffentlich:
  Passwort **nie im Klartext** in Code, Tests oder Doku schreiben. Ändern: `npm run passwort -- "…"`. Datenschutzseite
  bleibt ohne Passwort lesbar. Browsertests schalten über `schalte_frei()` (Hash in `sessionStorage`) frei.
* **Statische Seite, Vanilla JS (ES-Module), kein Build-Schritt** – wie BoardLab.
* **Inhalte getrennt vom Code:** Kursaufbau als Daten in `js/kurs.js`, Lektionen als Markdown in
  `inhalte/<nr>_<schritt-id>.md` (eigener kleiner Renderer `js/markdown.js`, maskiert alles HTML). Die Nummer
  (Kursreihenfolge, nur zum Lesen im Ordner) berechnet `lektionsDatei()` in `kurs.js`; nach dem Einfügen/Verschieben
  einer Lektion `npm run nummern`. Im Lernstand steht weiter nur die id.
* **Rückmeldung** (`bewerteKapitel` in `js/fortschritt.js`): „Ziel erreicht“, wenn alle Pflichtschritte
  erledigt sind; „Übung empfohlen“ (mit Zusatzaufgabe), wenn eine Aufgabe ≥ 5 Läufe bis zum Erfolg oder ≥ 2 Tipps
  brauchte oder der erste Quizdurchgang < 75 % war – bis eine Zusatzaufgabe des Kapitels erledigt ist.
* **kubix im Browser:** Pyodide im Web Worker (`js/python-worker.js`, Steuerung `js/python.js`), kubix ohne
  pygame über `kubix.beobachte()` (seit kubix 0.5): Python liefert Schlüsselbilder, `js/kubix-bild.js` zeichnet
  sie (Übertragung von kubix' `render.py`, gleiche Maße/Farben). Bewertung über `bewerte()` aus kubix'
  `aufgaben.py`, nicht nachbauen. Ausführung, Ausgabe und deutsche Fehlermeldungen: `py/laeufer.py`.
* **Kubi heißt im Programm `kubi`** (in kubix selbst `figur`): `py/laeufer.py` (`NAME`) legt die Variable an,
  `tools/hole-kubix.py` ersetzt `figur` in Texten, Tipps und Lösungen, Zusatzaufgaben und Lektionen schreiben `kubi.`.
  Wer `figur.` schreibt, bekommt einen Hinweis. kubix bleibt dafür unverändert (Thonny/Koalino nutzen `figur`).
* **kubix ist eingecheckt** in `vendor/kubix` (nur Python-Dateien + `aufgaben.json` mit Texten und Startwelten),
  erzeugt mit `npm run kubix` aus `../kubix`. Nie von Hand ändern – Änderungen gehören nach kubix.
  Aktuell vom Branch `feature_sj/browser` (noch nicht in kubix/main).
* **Pyodide selbst ausgeliefert** (`pyodide/`, per `npm run setup`, nicht eingecheckt), Version fest in
  `package.json` (gleich wie BoardLab). JS-`null` kommt in Python als `jsnull` an – nur gesetzte Werte übergeben.
* **Endlosschleifen:** über 3000 Schlüsselbilder → Abbruch in Python; reine Rechenschleifen nach 8 s per
  Interrupt (mit Cross-Origin-Isolation) bzw. Neustart des Workers (ohne).
* Jedes „Ausführen“ zählt als Lauf (`vermerkeVersuch`), Tipps zählen einzeln; Code wird im Lernstand gemerkt.
* **Musterlösung** wird angeboten ab 3 Läufen ohne Erfolg, wenn alle Tipps gezeigt sind oder nach dem Lösen
  (zum Vergleichen). Angesehen *vor* dem Lösen (`loesungGesehen`) → „Übung empfohlen“ im Kapitel.
* **Zusatzaufgaben** sind kubix-Aufgabendateien (`inhalte/aufgaben/<id>.kubix.json`, Format von kubix/datei.py),
  erzeugt und geprüft mit `npm run zusatz` (`tools/baue-zusatzaufgaben.py` ist die Quelle – dort ändern).
  Zusätzlich verlangte Bausteine, die kubix nicht kennt (`verlangt: ['variable']` in `kurs.js`), prüft
  `py/laeufer.py` erst nach kubix' `bewerte()`.
* **Quiz** (`js/quiz.js`, Inhalte `inhalte/<quiz-id>.json`): Fragearten `auswahl` und `ordnen` (Parsons, mit ↑/↓,
  gleiche Zeilen austauschbar). Bestanden ab 75 %, für die Einschätzung zählt nur der erste Durchgang.
* Quiz-Antworten (`auswahl`) werden **nicht** gemischt – die richtige Antwort beim Schreiben an wechselnde Stellen setzen.
* Lektionen: Markdown mit Tabellen, ```python-Blöcke werden gefärbt. Jede Lektion endet mit einem Kasten
  „Für deinen Unterricht“. Anrede immer **du** (auch in diesen Kästen).
* **Weniger ist mehr:** Lektionen sind Webseiten, keine Arbeitsblätter – auf den ersten Blick nur das Nötigste.
  Vertiefendes in Akkordeons mit Frage als Überschrift (`> [!mehr]- Was lerne ich genau?`, Schreibweise wie
  Obsidian-Callouts: `-` zu, `+` offen, geht mit allen Kastenarten). Fachwörter als `[[Begriff]]` bzw.
  `[[Begriff|Wortform]]`: Erklärung erscheint bei Maus, Antippen und Tastaturfokus (`js/begriffe.js`), Text zentral in
  `inhalte/begriffe.json` (Test prüft, dass jede Stelle eine Erklärung hat). Keine Begriffe in Überschriften und
  Akkordeon-Titeln (dort bleibt nur das Wort). Muster: `inhalte/01_start-willkommen.md`.
* Editor (`js/editor/`) ist aus BoardLab kopiert – dort ändern und neu kopieren.
* **BoardLab nicht nachbauen, sondern einbetten:** iframe auf `vendor/boardlab/index.html?lernmodus=1&board=…&teile=…&pyodide=../../pyodide/`
  (gleiche Herkunft, Pyodide der Lernumgebung). `vendor/boardlab` ist eingecheckt, erzeugt mit `npm run boardlab` aus
  `../boardlab` (Branch `feature_sj/lernmodus`, noch nicht in BoardLab/main) – nie von Hand ändern, Änderungen gehören
  nach BoardLab (`lernmodus.js`). Austausch per postMessage: BoardLab meldet `bereit`, `geaendert` (Projekt) und
  `zustand` (Netze, LEDs, Pins, Warnungen, Lauf, LED-Verlauf); die Lernumgebung schickt `laden`/`stopp`.
* **Teil-2-Aufgaben** (`werkzeug: 'boardlab'`): Daten in `inhalte/boardlab/<id>.json` (text, teile, pruefung, tipps,
  start, loesung mit Schaltung+Code). Bewertung in `js/schaltung.js` (`pruefe`, Arten leuchtet/schalten/blinken/
  lauflicht/ampel/fussgaenger) – BoardLab bleibt aufgabenneutral. Geprüft wird laufend bei jedem Zustand; jeder Start
  in BoardLab zählt als Lauf, Erfolg über `vermerkeErfolg`. Musterlösungen nutzen GPIO 16–19, 21 (gibt es auf ESP32
  DevKit und Pico 2 W). Die Schaltung je Aufgabe steht im Lernstand (`projekt`, bereinigt durch `bereinigeProjekt`);
  „Lernstand löschen“ entfernt auch BoardLabs Anzeige-Einstellungen (`boardlab.*`).
* **Werkbank-Layout** für BoardLab-Aufgaben (`body.werkbank`): Kursnavigation eingeklappt (☰), Auftrag/Rückmeldung/
  Tipps links schmal, BoardLab rechts über die volle Fensterhöhe (sticky). Lesbarkeit kommt aus BoardLabs Lernmodus
  (Einpassen auf Board und Bauteile).
* Cross-Origin-Isolation (für Pyodide/SharedArrayBuffer): lokal `serve.py`, auf Webspace später
  `coi-serviceworker.js` wie in BoardLab.

## Etappen

0. **Grundgerüst – fertig:** Navigation, Lektionen, Lernstand mit Export/Import, Auswertung, Tests.
1. **Pyodide + kubix im Browser – fertig:** Aufgaben 1–8 lauffähig mit Animation, Prüfung, Tipps, Fehlern
   auf Deutsch mit Zeilenmarkierung, Ausgabe, Tempo; Lernstand zählt Läufe/Tipps.
2. **Teil 1 inhaltlich – fertig:** 6 Lektionen, 5 Zusatzaufgaben, 5 Quizze, Musterlösung, Variable bei Aufgabe 7.
3. **BoardLab-Lernmodus und Einbettung – fertig:** Lernmodus in BoardLab, Einbettung, Prüfung, Aufgaben b1–b5b
   mit Tipps und Musterlösung, Schaltung im Lernstand, Tests (Unit + e2e auf dem Pico).
4. **Teil 2 inhaltlich – fertig:** 7 Lektionen (Stromkreis, LED/Vorwiderstand, Mikrocontroller/Pins, Steckbrett,
   Kubi→LED, mehrere Ausgänge, Abschluss) mit eigenen SVG-Bildern in `bilder/`, 4 Quizze. Zahlenangaben zu
   Strömen sind am BoardLab-Solver nachgerechnet (220 Ω an 3V3 ≈ 6 mA; Warnung erst ab 30 mA).
5. **Feinschliff, Veröffentlichung, Erprobung – vorbereitet:** `npm run dist` (dist/ mit Pyodide, `.htaccess`,
   `.nojekyll`, Pyodide dort als `.js` statt `.mjs` (nginx/Plesk kennt `.mjs` nicht), Start-Skripte für den USB-Stick, `version.json`; Cache: `no-cache` statt Versionsmarken),
   `coi-serviceworker.js` im Wurzelordner (Kopie aus BoardLab über `npm run boardlab`), Pages-Workflow nur
   `workflow_dispatch`, `test/e2e_dist.py` (dist auf Server ohne Header), kubix-Python wird auf BoardLab-Seiten
   beendet (`python.beenden()`), Hinweis bei Bildschirmen unter 700 px, `docs/erprobung.md` und
   `tools/auswertung.py` (liest kurs.js per Regex – Test vergleicht mit `alleSchritte()`).
   Offen: Impressum/Betreiberangaben für die Veröffentlichung, Erprobung selbst, Merge der Feature-Branches.

## Arbeiten

* Einrichten: `npm run setup` (holt Pyodide). kubix aktualisieren: `npm run kubix` (braucht `../kubix`),
  BoardLab: `npm run boardlab` (braucht `../boardlab` auf dem Lernmodus-Branch).
* Starten: `npm start` (oder `python3 serve.py`) → http://localhost:8766 (Inhalte werden per `fetch` geladen, `file://` geht nicht).
* **Windows:** npm-Skripte starten Python über `tools/python.mjs` (python3, sonst python oder py -3 – dort ist
  `python3` oft nur ein Verweis auf den Microsoft Store). `.gitattributes` erzwingt LF beim Auschecken (Tests lesen
  Lektionen zeilenweise); die Werkzeuge schreiben JSON mit `newline="\n"`, damit `npm run kubix/boardlab/zusatz`
  unter Windows keine Scheinänderungen erzeugt. In `../kubix` und `../boardlab` dafür `core.autocrlf input` setzen.
* Tests: `npm test` (Node ≥ 20 + Python-Tests für `py/laeufer.py` mit `vendor/kubix`, nur Standardbibliothek). Browser: `python test/e2e.py [--bilder ORDNER]`
  (Playwright/Chromium; prüft u. a. Cross-Origin-Isolation und dass keine Fremdserver angefragt werden; mit eingebettetem
  BoardLab kommt kein „networkidle“ mehr – dort auf `#statusText` „Bereit“ im iframe warten).
