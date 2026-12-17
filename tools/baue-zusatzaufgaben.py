#!/usr/bin/env python3
"""Erzeugt die Zusatzaufgaben als kubix-Aufgabendateien: inhalte/aufgaben/<id>.kubix.json

    python3 tools/baue-zusatzaufgaben.py

Das Format ist das von kubix (``kubix/datei.py``) – die Dateien lassen sich also auch mit
kubix am Desktop oder im Aufgaben-Builder von Koalino öffnen. Jede Aufgabe wird geprüft:
Die Musterlösung muss sie lösen, ein leeres Programm darf es nicht.
"""
import json
import os
import sys

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIEL = os.path.join(WURZEL, "inhalte", "aufgaben")
sys.path[:0] = [os.path.join(WURZEL, "py"), os.path.join(WURZEL, "vendor", "kubix")]
sys.modules["pygame"] = None


def welt(breite, tiefe, max_hoehe=6, **felder):
    """Grasboden; ``felder``: {(x, y): ["gras", "stein", …]} überschreibt einzelne Felder."""
    spalten = [[["gras"] for _ in range(tiefe)] for _ in range(breite)]
    for (x, y), stapel in felder.get("felder", {}).items():
        spalten[x][y] = list(stapel)
    return {"breite": breite, "tiefe": tiefe, "max_hoehe": max_hoehe, "spalten": spalten}


def aufgabe(titel, konzept, text, loesung, welt_, figur, ziele, tipps=(), verlangt=()):
    return {
        "format": "kubix-aufgabe", "version": 1, "titel": titel, "konzept": konzept,
        "text": text.strip(), "loesung": loesung.lstrip("\n"), "tipps": list(tipps),
        "verlangt": list(verlangt), "welt": welt_, "figur": figur, "ziele": ziele,
    }


AUFGABEN = {}

# --- Reihenfolge -------------------------------------------------------------------------------
AUFGABEN["k2b"] = aufgabe(
    "Der Umweg", "Reihenfolge von Befehlen",
    """
Eine hohe **Steinmauer** steht zwischen Kubi und dem **goldenen Feld**. Kubi kann nicht darüber
steigen – nur ganz oben am Rand der Welt ist ein Durchgang.

Plane den Weg, bevor du schreibst: Wohin muss Kubi zuerst? Wann muss sich Kubi drehen, und in welche
Richtung? Schreibe dann die Befehle in der richtigen **Reihenfolge** auf.
""",
    """
figur.drehe_links()
figur.gehe(2)
figur.drehe_rechts()
figur.gehe(6)
figur.drehe_rechts()
figur.gehe(2)
""",
    welt(7, 5, felder={**{(3, y): ["gras", "stein", "stein"] for y in range(1, 5)}, (6, 2): ["gold"]}),
    {"x": 0, "y": 2, "richtung": "osten"},
    [{"art": "steht_auf", "x": 6, "y": 2}],
    tipps=("Kubi schaut am Anfang nach rechts unten. Nach `drehe_links()` schaut Kubi nach rechts oben.",
           "Der Weg hat drei gerade Stücke: 2 Felder hinauf, 6 Felder hinüber, 2 Felder hinunter."),
)

# --- Schleife ----------------------------------------------------------------------------------
AUFGABEN["k5b"] = aufgabe(
    "Der Zaun", "Schleife (for)",
    """
Kubi soll einen **Zaun aus Holz** bauen: auf den fünf Feldern **links neben** dem Weg, also auf der
hinteren Reihe, je einen Holzblock.

Für jedes Zaunstück macht Kubi dasselbe: nach links drehen, bauen, zurückdrehen, einen Schritt gehen.
Schreibe diese vier Befehle nur **einmal** und lass sie mit einer `for`-Schleife wiederholen.
""",
    """
for i in range(5):
    figur.drehe_links()
    figur.baue("holz")
    figur.drehe_rechts()
    figur.gehe()
""",
    welt(7, 3),
    {"x": 0, "y": 1, "richtung": "osten"},
    [*({"art": "material", "x": x, "y": 0, "material": "holz",
        "meldung": f"Auf Feld ({x}|0) fehlt noch ein Zaunstück aus Holz."} for x in range(5)),
     *({"art": "bloecke", "x": x, "y": 0, "anzahl": 1,
        "meldung": f"Auf Feld ({x}|0) soll genau ein Holzblock liegen."} for x in range(5))],
    tipps=("Was gehört zu einem Zaunstück? Diese Zeilen kommen eingerückt unter das `for`.",
           "Fünf Zaunstücke: `for i in range(5):`"),
    verlangt=("schleife",),
)

