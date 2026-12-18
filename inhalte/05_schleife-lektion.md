Stell dir vor, Kubi soll zehnmal hintereinander „einen Schritt gehen und sich drehen“. Du könntest
die beiden Zeilen zehnmal untereinander schreiben. Das ist mühsam, unübersichtlich und fehleranfällig.
Programme können etwas viel Besseres: **wiederholen**.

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
- Alles, was wiederholt werden soll, ist **eingerückt** – um 4 Leerzeichen (oder einmal die
  Tab-Taste). Diese eingerückten Zeilen nennt man den **Schleifenrumpf**.
- Die erste Zeile, die wieder ganz links beginnt (`kubi.sage(…)`), gehört **nicht** mehr zur
  Schleife. Sie wird erst ausgeführt, wenn alle Wiederholungen fertig sind.

> [!merke] Einrückung hat in Python eine Bedeutung
> In vielen Sprachen ist Einrückung nur Schmuck. In Python legt sie fest, was zusammengehört.
> Rückt man `kubi.sage(…)` oben ein, sagt Kubi viermal „Fertig!“.

Der Editor hilft dir: Nach einer Zeile mit Doppelpunkt rückt er beim Drücken der Eingabetaste
automatisch ein. Mit der Rücktaste nimmst du eine Stufe Einrückung wieder weg.

## Die Zählvariable

Das `i` in `for i in range(4)` ist eine **Zählvariable**. Sie zählt mit, im wievielten Durchlauf die
Schleife gerade ist – und zwar, wie in der Informatik üblich, **ab 0**:

```python
for i in range(4):
    print(i)        # gibt 0, 1, 2, 3 aus
```

Willst du von einer anderen Zahl an zählen, gibst du Anfang und Ende an. Das Ende ist dabei **nicht**
mehr dabei:

```python
for stufe in range(1, 4):
    print(stufe)    # gibt 1, 2, 3 aus
```

Den Namen der Zählvariable darfst du frei wählen – `stufe` ist oft verständlicher als `i`. Mit der
Zählvariable kann sich jeder Durchlauf ein wenig unterscheiden. Das brauchst du gleich bei der Treppe.

## Schleifen in Schleifen

Im Schleifenrumpf darf wieder eine Schleife stehen. Die innere Schleife läuft dann bei **jedem**
Durchlauf der äußeren komplett durch:

```python
for reihe in range(2):
    for i in range(3):
        kubi.baue("stein")
```

Hier wird 2 × 3 = 6-mal gebaut. Die zweite Einrückungsstufe (8 Leerzeichen) zeigt, was zur inneren
Schleife gehört.

> [!tipp] Beim Programmieren
> Man kann die Variable der äußeren Schleife auch in der inneren Schleife verwenden, zum Beispiel in `range(…)`:
> ```python
> for j in range(1,4):
>     for i in range(j):
>         kubi.baue("stein")
> ```
> Beim ersten Durchlauf der äußeren Schleife ist `j` gleich 1, die innere Schleife baut einen Stein; beim zweiten
> Durchlauf zwei Steine, beim dritten drei.

> [!tipp] Für deinen Unterricht
> Die häufigste Fehlerquelle bei Schleifen ist die Einrückung: Eine Zeile ist zu viel oder zu wenig
> eingerückt. Lass vor dem Ausführen vorhersagen: „Was macht Kubi, und wie oft?“ – und dann
> überprüfen. Am Mikrocontroller wird dir die Schleife gleich wieder begegnen, etwa beim Blinken
> einer LED.
