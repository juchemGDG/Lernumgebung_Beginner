# Erprobung mit Lehrkräften

Leitfaden für eine erste Erprobung der Lernumgebung vor der Präsenzfortbildung. Ziel ist
herauszufinden, ob Lehrkräfte ohne Programmiererfahrung den Kurs allein schaffen, wo sie hängen
bleiben und wie lange sie brauchen.

## Vorbereitung

**Wo läuft der Kurs?**

- *Im Internet:* `dist/` (erzeugt mit `npm run dist`) auf einen Webspace mit https laden oder den
  Workflow „Auf GitHub Pages veröffentlichen“ von Hand starten. Beim ersten Aufruf lädt sich die Seite
  einmal neu, das ist normal (Service Worker für Python im Browser).
- *Ohne Internet:* `dist/` auf einen USB-Stick kopieren. Gestartet wird mit Doppelklick auf
  `Start.command` (Mac) oder `Start.bat` (Windows, Python 3 nötig). Der Kurs öffnet sich dann unter
  http://localhost:8766.

**Geräte:** Computer oder Tablet im Querformat mit aktuellem Chrome, Edge, Firefox oder Safari. Auf
dem Handy ist Teil 2 (BoardLab) nicht sinnvoll bedienbar.

**Passwort:** Der Kurs fragt beim Start nach einem gemeinsamen Passwort. Den Teilnehmenden vorab mitteilen.

**Vorher selbst testen:** einmal Aufgabe 1 (kubix) und „LED blinken lassen“ (BoardLab) durchspielen,
auf dem Gerätetyp, den die Teilnehmenden nutzen.

## Ablauf

1. Kurze Einführung (5 Minuten): Ziel des Kurses, Hinweis auf „Lernstand“ und die Tipps.
2. Die Teilnehmenden arbeiten selbstständig, am besten in **zwei Sitzungen** (Teil 1, Teil 2).
   Bitte die **Zeit** je Teil notieren lassen.
3. Am Ende:
   - kurzer Fragebogen (unten),
   - freiwillig den Lernstand exportieren (Seite „Lernstand“ ▸ „Lernstand exportieren“) und abgeben.

## Datenschutz

- Der Kurs speichert nichts auf einem Server. Daten gibt es nur in den exportierten Lernstand-Dateien.
- Eine Lernstand-Datei enthält **keine Namen**, aber die eigenen Programme, Schaltungen, Läufe und Tipps.
  Die Abgabe ist **freiwillig**, die Teilnehmenden werden vorher informiert. Den Dateinamen nicht um
  Namen ergänzen lassen. Die Dateien nur für die Auswertung verwenden und danach löschen.
- Die Auswertung läuft lokal:

      python3 tools/auswertung.py ordner-mit-lernstaenden/ --csv auswertung.csv

  Sie gibt je Schritt Kennzahlen aus (erledigt, Läufe bis zum Erfolg, Tipps, Musterlösung, erster
  Quizdurchgang, bis wohin die Teilnehmenden gekommen sind). Dateinamen und Programmcode erscheinen nicht.

## Fragebogen (Vorschlag)

Skala 1 (trifft nicht zu) bis 5 (trifft voll zu), dazu freie Antworten.

1. Ich hatte vor dem Kurs Programmiererfahrung. (ja / ein wenig / nein)
2. Die Erklärtexte waren verständlich.
3. Die Aufgaben waren in Teil 1 angemessen schwer.
4. Die Aufgaben waren in Teil 2 angemessen schwer.
5. Die Rückmeldungen („Noch nicht ganz …“, Hinweise in BoardLab) haben mir weitergeholfen.
6. Die Tipps haben mir weitergeholfen.
7. Die Bedienung von BoardLab (Bauteile ziehen, Drähte legen) ging gut.
8. Ich fühle mich auf die Präsenzfortbildung vorbereitet.
9. Ich kann mir vorstellen, kubix oder BoardLab im eigenen Unterricht einzusetzen.
10. Wie lange hast du für Teil 1 und Teil 2 gebraucht?
11. Wo bist du hängen geblieben? Was war unklar?
12. Gab es technische Probleme (Browser, Laden, Absturz)?
13. Was sollten wir unbedingt ändern?

## Woran man in der Auswertung Handlungsbedarf erkennt

| Beobachtung | mögliche Ursache | was tun |
|---|---|---|
| viele Läufe bis zum Erfolg (Median ≥ 5) | Auftrag unklar oder Sprung zu groß | Aufgabentext schärfen, Zwischenschritt einbauen |
| viele Tipps oder Musterlösung vor dem Lösen | Lektion erklärt den Baustein nicht genug | Beispiel in der Lektion ergänzen, Tipps umordnen |
| erster Quizdurchgang häufig unter 75 % | Frage missverständlich oder Inhalt fehlt in der Lektion | Frage und Lektion abgleichen |
| viele hören an derselben Stelle auf | zu schwer, zu lang oder technisches Problem | Fragebogen-Antworten zu dieser Stelle lesen |
