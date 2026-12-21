Ein **Mikrocontroller** ist ein kleiner Computer auf einem einzigen Chip – ohne Bildschirm und
Tastatur, dafür mit vielen Anschlüssen. Er steckt in Waschmaschinen, Fahrradlampen und Spielzeug.

![Eingänge, Mikrocontroller und Ausgänge](bilder/mikrocontroller.svg)

Über **Eingänge** erfährt das Programm etwas (ein Taster wird gedrückt), über **Ausgänge** bewirkt es
etwas (eine LED geht an).

## Zwei Boards zur Wahl

In der Fortbildung arbeitest du mit einem [[Board]]: dem **ESP32 DevKit** oder dem
**Raspberry Pi Pico 2 W**. Welches BoardLab zeigt, wählst du auf der [Startseite](#/) oder unter
[Lernstand](#/lernstand).

Beide werden mit [[MicroPython]] programmiert. Alles aus Teil 1 – Schleifen, Bedingungen, Variablen,
Funktionen – gilt hier genauso.

> [!mehr]- Worin unterscheiden sich die beiden Boards?
> | | ESP32 DevKit | Raspberry Pi Pico 2 W |
> |---|---|---|
> | Chip | ESP32 | RP2350 |
> | Pins heißen auf dem Board | GPIO16, GPIO17 … | GP16, GP17 … |
> | im Programm | `Pin(16, Pin.OUT)` | `Pin(16, Pin.OUT)` |
> | eingebaute LED | an GPIO 2 | `Pin("LED", Pin.OUT)` |
>
> Für die Aufgaben in diesem Kurs spielt der Unterschied kaum eine Rolle.

> [!tipp] Für deinen Unterricht
> Mikrocontroller sind für viele Lernende unsichtbar, obwohl sie überall stecken. Ein guter Einstieg:
> Sammelt Geräte aus dem Alltag und überlegt, was jeweils Eingang (Taster, Sensor) und was Ausgang
> (Lampe, Motor, Anzeige) ist. So wird das EVA-Prinzip (Eingabe – Verarbeitung – Ausgabe) greifbar,
> bevor das erste Board auf dem Tisch liegt.
