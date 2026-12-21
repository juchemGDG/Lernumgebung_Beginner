Für die Treppe in der nächsten Aufgabe brauchst du zwei neue Ideen: Die Schleife **zählt mit**, und
Schleifen lassen sich **ineinander** setzen.

## Die Zählvariable

Das `i` in `for i in range(4)` ist eine **Zählvariable**. Sie zählt mit, im wievielten Durchlauf die
Schleife gerade ist – und zwar, wie in der Informatik üblich, **ab 0**:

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

Den Namen der Zählvariable darfst du frei wählen – `stufe` ist oft verständlicher als `i`.

## Schleifen in Schleifen

Im Schleifenrumpf darf wieder eine Schleife stehen. Die innere Schleife läuft dann bei **jedem**
Durchlauf der äußeren komplett durch:

```python
for reihe in range(2):
    for i in range(3):
        kubi.baue("stein")
```

Hier wird 2 × 3 = 6-mal gebaut. Die zweite Einrückungsstufe (8 Leerzeichen) zeigt, was zur inneren
Schleife gehört.

> [!mehr]- Kann die innere Schleife von der äußeren abhängen?
> Ja – die Zählvariable der äußeren Schleife lässt sich in der inneren verwenden, zum Beispiel in
> `range(…)`:
> ```python
> for j in range(1, 4):
>     for i in range(j):
>         kubi.baue("stein")
> ```
> Beim ersten Durchlauf der äußeren Schleife ist `j` gleich 1, die innere Schleife baut einen Stein;
> beim zweiten Durchlauf zwei Steine, beim dritten drei.

> [!tipp] Für deinen Unterricht
> Dass Python ab 0 zählt und das Ende von `range` nicht mitzählt, überrascht viele Lernende. Lass vor
> dem Ausführen aufschreiben, welche Zahlen `range(1, 4)` liefert, und dann mit `print` überprüfen.
> Verschachtelte Schleifen lassen sich gut mit Alltagsbeispielen verbinden: Reihen und Plätze im Kino
> oder Stunden und Minuten einer Uhr.
