"""Prüft die Programmablaufpläne (bilder/pap-*.svg, inhalte/pap.json, npm run pap)."""
import ast
import importlib.util
import os
import unittest

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location("baue_pap", os.path.join(WURZEL, "tools", "baue-pap.py"))
P = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(P)


class Ablaufplaene(unittest.TestCase):
    def test_aktuell(self):
        """Pläne passen zu den Musterlösungen und Lektionen, keine Datei fehlt oder ist übrig."""
        soll = P.alles()
        for pfad, inhalt in soll.items():
            with self.subTest(pfad):
                self.assertTrue(os.path.exists(os.path.join(WURZEL, pfad)), "fehlt: npm run pap")
                self.assertEqual(P.lies(WURZEL, pfad), inhalt, "veraltet: npm run pap")
        da = {f"bilder/{f}" for f in os.listdir(P.BILDER) if f.startswith("pap-")}
        self.assertEqual(da - set(soll), set())

    def test_jede_aufgabe_mit_programm_hat_einen_plan(self):
        self.assertEqual(len(P.aufgaben()), 23)       # alle außer b1 (nur Schaltung)
        self.assertNotIn("b1", P.aufgaben())

    def test_jede_lektion_mit_programm_zeigt_ihren_plan(self):
        lektionen = P.lektionen()
        self.assertEqual(len(lektionen), 13)
        for name, code in lektionen.items():
            datei = next(f for f in os.listdir(P.INHALTE) if f.split("_", 1)[-1] == f"{name}.md")
            text = P.lies(P.INHALTE, datei)
            for bild, (_, beschreibung) in P.plaene(name, code, einzeln=True).items():
                with self.subTest(bild):
                    self.assertIn(f"> ![{beschreibung}](bilder/{bild})", text)

    def test_unbekanntes_faellt_auf(self):
        for code in ("kubi.schiebe()", "while kubi.hoehe_hier() < 3:\n    kubi.gehe()", "x = y * 2"):
            with self.subTest(code), self.assertRaises(ValueError):
                P.bloecke(ast.parse(code).body, {})

    def test_worte_statt_python(self):
        """Der Plan soll helfen, aber nicht die Lösung hinschreiben."""
        for name, code in P.aufgaben().items():
            for bild, (_, beschreibung) in P.plaene(name, code).items():
                self.assertNotRegex(beschreibung, r"kubi\.|range|while|for |sleep|\(\)|==", bild)


if __name__ == "__main__":
    unittest.main()
