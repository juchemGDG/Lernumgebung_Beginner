Eine LED (Leuchtdiode) ist ein kleines, sparsames Licht. Beim Anschließen zählen zwei Dinge: die
**Richtung** und der **Schutzwiderstand**.

## Die LED hat eine Richtung

![LED mit langem Bein (Anode, +) und kurzem Bein (Kathode, −) und ihr Schaltzeichen](bilder/led.svg)

Eine Diode lässt den Strom nur in **eine** Richtung passieren:

- Das **lange Bein** ist die **Anode**. Es gehört zur Plus-Seite (3V3 oder ein Pin des Boards).
- Das **kurze Bein** ist die **Kathode**. Es gehört zur Minus-Seite (GND).

[[Steckt die LED falsch herum::In BoardLab stehen unter den Beinen **A** für Anode und **K** für Kathode. Das linke Bein ist die Anode.]],
leuchtet sie nicht – kaputt geht dabei nichts.

## Warum ein Schutzwiderstand?

Ab etwa 2 Volt lässt eine LED den Strom fast ungebremst durch – LED oder Board würden überlastet. Die
Bremse ist der **Schutzwiderstand**. Er liegt
[[**in Reihe**::Ob der Widerstand vor oder hinter der LED sitzt, ist egal – Hauptsache, er liegt im selben Weg.]]
mit der LED: 3V3 → Widerstand → LED → GND.

> [!merke] Faustregel für diesen Kurs
> Jede LED bekommt ihren eigenen Widerstand mit **220 Ω** (Ohm).

> [!mehr]- Wie viel Strom fließt dann? (zum Nachrechnen)
> Am Widerstand liegt der Rest der Spannung: 3,3 V − 2 V = 1,3 V. Nach dem ohmschen Gesetz fließt dann
> I = U / R = 1,3 V / 220 Ω ≈ 6 mA. Eine LED verträgt etwa 20 mA, ein Pin des Boards liefert sicher
> rund 10 mA – 6 mA passen also gut.

> [!mehr]- Woran erkenne ich den Wert eines Widerstands?
> An den **Farbringen**: Rot – Rot – Braun bedeutet 220 Ω (2, 2 und eine Null). Der goldene Ring am
> Rand gibt die Genauigkeit an. In BoardLab steht der Wert zusätzlich dabei, zum Beispiel
> „R1 · 220 Ω“. Klickst du einen Widerstand an, kannst du den Wert ändern.

> [!tipp] Für deinen Unterricht
> Wenn eine LED nicht leuchtet, helfen zwei Fragen: Steckt sie richtig herum („langes Bein = Plus“)? Ist der
> Kreis wirklich geschlossen? Die Wirkung des Widerstands zeigst du im Simulator: Ohne ihn meldet
> BoardLab zu viel Strom, mit 10 kΩ ist die LED kaum noch zu sehen.
