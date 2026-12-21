Auf einem **Steckbrett** (englisch *breadboard*) baust du Schaltungen ohne Löten: Du steckst Bauteile und
Drähte in die Löcher, und ein Teil der Löcher ist innen verbunden.

![Aufbau eines Steckbretts](bilder/steckbrett.svg)

Was verbunden ist, zeigt das Bild: die fünf Löcher einer **Spalte**, getrennt durch den **Mittelsteg**,
und die langen **Schienen** am Rand – dort legt man gern GND an.

> [!achtung] Jedes Bein in eine andere Spalte
> Stecken beide Beine einer LED (oder eines Widerstands) in derselben Spalte, sind sie **überbrückt**:
> Der Strom fließt außen herum, das Bauteil bleibt wirkungslos. BoardLab weist dich darauf hin.

## In BoardLab

Zieh das **Steckbrett** aus der Leiste links auf die Zeichenfläche. Lässt du eine LED oder einen
Widerstand darüber los,
[[rastet das Bauteil ein::Die Beine sitzen dann in den Löchern, und die Verbindungen ergeben sich von selbst.]].
In den Aufgaben ist das Steckbrett freiwillig – am echten Board in der Fortbildung brauchst du es.

> [!mehr]- Wie sieht eine LED mit Widerstand auf dem Steckbrett aus?
> 1. Widerstand von Spalte 3 nach Spalte 7 (beide in Reihe a–e).
> 2. LED: langes Bein in Spalte 7, kurzes Bein in Spalte 8.
> 3. Draht von **GPIO 25** in Spalte 3, Draht von Spalte 8 zur **GND-Schiene**, und die GND-Schiene
>    mit einem GND-Pin des Boards verbinden.
>
> Der Strom fließt dann: GPIO 25 → Spalte 3 → Widerstand → Spalte 7 → LED → Spalte 8 → GND.

> [!tipp] Für deinen Unterricht
> Lass die Verbindungen vor dem ersten Aufbau mit einem Bild oder einem Durchgangsprüfer entdecken.
> Bewährt hat sich: GND immer an dieselbe Schiene. Funktioniert eine Schaltung nicht, liegt es meist am
> Stecken – nicht am Programm.
