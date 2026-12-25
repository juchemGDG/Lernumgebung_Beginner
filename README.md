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
    npm start          # oder direkt: python3 serve.py (Windows: python serve.py)

öffnet http://localhost:8766. Ein Server ist nötig, weil die Inhalte nachgeladen werden und Python im
Browser (Pyodide) besondere Header braucht.

## Passwort

Vor dem Kurs steht ein gemeinsames Passwort (ohne Konto). Ändern:

    npm run passwort -- "neues Passwort"

In `js/zugang.js` steht nur der Hash. Geprüft wird im Browser: Das hält Zufallsbesuch fern, die Dateien
selbst bleiben aber abrufbar. Für echten Schutz den Ordner zusätzlich auf dem Webserver sperren.

## Tests

    npm test                      # Unit-Tests (Node + Python)
    python3 test/e2e.py           # Browser-Test (Playwright/Chromium)
    npm run dist && python3 test/e2e_dist.py   # Veröffentlichungsordner auf einem Server ohne Header

## Veröffentlichen

**Automatisch:** Jeder Push auf `main` veröffentlicht den Kurs auf https://vorkurs.nitbw.de (Webspace bei manitu,
Workflow `.github/workflows/vorkurs.yml`, auch von Hand unter Actions startbar). Er führt die Tests aus, baut `dist/`
und lädt geänderte Dateien per SFTP hoch (`tools/lade-hoch.py`). Schlägt ein Test fehl, bleibt die alte Fassung online.
Einmalig nötig:

1. Bei manitu einen eigenen FTP-Benutzer anlegen, **beschränkt auf das Verzeichnis von vorkurs.nitbw.de** (auf
   demselben Webspace liegen weitere Seiten). Landet er woanders, bricht der Workflow vor dem Hochladen ab.
2. Drei Secrets im Repo setzen (Git Bash, angemeldet mit `gh auth login`):

       gh secret set FTP_BENUTZER
       gh secret set FTP_PASSWORT
       gh secret set IMPRESSUM < inhalte/seiten/impressum.md

   Nach jeder Änderung am Impressum das dritte wiederholen und den Workflow neu starten.

Zieht manitu den Webspace auf einen anderen Server um, `SERVER` in `tools/lade-hoch.py` und den Server-Schlüssel in
`tools/manitu_known_hosts` anpassen. SFTP läuft bei manitu für FTP-Benutzer auf Port 23; FTPS (Port 21) ist von GitHub
aus nicht erreichbar.

**Von Hand:**

    npm run dist

erzeugt `dist/` (ca. 14 MB, mit Pyodide): auf einen Webspace kopieren. Die mitgelieferte `.htaccess`
setzt auf Apache die nötigen Header; ohne sie (z. B. GitHub Pages) übernimmt `coi-serviceworker.js` das
– dann aber nur über https. Pyodide heißt in `dist/` `.js` statt `.mjs`,
weil manche Server (z. B. nginx unter Plesk) `.mjs` nicht als JavaScript ausliefern. Für GitHub Pages gibt es den Workflow „Auf GitHub Pages veröffentlichen“,
der nur von Hand startet (Settings ▸ Pages ▸ Source: GitHub Actions). Ohne Internet: `dist/` auf einen
USB-Stick, dort `Start.command` (Mac) bzw. `Start.bat` (Windows) doppelklicken.

**Impressum:** Die Betreiberangaben liegen nicht in Git. Einmalig `inhalte/seiten/impressum.vorlage.md` nach
`inhalte/seiten/impressum.md` kopieren und die `[[…]]` ersetzen; ohne diese Datei bricht `npm run dist` ab (deshalb
läuft auch der Pages-Workflow nicht durch).

## Erprobung

Leitfaden mit Ablauf, Datenschutz und Fragebogen: [docs/erprobung.md](docs/erprobung.md).
Freiwillig abgegebene Dateien (Seite „Lernstand“ ▸ „Datei für die Auswertung speichern“) wertet
`python3 tools/auswertung.py ORDNER` lokal und anonym aus: Dauer, wo viele hängen, was fast allen leichtfällt.

