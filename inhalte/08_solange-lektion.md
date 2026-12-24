Die `for`-Schleife passt, wenn du vorher weißt, wie oft etwas passieren soll. Oft weißt du das nicht: Kubi soll
bis zur Mauer gehen – aber wie weit ist es dorthin? Dafür gibt es `while`.

## while: wiederholen, solange …

> [!programm]
> ```python
> while kubi.vorne_frei():
>     kubi.gehe()
> kubi.sage("Stopp!")
> ```
> ![Kubi geht Schritt für Schritt bis vor eine Mauer – die Marken 1 bis 3 zählen die Durchgänge – und sagt dann „Stopp!“](bilder/kubi-solange.png)

So liest man das: „**Solange** vorne frei ist, gehe einen Schritt. Danach sage ‚Stopp!‘“

`kubi.vorne_frei()` ist eine **Abfrage**: Kubi sieht nach und antwortet mit
[[`True` oder `False`::wahr oder falsch – diese Wahrheitswerte schreibt man in Python groß]]. Das passiert vor
**jedem** Durchgang neu:

| Kubi sieht nach | Vorne frei? | Was passiert? |
|---|---|---|
| 1. Mal | `True` | einen Schritt gehen |
| 2. Mal | `True` | einen Schritt gehen |
| 3. Mal | `True` | einen Schritt gehen |
| 4. Mal | `False` | Schleife zu Ende, weiter mit Zeile 3 |

Steht die Mauer weiter weg, läuft die Schleife einfach öfter. **Dasselbe Programm** passt für jede Entfernung.

> [!achtung] Endlosschleifen
> Was hinter `while` steht, heißt **Bedingung**. Wird sie nie falsch, läuft die Schleife für immer – die
> Lernumgebung hält das Programm dann nach einigen Sekunden an. Frage dich deshalb: Was in der Schleife sorgt
> dafür, dass die Bedingung irgendwann falsch wird? Hier ist es `kubi.gehe()`.

> [!mehr]- Wie sieht die while-Schleife als Ablaufplan aus?
> Oben im gelben Block steht jetzt die Bedingung: **Solange** sie zutrifft, wird alles bis zum Schleifenende
> wiederholt. Dann geht es darunter weiter.
>
> ![Programmablaufplan: Start, Schleife „Solange vorne frei“ (gehe einen Schritt), dann sage „Stopp!“, Stop.](bilder/pap-solange-lektion.svg)

> [!tipp] Für deinen Unterricht
> Den Unterschied zwischen `for` und `while` zeigt ein Alltagsbeispiel: „Rühre 20-mal um“ gegenüber
> „Rühre um, solange noch Klümpchen im Teig sind“.
