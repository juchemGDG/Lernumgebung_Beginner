"""Tests für py/laeufer.py mit CPython (im Browser läuft derselbe Code in Pyodide).

    python3 -m unittest discover -s test -p "test_*.py"
"""
import json
import os
import re
import sys
import unittest

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(WURZEL, "py"), os.path.join(WURZEL, "vendor", "kubix")]
sys.modules["pygame"] = None        # wie im Browser: kein pygame

import laeufer  # noqa: E402

AUFGABEN = json.load(open(os.path.join(WURZEL, "vendor", "kubix", "aufgaben.json"), encoding="utf-8"))["aufgaben"]


def lauf(code, nr=1, **kw):
    return json.loads(laeufer.lauf(code, nr=nr, **kw))


class Bewertung(unittest.TestCase):
    def test_musterloesungen(self):
        for a in AUFGABEN:
            with self.subTest(a["titel"]):
                r = lauf(a["loesung"], a["nr"])
                self.assertIsNone(r["fehler"])
                self.assertTrue(r["bewertung"]["geloest"], r["bewertung"])

    def test_leeres_programm(self):
        r = lauf("", 1)
        self.assertFalse(r["bewertung"]["geloest"])
        self.assertIn("(0|0)", r["bewertung"]["hinweis"])

    def test_ohne_verlangte_schleife(self):
        code = "kubi.gehe()\nkubi.drehe_rechts()\nkubi.gehe()\nkubi.drehe_links()\n" * 6
        r = lauf(code, 3)
        self.assertFalse(r["bewertung"]["geloest"])
        self.assertIn("Schleife", r["bewertung"]["hinweis"])
        self.assertEqual(r["bewertung"]["fehlende_bausteine"], ["eine Schleife (for oder while)"])

    def test_startbild_und_schritte(self):
        r = lauf("kubi.gehe(2)", 1)
        bilder = [e for e in r["ereignisse"] if e["art"] == "bild"]
        self.assertIn("welt", bilder[0])
        self.assertEqual(bilder[-1]["figuren"][0]["x"], 2.0)

    def test_nur_zeigen(self):
        r = lauf("kubi.gehe(2)", 2, nur_zeigen=True)
        self.assertIsNone(r["bewertung"])
        self.assertEqual(len(r["ereignisse"]), 1)

    def test_aufgabe_aus_daten(self):
        a = AUFGABEN[0]
        daten = {"format": "kubix-aufgabe", "version": 1, "titel": "Test", "text": "",
                 "welt": a["welt"], "figur": {"x": 0, "y": 0, "richtung": "osten"},
                 "ziele": [{"art": "steht_auf", "x": 2, "y": 0}], "verlangt": ["schleife"]}
        r = json.loads(laeufer.lauf("for i in range(2):\n    kubi.gehe()\n", daten=json.dumps(daten)))
        self.assertTrue(r["bewertung"]["geloest"])


    def test_zusaetzlich_variable_verlangt(self):
        ohne = "while kubi.hoehe_vorne() > kubi.hoehe_hier():\n    kubi.gehe()\nkubi.sage(7)\n"
        r = lauf(ohne, 7, extra='["variable"]')
        self.assertFalse(r["bewertung"]["geloest"])
        self.assertIn("Variable", r["bewertung"]["hinweis"])
        self.assertTrue(lauf(ohne, 7)["bewertung"]["geloest"])     # ohne Zusatz reicht kubix das
        mit = "n = 0\nwhile kubi.hoehe_vorne() > kubi.hoehe_hier():\n    kubi.gehe()\n    n += 1\nkubi.sage(n)\n"
        self.assertTrue(lauf(mit, 7, extra=["variable"])["bewertung"]["geloest"])

    def test_schleifenvariable_zaehlt_nicht_als_variable(self):
        r = lauf("for i in range(4):\n    kubi.gehe()\n", 1, extra=["variable"])
        self.assertIn("Variable", r["bewertung"]["hinweis"])


