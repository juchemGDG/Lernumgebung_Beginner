Beim Lauflicht wird eine LED nach der anderen geschaltet. Bei der Ampel ist es umgekehrt: Es gibt
**Phasen**, in denen bestimmte LEDs **gleichzeitig** an sind.

## Eine Phase in einer Zeile

Eine Funktion mit mehreren [[Parameter|Parametern]] beschreibt eine Phase in einer Zeile:

```python
def ampel(r, g, gr, dauer):
    rot.value(r)
    gelb.value(g)
    gruen.value(gr)
    sleep(dauer)

ampel(1, 0, 0, 2)     # nur Rot, 2 Sekunden
```

`value(1)` schaltet ein, `value(0)` schaltet aus. So stehen die Zustände aller drei LEDs als Zahlen im
Aufruf – und jede Phase der Ampel wird ein Aufruf von `ampel(…)`.

> [!mehr]- Ausblick: Wie geht das mit vielen LEDs?
> Bei vielen LEDs schreibt man sie in eine **Liste** und geht sie mit einer Schleife durch:
> `for led in [rot, gelb, gruen]:` – dann ist `led` nacheinander jede der drei LEDs. Das ist ein
> schöner nächster Schritt, für die Aufgaben aber nicht nötig.

> [!tipp] Für deinen Unterricht
> Lass die Ampelphasen zuerst als Tabelle (Phase, Rot, Gelb, Grün, Dauer) aufschreiben, bevor
> programmiert wird. Die Tabelle lässt sich fast Zeile für Zeile in Aufrufe von `ampel(…)` übersetzen.
> Das ist eine gute Übung im Zerlegen eines Problems.
