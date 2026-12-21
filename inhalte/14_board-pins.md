An den Rändern des Boards liegen die Anschlüsse, die **Pins**. Fahr in BoardLab mit der Maus über
einen Pin, dann siehst du seinen Namen und seinen Zustand.

## Die wichtigsten Pins

| Pin | Was er tut |
|---|---|
| [[**GPIO**::*General Purpose Input/Output*: ein Anschluss für allgemeine Zwecke. Ob er Eingang oder Ausgang ist, legt dein Programm fest.]] (Pico: **GP**) | Dein Programm schaltet ihn: **an** (3,3 V) oder **aus** (0 V). |
| **3V3** | liefert immer 3,3 V – unabhängig vom Programm |
| **GND** | Minuspol, 0 V |

Im Programm steht nur die **Nummer** des Pins: Aus der Aufschrift GPIO25 wird `Pin(25, Pin.OUT)`. Welche
Nummern es gibt, ist von Board zu Board verschieden. Für die Aufgaben nimmst du
[[GPIO 25, 26, 27, 32 und 33::Der Kurs zeigt immer Pins, die es auf dem gewählten Board gibt. Hat dein echtes Board einen Pin nicht, nimm einen anderen und passe die Nummer im Programm an. Beim ESP32 können GPIO 34, 35, 36 und 39 nur Eingang sein – BoardLab zeigt sie gestrichelt.]].

> [!merke] 3V3 oder GPIO?
> Eine LED an **3V3** leuchtet immer, sobald das Board mit Energie versorgt wird. Eine LED an einem
> **GPIO** leuchtet nur, wenn dein Programm diesen Pin einschaltet.

> [!tipp] Für deinen Unterricht
> Lass zuerst entdecken: Was ist auf dem Board zu sehen, welche Anschlüsse wiederholen sich? Der
> Vergleich mit Kubi hilft: Kubi hatte Befehle wie `gehe()`, ein Pin hat Befehle wie `on()` und
> `off()`. Für Schülerinnen und Schüler ist es ein besonderer Moment, wenn zum ersten Mal ein selbst
> geschriebenes Programm etwas Reales einschaltet – plane dafür am echten Board Zeit ein.
