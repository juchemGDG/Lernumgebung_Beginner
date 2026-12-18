# Lernumgebung MicroPython – Einstieg

Selbstlernkurs im Browser für Lehrkräfte, die programmieren lernen möchten – ohne Vorkenntnisse.

1. **Grundlagen des Programmierens** mit der Figur Kubi aus [kubix](https://github.com/juchemGDG/kubix):
   Reihenfolge, Schleife, Bedingung, Variable, Funktion – mit automatischer Rückmeldung.
2. **Mikrocontroller programmieren**: LEDs an ESP32 oder Raspberry Pi Pico 2 W anschließen und mit
   MicroPython steuern – im Simulator [BoardLab](https://github.com/juchemGDG/boardlab).

Der Kurs bereitet auf eine Präsenzfortbildung vor, in der mit echten Boards gearbeitet wird.

## Datenschutz

Statische Webseite ohne Konto, Cookies, Tracking oder Inhalte von Fremdservern. Der Lernstand wird
nur im Browser gespeichert (localStorage) und lässt sich als Datei exportieren/importieren.

## Einrichten und starten

    npm run setup      # einmalig: holt Pyodide (Python im Browser) nach ./pyodide
    python3 serve.py

öffnet http://localhost:8766. Ein Server ist nötig, weil die Inhalte nachgeladen werden und Python im
Browser (Pyodide) besondere Header braucht.

## Tests

    npm test

## Aufbau

    index.html, css/stil.css   Oberfläche
    js/app.js                  Navigation und Seiten
    js/kurs.js                 Aufbau des Kurses (Teile, Kapitel, Schritte) – reine Daten
    js/fortschritt.js          Lernstand: Speichern, Export/Import, Auswertung „Ziel erreicht / Übung empfohlen“
    js/markdown.js             kleiner, sicherer Markdown-Renderer für die Lektionen
    js/kubix-aufgabe.js        Aufgabenseite: Editor, Würfelwelt, Ausführen, Rückmeldung, Tipps, Musterlösung
    js/boardlab-aufgabe.js     Aufgabenseite Teil 2: eingebettetes BoardLab (Lernmodus), Rückmeldung, Tipps, Musterlösung
    js/schaltung.js            prüft Schaltung und LED-Verlauf aus BoardLab gegen die Aufgabe
    js/quiz.js                 Verständnisfragen (Auswahl, Zeilen ordnen)
    js/kubix-bild.js           Darstellung der Würfelwelt (Canvas), spielt die Schritte ab
    js/python.js, python-worker.js   Python (Pyodide) im Web Worker
    js/code-editor.js, js/editor/    Programmeditor (Einrückung und Färbung aus BoardLab)
    py/laeufer.py              führt Programme aus, übersetzt Fehlermeldungen, bewertet über kubix
    vendor/kubix/              kubix (ohne pygame) + aufgaben.json – erzeugt mit `npm run kubix`
    vendor/boardlab/           BoardLab (ohne Pyodide, nutzt ./pyodide) – erzeugt mit `npm run boardlab`
    tools/                     hole-pyodide.mjs, hole-kubix.py, hole-boardlab.py, baue-zusatzaufgaben.py
    inhalte/<schritt-id>.md    Lektionstexte
    inhalte/<quiz-id>.json     Verständnisfragen
    inhalte/aufgaben/          Zusatzaufgaben im kubix-Format (.kubix.json, erzeugt mit `npm run zusatz`)
    inhalte/boardlab/          BoardLab-Aufgaben (Text, Bauteile, Prüfung, Tipps, Start, Musterlösung)
    test/                      Tests (node --test)

## Lizenz

MIT. Verwendete Projekte: kubix (MIT), BoardLab (MIT), Pyodide (MPL-2.0).