# --- Bedingung ---------------------------------------------------------------------------------
AUFGABEN["k6b"] = aufgabe(
    "Bäche überqueren", "Bedingung (if)",
    """
Auf dem Weg zum **goldenen Feld** fließen Bäche. Kubi soll **selbst entscheiden**, ob vor ihm
Wasser ist – und nur dann eine Brücke bauen:

```python
if figur.material_vorne() == "wasser":
    figur.baue("holz")
```

`material_vorne()` sagt, woraus das Feld vor Kubi besteht. Mit `==` vergleichst du zwei Werte.
Kombiniere die Bedingung mit einer Schleife, die Kubi Schritt für Schritt nach vorne bringt.
""",
    """
for i in range(9):
    if figur.material_vorne() == "wasser":
        figur.baue("holz")
    figur.gehe()
""",
    welt(10, 3, felder={**{(x, y): ["wasser"] for x in (2, 5, 6) for y in range(3)}, (9, 1): ["gold"]}),
    {"x": 0, "y": 1, "richtung": "osten"},
    [{"art": "steht_auf", "x": 9, "y": 1}],
    tipps=("In jedem Schleifendurchlauf: erst nachsehen (und vielleicht bauen), dann gehen. "
           "Das `figur.gehe()` gehört also nicht unter das `if`.",
           "Zum goldenen Feld sind es 9 Schritte."),
    verlangt=("schleife", "bedingung"),
)

# --- Variable ----------------------------------------------------------------------------------
AUFGABEN["k7b"] = aufgabe(
    "Schritte zählen", "Variable",
    """
Kubi soll bis zur **Mauer** gehen und dabei die **Schritte zählen**. Vor der Mauer bleibt Kubi
stehen und sagt die Anzahl mit `figur.sage(…)`.

Du brauchst eine Variable, die bei 0 anfängt und bei jedem Schritt um 1 größer wird, und eine
`while`-Schleife, die läuft, solange vor Kubi frei ist (`figur.vorne_frei()`).
""",
    """
schritte = 0
while figur.vorne_frei():
    figur.gehe()
    schritte = schritte + 1
figur.sage(schritte)
""",
    welt(10, 3, felder={(7, y): ["gras", "stein", "stein"] for y in range(3)}),
    {"x": 0, "y": 1, "richtung": "osten"},
    [{"art": "steht_auf", "x": 6, "y": 1, "meldung": "Kubi soll direkt vor der Mauer stehen bleiben."},
     {"art": "sagt", "text": "6", "meldung": "Kubi soll am Ende sagen, wie viele Schritte es waren."}],
    tipps=("`schritte = schritte + 1` gehört eingerückt in die Schleife – direkt nach `figur.gehe()`.",
           "Das `figur.sage(schritte)` steht nach der Schleife, also nicht eingerückt."),
    verlangt=("schleife",),
)

# --- Funktion ----------------------------------------------------------------------------------
AUFGABEN["k8b"] = aufgabe(
    "Die Mauer", "Funktion",
    """
Kubi soll links neben dem Weg eine **Mauer aus Ziegeln** bauen: vier Säulen nebeneinander, jede
**2 Blöcke hoch**.

Schreibe zuerst eine Funktion `saeule()`, die eine Säule links neben Kubi baut (drehen, zweimal
bauen, zurückdrehen). Rufe sie dann in einer Schleife viermal auf – mit einem Schritt dazwischen.
""",
    """
def saeule():
    figur.drehe_links()
    figur.baue("ziegel")
    figur.baue("ziegel")
    figur.drehe_rechts()

for i in range(4):
    saeule()
    figur.gehe()
""",
    welt(6, 3),
    {"x": 0, "y": 1, "richtung": "osten"},
    [*({"art": "bloecke", "x": x, "y": 0, "anzahl": 2,
        "meldung": f"Auf Feld ({x}|0) soll eine Säule aus 2 Blöcken stehen."} for x in range(4)),
     *({"art": "material", "x": x, "y": 0, "material": "ziegel",
        "meldung": f"Die Säule auf Feld ({x}|0) soll aus Ziegel („ziegel“) sein."} for x in range(4))],
    tipps=("Eine Funktion beginnt mit `def saeule():` – alles, was dazugehört, ist eingerückt.",
           "Die Funktion allein tut nichts. Erst `saeule()` (mit Klammern) führt sie aus."),
    verlangt=("funktion",),
)


def pruefe(nr, daten):
    import laeufer
    leer = json.loads(laeufer.lauf("", daten=daten))
    assert not leer["bewertung"]["geloest"], f"{nr}: leeres Programm löst die Aufgabe"
    r = json.loads(laeufer.lauf(daten["loesung"], daten=daten))
    assert r["fehler"] is None, f"{nr}: Musterlösung bricht ab: {r['fehler']}"
    assert r["bewertung"]["geloest"], f"{nr}: Musterlösung löst nicht: {r['bewertung']['hinweis']}"


def main():
    os.makedirs(ZIEL, exist_ok=True)
    for nr, daten in AUFGABEN.items():
        pruefe(nr, daten)
        with open(os.path.join(ZIEL, f"{nr}.kubix.json"), "w", encoding="utf-8") as f:
            json.dump(daten, f, ensure_ascii=False, indent=1)
        print(f"✓ {nr}: {daten['titel']}")


if __name__ == "__main__":
    main()
