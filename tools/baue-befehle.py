#!/usr/bin/env python3
"""Baut das Kompendium „Kubis Befehle“: inhalte/befehle.json (Seite #/befehle) und inhalte/kubis-befehle.pdf.

    npm run befehle                 beides (das PDF braucht Playwright mit Chromium, wie test/e2e.py)
    npm run befehle -- --ohne-pdf   nur die JSON-Datei

Texte und Beispiele stehen hier. Jedes Beispiel wird mit kubix ausgeführt: Die Bilder (vorher/nachher) und die
Antworten der Abfragen kommen also von kubix selbst. Gezeichnet werden sie auf der Seite und im PDF mit
js/kubix-bild.js; das Layout des PDFs steht in tools/befehle-druck.html.
"""
import hashlib
import json
import os
import re
import sys
import threading
from functools import partial
from http.server import ThreadingHTTPServer

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSON_DATEI = os.path.join(WURZEL, "inhalte", "befehle.json")
PDF_DATEI = os.path.join(WURZEL, "inhalte", "kubis-befehle.pdf")
sys.path[:0] = [os.path.join(WURZEL, "py"), os.path.join(WURZEL, "vendor", "kubix")]
sys.modules["pygame"] = None
import laeufer  # noqa: E402
from kubix.daten import MATERIALIEN  # noqa: E402

STEIN = ["gras", "stein"]
RUECKEN = {"x": 1, "y": 2, "richtung": "norden"}     # Kubi von hinten: Was vor Kubi steht, verdeckt nichts
# Kleine Welten für die schmalen Karten (Breite + Tiefe = 4, so werden alle Bilder gleich groß)
STREIFEN, REIHE, ECKE = (3, 1), (1, 3), (2, 2)
VORNE_IN_REIHE = {"x": 0, "y": 2, "richtung": "norden"}
IN_ECKE = {"x": 1, "y": 1, "richtung": "norden"}


def aufgabe(felder, figur, groesse=(3, 3)):
    """Kleine Welt als kubix-Aufgabe (das Ziel ist egal, geprüft wird hier nichts)."""
    b, t = groesse
    return {"format": "kubix-aufgabe", "version": 1, "titel": "Kompendium",
            "welt": {"breite": b, "tiefe": t, "max_hoehe": 6,
                     "spalten": [[list(felder.get((x, y), ["gras"])) for y in range(t)] for x in range(b)]},
            "figur": figur, "ziele": [{"art": "steht_auf", "x": 0, "y": 0}]}


def fuehre_aus(code, daten):
    r = json.loads(laeufer.lauf(code, daten=daten))
    assert r["fehler"] is None, f"Beispiel bricht ab: {r['fehler']}\n{code}"
    return r["ereignisse"]


def zustand(ereignisse, sprechblase=False):
    """Welt und Kubi nach allen Ereignissen (oder in dem Augenblick, in dem Kubi etwas sagt)."""
    welt = figuren = None
    for e in ereignisse:
        if e["art"] != "bild":
            continue
        if "welt" in e:
            welt = json.loads(json.dumps(e["welt"]))
        for feld, stapel in e.get("spalten", {}).items():
            x, y = map(int, feld.split(","))
            welt["spalten"][x][y] = stapel
        figuren = e["figuren"]
        if sprechblase and figuren and figuren[0]["sagt"]:
            break
    return {"welt": welt, "figuren": figuren}


def befehl(id_, aufruf, kurz, text, beispiel, figur, alt, felder=None, groesse=(3, 3)):
    """Ein Befehl mit Bildern vor und nach dem Beispiel."""
    daten = aufgabe(felder or {}, figur, groesse)
    vorher = {"titel": "vorher", "alt": alt[0], **zustand(fuehre_aus("", daten))}
    nachher = {"titel": "nachher", "alt": alt[1], **zustand(fuehre_aus(beispiel, daten), sprechblase=True)}
    return {"id": id_, "aufruf": aufruf, "kurz": kurz, "text": text, "beispiel": beispiel, "bilder": [vorher, nachher]}