class Zusatzaufgaben(unittest.TestCase):
    def test_musterloesungen_der_zusatzaufgaben(self):
        ordner = os.path.join(WURZEL, "inhalte", "aufgaben")
        dateien = sorted(f for f in os.listdir(ordner) if f.endswith(".kubix.json"))
        self.assertGreaterEqual(len(dateien), 5)
        for name in dateien:
            with self.subTest(name):
                daten = json.load(open(os.path.join(ordner, name), encoding="utf-8"))
                r = json.loads(laeufer.lauf(daten["loesung"], daten=daten, extra=daten.get("extra")))
                self.assertIsNone(r["fehler"])
                self.assertTrue(r["bewertung"]["geloest"], r["bewertung"])
                self.assertFalse(json.loads(laeufer.lauf("", daten=daten))["bewertung"]["geloest"])


class Treppe(unittest.TestCase):
    """Die Treppe in drei Schritten: Die Hinweise führen Turm für Turm weiter."""
    STUFE = 'kubi.baue("stein")\n'

    def treppe(self, code, name="k5-stufen", **kw):
        with open(os.path.join(WURZEL, "inhalte", "aufgaben", f"{name}.kubix.json"), encoding="utf-8") as f:
            return json.loads(laeufer.lauf(code, daten=json.load(f), **kw))["bewertung"]

    def test_hinweise_je_stufe(self):
        eins = self.STUFE + "kubi.gehe()\n"
        zwei = eins + self.STUFE * 2 + "kubi.gehe()\n"
        drei = zwei + self.STUFE * 3 + "kubi.gehe()\n"
        for code, hinweis in (("", "erste Stufe"), (self.STUFE * 3, "fehlt nach dem ersten Stein"), (eins, "genau 2 Steinen"),
                              (zwei, "genau 3 Steinen"), (drei, "Treppe ist fertig")):
            with self.subTest(hinweis):
                b = self.treppe(code)
                self.assertFalse(b["geloest"])
                self.assertIn(hinweis, b["hinweis"])
        self.assertTrue(self.treppe(drei + "kubi.gehe()\n")["geloest"])

    def test_dritter_schritt_verlangt_schleife_in_schleife(self):
        einzeln = ('kubi.baue("stein")\nkubi.gehe()\nfor i in range(2):\n    kubi.baue("stein")\nkubi.gehe()\n'
                   'for i in range(3):\n    kubi.baue("stein")\nkubi.gehe(2)\n')
        self.assertTrue(self.treppe(einzeln)["geloest"])
        b = self.treppe(einzeln, "k5", extra=["verschachtelt"])
        self.assertFalse(b["geloest"])
        self.assertIn("Schleife in einer Schleife", b["hinweis"])
        kurz = ('for hoehe in range(1, 4):\n    for weite in range(hoehe):\n        kubi.baue("stein")\n'
                '    kubi.gehe(1)\nkubi.gehe(1)\n')
        self.assertTrue(self.treppe(kurz, "k5", extra=["verschachtelt"])["geloest"])


