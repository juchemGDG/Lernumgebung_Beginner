An den Rändern des Boards liegen die Anschlüsse, die **Pins**. Fahr in BoardLab mit der Maus über
einen Pin, dann siehst du seinen Namen und seinen Zustand.

## Die wichtigsten Pins

| Pin | Was er tut |
|---|---|
| **GPIO** (Pico: **GP**) | Ein Anschluss, den dein Programm schalten kann. Als Ausgang ist er entweder **an** (3,3 V) oder **aus** (0 V). |
| **3V3** | liefert immer 3,3 V – unabhängig vom Programm |
| **GND** | Minuspol, 0 V (mehrere, alle verbunden) |
| VIN / VBUS | 5 V vom USB-Anschluss – brauchst du in diesem Kurs nicht |

Im Programm steht immer nur die **Nummer** des Pins – auf beiden Boards gleich: Aus GPIO16 (ESP32)
oder GP16 (Pico) wird `Pin(16, Pin.OUT)`.

> [!mehr]- Wofür steht GPIO?
> *General Purpose Input/Output*: ein Anschluss für allgemeine Zwecke, der Eingang oder Ausgang sein
> kann. Was er ist, legt dein Programm fest.

> [!merke] Der Unterschied zwischen 3V3 und GPIO
> Eine LED an **3V3** leuchtet immer, sobald das Board mit Energie versorgt wird. Eine LED an einem
> **GPIO** leuchtet nur, wenn das Programm diesen Pin einschaltet. Deshalb hängen die LEDs in den
> Aufgaben ab „LED einschalten“ an GPIO-Pins.

> [!achtung] Nicht jeder Pin passt
> Beim ESP32 können GPIO 34, 35, 36 und 39 nur als Eingang benutzt werden – BoardLab zeigt sie
> gestrichelt. Für die Aufgaben in diesem Kurs nimmst du GPIO 16, 17, 18, 19 und 21. Die gibt es auf
> beiden Boards.

> [!tipp] Für deinen Unterricht
> Lass zuerst entdecken: Was ist auf dem Board zu sehen, welche Anschlüsse wiederholen sich? Der
> Vergleich mit Kubi hilft: Kubi hatte Befehle wie `gehe()`, ein Pin hat Befehle wie `on()` und
> `off()`. Für Schülerinnen und Schüler ist es ein besonderer Moment, wenn zum ersten Mal ein selbst
> geschriebenes Programm etwas Reales einschaltet – plane dafür am echten Board Zeit ein.
