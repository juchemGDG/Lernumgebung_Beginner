# Lernumgebung MicroPython (Lernumgebung_Beginner)

Selbstlernkurs im Browser für Lehrkräfte ohne Programmiererfahrung, **vorgeschaltet vor eine
Präsenzfortbildung** (dort erst echte Boards). Sprache Deutsch, Anrede **du**.

* Teil 1: Grundlagen des Programmierens mit **kubix** (github.com/juchemGDG/kubix), Aufgaben 1–8 alle Pflicht
  (Reihenfolge, Schleife, Bedingung, Variable, Funktion; Aufgabe 5, die Treppe, in drei eigenen Schritten; vor Aufgabe 6
  ein eigenes Kapitel zu `while` mit zwei Übungen; vor Aufgabe 7 und 8 je eine Vorübung), dazu Zusatzaufgaben und
  Verständnisfragen. Wer etwas schon kann, nimmt in jedem Kapitel die Abkürzung zur Zielaufgabe.
* Teil 2: LEDs an ESP32 DevKit oder Raspberry Pi Pico 2 W (wählbar) mit **BoardLab**
  (github.com/juchemGDG/boardlab) im Lernmodus.

## Entscheidungen (nicht ohne Grund ändern)

* **DSGVO:** Kein Server, kein Konto, keine Cookies, kein Tracking, **keine Fremdserver** (keine CDNs,
  Webfonts, eingebetteten Videos; Bilder nur aus `bilder/`). Lernstand nur in `localStorage`
  (`lernumgebung.lernstand.v1`, Zeiten `lernumgebung.dauer.v1`), Übertragung nur per Export/Import einer JSON-Datei.
* **Zugang:** ein gemeinsames Passwort (kein Konto) vor dem Kurs, geprüft im Browser (`js/zugang.js`, PBKDF2-Hash,
  Freischaltung in `sessionStorage`). Kein echter Schutz, die Dateien bleiben abrufbar. Das Repo ist öffentlich:
  Passwort **nie im Klartext** in Code, Tests oder Doku schreiben. Ändern: `npm run passwort -- "…"`. Datenschutzseite
  und Impressum (`inhalte/seiten/impressum.md`, **nicht in Git**, Vorlage `impressum.vorlage.md`; `npm run dist` bricht ab, wenn sie
  fehlt oder `[[Lücken]]` hat) bleiben ohne Passwort lesbar. Browsertests schalten über `schalte_frei()` (Hash in `sessionStorage`) frei.
* **Lizenz:** Der Kurs steht unter **CC BY-NC-SA 4.0** (Stephan Juchem, Volker Rust), nicht MIT – genannt in `LICENSE`,
  README, `package.json` und Impressum. kubix und BoardLab (MIT) sowie Pyodide (MPL-2.0) behalten ihre Lizenz, ihre
  `LICENSE`-Dateien in `vendor/` nicht entfernen.
* **Statische Seite, Vanilla JS (ES-Module), kein Build-Schritt** – wie BoardLab.
* **Inhalte getrennt vom Code:** Kursaufbau als Daten in `js/kurs.js`, Lektionen als Markdown in
  `inhalte/<nr>_<schritt-id>.md` (eigener kleiner Renderer `js/markdown.js`, maskiert alles HTML). Die Nummer
  (Kursreihenfolge, nur zum Lesen im Ordner) berechnet `lektionsDatei()` in `kurs.js`; nach dem Einfügen/Verschieben
  einer Lektion `npm run nummern`. Im Lernstand steht weiter nur die id.
