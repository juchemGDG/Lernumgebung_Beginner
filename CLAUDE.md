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
* **Statische Seite, Vanilla JS (ES-Module), kein Build-Schritt** – wie BoardLab.
* **Inhalte getrennt vom Code:** Kursaufbau als Daten in `js/kurs.js`, Lektionen als Markdown in
  `inhalte/<schritt-id>.md` (eigener kleiner Renderer `js/markdown.js`, maskiert alles HTML).
* **Rückmeldung** (`bewerteKapitel` in `js/fortschritt.js`): „Ziel erreicht“, wenn alle Pflichtschritte
  erledigt sind; „Übung empfohlen“ (mit Zusatzaufgabe), wenn eine Aufgabe ≥ 5 Läufe bis zum Erfolg oder ≥ 2 Tipps
  brauchte oder der erste Quizdurchgang < 75 % war – bis eine Zusatzaufgabe des Kapitels erledigt ist.
* **kubix im Browser:** Pyodide im Web Worker (`js/python-worker.js`, Steuerung `js/python.js`), kubix ohne
  pygame über `kubix.beobachte()` (seit kubix 0.5): Python liefert Schlüsselbilder, `js/kubix-bild.js` zeichnet
  sie (Übertragung von kubix' `render.py`, gleiche Maße/Farben). Bewertung über `bewerte()` aus kubix'
  `aufgaben.py`, nicht nachbauen. Ausführung, Ausgabe und deutsche Fehlermeldungen: `py/laeufer.py`.
* **kubix ist eingecheckt** in `vendor/kubix` (nur Python-Dateien + `aufgaben.json` mit Texten und Startwelten),
  erzeugt mit `npm run kubix` aus `../kubix`. Nie von Hand ändern – Änderungen gehören nach kubix.
  Aktuell vom Branch `feature_sj/browser` (noch nicht in kubix/main).
* **Pyodide selbst ausgeliefert** (`pyodide/`, per `npm run setup`, nicht eingecheckt), Version fest in
  `package.json` (gleich wie BoardLab). JS-`null` kommt in Python als `jsnull` an – nur gesetzte Werte übergeben.
* **Endlosschleifen:** über 3000 Schlüsselbilder → Abbruch in Python; reine Rechenschleifen nach 8 s per
  Interrupt (mit Cross-Origin-Isolation) bzw. Neustart des Workers (ohne).
* Jedes „Ausführen“ zählt als Lauf (`vermerkeVersuch`), Tipps zählen einzeln; Code wird im Lernstand gemerkt.
* Editor (`js/editor/`) ist aus BoardLab kopiert – dort ändern und neu kopieren.
* **BoardLab nicht kopieren:** BoardLab bekommt einen Lernmodus (eingeschränkte Bauteile, Aufgabe,
  Prüfschnittstelle) und wird eingebettet.
* Cross-Origin-Isolation (für Pyodide/SharedArrayBuffer): lokal `serve.py`, auf Webspace später
  `coi-serviceworker.js` wie in BoardLab.

## Etappen

0. **Grundgerüst – fertig:** Navigation, Lektionen, Lernstand mit Export/Import, Auswertung, Tests.
1. **Pyodide + kubix im Browser – fertig:** Aufgaben 1–8 lauffähig mit Animation, Prüfung, Tipps, Fehlern
   auf Deutsch mit Zeilenmarkierung, Ausgabe, Tempo; Lernstand zählt Läufe/Tipps.
2. Teil 1 inhaltlich: Lektionen, Aufgaben 1–8 mit Prüfung, Zusatzaufgaben, Quiz.
3. BoardLab-Lernmodus und Einbettung.
4. Teil 2 inhaltlich: Stromkreis/LED, Board, LED anschließen/schalten/blinken, Lauflicht, Ampel.
5. Feinschliff, Veröffentlichung, Erprobung mit Lehrkräften.

## Arbeiten

* Einrichten: `npm run setup` (holt Pyodide). kubix aktualisieren: `npm run kubix` (braucht `../kubix`).
* Starten: `python3 serve.py` → http://localhost:8766 (Inhalte werden per `fetch` geladen, `file://` geht nicht).
* Tests: `npm test` (Node ≥ 20 + Python-Tests für `py/laeufer.py` mit `vendor/kubix`, nur Standardbibliothek). Browser: `python test/e2e.py [--bilder ORDNER]`
  (Playwright/Chromium; prüft u. a. Cross-Origin-Isolation und dass keine Fremdserver angefragt werden).
