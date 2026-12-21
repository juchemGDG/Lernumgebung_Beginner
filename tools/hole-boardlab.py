#!/usr/bin/env python3
"""Übernimmt BoardLab in die Lernumgebung (Ordner vendor/boardlab, wird eingecheckt).

    python3 tools/hole-boardlab.py [PFAD_ZU_BOARDLAB]      (Standard: ../boardlab)

Kopiert index.html, alle *.js und LICENSE – ohne pyodide/ – sowie coi-serviceworker.js in den
Wurzelordner der Lernumgebung (die Lernumgebung
gibt BoardLab ihre eigene Pyodide-Kopie mit: ?pyodide=../../pyodide/).
BoardLab läuft eingebettet im Lernmodus (siehe lernmodus.js in BoardLab).
Nie von Hand ändern – Änderungen gehören nach BoardLab.
"""
import json
import os
import shutil
import subprocess
import sys

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(WURZEL, "..", "boardlab"))
ZIEL = os.path.join(WURZEL, "vendor", "boardlab")


def main():
    if not os.path.isfile(os.path.join(QUELLE, "lernmodus.js")):
        sys.exit(f"Kein BoardLab mit Lernmodus gefunden unter {QUELLE}")
    shutil.rmtree(ZIEL, ignore_errors=True)
    os.makedirs(ZIEL)
    dateien = [n for n in sorted(os.listdir(QUELLE))
               if (n.endswith(".js") or n in ("index.html", "LICENSE")) and not n.startswith("._")]
    for n in dateien:
        shutil.copyfile(os.path.join(QUELLE, n), os.path.join(ZIEL, n))
    # Der Service Worker für Cross-Origin-Isolation (Webspace ohne eigene Header) muss im Wurzelordner
    # der Lernumgebung liegen, damit er alle Seiten abdeckt – auch das eingebettete BoardLab.
    shutil.copyfile(os.path.join(QUELLE, "coi-serviceworker.js"), os.path.join(WURZEL, "coi-serviceworker.js"))
    try:
        stand = subprocess.run(["git", "-C", QUELLE, "describe", "--always", "--dirty"],
                               capture_output=True, text=True, check=True).stdout.strip()
        zweig = subprocess.run(["git", "-C", QUELLE, "rev-parse", "--abbrev-ref", "HEAD"],
                               capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        stand, zweig = "unbekannt", "unbekannt"
    with open(os.path.join(ZIEL, "stand.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump({"git": stand, "zweig": zweig, "dateien": dateien}, f, ensure_ascii=False, indent=1)
    print(f"BoardLab ({zweig} {stand}) übernommen: {len(dateien)} Dateien")


if __name__ == "__main__":
    main()
