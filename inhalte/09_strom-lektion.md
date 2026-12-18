In Teil 1 hast du Kubi mit einem Programm gesteuert. Jetzt steuert dein Programm etwas in der
„echten“ Welt: eine Leuchtdiode (LED). Damit sie leuchtet, braucht sie elektrische Energie – und elektrische Energie wird nur in einem **geschlossenen Stromkreis** übertragen. Diese Seite erklärt das Nötigste. Mehr Elektrotechnik brauchst du für den Kurs nicht.

## Der Stromkreis

![Stromkreis von 3V3 über Widerstand und LED nach GND](bilder/stromkreis.svg)

Ein Stromkreis ist ein geschlossener Weg: Der elektrische Strom fließt vom **Pluspol** durch die Bauteile zum
**Minuspol** zurück. Ist der Weg an einer Stelle unterbrochen – ein Draht fehlt oder steckt nicht
richtig –, fließt **gar kein** Strom. Dann wird keine elektrische Energie übertragen, die LED leuchtet nicht, auch wenn alles andere stimmt.

Am Board heißen die beiden Pole so:

| Anschluss | Bedeutung |
|---|---|
| **3V3** | Pluspol mit 3,3 Volt |
| **GND** | Minuspol, „Masse“ (englisch *ground*), 0 Volt |

Das Board hat mehrere GND-Anschlüsse. Sie sind innen alle miteinander verbunden – du kannst
nehmen, welcher gerade am nächsten liegt.

## Spannung und Strom

Zwei Größen begegnen dir immer wieder:

- Die **Spannung** (in Volt, V) ist der „Antrieb“ – wie der Druck in einer Wasserleitung. Das Board
  liefert 3,3 V.
- Der **Strom** (in Milliampere, mA) ist das, was tatsächlich fließt – wie die Wassermenge, die
  durch die Leitung strömt. Eine LED braucht nur wenige Milliampere, damit genügend Energie zum Leuchten übertragen wird.

> [!merke] Geschlossen oder gar nicht
> Strom fließt nur, wenn der Kreis von + nach − geschlossen ist. Fehlt eine einzige Verbindung,
> passiert nichts. Dann wird auch keine Energie übertragen. 

## Der Kurzschluss

Verbindest du 3V3 **direkt** mit GND – ohne Bauteil dazwischen –, entsteht ein **Kurzschluss**. Der
Strom fließt dann ungebremst, zu viel elektrische Energie wird übertragen. An einem echten Board kann das den Spannungsregler oder den USB-Anschluss des Computers überlasten.

> [!achtung] Im Simulator darfst du Fehler machen
> BoardLab meldet einen Kurzschluss oder zu viel Strom sofort, und es geht nichts kaputt. Genau dafür
> ist der Simulator da: Probier ruhig aus, was passiert. Am echten Board in der Fortbildung baust du
> dann mit dem Wissen, worauf du achten musst.

> [!tipp] Für deinen Unterricht
> Das Wassermodell (Spannung = Druck, Strom = Wassermenge, Widerstand = enges Rohr) trägt für den
> Einstieg gut. Lass die Lernenden (ggf. im Simulator) bewusst einen Draht weglassen oder einen Kurzschluss
> bauen und beschreiben, was sie beobachten – Fehler, die man einmal gesehen hat, erkennt man später
> am echten Aufbau schneller.
