Bisher wusstest du beim Programmieren genau, wie Kubis Welt aussieht. Oft ist das aber nicht so: Ein
Programm soll **selbst entscheiden**, was zu tun ist – je nachdem, was es gerade vorfindet. Dafür
gibt es **Bedingungen**.

## Kubi kann nachsehen

| Abfrage | Antwort |
|---|---|
| `kubi.vorne_frei()` | `True`, falls Kubi einen Schritt nach vorne gehen kann, sonst `False` |
| `kubi.hoehe_vorne()` | wie viele Blöcke auf dem Feld vor Kubi liegen |
| `kubi.hoehe_hier()` | wie viele Blöcke unter Kubi liegen |
| `kubi.material_vorne()` | woraus das Feld vor Kubi ist, z. B. `"wasser"` |

`True` und `False` (wahr und falsch) heißen **Wahrheitswerte**. Sie werden in Python großgeschrieben.

## if und else: falls – sonst

> [!programm]
> ```python
> for i in range(5):
>     if kubi.vorne_frei():
>         kubi.gehe()
>     else:
>         kubi.drehe_links()
> ```
> ![Kubi geht zwei Felder bis vor eine Mauer (Zeile 3), dreht sich dort nach links (Zeile 5) und geht zwei Felder weiter auf das goldene Feld (Zeile 3)](bilder/kubi-falls.png)

So liest man das: „**Falls** vorne frei ist, gehe einen Schritt. **Sonst** drehe dich nach links.“
In jedem Durchgang wird neu geprüft, und es wird immer **genau einer** der beiden Teile ausgeführt –
die Marken im Bild zeigen, welche Zeile. Den `else`-Teil darfst du auch
[[weglassen::Dann passiert eben nichts, falls die Bedingung nicht zutrifft.]].

## Vergleichen

| Zeichen | Bedeutung | Beispiel |
|---|---|---|
| `==` | ist gleich | `kubi.material_vorne() == "wasser"` |
| `!=` | ist ungleich | `kubi.hoehe_vorne() != 1` |
| `<` / `>` | kleiner / größer | `kubi.hoehe_vorne() > kubi.hoehe_hier()` |
| `<=` / `>=` | kleiner oder gleich / größer oder gleich | `kubi.hoehe_vorne() >= 3` |

Mit `not` drehst du eine Bedingung um: `not kubi.vorne_frei()` bedeutet „vorne ist **nicht** frei“.

> [!achtung] Zwei Gleichheitszeichen
> `==` **vergleicht**. Ein einzelnes `=` **legt einen Wert ab** (das kommt im Kapitel über Variablen).
> Verwechselt man sie, meldet Python einen Fehler.

> [!tipp] Für deinen Unterricht
> Bedingungen sind das Herz jeder Steuerung. Am Mikrocontroller heißt es später zum Beispiel:
> „Falls der Taster gedrückt ist, schalte die LED ein, sonst aus.“ Eine gute Übung ist, Alltagsregeln
> als „falls – dann – sonst“ zu formulieren.
