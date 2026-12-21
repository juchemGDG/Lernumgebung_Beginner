Für die Treppe in der nächsten Aufgabe brauchst du zwei neue Ideen: Die Schleife **zählt mit**, und
Schleifen lassen sich **ineinander** setzen.

## Die Zählvariable

```python
for stufe in range(1, 4):
    print(stufe)    # gibt 1, 2, 3 aus
```

`stufe` ist eine **Zählvariable**: Sie zählt die Durchgänge mit. Den Namen wählst du selbst – oft
heißt sie einfach `i`. Zwei Dinge überraschen am Anfang:

- `range(1, 4)` hört **vor** der 4 auf – das Ende ist nicht mehr dabei.
- Ohne Anfang zählt Python **ab 0**: `range(4)` liefert 0, 1, 2, 3.

## Schleifen in Schleifen

> [!programm]
> ```python
> for seite in range(2):
>     for i in range(3):
>         kubi.baue("stein")
>         kubi.gehe()
>     kubi.drehe_links()
> ```
> ![Kubi baut einen Weg aus Steinen um die Ecke: dreimal bauen und daraufsteigen, links drehen, noch einmal dreimal. Die Marken 1 und 2 zählen die Durchgänge der äußeren Schleife](bilder/kubi-verschachtelt.png)

So liest man das: „**Zweimal:** baue dreimal einen Stein und steige darauf, dann drehe dich nach
links.“ Die innere Schleife läuft bei **jedem** Durchgang der äußeren ganz durch: 2 × 3 = 6 Steine. Die
Marken im Bild zählen die Durchgänge der äußeren Schleife.

- Was zur inneren Schleife gehört, ist
  [[eine Stufe weiter eingerückt::also 8 Leerzeichen oder zweimal die Tab-Taste]].
- Die innere Schleife darf die Zählvariable der äußeren benutzen –
  [[zum Beispiel als Anzahl::Außen `for j in range(1, 4):`, innen `for i in range(j):` – dann läuft die innere Schleife im ersten Durchgang einmal, im zweiten zweimal, im dritten dreimal.]].

> [!tipp] Für deinen Unterricht
> Dass Python ab 0 zählt und das Ende von `range` nicht mitzählt, überrascht viele Lernende. Lass vor
> dem Ausführen aufschreiben, welche Zahlen `range(1, 4)` liefert, und dann mit `print` überprüfen.
> Verschachtelte Schleifen lassen sich gut mit Alltagsbeispielen verbinden: Reihen und Plätze im Kino
> oder Stunden und Minuten einer Uhr.
