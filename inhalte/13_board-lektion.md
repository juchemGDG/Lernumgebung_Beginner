Ein **Mikrocontroller** ist ein kleiner Computer auf einem einzigen Chip – ohne Bildschirm und
Tastatur, dafür mit vielen Anschlüssen. Er steckt in Waschmaschinen, Fahrradlampen und Spielzeug.

![Eingänge, Mikrocontroller und Ausgänge](bilder/mikrocontroller.svg)

Über **Eingänge** erfährt das Programm etwas (ein Taster wird gedrückt), über **Ausgänge** bewirkt es
etwas (eine LED geht an).

## Zwei Boards zur Wahl

In der Fortbildung arbeitest du mit einem [[Board]]: dem **ESP32 DevKit** oder dem
**Raspberry Pi Pico 2 W**. Welches BoardLab zeigt, wählst du auf der [Startseite](#/) oder unter
[Lernstand](#/lernstand). Hast du einen **D1 R32**, wähle das ESP32 DevKit: Der D1 R32 sieht anders aus als
das Board im Simulator, die GPIO-Nummern im Programm sind aber dieselben.

Beide werden mit [[MicroPython]] programmiert. Alles aus Teil 1 – Schleifen, Bedingungen, Variablen,
Funktionen – gilt hier genauso.

> [!mehr]- Worin unterscheiden sich die beiden Boards?
> | | ESP32 DevKit | Raspberry Pi Pico 2 W |
> |---|---|---|
> | Chip | ESP32 | RP2350 |
> | Pins heißen auf dem Board | GPIO4, GPIO13 … | GP4, GP13 … |
> | im Programm | `Pin(4, Pin.OUT)` | `Pin(4, Pin.OUT)` |
> | eingebaute LED | an GPIO 2 | `Pin("LED", Pin.OUT)` |
>
> Welche Pin-Nummern es gibt, ist von Board zu Board verschieden. Der Kurs zeigt dir immer Pins, die dein
> gewähltes Board hat.

> [!tipp] Für deinen Unterricht
> Ein guter Einstieg: Sammelt Geräte aus dem Alltag und überlegt, was jeweils Eingang (Taster, Sensor) und
> was Ausgang (Lampe, Motor, Anzeige) ist. So wird das EVA-Prinzip (Eingabe – Verarbeitung – Ausgabe)
> greifbar, bevor das erste Board auf dem Tisch liegt.