def abfrage(id_, aufruf, kurz, text, faelle):
    """Eine Abfrage mit zwei Situationen; die Antwort gibt kubix. faelle: [(Titel, Felder, Figur, Bildtext)]"""
    bilder = []
    for titel, felder, figur, alt in faelle:
        ereignisse = fuehre_aus(f"print({aufruf})", aufgabe(felder, figur))
        antwort = "".join(e["text"] for e in ereignisse if e["art"] == "text").strip()
        if antwort not in ("True", "False") and not antwort.isdigit():
            antwort = f'"{antwort}"'
        bilder.append({"titel": titel, "alt": alt, "antwort": antwort, **zustand(ereignisse)})
    return {"id": id_, "aufruf": aufruf, "kurz": kurz, "text": text, "bilder": bilder}


def fall(titel, alt, code, felder, figur, groesse=(3, 3)):
    """Ein einzelnes Bild: die Welt, nachdem der Code gelaufen ist."""
    return {"titel": titel, "alt": alt, **zustand(fuehre_aus(code, aufgabe(felder, figur, groesse)))}


def gruppen():
    osten = {"x": 1, "y": 1, "richtung": "osten"}
    ausgabe = "print(kubi.hoehe_vorne())"
    return [
        {"id": "bewegen", "titel": "Bewegen", "befehle": [
            befehl("gehe", "kubi.gehe(2)", "2 Felder nach vorne gehen",
                   "Ohne Zahl geht Kubi **ein** Feld. Höchstens **eine Stufe** hinauf oder hinunter ist möglich. Vor "
                   "Wasser und am Rand der Welt hält das Programm an.",
                   "kubi.gehe(2)", {"x": 0, "y": 0, "richtung": "osten"},
                   ("Kubi steht am Rand der Welt", "Kubi steht zwei Felder weiter vorne"), groesse=STREIFEN),
            befehl("drehe_links", "kubi.drehe_links()", "um 90° nach links drehen",
                   "Links und rechts gelten **aus Kubis Sicht**. Kubi bleibt dabei auf dem Feld stehen.",
                   "kubi.drehe_links()", {"x": 1, "y": 0, "richtung": "sueden"},
                   ("Kubi schaut nach links unten", "Kubi schaut nach rechts unten"), groesse=STREIFEN),
            befehl("drehe_rechts", "kubi.drehe_rechts()", "um 90° nach rechts drehen",
                   "Zum Umdrehen brauchst du den Befehl **zweimal**. Auch hier gehören die Klammern immer dazu.",
                   "kubi.drehe_rechts()", {"x": 1, "y": 0, "richtung": "osten"},
                   ("Kubi schaut nach rechts unten", "Kubi schaut nach links unten"), groesse=STREIFEN),
        ]},
        {"id": "bauen", "titel": "Bauen", "befehle": [
            befehl("baue", 'kubi.baue("stein")', "einen Block vor sich bauen",
                   "Liegt dort schon ein Block, kommt der nächste **obendrauf**. Das Material steht in Anführungszeichen; "
                   "ohne Angabe nimmt Kubi Stein.",
                   'kubi.baue("stein")\nkubi.baue("stein")', VORNE_IN_REIHE,
                   ("Vor Kubi ist leeres Gras", "Vor Kubi liegen zwei Steine übereinander"), groesse=REIHE),
            befehl("baue_ab", "kubi.baue_ab()", "den obersten Block vor sich wegnehmen",
                   "Jeder Aufruf nimmt **einen** Block weg. Den Boden kann Kubi nicht abbauen.",
                   "kubi.baue_ab()", VORNE_IN_REIHE,
                   ("Vor Kubi liegen zwei Steine übereinander", "Vor Kubi liegt noch ein Stein"),
                   {(0, 1): STEIN + ["stein"]}, REIHE),
            befehl("schiebe", "kubi.schiebe()", "einen Holzblock ein Feld weiter schieben",
                   "Geht nur mit einem **einzelnen** Block aus **Holz**, und das Feld dahinter muss frei sein. "
                   "Kubi bleibt stehen. Auf Wasser schwimmt das Holz.",
                   "kubi.schiebe()", VORNE_IN_REIHE,
                   ("Direkt vor Kubi liegt ein Holzblock", "Der Holzblock liegt ein Feld weiter weg"),
                   {(0, 1): ["gras", "holz"]}, REIHE),
        ]},
        {"id": "mitteilen", "titel": "Mitteilen", "befehle": [
            befehl("sage", 'kubi.sage("Hallo!")', "eine Sprechblase zeigen",
                   "Text steht in Anführungszeichen. Eine Variable schreibst du **ohne**: `kubi.sage(anzahl)` sagt ihren Wert.",
                   'kubi.sage("Hallo!")', {"x": 1, "y": 0, "richtung": "osten"},
                   ("Kubi steht auf dem Gras", "Kubi sagt „Hallo!“"), groesse=STREIFEN),
            {"id": "print", "aufruf": "print(…)", "kurz": "etwas unter den Editor schreiben",
             "text": "Erscheint im Feld **Ausgabe**. Gut, um einen Wert schnell nachzusehen. `print` gehört zu Python, "
                     "deshalb steht kein `kubi.` davor.",
             "beispiel": ausgabe,
             "ausgabe": "".join(e["text"] for e in fuehre_aus(ausgabe, aufgabe({}, RUECKEN)) if e["art"] == "text").strip()},
        ]},
        {"id": "nachsehen", "titel": "Nachsehen", "befehle": [
            abfrage("vorne_frei", "kubi.vorne_frei()", "Kann Kubi einen Schritt nach vorne gehen?",
                    "Die Antwort ist `True` (ja) oder `False` (nein). Eine einzelne Stufe gilt als frei. Wasser, eine "
                    "höhere Wand und der Rand der Welt nicht.",
                    [("freies Feld", {}, RUECKEN, "Vor Kubi ist leeres Gras"),
                     ("Wand", {(1, 1): STEIN + ["stein"]}, RUECKEN, "Vor Kubi stehen zwei Steine übereinander")]),
            abfrage("material_vorne", "kubi.material_vorne()", "Woraus ist das Feld vor Kubi?",
                    "Die Antwort ist ein **Text**. Liegen mehrere Blöcke übereinander, zählt der oberste.",
                    [("Wasser", {(x, 1): ["wasser"] for x in range(3)}, RUECKEN, "Vor Kubi fließt ein Bach"),
                     ("goldenes Feld", {(1, 1): ["gold"]}, RUECKEN, "Vor Kubi ist das goldene Feld")]),
            abfrage("hoehe_vorne", "kubi.hoehe_vorne()", "Wie hoch ist das Feld vor Kubi?",
                    "Der **Boden zählt mit**: Leeres Gras hat die Höhe 1. Am Rand der Welt ist die Antwort 0.",
                    [("nur Boden", {}, RUECKEN, "Vor Kubi ist leeres Gras"),
                     ("Boden und zwei Steine", {(1, 1): STEIN + ["stein"]}, RUECKEN, "Vor Kubi stehen zwei Steine übereinander")]),
            abfrage("hoehe_hier", "kubi.hoehe_hier()", "Wie hoch ist das Feld, auf dem Kubi steht?",
                    "Ist `kubi.hoehe_vorne()` größer als `kubi.hoehe_hier()`, geht es hinauf.",
                    [("auf dem Boden", {}, osten, "Kubi steht auf dem Gras"),
                     ("auf zwei Steinen", {(1, 1): STEIN + ["stein"]}, osten, "Kubi steht auf zwei Steinen")]),
        ]},
    ]


