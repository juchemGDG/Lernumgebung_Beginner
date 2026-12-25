#!/usr/bin/env python3
"""Erzeugt die eigenen Aufgaben (Zusatzaufgaben, die drei Schritte der Treppe, die while-Übungen und die Vorübungen zu den
Aufgaben 7 und 8) als kubix-Aufgabendateien: inhalte/aufgaben/<id>.kubix.json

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
import laeufer  # noqa: E402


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
Eine hohe **Steinmauer** versperrt den Weg zum **goldenen Feld**. Nur ganz oben am Rand der Welt ist ein
Durchgang.

Plane erst den Weg: Wann muss sich Kubi drehen, und in welche Richtung?
""",
    """
kubi.drehe_links()
kubi.gehe(2)
kubi.drehe_rechts()
kubi.gehe(6)
kubi.drehe_rechts()
kubi.gehe(2)
""",
    welt(7, 5, felder={**{(3, y): ["gras", "stein", "stein"] for y in range(1, 5)}, (6, 2): ["gold"]}),
    {"x": 0, "y": 2, "richtung": "osten"},
    [{"art": "steht_auf", "x": 6, "y": 2}],
    tipps=("Kubi schaut am Anfang nach rechts unten. Nach `drehe_links()` schaut Kubi nach rechts oben.",
           "Der Weg hat drei gerade Stücke: 2 Felder hinauf, 6 Felder hinüber, 2 Felder hinunter."),
)

# --- Schleife: die Treppe in drei Schritten (Pflicht, statt Aufgabe 5 aus kubix) ------------------
AUFGABEN["k5-turm"] = aufgabe(
    "Ein Turm", "Schleife mit Bauen",
    """
Baue direkt vor Kubi einen **Turm aus 4 Steinen**. Kubi bleibt dabei stehen.

In der Lektion stand für jeden Stein eine eigene Zeile. Mit einer `for`-Schleife genügt es, den Befehl
**einmal** zu schreiben.
""",
    """
for i in range(4):
    kubi.baue("stein")
""",
    welt(4, 4),
    {"x": 1, "y": 2, "richtung": "norden"},
    [{"art": "bloecke", "x": 1, "y": 1, "anzahl": 4,
      "meldung": "Direkt vor Kubi soll ein Turm aus genau 4 Steinen stehen."},
     {"art": "material", "x": 1, "y": 1, "material": "stein",
      "meldung": "Der Turm soll aus Stein („stein“) sein."}],
    tipps=("Was wird wiederholt? Nur `kubi.baue(\"stein\")`. Diese Zeile kommt eingerückt unter das `for`.",
           "Wie oft? So oft, wie der Turm Steine hat: `for i in range(4):`"),
    verlangt=("schleife",),
)

# Welt und Ziele wie in kubix' Aufgabe 5; die Meldungen führen Turm für Turm nach oben.
TREPPE_WELT = welt(8, 5, 8, felder={(4, 2): ["gras", "stein", "stein", "stein", "gold"]})
TREPPE_FIGUR = {"x": 0, "y": 2, "richtung": "osten"}
TREPPE_ZIELE = [
    {"art": "bloecke", "x": 1, "y": 2, "anzahl": 1,
     "meldung": "Die erste Stufe, gleich neben Kubis Startfeld, soll genau 1 Stein hoch sein. "
                "Ist sie höher? Dann fehlt nach dem ersten Stein ein kubi.gehe()."},
    {"art": "bloecke", "x": 2, "y": 2, "anzahl": 2,
     "meldung": "Die erste Stufe stimmt. Auf dem Feld dahinter soll ein Turm aus genau 2 Steinen stehen."},
    {"art": "bloecke", "x": 3, "y": 2, "anzahl": 3,
     "meldung": "Die ersten beiden Stufen stimmen. Auf dem Feld dahinter soll ein Turm aus genau 3 Steinen stehen."},
    {"art": "steht_auf", "x": 4, "y": 2,
     "meldung": "Die Treppe ist fertig. Jetzt muss Kubi noch bis auf das goldene Feld steigen."},
]

