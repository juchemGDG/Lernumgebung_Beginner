#!/usr/bin/env python3
"""Zeichnet die Programmablaufpläne (PAP) – aus den Programmen selbst, nicht von Hand:

    npm run pap        (nach jeder Änderung an Musterlösungen oder Programm-Beispielen der Lektionen)

* je Aufgabe aus der Musterlösung (letzte Hilfe vor der Musterlösung): bilder/pap-<id>.svg, für jede eigene Funktion
  ein zweiter Plan bilder/pap-<id>-<funktion>.svg, dazu das Verzeichnis inhalte/pap.json
* je Lektion mit Programm aus dem ersten Kasten „[!programm]“: dieselben Namen, eingebunden im Text der Lektion

Stil wie im PAP-Editor (pap.mint-checker.de, wie auf py.nitbw.de). Die Blöcke stehen in ganzen deutschen Worten, nicht
in Python – das Übersetzen bleibt Aufgabe der Lernenden. Kennt ``satz`` einen Befehl nicht, bricht das Werkzeug ab.
"""
import ast
import json
import os
import re
import sys
from html import escape

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INHALTE = os.path.join(WURZEL, "inhalte")
BILDER = os.path.join(WURZEL, "bilder")

GRAU, ROT, GELB, GRUEN, GRUND = "#b3b3b3", "#c4606e", "#eed79a", "#b9e0c4", "#f8fafc"
ABSTAND, HOEHE, ZEILE, RAND = 28, 44, 17, 14
UMBRUCH = 185                    # breitere Texte in zwei Zeilen
# Zeichenbreiten der fetten Helvetica/Arial in 1/1000 der Schriftgröße (alles andere: 600)
BREITEN = {**dict.fromkeys("ijlI|.,:;' ", 278), **dict.fromkeys("ftr()-", 350), **dict.fromkeys("mw", 860),
           **dict.fromkeys("ABCDEGHKNOPQRSUVWM", 730)}


# --- Programm -> Blöcke -------------------------------------------------------------------------
# ("tu", text) | ("rufe", text) | ("schleife", text, [Blöcke]) | ("falls", frage, [ja], [nein]); „\n“ = neue Zeile

ZAHLWORT = {"stein": ("einen Stein", "Steine"), "holz": ("einen Holzblock", "Holzblöcke"), "ziegel": ("einen Ziegel", "Ziegel")}
BEDINGUNG = {
    "kubi.vorne_frei()": "vorne frei",
    "not kubi.vorne_frei()": "vorne nicht frei",
    "kubi.material_vorne() != 'gold'": "vorne kein Gold",
    "kubi.material_vorne() == 'wasser'": "vorne Wasser",
    "kubi.hoehe_vorne() > kubi.hoehe_hier()": "vorne höher als hier",
}


IMMER = "Wiederhole\nfür immer"


def zahl(wert):
    return str(wert).replace(".", ",")


def bedingung(k):
    text = ast.unparse(k)
    if text in BEDINGUNG:
        return BEDINGUNG[text]
    if isinstance(k, ast.Compare) and isinstance(k.left, ast.Name) and isinstance(k.comparators[0], ast.Constant):
        return f"{k.left.id} {ast.unparse(k)[len(k.left.id):].strip().split()[0]} {zahl(k.comparators[0].value)}"
    raise ValueError(f"Bedingung ohne Übersetzung: {text}")


def kopf(k):
    """Text im Schleifenblock."""
    if isinstance(k, ast.While):
        return IMMER if ast.unparse(k.test) == "True" else f"Solange {bedingung(k.test)}"
    grenzen = k.iter.args
    if len(grenzen) == 1:
        n = grenzen[0]
        return f"Wiederhole {n.value}-mal" if isinstance(n, ast.Constant) else f"Wiederhole so oft,\nwie {n.id} angibt"
    von, bis = (g.value for g in grenzen)
    return f"Wiederhole für\n{k.target.id} = {', '.join(map(str, range(von, bis)))}"


def ist_pin(k):
    return isinstance(k, ast.Assign) and isinstance(k.value, ast.Call) and ast.unparse(k.value.func) == "Pin"


def ist_aufruf(k, methode):
    return (isinstance(k, ast.Expr) and isinstance(k.value, ast.Call) and isinstance(k.value.func, ast.Attribute)
            and k.value.func.attr == methode)


