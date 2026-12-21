Gute Nachricht: Für die LED brauchst du kaum Neues. Das Programm sieht fast so aus wie bei Kubi.

## Eine LED einschalten

> [!programm]
> ```python
> from machine import Pin
>
> led = Pin(25, Pin.OUT)
> led.on()
> ```
> ![An GPIO 25 hängen ein Widerstand mit 220 Ω und eine LED, die zu GND führt. Nach led.on() liefert Pin 25 3,3 V, und die LED leuchtet. Die Marken 3 und 4 gehören zu den Zeilen 3 und 4.](bilder/led-an-esp32.svg)

So liest man das: „Hole `Pin` aus `machine`. Pin 25 ist ein Ausgang und heißt `led`. Schalte ihn ein.“

- Zeile 1 holt `Pin` aus dem [[Modul]] `machine`. Sie steht oben in fast jedem Mikrocontroller-Programm.
- Zeile 3 legt eine **[[Instanz]] von Pin** an: Pin 25 wird ein
  [[Ausgang::Das sagt `Pin.OUT`: Der Pin liefert Spannung. Für einen Taster bräuchtest du einen Eingang, `Pin.IN`.]]
  mit dem Namen `led`. Den Namen wählst du selbst – gute Namen sagen, was angeschlossen ist.
- Zeile 4 schaltet ein: `led.on()` oder `led.value(1)`. Aus geht es mit `led.off()` oder `led.value(0)`.

> [!merke] Wie bei Kubi
> Erst steht da, **wer** etwas tun soll, nach dem Punkt **was**: `kubi.gehe()` – `led.on()`. Nur war
> Kubi schon da; die LED musst du dir in Zeile 3 erst „besorgen“.

> [!tipp] Für deinen Unterricht
> Der Vergleich `kubi.gehe()` – `led.on()` eignet sich als Tafelbild für den Übergang von der Simulation
> zur Hardware. Hier lässt sich auch der Begriff **Instanz** anbahnen: `Pin` beschreibt, was ein
> Anschluss kann; `led = Pin(25, Pin.OUT)` erzeugt ein konkretes Exemplar für Pin 25. Mehrere LEDs
> bekommen später mehrere Instanzen.
