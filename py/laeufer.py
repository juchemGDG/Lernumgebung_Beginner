"""Führt ein Programm der Lernenden mit kubix aus (im Browser über Pyodide, in Tests mit CPython).

    lauf(code, nr=1)               -> JSON-Text mit Ereignissen, Fehler und Bewertung
    lauf(code, daten={...})        -> dasselbe für eine Aufgabe aus einer .kubix.json-Struktur
    lauf(…, zufall="baeche")       -> die Welt sieht bei jedem Lauf anders aus, gelöst nur, wenn es in allen klappt

Ereignisse in Reihenfolge: {"art": "bild", ...Schlüsselbild aus kubix.beobachte}
und {"art": "text", "text": ...} für Ausgaben von print. Die Oberfläche spielt sie ab.
"""
import ast
import builtins
import difflib
import itertools
import json
import keyword
import random
import re
import sys

import kubix
from kubix import aufgaben as A
from kubix import datei as D
from kubix.fehler import KubixFehler

DATEINAME = "<dein Programm>"
NAME = "kubi"                           # so heißt Kubi im Programm der Lernenden (kubix: „figur“)
MAX_BILDER = 3000           # mehr Schritte -> vermutlich Endlosschleife
MAX_TEXT = 20000            # Zeichen Ausgabe


class ZuVieleSchritte(Exception):
    pass


class _Ausgabe:
    """Ersetzt sys.stdout: Text landet als Ereignis zwischen den Bildern."""

    def __init__(self, ereignisse):
        self.ereignisse = ereignisse
        self.zeichen = 0

    def write(self, text):
        if not text or self.zeichen > MAX_TEXT:
            return len(text or "")
        self.zeichen += len(text)
        if self.zeichen > MAX_TEXT:
            text += "\n… (weitere Ausgaben werden nicht mehr angezeigt)\n"
        if self.ereignisse and self.ereignisse[-1]["art"] == "text":
            self.ereignisse[-1]["text"] += text
        else:
            self.ereignisse.append({"art": "text", "text": text})
        return len(text)

    def flush(self):
        pass


def _kein_input(*args, **kwargs):
    raise KubixFehler("input() – also Eingaben über die Tastatur – gibt es in diesen Aufgaben nicht.")


# ---------------------------------------------------------------------------------------------
# Fehlermeldungen in einfacher Sprache

KUBI_BEFEHLE = ["gehe", "drehe_links", "drehe_rechts", "baue", "baue_ab", "schiebe", "sage",
                "vorne_frei", "hoehe_hier", "hoehe_vorne", "material_vorne"]

_SYNTAX = [
    ("expected ':'", "Am Ende dieser Zeile fehlt ein Doppelpunkt „:“. Nach for, while, if, else und def "
                     "steht immer ein Doppelpunkt."),
    ("expected an indented block", "Nach einer Zeile mit Doppelpunkt muss mindestens eine eingerückte "
                                   "Zeile folgen (4 Leerzeichen oder die Tab-Taste)."),
    ("unexpected indent", "Diese Zeile ist eingerückt, gehört aber zu keinem Block. Entferne die "
                          "Leerzeichen am Zeilenanfang."),
    ("unindent does not match", "Die Einrückung dieser Zeile passt zu keiner Zeile darüber. Rücke immer "
                                "in Schritten von 4 Leerzeichen ein."),
    ("inconsistent use of tabs", "Hier sind Tabs und Leerzeichen gemischt. Rücke nur mit Leerzeichen ein."),
    ("was never closed", "Hier wurde eine Klammer geöffnet, aber nicht wieder geschlossen."),
    ("unmatched", "Hier steht eine schließende Klammer, zu der es keine öffnende gibt."),
    ("does not match opening parenthesis", "Die schließende Klammer passt nicht zur öffnenden."),
    ("unterminated string", "Ein Text in Anführungszeichen wurde nicht abgeschlossen. Texte stehen "
                            "zwischen zwei Anführungszeichen, z. B. \"holz\"."),
    ("unterminated triple-quoted", "Ein Text in dreifachen Anführungszeichen wurde nicht abgeschlossen."),
    ("Maybe you meant '==' or ':=' instead of '='", "Für einen Vergleich schreibt man zwei "
                                                     "Gleichheitszeichen: ==. Ein einzelnes = legt einen Wert ab."),
    ("cannot assign to function call", "Links vom = darf kein Befehl stehen. Willst du vergleichen? "
                                        "Dann schreibe =="),
    ("Perhaps you forgot a comma", "Hier fehlt vermutlich ein Komma zwischen zwei Angaben."),
    ("invalid decimal literal", "Ein Name darf nicht mit einer Ziffer beginnen, und Kommazahlen schreibt "
                                "man mit Punkt (2.5)."),
    ("'return' outside function", "return darf nur innerhalb einer Funktion (def) stehen."),
    ("'break' outside loop", "break darf nur innerhalb einer Schleife stehen."),
    ("invalid character", "Hier steht ein Zeichen, das Python nicht kennt – oft ein typografisches "
                          "Anführungszeichen („ “) statt \" oder ein Gedankenstrich statt -."),
    ("invalid syntax", "Python versteht diese Zeile nicht."),
]


