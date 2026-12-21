Für die Treppe in der nächsten Aufgabe brauchst du zwei neue Ideen: Die Schleife **zählt mit**, und
Schleifen lassen sich **ineinander** setzen.

## Die Zählvariable

Das [[`i`::Den Namen darfst du frei wählen – `stufe` ist oft verständlicher als `i`.]] in
`for i in range(4)` ist eine **Zählvariable**. Sie zählt mit, im wievielten Durchgang die Schleife
gerade ist – und zwar, wie in der Informatik üblich, **ab 0**:

```python
for i in range(4):
    print(i)        # gibt 0, 1, 2, 3 aus
```

Willst du von einer anderen Zahl an zählen, gibst du Anfang und Ende an. Das Ende ist dabei **nicht**
mehr dabei:

```python
for stufe in range(1, 4):
    print(stufe)    # gibt 1, 2, 3 aus
```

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

Die innere Schleife (Zeilen 3 und 4) baut einen Stein und steigt darauf – dreimal. Die äußere Schleife
wiederholt das Ganze zweimal, mit einer Drehung dazwischen: 2 × 3 = 6 Steine. Die Marken im Bild
zählen die Durchgänge der äußeren Schleife.

Was zur inneren Schleife gehört, steht [[eine Stufe weiter eingerückt::also 8 Leerzeichen oder zweimal die Tab-Taste]].
Die innere Schleife darf sogar die Zählvariable der äußeren benutzen –
[[zum Beispiel als Anzahl::Außen `for j in range(1, 4):`, innen `for i in range(j):` – dann läuft die innere Schleife im ersten Durchgang einmal, im zweiten zweimal, im dritten dreimal.]].

> [!tipp] Für deinen Unterricht
> Dass Python ab 0 zählt und das Ende von `range` nicht mitzählt, überrascht viele Lernende. Lass vor
> dem Ausführen aufschreiben, welche Zahlen `range(1, 4)` liefert, und dann mit `print` überprüfen.
> Verschachtelte Schleifen lassen sich gut mit Alltagsbeispielen verbinden: Reihen und Plätze im Kino
> oder Stunden und Minuten einer Uhr.
