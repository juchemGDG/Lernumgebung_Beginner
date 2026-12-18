Bisher wusstest du beim Programmieren genau, wie Kubis Welt aussieht. Oft ist das aber nicht so:
Ein Programm soll **selbst entscheiden**, was zu tun ist – je nachdem, was es gerade vorfindet.
Dafür gibt es **Bedingungen**.

## Kubi kann nachsehen

Kubi kann Fragen über seine Umgebung beantworten. Die Antworten sind Werte, mit denen dein Programm
weiterarbeiten kann:

| Abfrage | Antwort |
|---|---|
| `kubi.vorne_frei()` | `True`, falls Kubi einen Schritt nach vorne gehen kann, sonst `False` |
| `kubi.hoehe_vorne()` | wie viele Blöcke auf dem Feld vor Kubi liegen |
| `kubi.hoehe_hier()` | wie viele Blöcke unter Kubi liegen |
| `kubi.material_vorne()` | woraus das Feld vor Kubi ist, z. B. `"wasser"` |

`True` und `False` (wahr und falsch) heißen **Wahrheitswerte**. Sie werden in Python großgeschrieben.

## if und else: falls – sonst

```python
if kubi.vorne_frei():
    kubi.gehe()
else:
    kubi.drehe_links()
```

So liest man das: „**Falls** vorne frei ist, gehe einen Schritt. **Sonst** drehe dich nach links.“
Es wird immer **genau einer** der beiden Teile ausgeführt. Wie bei der Schleife gehören ein
Doppelpunkt und die Einrückung dazu. Den `else`-Teil kannst du auch weglassen – dann passiert eben
nichts, falls die Bedingung nicht zutrifft.

## Vergleichen

Oft vergleicht eine Bedingung zwei Werte:

| Zeichen | Bedeutung | Beispiel |
|---|---|---|
| `==` | ist gleich | `kubi.material_vorne() == "wasser"` |
| `!=` | ist ungleich | `kubi.hoehe_vorne() != 1` |
| `<` / `>` | kleiner / größer | `kubi.hoehe_vorne() > kubi.hoehe_hier()` |
| `<=` / `>=` | kleiner oder gleich / größer oder gleich | `kubi.hoehe_vorne() >= 3` |

> [!achtung] Zwei Gleichheitszeichen
> `==` **vergleicht**. Ein einzelnes `=` **speichert** einen Wert (das kommt im nächsten Kapitel).
> Verwechselt man sie, meldet Python einen Fehler.

Mit `not` drehst du eine Bedingung um: `not kubi.vorne_frei()` bedeutet „vorne ist **nicht** frei“.

## while: wiederholen, solange …

Die `for`-Schleife passt, wenn du vorher weißt, wie oft etwas passieren soll. Weißt du das nicht,
nimmst du `while`:

```python
while kubi.vorne_frei():
    kubi.gehe()
kubi.sage("Hier geht es nicht weiter.")
```

„**Solange** vorne frei ist, gehe einen Schritt.“ Vor jedem Durchlauf wird die Bedingung neu geprüft.
Ist sie falsch, geht es nach der Schleife weiter.

> [!achtung] Endlosschleifen
> Wird die Bedingung nie falsch, läuft die Schleife für immer. Die Lernumgebung hält ein solches
> Programm nach einigen Sekunden an. Frage dich bei jeder `while`-Schleife: Was im Schleifenrumpf
> sorgt dafür, dass die Bedingung irgendwann falsch wird?

> [!tipp] Für deinen Unterricht
> Bedingungen sind das Herz jeder Steuerung. Am Mikrocontroller heißt es später zum Beispiel:
> „Falls der Taster gedrückt ist, schalte die LED ein, sonst aus.“ Eine gute Übung ist, Alltagsregeln
> als „falls – dann – sonst“ zu formulieren.
