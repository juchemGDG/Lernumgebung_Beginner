Beim Lauflicht wird eine LED nach der anderen geschaltet. Bei der Ampel gibt es **Phasen**, in denen
bestimmte LEDs **gleichzeitig** an sind.

## Eine Phase in einer Zeile

> [!programm]
> ```python
> def ampel(r, g, gr, dauer):
>     rot.value(r)
>     gelb.value(g)
>     gruen.value(gr)
>     sleep(dauer)
>
> ampel(1, 0, 0, 2)
> ```
> ![Der Aufruf ampel(1, 0, 0, 2): r = 1 schaltet Rot an, g = 0 und gr = 0 lassen Gelb und Grün aus. Danach wartet das Programm 2 Sekunden.](bilder/ampel-phase.svg)

So liest man das: „Schalte Rot auf `r`, Gelb auf `g`, Grün auf `gr` und warte `dauer` Sekunden.“
Zeile 7 setzt die Werte ein: nur Rot, 2 Sekunden.

- `value(1)` schaltet ein, `value(0)` schaltet aus. So stehen die Zustände der drei LEDs als Zahlen im
  Aufruf.
- Dank der vier [[Parameter]] wird jede Phase der Ampel **ein** Aufruf von `ampel(…)`.

> [!mehr]- Ausblick: Wie geht das mit vielen LEDs?
> Bei vielen LEDs schreibt man sie in eine **Liste** und geht sie mit einer Schleife durch. Das ist
> ein ganzes Lauflicht:
>
> ```python
> for licht in [rot, gelb, gruen]:
>     licht.on()
>     sleep(0.3)
>     licht.off()
> ```
>
> `licht` ist ein neuer Name: In jedem Durchgang steht er für ein anderes Objekt aus der Liste – erst
> `rot`, dann `gelb`, dann `gruen`. Das ist ein schöner nächster Schritt, für die Aufgaben aber nicht nötig.

> [!tipp] Für deinen Unterricht
> Lass die Ampelphasen zuerst als Tabelle aufschreiben (Phase, Rot, Gelb, Grün, Dauer). Sie lässt sich fast
> Zeile für Zeile in Aufrufe von `ampel(…)` übersetzen. Einfacher für den Einstieg: je Phase eine eigene
> Funktion ohne Parameter, `phase1()` bis `phase4()`. Das Programm wird länger, ist aber leichter zu lesen.
