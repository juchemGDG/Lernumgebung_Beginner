In Teil 1 hast du Kubi gesteuert. Jetzt schaltet dein Programm etwas in der echten Welt: eine
Leuchtdiode (LED). Damit sie leuchtet, muss elektrische Energie zu ihr übertragen werden – und das geht
nur in einem **geschlossenen Stromkreis**.

## Der Stromkreis

![Stromkreis von 3V3 über Widerstand und LED nach GND](bilder/stromkreis.svg)

Der Strom fließt vom **Pluspol** durch die Bauteile zum **Minuspol** zurück. Am Board heißen die beiden
Pole **3V3** (3,3 Volt) und [[GND]] (0 Volt).

> [!merke] Geschlossen oder gar nicht
> Fehlt eine einzige Verbindung – ein Draht fehlt oder steckt nicht richtig –, fließt **gar kein**
> Strom. Dann leuchtet die LED nicht, auch wenn alles andere stimmt.

> [!mehr]- Was ist der Unterschied zwischen Spannung und Strom?
> - Die **Spannung** (in Volt, V) ist der „Antrieb“ – wie der Druck in einer Wasserleitung. Das Board
>   liefert 3,3 V.
> - Der **Strom** (in Milliampere, mA) ist das, was tatsächlich fließt – wie die Wassermenge, die durch
>   die Leitung strömt. Eine LED braucht nur wenige Milliampere, damit genügend Energie zum Leuchten
>   übertragen wird.

## Der Kurzschluss

Verbindest du 3V3 **direkt** mit GND, ohne Bauteil dazwischen, fließt der Strom ungebremst: ein
**Kurzschluss**. Am echten Board kann das den [[Spannungsregler]] oder den USB-Anschluss des Computers
überlasten. In BoardLab darfst du es ruhig ausprobieren – der Simulator meldet den Fehler, kaputt geht
nichts.

> [!tipp] Für deinen Unterricht
> Das Wassermodell (Spannung = Druck, Strom = Wassermenge, Widerstand = enges Rohr) trägt für den
> Einstieg gut. Lass die Lernenden (ggf. im Simulator) bewusst einen Draht weglassen oder einen Kurzschluss
> bauen und beschreiben, was sie beobachten – Fehler, die man einmal gesehen hat, erkennt man später
> am echten Aufbau schneller.
