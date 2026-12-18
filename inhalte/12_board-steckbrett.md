Bauteile mit Drähten direkt aneinander zu befestigen, ist mühsam. Deshalb benutzt man ein
**Steckbrett** (englisch *breadboard*): eine Platte mit vielen Löchern, in die man Bauteile und
Drähte einfach hineinsteckt. Ein Teil der Löcher ist innen leitend verbunden – genau das muss man
kennen.

![Aufbau eines Steckbretts](bilder/steckbrett.svg)

## Was ist verbunden?

- **Spalten:** Die fünf Löcher einer Spalte (a bis e) sind miteinander verbunden. Ebenso die fünf
  Löcher f bis j darunter – aber als eigene Gruppe.
- **Mittelsteg:** Er trennt die obere und die untere Hälfte. Zwischen e und f gibt es keine Verbindung.
- **Schienen:** Die langen Reihen am Rand (rot + und blau −) sind über die ganze Länge verbunden.
  Man legt dort gern GND an, damit viele Bauteile kurze Wege zur Masse haben.

Steckst du zwei Bauteile in **dieselbe Spalte**, sind sie verbunden – ganz ohne Draht. Deshalb baut
man Schaltungen so, dass jedes Bein eines Bauteils in einer **anderen** Spalte steckt und die
Verbindungen über die Spalten entstehen.

> [!achtung] Der häufigste Fehler
> Stecken beide Beine einer LED (oder eines Widerstands) in derselben Spalte, sind sie überbrückt:
> Der Strom fließt außen herum, das Bauteil bleibt wirkungslos. BoardLab weist dich mit
> „überbrückt“ darauf hin.

## Eine LED auf dem Steckbrett

So kann eine LED mit Widerstand aussehen:

1. Widerstand von Spalte 3 nach Spalte 7 (beide in Reihe a–e).
2. LED: langes Bein in Spalte 7, kurzes Bein in Spalte 8.
3. Draht von **GPIO 16** in Spalte 3, Draht von Spalte 8 zur **GND-Schiene**, und die GND-Schiene mit
   einem GND-Pin des Boards verbinden.

Der Strom fließt dann: GPIO 16 → Spalte 3 → Widerstand → Spalte 7 → LED → Spalte 8 → GND.

## In BoardLab

- Zieh das **Steckbrett** aus der Leiste links auf die Zeichenfläche.
- Lässt du eine LED oder einen Widerstand über dem Steckbrett los, **rastet** es in die Löcher ein.
  Die Verbindungen ergeben sich dann von selbst aus den Spalten.
- Drähte ziehst du wie gewohnt von einem Anschluss zum anderen – auch von einem Board-Pin zu einem Loch.

Das Steckbrett ist in den Aufgaben **freiwillig**. Mit Drähten direkt zwischen den Bauteilen geht es
genauso. Am echten Board in der Fortbildung wirst du aber ein Steckbrett benutzen, deshalb lohnt sich
das Ausprobieren.

> [!tipp] Für deinen Unterricht
> Lass die Verbindungen eines Steckbretts vor dem ersten Aufbau mit einem Bild oder einem Durchgangsprüfer
> entdecken. Ein bewährter Tipp: GND immer an dieselbe Schiene, und jede LED „über den Mittelsteg“ oder
> quer zu den Spalten stecken. Fehler beim Stecken sind die häufigste Ursache, wenn eine Schaltung
> nicht funktioniert – meist liegt es nicht am Programm.
