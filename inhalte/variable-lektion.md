Manchmal muss sich ein Programm etwas **merken**: wie viele Schritte Kubi schon gegangen ist, wie
hoch ein Turm werden soll oder welcher Messwert gerade anliegt. Dafür gibt es **Variablen**.

## Ein Name für einen Wert

```python
anzahl = 0
```

Diese Zeile legt eine Variable mit dem Namen `anzahl` an und speichert darin den Wert `0`. Du kannst
dir eine Variable wie ein **Etikett** vorstellen, das an einem Wert klebt. Überall, wo du später
`anzahl` schreibst, setzt Python den gespeicherten Wert ein:

```python
anzahl = 3
figur.gehe(anzahl)         # Kubi geht 3 Felder
figur.sage(anzahl)         # Kubi sagt „3“
```

> [!achtung] = heißt „speichere“, nicht „ist gleich“
> In der Mathematik ist `x = 5` eine Aussage. In Python ist es ein **Befehl**: „Speichere 5 unter dem
> Namen x.“ Gelesen wird von rechts nach links: erst der Wert, dann wohin er kommt.

## Hochzählen

Das Besondere an Variablen: Ihr Wert kann sich ändern. Diese Zeile sieht für Mathematiker seltsam aus:

```python
anzahl = anzahl + 1
```

Python liest sie so: „Nimm den **jetzigen** Wert von `anzahl`, zähle 1 dazu und speichere das
Ergebnis wieder unter `anzahl`.“ Aus 0 wird 1, aus 1 wird 2 und so weiter. In einer Schleife ist das
ein **Zähler**:

```python
schritte = 0
while figur.vorne_frei():
    figur.gehe()
    schritte = schritte + 1
figur.sage(schritte)
```

Statt `schritte = schritte + 1` darfst du auch kurz `schritte += 1` schreiben.

## Regeln für Namen

- Namen bestehen aus Buchstaben, Ziffern und `_` und beginnen **nicht** mit einer Ziffer.
- Keine Leerzeichen: `anzahl_stufen` statt `anzahl stufen`.
- Groß- und Kleinschreibung zählt: `Anzahl` und `anzahl` sind zwei verschiedene Variablen.
- Wähle **sprechende Namen**: `hoehe` sagt mehr als `h` oder `x`.

## Zahlen, Texte, Wahrheitswerte

Variablen können verschiedene Arten von Werten speichern:

```python
schritte = 6            # eine ganze Zahl
temperatur = 21.5       # eine Kommazahl – mit Punkt!
material = "ziegel"     # ein Text – in Anführungszeichen
frei = True             # ein Wahrheitswert
```

Achte auf die Anführungszeichen: `print(anzahl)` gibt den **Wert** der Variable aus,
`print("anzahl")` gibt das **Wort** „anzahl“ aus.

> [!tipp] Für deinen Unterricht
> Eine Tabelle, in der man Zeile für Zeile den Wert jeder Variable einträgt (eine sogenannte
> **Trace-Tabelle**), macht sichtbar, was im Programm passiert. Am Mikrocontroller speichern Variablen
> zum Beispiel Messwerte eines Sensors oder den Pin, an dem eine LED hängt.