AUFGABEN["k5-stufen"] = aufgabe(
    "Stufe für Stufe", "Eine Aufgabe zerlegen",
    """
Kubi soll auf das **goldene Feld**. Es liegt auf einer Plattform, 4 Blöcke hoch, und Kubi steigt immer nur
**eine Stufe** auf einmal. Baue eine Treppe aus drei Türmen: **1**, **2** und **3** Steine hoch.

Bei jedem Turm tut Kubi dasselbe:

1. den Turm auf das Feld vor sich bauen – Stein für Stein übereinander,
2. mit `kubi.gehe()` hinaufsteigen.

Beginne nur mit dem **ersten** Turm und führe dein Programm aus. Klappt das, schreibe den nächsten Turm
darunter. Dein Programm darf ruhig lang werden – kürzer machst du es in der nächsten Aufgabe.
""",
    """
kubi.baue("stein")
kubi.gehe()

kubi.baue("stein")
kubi.baue("stein")
kubi.gehe()

kubi.baue("stein")
kubi.baue("stein")
kubi.baue("stein")
kubi.gehe()

kubi.gehe()
""",
    TREPPE_WELT, TREPPE_FIGUR, TREPPE_ZIELE,
    tipps=("Der erste Turm ist nur ein Stein: `kubi.baue(\"stein\")`, dann `kubi.gehe()`. Jetzt steht Kubi "
           "eine Stufe höher.",
           "Für den zweiten Turm schreibst du `kubi.baue(\"stein\")` zweimal, dann wieder `kubi.gehe()`. "
           "Für den dritten dreimal.",
           "Vom dritten Turm ist die Plattform nur noch eine Stufe höher. Dafür genügt ein letztes `kubi.gehe()`."),
)

AUFGABEN["k5"] = aufgabe(
    "Kurz mit zwei Schleifen", "Schleife mit Zähler",
    """
Noch einmal die Treppe zum **goldenen Feld**: drei Türme, **1**, **2** und **3** Steine hoch. Stufe für Stufe geschrieben
steht im Programm dreimal fast das Gleiche: Turm bauen, hinaufsteigen. Nur die Höhe ändert sich – und genau so zählt `hoehe`.

Übernimm dieses Gerüst und ersetze jeden Kommentar durch **genau eine** Zeile:

```python
for hoehe in range(1, 4):
    # hier fehlt noch eine for-Schleife: so oft, wie hoehe angibt
        # einen Stein bauen
    # auf den Turm steigen
# auf das goldene Feld steigen
```

Die zweite `for`-Schleife baut den Turm. Sie steht **in** der ersten Schleife.
""",
    """
for hoehe in range(1, 4):
    for i in range(hoehe):
        kubi.baue("stein")
    kubi.gehe()
kubi.gehe()
""",
    TREPPE_WELT, TREPPE_FIGUR, TREPPE_ZIELE,
    tipps=("Einen Turm aus 4 Steinen hast du mit `for i in range(4):` gebaut. Hier steht statt der 4 der Name "
           "`hoehe`: `for i in range(hoehe):`",
           "Geh die Durchgänge einzeln durch. `hoehe` ist 1: einen Stein bauen, gehen. `hoehe` ist 2: zwei Steine "
           "bauen, gehen. `hoehe` ist 3: drei Steine bauen, gehen.",
           "Prüfe die Einrückung: `kubi.baue(\"stein\")` steht zwei Stufen weit innen (8 Leerzeichen), das erste "
           "`kubi.gehe()` eine Stufe (4 Leerzeichen), das letzte ganz links."),
    verlangt=("schleife",),
)