class Baeche(unittest.TestCase):
    """k6b: Die Bäche liegen bei jedem Ausführen woanders, gelöst ist nur, was in jeder Lage klappt."""

    @classmethod
    def setUpClass(cls):
        with open(os.path.join(WURZEL, "inhalte", "aufgaben", "k6b.kubix.json"), encoding="utf-8") as f:
            cls.daten = json.load(f)

    def lauf(self, code, daten=None):
        return json.loads(laeufer.lauf(code, daten=daten or self.daten, zufall="baeche"))

    @staticmethod
    def spalten(ergebnis):
        return next(e for e in ergebnis["ereignisse"] if "welt" in e)["welt"]["spalten"]

    def test_lagen(self):
        lagen = laeufer.baeche(self.daten)
        self.assertGreater(len(lagen), 50)
        self.assertIn(self.daten["welt"]["spalten"], [w["welt"]["spalten"] for w in lagen])
        for w in lagen:
            weg = "".join("~" if s[1] == ["wasser"] else "." for s in w["welt"]["spalten"])
            self.assertEqual((weg[0], w["welt"]["spalten"][9][1]), (".", ["gold"]))
            self.assertIn(weg.count("~"), (3, 4))
            self.assertGreaterEqual(len(weg.replace(".", " ").split()), 2)
            self.assertNotIn("~~~", weg)

    def test_musterloesung_klappt_immer(self):
        for _ in range(3):
            r = self.lauf(self.daten["loesung"])
            self.assertTrue(r["bewertung"]["geloest"], r)

    def test_gestueckelt_klappt_nie(self):
        """Genau auf die sichtbare Welt zugeschnitten: löst sie, aber nicht die Aufgabe."""
        code = ('kubi.gehe()\nkubi.baue("holz")\nkubi.gehe(3)\nfor i in range(2):\n    kubi.baue("holz")\n    kubi.gehe()\n'
                'while kubi.vorne_frei():\n    kubi.gehe()\n')
        self.assertTrue(json.loads(laeufer.lauf(code, daten=self.daten))["bewertung"]["geloest"])
        for _ in range(20):
            r = self.lauf(code)
            self.assertFalse((r["bewertung"] or {}).get("geloest"))
            self.assertNotEqual(self.spalten(r), self.daten["welt"]["spalten"])   # es war eine andere Welt zu sehen

    def test_ueberall_bauen_zaehlt_nicht(self):
        r = self.lauf('while kubi.material_vorne() != "gold":\n    kubi.baue("holz")\n    kubi.gehe()\nkubi.gehe()\n')
        self.assertIn("nur, falls vorne Wasser ist", r["bewertung"]["hinweis"])

    def test_selten_falsch_wird_immer_erkannt(self):
        """Nur falsch, wenn der Bach direkt vor Kubi beginnt."""
        for _ in range(5):
            r = self.lauf("kubi.gehe()\n" + self.daten["loesung"])
            self.assertIn("Da ist Wasser", r["fehler"]["text"])
            self.assertEqual(self.spalten(r)[1][1], ["wasser"])

    def test_seed_im_programm_aendert_nichts(self):
        welten = {json.dumps(self.spalten(self.lauf("import random\nrandom.seed(1)\n" + self.daten["loesung"]))) for _ in range(12)}
        self.assertGreater(len(welten), 1)

    def test_noch_schwerer(self):
        """Auch das goldene Feld liegt woanders: Abzählen genügt nur in der leichteren Fassung."""
        gold = lambda r: next(x for x, s in enumerate(self.spalten(r)) if s[1] == ["gold"])
        schwer = lambda code, daten=self.daten: json.loads(laeufer.lauf(code, daten=daten, zufall="baeche_gold"))
        self.assertEqual({laeufer._gold_x(w) for w in laeufer.baeche_gold(self.daten)}, {5, 6, 7, 8, 9})
        abzaehlen = 'for i in range(9):\n    if kubi.material_vorne() == "wasser":\n        kubi.baue("holz")\n    kubi.gehe()\n'
        self.assertTrue(self.lauf(abzaehlen)["bewertung"]["geloest"])
        orte, daten = set(), self.daten
        for _ in range(12):
            r = schwer(abzaehlen)
            self.assertIn("Das Ziel ist das goldene Feld", r["bewertung"]["hinweis"])
            vorher = gold({"ereignisse": [{"welt": daten["welt"]}]})
            r = schwer(self.daten["loesung"], daten)
            self.assertTrue(r["bewertung"]["geloest"], r["bewertung"])
            self.assertNotEqual(gold(r), vorher)            # das goldene Feld ist sichtbar gewandert
            orte.add(gold(r))
            daten = {**self.daten, "welt": next(e for e in r["ereignisse"] if "welt" in e)["welt"]}
        self.assertGreater(len(orte), 1)
        # Schalter wieder aus, obwohl gerade eine Welt mit kürzerem Weg zu sehen ist
        self.assertEqual(gold(self.lauf(self.daten["loesung"], daten)), 9)

    def test_namen_in_kurs_js(self):
        with open(os.path.join(WURZEL, "js", "kurs.js"), encoding="utf-8") as f:
            namen = re.findall(r"(?:zufall|schwerer): '(\w+)',", f.read().split("export const KURS")[1])
        self.assertEqual(namen, ["mauern", "hohe_mauer", "baeche", "baeche_gold", "treppe"])
        self.assertLessEqual(set(namen), set(laeufer.ZUFALL))


