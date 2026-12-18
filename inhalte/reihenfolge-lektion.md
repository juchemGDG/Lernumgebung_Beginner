Ein Computer – und später auch dein Mikrocontroller – tut genau das, was im Programm steht.
Nicht mehr und nicht weniger. Ein **Programm** ist eine Liste von Befehlen, die **der Reihe nach von
oben nach unten** ausgeführt werden. Man nennt das auch eine **Sequenz**.

Das ist wie bei einem Kochrezept: Erst die Zwiebeln schneiden, dann anbraten. Vertauscht man die
Schritte, kommt etwas anderes heraus.

## Kubi, deine Figur

In Teil 1 steuerst du die Figur **Kubi** durch eine Würfelwelt. In deinem Programm schreibst du Kubi
klein: `kubi`. Ein Befehl für Kubi sieht so aus:

```python
kubi.gehe(3)
```

Lies das von links nach rechts:

- `kubi` – **wer** etwas tun soll: Kubi.
- `.` – der Punkt verbindet: „Kubi, mach Folgendes …“
- `gehe` – **was** Kubi tun soll.
- `(3)` – in den Klammern steht eine **Angabe**: wie weit. Auch ohne Angabe gehören die Klammern
  dazu: `kubi.gehe()` geht genau ein Feld.

## Die ersten Befehle

| Befehl | Wirkung |
|---|---|
| `kubi.gehe(3)` | 3 Felder nach vorne gehen |
| `kubi.drehe_links()` | sich um 90° nach links drehen |
| `kubi.drehe_rechts()` | sich um 90° nach rechts drehen |
| `kubi.sage("Hallo")` | eine Sprechblase zeigen |

„Links“ und „rechts“ sind immer **aus Kubis Sicht** gemeint – so, als würdest du selbst in Kubis
Haut stecken und in seine Blickrichtung schauen. Achte also darauf, wohin Kubis Nase zeigt.

## Ein ganzes Programm

```python
kubi.gehe(2)
kubi.drehe_rechts()
kubi.gehe(1)
kubi.sage("Angekommen!")
```

Kubi geht zwei Felder, dreht sich nach rechts, geht ein Feld und sagt dann „Angekommen!“. Jede
Zeile ist ein Befehl, und jede Zeile fängt ganz links an – ohne Leerzeichen davor.

> [!info] Felder und Koordinaten
> Manche Rückmeldungen nennen Felder mit zwei Zahlen, zum Beispiel „Feld (4|0)“. Die erste Zahl zählt
> nach rechts unten, die zweite nach links unten – beide beginnen bei 0 in der hinteren Ecke. Du
> brauchst das nicht auswendig zu können; es hilft nur, Kubis Position zu vergleichen.

> [!merke]
> Ein Programm ist eine Folge von Befehlen. Sie werden **nacheinander von oben nach unten**
> ausgeführt. Die **Reihenfolge** entscheidet über das Ergebnis.

> [!tipp] Für deinen Unterricht
> Eine eindeutige Handlungsanweisung aus einzelnen Schritten nennt man **Algorithmus**. Gut
> funktioniert ein Einstieg ohne Computer: Eine Person spielt den „Roboter“ und führt Anweisungen
> der Klasse wörtlich aus. Schnell wird klar, wie genau man formulieren muss.

Jetzt bist du dran: In den nächsten beiden Aufgaben bringst du Kubi auf das goldene Feld.
