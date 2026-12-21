Soll Kubi zehnmal „einen Schritt gehen und sich drehen“, müsstest du die beiden Zeilen zehnmal
untereinander schreiben – mühsam, unübersichtlich und fehleranfällig. Programme können etwas viel
Besseres: **wiederholen**.

## Die for-Schleife

```python
for i in range(4):
    kubi.gehe()
    kubi.drehe_rechts()
kubi.sage("Fertig!")
```

So liest man das: „**Wiederhole 4-mal:** gehe einen Schritt und drehe dich nach rechts. Danach sage
‚Fertig!‘.“ Kubi läuft dabei ein kleines Quadrat.

Drei Dinge sind wichtig:

- Die erste Zeile endet mit einem **Doppelpunkt** `:`.
- Alles, was wiederholt werden soll, ist **eingerückt** – um 4 Leerzeichen oder einmal die Tab-Taste.
  Diese eingerückten Zeilen heißen **Schleifenrumpf**.
- Die erste Zeile, die wieder ganz links beginnt, gehört **nicht** mehr zur Schleife. Sie wird erst
  ausgeführt, wenn alle Wiederholungen fertig sind.

> [!merke] Einrückung hat in Python eine Bedeutung
> Sie legt fest, was zusammengehört. Rückt man `kubi.sage(…)` oben ein, sagt Kubi viermal „Fertig!“.

> [!mehr]- Wie hilft mir der Editor beim Einrücken?
> Nach einer Zeile mit Doppelpunkt rückt er beim Drücken der Eingabetaste automatisch ein. Mit der
> Rücktaste nimmst du eine Stufe Einrückung wieder weg.

> [!tipp] Für deinen Unterricht
> Die häufigste Fehlerquelle bei Schleifen ist die Einrückung: Eine Zeile ist zu viel oder zu wenig
> eingerückt. Lass vor dem Ausführen vorhersagen: „Was macht Kubi, und wie oft?“ – und dann
> überprüfen. Am Mikrocontroller wird dir die Schleife gleich wieder begegnen, etwa beim Blinken
> einer LED.