## Aufbau

    index.html, css/stil.css   Oberfläche
    js/app.js                  Navigation und Seiten
    js/zugang.js               Passwortabfrage vor dem Kurs (Hash; ändern mit `npm run passwort`)
    js/kurs.js                 Aufbau des Kurses (Teile, Kapitel, Schritte) – reine Daten
    js/fortschritt.js          Lernstand: Speichern, Export/Import, Auswertung „Ziel erreicht / Übung empfohlen“
    js/dauer.js                Arbeitszeit je Schritt (nur im Browser), eigener Schlüssel neben dem Lernstand
    js/markdown.js             kleiner, sicherer Markdown-Renderer für die Lektionen
    js/begriffe.js             Erklärungen im Text ([[Begriff]], [[Wort::Erklärung]]): Laden, Antippen, Esc
    js/kubix-aufgabe.js        Aufgabenseite: Editor, Würfelwelt, Ausführen, Rückmeldung, Tipps, Ablaufplan, Musterlösung
    js/boardlab-aufgabe.js     Aufgabenseite Teil 2: eingebettetes BoardLab (Lernmodus), Rückmeldung, Tipps, Musterlösung
    js/pap.js                  Ablaufplan als letzte Hilfe einer Aufgabe (nach den Tipps)
    js/schaltung.js            prüft Schaltung und LED-Verlauf aus BoardLab gegen die Aufgabe
    js/pins.js                 Pins der Aufgaben je Board (Inhalte: ESP32, für den Pico übersetzt)
    js/quiz.js                 Verständnisfragen (Auswahl, Zeilen ordnen)
    js/befehle.js              Kompendium „Kubis Befehle“ (Seite #/befehle, dieselben Karten im PDF)
    js/kubix-bild.js           Darstellung der Würfelwelt (Canvas), spielt die Schritte ab
    js/python.js, python-worker.js   Python (Pyodide) im Web Worker
    js/code-editor.js, js/editor/    Programmeditor (Einrückung und Färbung aus BoardLab)
    py/laeufer.py              führt Programme aus, übersetzt Fehlermeldungen, bewertet über kubix
    vendor/kubix/              kubix (ohne pygame) + aufgaben.json – erzeugt mit `npm run kubix`
    vendor/boardlab/           BoardLab (ohne Pyodide, nutzt ./pyodide) – erzeugt mit `npm run boardlab`
    tools/                     hole-pyodide.mjs, hole-kubix.py, hole-boardlab.py, baue-zusatzaufgaben.py,
                               baue-dist.mjs (npm run dist), lade-hoch.py (Upload), auswertung.py (Erprobung),
                               kubix-bilder.mjs + baue-kubix-bilder.py (Bilder der Würfelwelt, `npm run bilder`),
                               baue-befehle.py + befehle-druck.html (Kompendium und PDF, `npm run befehle`),
                               baue-pap.py (Programmablaufpläne aus den Musterlösungen, `npm run pap`)
    coi-serviceworker.js       Cross-Origin-Isolation auf Webspace ohne eigene Header (aus BoardLab)
    inhalte/NN_<schritt-id>.md Lektionstexte, nummeriert in Kursreihenfolge (`npm run nummern`)
    inhalte/<quiz-id>.json     Verständnisfragen
    inhalte/begriffe.json      Erklärungen zu Fachwörtern (im Text [[Begriff]])
    inhalte/befehle.json       Kompendium „Kubis Befehle“, dazu kubis-befehle.pdf – beides erzeugt mit `npm run befehle`
    bilder/                    eigene Bilder (SVG; kubi-*.png erzeugt mit `npm run bilder`, pap-*.svg mit `npm run pap`)
    inhalte/aufgaben/          eigene Aufgaben im kubix-Format: Treppe, while-Übungen, Vorübungen und Zusatzaufgaben
                               (.kubix.json, erzeugt mit `npm run zusatz`)
    inhalte/boardlab/          BoardLab-Aufgaben (Text, Bauteile, Prüfung, Tipps, Start, Musterlösung)
    test/                      Tests (node --test)

## Lizenz

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.de) (Namensnennung, nicht kommerziell,
Weitergabe unter gleichen Bedingungen), siehe [LICENSE](LICENSE). Autoren: Stephan Juchem, Volker Rust; Quelle:
vorkurs.nitbw.de.

Enthaltene Projekte behalten ihre eigene Lizenz: kubix (MIT), BoardLab (MIT, daraus auch `js/editor/` und
`coi-serviceworker.js`), Pyodide (MPL-2.0).