class Solange(unittest.TestCase):
    """Die while-Übungen und die Vorübung „Treppe hinauf“: Abzählen klappt nie, das while-Programm immer."""

    ALLE = {"solange-mauer": ("mauern", 16), "solange-weg": ("hohe_mauer", 3), "k7-treppe": ("treppe", 4)}

    def lauf(self, name, code, zufall=True):
        with open(os.path.join(WURZEL, "inhalte", "aufgaben", f"{name}.kubix.json"), encoding="utf-8") as f:
            daten = json.load(f)
        self.welt = self.ALLE[name][0]
        r = json.loads(laeufer.lauf(code or daten["loesung"], daten=daten, extra=["while"], zufall=self.welt if zufall else None))
        gezeigt = next(e for e in r["ereignisse"] if "welt" in e)["welt"]["spalten"]
        return r, gezeigt != daten["welt"]["spalten"], daten

    def test_musterloesung_klappt_immer_in_neuer_welt(self):
        for name in self.ALLE:
            for _ in range(5):
                r, neu, daten = self.lauf(name, None)
                self.assertTrue(r["bewertung"]["geloest"], r)
                self.assertTrue(neu, name)
            welten = [w["welt"]["spalten"] for w in laeufer.ZUFALL[self.welt](daten)]
            self.assertEqual(len(welten), self.ALLE[name][1])
            self.assertIn(daten["welt"]["spalten"], welten)

    def test_abzaehlen_klappt_nie(self):
        """Löst genau die sichtbare Welt (bis auf das verlangte while), aber nicht die Aufgabe."""
        for name, code in (("solange-mauer", "kubi.gehe(3)\nkubi.drehe_links()\nfor i in range(4):\n    kubi.gehe()\n"),
                           ("solange-weg", "for i in range(3):\n    kubi.baue_ab()\nkubi.gehe(3)\n"),
                           ("k7-treppe", "for i in range(4):\n    kubi.gehe()\n")):
            sichtbar = self.lauf(name, code, zufall=False)[0]
            self.assertEqual(sichtbar["bewertung"]["hinweis"], "Dein Programm soll eine while-Schleife benutzen.")
            for _ in range(10):
                r = self.lauf(name, code)[0]
                self.assertNotEqual((r["bewertung"] or {}).get("hinweis"), sichtbar["bewertung"]["hinweis"])
                self.assertFalse((r["bewertung"] or {}).get("geloest"))

    def test_nur_bis_zur_ersten_mauer(self):
        r = self.lauf("solange-mauer", "while kubi.vorne_frei():\n    kubi.gehe()\n")[0]
        self.assertIn("nach links drehen", r["bewertung"]["hinweis"])

    def test_treppe_braucht_den_hoehenvergleich(self):
        """Hinter der letzten Stufe geht es eben weiter: vorne_frei() und >= laufen am goldenen Feld vorbei."""
        for bedingung in ("vorne_frei()", "hoehe_vorne() >= kubi.hoehe_hier()", "hoehe_vorne() < kubi.hoehe_hier()"):
            r = self.lauf("k7-treppe", f"while kubi.{bedingung}:\n    kubi.gehe()\n")[0]
            self.assertIn("vorne höher ist als hier", r["bewertung"]["hinweis"], bedingung)

    def test_ohne_while_nicht_geloest(self):
        code = "for i in range(9):\n    if not kubi.vorne_frei():\n        kubi.baue_ab()\nkubi.gehe(3)\n"
        self.assertIn("while-Schleife", self.lauf("solange-weg", code)[0]["bewertung"]["hinweis"])


