Soll Kubi viermal dasselbe tun, müsstest du die Zeilen viermal untereinander schreiben. Programme
können das besser: **wiederholen**.

## Die for-Schleife

> [!programm]
> ```python
> for i in range(4):
>     kubi.gehe(2)
>     kubi.drehe_rechts()
> kubi.sage("Fertig!")
> ```
> ![Kubi läuft ein Quadrat: viermal zwei Felder gehen und rechts drehen, die Marken 1 bis 4 zählen die Durchgänge. Danach sagt Kubi „Fertig!“](bilder/kubi-schleife.png)

So liest man das: „**Wiederhole 4-mal:** gehe zwei Felder und drehe dich nach rechts. Danach sage
‚Fertig!‘.“ Kubi läuft ein Quadrat – die Marken im Bild zählen die Durchgänge.

Drei Dinge sind wichtig:

- Die erste Zeile endet mit einem **Doppelpunkt** `:`.
- Alles, was wiederholt werden soll, ist [[**eingerückt**::um 4 Leerzeichen oder einmal die Tab-Taste. Der Editor hilft: Nach einer Zeile mit Doppelpunkt rückt er beim Drücken der Eingabetaste automatisch ein; mit der Rücktaste nimmst du eine Stufe wieder weg. Mehrere Zeilen auf einmal: markieren und Tab drücken, zurück mit Umschalt + Tab. Python erlaubt auch andere Tiefen, zum Beispiel 2 Leerzeichen – wichtig ist nur, dass alle Zeilen eines Blocks gleich tief eingerückt sind.]].
  Diese Zeilen heißen **Schleifenrumpf**.
- Die erste Zeile, die wieder [[ganz links::ohne Leerzeichen davor]] beginnt, gehört **nicht** mehr zur
  Schleife. Sie wird erst ausgeführt, wenn alle Durchgänge fertig sind.

> [!merke] Einrückung hat in Python eine Bedeutung
> Sie legt fest, was zusammengehört. Rückt man `kubi.sage(…)` oben ein, sagt Kubi viermal „Fertig!“.

> [!mehr]- Wie sieht die Schleife als Ablaufplan aus?
> Anfang und Ende der Schleife sind eigene, gelbe Blöcke. Was dazwischen steht, wird wiederholt – im Programm ist
> genau das **eingerückt**.
>
> ![Programmablaufplan: Start, Schleife „Wiederhole 4-mal“ (gehe 2 Schritte, dann drehe nach rechts), dann sage „Fertig!“, Stop.](bilder/pap-schleife-lektion.svg)

> [!tipp] Für deinen Unterricht
> Die häufigste Fehlerquelle bei Schleifen ist die Einrückung. Lass vor dem Ausführen vorhersagen: „Was
> macht Kubi, und wie oft?“ – und dann überprüfen.
