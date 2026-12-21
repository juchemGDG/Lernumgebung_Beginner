Manchmal muss sich ein Programm etwas **merken**: wie viele Schritte Kubi schon gegangen ist oder
wie hoch ein Turm werden soll. Dafür gibt es **Variablen**.

## Ein Name für einen Wert

```python
anzahl = 3
kubi.gehe(anzahl)         # Kubi geht 3 Felder
kubi.sage(anzahl)         # Kubi sagt „3“
```

Die erste Zeile legt eine Variable mit dem Namen `anzahl` an und legt darin den Wert `3` ab. Stell
dir eine Variable wie ein **Etikett** vor, das an einem Wert klebt: Überall, wo du später `anzahl`
schreibst, setzt Python den abgelegten Wert ein.

> [!achtung] = heißt „ablegen“, nicht „ist gleich“
> In der Mathematik ist `x = 5` eine Aussage. In Python ist es ein **Befehl**: „Lege 5 unter dem
> Namen x ab.“ Gelesen wird von rechts nach links: erst der Wert, dann wohin er kommt.

Achte auf die Anführungszeichen: `print(anzahl)` gibt den **Wert** der Variable aus,
`print("anzahl")` gibt das **Wort** „anzahl“ aus.

## Hochzählen

Der Wert einer Variable kann sich ändern. `anzahl = anzahl + 1` sieht für Mathematiker seltsam aus.
Python liest es so: „Nimm den **jetzigen** Wert von `anzahl`, zähle 1 dazu und lege das Ergebnis
wieder unter `anzahl` ab.“ In einer Schleife ist das ein **Zähler**:

> [!programm]
> ```python
> schritte = 0
> while kubi.vorne_frei():
>     kubi.gehe()
>     schritte = schritte + 1
> kubi.sage(schritte)
> ```
> ![Kubi geht bis an den Rand der Welt. Die Marken zeigen den Wert von schritte nach jedem Schritt: 1, 2, 3, 4. Dann sagt Kubi „4“](bilder/kubi-zaehler.png)

Die Marken im Bild zeigen, welcher Wert nach jedem Schritt in `schritte` abgelegt ist. Statt
`schritte = schritte + 1` darfst du auch kurz `schritte += 1` schreiben.

## Regeln für Namen

Namen bestehen aus Buchstaben, Ziffern und `_`, beginnen **nicht** mit einer Ziffer und enthalten
**keine Leerzeichen**: `anzahl_stufen` statt `anzahl stufen`. Wähle
[[sprechende Namen::`hoehe` sagt mehr als `h` oder `x`. Und Achtung: Groß- und Kleinschreibung zählt – `Anzahl` und `anzahl` sind zwei verschiedene Variablen.]].

> [!mehr]- Welche Arten von Werten kann eine Variable enthalten?
> ```python
> schritte = 6            # eine ganze Zahl
> temperatur = 21.5       # eine Kommazahl – mit Punkt!
> material = "ziegel"     # ein Text – in Anführungszeichen
> frei = True             # ein Wahrheitswert
> ```

> [!tipp] Für deinen Unterricht
> Eine Tabelle, in der man Zeile für Zeile den Wert jeder Variable einträgt (eine sogenannte
> **Trace-Tabelle**), macht sichtbar, was im Programm passiert. Am Mikrocontroller werden in Variablen
> zum Beispiel Messwerte eines Sensors oder Zufallszahlen abgelegt.