class TuermeAufBefehl(unittest.TestCase):
    """Vorübung zu Aufgabe 8: Die Meldungen führen vom ersten zum zweiten Turm."""

    def hinweis(self, rest):
        with open(os.path.join(WURZEL, "inhalte", "aufgaben", "k8-tuerme.kubix.json"), encoding="utf-8") as f:
            daten = json.load(f)
        code = 'def turm():\n    for i in range(3):\n        kubi.baue("ziegel")\n' + rest
        return json.loads(laeufer.lauf(code, daten=daten))["bewertung"]["hinweis"]

    def test_meldungen(self):
        self.assertIn("mit turm() auch aufgerufen", self.hinweis(""))
        self.assertIn("Der erste Turm stimmt", self.hinweis("turm()\n"))
        self.assertIn("Der erste Turm stimmt", self.hinweis("turm()\nkubi.drehe_rechts()\nturm()\n"))
        self.assertIsNone(self.hinweis("turm()\nkubi.drehe_links()\nturm()\n"))


class Ausgabe(unittest.TestCase):
    def test_print_zwischen_bildern(self):
        r = lauf("print('a')\nkubi.gehe()\nprint('b')\nprint('c')", 1)
        arten = [e["art"] for e in r["ereignisse"]]
        self.assertEqual(arten, ["bild", "text", "bild", "text"])
        self.assertEqual(r["ereignisse"][-1]["text"], "b\nc\n")

    def test_stdout_wird_zurueckgesetzt(self):
        alt = sys.stdout
        lauf("print(1)", 1)
        self.assertIs(sys.stdout, alt)

    def test_input_verboten(self):
        r = lauf("x = input()", 1)
        self.assertIn("input()", r["fehler"]["text"])