* **Rückmeldung** (`bewerteKapitel` in `js/fortschritt.js`): „Ziel erreicht“, wenn alle Pflichtschritte
  erledigt sind; „Übung empfohlen“ (mit Zusatzaufgabe), wenn eine Aufgabe ≥ 5 Läufe bis zum Erfolg oder ≥ 2 Tipps
  brauchte (eigene Grenze je Schritt: `vieleVersuche` in `kurs.js`, z. B. 10 bei `k5-stufen`, weil dort nach jedem Turm
  ausgeführt werden soll) oder der erste Quizdurchgang < 75 % war – bis eine Zusatzaufgabe des Kapitels erledigt ist. Kapitel ohne
  Zusatzaufgabe (solange, strom, board) verlinken stattdessen Lektionen, schwierige Aufgaben und Quiz (`wiederholen`); dort
  endet die Empfehlung, wenn das Quiz ein weiteres Mal bestanden ist (`bestanden` ≥ 2). Die Rückfrage vor der
  Musterlösung (`loesungsWarnung`) richtet sich danach.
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
* **Ablaufplan als letzte Hilfe** (`js/pap.js`): Nach allen Tipps zeigt der Tipp-Knopf jeder Aufgabe mit Programm (alle außer b1)
  den Programmablaufplan der Musterlösung – in Worten, nicht in Python. Er zählt wie ein Tipp. `npm run pap` zeichnet alle Pläne
  (`tools/baue-pap.py`, Quelle: Musterlösungen und der erste `[!programm]`-Kasten jeder Lektion) nach `bilder/pap-*.svg` und
  `inhalte/pap.json`, je eigener Funktion ein zweiter Plan. **Nie von Hand ändern**; nach Änderungen an Musterlösungen oder
  Beispielen neu erzeugen (ein Test meldet veraltete Pläne). Neue Befehle brauchen dort eine Übersetzung in Worte.
  In Teil 1 erscheint der Plan **immer rechts vom Editor, damit nichts springt** (`ordnePlan` in `js/kubix-aufgabe.js`, ein Knopf bei
  Kubis Welt zeigt und versteckt ihn): ab 1800 px als eigene Spalte (`.platz-raster` in `stil.css`, nutzt zuerst den freien Rand,
  die kürzere Spalte bleibt beim Scrollen stehen), darunter **blendet er über Kubis Welt** (`.pap-platz` hängt dann in der
  `.welt-buehne`). „Ausführen“ und „Neu aufbauen“ zeigen dort wieder die Welt, bei Tippfehlern bleibt der Plan stehen. Ab dem ersten
  Öffnen sind Editor und Welt höher (`.mit-plan`); nur bei 861–1100 px, wo beide sonst untereinander stehen, rücken sie dafür
  nebeneinander und die Kursnavigation klappt ein (☰). In Teil 2 scrollt er links neben BoardLab.
* **Musterlösung** wird angeboten ab 3 Läufen ohne Erfolg, wenn alle Tipps und der Ablaufplan gezeigt sind oder nach dem Lösen
  (zum Vergleichen). Angesehen *vor* dem Lösen (`loesungGesehen`) → „Übung empfohlen“ im Kapitel.