MATERIAL_HINWEISE = {"gras": "der Boden der Welt", "holz": "lässt sich schieben", "gold": "das Ziel vieler Aufgaben",
                     "wasser": "hier kann Kubi nicht gehen"}

GOLD_CODE = 'while kubi.material_vorne() != "gold":\n    kubi.gehe()\nkubi.gehe()'
GOLD_WELT = ({(3, 1): ["gold"]}, {"x": 0, "y": 1, "richtung": "osten"}, (4, 3))
GOLD = {"titel": "Wie findet Kubi das goldene Feld?",
        "text": "Kubi sieht nur, was **vor** ihm liegt. Frage deshalb vor jedem Schritt:",
        "code": GOLD_CODE,
        "danach": "Für das Feld **unter** Kubi gibt es keinen eigenen Befehl. Brauchst du es doch, geht es so: "
                  "`kubi.welt.material(kubi.x, kubi.y)`",
        "bilder": [fall("vorher", "Kubi steht drei Felder vor dem goldenen Feld", "", *GOLD_WELT),
                   fall("nachher", "Kubi steht auf dem goldenen Feld", GOLD_CODE, *GOLD_WELT)]}

# Beispiele wie in den Lektionen – keine Lösungen von Aufgaben. bild: vorhandenes Bild der Lektion, aber nur, wenn seine
# Marken Durchgänge oder Werte zählen (Zeilennummern der Lektion passen hier nicht); sonst eigene bilder.
FALLS = "if kubi.vorne_frei():\n    kubi.gehe()\nelse:\n    kubi.drehe_links()"
FUNKTION = 'def turm():\n    kubi.baue("ziegel")\n    kubi.baue("ziegel")\n    kubi.baue("ziegel")\n\nturm()'
BAUSTEINE = [
    {"titel": "Wiederholen mit fester Anzahl", "code": "for i in range(4):\n    kubi.gehe(2)\n    kubi.drehe_rechts()",
     "text": "**Wiederhole 4-mal**, was eingerückt darunter steht.", "bild": "kubi-schleife.png",
     "alt": "Kubi läuft ein Quadrat"},
    {"titel": "Wiederholen, solange …", "code": "while kubi.vorne_frei():\n    kubi.gehe()",
     "text": "**Solange** vorne frei ist, gehe einen Schritt.", "bild": "kubi-solange.png",
     "alt": "Kubi geht bis vor eine Mauer"},
    {"titel": "Entscheiden", "code": FALLS,
     "text": "**Falls** vorne frei ist, gehe. **Sonst** drehe dich nach links.",
     "bilder": [fall("vorne frei", "Das Feld vor Kubi war frei: Kubi ist einen Schritt gegangen", FALLS, {}, IN_ECKE, ECKE),
                fall("Wand", "Vor Kubi steht eine Wand: Kubi hat sich nach links gedreht", FALLS,
                     {(1, 0): STEIN + ["stein"]}, IN_ECKE, ECKE)]},
    {"titel": "Sich etwas merken", "code": "schritte = 0\nwhile kubi.vorne_frei():\n    kubi.gehe()\n    schritte = schritte + 1\nkubi.sage(schritte)",
     "text": "Die **Variable** `schritte` wird bei jedem Schritt um 1 größer.", "bild": "kubi-zaehler.png",
     "alt": "Kubi zählt seine Schritte bis zum Rand der Welt"},
    {"titel": "Einen eigenen Befehl festlegen", "code": FUNKTION,
     "text": "Die **Funktion** baut erst, wenn du sie mit `turm()` aufrufst.",
     "bilder": [fall("vor turm()", "Vor Kubi ist leeres Gras", "", {}, IN_ECKE, ECKE),
                fall("nach turm()", "Vor Kubi steht ein Turm aus drei Ziegeln", FUNKTION, {}, IN_ECKE, ECKE)]},
]