def zuweisung(k):
    name, w = k.targets[0].id, k.value
    if isinstance(w, ast.BinOp) and isinstance(w.left, ast.Name) and w.left.id == name and isinstance(w.right, ast.Constant):
        return f"{'erhöhe' if isinstance(w.op, ast.Add) else 'verringere'} {name}\num {zahl(w.right.value)}"
    if isinstance(w, ast.Constant):
        return f"lege {zahl(w.value)} in {name} ab"
    raise ValueError(f"Zuweisung ohne Übersetzung: {ast.unparse(k)}")


def aufruf(k, funktionen):
    """Ein Befehl oder der Aufruf einer eigenen Funktion."""
    f, werte = k.func, k.args
    if isinstance(f, ast.Name) and f.id in funktionen:
        if not werte:
            return ("rufe", f"{f.id} aufrufen")
        if all(isinstance(w, ast.Name) for w in werte):
            return ("rufe", f"{f.id} aufrufen\nmit {', '.join(w.id for w in werte)}")
        # Ampelphase: Aus den Zahlen wird, welche LED leuchtet und wie lange
        angabe = {p.arg: w.value for p, w in zip(funktionen[f.id].args.args, werte)}
        an, dauer = [], None
        for b in funktionen[f.id].body:
            if ist_aufruf(b, "value") and angabe[b.value.args[0].id]:
                an.append(b.value.func.value.id)
            elif isinstance(b, ast.Expr) and ast.unparse(b.value.func) == "sleep":
                dauer = angabe[b.value.args[0].id]
        return ("rufe", f"{f.id}:\n{' + '.join(an)}, {zahl(dauer)} s")
    name = ast.unparse(f)
    erster = werte[0] if werte else None
    if name == "sleep":
        if isinstance(erster, ast.Name):
            return ("tu", f"warte {erster.id} Sekunden")
        return ("tu", f"warte {zahl(erster.value)} Sekunde{'' if erster.value == 1 else 'n'}")
    if name == "kubi.gehe":
        n = erster.value if erster else 1
        return ("tu", "gehe einen Schritt" if n == 1 else f"gehe {n} Schritte")
    if name in ("kubi.drehe_links", "kubi.drehe_rechts"):
        return ("tu", f"drehe nach {name.split('_')[1]}")
    if name == "kubi.baue_ab":
        return ("tu", "baue einen Block ab")
    if name == "kubi.sage":
        return ("tu", f"sage „{erster.value}“" if isinstance(erster, ast.Constant) else f"sage den Wert\nvon {erster.id}")
    if isinstance(f, ast.Attribute) and f.attr in ("on", "off"):
        return ("tu", f"schalte {f.value.id} {'ein' if f.attr == 'on' else 'aus'}")
    raise ValueError(f"Befehl ohne Übersetzung: {ast.unparse(k)}")


def bloecke(zeilen, funktionen, einzeln=False):
    aus, i = [], 0
    while i < len(zeilen):
        k = zeilen[i]
        # gleichartige Zeilen, die zusammengehören, in einen Block
        gruppe = 1
        while i + gruppe < len(zeilen) and (
                (ist_pin(k) and ist_pin(zeilen[i + gruppe])) or (ist_aufruf(k, "value") and ist_aufruf(zeilen[i + gruppe], "value"))
                or (not einzeln and ist_aufruf(k, "baue") and ast.unparse(k) == ast.unparse(zeilen[i + gruppe]))):
            gruppe += 1
        teil = zeilen[i:i + gruppe]
        i += gruppe
        if isinstance(k, (ast.Import, ast.ImportFrom, ast.FunctionDef)):
            continue
        if ist_pin(k):
            pins = [f"{z.targets[0].id}: GPIO {z.value.args[0].value}" for z in teil]
            aus.append(("tu", "\n".join(["Ausgang festlegen:" if gruppe == 1 else "Ausgänge festlegen:", *pins])))
        elif ist_aufruf(k, "value"):
            aus.append(("tu", "\n".join(["LEDs schalten:", *(f"{z.value.func.value.id} auf {z.value.args[0].id}" for z in teil)])))
        elif ist_aufruf(k, "baue"):
            einer, viele = ZAHLWORT[k.value.args[0].value]
            aus.append(("tu", f"baue {einer}" if gruppe == 1 else f"baue {gruppe} {viele}"))
        elif isinstance(k, (ast.For, ast.While)):
            aus.append(("schleife", kopf(k), bloecke(k.body, funktionen, einzeln)))
        elif isinstance(k, ast.If):
            aus.append(("falls", bedingung(k.test) + "?", bloecke(k.body, funktionen, einzeln), bloecke(k.orelse, funktionen, einzeln)))
        elif isinstance(k, ast.Assign):
            aus.append(("tu", zuweisung(k)))
        elif isinstance(k, ast.Expr) and isinstance(k.value, ast.Call):
            aus.append(aufruf(k.value, funktionen))
        else:
            raise ValueError(f"Zeile ohne Übersetzung: {ast.unparse(k)}")
    return aus


