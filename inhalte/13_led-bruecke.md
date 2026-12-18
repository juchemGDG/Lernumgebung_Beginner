Gute Nachricht: Für die LED brauchst du kaum Neues. Das Programm sieht fast so aus wie bei Kubi.

## Kubi und LED im Vergleich

| | Kubi | LED |
|---|---|---|
| Wer soll etwas tun? | `kubi` | `led` |
| Woher kommt es? | ist schon da | `led = Pin(16, Pin.OUT)` |
| Befehl | `kubi.gehe()` | `led.on()` |
| noch ein Befehl | `kubi.drehe_rechts()` | `led.off()` |

Bei Kubi war die Figur schon da. Die LED dagegen musst du dir erst „besorgen“: Du sagst dem Board,
an welchem Pin sie hängt und dass dieser Pin ein **Ausgang** ist.

```python
from machine import Pin

led = Pin(16, Pin.OUT)
led.on()
```

Zeile für Zeile:

- `from machine import Pin` – holt den Baustein `Pin` aus dem Modul `machine`. Ein **Modul** ist eine
  Sammlung fertiger Befehle; `machine` enthält alles, was mit der Hardware des Boards zu tun hat. Diese
  Zeile steht oben in fast jedem Mikrocontroller-Programm.
- `led = Pin(16, Pin.OUT)` – Pin 16 ist ein Ausgang. Das Ergebnis merkst du dir in der **Variable**
  `led` – genau wie in Teil 1, nur dass jetzt keine Zahl, sondern ein Pin darin steckt.
- `led.on()` – schaltet den Pin ein: Er liefert 3,3 V, die LED leuchtet.

Den Namen der Variable wählst du selbst: `rot`, `lampe` oder `led1` sind genauso gut. Gute Namen sagen,
was angeschlossen ist.

> [!merke] Ein- und ausschalten
> `led.on()` und `led.value(1)` schalten ein, `led.off()` und `led.value(0)` schalten aus.
> `value(…)` ist praktisch, wenn der Zustand in einer Variable steht.

## Warten: sleep

Kubi bewegte sich sichtbar Schritt für Schritt. Ein Mikrocontroller dagegen arbeitet Millionen Befehle
pro Sekunde ab. Ein- und Ausschalten direkt hintereinander sieht man gar nicht. Deshalb gibt es
`sleep`: Das Programm wartet die angegebene Zahl Sekunden.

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

> [!info] Am echten Board
> Dort speicherst du das Programm später unter dem Namen `main.py` auf dem Board. Dann startet es von
> selbst, sobald das Board Strom bekommt – auch ohne Computer. Das zeigen wir in der Fortbildung.

> [!tipp] Für deinen Unterricht
> Die Tabelle „Kubi und LED“ eignet sich als Tafelbild für den Übergang von der Simulation zur Hardware.
> Ein typischer Fehler ist ein fehlendes `sleep` nach dem Ausschalten: Die LED wirkt dann, als wäre sie
> dauerhaft an. Lass vorhersagen, was ohne die letzte `sleep`-Zeile passiert, und dann ausprobieren.
