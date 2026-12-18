Eine LED (Leuchtdiode) ist ein kleines, sparsames Licht. Zwei Dinge musst du beim Anschließen
beachten: die **Richtung** und den **Schutzwiderstand**.

## Die LED hat eine Richtung

![LED mit langem Bein (Anode, +) und kurzem Bein (Kathode, −) und ihr Schaltzeichen](bilder/led.svg)

Eine Diode lässt den Strom nur in **eine** Richtung passieren. Deshalb hat die LED zwei verschiedene Beine:

| Bein | Name | gehört zu |
|---|---|---|
| langes Bein | **Anode** (A) | Plus-Seite (3V3 oder ein Pin des Boards) |
| kurzes Bein | **Kathode** (K) | Minus-Seite (GND) |

Steckt die LED falsch herum, leuchtet sie nicht – es fließt einfach kein Strom. Kaputt geht dabei
nichts. Am Gehäuse ist die Kathodenseite außerdem oft **abgeflacht**; das hilft, wenn die Beine
schon gekürzt sind.

In BoardLab steht unter den Beinen der LED **A** und **K**. Das linke Bein ist die Anode.

## Warum ein Schutzwiderstand?

Eine LED ist kein Glühlämpchen: Ab einer bestimmten Spannung (bei einer roten LED etwa 2 V) lässt sie
den Strom fast ungebremst durch. Ohne Bremse würde zu viel Strom fließen – die LED oder der
Anschluss am Board würden überlastet.

Diese Bremse ist der **Schutzwiderstand**. Er wird **in Reihe** mit der LED geschaltet, also in denselben
Weg: 3V3 → Widerstand → LED → GND. Ob er vor oder hinter der LED sitzt, ist egal – Hauptsache, er
liegt im Kreis.

> [!merke] Faustregel für diesen Kurs
> Jede LED bekommt ihren eigenen Widerstand mit **220 Ω** (Ohm). Damit leuchtet sie gut, und Board
> und LED sind auf der sicheren Seite.

> [!info] Wer nachrechnen möchte
> Am Widerstand liegt der Rest der Spannung: 3,3 V − 2 V = 1,3 V. Nach dem ohmschen Gesetz fließt dann
> I = U / R = 1,3 V / 220 Ω ≈ 6 mA. Eine LED verträgt etwa 20 mA, ein Pin des Boards liefert sicher
> rund 10 mA – 6 mA passen also gut.

## Den Wert erkennen

Den Wert eines Widerstands erkennt man an den **Farbringen**: Rot – Rot – Braun bedeutet 220 Ω
(2, 2 und eine Null). Der goldene Ring am Rand gibt die Genauigkeit an. In BoardLab steht der Wert
zusätzlich dabei, zum Beispiel „R1 · 220 Ω“. Klickst du einen Widerstand an, kannst du den Wert ändern.

> [!tipp] Für deinen Unterricht
> „Langes Bein = Plus“ ist die Merkregel, die im Klassenzimmer am meisten Fehler verhindert. Wenn
> eine LED nicht leuchtet, gilt als erste Frage: Steckt sie richtig herum? Als zweite: Ist der Kreis
> wirklich geschlossen? Im Simulator kannst du die Wirkung des Widerstands zeigen: Ohne Widerstand
> meldet BoardLab zu viel Strom (über 100 mA), mit 10 kΩ ist die LED kaum noch zu sehen.
