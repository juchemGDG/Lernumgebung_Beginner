Kubi kennt Befehle wie `gehe` oder `baue`. Mit **Funktionen** kannst du Kubi **eigene Befehle**
beibringen: Du gibst einer Folge von Befehlen einen Namen und rufst sie danach mit diesem Namen auf –
so oft du willst.

## Eine Funktion festlegen

```python
def turm():
    figur.baue("ziegel")
    figur.baue("ziegel")
    figur.baue("ziegel")
```

- `def` (von „define“, festlegen) leitet die Funktion ein.
- Dann folgen der **Name**, ein Paar runde **Klammern** und ein **Doppelpunkt**.
- Was die Funktion tun soll, steht **eingerückt** darunter – wie bei Schleifen und Bedingungen.

> [!achtung] Festlegen heißt noch nicht ausführen
> Der `def`-Block allein tut **nichts**. Er erklärt Python nur, was `turm` bedeutet. Erst ein
> **Aufruf** führt die Befehle aus.

## Eine Funktion aufrufen

```python
turm()
figur.gehe(2)
turm()
```

Der Aufruf ist der Name mit Klammern: `turm()`. Ohne Klammern passiert nichts. Hier baut Kubi zwei
Türme. Wichtig: Die Funktion muss **oberhalb** ihres ersten Aufrufs festgelegt sein, denn Python
liest das Programm von oben nach unten.

## Wozu Funktionen?

- **Übersicht:** `turm()` sagt sofort, was passiert. Lange Programme werden so lesbar wie eine
  Gliederung.
- **Weniger Wiederholung:** Die Befehle stehen nur einmal da. Willst du die Türme aus Stein statt
  aus Ziegel bauen, änderst du nur eine Stelle.
- **Bausteine kombinieren:** Funktionen lassen sich mit Schleifen und Bedingungen verbinden –
  `for i in range(4): turm()` baut vier Türme.

## Ausblick: Funktionen mit Angaben

Wie `figur.gehe(3)` können auch eigene Funktionen eine Angabe bekommen. Man nennt sie **Parameter**:

```python
def turm(hoehe):
    for i in range(hoehe):
        figur.baue("ziegel")

turm(2)
turm(5)
```

`hoehe` ist eine Variable, die beim Aufruf ihren Wert bekommt – einmal 2, einmal 5. Für die Aufgaben
in diesem Kurs brauchst du das noch nicht, aber du wirst es im Code anderer oft sehen.

> [!tipp] Für deinen Unterricht
> Funktionen schulen das Zerlegen eines Problems in Teilprobleme. Am Mikrocontroller sind sie
> überall: Eine Funktion `blinken()` lässt eine LED einmal an- und ausgehen, und fertige
> Bibliotheken für Sensoren bestehen im Kern aus vielen Funktionen.
