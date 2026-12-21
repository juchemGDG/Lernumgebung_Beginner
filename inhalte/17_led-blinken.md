Kubi bewegte sich sichtbar Schritt für Schritt. Ein [[Mikrocontroller]] dagegen arbeitet Millionen
Befehle pro Sekunde ab – Ein- und Ausschalten direkt hintereinander sieht man gar nicht. Zum Blinken
braucht dein Programm deshalb zwei Dinge: **warten** und **wiederholen**.

## Warten: sleep

`sleep` lässt das Programm die angegebene Zahl Sekunden warten. Diese Funktion findet man im
[[Modul]] `time`.

```python
from machine import Pin
from time import sleep

led = Pin(16, Pin.OUT)
led.on()
sleep(1)      # 1 Sekunde warten
led.off()
```

Auch Kommazahlen gehen, mit **Punkt** geschrieben: `sleep(0.5)` wartet eine halbe Sekunde.

## Programme, die nie enden

Kubis Programme waren irgendwann fertig. Ein Mikrocontroller soll dagegen meist **immer weiter**
arbeiten – eine Ampel hört ja auch nicht nach einem Durchlauf auf. Dafür kennst du schon die richtige
Schleife:

```python
while True:
    led.on()
    sleep(0.5)
    led.off()
    sleep(0.5)
```

`while True:` wiederholt den eingerückten Block ohne Ende. In BoardLab hältst du das Programm mit
**■ Stopp** an.

> [!tipp] Für deinen Unterricht
> Ein typischer Fehler ist ein fehlendes `sleep` nach dem Ausschalten: Die LED wirkt dann, als wäre sie
> dauerhaft an. Lass vorhersagen, was ohne die letzte `sleep`-Zeile passiert, und dann ausprobieren.
