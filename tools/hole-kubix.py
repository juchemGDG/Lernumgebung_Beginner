#!/usr/bin/env python3
"""Übernimmt kubix in die Lernumgebung (Ordner vendor/kubix, wird eingecheckt).

    python3 tools/hole-kubix.py [PFAD_ZU_KUBIX]      (Standard: ../kubix)

Kopiert das Paket kubix (ohne render.py, das pygame braucht) und schreibt
vendor/kubix/aufgaben.json: Texte, Tipps, verlangte Bausteine, Musterlösung und
die Startwelt jeder Aufgabe – damit die Aufgabenseite sofort etwas zeigen kann,
bevor Python im Browser geladen ist. Im Code der Texte, Tipps und Lösungen
wird aus „figur“ (Name in kubix) „kubi“ (Name in der Lernumgebung, siehe py/laeufer.py).
"""
import json
import re
import os
import shutil
import subprocess
import sys

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(WURZEL, "..", "kubix"))
ZIEL = os.path.join(WURZEL, "vendor", "kubix")
WEGLASSEN = {"render.py", "__main__.py"}


def kubi(text):
    """In der Lernumgebung heißt Kubi im Programm „kubi“ statt „figur“ (wie in kubix)."""
    return re.sub(r"\bfigur\b", "kubi", text)


def main():
    paket = os.path.join(QUELLE, "kubix")
    if not os.path.isfile(os.path.join(paket, "__init__.py")):
        sys.exit(f"Kein kubix gefunden unter {QUELLE}")

    shutil.rmtree(ZIEL, ignore_errors=True)
    os.makedirs(os.path.join(ZIEL, "kubix"))
    dateien = []
    for name in sorted(os.listdir(paket)):
        if name.endswith(".py") and not name.startswith("._") and name not in WEGLASSEN:
            shutil.copyfile(os.path.join(paket, name), os.path.join(ZIEL, "kubix", name))
            dateien.append(name)
    shutil.copyfile(os.path.join(QUELLE, "LICENSE"), os.path.join(ZIEL, "LICENSE"))

    sys.path.insert(0, QUELLE)
    sys.modules["pygame"] = None            # muss ohne pygame gehen
    import kubix
    from kubix import aufgaben as A

    bilder = []
    kubix.beobachte(lambda welt, bild: bilder.append(bild))
    aufgaben = []
    for a in A.AUFGABEN:
        bilder.clear()
        w = a.aufbau().welt
        start = bilder[-1]
        aufgaben.append({
            "nr": a.nr, "titel": a.titel, "konzept": a.konzept, "text": kubi(a.text),
            "tipps": [kubi(t) for t in a.tipps], "verlangt": list(a.verlangt), "loesung": kubi(a.loesung),
            # die fertig aufgebaute Welt – das erste Schlüsselbild zeigt nur den ersten Schritt des Aufbaus
            "welt": {"breite": w.breite, "tiefe": w.tiefe, "max_hoehe": w.max_hoehe,
                     "spalten": [[list(s) for s in spalte] for spalte in w._spalten]},
            "figuren": start["figuren"],
        })
    kubix.beobachte(None)

    try:
        stand = subprocess.run(["git", "-C", QUELLE, "describe", "--always", "--dirty"],
                               capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        stand = "unbekannt"
    info = {"version": kubix.__version__, "git": stand, "dateien": dateien, "aufgaben": aufgaben}
    with open(os.path.join(ZIEL, "aufgaben.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(info, f, ensure_ascii=False, indent=1)
    print(f"kubix {kubix.__version__} ({stand}) übernommen: {len(dateien)} Dateien, {len(aufgaben)} Aufgaben")


if __name__ == "__main__":
    main()