VERGLEICHE = [["==", "gleich", 'kubi.material_vorne() == "wasser"'], ["!=", "ungleich", 'kubi.material_vorne() != "gold"'],
              ["<  >", "kleiner, größer", "kubi.hoehe_vorne() > kubi.hoehe_hier()"],
              ["<=  >=", "höchstens, mindestens", "kubi.hoehe_vorne() >= 3"],
              ["not", "kehrt die Antwort um", "not kubi.vorne_frei()"]]

TASTEN = [["Tab", "einrücken – auch mehrere markierte Zeilen auf einmal"],
          ["Umschalt + Tab", "wieder ausrücken, auch mehrere Zeilen"],
          ["Strg + Z", "letzte Änderung rückgängig machen"],
          ["Strg + Y", "Rückgängiges wiederherstellen"],
          ["Strg + Eingabe", "Programm ausführen"]]


def baue():
    """Alle Daten des Kompendiums (ohne den Vermerk zum PDF)."""
    daten = {"gruppen": gruppen(),
             "materialien": [{"name": m, "hinweis": MATERIAL_HINWEISE.get(m, "")} for m in MATERIALIEN],
             "gold": GOLD, "bausteine": BAUSTEINE, "vergleiche": VERGLEICHE, "tasten": TASTEN}
    # Vollständig? Jeder Befehl, den kubix kennt, steht im Kompendium.
    da = {b["id"] for g in daten["gruppen"] for b in g["befehle"]}
    assert set(laeufer.KUBI_BEFEHLE) <= da, f"fehlt im Kompendium: {set(laeufer.KUBI_BEFEHLE) - da}"
    # Alles, was abgedruckt ist, läuft auch.
    welt = aufgabe({(3, 1): ["gold"]}, {"x": 0, "y": 1, "richtung": "osten"}, (5, 5))
    for b in BAUSTEINE:
        fuehre_aus(b["code"], welt)
    ende = zustand(fuehre_aus(GOLD["code"] + "\nkubi.sage(kubi.welt.material(kubi.x, kubi.y))", welt), sprechblase=True)
    assert ende["figuren"][0]["sagt"] == "gold", ende["figuren"]
    for _, _, beispiel in VERGLEICHE:
        fuehre_aus(f"print({beispiel})", welt)
    return daten


