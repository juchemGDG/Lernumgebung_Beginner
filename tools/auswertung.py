#!/usr/bin/env python3
"""Wertet exportierte Lernstand-Dateien der Erprobung aus (anonym, lokal, nur Standardbibliothek).

    python3 tools/auswertung.py ORDNER_ODER_DATEIEN… [--csv datei.csv]

Liest alle Lernstand-Dateien (lernstand-*.json), die Teilnehmende freiwillig abgegeben haben, und
schreibt je Schritt eine Übersicht als Markdown-Tabelle: wie viele ihn erledigt haben, wie viele
Anläufe und Tipps Aufgaben brauchten, wie oft die Musterlösung vor dem Lösen angesehen wurde und wie
der erste Quizdurchgang ausfiel. Dazu, bis wohin die Teilnehmenden gekommen sind.
Dateinamen und Programmcode werden nicht ausgegeben.
"""
import argparse
import csv
import json
import os
import re
import statistics
import sys

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORMAT = "lernumgebung-lernstand"


def lies_kurs(pfad=os.path.join(WURZEL, "js", "kurs.js")):
    """Schritte in Kursreihenfolge aus js/kurs.js: [(id, typ, titel, pflicht)]."""
    with open(pfad, encoding="utf-8") as f:
        text = f.read()
    schritte = []
    for m in re.finditer(r"\{ id: '([\w-]+)', typ: '(\w+)'([^}]*)\}", text):
        rest = m.group(3)
        titel = re.search(r"titel: '([^']*)'", rest)
        schritte.append((m.group(1), m.group(2), titel.group(1) if titel else m.group(1),
                         "pflicht: false" not in rest))
    return schritte


def lies_staende(pfade):
    staende, fehlerhaft = [], 0
    dateien = []
    for p in pfade:
        if os.path.isdir(p):
            dateien += [os.path.join(p, n) for n in sorted(os.listdir(p)) if n.endswith(".json") and not n.startswith("._")]
        else:
            dateien.append(p)
    for d in dateien:
        try:
            with open(d, encoding="utf-8") as f:
                roh = json.load(f)
            if roh.get("format") != FORMAT or not isinstance(roh.get("schritte"), dict):
                raise ValueError
            staende.append(roh)
        except (OSError, ValueError):
            fehlerhaft += 1
    return staende, fehlerhaft


def zahl(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0 else None


def werte_aus(kurs, staende):
    """Kennzahlen je Schritt (Liste von dicts in Kursreihenfolge)."""
    zeilen = []
    for sid, typ, titel, pflicht in kurs:
        eintraege = [s["schritte"][sid] for s in staende if isinstance(s["schritte"].get(sid), dict)]
        erledigt = [e for e in eintraege if e.get("erledigt") is True]
        z = {"id": sid, "typ": typ, "titel": titel, "pflicht": pflicht,
             "begonnen": len(eintraege), "erledigt": len(erledigt)}
        if typ == "aufgabe":
            laeufe = [zahl(e.get("versucheBisErfolg")) for e in erledigt]
            laeufe = [x for x in laeufe if x is not None]
            tipps = [zahl(e.get("tipps")) or 0 for e in eintraege]
            z["laeufe_median"] = statistics.median(laeufe) if laeufe else None
            z["laeufe_max"] = max(laeufe) if laeufe else None
            z["tipps_mittel"] = round(statistics.mean(tipps), 1) if tipps else None
            z["loesung_vorher"] = sum(1 for e in eintraege if e.get("loesungGesehen") is True)
        elif typ == "quiz":
            anteile = [zahl(e.get("ersterQuizAnteil")) for e in eintraege]
            anteile = [x for x in anteile if x is not None]
            z["quiz_erster_mittel"] = round(100 * statistics.mean(anteile)) if anteile else None
            z["quiz_erster_unter_75"] = sum(1 for a in anteile if a < 0.75)
        zeilen.append(z)
    return zeilen


def bis_wohin(kurs, staende):
    """Für jede Person der letzte erledigte Pflichtschritt in Kursreihenfolge -> Anzahl."""
    pflicht = [(sid, titel) for sid, _, titel, p in kurs if p]
    zaehler = {}
    for s in staende:
        letzter = "(noch nichts erledigt)"
        for sid, titel in pflicht:
            if isinstance(s["schritte"].get(sid), dict) and s["schritte"][sid].get("erledigt") is True:
                letzter = titel + f" ({sid})"
        zaehler[letzter] = zaehler.get(letzter, 0) + 1
    reihenfolge = ["(noch nichts erledigt)"] + [t + f" ({sid})" for sid, t in pflicht]
    return [(k, zaehler[k]) for k in reihenfolge if k in zaehler]


def leer(v):
    return "–" if v is None else str(v)


def als_markdown(zeilen, wohin, n, fehlerhaft):
    out = [f"# Auswertung der Erprobung\n", f"{n} Lernstand-Datei(en) ausgewertet"
           + (f", {fehlerhaft} unlesbar oder kein Lernstand" if fehlerhaft else "") + ".\n",
           "## Aufgaben\n",
           "| Schritt | | begonnen | erledigt | Läufe bis Erfolg (Median / max) | Tipps (Ø) | Lösung vorher angesehen |",
           "|---|---|---|---|---|---|---|"]
    for z in zeilen:
        if z["typ"] == "aufgabe":
            out.append(f"| {z['titel']} ({z['id']}) | {'' if z['pflicht'] else 'Zusatz'} | {z['begonnen']} | {z['erledigt']} | "
                       f"{leer(z['laeufe_median'])} / {leer(z['laeufe_max'])} | {leer(z['tipps_mittel'])} | {z['loesung_vorher']} |")
    out += ["\n## Quizze\n", "| Kapitel-Quiz | begonnen | bestanden | erster Durchgang (Ø %) | erster Durchgang unter 75 % |",
            "|---|---|---|---|---|"]
    for z in zeilen:
        if z["typ"] == "quiz":
            out.append(f"| {z['id']} | {z['begonnen']} | {z['erledigt']} | {leer(z['quiz_erster_mittel'])} | {z['quiz_erster_unter_75']} |")
    out += ["\n## Lektionen gelesen\n", "| Lektion | gelesen |", "|---|---|"]
    for z in zeilen:
        if z["typ"] == "lektion":
            out.append(f"| {z['titel']} ({z['id']}) | {z['erledigt']} |")
    out += ["\n## Bis wohin sind die Teilnehmenden gekommen?\n", "| zuletzt erledigter Pflichtschritt | Personen |", "|---|---|"]
    out += [f"| {k} | {v} |" for k, v in wohin]
    return "\n".join(out) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("pfade", nargs="+", help="Ordner oder Lernstand-Dateien")
    ap.add_argument("--csv", help="Kennzahlen je Schritt zusätzlich als CSV speichern")
    args = ap.parse_args(argv)
    kurs = lies_kurs()
    staende, fehlerhaft = lies_staende(args.pfade)
    if not staende:
        sys.exit("Keine Lernstand-Dateien gefunden.")
    zeilen = werte_aus(kurs, staende)
    print(als_markdown(zeilen, bis_wohin(kurs, staende), len(staende), fehlerhaft))
    if args.csv:
        felder = ["id", "typ", "titel", "pflicht", "begonnen", "erledigt", "laeufe_median", "laeufe_max",
                  "tipps_mittel", "loesung_vorher", "quiz_erster_mittel", "quiz_erster_unter_75"]
        with open(args.csv, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=felder, extrasaction="ignore")
            w.writeheader()
            w.writerows(zeilen)


if __name__ == "__main__":
    main()
