#!/usr/bin/env python3
"""Wertet exportierte Lernstand-Dateien der Erprobung aus (anonym, lokal, nur Standardbibliothek).

    python3 tools/auswertung.py ORDNER_ODER_DATEIEN… [--csv datei.csv]

Liest alle Dateien, die Teilnehmende freiwillig abgegeben haben (Seite „Lernstand“ ▸ „Datei für die Auswertung
speichern“, auswertung-*.json; ein exportierter Lernstand geht auch), und schreibt einen Bericht als Markdown:

- wie lange Teil 1 und Teil 2 dauern,
- wo viele hängen (Grenzen: HAENGT) und was so leichtfällt, dass es freiwillig werden könnte (LEICHT),
- je Schritt: erledigt, übersprungen, Zeit, Läufe, Tipps, Musterlösung, erster Quizdurchgang,
- bis wohin die Teilnehmenden gekommen sind.

Dateinamen und Programmcode werden nicht ausgegeben.
"""
import argparse
import csv
import json
import os
import re
import statistics
import sys
from typing import NamedTuple

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORMATE = ("lernumgebung-lernstand", "lernumgebung-auswertung")
VIELE_LAEUFE = 5          # wie VIELE_VERSUCHE in js/fortschritt.js
WENIGE = 5                # darunter sind die Werte nur Hinweise, und nichts wird als „leicht“ vorgeschlagen

# Hier hängen viele: ab diesen Werten (Anteile an allen, die den Schritt begonnen haben)
HAENGT = {"tipps_mittel": 2, "loesung": 1 / 3, "offen": 1 / 4, "quiz_unter_75": 1 / 3, "minuten": 15}
# Leicht: höchstens so viele Läufe (Median), Tipps (Ø) und Minuten (Median), alle geschafft, niemand mit Musterlösung
LEICHT = {"laeufe_median": 2, "tipps_mittel": 0.3, "minuten": 4}


class Schritt(NamedTuple):
    id: str
    typ: str
    titel: str
    pflicht: bool = True
    teil: str = ""
    kapitel: str = ""
    ziel: str = ""                # Zielaufgabe des Kapitels (Abkürzung)
    viele: int = VIELE_LAEUFE     # ab so vielen Läufen gilt die Aufgabe als schwer


def lies_kurs(pfad=os.path.join(WURZEL, "js", "kurs.js")):
    """Schritte in Kursreihenfolge aus js/kurs.js (Liste von Schritt)."""
    with open(pfad, encoding="utf-8") as f:
        text = f.read().split("export const KURS", 1)[1]
    schritte, teil, kapitel, ziel = [], "", "", ""
    # Schritte stehen in einer Zeile { … }, Teile und Kapitel haben ihre id in einer eigenen (Teile weniger eingerückt)
    for m in re.finditer(r"\{ id: '([\w-]+)', typ: '(\w+)'([^}]*)\}|^( +)id: '([\w-]+)',$|^ +ziel: '([\w-]+)',$", text, re.M):
        if m[1]:
            titel, viele = re.search(r"titel: '([^']*)'", m[3]), re.search(r"vieleVersuche: (\d+)", m[3])
            schritte.append(Schritt(m[1], m[2], titel[1] if titel else m[1], "pflicht: false" not in m[3], teil, kapitel, ziel,
                                    int(viele[1]) if viele else VIELE_LAEUFE))
        elif m[6]:
            ziel = m[6]
        elif len(m[4]) < 8:
            teil = m[5]
        else:
            kapitel, ziel = m[5], ""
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
            if roh.get("format") not in FORMATE or not isinstance(roh.get("schritte"), dict):
                raise ValueError
            staende.append(roh)
        except (OSError, ValueError):
            fehlerhaft += 1
    return staende, fehlerhaft


