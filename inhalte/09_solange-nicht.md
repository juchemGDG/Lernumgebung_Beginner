Manchmal soll Kubi etwas tun, solange etwas **nicht** stimmt – zum Beispiel, solange der Weg **nicht** frei
ist. Dafür schreibst du `not` vor die Abfrage.

## not dreht die Antwort um

> [!programm]
> ```python
> while not kubi.vorne_frei():
>     kubi.drehe_links()
> kubi.gehe(2)
> ```
> ![Kubi steht in einer Ecke zwischen zwei Mauern, dreht sich zweimal nach links – die Marken 1 und 2 zählen die Durchgänge – und geht dann zwei Felder in die freie Richtung](bilder/kubi-solange-nicht.png)

So liest man das: „**Solange** vorne **nicht** frei ist, drehe dich nach links. Danach gehe zwei Felder.“

| Kubi sieht nach | Vorne frei? | Mit `not` davor | Was passiert? |
|---|---|---|---|
| 1. Mal | `False` | `True` | nach links drehen |
| 2. Mal | `False` | `True` | nach links drehen |
| 3. Mal | `True` | `False` | Schleife zu Ende, weiter mit Zeile 3 |

Ist der Weg schon am Anfang frei, dreht sich Kubi **kein einziges Mal**.

> [!merke] Welche Schleife brauche ich?
> - `while kubi.vorne_frei():` – etwas tun, **bis ein Hindernis** kommt.
> - `while not kubi.vorne_frei():` – etwas tun, **bis der Weg frei** ist.

> [!mehr]- Wie sieht das als Ablaufplan aus?
> Im Plan steht die Bedingung in Worten: „vorne nicht frei“. Aus dem „nicht“ wird im Programm `not`.
>
> ![Programmablaufplan: Start, Schleife „Solange vorne nicht frei“ (drehe nach links), dann gehe 2 Schritte, Stop.](bilder/pap-solange-nicht.svg)

> [!tipp] Für deinen Unterricht
> Im Alltag sagen wir „bis“, Python kennt nur „solange“. Lass Sätze umformen: Aus „Suche, **bis** du den
> Schlüssel findest“ wird „Suche, **solange** du den Schlüssel **nicht** gefunden hast“.
