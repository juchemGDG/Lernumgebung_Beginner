Deine Treppe besteht aus drei fast gleichen Teilen: Turm bauen, hinaufsteigen. Nur die Höhe ändert sich: 1, 2, 3.
Mit zwei neuen Ideen schreibst du das viel kürzer.

## Die Schleife zählt mit

```python
for hoehe in range(1, 4):
    print(hoehe)    # gibt 1, 2, 3 aus
```

`print` schreibt etwas in das Feld **Ausgabe** unter dem Editor. `hoehe` ist eine **Zählvariable**: Sie hat in
jedem Durchgang den nächsten Wert. Den Namen wählst du selbst – oft heißt sie einfach `i`. Zwei Dinge
überraschen am Anfang:

- `range(1, 4)` hört **vor** der 4 auf – das Ende ist nicht mehr dabei.
- Ohne Anfang zählt Python **ab 0**: `range(4)` liefert 0, 1, 2, 3 – also vier Durchgänge.

## Eine Schleife in der Schleife

> [!programm]
> ```python
> for hoehe in range(1, 4):
>     for i in range(hoehe):
>         kubi.baue("holz")
>     kubi.drehe_rechts()
> ```
> ![Kubi steht in der Mitte, rundherum stehen drei Türme aus Holz. Die Marken 1, 2 und 3 zeigen den Wert von hoehe – so viele Blöcke hat der Turm](bilder/kubi-tuerme.png)

Die innere Schleife (Zeilen 2 und 3) baut **einen Turm**. Wie hoch er wird, bestimmt `hoehe`:

| Durchgang | `hoehe` | Zeilen 2 und 3 | Zeile 4 |
|---|---|---|---|
| 1. | 1 | 1 Block bauen | drehen |
| 2. | 2 | 2 Blöcke bauen | drehen |
| 3. | 3 | 3 Blöcke bauen | drehen |

- Die innere Schleife läuft bei **jedem** Durchgang der äußeren ganz durch.
- Was zur inneren Schleife gehört, ist
  [[eine Stufe weiter eingerückt::also 8 Leerzeichen oder zweimal die Tab-Taste]].

> [!mehr]- Und wenn innen eine feste Zahl steht?
> Dann passiert in jedem Durchgang gleich viel. Hier baut Kubi zweimal drei Steine, also 2 × 3 = 6, und
> steigt dabei jedes Mal darauf:
>
> > [!programm]
> > ```python
> > for seite in range(2):
> >     for i in range(3):
> >         kubi.baue("stein")
> >         kubi.gehe()
> >     kubi.drehe_links()
> > ```
> > ![Kubi baut einen Weg aus Steinen um die Ecke: dreimal bauen und daraufsteigen, links drehen, noch einmal dreimal. Die Marken 1 und 2 zählen die Durchgänge der äußeren Schleife](bilder/kubi-verschachtelt.png)

> [!mehr]- Wie sieht die Schleife in der Schleife als Ablaufplan aus?
> Die innere Schleife steckt mit Anfang **und** Ende in der äußeren. Erst wenn sie fertig ist, dreht sich Kubi.
>
> ![Programmablaufplan: Start, Schleife „Wiederhole für hoehe = 1, 2, 3“ (Schleife „Wiederhole so oft, wie hoehe angibt“ (baue einen Holzblock), dann drehe nach rechts), Stop.](bilder/pap-schleife-zaehlen.svg)

> [!tipp] Für deinen Unterricht
> Lass zu verschachtelten Schleifen eine Tabelle wie oben ausfüllen, **bevor** das Programm läuft: Welchen
> Wert hat die Zählvariable, was passiert in diesem Durchgang? Alltagsbeispiele helfen auch: Reihen und
> Plätze im Kino oder Stunden und Minuten einer Uhr.