* **Treppe in drei Schritten** (aus der Erprobung: kubix' Aufgabe 5 war für Anfänger zu viel auf einmal): Lektion „Übereinander
  bauen“ → `k5-turm` (ein Turm, eine Schleife) → `k5-stufen` (ausgeschrieben, ohne verlangte Schleife) → Lektion „Zählen und
  verschachteln“ → `k5` (Gerüst im Auftrag, Schleife in Schleife verlangt). Eigene Aufgabendateien statt `kubix: 5`, gleiche Welt
  und Ziele; die Meldungen der Ziele führen Turm für Turm weiter. Quelle wie bei den Zusatzaufgaben. Das Gerüst in `k5` hat für jede
  Programmzeile genau einen Kommentar, richtig eingerückt, und sagt ausdrücklich, dass eine `for`-Schleife fehlt.
* **`while` vor `if`** (aus der Erprobung: `while` kam nur in einer Lektion vor und wurde in kubix' Aufgabe 6 sofort mit `for`
  und `not` zusammen gebraucht): eigenes Kapitel `solange` vor `bedingung` – Lektion „Die while-Schleife“ (Tabelle: Kubi sieht
  nach) → `solange-mauer` (zweimal `while`) → Lektion „Solange … nicht“ → `solange-weg` (`while not`) → Quiz. Abfrage, `True`/`False`
  und PAP werden dort eingeführt, die if-Lektion baut darauf auf.
* **Vorübungen zu Aufgabe 7 und 8** (wie bei der Treppe: zu viel auf einmal): `k7-treppe` nur der Höhenvergleich, bewusst **vor**
  der Lektion „Variablen“, damit das Zählen aus der Lektion direkt in Aufgabe 7 gebraucht wird; mit `zufall: 'treppe'` (2 bis 5
  Stufen, hinter dem Gold eben weiter, damit `vorne_frei()` nicht genügt). `k8-tuerme` nur die Schleife in der Funktion, ohne Gehen.
  Ids so wählen, dass `pap-<schritt>.svg` nicht wie ein Funktionsplan `pap-<schritt>-<funktion>.svg` heißt (`npm run pap` bricht ab).
* **Abkürzung** (`ziel` am Kapitel in `kurs.js`, `uebersprungen()` in `fortschritt.js`): Ist die Zielaufgabe **ohne Musterlösung**
  gelöst, gelten die offenen Pflichtschritte davor als geschafft; was danach kommt (Quiz), bleibt Pflicht. Statt einzelne Schritte
  freiwillig zu machen: Wer Übung braucht, bekommt alle, wer es kann, braucht in Teil 1 nur 13 von 30 und in Teil 2 nur 6 von 18
  Schritten. In Kapiteln nur mit Lektionen ist das Quiz das Ziel. Der Lernstand speichert übersprungene Schritte **nicht** (nur berechnet),
  deshalb öffnen neue Vorübungen bei schon gelösten Zielaufgaben keine Lücke. `pflicht: false` heißt weiter nur Zusatzaufgabe.
  Zielaufgaben müssen auch ohne die Schritte davor verständlich sein.
* **Zeit je Schritt** (`js/dauer.js`): zählt nur Lücken bis 3 Minuten zwischen zwei Eingaben (auch im BoardLab-iframe) und nur im
  sichtbaren Tab. Eigener Schlüssel, weil Änderungen am Lernstand andere Tabs neu zeichnen. Zu sehen unter Lernstand. **Datei für die Auswertung**
  (`alsAuswertung`): freiwillig, nur Zähler und Zeiten, **ohne Programme, Schaltungen, Zeitpunkte** – nichts davon ergänzen, ohne
  Text auf der Seite, Datenschutz und `docs/erprobung.md` anzupassen. `tools/auswertung.py` bildet `uebersprungen()` nach (ein Test
  vergleicht) und meldet, wo viele hängen (`HAENGT`) und was freiwillig werden könnte (`LEICHT`, ab 5 Personen).
* **Zusatzaufgaben** sind kubix-Aufgabendateien (`inhalte/aufgaben/<id>.kubix.json`, Format von kubix/datei.py),
  erzeugt und geprüft mit `npm run zusatz` (`tools/baue-zusatzaufgaben.py` ist die Quelle – dort ändern).
  Zusätzlich verlangte Bausteine, die kubix nicht kennt (`verlangt: ['variable']`, `['verschachtelt']` oder `['while']` in `kurs.js`), prüft
  `py/laeufer.py` erst nach kubix' `bewerte()`.
* **Wechselnde Welt** (`zufall: 'baeche'` bei `k6b` in `kurs.js`): Bei jedem Ausführen liegen die Bäche woanders, damit nur ein
  Programm zählt, das selbst nachsieht. `py/laeufer.py` (`ZUFALL`, `_lauf_mit_zufall`) prüft **alle** Lagen (95, zusammen unter
  0,1 s in CPython) und zeigt die erste, in der das Programm scheitert, sonst irgendeine, möglichst nicht die eben sichtbare – so entscheidet
  kein Glückstreffer. Auch unnötige Brücken auf Gras zählen als Fehler. Die Datei enthält nur die Welt beim Öffnen. Genauso
  die while-Übungen: `zufall: 'mauern'` (16 Lagen) und `'hohe_mauer'` (2, 4 oder 6 Steine), damit Abzählen nicht genügt.
  Schiebeschalter **„Noch schwerer“** (`schwerer: 'baeche_gold'`): Auch das goldene Feld wandert (5 bis 9 Schritte), damit zählt
  nur noch `while … != "gold"`, kein `for` mit fester Zahl. Die Wahl steht als `schwerer` im Lernstand; für den Fortschritt zählen
  beide Fassungen gleich.
* **Kompendium „Kubis Befehle“** (`#/befehle`, mit Passwort wie der Kurs; Knopf in der Seitenleiste und „📘 Befehle“ über dem
  Editor, dort in neuem Tab mit `rel="opener"`, sonst käme die Passwortfrage erneut): Quelle aller Texte und Beispiele ist
  `tools/baue-befehle.py`. `npm run befehle` führt jedes Beispiel mit kubix aus (Bilder vorher/nachher und Antworten kommen von
  kubix) und erzeugt `inhalte/befehle.json` und `inhalte/kubis-befehle.pdf` (Playwright/Chromium druckt
  `tools/befehle-druck.html`; bricht ab, wenn ein Blatt überläuft). Seite und PDF teilen sich `js/befehle.js` und
  `js/kubix-bild.js`. Beide Dateien sind eingecheckt, **nie von Hand ändern**; nach `npm run kubix` oder Textänderungen neu
  erzeugen – ein Test meldet fehlende Befehle und ein veraltetes PDF. Kubi kennt keinen Befehl für das Material des Feldes
  **unter** Kubi (nur `material_vorne()`), Umweg im Kasten „Wie findet Kubi das goldene Feld?“.
* **Quiz** (`js/quiz.js`, Inhalte `inhalte/<quiz-id>.json`): Fragearten `auswahl` und `ordnen` (Parsons: Zeilen
  ziehen – Maus an der ganzen Zeile, Finger/Stift am Griff – oder ↑/↓ für die Tastatur; gleiche Zeilen austauschbar).
  Bestanden ab 75 %, für die Einschätzung zählt nur der erste Durchgang.
* **Ordnen-Fragen auf weitere Lösungen prüfen:** Gibt es mehr als eine richtige Reihenfolge, alle in `alternativen`
  eintragen (Liste von Zeilenfolgen; Test prüft, dass es dieselben Zeilen sind) – oder die Frage so eindeutig stellen,
  dass nur eine bleibt (wie beim Blinken: „gleich zu Beginn angehen“).
* Quiz-Antworten (`auswahl`) werden **nicht** gemischt – die richtige Antwort beim Schreiben an wechselnde Stellen setzen.
* Lektionen: Markdown, Regeln im Abschnitt **Lektionen schreiben** unten. Anrede immer **du**.
* Editor (`js/editor/`) ist aus BoardLab kopiert – dort ändern und neu kopieren.
* **BoardLab nicht nachbauen, sondern einbetten:** iframe auf `vendor/boardlab/index.html?lernmodus=1&board=…&teile=…&pyodide=../../pyodide/`
  (gleiche Herkunft, Pyodide der Lernumgebung). `vendor/boardlab` ist eingecheckt, erzeugt mit `npm run boardlab` aus
  `../boardlab` (Branch `feature_sj/lernmodus`, noch nicht in BoardLab/main) – nie von Hand ändern, Änderungen gehören
  nach BoardLab (`lernmodus.js`). Austausch per postMessage: BoardLab meldet `bereit`, `geaendert` (Projekt) und
  `zustand` (Netze, LEDs, Pins, Warnungen, Lauf, LED-Verlauf); die Lernumgebung schickt `laden`/`stopp`.
* **Teil-2-Aufgaben** (`werkzeug: 'boardlab'`): Daten in `inhalte/boardlab/<id>.json` (text, teile, pruefung, tipps,
  start, loesung mit Schaltung+Code). Bewertung in `js/schaltung.js` (`pruefe`, Arten leuchtet/schalten/blinken (optional mit
  Zeiten `an`/`aus` in s)/schneller/lauflicht/ampel/fussgaenger) – BoardLab bleibt aufgabenneutral. Geprüft wird laufend bei jedem Zustand; jeder Start
  in BoardLab zählt als Lauf, Erfolg über `vermerkeErfolg`. **Pins:** Alle Inhalte von Teil 2
  schreiben GPIO 25, 26, 27, 19, 23 (nicht jedes ESP32-Board hat 16/17; GPIO 32/33 sind beim D1 R32, dem auf
  py.nitbw.de empfohlenen Board, nur Lötpunkte); für den Pico, der 23/25 nicht hat, übersetzt `js/pins.js` sie beim
  Anzeigen in GP16, 17, 18, 19, 21 (Texte, Begriffe, Quizze, Startschaltung, Musterlösung und die Beschriftung der
  SVG-Bilder in Lektionen, `bilderFuerBoard` beim Anzeigen – je Bild nur eine Datei mit ESP32-Pins, **keine eigenen
  `*-pico.svg`/`*-esp32.svg`**, so werden neue Bilder ohne weiteren Schritt mit übersetzt). In Teil 2 die Zahlen 19, 23, 25, 26 und 27 **nur als Pin-Nummern**
  verwenden. Gemerkte Schaltungen mit GPIO 32/33 (ältere Fassung) setzt `projektFuerBoard` für den Pico auf GP19/21 um. Die Schaltung je Aufgabe steht im Lernstand (`projekt`, bereinigt durch `bereinigeProjekt`);
  „Lernstand löschen“ entfernt auch BoardLabs Anzeige-Einstellungen (`boardlab.*`).
* **Willkommen** steht vor, **Abschluss** nach Teil 1 und Teil 2 (erster und letzter Eintrag in `KURS.teile`, beide
  `ohneTeil: true`): ohne Teilkopf, ohne Teilfarbe, ohne Startkarte, ohne Teil im Pfad; im Lernstand je eine Tabelle
  ohne Überschrift. Der Lernstand zeigt alle Kapitel.
* **Board-Wahl** (ESP32 DevKit / Pico 2 W) als Schiebeschalter auf der Startseite und unter Lernstand
  (`boardSchalter()` in `app.js`, zwei Radioknöpfe, der Schieber dazwischen schaltet um).
* **Kubis Befehle, Lernstand, Datenschutz und Impressum** sind Knöpfe (der erste in eigener Zeile), unten an die Seitenleiste angeheftet (`.nav-links`: `margin-top:
  auto` + `sticky`) – sie wandern beim Auf- und Zuklappen nicht. Die Passwortseite verlinkt Datenschutz und Impressum selbst.
* **Aufgabenseite Teil 1:** Editor und Würfelwelt in einem Rahmen in der Teilfarbe („Dein Programm“ | „Kubis Welt“).
  Beide Spalten teilen sich drei Zeilen (CSS-Subgrid): Kopflinien, Editor/Welt und Knöpfe (alle `--platz-knopf` hoch)
  liegen auf gleicher Höhe. Der Himmel ist Hintergrund der `.welt-buehne` (`new KubixBild(canvas, { himmel: false })`),
  so füllt die Welt dieselbe Höhe wie der Editor. Diese Höhe steht an einer Stelle (`--platz-hoehe` in `stil.css`) und bleibt
  bewusst niedrig, damit beim Programmieren noch etwas vom Auftrag zu sehen ist; die Welt skaliert hinein, lange Programme
  scrollen im Editor. Befehle im Auftragstext (`code`) als Marken in der Teilfarbe.
* **Navigation:** Teil → Kapitel → Schritt, Teil und Kapitel einklappbar. Am Teil steht die Summe der erledigten
  Pflichtschritte (`teilFortschritt` in `js/fortschritt.js`), am Kapitel die des Kapitels. Offen ist der aktuelle Teil
  und das aktuelle Kapitel; wird dieselbe Seite neu gezeichnet, bleibt die Auf/Zu-Stellung von Hand erhalten.
* **Werkbank-Layout** für BoardLab-Aufgaben (`body.werkbank`): Kursnavigation eingeklappt (☰), Auftrag/Rückmeldung/
  Tipps links schmal, BoardLab rechts über die volle Fensterhöhe (sticky). Lesbarkeit kommt aus BoardLabs Lernmodus
  (Einpassen auf Board und Bauteile).
* Cross-Origin-Isolation (für Pyodide/SharedArrayBuffer): lokal `serve.py`, auf Webspace später
  `coi-serviceworker.js` wie in BoardLab.

## Lektionen schreiben

Leitsatz: **Weniger ist mehr.** Eine Lektion ist eine Webseite, kein Arbeitsblatt. Wer sie öffnet, darf nicht von
Text überfordert werden – auf den ersten Blick steht nur, was für die nächste Aufgabe nötig ist.

* **Länge:** sichtbarer Text höchstens etwa 2–3 Minuten (rund 300 Wörter; die Lesezeit unter dem Titel rechnet
  `lesezeit()` in `js/markdown.js` aus, ohne zugeklappte Akkordeons). Absätze höchstens 3–4 Zeilen.
* **Lange Lektionen teilen:** ein Gedanke pro Lektion. Wird es mehr, in zwei Schritte teilen und den zweiten **direkt
  vor die Aufgabe** setzen, die ihn braucht (Beispiele: „Zählen und verschachteln“ vor dem letzten Schritt der Treppe k5, „Warten und
  wiederholen“ vor dem Blinken b3, „Ampelphasen beschreiben“ vor der Ampel b5). Neuer Schritt in `js/kurs.js`, dann
  `npm run nummern`. Jede Lektion braucht ihren eigenen Kasten „Für deinen Unterricht“.
* **Erklärung direkt am Wort** statt kleiner Akkordeons, wenn eine Erklärung nur an dieser einen Stelle gebraucht
  wird: `[[ganz links::ohne Leerzeichen davor]]`, auch an Code: ``[[`kubi.gehe(3)`::Lies das so: …]]`` – erscheint
  wie ein Begriff bei Maus/Antippen/Fokus, zählt nicht zur Lesezeit. Kein `]` darin, in Tabellen kein `|`.
* **Akkordeons** für alles, was man nicht sofort braucht: Hintergrund, Nachrechnen, Sonderfälle, Ausblick,
  Nachschlagetabellen. Überschrift als **Frage**, die sagt, was drinsteht:
  `> [!mehr]- Woran erkenne ich den Wert eines Widerstands?` (Schreibweise wie Obsidian-Callouts: `-` zu,
  `+` offen, geht mit allen Kastenarten). Was ein Quiz oder eine Aufgabe direkt abfragt, bleibt sichtbar.
  **Exkurs** für Abstecher über den Kurs hinaus: `> [!exkurs]- Was haben Tomaten mit Objekten zu tun?` (gestrichelt,
  Marke „Exkurs“ vor der Frage), am liebsten als kleine Geschichte mit eigenen Bildern – Muster: Klassen und
  Objekte in `inhalte/20_mehrere-lektion.md`.
* **Begriffe mit Erklärung** für Fachwörter, die auf der Seite benutzt, aber nicht dort erklärt werden:
  `[[Mikrocontroller]]` oder `[[Board|Boards]]` – die Erklärung erscheint bei Maus, Antippen und Tastaturfokus
  (`js/begriffe.js`). Text zentral in `inhalte/begriffe.json`: ein bis zwei Sätze, du-Form. Nur beim ersten Vorkommen
  auf einer Seite, nie in Überschriften und Akkordeon-Titeln. Wirkt in Lektionen, BoardLab-Aufgaben, Tipps und
  Quizfragen; in Quizfragen nur, wenn die Erklärung die Antwort nicht verrät. Ein Test prüft, dass jede Stelle eine
  Erklärung hat. kubix-Aufgabentexte kommen aus kubix und bekommen keine Markierungen.
* **„Für deinen Unterricht“** steht in jeder Lektion (außer den Start-Seiten), bleibt **immer offen** und ist der
  letzte Kasten – der Bezug zum eigenen Unterricht ist der Kern des Kurses für Lehrkräfte (Test prüft beides).
* **Farben der Kursteile:** Teil 1 grünlich, Teil 2 bläulich – im ganzen Kurs. `zeige()` setzt `body.teil1/teil2`,
  Navigation, Startkarten und Lernstand tragen die Klasse ebenfalls; darin gelten `--farbe`, `--farbe-hell`,
  `--farbe-rand` (Seitenhintergrund, Pfad, aktueller Schritt, Akkordeons). In Lektionen sind die Farben damit schon da;
  ausdrücklich nur, wo beide Teile nebeneinander stehen: `> [!teil1] …`/`> [!teil2] …`, auch als Akkordeon und
  ineinander (`> > [!teil1]- …`), bisher nur auf „Worum es geht“.
* **Aufträge, Quizze, Seiten:** gleicher Stil. BoardLab-Aufträge (`inhalte/boardlab/`) nennen nur, was zu tun ist; Befehle
  zum Nachschlagen in ein Akkordeon. Zusatzaufgaben nur kürzen, **keine** Akkordeons oder Begriffe (die Dateien laufen auch
  in kubix selbst). Quiz-Erklärungen: ein bis drei kurze Sätze. Seiten in `app.js` nutzen `akkordeon(frage, html)`.
* **Keine Doppelungen:** Jede Information steht an genau einer Stelle. Datenschutz/Lernstand im Browser: in „So
  arbeitest du hier“ (plus Seite Datenschutz); die Startseite zeigt nur Titel, einen Satz, Loslegen,
  den Hinweis auf die Abkürzung und die Teilkarten.
* **Bilder statt Text**, wo ein Bild es schneller zeigt – nur eigene Dateien aus `bilder/`. In Teil 1 zeigt
  jede Lektion mit Programm-Beispiel Kubis Welt: `> [!programm]` mit Python-Block (bekommt Zeilennummern) und Bild
  nebeneinander, wie in den Aufgaben. Die Bilder `bilder/kubi-*.png` zeichnet `npm run bilder` mit `js/kubix-bild.js`
  (Szenen in `tools/kubix-bilder.mjs`: Welt mit Blöcken, Start, Befehle wie in kubix inkl. `baue`; Marken 1, 2, 3 …
  = Zeilen, Durchgänge oder Werte). Szenen so anlegen, dass Kubi und der Weg nicht hinter hohen Blöcken liegen.
  Programmablaufpläne (`bilder/pap-*.svg`, erzeugt mit `npm run pap`) im Stil des PAP-Editors (pap.mint-checker.de, wie auf
  py.nitbw.de): Start/Stop grau `#b3b3b3`, Anweisung `#c4606e`, Verzweigung (Raute, Ja rechts, Nein unten)
  `#b9e0c4` mit Kreis zum Zusammenführen, Schleife auf/zu `#eed79a` mit abgeschrägten Ecken, schwarzer Rand 2 px,
  fette Helvetica, Texte auf Deutsch („Wiederhole 5-mal“, „Solange …“). In jeder Lektion mit Programm als letztes
  Akkordeon („Wie sieht … als Ablaufplan aus?“, Bildtext wie vom Werkzeug erzeugt) – so können alle die Pläne lesen, wenn sie in
  einer Aufgabe als letzte Hilfe erscheinen. Das Zeichnen selbst gehört in die Präsenz.
  In Teil 2 genauso, mit eigener SVG (Schaltung oder Ablauf, Marken = Zeilen): `led-an`, `blinken`, `lauflicht`,
  `fussampel-phase`. Das Bild steht in der schmalen rechten Spalte – kompakt und eher hoch als breit, sonst wird die
  Schrift winzig. Was ein Bild schon zeigt (flache Kante, Steckbrett-Spalten), steht nicht noch einmal im Text.
* **Bewusst gewählte Begriffe** (Überarbeitung durch Stephan, nicht zurückändern): Bedingungen mit **falls/sonst**,
  eine Variable **legt einen Wert ab**, im Stromkreis wird **elektrische Energie übertragen**, **Schutzwiderstand**
  (nicht Vorwiderstand), `led` ist eine **Instanz von Pin**, eine Diode lässt den Strom in eine Richtung **passieren**.
* Muster: `inhalte/01_start-willkommen.md` (Teilkästen, Akkordeons, Begriffe), `inhalte/03_reihenfolge-lektion.md`
  (Programm mit Bild, Erklärung am Code), `inhalte/14_strom-led.md`.

## Etappen

0. **Grundgerüst – fertig:** Navigation, Lektionen, Lernstand mit Export/Import, Auswertung, Tests.
1. **Pyodide + kubix im Browser – fertig:** Aufgaben 1–8 lauffähig mit Animation, Prüfung, Tipps, Fehlern
   auf Deutsch mit Zeilenmarkierung, Ausgabe, Tempo; Lernstand zählt Läufe/Tipps.
2. **Teil 1 inhaltlich – fertig:** 8 Lektionen (seit Etappe 6), 5 Zusatzaufgaben, 5 Quizze, Musterlösung,
   Variable bei Aufgabe 7.
3. **BoardLab-Lernmodus und Einbettung – fertig:** Lernmodus in BoardLab, Einbettung, Prüfung, Aufgaben b1–b5b
   mit Tipps und Musterlösung, Schaltung im Lernstand, Tests (Unit + e2e auf dem Pico).
4. **Teil 2 inhaltlich – fertig:** 9 Lektionen (seit Etappe 6: Stromkreis, LED und Schutzwiderstand,
   Mikrocontroller, Pins, Steckbrett, Kubi→LED, Warten und wiederholen, mehrere Ausgänge, Ampelphasen) mit eigenen
   SVG-Bildern in `bilder/`, 4 Quizze; dazu die Abschlusslektion. Zahlenangaben zu Strömen sind am BoardLab-Solver
   nachgerechnet (220 Ω an 3V3 ≈ 6 mA; Warnung erst ab 30 mA).
5. **Feinschliff, Veröffentlichung, Erprobung – vorbereitet:** `npm run dist` (dist/ mit Pyodide, `.htaccess`,
   `.nojekyll`, Pyodide dort als `.js` statt `.mjs` (nginx/Plesk kennt `.mjs` nicht), Start-Skripte für den USB-Stick, `version.json`; Cache: `no-cache` statt Versionsmarken),
   `coi-serviceworker.js` im Wurzelordner (Kopie aus BoardLab über `npm run boardlab`), Pages-Workflow nur
   `workflow_dispatch`, `test/e2e_dist.py` (dist auf Server ohne Header), kubix-Python wird auf BoardLab-Seiten
   beendet (`python.beenden()`), Hinweis bei Bildschirmen unter 700 px, `docs/erprobung.md` und
   `tools/auswertung.py` (liest kurs.js per Regex – Test vergleicht mit `alleSchritte()`).
   Impressum als eigene Seite (`inhalte/seiten/impressum.md`, nicht in Git). Veröffentlichung auf
   https://vorkurs.nitbw.de (manitu) bei jedem Push auf `main`: `.github/workflows/vorkurs.yml`, `tools/lade-hoch.py`
   (SFTP auf Port 23; Port 21 ist von GitHub aus nicht erreichbar), Impressum und FTP-Zugang als Secrets (README ▸
   Veröffentlichen). Auf demselben Webspace liegt py.nitbw.de: die Prüfung des Zielverzeichnisses (`pruefe_ziel`)
   nicht entfernen. Das Impressum verweist wie bei py.nitbw.de auf https://nitbw.de/impressum.html (Anbieter: NwT-BW
   e.V.). Offen: Erprobung selbst, Merge der Feature-Branches in kubix und BoardLab.