GROSS_GESCHRIEBEN = re.compile(r"\s*(For|While|If|Elif|Else|Def)\b")


def _syntaxfehler(e, code=""):
    msg = e.msg or ""
    text = next((t for muster, t in _SYNTAX if muster in msg), "Python versteht diese Zeile nicht.")
    zeile = e.lineno
    zeilen = code.splitlines()
    gross = GROSS_GESCHRIEBEN.match(zeilen[zeile - 1]) if zeile and 0 < zeile <= len(zeilen) else None
    if gross:
        wort = gross.group(1)
        text = (f"„{wort.lower()}“ wird kleingeschrieben: {wort.lower()} statt {wort}. "
                "Python unterscheidet Groß- und Kleinschreibung.")
    # „expected ':'“ steht manchmal erst in der nächsten Zeile – Python meldet die Zeile mit dem Problem
    return {"art": "syntax", "text": text, "original": f"{type(e).__name__}: {msg}", "zeile": zeile}


def _zeile_aus(tb):
    zeile = None
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == DATEINAME:
            zeile = tb.tb_lineno
        tb = tb.tb_next
    return zeile


def _ohne_anfuehrungszeichen(name, code):
    """Steht der unbekannte Name als Angabe in kubi.baue(…) oder kubi.sage(…)? Dann der Befehl mit Text."""
    try:
        baum = ast.parse(code)
    except SyntaxError:
        return None
    for k in ast.walk(baum):
        if (isinstance(k, ast.Call) and isinstance(k.func, ast.Attribute) and k.func.attr in ("baue", "sage")
                and isinstance(k.func.value, ast.Name) and k.func.value.id == NAME
                and any(isinstance(a, ast.Name) and a.id == name for a in k.args)):
            return f'{NAME}.{k.func.attr}("{name}")'
    return None


def _namensfehler(e, namensraum, code=""):
    name = getattr(e, "name", None)
    if not name:
        teile = str(e).split("'")
        name = teile[1] if len(teile) > 2 else "?"
    mit_text = _ohne_anfuehrungszeichen(name, code)
    if mit_text:
        text = f"„{name}“ kenne ich nicht. Soll das ein Text sein? Dann fehlen die Anführungszeichen: {mit_text}."
        eigene = [n for n in namensraum if not n.startswith("_") and n != NAME]
        variable = difflib.get_close_matches(name, eigene, n=1, cutoff=0.7)
        if variable:
            return text + f" Meintest du die Variable „{variable[0]}“?"
        return text + " Wenn es eine Variable ist: Hast du ihr vorher mit = einen Wert gegeben?"
    if name in KUBI_BEFEHLE:
        return f"„{name}“ ist ein Befehl für Kubi. Schreibe kubi. davor: kubi.{name}(…)"
    if name in ("figur", "Figur"):
        return f"„{name}“ kenne ich nicht. In dieser Lernumgebung heißt Kubi im Programm kubi: kubi.gehe() statt {name}.gehe()."
    if name in ("Kubi", "KUBI"):
        return f"„{name}“ kenne ich nicht. Kubi wird im Programm klein geschrieben: kubi."
    if name in ("wahr", "falsch", "true", "false"):
        return f"„{name}“ kenne ich nicht. In Python heißt es True und False (groß geschrieben)."
    kandidaten = [n for n in namensraum if not n.startswith("_")] + dir(builtins) + keyword.kwlist
    vorschlag = difflib.get_close_matches(name, kandidaten, n=1, cutoff=0.7)
    text = f"Den Namen „{name}“ kenne ich nicht."
    if vorschlag:
        text += f" Meintest du „{vorschlag[0]}“?"
    else:
        text += (" Ist er falsch geschrieben? Wenn es eine Variable ist: Hast du ihr vorher mit = "
                 "einen Wert gegeben?")
    return text


