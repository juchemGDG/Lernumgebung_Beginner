Eine LED (Leuchtdiode) ist ein kleines, sparsames Licht. Beim Anschließen zählen zwei Dinge: die
**Richtung** und der **Schutzwiderstand**.

## Die LED hat eine Richtung

![LED mit langem Bein (Anode, +) und kurzem Bein (Kathode, −) und ihr Schaltzeichen](bilder/led.svg)

Eine Diode lässt den Strom nur in **eine** Richtung passieren:

- Das **lange Bein** ist die **Anode**. Es gehört zur Plus-Seite (3V3 oder ein Pin des Boards).
- Das **kurze Bein** ist die **Kathode**. Es gehört zur Minus-Seite (GND).

Steckt die LED falsch herum, leuchtet sie nicht – kaputt geht dabei nichts. In BoardLab steht unter
den Beinen [[**A** und **K**::A für Anode, K für Kathode. Das linke Bein ist die Anode.]].

## Warum ein Schutzwiderstand?

Ab etwa 2 Volt lässt eine LED den Strom fast ungebremst durch – LED oder Board würden überlastet. Die
Bremse ist der **Schutzwiderstand**. Er liegt
[[**in Reihe**::Ob der Widerstand vor oder hinter der LED sitzt, ist egal – Hauptsache, er liegt im selben Weg.]]
mit der LED: 3V3 → Widerstand → LED → GND.

> [!merke] Faustregel für diesen Kurs
> Jede LED bekommt ihren eigenen Widerstand mit **220 Ω** (Ohm). Damit leuchtet sie gut, und Board
> und LED sind auf der sicheren Seite.

> [!mehr]- Wie viel Strom fließt dann? (zum Nachrechnen)
> Am Widerstand liegt der Rest der Spannung: 3,3 V − 2 V = 1,3 V. Nach dem ohmschen Gesetz fließt dann
> I = U / R = 1,3 V / 220 Ω ≈ 6 mA. Eine LED verträgt etwa 20 mA, ein Pin des Boards liefert sicher
> rund 10 mA – 6 mA passen also gut.

> [!mehr]- Woran erkenne ich den Wert eines Widerstands?
> An den **Farbringen**: Rot – Rot – Braun bedeutet 220 Ω (2, 2 und eine Null). Der goldene Ring am
> Rand gibt die Genauigkeit an. In BoardLab steht der Wert zusätzlich dabei, zum Beispiel
> „R1 · 220 Ω“. Klickst du einen Widerstand an, kannst du den Wert ändern.

> [!tipp] Für deinen Unterricht
> „Langes Bein = Plus“ ist die Merkregel, die im Klassenzimmer am meisten Fehler verhindert. Wenn
> eine LED nicht leuchtet, gilt als erste Frage: Steckt sie richtig herum? Als zweite: Ist der Kreis
> wirklich geschlossen? Im Simulator kannst du die Wirkung des Widerstands zeigen: Ohne Widerstand
> meldet BoardLab zu viel Strom (über 100 mA), mit 10 kΩ ist die LED kaum noch zu sehen.
