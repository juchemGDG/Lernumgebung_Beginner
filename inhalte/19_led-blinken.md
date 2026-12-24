Ein [[Mikrocontroller]] arbeitet Millionen Befehle pro Sekunde ab – Ein- und Ausschalten direkt
hintereinander sieht man gar nicht. Zum Blinken muss dein Programm deshalb **warten** und
**wiederholen**.

## Blinken

> [!programm]
> ```python
> from machine import Pin
> from time import sleep
>
> led = Pin(25, Pin.OUT)
> while True:
>     led.on()
>     sleep(0.5)
>     led.off()
>     sleep(0.5)
> ```
> ![Zeitleiste über 3 Sekunden: Die LED ist abwechselnd eine halbe Sekunde an und eine halbe Sekunde aus. Die Marken 1, 2, 3 zählen die Durchgänge der Schleife.](bilder/blinken.svg)

So liest man das: „Schalte die LED ein, warte eine halbe Sekunde, schalte sie aus, warte wieder – und
das immer wieder.“ Die Marken im Bild zählen die Durchgänge.

- `sleep(0.5)` wartet eine halbe Sekunde – Kommazahlen schreibst du mit **Punkt**. `sleep` holt
  Zeile 2 aus dem [[Modul]] `time`.
- [[`while True:`::Kubis Programme waren irgendwann fertig. Ein Mikrocontroller soll meist immer weiter arbeiten – eine Ampel hört ja auch nicht nach einem Durchlauf auf.]]
  wiederholt den eingerückten Block ohne Ende. In BoardLab hältst du das Programm mit **■ Stopp** an.

> [!mehr]- Wie sieht das Blinken als Ablaufplan aus?
> „Wiederhole für immer“ heißt im Programm `while True:`. Danach kommt nichts mehr, deshalb fehlt hier der Stop.
>
> ![Programmablaufplan: Start, Ausgang festlegen: led: GPIO 25, dann Schleife „Wiederhole für immer“ (schalte led ein, dann warte 0,5 Sekunden, dann schalte led aus, dann warte 0,5 Sekunden).](bilder/pap-led-blinken.svg)

> [!tipp] Für deinen Unterricht
> Ein typischer Fehler ist ein fehlendes `sleep` nach dem Ausschalten: Die LED wirkt dann, als wäre sie
> dauerhaft an. Lass vorhersagen, was ohne die letzte `sleep`-Zeile passiert, und dann ausprobieren.