def _laufzeitfehler(e, namensraum, code=""):
    original = f"{type(e).__name__}: {e}"
    if isinstance(e, NameError):
        text = _namensfehler(e, namensraum, code)
    elif isinstance(e, TypeError) and "positional argument" in str(e):
        text = "Dieser Befehl bekommt zu viele oder zu wenige Angaben in den Klammern."
    elif isinstance(e, TypeError) and "not callable" in str(e):
        text = "Hier wird etwas wie ein Befehl mit () aufgerufen, das kein Befehl ist."
    elif isinstance(e, TypeError) and ("can only concatenate" in str(e) or "unsupported operand" in str(e)):
        text = ("Hier werden Dinge verknüpft, die nicht zusammenpassen, z. B. eine Zahl und ein Text. "
                "str(zahl) macht aus einer Zahl einen Text.")
    elif isinstance(e, TypeError) and "object cannot be interpreted as an integer" in str(e):
        text = "Hier wird eine ganze Zahl gebraucht, z. B. bei range(…)."
    elif isinstance(e, ZeroDivisionError):
        text = "Hier wird durch 0 geteilt – das geht nicht."
    elif isinstance(e, RecursionError):
        text = "Eine Funktion ruft sich immer wieder selbst auf und hört nicht auf."
    elif isinstance(e, AttributeError):
        text = "Diesen Befehl oder diese Eigenschaft gibt es hier nicht. Prüfe die Schreibweise."
    elif isinstance(e, (ValueError, IndexError, KeyError)):
        text = "Hier passt ein Wert nicht."
    else:
        text = "Beim Ausführen ist ein Fehler aufgetreten."
    return {"art": "laufzeit", "text": text, "original": original}


def fehlende_klammern(code):
    """Befehl oder Abfrage von kubi bzw. eine eigene Funktion ohne Aufruf, z. B. ``kubi.drehe_links`` oder
    ``while kubi.vorne_frei:`` – Python meldet das nicht, das Programm tut nur nicht, was gemeint ist.
    Ergebnis: (Zeile, Text) der ersten Stelle oder None."""
    try:
        baum = ast.parse(code)
    except SyntaxError:
        return None
    eigene = {k.name for k in ast.walk(baum) if isinstance(k, ast.FunctionDef)}
    aufgerufen = {id(k.func) for k in ast.walk(baum) if isinstance(k, ast.Call)}
    stellen = []
    for k in ast.walk(baum):
        if id(k) in aufgerufen:
            continue
        if (isinstance(k, ast.Attribute) and k.attr in KUBI_BEFEHLE and isinstance(k.value, ast.Name)
                and k.value.id == NAME and isinstance(k.ctx, ast.Load)):
            stellen.append((k.lineno, k.col_offset, f"{NAME}.{k.attr}()"))
        elif isinstance(k, ast.Name) and k.id in eigene and isinstance(k.ctx, ast.Load):
            stellen.append((k.lineno, k.col_offset, f"{k.id}()"))
    if not stellen:
        return None
    zeile, _, aufruf = min(stellen)
    return zeile, (f"Hier fehlen die Klammern: {aufruf}. Ohne Klammern wird der Befehl nicht ausgeführt – "
                   "auch wenn keine Angabe hineinkommt.")


# ---------------------------------------------------------------------------------------------
# Bausteine, die über kubix hinaus verlangt werden können (kubix kennt Schleife, Bedingung, Funktion)