def stand(daten):
    """Kurzer Fingerabdruck der Inhalte: Daran erkennt der Test, ob das PDF zu befehle.json passt."""
    return hashlib.sha256(json.dumps(daten, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]


def baue_pdf():
    """Druckt tools/befehle-druck.html als PDF und gibt die Seitenzahl zurück."""
    sys.path.insert(0, WURZEL)
    from serve import Handler
    from playwright.sync_api import sync_playwright
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=WURZEL))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            seite = browser.new_page(device_scale_factor=2)
            fehler = []
            seite.on("pageerror", lambda e: fehler.append(str(e)))
            seite.goto(f"http://127.0.0.1:{server.server_address[1]}/tools/befehle-druck.html")
            seite.wait_for_function("window.fertig === true", timeout=20000)
            seite.emulate_media(media="print")
            zu_voll = seite.evaluate("[...document.querySelectorAll('.blatt')].filter(b => b.querySelector('.inhalt').scrollHeight > "
                                     "b.querySelector('.inhalt').clientHeight + 1).map(b => b.id)")
            if fehler or zu_voll:
                sys.exit(f"PDF: Fehler {fehler}, zu volle Seiten {zu_voll}")
            blaetter = seite.locator(".blatt").count()
            seite.pdf(path=PDF_DATEI, prefer_css_page_size=True, print_background=True, tagged=True, outline=True)
            browser.close()
    finally:
        server.shutdown()
    with open(PDF_DATEI, "rb") as f:
        seiten = len(re.findall(rb"/Type\s*/Page\b", f.read()))
    if seiten != blaetter:
        sys.exit(f"PDF hat {seiten} Seiten statt {blaetter}")
    return seiten


def schreibe(daten, pdf):
    with open(JSON_DATEI, "w", encoding="utf-8", newline="\n") as f:
        json.dump({**daten, "pdf": pdf}, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def main():
    alt = {}
    if os.path.exists(JSON_DATEI):
        with open(JSON_DATEI, encoding="utf-8") as f:
            alt = json.load(f).get("pdf") or {}
    daten = baue()
    schreibe(daten, alt)
    print(f"✓ befehle.json: {sum(len(g['befehle']) for g in daten['gruppen'])} Befehle")
    if "--ohne-pdf" in sys.argv:
        return
    seiten = baue_pdf()
    schreibe(daten, {"stand": stand(daten), "seiten": seiten})
    print(f"✓ kubis-befehle.pdf: {seiten} Seiten, {os.path.getsize(PDF_DATEI) // 1024} KB")


if __name__ == "__main__":
    main()
