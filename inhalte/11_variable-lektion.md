Manchmal muss sich ein Programm etwas **merken** – zum Beispiel, wie viele Schritte Kubi schon gegangen
ist. Dafür gibt es
[[**Variablen**::Stell dir eine Variable wie einen Behälter mit Namensschild vor: Python legt einen Wert darin ab. Überall, wo du den Namen schreibst, setzt Python den Wert ein.]].

## Ein Name für einen Wert

> [!programm]
> ```python
> schritte = 0
> while kubi.vorne_frei():
>     kubi.gehe()
>     schritte = schritte + 1
> kubi.sage(schritte)
> ```
> ![Kubi geht bis an den Rand der Welt. Die Marken zeigen den Wert von schritte nach jedem Schritt: 1, 2, 3, 4. Dann sagt Kubi „4“](bilder/kubi-zaehler.png)

So liest man das: „Lege 0 unter dem Namen `schritte` ab. Solange vorne frei ist: gehe einen Schritt
und zähle 1 dazu. Sage am Ende, wie viele es waren.“ Die Marken im Bild zeigen den Wert von `schritte`
nach jedem Schritt.

- Zeile 4 [[**zählt hoch**::Kurz geht auch `schritte += 1`.]]: Python nimmt den jetzigen Wert, zählt 1
  dazu und ordnet das Ergebnis wieder `schritte` zu. Aus 0 wird 1, aus 1 wird 2 …
- `kubi.sage(schritte)` sagt den **Wert**, `kubi.sage("schritte")` das **Wort** „schritte“.
- Namen bestehen aus Buchstaben, Ziffern und `_`, beginnen **nicht** mit einer Ziffer und haben
  [[keine Leerzeichen::`anzahl_stufen` statt `anzahl stufen`. Auch Groß- und Kleinschreibung zählt: `Anzahl` und `anzahl` sind zwei verschiedene Variablen.]].

> [!achtung] = heißt nicht „ist gleich“
> `x = 5` ist in Python ein **Befehl**: Der Variable links wird der Wert zugeordnet, der rechts steht –
> Python legt 5 unter dem Namen `x` ab. In der Fortbildung und in vielen Büchern heißt das: Der Wert 5
> wird `x` **zugewiesen**. Ob zwei Werte gleich sind, prüfst du mit `==`.

> [!mehr]- Welche Arten von Werten kann eine Variable enthalten?
> ```python
> schritte = 6            # eine ganze Zahl
> temperatur = 21.5       # eine Kommazahl – mit Punkt!
> material = "ziegel"     # ein Text – in Anführungszeichen
> frei = True             # ein Wahrheitswert
> ```

> [!mehr]- Wie sieht das Zählen als Ablaufplan aus?
> Der Plan sagt in Worten, was mit der Variable passiert. Aus „erhöhe schritte um 1“ wird im Programm
> `schritte = schritte + 1`.
>
> ![Programmablaufplan: Start, lege 0 in schritte ab, dann Schleife „Solange vorne frei“ (gehe einen Schritt, dann erhöhe schritte um 1), dann sage den Wert von schritte, Stop.](bilder/pap-variable-lektion.svg)

> [!tipp] Für deinen Unterricht
> Eine Tabelle, in der man Zeile für Zeile den Wert jeder Variable einträgt (eine sogenannte
> **Trace-Tabelle**), macht sichtbar, was im Programm passiert. Am Mikrocontroller werden in Variablen
> zum Beispiel Messwerte eines Sensors oder Zufallszahlen abgelegt.
