Ein **Mikrocontroller** ist ein kleiner Computer auf einem einzigen Chip – ohne Bildschirm und
Tastatur, dafür mit vielen Anschlüssen nach außen. Er steckt in Waschmaschinen, Fahrradlampen und
Spielzeug. Auf einem **Board** (einer kleinen Platine) ist er so verbaut, dass man ihn über USB
programmieren und an den Stiftleisten Bauteile anschließen kann.

![Eingänge, Mikrocontroller und Ausgänge](bilder/mikrocontroller.svg)

Das Prinzip ist immer gleich: Über **Eingänge** erfährt das Programm etwas (ein Taster wurde
gedrückt, es ist dunkel geworden), über **Ausgänge** bewirkt es etwas (eine LED geht an, ein Motor
dreht sich). In diesem Kurs geht es um Ausgänge.

## Zwei Boards zur Wahl

In der Fortbildung arbeitest du mit einem dieser beiden Boards. Welches BoardLab zeigt, stellst du
unter [Lernstand](#/lernstand) ein.

| | ESP32 DevKit | Raspberry Pi Pico 2 W |
|---|---|---|
| Chip | ESP32 | RP2350 |
| Pins heißen auf dem Board | GPIO4, GPIO13 … | GP4, GP13 … |
| im Programm | `Pin(4, Pin.OUT)` | `Pin(4, Pin.OUT)` |
| eingebaute LED | an GPIO 2 | `Pin("LED", Pin.OUT)` |

Beide werden mit **MicroPython** programmiert – einer Fassung von Python für Mikrocontroller. Alles,
was du in Teil 1 gelernt hast (Schleifen, Bedingungen, Variablen, Funktionen), gilt hier genauso.
Im Programm steht immer nur die **Nummer** des Pins – das ist auf beiden Boards gleich. Welche Nummern es
gibt, ist aber von Board zu Board verschieden.

## Die Anschlüsse

An den Rändern des Boards liegen die Anschlüsse, die **Pins**. Fahr in BoardLab mit der Maus über einen
Pin, dann siehst du seinen Namen und seinen Zustand.

| Pin | Was er tut |
|---|---|
| **GPIO** (Pico: **GP**) | Ein Anschluss, den dein Programm schalten kann. Als Ausgang ist er entweder **an** (3,3 V) oder **aus** (0 V). |
| **3V3** | liefert immer 3,3 V – unabhängig vom Programm |
| **GND** | Minuspol, 0 V (mehrere, alle verbunden) |
| VIN / VBUS | 5 V vom USB-Anschluss – brauchst du in diesem Kurs nicht |

GPIO steht für *General Purpose Input/Output*: ein Anschluss für allgemeine Zwecke, der Eingang oder
Ausgang sein kann. Was er ist, legt dein Programm fest.

> [!merke] Der Unterschied zwischen 3V3 und GPIO
> Eine LED an **3V3** leuchtet immer, sobald das Board mit Energie versorgt wird. Eine LED an einem **GPIO** leuchtet
> nur, wenn das Programm diesen Pin einschaltet. Deshalb hängen die LEDs in den Aufgaben ab
> „LED einschalten“ an GPIO-Pins.

> [!achtung] Nicht jeder Pin passt
> Beim ESP32 können GPIO 34, 35, 36 und 39 nur als Eingang benutzt werden – BoardLab zeigt sie gestrichelt. Für die
> Aufgaben in diesem Kurs nimmst du GPIO 25, 26, 27, 32 und 33. Der Kurs zeigt immer Pins, die es auf dem Board
> gibt, das du unter [Lernstand](#/lernstand) gewählt hast. Hat dein echtes Board einen Pin nicht, nimm einen anderen
> und passe die Nummer im Programm an.

> [!tipp] Für deinen Unterricht
> Lass zuerst entdecken: Was ist auf dem Board zu sehen, welche Anschlüsse wiederholen sich? Der
> Vergleich mit Kubi hilft: Kubi hatte Befehle wie `gehe()`, ein Pin hat Befehle wie `on()` und
> `off()`. Für Schülerinnen und Schüler ist es ein besonderer Moment, wenn zum ersten Mal ein selbst
> geschriebenes Programm etwas Reales einschaltet – plane dafür am echten Board Zeit ein.