def _hat_variable(baum):
    for k in ast.walk(baum):
        if isinstance(k, ast.Assign) and any(isinstance(z, ast.Name) for z in k.targets):
            return True
        if isinstance(k, (ast.AugAssign, ast.AnnAssign)) and isinstance(k.target, ast.Name):
            return True
    return False


def _hat_schleife_in_schleife(baum):
    schleifen = (ast.For, ast.While)
    return any(isinstance(innen, schleifen)
               for aussen in ast.walk(baum) if isinstance(aussen, schleifen)
               for innen in ast.walk(aussen) if innen is not aussen)


def _hat_while(baum):
    return any(isinstance(k, ast.While) for k in ast.walk(baum))


ZUSATZ_BAUSTEINE = {
    "while": (_hat_while, "eine while-Schleife"),
    "variable": (_hat_variable, "eine Variable (zum Beispiel anzahl = 0)"),
    "verschachtelt": (_hat_schleife_in_schleife, "eine Schleife in einer Schleife"),
}


def fehlende_zusatzbausteine(code, verlangt):
    try:
        baum = ast.parse(code)
    except SyntaxError:
        return []
    return [text for name, (pruefe, text) in ZUSATZ_BAUSTEINE.items() if name in verlangt and not pruefe(baum)]


# ---------------------------------------------------------------------------------------------
# Aufgaben, deren Welt bei jedem Ausführen anders aussieht (in kurs.js: zufall und schwerer)

def _gold_x(daten):
    return next(z["x"] for z in daten["ziele"] if z["art"] == "steht_auf")


def mit_baechen(daten, nass, gold=None):
    """Die Aufgabe mit Bächen auf den Feldern ``nass`` (x-Werte), dem goldenen Feld bei ``gold`` (sonst wie in der
    Datei) und passenden Zielen: Auf Gras und Gold steht keine Brücke."""
    y, start, welt = daten["figur"]["y"], daten["figur"]["x"], daten["welt"]
    gold = _gold_x(daten) if gold is None else gold
    spalten = [spalte if x <= start else [["wasser" if x in nass else "gras"] for _ in spalte]
               for x, spalte in enumerate(welt["spalten"])]
    spalten[gold][y] = ["gold"]
    ziele = [{**z, "x": gold} for z in daten["ziele"] if z["art"] == "steht_auf"]
    ziele += [{"art": "bloecke", "x": x, "y": y, "anzahl": 0,
               "meldung": "Kubi steht auf dem goldenen Feld, hat aber auch dort gebaut, wo kein Bach fließt. "
                          "Eine Brücke braucht Kubi nur, falls vorne Wasser ist."}
              for x in range(start + 1, gold + 1) if x not in nass]
    return {**daten, "welt": {**welt, "spalten": spalten}, "ziele": ziele}


def baeche(daten, gold=None):
    """Alle Lagen der Bäche: 3 oder 4 nasse Felder, mindestens zwei Bäche, jeder höchstens 2 Felder breit."""
    weg = range(daten["figur"]["x"] + 1, _gold_x(daten) if gold is None else gold)
    lagen = []
    for anzahl in (3, 4):
        for nass in itertools.combinations(weg, anzahl):
            anfaenge = sum(x - 1 not in nass for x in nass)
            if anfaenge >= 2 and not any(x + 1 in nass and x + 2 in nass for x in nass):
                lagen.append(mit_baechen(daten, nass, gold))
    return lagen


def baeche_gold(daten):
    """Noch schwerer: Auch das goldene Feld liegt jedes Mal woanders (5 Schritte entfernt bis zum Platz in der Datei)."""
    return [lage for gold in range(daten["figur"]["x"] + 5, _gold_x(daten) + 1) for lage in baeche(daten, gold)]


def _mit_feldern(daten, felder, **ziel):
    """Die Aufgabe auf leerem Gras mit den Feldern ``felder``: {(x, y): Stapel}, das Ziel „steht_auf“ mit ``ziel``."""
    welt = daten["welt"]
    spalten = [[list(felder.get((x, y), ["gras"])) for y in range(welt["tiefe"])] for x in range(welt["breite"])]
    return {**daten, "welt": {**welt, "spalten": spalten},
            "ziele": [{**z, **ziel} if z["art"] == "steht_auf" else z for z in daten["ziele"]]}


