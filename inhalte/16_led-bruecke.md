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

- `from machine import Pin` – holt den Baustein `Pin` aus dem [[Modul]] `machine`. Diese Zeile steht
  oben in fast jedem Mikrocontroller-Programm.
- `led = Pin(16, Pin.OUT)` – Pin 16 ist ein Ausgang. Das Ergebnis merkst du dir in der
  **[[Instanz]] von Pin** mit dem Namen `led`.
- `led.on()` – schaltet den Pin ein: Er liefert 3,3 V, die LED leuchtet.

Den Namen der Instanz wählst du selbst: `rot`, `lampe` oder `led1` sind genauso gut. Gute Namen sagen,
was angeschlossen ist.

> [!merke] Ein- und ausschalten
> `led.on()` und `led.value(1)` schalten ein, `led.off()` und `led.value(0)` schalten aus.
> `value(…)` ist praktisch, wenn der Zustand in einer Variable steht.

> [!tipp] Für deinen Unterricht
> Die Tabelle „Kubi und LED“ eignet sich als Tafelbild für den Übergang von der Simulation zur Hardware.
> Hier lässt sich auch der Begriff **Instanz** anbahnen: `Pin` beschreibt, was ein Anschluss kann;
> `led = Pin(16, Pin.OUT)` erzeugt ein konkretes Exemplar für Pin 16. Mehrere LEDs bekommen später
> mehrere Instanzen.
