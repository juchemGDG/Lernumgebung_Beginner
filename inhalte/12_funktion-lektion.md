Mit **Funktionen** bringst du Kubi **eigene Befehle** bei: Du gibst einer Folge von Befehlen einen Namen
und rufst sie mit diesem Namen auf – so oft du willst.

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

So liest man das: „Die Funktion `turm` baut drei Ziegel übereinander. Baue einen Turm, gehe zwei Felder
nach rechts, baue noch einen.“ Die Marken im Bild zeigen, welcher Aufruf welchen Turm baut.

- [[`def`::von „define“, festlegen]] legt die Funktion fest (man sagt auch: **definiert** sie):
  Name, Klammern, Doppelpunkt – darunter **eingerückt**, was sie tun soll.
- **Aufgerufen** wird sie mit Name und Klammern: `turm()`.
- Die Funktion steht
  [[**oberhalb** ihres ersten Aufrufs::Python liest das Programm von oben nach unten und muss `turm` schon kennen, wenn es aufgerufen wird.]].

> [!merke] Festlegen heißt noch nicht ausführen
> Der `def`-Block allein tut **nichts**. Erst ein **Aufruf** führt die Befehle aus.

> [!mehr]- Wozu sind Funktionen gut?
> - **Übersicht:** `turm()` sagt sofort, was passiert.
> - **Weniger Wiederholung:** Sollen die Türme aus Stein sein, änderst du nur eine Stelle.
> - **Bausteine kombinieren:** `for i in range(4): turm()` baut vier Türme.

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

> [!mehr]- Wie sehen Funktionen als Ablaufplan aus?
> Jede Funktion bekommt einen **eigenen Plan**. Im Hauptprogramm steht nur der Aufruf, ein Block mit doppelten
> Strichen an den Seiten. Bei „zurück“ geht es dort weiter, wo die Funktion aufgerufen wurde.
>
> ![Programmablaufplan: Start, turm aufrufen, dann drehe nach rechts, dann gehe 2 Schritte, dann drehe nach links, dann turm aufrufen, Stop.](bilder/pap-funktion-lektion.svg)
> ![Programmablaufplan: turm, baue einen Ziegel, dann baue einen Ziegel, dann baue einen Ziegel, zurück.](bilder/pap-funktion-lektion-turm.svg)

> [!tipp] Für deinen Unterricht
> Funktionen schulen das Zerlegen eines Problems in Teilprobleme. Am Mikrocontroller sind sie
> überall: Eine Funktion `blinken()` lässt eine LED einmal an- und ausgehen, und fertige
> Bibliotheken für Sensoren bestehen im Kern aus vielen Funktionen.