def mit_mauern(daten, ecke, ende):
    """Bis zur Mauer: Kubi geht nach Norden bis in die Reihe ``ecke``, dort nach links bis zum goldenen Feld in der
    Spalte ``ende``. Hinter beiden steht eine Mauer."""
    x, mauer = daten["figur"]["x"], ["gras", "stein", "stein"]
    return _mit_feldern(daten, {(x, ecke - 1): mauer, (ende - 1, ecke): mauer, (ende, ecke): ["gold"]}, x=ende, y=ecke)


def mauern(daten):
    """Beide Wege sind 2 bis 5 Schritte lang."""
    f = daten["figur"]
    return [mit_mauern(daten, f["y"] - a, f["x"] - b) for a in range(2, 6) for b in range(2, 6)]


def mit_hoher_mauer(daten, hoehe):
    """Den Weg freiräumen: Direkt vor Kubi (nach Norden) stehen ``hoehe`` Steine übereinander."""
    f, ziel = daten["figur"], next(z for z in daten["ziele"] if z["art"] == "steht_auf")
    return _mit_feldern(daten, {(f["x"], f["y"] - 1): ["gras"] + ["stein"] * hoehe, (ziel["x"], ziel["y"]): ["gold"]})


def hohe_mauer(daten):
    """2, 4 oder 6 Steine: Keine feste Zahl von Schlägen passt für zwei dieser Höhen."""
    return [mit_hoher_mauer(daten, hoehe) for hoehe in (2, 4, 6)]


def mit_treppe(daten, stufen):
    """Treppe hinauf: ``stufen`` Stufen nach Osten, auf der letzten liegt Gold. Dahinter geht es zwei Felder eben weiter,
    deshalb genügt ``vorne_frei()`` nicht."""
    x, y = daten["figur"]["x"], daten["figur"]["y"]
    felder = {(x + n, y): ["gras"] + ["stein"] * n for n in range(1, stufen)}
    felder[(x + stufen, y)] = ["gras"] + ["stein"] * (stufen - 1) + ["gold"]
    felder.update({(x + stufen + n, y): ["gras"] + ["stein"] * stufen for n in (1, 2)})
    return _mit_feldern(daten, felder, x=x + stufen, y=y)


def treppe(daten):
    """2 bis 5 Stufen."""
    return [mit_treppe(daten, stufen) for stufen in range(2, 6)]


ZUFALL = {"baeche": baeche, "baeche_gold": baeche_gold, "mauern": mauern, "hohe_mauer": hohe_mauer, "treppe": treppe}


def _lauf_mit_zufall(code, daten, extra, zufall):
    """Gelöst ist die Aufgabe nur, wenn das Programm in **jeder** möglichen Welt klappt – ein Glückstreffer reicht
    nicht. Gezeigt wird die erste Welt, in der es scheitert, sonst die zuerst gewürfelte; möglichst nicht die von eben."""
    wuerfel = random.Random()                # eigener Zufall: ein seed() im Programm der Lernenden ändert nichts
    welten = ZUFALL[zufall](daten)
    wuerfel.shuffle(welten)
    # Jede Entfernung zum Gold gleich oft als erste (für weite Wege gibt es mehr Lagen), die sichtbare Welt zuletzt
    sichtbar = daten["welt"]["spalten"]
    orte = sorted({_gold_x(w) for w in welten})
    wuerfel.shuffle(orte)
    orte.sort(key=lambda x: any(stapel[-1] == "gold" for stapel in sichtbar[x]))
    welten.sort(key=lambda w: (orte.index(_gold_x(w)), w["welt"]["spalten"] == sichtbar))
    erstes = None
    for welt in welten:
        ergebnis = _lauf(code, _aufgabe(None, welt), extra)
        if not (ergebnis["bewertung"] or {}).get("geloest"):
            return ergebnis
        erstes = erstes or ergebnis
    return erstes


# ---------------------------------------------------------------------------------------------

def _aufgabe(nr, daten):
    if daten is not None:
        return D.aus_daten(daten, "zusatzaufgabe.kubix.json")
    if nr not in A._NACH_NR:
        raise ValueError(f"Aufgabe {nr} gibt es nicht")
    return A._NACH_NR[nr]