# --- Blöcke -> Beschreibung und Bild ------------------------------------------------------------

def beschreibe(liste):
    teile = []
    for b in liste:
        text = b[1].replace("\n", " ", 1).replace("\n", ", ")
        if b[0] == "schleife":
            teile.append(f"Schleife „{text}“ ({beschreibe(b[2])})")
        elif b[0] == "falls":
            teile.append(f"Verzweigung „{text}“, bei Ja ({beschreibe(b[2])}), bei Nein ({beschreibe(b[3]) or 'nichts'})")
        else:
            teile.append(text)
    return ", dann ".join(teile)


def textbreite(text, groesse=13):
    return sum(BREITEN.get(z, 600) for z in text) * groesse / 1000


def umbrochen(text):
    zeilen = []
    for absatz in text.split("\n"):
        zeile = ""
        for wort in absatz.split(" "):
            if zeile and textbreite(f"{zeile} {wort}") > UMBRUCH:
                zeilen.append(zeile)
                zeile = wort
            else:
                zeile = f"{zeile} {wort}".strip()
        zeilen.append(zeile)
    return zeilen


def masse(b):
    """Halbe Breite und Höhe eines Blocks (bei der Schleife des Kopfes)."""
    zeilen = umbrochen(b[1])
    breit, hoch = max(map(textbreite, zeilen)), max(HOEHE, len(zeilen) * ZEILE + 20)
    if b[0] == "schleife":
        return max(85, breit / 2 + 24, max((masse(k)[0] for k in b[2]), default=0) + 12), hoch
    if b[0] == "falls":
        return max(80, breit / 2 + 38), 88
    return max(75, breit / 2 + (22 if b[0] == "rufe" else 14)), hoch


def ausdehnung(liste):
    """Wie weit die Blöcke links und rechts über die Mittelachse hinausgehen."""
    links = rechts = 75
    for b in liste:
        halb = masse(b)[0]
        links, rechts = max(links, halb), max(rechts, halb)
        if b[0] == "schleife":
            l, r = ausdehnung(b[2])
            links, rechts = max(links, l), max(rechts, r)
        elif b[0] == "falls":
            l, r = ausdehnung(b[3])
            links, rechts = max(links, l), max(rechts, versatz(b) + ausdehnung(b[2])[1])
    return links, rechts


def versatz(b):
    """Abstand der Ja-Spalte von der Mittelachse."""
    return max(masse(b)[0] + 24, (ausdehnung(b[3])[1] if b[3] else 0) + 10 + ausdehnung(b[2])[0])