class Fehler(unittest.TestCase):
    def test_kubix_fehler_mit_zeile(self):
        r = lauf("kubi.gehe(1)\nkubi.drehe_links()\nkubi.gehe()", 1)
        self.assertEqual(r["fehler"]["art"], "kubix")
        self.assertIn("zu Ende", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 3)
        self.assertIsNone(r["bewertung"])

    def test_tippfehler_im_befehl(self):
        r = lauf("kubi.gehen(3)", 1)
        self.assertIn("Meintest du „gehe“", r["fehler"]["text"])

    def test_doppelpunkt_fehlt(self):
        r = lauf("for i in range(3)\n    kubi.gehe()", 1)
        self.assertEqual(r["fehler"]["art"], "syntax")
        self.assertIn("Doppelpunkt", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 1)
        self.assertIn("SyntaxError", r["fehler"]["original"])

    def test_einrueckung_fehlt(self):
        r = lauf("for i in range(3):\nkubi.gehe()", 1)
        self.assertIn("eingerückte", r["fehler"]["text"])

    def test_unerwartete_einrueckung(self):
        r = lauf("kubi.gehe()\n    kubi.gehe()", 1)
        self.assertIn("eingerückt", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 2)

    def test_klammer_offen(self):
        r = lauf("kubi.gehe(3\nkubi.gehe()", 1)
        self.assertIn("Klammer", r["fehler"]["text"])

    def test_typografische_anfuehrungszeichen(self):
        r = lauf("kubi.baue(„holz“)", 4)
        self.assertIn("Anführungszeichen", r["fehler"]["text"])

    def test_vergleich_mit_einem_gleich(self):
        r = lauf("if kubi.hoehe_vorne() = 2:\n    kubi.gehe()", 7)
        self.assertIn("==", r["fehler"]["text"])

    def test_befehl_ohne_figur(self):
        r = lauf("gehe(3)", 1)
        self.assertIn("kubi.gehe", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 1)

    def test_alter_name_figur(self):
        r = lauf("figur.gehe(3)", 1)
        self.assertIn("kubi.gehe()", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 1)

    def test_vertippte_variable(self):
        r = lauf("anzahl = 0\nanzhal = anzahl + 1\nkubi.sage(anzhl)", 7)
        self.assertIn("Meintest du", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 3)

    def test_variable_ohne_wert(self):
        r = lauf("kubi.gehe(schritte)", 1)
        self.assertIn("einen Wert gegeben", r["fehler"]["text"])

    def test_endlosschleife_mit_kubi(self):
        r = lauf("while True:\n    kubi.drehe_links()", 1)
        self.assertEqual(r["fehler"]["art"], "endlos")
        self.assertEqual(r["fehler"]["zeile"], 2)

    def test_falscher_typ(self):
        r = lauf("kubi.gehe('3')", 1)
        self.assertIn("ganze Zahl", r["fehler"]["text"])

    # B1: Klammern vergessen – läuft sonst ohne Meldung durch
    def test_klammern_fehlen_bei_befehl(self):
        r = lauf("kubi.gehe(4)\nkubi.drehe_links\nkubi.gehe(2)", 2)
        self.assertEqual(r["fehler"]["art"], "klammern")
        self.assertIn("Hier fehlen die Klammern: kubi.drehe_links()", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 2)

    def test_klammern_fehlen_bei_abfrage(self):
        r = lauf("while kubi.vorne_frei:\n    kubi.gehe()", 1)
        self.assertEqual(r["fehler"]["art"], "klammern")
        self.assertIn("kubi.vorne_frei()", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 1)

    def test_klammern_fehlen_bei_eigener_funktion(self):
        r = lauf("def zwei():\n    kubi.gehe(2)\n\nzwei\nzwei()", 1)
        self.assertEqual(r["fehler"]["art"], "klammern")
        self.assertIn("Hier fehlen die Klammern: zwei()", r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 4)

    def test_mit_klammern_keine_meldung(self):
        r = lauf("def zwei():\n    kubi.gehe(2)\n\nzwei()\nkubi.gehe(2)\nif kubi.vorne_frei():\n    pass", 1)
        self.assertIsNone(r["fehler"])

    # B2: Anführungszeichen vergessen
    def test_anfuehrungszeichen_fehlen_bei_baue(self):
        r = lauf("kubi.gehe(2)\nkubi.baue(holz)", 4)
        self.assertIn("Anführungszeichen", r["fehler"]["text"])
        self.assertIn('kubi.baue("holz")', r["fehler"]["text"])
        self.assertEqual(r["fehler"]["zeile"], 2)

    def test_anfuehrungszeichen_fehlen_bei_sage(self):
        r = lauf("kubi.sage(Hallo)", 1)
        self.assertIn('kubi.sage("Hallo")', r["fehler"]["text"])
        self.assertNotIn("Meintest du", r["fehler"]["text"])

    # B3: Schlüsselwort großgeschrieben
    def test_schluesselwort_gross(self):
        for code, wort in (("For i in range(3):\n    kubi.gehe()", "for"), ("While kubi.vorne_frei():\n    kubi.gehe()", "while"),
                           ("If kubi.vorne_frei():\n    kubi.gehe()", "if"), ("Def zwei():\n    kubi.gehe(2)", "def"),
                           ("if kubi.vorne_frei():\n    kubi.gehe()\nElse:\n    kubi.drehe_links()", "else")):
            with self.subTest(wort):
                r = lauf(code, 1)
                self.assertEqual(r["fehler"]["art"], "syntax")
                self.assertIn(f"„{wort}“ wird kleingeschrieben", r["fehler"]["text"])

    # B4: bewusst gewählter Begriff
    def test_einzelnes_gleich_legt_wert_ab(self):
        r = lauf("anzahl = 0\nif anzahl = 2:\n    kubi.gehe()", 7)
        self.assertIn("legt einen Wert ab", r["fehler"]["text"])
        self.assertNotIn("speichert", r["fehler"]["text"])

    def test_text_plus_zahl(self):
        r = lauf("print('Anzahl: ' + 3)", 1)
        self.assertIn("str(zahl)", r["fehler"]["text"])
        self.assertIn("TypeError", r["fehler"]["original"])


if __name__ == "__main__":
    unittest.main()
