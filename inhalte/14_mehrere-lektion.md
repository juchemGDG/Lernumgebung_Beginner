Mit einer LED kannst du blinken. Mit mehreren LEDs werden Lauflichter, Ampeln und Anzeigen daraus.
Elektrisch ändert sich wenig, und beim Programmieren helfen dir die Bausteine aus Teil 1.

## Mehrere LEDs anschließen

Jede LED bekommt
- ihren **eigenen Widerstand** und
- ihren **eigenen GPIO-Pin**, damit das Programm sie einzeln schalten kann.

**GND** dürfen sich dagegen alle LEDs teilen. Auf dem Steckbrett führt man dafür GND einmal auf die
blaue Schiene und steckt die kurzen Beine aller LEDs dorthin (oder verbindet sie mit kurzen Drähten).

## Mehrere Pins im Programm

Für jede LED gibt es eine eigene Instanz von `Pin`:

```python
from machine import Pin
from time import sleep

rot = Pin(16, Pin.OUT)
gelb = Pin(17, Pin.OUT)
gruen = Pin(18, Pin.OUT)
```

> [!achtung] Keine Umlaute in Namen
> Schreib `gruen` statt `grün`. MicroPython auf dem echten Board kommt mit Umlauten in Namen
> nicht immer zurecht.

## Funktionen sparen Arbeit

Bei einem Lauflicht wiederholt sich für jede LED dasselbe: an – warten – aus. Genau dafür gibt es
**Funktionen**. Wie bei `turm(hoehe)` in Teil 1 bekommt die Funktion einen **Parameter** – diesmal
keine Zahl, sondern die Instanz, die sie schalten soll.

```python
def blitz(led):
    led.on()
    sleep(0.3)
    led.off()

while True:
    blitz(rot)
    blitz(gelb)
    blitz(gruen)
```

Beim Aufruf `blitz(rot)` steht in der Funktion für `led` die rote LED, bei `blitz(gelb)` die gelbe.
So schreibst du den Ablauf einmal und benutzt ihn für jede LED.

## Zustände beschreiben

Bei der Ampel ist es umgekehrt: Nicht eine LED wird nacheinander geschaltet, sondern es gibt
**Phasen**, in denen bestimmte LEDs gleichzeitig an sind. Eine Funktion mit mehreren Parametern
beschreibt eine Phase in einer Zeile:

```python
def ampel(r, g, gr, dauer):
    rot.value(r)
    gelb.value(g)
    gruen.value(gr)
    sleep(dauer)

ampel(1, 0, 0, 2)     # nur Rot, 2 Sekunden
```

> [!info] Ausblick: Listen
> Bei vielen LEDs schreibt man sie in eine **Liste** und geht sie mit einer Schleife durch:
> `for led in [rot, gelb, gruen]:` – dann ist `led` nacheinander jede der drei LEDs. Das ist ein
> schöner nächster Schritt, für die Aufgaben aber nicht nötig.

> [!tipp] Für deinen Unterricht
> Lass die Ampelphasen zuerst als Tabelle (Phase, Rot, Gelb, Grün, Dauer) aufschreiben, bevor
> programmiert wird. Die Tabelle lässt sich fast Zeile für Zeile in Aufrufe von `ampel(…)` übersetzen.
> Das ist eine gute Übung im Zerlegen eines Problems.
