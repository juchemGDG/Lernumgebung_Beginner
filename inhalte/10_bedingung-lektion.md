Ein Programm soll oft **selbst entscheiden**, was zu tun ist – je nachdem, was Kubi gerade vorfindet.
Bedingungen wie `kubi.vorne_frei()` kennst du schon von `while`. Jetzt kommen sie hinter `if`.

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
In jedem Durchgang wird neu geprüft – die Marken im Bild zeigen, welche Zeile Kubi jeweils ausführt.

- `if` sieht nur **einmal** nach. Soll Kubi immer wieder nachsehen, steht es in einer Schleife – wie hier.
- Ausgeführt wird **genau einer** der beiden Teile. Den `else`-Teil darfst du auch
  [[weglassen::Dann passiert nichts, falls die Bedingung nicht zutrifft.]].
- `if` und `else` enden mit **Doppelpunkt**, darunter wird **eingerückt** – wie bei der Schleife.

> [!achtung] Vergleichen mit zwei Gleichheitszeichen
> `kubi.material_vorne() == "wasser"` **vergleicht**: Ist vor Kubi Wasser? Ein einzelnes `=` legt
> dagegen einen Wert ab (das kommt bei den Variablen). Verwechselt man sie, meldet Python einen Fehler.

> [!mehr]- Was kann Kubi noch nachsehen, und wie vergleiche ich Zahlen?
> | Abfrage | Antwort |
> |---|---|
> | `kubi.hoehe_vorne()` | wie hoch das Feld vor Kubi ist |
> | `kubi.hoehe_hier()` | wie hoch das Feld unter Kubi ist |
> | `kubi.material_vorne()` | woraus das Feld vor Kubi ist, z. B. `"wasser"` |
>
> Bei der Höhe zählt der Boden mit: Leeres Gras hat die Höhe 1, ein Stein darauf die Höhe 2.
>
> | Zeichen | Bedeutung | Beispiel |
> |---|---|---|
> | `==` / `!=` | gleich / ungleich | `kubi.hoehe_vorne() != 1` |
> | `<` / `>` | kleiner / größer | `kubi.hoehe_vorne() > kubi.hoehe_hier()` |
> | `<=` / `>=` | kleiner oder gleich / größer oder gleich | `kubi.hoehe_vorne() >= 3` |

> [!mehr]- Wie sieht das als Programmablaufplan aus?
> Die Entscheidung steht in einer **Raute** mit den Ausgängen Ja und Nein. Die beiden Wege treffen sich danach
> im kleinen Kreis. So sieht das Programm oben aus:
>
> ![Programmablaufplan: Start, Schleife „Wiederhole 5-mal“, Raute „vorne frei?“, bei Ja „gehe einen Schritt“, bei Nein „drehe nach links“, beide Wege treffen sich im Kreis, Schleifenende, Stop](bilder/pap-falls.svg)

> [!tipp] Für deinen Unterricht
> Bedingungen sind das Herz jeder Steuerung. Am Mikrocontroller heißt es später zum Beispiel:
> „Falls der Taster gedrückt ist, schalte die LED ein, sonst aus.“ Eine gute Übung ist, Alltagsregeln
> als „falls – dann – sonst“ zu formulieren.