class Plan:
    def __init__(self):
        self.pfeile, self.formen, self.texte = [], [], []

    def pfeil(self, weg):
        self.pfeile.append(f'<path d="{weg}"/>')

    def text(self, x, y, text):
        zeilen = umbrochen(text)
        for i, z in enumerate(zeilen):
            self.texte.append(f'<text x="{x:g}" y="{y + 5 + (i - (len(zeilen) - 1) / 2) * ZEILE:g}">{escape(z, quote=False)}</text>')

    def ende(self, x, y, text):
        """Start und Stop: abgerundet."""
        halb = max(52, textbreite(text) / 2 + 20)
        self.formen.append(f'<rect x="{x - halb:g}" y="{y:g}" width="{2 * halb:g}" height="{HOEHE}" rx="22" fill="{GRAU}"/>')
        self.text(x, y + HOEHE / 2, text)
        return y + HOEHE

    def folge(self, liste, x, y):
        """Zeichnet die Blöcke untereinander; zu jedem führt ein Pfeil. Ergebnis: y am unteren Rand."""
        for b in liste:
            self.pfeil(f"M{x:g} {y:g} V{y + ABSTAND:g}")
            y = getattr(self, b[0])(b, x, y + ABSTAND)
        return y

    def tu(self, b, x, y):
        halb, hoch = masse(b)
        self.formen.append(f'<rect x="{x - halb:g}" y="{y:g}" width="{2 * halb:g}" height="{hoch}" fill="{ROT}"/>')
        self.text(x, y + hoch / 2, b[1])
        return y + hoch

    def rufe(self, b, x, y):
        """Aufruf einer eigenen Funktion: doppelte Striche an den Seiten."""
        halb, hoch = masse(b)
        unten = self.tu(b, x, y)
        self.formen.append(f'<path d="M{x - halb + 8:g} {y:g} V{y + hoch:g} M{x + halb - 8:g} {y:g} V{y + hoch:g}" fill="none"/>')
        return unten

    def schleife(self, b, x, y):
        halb, hoch = masse(b)
        l, r = x - halb, x + halb
        self.formen.append(f'<path d="M{l + 16:g} {y:g} L{r - 16:g} {y:g} L{r:g} {y + 16:g} L{r:g} {y + hoch:g} L{l:g} {y + hoch:g} L{l:g} {y + 16:g} Z" fill="{GELB}"/>')
        self.text(x, y + hoch / 2 + 2, b[1])
        y = self.folge(b[2], x, y + hoch)
        self.pfeil(f"M{x:g} {y:g} V{y + ABSTAND:g}")
        y += ABSTAND
        self.formen.append(f'<path d="M{l:g} {y:g} L{r:g} {y:g} L{r:g} {y + 14:g} L{r - 16:g} {y + 30:g} L{l + 16:g} {y + 30:g} L{l:g} {y + 14:g} Z" fill="{GELB}"/>')
        return y + 30

    def falls(self, b, x, y):
        halb, hoch = masse(b)
        mitte, unten, rechts = y + hoch / 2, y + hoch, x + versatz(b)
        self.formen.append(f'<path d="M{x:g} {y:g} L{x + halb:g} {mitte:g} L{x:g} {unten:g} L{x - halb:g} {mitte:g} Z" fill="{GRUEN}"/>')
        self.text(x, mitte, b[1])
        self.texte.append(f'<text x="{x + halb + 8:g}" y="{mitte - 7:g}" class="k">Ja</text><text x="{x + 6:g}" y="{unten + 18:g}" class="k">Nein</text>')
        # Ja: nach rechts und dort hinunter
        ja = Plan()
        y_ja = ja.folge(b[2], rechts, unten)
        ja.pfeile[0] = f'<path d="M{x + halb:g} {mitte:g} H{rechts:g} V{unten + ABSTAND:g}"/>'
        for n in ("pfeile", "formen", "texte"):
            getattr(self, n).extend(getattr(ja, n))
        y_nein = self.folge(b[3], x, unten)
        kreis = max(y_ja, y_nein + (0 if b[3] else ABSTAND)) + 34
        self.pfeil(f"M{x:g} {y_nein:g} V{kreis - 13:g}")
        self.pfeil(f"M{rechts:g} {y_ja:g} V{kreis:g} H{x + 13:g}")
        self.formen.append(f'<circle cx="{x:g}" cy="{kreis:g}" r="13" fill="{GRUND}"/>')
        return kreis + 13


def zeichne(liste, start="Start", stop="Stop"):
    l, r = (round(a) + RAND for a in ausdehnung(liste))
    l, r = (max(a, round(textbreite(start) / 2) + 20 + RAND) for a in (l, r))
    p = Plan()
    y = p.folge(liste, l, p.ende(l, RAND, start))
    if liste[-1][1] == IMMER:                    # danach kommt nichts mehr
        stop = None
    else:
        p.pfeil(f"M{l:g} {y:g} V{y + ABSTAND:g}")
        y = p.ende(l, y + ABSTAND, stop)
    hoch = round(y + RAND)
    titel = f"Programmablaufplan: {start}, {beschreibe(liste)}{f', {stop}' if stop else ''}."
    neu = "\n    "
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {l + r} {hoch}" width="{l + r}" height="{hoch}" font-family="Helvetica, Arial, sans-serif" font-weight="700" role="img" aria-labelledby="t">
  <title id="t">{escape(titel, quote=False)}</title>
  <!-- erzeugt mit tools/baue-pap.py, nicht von Hand ändern -->
  <style>.k {{ font-size: 11px; text-anchor: start; }}</style>
  <rect width="{l + r}" height="{hoch}" fill="{GRUND}"/>
  <defs><marker id="p" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0.6 L10 5 L0 9.4z" fill="#111111"/></marker></defs>
  <g fill="none" stroke="#111111" stroke-width="2" marker-end="url(#p)">
    {neu.join(p.pfeile)}
  </g>
  <g stroke="#111111" stroke-width="2">
    {neu.join(p.formen)}
  </g>
  <g font-size="13" fill="#111111" text-anchor="middle">
    {neu.join(p.texte)}
  </g>