def lauf(code, nr=None, daten=None, nur_zeigen=False, extra=None, zufall=None):
    """Führt ``code`` aus. ``nur_zeigen``: ohne Bewertung (Startwelt aufbauen).
    ``extra``: zusätzlich verlangte Bausteine (Liste oder JSON-Text), z. B. ["variable"].
    ``zufall``: Name aus ZUFALL – die Welt wird bei jedem Lauf neu ausgewürfelt."""
    if isinstance(daten, str):
        daten = json.loads(daten)
    if isinstance(extra, str):
        extra = json.loads(extra)
    extra = list(extra or [])
    if zufall and not nur_zeigen:
        ergebnis = _lauf_mit_zufall(code, daten, extra, zufall)
    else:
        ergebnis = _lauf(code, _aufgabe(nr, daten), extra, nur_zeigen)
    return json.dumps(ergebnis, ensure_ascii=False)


def _lauf(code, a, extra, nur_zeigen=False):
    """Ein Lauf in einer Welt: {"ereignisse", "fehler", "bewertung"}."""
    ereignisse = []

    def beobachter(welt, bild):
        if len(ereignisse) > MAX_BILDER:
            raise ZuVieleSchritte()
        bild["art"] = "bild"
        ereignisse.append(bild)

    fehler = None
    alt_stdout, alt_input = sys.stdout, builtins.input
    kubix.beobachte(beobachter)
    sys.stdout = _Ausgabe(ereignisse)
    builtins.input = _kein_input
    namensraum = {"__name__": "__main__"}
    try:
        figur = a.aufbau()
        A._aktuell["aufgabe"], A._aktuell["figur"] = a, figur
        namensraum[NAME] = figur              # Kubi heißt im Programm „kubi“ (in kubix selbst „figur“)
        if not nur_zeigen:
            try:
                programm = compile(code, DATEINAME, "exec")
            except SyntaxError as e:
                fehler = _syntaxfehler(e, code)
            else:
                klammern = fehlende_klammern(code)
                if klammern:
                    fehler = {"art": "klammern", "zeile": klammern[0], "text": klammern[1]}
            if fehler is None:
                try:
                    exec(programm, namensraum)
                except KubixFehler as e:
                    fehler = {"art": "kubix", "text": str(e), "zeile": _zeile_aus(e.__traceback__)}
                except ZuVieleSchritte as e:
                    fehler = {"art": "endlos", "zeile": _zeile_aus(e.__traceback__),
                              "text": f"Kubi hat schon über {MAX_BILDER} Schritte gemacht. Steckt dein "
                                      "Programm in einer Endlosschleife? Prüfe, ob die Bedingung deiner "
                                      "while-Schleife irgendwann falsch wird."}
                except KeyboardInterrupt as e:
                    fehler = {"art": "endlos", "zeile": _zeile_aus(e.__traceback__),
                              "text": "Dein Programm lief zu lange und wurde angehalten. Steckt es in "
                                      "einer Endlosschleife?"}
                except SystemExit:
                    pass
                except Exception as e:      # beliebiger Fehler im Programm der Lernenden
                    fehler = _laufzeitfehler(e, namensraum, code)
                    fehler["zeile"] = _zeile_aus(e.__traceback__)
    finally:
        kubix.beobachte(None)
        sys.stdout, builtins.input = alt_stdout, alt_input

    bewertung = None
    if not nur_zeigen and fehler is None:
        figur = A._aktuell["figur"]         # falls das Programm selbst aufgabe(…) aufruft
        hinweis = A.bewerte(a, figur, code)           # Bewertung von kubix (Bausteine, dann Ziel)
        zusatz = fehlende_zusatzbausteine(code, extra)
        if hinweis is None and zusatz:
            hinweis = "Dein Programm soll " + " und ".join(zusatz) + " benutzen."
        bewertung = {"geloest": hinweis is None, "hinweis": hinweis,
                     "fehlende_bausteine": A.fehlende_bausteine(code, a.verlangt) + zusatz}
    return {"ereignisse": ereignisse, "fehler": fehler, "bewertung": bewertung}

