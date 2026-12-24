Ein **Programm** ist eine Folge von Befehlen. Der Computer – und später dein [[Mikrocontroller]] – führt
sie **der Reihe nach von oben nach unten** aus: genau das, was dasteht, nicht mehr und nicht weniger.

## Kubi, deine Figur

In Teil 1 steuerst du die Figur **Kubi** durch eine Würfelwelt. Diese Befehle versteht Kubi:

| Befehl | Wirkung |
|---|---|
| [[`kubi.gehe(3)`::Lies das so: Vor dem Punkt steht, **wer** etwas tun soll (`kubi`), danach, **was** (`gehe`) – und in den Klammern eine **Angabe**: wie weit. Die Klammern gehören immer dazu, auch ohne Angabe: `kubi.gehe()` geht genau ein Feld.]] | 3 Felder nach vorne gehen |
| `kubi.drehe_links()` | sich um 90° nach links drehen |
| `kubi.drehe_rechts()` | sich um 90° nach rechts drehen |
| `kubi.sage("Hallo")` | eine Sprechblase zeigen |

„Links“ und „rechts“ gelten **aus Kubis Sicht** – achte darauf, wohin Kubis Nase zeigt.

Zum Nachschlagen: [Kubis Befehle](#/befehle) zeigt alle Befehle mit Bildern, auch als PDF zum Ausdrucken.

## Ein ganzes Programm

> [!programm]
> ```python
> kubi.gehe(2)
> kubi.drehe_rechts()
> kubi.gehe(1)
> kubi.sage("Angekommen!")
> ```
> ![Kubi geht zwei Felder nach vorne (1), dreht sich nach rechts (2), geht ein Feld auf das goldene Feld (3) und sagt „Angekommen!“ (4)](bilder/kubi-folge.png)

Jede Zeile ist ein Befehl, und jede Zeile beginnt [[ganz links::ohne Leerzeichen davor]].

> [!merke]
> Ein Programm ist eine Folge von Befehlen, eine **Sequenz**. Die **Reihenfolge** entscheidet über das
> Ergebnis.

> [!mehr]- Was bedeutet „Feld (4|0)“ in den Rückmeldungen?
> Manche Rückmeldungen nennen Felder mit zwei Zahlen. Die erste Zahl zählt nach rechts, die zweite nach
> unten – beide beginnen bei 0 in der hinteren Ecke. Auswendig können musst du das nicht; es hilft nur,
> Kubis Position zu vergleichen.

> [!mehr]- Wie sieht ein Programm als Ablaufplan aus?
> Ein **Programmablaufplan (PAP)** zeigt in Worten, was nacheinander passiert. Start und Stop sind abgerundet, jeder
> Befehl steht in einem Rechteck. Du liest ihn von oben nach unten.
>
> Kommst du bei einer Aufgabe gar nicht weiter, bekommst du nach den Tipps als **letzte Hilfe** so einen Plan. In der
> Fortbildung zeichnest du selbst welche, im [PAP-Editor](https://pap.mint-checker.de).
>
> ![Programmablaufplan: Start, gehe 2 Schritte, dann drehe nach rechts, dann gehe einen Schritt, dann sage „Angekommen!“, Stop.](bilder/pap-reihenfolge-lektion.svg)

> [!tipp] Für deinen Unterricht
> Eine eindeutige Handlungsanweisung aus einzelnen Schritten nennt man **Algorithmus**. Gut
> funktioniert ein Einstieg ohne Computer: Eine Person spielt den „Roboter“ und führt Anweisungen
> der Klasse wörtlich aus. Schnell wird klar, wie genau man formulieren muss.

Jetzt bist du dran: In den nächsten beiden Aufgaben bringst du Kubi auf das goldene Feld.
