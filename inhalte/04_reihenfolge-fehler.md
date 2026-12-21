Fehler gehören zum Programmieren wie Rechtschreibfehler zum Schreiben – auch Profis machen sie. Wichtig
ist nur, sie **lesen** und **finden** zu können.

## So zeigt dir die Lernumgebung Fehler

Die **Zeilennummer** des Fehlers wird links im Editor **rot markiert**. Darunter erklärt dir eine
Meldung in einfachen Worten, was los ist. Meldet Python selbst den Fehler, steht darunter auch die
[[Originalmeldung von Python::Sie ist englisch. Genau so meldet sich später auch der echte Mikrocontroller – es lohnt sich, sie wiederzuerkennen.]].
Kommt nur Kubi nicht weiter, etwa an einer Wand, gibt es keine.

## Die häufigsten Fehler am Anfang

| Fehler | So nicht | So richtig |
|---|---|---|
| Klammern vergessen | `kubi.drehe_links` | `kubi.drehe_links()` |
| `kubi.` vergessen | `gehe(3)` | `kubi.gehe(3)` |
| großgeschrieben | `Kubi.Gehe(3)` | `kubi.gehe(3)` |
| Tippfehler | `kubi.geh(3)` | `kubi.gehe(3)` |
| Anführungszeichen vergessen | `kubi.sage(Hallo)` | `kubi.sage("Hallo")` |
| [[„schöne“ Anführungszeichen::Textprogramme machen aus `"` gern „ “. Python versteht nur gerade `"` oder `'` – Vorsicht, wenn du Code aus einem Textdokument kopierst.]] | `kubi.sage(„Hallo“)` | `kubi.sage("Hallo")` |
| [[Leerzeichen am Zeilenanfang::Jeder Punkt · steht hier für ein Leerzeichen. Ohne Schleife davor beginnt jede Zeile ganz links.]] | `··kubi.gehe()` | `kubi.gehe()` |

> [!merke] So findest du Fehler
> 1. **Lies die Meldung ganz** – sie sagt oft schon, was fehlt.
> 2. **Schau in die markierte Zeile und in die davor.** Eine fehlende Klammer fällt Python manchmal
>    erst eine Zeile später auf.
> 3. **Ändere nur eine Sache** und probiere es erneut.
>
> Mit `#` beginnt ein **Kommentar**: eine Notiz für Menschen, die Python überspringt. Mit `#` am
> Zeilenanfang schaltest du eine Zeile zum Ausprobieren ab.

> [!mehr]- Welche Arten von Fehlern gibt es?
> **Syntaxfehler – Python versteht das Programm nicht.** Das Programm verstößt gegen die „Grammatik“
> von Python, zum Beispiel weil eine Klammer fehlt. Python führt dann **gar nichts** aus – auch nicht
> die Zeilen davor.
>
> ```python
> kubi.gehe(3          # schließende Klammer fehlt
> ```
>
> **Laufzeitfehler – beim Ausführen geht etwas schief.** Das Programm ist richtig geschrieben, aber ein
> Befehl lässt sich nicht ausführen – etwa weil Kubi gegen eine Mauer laufen soll. Die Zeilen davor
> wurden schon ausgeführt.
>
> ```python
> kubi.gehe(20)      # so groß ist die Welt nicht
> kubi.geh(3)        # Kubi kennt keinen Befehl „geh“
> ```
>
> **Logischer Fehler – das Programm tut nicht das Gewünschte.** Es gibt keine Fehlermeldung, Kubi
> landet nur auf dem falschen Feld. Diese Fehler findest du, indem du Kubi genau zuschaust und dein
> Programm Zeile für Zeile mit dem vergleichst, was passiert.

> [!tipp] Für deinen Unterricht
> Fehlermeldungen machen Schülerinnen und Schülern oft Angst. Hilfreich ist eine Haltung wie
> „Der Computer gibt uns einen Hinweis“. Lass deine Klasse Fehler bewusst einbauen und gegenseitig
> finden – das übt das Lesen der Meldungen.
