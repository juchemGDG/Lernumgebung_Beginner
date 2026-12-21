Ein Computer – und später auch dein [[Mikrocontroller]] – tut genau das, was im Programm steht.
Nicht mehr und nicht weniger. Ein **Programm** ist eine Liste von Befehlen, die **der Reihe nach von
oben nach unten** ausgeführt werden – wie bei einem Kochrezept: Vertauscht man die Schritte, kommt
etwas anderes heraus.

## Kubi, deine Figur

In Teil 1 steuerst du die Figur **Kubi** durch eine Würfelwelt. Im Programm schreibst du Kubi klein:

```python
kubi.gehe(3)
```

Lies das so: Vor dem Punkt steht, **wer** etwas tun soll (`kubi`), danach, **was** (`gehe`) – und in
den Klammern eine **Angabe**: wie weit.

> [!mehr]- Und wenn nichts in den Klammern steht?
> Die Klammern gehören immer dazu, auch ohne Angabe: `kubi.gehe()` geht genau ein Feld.

## Die ersten Befehle

| Befehl | Wirkung |
|---|---|
| `kubi.gehe(3)` | 3 Felder nach vorne gehen |
| `kubi.drehe_links()` | sich um 90° nach links drehen |
| `kubi.drehe_rechts()` | sich um 90° nach rechts drehen |
| `kubi.sage("Hallo")` | eine Sprechblase zeigen |

„Links“ und „rechts“ gelten immer **aus Kubis Sicht** – achte darauf, wohin Kubis Nase zeigt.

## Ein ganzes Programm

```python
kubi.gehe(2)
kubi.drehe_rechts()
kubi.gehe(1)
kubi.sage("Angekommen!")
```

Jede Zeile ist ein Befehl, und jede Zeile fängt ganz links an – ohne Leerzeichen davor.

> [!mehr]- Was bedeutet „Feld (4|0)“ in den Rückmeldungen?
> Manche Rückmeldungen nennen Felder mit zwei Zahlen. Die erste Zahl zählt nach rechts, die zweite nach
> unten – beide beginnen bei 0 in der hinteren Ecke. Auswendig können musst du das nicht; es hilft nur,
> Kubis Position zu vergleichen.

> [!merke]
> Ein Programm ist eine Folge von Befehlen, eine **Sequenz**. Sie werden **nacheinander von oben nach
> unten** ausgeführt. Die **Reihenfolge** entscheidet über das Ergebnis.

> [!tipp] Für deinen Unterricht
> Eine eindeutige Handlungsanweisung aus einzelnen Schritten nennt man **Algorithmus**. Gut
> funktioniert ein Einstieg ohne Computer: Eine Person spielt den „Roboter“ und führt Anweisungen
> der Klasse wörtlich aus. Schnell wird klar, wie genau man formulieren muss.

Jetzt bist du dran: In den nächsten beiden Aufgaben bringst du Kubi auf das goldene Feld.
