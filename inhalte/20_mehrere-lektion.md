Mit mehreren LEDs baust du Lauflichter, Ampeln und Anzeigen. Beim Programmieren helfen dir die Bausteine
aus Teil 1.

## Mehrere LEDs anschließen

Jede LED bekommt ihren **eigenen [[Schutzwiderstand]]** und ihren **eigenen [[GPIO]]-Pin**, damit das
Programm sie einzeln schalten kann. **GND** dürfen sich alle
[[teilen::Auf dem Steckbrett am besten über die blaue Schiene.]].

## Ein Lauflicht

> [!programm]
> ```python
> from machine import Pin
> from time import sleep
>
> rot = Pin(25, Pin.OUT)
> gelb = Pin(26, Pin.OUT)
> gruen = Pin(27, Pin.OUT)
>
> def blitz(led):
>     led.on()
>     sleep(0.3)
>     led.off()
>
> while True:
>     blitz(rot)
>     blitz(gelb)
>     blitz(gruen)
> ```
> ![Drei LEDs an GPIO 25, 26 und 27, jede mit eigenem Widerstand mit 220 Ω, alle an einem gemeinsamen GND. Die Marken 14, 15 und 16 zeigen, welche Zeile welche LED blitzen lässt.](bilder/lauflicht.svg)

So liest man das: „Richte drei Pins als Ausgänge ein. Die Funktion `blitz` schaltet eine LED kurz an.
Lass immer wieder Rot, Gelb und Grün nacheinander blitzen.“

- Zeilen 4–6: Für jede LED gibt es ein eigenes **Objekt** – eine eigene [[Instanz]] von `Pin`.
- Schreib `gruen` statt `grün`: In Namen stehen keine Umlaute. Das ist eine feste Regel, kein Fehler
  von MicroPython – so klappt dein Programm mit jeder Tastatur, jedem Editor und jedem Zeichensatz.
- `blitz` bekommt einen [[Parameter]] – diesmal keine Zahl, sondern die LED: Bei `blitz(rot)` steht
  `led` für die rote LED, bei `blitz(gelb)` für die gelbe. So schreibst du den Ablauf nur einmal.

> [!exkurs]- Was haben Tomaten mit Objekten zu tun?
> Stell dir vor, du machst Tomatensalat. Im Kochbuch steht, was eine Tomate *hat* und was man mit ihr
> *tun kann*. Das ist die **Klasse** `Tomate`: eine Beschreibung, aber noch keine echte Tomate. Die
> Tomaten auf deinem Brett sind **Objekte** – oder **Instanzen** der Klasse `Tomate`.
>
> ![Links die Klasse Tomate: hat eine Sorte, kann waschen() und schneiden(). Rechts drei Objekte daraus: kirschtomate1, kirschtomate2 und fleischtomate1, jedes mit seiner Sorte](bilder/tomate-klasse.svg)
>
> Im Programm bekommt jedes Objekt einen Namen. Was ein Objekt kann, heißt **Methode**. Du rufst sie
> mit einem Punkt auf: vorne *welche* Tomate, hinten *was* mit ihr passiert.
>
> ```python
> kirschtomate1 = Tomate("Kirschtomate")
> kirschtomate2 = Tomate("Kirschtomate")
> fleischtomate1 = Tomate("Fleischtomate")
>
> kirschtomate1.waschen()
> kirschtomate1.schneiden()
> ```
>
> ![Schneidebrett nach dem Programm: kirschtomate1 ist gewaschen und in Scheiben geschnitten, kirschtomate2 und fleischtomate1 liegen noch ganz da](bilder/tomate-methoden.svg)
>
> Nur `kirschtomate1` ist jetzt gewaschen und geschnitten – sogar die zweite Kirschtomate liegt noch
> ganz da. Jedes Objekt hat seinen eigenen Zustand.
>
> Bei den LEDs ist es genauso: `Pin` ist die Klasse, `rot`, `gelb` und `gruen` sind Objekte, `on()`
> und `off()` ihre Methoden.
>
> ![Links die Klasse Pin: hat Nummer und Richtung, kann on() und off(). Rechts drei Objekte: rot an Pin 25 leuchtet nach rot.on(), gelb an Pin 26 und gruen an Pin 27 sind aus](bilder/pin-klasse.svg)
>
> Nur einen Unterschied gibt es: Eine geschnittene Tomate wird nie wieder ganz – eine LED schaltest du
> an und aus, so oft du willst. Und Kubi aus Teil 1? War auch schon ein Objekt, mit den Methoden
> `gehe()` und `drehe_rechts()`.
>
> **Idee für deine Klasse:** Welche Methoden hätte eine Klasse `Fahrrad`, welche ein `Hund`? So sind die
> Begriffe klar, bevor sie im Code auftauchen.

> [!mehr]- Wie sieht das als Ablaufplan aus?
> Erst das Hauptprogramm, dann die Funktion `blitz` mit ihrem eigenen Plan:
>
> ![Programmablaufplan: Start, Ausgänge festlegen: rot: GPIO 25, gelb: GPIO 26, gruen: GPIO 27, dann Schleife „Wiederhole für immer“ (blitz aufrufen mit rot, dann blitz aufrufen mit gelb, dann blitz aufrufen mit gruen).](bilder/pap-mehrere-lektion.svg)
> ![Programmablaufplan: blitz (led), schalte led ein, dann warte 0,3 Sekunden, dann schalte led aus, zurück.](bilder/pap-mehrere-lektion-blitz.svg)

> [!tipp] Für deinen Unterricht
> Lass zuerst die lange Fassung ohne `blitz(led)` schreiben und dann gemeinsam überlegen, was sich
> wiederholt – so entsteht die Funktion aus einem echten Bedürfnis heraus.
