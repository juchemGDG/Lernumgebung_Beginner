Die `for`-Schleife passt, wenn du vorher weißt, wie oft etwas passieren soll. Weißt du das nicht,
nimmst du `while`.

## while: wiederholen, solange …

> [!programm]
> ```python
> while kubi.vorne_frei():
>     kubi.gehe()
> kubi.sage("Hier geht es nicht weiter.")
> ```
> ![Kubi geht Schritt für Schritt bis vor eine Mauer – die Marken 1 bis 3 zählen die Durchgänge – und sagt dann „Hier geht es nicht weiter.“](bilder/kubi-solange.png)

So liest man das: „**Solange** vorne frei ist, gehe einen Schritt. Danach sage ‚Hier geht es nicht
weiter.‘“ Die Marken im Bild zählen die Durchgänge.

- Vor **jedem** Durchgang wird die Bedingung neu geprüft. Ist sie falsch, endet die Schleife – hier
  vor der Mauer, nach drei Durchgängen.
- Mit `not` drehst du die Bedingung um: `while not kubi.vorne_frei():` wiederholt, solange vorne
  **nicht** frei ist.

> [!achtung] Endlosschleifen
> Wird die Bedingung nie falsch, läuft die Schleife für immer – die Lernumgebung hält das Programm dann
> nach einigen Sekunden an. Frage dich deshalb: Was im Schleifenrumpf sorgt dafür, dass die Bedingung
> irgendwann falsch wird?

> [!tipp] Für deinen Unterricht
> Den Unterschied zwischen `for` und `while` zeigt ein Alltagsbeispiel: „Rühre 20-mal um“ gegenüber
> „Rühre um, solange noch Klümpchen im Teig sind“. Eine Endlosschleife ist kein Unglück, sondern ein
> guter Anlass, gemeinsam zu klären, warum die Bedingung nie falsch wird.
