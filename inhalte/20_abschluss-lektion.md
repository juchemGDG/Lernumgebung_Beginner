Geschafft! Du hast in diesem Kurs programmieren gelernt – ohne Vorkenntnisse und ohne Hardware.

## Was du jetzt kannst

| Baustein | in Teil 1 | in Teil 2 |
|---|---|---|
| Befehle nacheinander | `kubi.gehe()` | `led.on()`, `sleep(1)` |
| Schleife | `for i in range(4):` | `while True:` – Blinken ohne Ende |
| Bedingung | `if kubi.vorne_frei():` | (am Board z. B. für Taster) |
| Variable | `schritte = 0` | (am Board z. B. für Messwerte) |
| Instanz | `kubi` (schon angelegt) | `rot = Pin(25, Pin.OUT)` |
| Funktion | `def turm():` | `def blitz(led):`, `def ampel(…):` |

Dazu kommt das Handwerkszeug für Schaltungen: geschlossener Stromkreis, LED mit Anode und Kathode,
Schutzwiderstand, GPIO-Pins und das Steckbrett.

## Wie es in der Fortbildung weitergeht

In der Präsenzfortbildung arbeitest du mit einem echten Board – einem ESP32 oder einem Raspberry Pi
Pico 2 W. Dort lernst du,

- wie das Programm vom Computer auf das Board kommt,
- wie du deine Schaltung auf einem echten Steckbrett aufbaust und
- wie Eingänge funktionieren: Taster, Sensoren und Bedingungen, die darauf reagieren.

Deine Programme aus diesem Kurs laufen dort
[[fast unverändert::Hat dein Board einen Anschluss nicht, nimm einen anderen und passe die Nummer in `Pin(…)` an.]].

> [!merke] Deinen Lernstand mitnehmen
> Willst du auf einem anderen Gerät weitermachen, sichere deinen Lernstand unter
> [Lernstand](#/lernstand) als Datei. Dort siehst du auch, wo eine Zusatzaufgabe empfohlen wird.

> [!tipp] Für deinen Unterricht
> Der Weg dieses Kurses – erst die Grundbausteine an einer anschaulichen Figur, dann dieselben Bausteine
> an echter Hardware – funktioniert auch mit Schülerinnen und Schülern. Die Würfelwelt kubix kannst du
> im Unterricht mit [[Thonny]] oder Koalino einsetzen, BoardLab läuft im Browser. So können alle üben, auch wenn nicht
> für jede und jeden ein Board da ist.
> Beachte aber, dass viele Schülerinnen und Schüler bereits Vorkenntnisse im Python-Programmieren aus dem Informatik-Unterricht mitbringen!
