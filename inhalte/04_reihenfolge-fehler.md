Fehler gehören zum Programmieren wie Rechtschreibfehler zum Schreiben. Auch erfahrene Programmierer
machen sie. Wichtig ist nur, sie **lesen** und **finden** zu können.

## Drei Arten von Fehlern

**1. Python versteht das Programm nicht (Syntaxfehler).**
Das Programm verstößt gegen die „Grammatik“ oder „Rechtschreibung“ von Python, zum Beispiel weil eine Klammer fehlt.
Python führt dann **gar nichts** aus – auch nicht die Zeilen davor.

```python
kubi.gehe(3          # schließende Klammer fehlt
```

**2. Beim Ausführen geht etwas schief (Laufzeitfehler).**
Das Programm ist richtig geschrieben, aber ein Befehl lässt sich nicht ausführen – etwa weil Kubi
gegen eine Mauer laufen soll. Die Zeilen davor wurden schon ausgeführt.

```python
kubi.gehe(20)      # so groß ist die Welt nicht
kubi.geh(3)        # Kubi kennt keinen Befehl „geh“
```

**3. Das Programm läuft, tut aber nicht das Gewünschte (logischer Fehler).**
Es gibt keine Fehlermeldung – Kubi landet nur auf dem falschen Feld. Diese Fehler findest du,
indem du Kubi genau zuschaust und dein Programm Zeile für Zeile mit dem vergleichst, was passiert.

## So zeigt dir die Lernumgebung Fehler

- Die **Zeilennummer** des Fehlers wird links im Editor **rot markiert**.
- Darunter erklärt dir eine Meldung in einfachen Worten, was los ist.
- Mit „Originalmeldung von Python“ kannst du die englische Meldung aufklappen. Die wirst du später am
  echten Mikrocontroller sehen – es lohnt sich, sie wiederzuerkennen.

## Die häufigsten Fehler am Anfang

| Fehler | Beispiel | Richtig |
|---|---|---|
| Klammer vergessen | `kubi.drehe_links` | `kubi.drehe_links()` |
| `kubi.` vergessen | `gehe(3)` | `kubi.gehe(3)` |
| Groß-/Kleinschreibung | `Kubi.Gehe(3)` | `kubi.gehe(3)` |
| Tippfehler im Befehl | `kubi.geh(3)` | `kubi.gehe(3)` |
| Text ohne Anführungszeichen | `kubi.baue(holz)` | `kubi.baue("holz")` |
| Leerzeichen am Zeilenanfang | `  kubi.gehe()` | `kubi.gehe()` |

> [!achtung] Typografische Anführungszeichen
> Textprogramme machen aus `"` gern „schöne“ Anführungszeichen wie „ “. Python versteht nur die
> geraden `"` oder `'`. Kopierst du Code aus einem Textdokument, ist das eine typische Fehlerquelle.

## Eine Strategie für die Fehlersuche

1. **Lies die Meldung ganz.** Sie sagt oft schon, was fehlt.
2. **Schau in die markierte Zeile – und in die Zeile davor.** Eine fehlende Klammer fällt Python
   manchmal erst in der nächsten Zeile auf.
3. **Ändere nur eine Sache** und probiere es dann erneut aus.

> [!tipp] Für deinen Unterricht
> Fehlermeldungen machen Schülerinnen und Schülern oft Angst. Hilfreich ist eine Haltung wie
> „Der Computer gibt uns einen Hinweis“. Lass deine Klasse Fehler bewusst einbauen und gegenseitig
> finden – das übt das Lesen der Meldungen.
