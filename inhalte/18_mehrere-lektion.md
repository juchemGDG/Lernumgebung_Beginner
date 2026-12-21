Mit einer LED kannst du blinken. Mit mehreren LEDs werden Lauflichter, Ampeln und Anzeigen daraus.
Elektrisch ändert sich wenig, und beim Programmieren helfen dir die Bausteine aus Teil 1.

## Mehrere LEDs anschließen

Jede LED bekommt ihren **eigenen [[Schutzwiderstand]]** und ihren **eigenen [[GPIO]]-Pin**, damit das
Programm sie einzeln schalten kann. **GND** dürfen sich dagegen alle LEDs teilen: Auf dem Steckbrett
führt man GND einmal auf die blaue Schiene und steckt die kurzen Beine aller LEDs dorthin.

## Mehrere Pins im Programm

Für jede LED gibt es eine eigene [[Instanz]] von `Pin`:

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
**Funktionen**. Wie bei `turm(hoehe)` in Teil 1 bekommt die Funktion einen [[Parameter]] – diesmal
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

> [!tipp] Für deinen Unterricht
> Das Lauflicht zeigt, wozu Funktionen mit Parametern gut sind: Ohne `blitz(led)` stünde derselbe
> Dreischritt dreimal im Programm. Lass zuerst die lange Fassung schreiben und dann gemeinsam
> überlegen, was sich wiederholt – so entsteht die Funktion aus einem echten Bedürfnis heraus.