def zahl(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0 else None


def eintrag(stand, sid):
    e = stand["schritte"].get(sid)
    return e if isinstance(e, dict) else {}


def fertig(stand, sid):
    return eintrag(stand, sid).get("erledigt") is True


def uebersprungen(kurs, stand):
    """Wie uebersprungen() in js/fortschritt.js: offene Pflichtschritte vor einer Zielaufgabe, die ohne Musterlösung gelöst ist."""
    weg = set()
    stelle = {s.id: i for i, s in enumerate(kurs)}
    for i, s in enumerate(kurs):
        if (s.ziel in stelle and i < stelle[s.ziel] and s.pflicht and fertig(stand, s.ziel) and not fertig(stand, s.id)
                and eintrag(stand, s.ziel).get("loesungGesehen") is not True):
            weg.add(s.id)
    return weg


def dauer(stand, sid, feld):
    alle = stand.get("dauer")
    e = alle.get(sid) if isinstance(alle, dict) else None
    return zahl(e.get(feld)) if isinstance(e, dict) else None


def minuten(werte):
    """Median in Minuten aus Sekunden, None ohne Werte."""
    werte = [w for w in werte if w]
    return round(statistics.median(werte) / 60, 1) if werte else None


def werte_aus(kurs, staende):
    """Kennzahlen je Schritt (Liste von dicts in Kursreihenfolge)."""
    zeilen = []
    weg = [uebersprungen(kurs, s) for s in staende]
    for s in kurs:
        personen = [p for p in staende if s.id in p["schritte"] and eintrag(p, s.id)]
        eintraege = [eintrag(p, s.id) for p in personen]
        erledigt = [e for e in eintraege if e.get("erledigt") is True]
        z = {"id": s.id, "typ": s.typ, "titel": s.titel, "pflicht": s.pflicht, "viele": s.viele, "ziel": s.id == s.ziel,
             "begonnen": len(eintraege), "erledigt": len(erledigt), "uebersprungen": sum(s.id in w for w in weg),
             # begonnen, aber weder geschafft noch über die Abkürzung erledigt
             "haengen_geblieben": sum(1 for p, w in zip(staende, weg) if eintrag(p, s.id) and not fertig(p, s.id) and s.id not in w),
             "minuten": minuten([dauer(p, s.id, "bisErfolg") for p in personen if fertig(p, s.id)])}
        if s.typ == "aufgabe":
            laeufe = [zahl(e.get("versucheBisErfolg")) for e in erledigt]
            laeufe = [x for x in laeufe if x is not None]
            tipps = [zahl(e.get("tipps")) or 0 for e in eintraege]
            z["laeufe_median"] = statistics.median(laeufe) if laeufe else None
            z["laeufe_max"] = max(laeufe) if laeufe else None
            z["tipps_mittel"] = round(statistics.mean(tipps), 1) if tipps else None
            z["loesung_vorher"] = sum(1 for e in eintraege if e.get("loesungGesehen") is True)
        elif s.typ == "quiz":
            anteile = [zahl(e.get("ersterQuizAnteil")) for e in eintraege]
            anteile = [x for x in anteile if x is not None]
            z["quiz_erster_mittel"] = round(100 * statistics.mean(anteile)) if anteile else None
            z["quiz_erster_unter_75"] = sum(1 for a in anteile if a < 0.75)
        zeilen.append(z)
    return zeilen


def gruende(z):
    """Warum ein Schritt vielen schwerfällt (leere Liste: tut er nicht)."""
    n, aus = z["begonnen"], []
    if not n:
        return aus
    if (z.get("laeufe_median") or 0) >= z["viele"]:
        aus.append(f"Median {z['laeufe_median']:g} Läufe bis zum Erfolg")
    if (z.get("tipps_mittel") or 0) >= HAENGT["tipps_mittel"]:
        aus.append(f"im Schnitt {z['tipps_mittel']:g} Tipps")
    if z.get("loesung_vorher", 0) >= n * HAENGT["loesung"] and z.get("loesung_vorher"):
        aus.append(f"{z['loesung_vorher']} von {n} mit Musterlösung")
    if z["typ"] != "lektion" and z["haengen_geblieben"] and z["haengen_geblieben"] >= n * HAENGT["offen"]:
        aus.append(f"{z['haengen_geblieben']} von {n} nicht geschafft")
    if z.get("quiz_erster_unter_75") and z["quiz_erster_unter_75"] >= n * HAENGT["quiz_unter_75"]:
        aus.append(f"{z['quiz_erster_unter_75']} von {n} im ersten Durchgang unter 75 %")
    if (z["minuten"] or 0) >= HAENGT["minuten"]:
        aus.append(f"Median {z['minuten']:g} Minuten")
    return aus


def leicht(z):
    """Pflichtaufgabe, die alle schnell schaffen – könnte freiwillig werden. Zielaufgaben bleiben, sie belegen das Kapitel."""
    return (z["typ"] == "aufgabe" and z["pflicht"] and not z["ziel"] and z["begonnen"] >= WENIGE
            and z["erledigt"] + z["uebersprungen"] >= z["begonnen"] and not z["loesung_vorher"] and z["laeufe_median"] is not None
            and z["laeufe_median"] <= LEICHT["laeufe_median"] and z["tipps_mittel"] <= LEICHT["tipps_mittel"]
            and (z["minuten"] is None or z["minuten"] <= LEICHT["minuten"]))


def dauer_je_teil(kurs, staende):
    """[(Teil, Personen, Median, kürzeste, längste in Minuten, davon mit Abkürzung)] – nur wer den Teil ganz geschafft hat."""
    aus = []
    for teil in dict.fromkeys(s.teil for s in kurs if s.teil.startswith("teil")):
        schritte, zeiten, kurz = [s for s in kurs if s.teil == teil], [], 0
        for p in staende:
            weg = uebersprungen(kurs, p)
            summe = sum(dauer(p, s.id, "gesamt") or 0 for s in schritte)
            if summe and all(fertig(p, s.id) or s.id in weg for s in schritte if s.pflicht):
                zeiten.append(summe / 60)
                kurz += any(s.id in weg for s in schritte)
        if zeiten:
            aus.append((teil, len(zeiten), round(statistics.median(zeiten)), round(min(zeiten)), round(max(zeiten)), kurz))
    return aus


def bis_wohin(kurs, staende):
    """Für jede Person der letzte erledigte Pflichtschritt in Kursreihenfolge -> Anzahl."""
    pflicht = [s for s in kurs if s.pflicht]
    name = lambda s: f"{s.titel} ({s.id})"
    zaehler = {}
    for p in staende:
        letzter = next((name(s) for s in reversed(pflicht) if fertig(p, s.id)), "(noch nichts erledigt)")
        zaehler[letzter] = zaehler.get(letzter, 0) + 1
    return [(k, zaehler[k]) for k in ["(noch nichts erledigt)"] + [name(s) for s in pflicht] if k in zaehler]


def leer(v):
    return "–" if v is None else str(v)


def als_markdown(zeilen, wohin, n, fehlerhaft, teile=()):
    name = lambda z: f"{z['titel']} ({z['id']})"
    out = ["# Auswertung der Erprobung\n", f"{n} Datei(en) ausgewertet"
           + (f", {fehlerhaft} unlesbar oder kein Lernstand" if fehlerhaft else "") + ".\n"]
    if n < WENIGE:
        out.append(f"**Erst {n} Datei(en):** Lies die Werte als Hinweise, nicht als Ergebnis.\n")

    out.append("## Wie lange dauert der Kurs?\n")
    if teile:
        out += ["Reine Arbeitszeit ohne Pausen, nur von Personen, die den Teil ganz geschafft haben.\n",
                "| | Personen | Median | kürzeste | längste | davon mit Abkürzung |", "|---|---|---|---|---|---|"]
        out += [f"| Teil {t[4:]} | {anzahl} | {median} Min. | {kurz} Min. | {lang} Min. | {abk} |" for t, anzahl, median, kurz, lang, abk in teile]
    else:
        out.append("Noch keine Zeiten: Niemand hat einen Teil ganz geschafft, oder die Dateien sind älter als die Zeitmessung.")

    schwer = sorted(((gruende(z), z) for z in zeilen if gruende(z)), key=lambda x: -len(x[0]))
    out.append("\n## Hier hängen viele\n")
    out += (["| Schritt | Personen | Warum |", "|---|---|---|"]
            + [f"| {name(z)} | {z['begonnen']} | {'; '.join(g)} |" for g, z in schwer]) if schwer else ["Kein Schritt fällt auf."]
    out.append("\n## Fällt fast allen leicht\n")
    einfach = [z for z in zeilen if leicht(z)]
    if einfach:
        out += ["Diese Pflichtaufgaben könnten freiwillig werden.\n", "| Schritt | Personen | Läufe (Median) | Minuten (Median) |", "|---|---|---|---|"]
        out += [f"| {name(z)} | {z['begonnen']} | {z['laeufe_median']:g} | {leer(z['minuten'])} |" for z in einfach]
    else:
        out.append(f"Keine Pflichtaufgabe fällt auf (geprüft ab {WENIGE} Personen).")

    out += ["\n## Aufgaben\n",
            "| Schritt | | begonnen | erledigt | übersprungen | Minuten bis Erfolg (Median) | Läufe bis Erfolg (Median / max) | Tipps (Ø) | Lösung vorher angesehen |",
            "|---|---|---|---|---|---|---|---|---|"]
    for z in zeilen:
        if z["typ"] == "aufgabe":
            out.append(f"| {name(z)} | {'' if z['pflicht'] else 'Zusatz'} | {z['begonnen']} | {z['erledigt']} | {z['uebersprungen']} | "
                       f"{leer(z['minuten'])} | {leer(z['laeufe_median'])} / {leer(z['laeufe_max'])} | {leer(z['tipps_mittel'])} | {z['loesung_vorher']} |")
    out += ["\n## Quizze\n", "| Kapitel-Quiz | begonnen | bestanden | Minuten (Median) | erster Durchgang (Ø %) | erster Durchgang unter 75 % |",
            "|---|---|---|---|---|---|"]
    for z in zeilen:
        if z["typ"] == "quiz":
            out.append(f"| {z['id']} | {z['begonnen']} | {z['erledigt']} | {leer(z['minuten'])} | {leer(z['quiz_erster_mittel'])} | {z['quiz_erster_unter_75']} |")
    out += ["\n## Lektionen gelesen\n", "| Lektion | gelesen | übersprungen | Minuten (Median) |", "|---|---|---|---|"]
    for z in zeilen:
        if z["typ"] == "lektion":
            out.append(f"| {name(z)} | {z['erledigt']} | {z['uebersprungen']} | {leer(z['minuten'])} |")
    out += ["\n## Bis wohin sind die Teilnehmenden gekommen?\n", "| zuletzt erledigter Pflichtschritt | Personen |", "|---|---|"]
    out += [f"| {k} | {v} |" for k, v in wohin]
    return "\n".join(out) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("pfade", nargs="+", help="Ordner oder Dateien (auswertung-*.json, lernstand-*.json)")
    ap.add_argument("--csv", help="Kennzahlen je Schritt zusätzlich als CSV speichern")
    args = ap.parse_args(argv)
    kurs = lies_kurs()
    staende, fehlerhaft = lies_staende(args.pfade)
    if not staende:
        sys.exit("Keine Lernstand-Dateien gefunden.")
    zeilen = werte_aus(kurs, staende)
    print(als_markdown(zeilen, bis_wohin(kurs, staende), len(staende), fehlerhaft, dauer_je_teil(kurs, staende)))
    if args.csv:
        felder = ["id", "typ", "titel", "pflicht", "begonnen", "erledigt", "uebersprungen", "haengen_geblieben", "minuten",
                  "laeufe_median", "laeufe_max", "tipps_mittel", "loesung_vorher", "quiz_erster_mittel", "quiz_erster_unter_75"]
        with open(args.csv, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=felder, extrasaction="ignore")
            w.writeheader()
            w.writerows(zeilen)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
