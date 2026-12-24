Beim Lauflicht wird eine LED nach der anderen geschaltet. Bei einer Ampel gibt es **Phasen**, in denen
bestimmte LEDs zur gleichen Zeit an oder aus sind. Am einfachsten zeigt das eine Fußgängerampel mit Rot
und Grün.

## Eine Phase in einer Zeile

> [!programm]
> ```python
> def fussampel(r, gr, dauer):
>     rot.value(r)
>     gruen.value(gr)
>     sleep(dauer)
>
> fussampel(1, 0, 3)
> fussampel(0, 1, 2)
> ```
> ![Der Aufruf fussampel(0, 1, 2) aus Zeile 7: r = 0 lässt Rot aus, gr = 1 schaltet Grün an. Danach wartet das Programm 2 Sekunden.](bilder/fussampel-phase.svg)

So liest man das: „Schalte Rot auf `r` und Grün auf `gr` und warte `dauer` Sekunden.“ Zeile 6 setzt
die Werte ein: Rot, 3 Sekunden. Zeile 7: Grün, 2 Sekunden – das zeigt das Bild.

- `value(1)` schaltet ein, `value(0)` schaltet aus. So stehen die Zustände der beiden LEDs als Zahlen im
  Aufruf.
- Dank der drei [[Parameter]] wird jede Phase **ein** Aufruf von `fussampel(…)`.
- Die Auto-Ampel in der nächsten Aufgabe hat drei Lichter. Überlege, was sich an der Funktion ändert.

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

> [!mehr]- Wie sieht das als Ablaufplan aus?
> Bei jedem Aufruf steht in Worten, welche LED leuchtet und wie lange. Im Programm werden daraus die Zahlen in den
> Klammern.
>
> ![Programmablaufplan: Start, fussampel: rot, 3 s, dann fussampel: gruen, 2 s, Stop.](bilder/pap-mehrere-ampel.svg)
> ![Programmablaufplan: fussampel (r, gr, dauer), LEDs schalten: rot auf r, gruen auf gr, dann warte dauer Sekunden, zurück.](bilder/pap-mehrere-ampel-fussampel.svg)

> [!tipp] Für deinen Unterricht
> Lass die Ampelphasen zuerst als Tabelle aufschreiben (Phase, Rot, Gelb, Grün, Dauer). Sie lässt sich fast
> Zeile für Zeile in Funktionsaufrufe übersetzen. Einfacher für den Einstieg: je Phase eine eigene
> Funktion ohne Parameter, `phase1()` bis `phase4()`. Das Programm wird länger, ist aber leichter zu lesen.