6. **Weniger Text – fertig (Branch `feature/weniger-text`):** Akkordeons, Begriffe mit Erklärung, Lesezeit,
   Teilfarben, schmalere Textspalte (`--textbreite`), alle Lektionen gekürzt, fünf lange Lektionen geteilt
   (jetzt 20 Lektionen), Doppelungen gestrichen. Danach auch BoardLab-Aufträge, Zusatzaufgaben, Quiz-Erklärungen,
   Abschluss, Datenschutz und Lernstand. Regeln: Abschnitt „Lektionen schreiben“.
7. **Korrekturen und Anschluss an py.nitbw.de – fertig (Branch `feature/weniger-text`):** Fehler behoben (ESP32 beim
   Pico, Startwelt k6/k7, „Übung empfohlen“ ohne Zusatzaufgabe, Prüfung Lauflicht/Fußgängerampel, Sprunglink),
   Rückmeldungen für fehlende Klammern/Anführungszeichen und großgeschriebene Schlüsselwörter, Fußgängerampel an
   GPIO 19/23 (D1 R32), „Fünferreihe“ wie auf py.nitbw.de, Abschluss mit den Themen der Präsenz und Vorbereitung
   zu Hause, Begriffe von py.nitbw.de (zuweisen, definieren, Bibliothek) je einmal genannt, Handy-Breite geprüft.
   Aufgaben mit kleinem Transfer statt Abschreiben: b3 Batteriewarnung (Zeiten geprüft), b4 hin und zurück, b5 nach
   einer Fußgängerampel in Lektion 20; Zusatzaufgabe b3b „Immer schneller“ (Variable + if); PAP-Bilder in 08/09;
   Variable als Behälter mit Namensschild.
