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
  erledigt sind; „Übung empfohlen“ (mit Zusatzaufgabe), wenn eine Aufgabe ≥ 4 Anläufe oder ≥ 2 Tipps
  brauchte oder der erste Quizdurchgang < 75 % war – bis eine Zusatzaufgabe des Kapitels erledigt ist.
* **kubix im Browser:** Pyodide, kubix ohne pygame (Anpassung in kubix selbst), Darstellung durch einen
  JS-Renderer; Bewertung über `bewerte()` aus kubix' `aufgaben.py`, nicht nachbauen.
* **BoardLab nicht kopieren:** BoardLab bekommt einen Lernmodus (eingeschränkte Bauteile, Aufgabe,
  Prüfschnittstelle) und wird eingebettet.
* Cross-Origin-Isolation (für Pyodide/SharedArrayBuffer): lokal `serve.py`, auf Webspace später
  `coi-serviceworker.js` wie in BoardLab.

## Etappen

0. **Grundgerüst – fertig:** Navigation, Lektionen, Lernstand mit Export/Import, Auswertung, Tests.
1. Pyodide + kubix im Browser (pygame optional in kubix, JS-Renderer, Editor aus BoardLab).
2. Teil 1 inhaltlich: Lektionen, Aufgaben 1–8 mit Prüfung, Zusatzaufgaben, Quiz.
3. BoardLab-Lernmodus und Einbettung.
4. Teil 2 inhaltlich: Stromkreis/LED, Board, LED anschließen/schalten/blinken, Lauflicht, Ampel.
5. Feinschliff, Veröffentlichung, Erprobung mit Lehrkräften.

## Arbeiten

* Starten: `python3 serve.py` → http://localhost:8766 (Inhalte werden per `fetch` geladen, `file://` geht nicht).
* Tests: `npm test` (Node ≥ 20, keine Abhängigkeiten). Browser: `python test/e2e.py [--bilder ORDNER]`
  (Playwright/Chromium; prüft u. a. Cross-Origin-Isolation und dass keine Fremdserver angefragt werden).
