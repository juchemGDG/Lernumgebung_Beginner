Geschafft! Du hast programmieren gelernt – ohne Vorkenntnisse und ohne Hardware. Du kannst jetzt

- Programme aus **Schleifen, Bedingungen, Variablen und Funktionen** zusammensetzen,
- eine **LED mit Schutzwiderstand** an ein Board anschließen und
- sie mit deinem Programm **schalten, blinken und im Wechsel leuchten** lassen.

> [!mehr]- Wo habe ich welchen Baustein benutzt?
> | Baustein | in Teil 1 | in Teil 2 |
> |---|---|---|
> | Befehle nacheinander | `kubi.gehe()` | `led.on()`, `sleep(1)` |
> | Schleife | `for i in range(4):` | `while True:` – Blinken ohne Ende |
> | Bedingung | `if kubi.vorne_frei():` | (am Board z. B. für Taster) |
> | Variable | `anzahl = anzahl + 1` | (am Board z. B. für Messwerte) |
> | Instanz | `kubi` (schon angelegt) | `rot = Pin(25, Pin.OUT)` |
> | Funktion | `def turm():` | `def blitz(led):`, `def ampel(…):` |

## Wie es in der Fortbildung weitergeht

Dort arbeitest du mit einem echten Board. Deine Programme aus diesem Kurs laufen darauf fast unverändert.
Neu dazu kommt,

- wie das Programm vom Computer auf das Board gelangt,
- wie du deine Schaltung auf einem echten Steckbrett aufbaust und
- wie Eingänge funktionieren: Taster und Sensoren.

> [!mehr]- Wie nehme ich meinen Lernstand mit?
> Sichere ihn unter [Lernstand](#/lernstand) als Datei und lies sie auf dem anderen Gerät wieder ein. Dort
> siehst du auch, wo dir eine Zusatzaufgabe empfohlen wird.

> [!tipp] Für deinen Unterricht
> Dieser Weg – erst die Bausteine an einer anschaulichen Figur, dann an echter Hardware – funktioniert auch
> mit Schülerinnen und Schülern: Die Würfelwelt kubix läuft in [[Thonny]] oder Koalino, BoardLab im Browser.
> So können alle üben, auch ohne eigenes Board. Beachte aber, dass viele aus dem Informatik-Unterricht schon
> Vorkenntnisse in Python mitbringen!