8. **Rückmeldungen aus der Erprobung – läuft:** Treppe in drei Schritte zerlegt, neue Lektion „Übereinander bauen“ (jetzt
   21 Lektionen), „Zählen und verschachteln“ mit Tabelle der Durchgänge statt Erklärung im Tooltip. Editor und Welt niedriger.
   Kompendium „Kubis Befehle“ als Seite und PDF. Zusatzaufgabe „Bäche überqueren“ mit wechselnder Welt. Eigenes Kapitel
   „Wiederholen, solange …“ zu `while` vor den Bedingungen (jetzt 22 Lektionen, 10 Quizze). Ablaufplan als letzte Hilfe in
   jeder Aufgabe mit Programm und in jeder Lektion mit Programm. Vorübungen zu Aufgabe 7 und 8, Abkürzung zur Zielaufgabe,
   Zeitmessung und Datei für die Auswertung (Branch `feature/vorstufen-und-dauer`).

## Arbeiten

* Einrichten: `npm run setup` (holt Pyodide). kubix aktualisieren: `npm run kubix` (braucht `../kubix`),
  BoardLab: `npm run boardlab` (braucht `../boardlab` auf dem Lernmodus-Branch).
* Ablaufpläne neu zeichnen: `npm run pap` (nur Standardbibliothek).
* Kompendium (Seite und PDF) neu erzeugen: `npm run befehle` (braucht Playwright/Chromium; `-- --ohne-pdf` nur die JSON-Datei).
* Starten: `npm start` (oder `python3 serve.py`) → http://localhost:8766 (Inhalte werden per `fetch` geladen, `file://` geht nicht).
* **Windows:** npm-Skripte starten Python über `tools/python.mjs` (python3, sonst python oder py -3 – dort ist
  `python3` oft nur ein Verweis auf den Microsoft Store). `.gitattributes` erzwingt LF beim Auschecken (Tests lesen
  Lektionen zeilenweise); die Werkzeuge schreiben JSON mit `newline="\n"`, damit `npm run kubix/boardlab/zusatz`
  unter Windows keine Scheinänderungen erzeugt. In `../kubix` und `../boardlab` dafür `core.autocrlf input` setzen.
* Tests: `npm test` (Node ≥ 20 + Python-Tests für `py/laeufer.py` mit `vendor/kubix`, nur Standardbibliothek). Browser: `python test/e2e.py [--bilder ORDNER]`
  (Playwright/Chromium; prüft u. a. Cross-Origin-Isolation und dass keine Fremdserver angefragt werden; mit eingebettetem
  BoardLab kommt kein „networkidle“ mehr – dort auf `#statusText` „Bereit“ im iframe warten).