# --- Schleife: Zusatzaufgabe -------------------------------------------------------------------
AUFGABEN["k5b"] = aufgabe(
    "Der Zaun", "Schleife (for)",
    """
Kubi soll **links neben** dem Weg einen **Zaun aus Holz** bauen: auf fünf Feldern je einen Holzblock.

Für jedes Zaunstück macht Kubi dasselbe: nach links drehen, bauen, zurückdrehen, einen Schritt gehen.
Schreibe das nur **einmal** und wiederhole es mit einer `for`-Schleife.
""",
    """
for i in range(5):
    kubi.drehe_links()
    kubi.baue("holz")
    kubi.drehe_rechts()
    kubi.gehe()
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

# --- while-Schleife (Pflicht): erst nur while, dann while not – beides braucht danach Aufgabe 6 ------
# Die Mauern stehen bei jedem Ausführen woanders bzw. sind verschieden hoch (kurs.js: zufall, ZUFALL in py/laeufer.py),
# sonst wäre Abzählen einfacher als while. Die Datei enthält nur die Welt beim Öffnen.
AUFGABEN["solange-mauer"] = laeufer.mit_mauern(aufgabe(
    "Bis zur Mauer", "Schleife (while)",
    """
Kubi soll auf das **goldene Feld**. Der Weg: geradeaus bis zur Mauer, nach **links** drehen und wieder geradeaus bis
zur nächsten Mauer.

Die Mauern stehen **bei jedem Ausführen woanders**. Schritte abzählen hilft also nicht: Kubi muss mit `while` selbst
nachsehen.

Beginne mit dem Weg bis zur **ersten** Mauer und führe dein Programm aus. Klappt das, schreibe den Rest darunter.
""",
    """
while kubi.vorne_frei():
    kubi.gehe()
kubi.drehe_links()
while kubi.vorne_frei():
    kubi.gehe()
""",
    welt(7, 7), {"x": 6, "y": 6, "richtung": "norden"},
    [{"art": "steht_auf", "x": 0, "y": 0,
      "meldung": "Kubi steht noch nicht auf dem goldenen Feld. Kommt Kubi schon bis zur ersten Mauer? Dann fehlt noch: "
                 "nach links drehen und wieder gehen, solange vorne frei ist."}],
    tipps=("Bis zur ersten Mauer: `while kubi.vorne_frei():` und darunter eingerückt `kubi.gehe()`.",
           "`kubi.drehe_links()` kommt erst **nach** der Schleife, also ganz links ohne Einrückung.",
           "Nach dem Drehen brauchst du dieselbe Schleife noch einmal. Dein Programm hat dann zwei Zeilen mit `while`."),
    verlangt=("schleife",),
), ecke=3, ende=2)

AUFGABEN["solange-weg"] = laeufer.mit_hoher_mauer(aufgabe(
    "Den Weg freiräumen", "Schleife (while not)",
    """
Direkt vor Kubi steht eine Mauer, dahinter liegt das **goldene Feld**. Wie hoch die Mauer ist, ändert sich **bei jedem
Ausführen**.

`kubi.baue_ab()` nimmt den obersten Stein weg. Kubi soll abbauen, **solange** der Weg **nicht** frei ist, und danach
3 Schritte bis zum goldenen Feld gehen.

Der unterste Stein darf stehen bleiben: Eine Stufe schafft Kubi.
""",
    """
while not kubi.vorne_frei():
    kubi.baue_ab()
kubi.gehe(3)
""",
    welt(3, 5, 8), {"x": 1, "y": 4, "richtung": "norden"},
    [{"art": "steht_auf", "x": 1, "y": 1}],
    tipps=("Die Schleife beginnt wie in der Lektion: `while not kubi.vorne_frei():`",
           "Wiederholt wird nur `kubi.baue_ab()`. Das Gehen kommt danach und steht ganz links: `kubi.gehe(3)`."),
    verlangt=("schleife",),
), hoehe=4)

# --- Bedingung ---------------------------------------------------------------------------------
# Im Kurs liegen die Bäche bei jedem Ausführen woanders (kurs.js: zufall: 'baeche', ZUFALL in py/laeufer.py). Die Datei
# enthält die Welt beim Öffnen der Aufgabe; in kubix selbst bleibt es bei dieser.
AUFGABEN["k6b"] = laeufer.mit_baechen(aufgabe(
    "Bäche überqueren", "Bedingung (if / while)",
    """
Auf dem Weg zum **goldenen Feld** fließen Bäche – **bei jedem Ausführen woanders**. Dein Programm kann also nicht
vorher wissen, wo Kubi eine Brücke braucht. Kubi muss vor jedem Schritt **selbst nachsehen**:

```python
if kubi.material_vorne() == "wasser":
    kubi.baue("holz")
```

Kombiniere diese Bedingung mit einer Schleife: Kubi geht weiter, solange vorne noch **nicht** das goldene Feld liegt.
„Ist nicht gleich“ schreibst du `!=`.
""",
    """
while kubi.material_vorne() != "gold":
    if kubi.material_vorne() == "wasser":
        kubi.baue("holz")
    kubi.gehe()
kubi.gehe()
""",
    welt(10, 3, felder={(9, 1): ["gold"]}),
    {"x": 0, "y": 1, "richtung": "osten"},
    [{"art": "steht_auf", "x": 9, "y": 1}],
    tipps=("Die Schleife beginnt so: `while kubi.material_vorne() != \"gold\":`",
           "In jedem Durchgang: erst nachsehen und vielleicht bauen, dann gehen. Das `kubi.gehe()` gehört in die "
           "Schleife, aber nicht unter das `if`.",
           "Die Schleife endet, sobald das goldene Feld **vor** Kubi liegt. Für den letzten Schritt steht ganz links "
           "noch ein `kubi.gehe()`."),
    verlangt=("schleife", "bedingung"),
), nass=(2, 5, 6))

# --- Variable ----------------------------------------------------------------------------------
# Vorübung zu Aufgabe 7 (Stufen zählen): nur der Höhenvergleich, noch ohne Variable. Die Treppe hat bei jedem Ausführen
# verschieden viele Stufen (kurs.js: zufall: 'treppe').
AUFGABEN["k7-treppe"] = laeufer.mit_treppe(aufgabe(
    "Treppe hinauf", "Schleife mit Vergleich",
    """
Kubi soll die Treppe hinaufsteigen und auf dem **goldenen Feld** stehen bleiben, der letzten Stufe. Wie viele Stufen
es sind, ändert sich **bei jedem Ausführen**.

`kubi.vorne_frei()` hilft hier nicht: Hinter der letzten Stufe geht es eben weiter. Kubi vergleicht deshalb zwei Höhen:

- `kubi.hoehe_vorne()` ist die Höhe des Feldes **vor** Kubi,
- `kubi.hoehe_hier()` ist die Höhe des Feldes, auf dem Kubi **steht**.

Solange es vorne **höher** ist, kommt noch eine Stufe. „Größer als“ schreibst du `>`.
""",
    """
while kubi.hoehe_vorne() > kubi.hoehe_hier():
    kubi.gehe()
""",
    welt(8, 3, 8), {"x": 0, "y": 1, "richtung": "osten"},
    [{"art": "steht_auf", "x": 4, "y": 1,
      "meldung": "Kubi soll auf dem goldenen Feld stehen bleiben. Prüfe die Bedingung: Weiter geht es nur, solange es vorne "
                 "höher ist als hier."}],
    tipps=("Du brauchst nur zwei Zeilen: eine mit `while` und darunter eingerückt `kubi.gehe()`.",
           "Zwischen den beiden Höhen steht das Zeichen `>`. Links davon steht `kubi.hoehe_vorne()`, rechts davon "
           "`kubi.hoehe_hier()`."),
    verlangt=("schleife",),
), stufen=4)

AUFGABEN["k7b"] = aufgabe(
    "Schritte zählen", "Variable",
    """
Kubi soll bis zur **Mauer** gehen und dabei die **Schritte zählen**. Vor der Mauer bleibt Kubi
stehen und sagt die Anzahl mit `kubi.sage(…)`.

Du brauchst eine Variable, die bei jedem Schritt um 1 größer wird, und eine `while`-Schleife mit
`kubi.vorne_frei()`.
""",
    """
schritte = 0
while kubi.vorne_frei():
    kubi.gehe()
    schritte = schritte + 1
kubi.sage(schritte)
""",
    welt(10, 3, felder={(7, y): ["gras", "stein", "stein"] for y in range(3)}),
    {"x": 0, "y": 1, "richtung": "osten"},
    [{"art": "steht_auf", "x": 6, "y": 1, "meldung": "Kubi soll direkt vor der Mauer stehen bleiben."},
     {"art": "sagt", "text": "6", "meldung": "Kubi soll am Ende sagen, wie viele Schritte es waren."}],
    tipps=("`schritte = schritte + 1` gehört eingerückt in die Schleife – direkt nach `kubi.gehe()`.",
           "Das `kubi.sage(schritte)` steht nach der Schleife, also nicht eingerückt."),
    verlangt=("schleife",),
)

# --- Funktion ----------------------------------------------------------------------------------
# Vorübung zu Aufgabe 8 (Vier Türme): nur die Schleife in der Funktion, noch ohne Schleife um die Aufrufe und ohne Gehen.
AUFGABEN["k8-tuerme"] = aufgabe(
    "Türme auf Befehl", "Funktion mit Schleife",
    """
Kubi soll **zwei Türme** aus je 3 Ziegeln bauen: einen **vor** sich und einen **links** neben sich. Gehen muss Kubi
dafür nicht, nur sich drehen.

Bring Kubi zuerst den Befehl `turm()` bei. Statt dreimal `kubi.baue("ziegel")` steht in der Funktion eine Schleife:

```python
def turm():
    # hier fehlt noch eine for-Schleife: 3-mal
        # einen Ziegel bauen
```

Rufe `turm()` darunter **einmal** auf und führe dein Programm aus. Steht der erste Turm? Dann fehlen noch: nach links
drehen und den zweiten Turm bauen.
""",
    """
def turm():
    for i in range(3):
        kubi.baue("ziegel")

turm()
kubi.drehe_links()
turm()
""",
    welt(4, 4), {"x": 1, "y": 2, "richtung": "norden"},
    [{"art": "bloecke", "x": 1, "y": 1, "anzahl": 3,
      "meldung": "Direkt vor Kubi soll zuerst ein Turm aus genau 3 Ziegeln stehen. Hast du die Funktion mit turm() "
                 "auch aufgerufen?"},
     {"art": "bloecke", "x": 0, "y": 2, "anzahl": 3,
      "meldung": "Der erste Turm stimmt. Links neben Kubi soll noch ein Turm aus genau 3 Ziegeln stehen."},
     *({"art": "material", "x": x, "y": y, "material": "ziegel", "meldung": "Die Türme sollen aus Ziegel („ziegel“) sein."}
       for x, y in ((1, 1), (0, 2)))],
    tipps=("Die Schleife kennst du von der Treppe: `for i in range(3):`. Sie steht eingerückt unter `def turm():`, und "
           "`kubi.baue(\"ziegel\")` steht noch eine Stufe weiter innen.",
           "Die Aufrufe stehen **unter** der Funktion und ganz links: `turm()`, dann `kubi.drehe_links()`, dann noch "
           "einmal `turm()`."),
    verlangt=("schleife", "funktion"),
)

AUFGABEN["k8b"] = aufgabe(
    "Die Mauer", "Funktion",
    """
Kubi soll links neben dem Weg eine **Mauer aus Ziegeln** bauen: vier Säulen nebeneinander, jede
**2 Blöcke hoch**.

Schreibe eine Funktion `saeule()`, die eine Säule links neben Kubi baut (drehen, zweimal bauen,
zurückdrehen). Rufe sie in einer Schleife viermal auf – mit einem Schritt dazwischen.
""",
    """
def saeule():
    kubi.drehe_links()
    kubi.baue("ziegel")
    kubi.baue("ziegel")
    kubi.drehe_rechts()

for i in range(4):
    saeule()
    kubi.gehe()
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
    leer = json.loads(laeufer.lauf("", daten=daten))
    assert not leer["bewertung"]["geloest"], f"{nr}: leeres Programm löst die Aufgabe"
    r = json.loads(laeufer.lauf(daten["loesung"], daten=daten))
    assert r["fehler"] is None, f"{nr}: Musterlösung bricht ab: {r['fehler']}"
    assert r["bewertung"]["geloest"], f"{nr}: Musterlösung löst nicht: {r['bewertung']['hinweis']}"


def main():
    os.makedirs(ZIEL, exist_ok=True)
    for nr, daten in AUFGABEN.items():
        pruefe(nr, daten)
        with open(os.path.join(ZIEL, f"{nr}.kubix.json"), "w", encoding="utf-8", newline="\n") as f:
            json.dump(daten, f, ensure_ascii=False, indent=1)
        print(f"✓ {nr}: {daten['titel']}")


if __name__ == "__main__":
    main()
