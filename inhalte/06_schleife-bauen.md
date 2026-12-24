Bei der Brücke kam auf jedes Feld **ein** Block. Kubi kann aber auch mehrere Blöcke auf **dasselbe** Feld
bauen – sie stapeln sich.

## Ein Turm aus Steinen

> [!programm]
> ```python
> kubi.baue("stein")
> kubi.baue("stein")
> kubi.baue("stein")
> ```
> ![Vor Kubi steht ein Turm aus drei Steinen. Die Marken 1 bis 3 zeigen, welche Zeile welchen Stein gebaut hat – der erste liegt unten](bilder/kubi-turm.png)

- Kubi baut immer auf das Feld **direkt vor sich** und bleibt dabei stehen.
- Liegt dort schon ein Stein, kommt der nächste **obendrauf**. So kannst du viele Steine
  übereinander bauen.

## Hinaufsteigen

Mit `kubi.gehe()` steigt Kubi auch nach oben, aber immer nur **eine Stufe** auf einmal. Ein einzelner
Stein ist kein Problem. Der Turm im Bild ist zu hoch: Dafür braucht Kubi eine Treppe.

> [!merke] Große Aufgaben zerlegen
> Eine Treppe ist auf einmal ganz schön viel. Deshalb baust du sie in drei kleinen Aufgaben:
>
> 1. **einen** Turm bauen
> 2. die Treppe Stufe für Stufe bauen
> 3. dein Programm mit Schleifen kürzer machen

> [!mehr]- Wie sieht der Turm als Ablaufplan aus?
> Dreimal steht derselbe Block untereinander. Wo du das siehst, lohnt sich eine **Schleife**.
>
> ![Programmablaufplan: Start, baue einen Stein, dann baue einen Stein, dann baue einen Stein, Stop.](bilder/pap-schleife-bauen.svg)

> [!tipp] Für deinen Unterricht
> Eine Aufgabe in **Teilprobleme** zu zerlegen, fällt am Anfang oft schwerer als das Programmieren selbst.
> Hilfreich ist die Frage: „Was ist der erste kleine Schritt, den du schon kannst?“ Lass die Treppe
> vorher mit Holzwürfeln oder Steckwürfeln nachbauen und jeden Handgriff laut ansagen.
