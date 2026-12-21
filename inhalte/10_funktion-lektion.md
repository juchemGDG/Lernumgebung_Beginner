Kubi kennt Befehle wie `gehe` oder `baue`. Mit **Funktionen** kannst du Kubi **eigene Befehle**
beibringen: Du gibst einer Folge von Befehlen einen Namen und rufst sie danach mit diesem Namen auf –
so oft du willst.

## Festlegen und aufrufen

> [!programm]
> ```python
> def turm():
>     kubi.baue("ziegel")
>     kubi.baue("ziegel")
>     kubi.baue("ziegel")
>
> turm()
> kubi.drehe_rechts()
> kubi.gehe(2)
> kubi.drehe_links()
> turm()
> ```
> ![Kubi baut vor sich einen Turm aus drei Ziegeln (Zeile 6), geht zwei Felder nach rechts und baut dort mit demselben Befehl den zweiten Turm (Zeile 10)](bilder/kubi-funktion.png)

**Zeilen 1 bis 4 legen die Funktion fest:** [[`def`::von „define“, festlegen]] leitet sie ein, dann
folgen der **Name**, ein Paar runde **Klammern** und ein **Doppelpunkt**. Was die Funktion tun soll,
steht **eingerückt** darunter.

**Zeilen 6 und 10 rufen sie auf:** der Name mit Klammern, `turm()`. Jeder Aufruf baut einen Turm – die
Marken im Bild zeigen, welcher Aufruf welchen.

> [!achtung] Festlegen heißt noch nicht ausführen
> Der `def`-Block allein tut **nichts**. Er erklärt Python nur, was `turm` bedeutet. Erst ein
> **Aufruf** führt die Befehle aus. Deshalb steht die Funktion **oberhalb** ihres ersten Aufrufs:
> Python liest das Programm von oben nach unten.

> [!mehr]- Wozu sind Funktionen gut?
> - **Übersicht:** `turm()` sagt sofort, was passiert. Lange Programme werden so lesbar wie eine
>   Gliederung.
> - **Weniger Wiederholung:** Die Befehle stehen nur einmal da. Willst du die Türme aus Stein statt aus
>   Ziegel bauen, änderst du nur eine Stelle.
> - **Bausteine kombinieren:** Funktionen lassen sich mit Schleifen und Bedingungen verbinden –
>   `for i in range(4): turm()` baut vier Türme.

> [!mehr]- Ausblick: Können eigene Funktionen auch Angaben bekommen?
> Ja. Wie `kubi.gehe(3)` können auch eigene Funktionen eine Angabe bekommen. Man nennt sie
> **Parameter**:
> ```python
> def turm(hoehe):
>     for i in range(hoehe):
>         kubi.baue("ziegel")
>
> turm(2)
> turm(5)
> ```
> `hoehe` ist eine Variable, die beim Aufruf ihren Wert bekommt – einmal 2, einmal 5. Für die Aufgaben
> in Teil 1 brauchst du das noch nicht; in Teil 2 begegnet es dir wieder.

> [!tipp] Für deinen Unterricht
> Funktionen schulen das Zerlegen eines Problems in Teilprobleme. Am Mikrocontroller sind sie
> überall: Eine Funktion `blinken()` lässt eine LED einmal an- und ausgehen, und fertige
> Bibliotheken für Sensoren bestehen im Kern aus vielen Funktionen.