</svg>
"""
    return svg, titel


def plaene(name, code, einzeln=False):
    """{Dateiname: (SVG, Beschreibung)} – zuerst das Hauptprogramm, dann jede eigene Funktion."""
    baum = ast.parse(code)
    funktionen = {k.name: k for k in baum.body if isinstance(k, ast.FunctionDef)}
    aus = {f"pap-{name}.svg": zeichne(bloecke(baum.body, funktionen, einzeln))}
    for f, k in funktionen.items():
        start = f + (f" ({', '.join(a.arg for a in k.args.args)})" if k.args.args else "")
        aus[f"pap-{name}-{f}.svg"] = zeichne(bloecke(k.body, funktionen, einzeln), start, "zurück")
    return aus


# --- Quellen ------------------------------------------------------------------------------------

def lies(*pfad):
    with open(os.path.join(*pfad), encoding="utf-8") as f:
        return f.read()


def aufgaben():
    """{Schritt-id: Musterlösung} aller Aufgaben im Kurs, die ein Programm verlangen."""
    kurs = lies(WURZEL, "js", "kurs.js")
    sammlung = {a["nr"]: a["loesung"] for a in json.loads(lies(WURZEL, "vendor", "kubix", "aufgaben.json"))["aufgaben"]}
    aus = {}
    for schritt, rest in re.findall(r"\{ id: '([\w-]+)', typ: 'aufgabe',(.*)\}", kurs):
        if m := re.search(r"kubix: (\d+)", rest):
            code = sammlung[int(m[1])]
        elif m := re.search(r"datei: '([\w-]+)'", rest):
            code = json.loads(lies(INHALTE, "aufgaben", f"{m[1]}.kubix.json"))["loesung"]
        else:
            code = json.loads(lies(INHALTE, "boardlab", f"{schritt}.json"))["loesung"]["code"]
        if code.strip():
            aus[schritt] = code
    return aus


def lektionen():
    """{Schritt-id: Programm} – der erste Kasten [!programm] jeder Lektion."""
    aus = {}
    for datei in sorted(os.listdir(INHALTE)):
        if datei.endswith(".md") and (m := re.search(r"^> \[!programm\]\n> ```python\n((?:>.*\n)+?)> ```", lies(INHALTE, datei), re.M)):
            aus[datei.split("_", 1)[1][:-3]] = re.sub(r"^> ?", "", m[1], flags=re.M)
    return aus


def alles():
    """Alle Dateien, die es geben soll: {Pfad im Projekt: Inhalt}."""
    aus, verzeichnis = {}, {}
    for name, code in aufgaben().items():
        p = plaene(name, code)
        for datei in p:           # pap-<schritt>-<funktion>.svg darf nicht so heißen wie der Plan eines anderen Schritts
            assert f"bilder/{datei}" not in aus, f"{datei} gibt es schon: Schritt „{name}“ anders nennen"
        aus.update({f"bilder/{datei}": svg for datei, (svg, _) in p.items()})
        verzeichnis[name] = [{"bild": datei, "text": text} for datei, (_, text) in p.items()]
    for name, code in lektionen().items():
        aus.update({f"bilder/{datei}": svg for datei, (svg, _) in plaene(name, code, einzeln=True).items()})
    aus["inhalte/pap.json"] = json.dumps(verzeichnis, ensure_ascii=False, indent=1) + "\n"
    return aus


def main():
    soll = alles()
    for pfad, inhalt in soll.items():
        with open(os.path.join(WURZEL, pfad), "w", encoding="utf-8", newline="\n") as f:
            f.write(inhalt)
    print(f"✓ {len(soll) - 1} Programmablaufpläne")
    for datei in os.listdir(BILDER):
        if datei.startswith("pap-") and f"bilder/{datei}" not in soll:
            print(f"wird nicht mehr gebraucht: bilder/{datei}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
