"""Prüft vendor/kubix/aufgaben.json (erzeugt von tools/hole-kubix.py) gegen kubix selbst.

    python3 -m unittest discover -s test -p "test_*.py"
"""
import json
import os
import sys
import unittest

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(WURZEL, "vendor", "kubix")]
sys.modules["pygame"] = None        # wie im Browser: kein pygame

from kubix import aufgaben as A  # noqa: E402

DATEN = json.load(open(os.path.join(WURZEL, "vendor", "kubix", "aufgaben.json"), encoding="utf-8"))["aufgaben"]


class Startwelt(unittest.TestCase):
    def test_welt_ist_die_fertig_aufgebaute(self):
        """Die Aufgabenseite zeigt die Welt vor dem ersten Lauf – sie muss der von aufbau() entsprechen."""
        alt = os.environ.get("KUBIX_FENSTER")
        os.environ["KUBIX_FENSTER"] = "0"
        try:
            self.assertEqual(len(DATEN), len(A.AUFGABEN))
            for a, d in zip(A.AUFGABEN, DATEN):
                with self.subTest(a.titel):
                    welt = a.aufbau().welt
                    self.assertEqual((d["welt"]["breite"], d["welt"]["tiefe"], d["welt"]["max_hoehe"]),
                                     (welt.breite, welt.tiefe, welt.max_hoehe))
                    erwartet = [[list(s) for s in spalte] for spalte in welt._spalten]
                    self.assertEqual(d["welt"]["spalten"], erwartet)
        finally:
            if alt is None:
                os.environ.pop("KUBIX_FENSTER", None)
            else:
                os.environ["KUBIX_FENSTER"] = alt


if __name__ == "__main__":
    unittest.main()
