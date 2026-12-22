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
> | Variable | `schritte = 0` | (am Board z. B. für Messwerte) |
> | Instanz | `kubi` (schon angelegt) | `rot = Pin(25, Pin.OUT)` |
> | Funktion | `def turm():` | `def blitz(led):`, `def ampel(…):` |

## Wie es in der Fortbildung weitergeht

Dort arbeitest du mit einem echten Board. Deine Programme aus diesem Kurs laufen darauf
[[fast unverändert::Hat dein Board einen Anschluss nicht, nimm einen anderen und passe die Nummer in `Pin(…)` an.]].
Neu dazu kommen:

- Programme planen: erst eine Story, dann ein Programmablaufplan (PAP), dann der Code,
- Koalino und das echte Board mit Steckbrett,
- farbige LEDs (NeoPixel), Listen und Töne,
- Zufall und Bedingungen mit `elif`,
- Taster und ein Display,
- zum Schluss dein eigenes Projekt.

> [!info] So bereitest du dich zu Hause vor
> - Installiere **Koalino** (oder [[Thonny]]) auf deinem Laptop. Unter Windows brauchst du je nach Board
>   zusätzlich einen USB-Treiber (CP210x oder CH340).
> - Bring ein USB-**Daten**kabel mit. Ein reines Ladekabel überträgt keine Programme.
>
> Die Anleitung steht auf [py.nitbw.de in Kapitel 5](https://py.nitbw.de/kapitel/05-programmcode-in-python.html).
> Manche Schulnetze sperren den Download – lade die Programme dann zu Hause.

> [!mehr]- Wie nehme ich meinen Lernstand mit?
> Sichere ihn unter [Lernstand](#/lernstand) als Datei und lies sie auf dem anderen Gerät wieder ein. Dort
> siehst du auch, wo dir noch Übung empfohlen wird.

> [!tipp] Für deinen Unterricht
> Dieser Weg – erst die Bausteine an einer anschaulichen Figur, dann an echter Hardware – funktioniert auch
> mit Schülerinnen und Schülern: Die Würfelwelt kubix läuft in Thonny oder Koalino, BoardLab im Browser.
> So können alle üben, auch ohne eigenes Board. Beachte aber, dass viele aus dem Informatik-Unterricht schon
> Vorkenntnisse in Python mitbringen!
