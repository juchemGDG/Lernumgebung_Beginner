An den Rändern des Boards liegen die Anschlüsse, die **Pins**. Fahr in BoardLab mit der Maus über
einen Pin, dann siehst du seinen Namen und seinen Zustand.

## Die wichtigsten Pins

| Pin | Was er tut |
|---|---|
| [[**GPIO**::*General Purpose Input/Output*: ein Anschluss für allgemeine Zwecke. Ob er Eingang oder Ausgang ist, legt dein Programm fest.]] (Pico: **GP**) | Dein Programm schaltet ihn: **an** (3,3 V) oder **aus** (0 V). |
| **3V3** | liefert immer 3,3 V – unabhängig vom Programm |
| **GND** | Minuspol, 0 V |

Im Programm steht nur die **Nummer** des Pins: Aus GPIO4 (ESP32) oder GP4 (Pico) wird
`Pin(4, Pin.OUT)`. Für die Aufgaben nimmst du
[[GPIO 25, 26, 27, 19 und 23::Der Kurs zeigt immer Pins, die es auf dem Board gibt, das du gewählt hast. Hat dein echtes Board einen davon nicht, nimm einen anderen und passe die Nummer im Programm an. Nicht jeder Pin passt: Beim ESP32 können GPIO 34, 35, 36 und 39 nur Eingang sein – BoardLab zeigt sie gestrichelt.]].

> [!merke] 3V3 oder GPIO?
> Eine LED an **3V3** leuchtet immer, sobald das Board mit Energie versorgt wird. Eine LED an einem
> **GPIO** leuchtet nur, wenn dein Programm diesen Pin einschaltet.

> [!tipp] Für deinen Unterricht
> Lass zuerst entdecken: Was ist auf dem Board zu sehen, welche Anschlüsse wiederholen sich? Und plane am
> echten Board Zeit ein für den besonderen Moment, wenn ein selbst geschriebenes Programm zum ersten Mal
> etwas Reales einschaltet.
