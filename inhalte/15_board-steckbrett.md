Auf einem **Steckbrett** (englisch *breadboard*) baust du Schaltungen ohne Löten: Du steckst Bauteile und
Drähte in die Löcher, und ein Teil der Löcher ist innen verbunden.

![Aufbau eines Steckbretts](bilder/steckbrett.svg)

Was verbunden ist, zeigt das Bild: Die fünf Löcher mit derselben Zahl, a–e oder f–j, bilden eine
**Fünferreihe**. Der **Mittelsteg** trennt die beiden Hälften, die langen **Schienen** am Rand sind über die
ganze Länge verbunden – dort legt man gern GND an.

> [!achtung] Jedes Bein in eine andere Fünferreihe
> Stecken beide Beine einer LED (oder eines Widerstands) in derselben Fünferreihe, sind sie **überbrückt**:
> Der Strom fließt außen herum, das Bauteil bleibt wirkungslos. BoardLab weist dich darauf hin.

## In BoardLab

Zieh das **Steckbrett** aus der Leiste links auf die Zeichenfläche. Lässt du eine LED oder einen
Widerstand darüber los,
[[rastet das Bauteil ein::Die Beine sitzen dann in den Löchern, und die Verbindungen ergeben sich von selbst.]].
In den Aufgaben ist das Steckbrett freiwillig – am echten Board in der Fortbildung brauchst du es.

> [!mehr]- Wie sieht eine LED mit Widerstand auf dem Steckbrett aus?
> 1. Widerstand von Fünferreihe 3 nach Fünferreihe 7 (beide Beine in der Hälfte a–e).
> 2. LED: langes Bein in Fünferreihe 7, kurzes Bein in Fünferreihe 8.
> 3. Draht von **GPIO 25** in Fünferreihe 3, Draht von Fünferreihe 8 zur **GND-Schiene**, und die GND-Schiene
>    mit einem GND-Pin des Boards verbinden.
>
> Der Strom fließt dann: GPIO 25 → Fünferreihe 3 → Widerstand → Fünferreihe 7 → LED → Fünferreihe 8 → GND.

> [!tipp] Für deinen Unterricht
> Lass die Verbindungen vor dem ersten Aufbau mit einem Bild oder einem Durchgangsprüfer entdecken.
> Bewährt hat sich: GND immer an dieselbe Schiene. Funktioniert eine Schaltung nicht, liegt es meist am
> Stecken – nicht am Programm.
