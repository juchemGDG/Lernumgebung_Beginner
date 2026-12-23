"""Prüft das Kompendium „Kubis Befehle“ (inhalte/befehle.json und inhalte/kubis-befehle.pdf, npm run befehle).

    python3 -m unittest discover -s test -p "test_*.py"
"""
import importlib.util
import json
import os
import re
import unittest

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location("baue_befehle", os.path.join(WURZEL, "tools", "baue-befehle.py"))
B = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(B)

with open(B.JSON_DATEI, encoding="utf-8") as f:
    DATEN = json.load(f)
PDF = DATEN.pop("pdf")


class Kompendium(unittest.TestCase):
    def test_json_ist_aktuell(self):
        """baue() führt alle Beispiele mit kubix aus und bricht ab, wenn ein Befehl fehlt oder ein Beispiel nicht läuft."""
        self.assertEqual(DATEN, json.loads(json.dumps(B.baue())), "veraltet: npm run befehle")

    def test_pdf_passt_zur_json(self):
        self.assertEqual(PDF.get("stand"), B.stand(DATEN), "PDF veraltet: npm run befehle")
        with open(B.PDF_DATEI, "rb") as f:
            inhalt = f.read()
        self.assertTrue(inhalt.startswith(b"%PDF-"))
        self.assertEqual(len(re.findall(rb"/Type\s*/Page\b", inhalt)), PDF["seiten"])

    def test_antworten_der_abfragen(self):
        antworten = {b["id"]: [x["antwort"] for x in b["bilder"]] for g in DATEN["gruppen"] if g["id"] == "nachsehen" for b in g["befehle"]}
        self.assertEqual(antworten, {"vorne_frei": ["True", "False"], "material_vorne": ['"wasser"', '"gold"'],
                                     "hoehe_vorne": ["1", "3"], "hoehe_hier": ["1", "3"]})

    def test_bilder_der_bausteine_sind_da(self):
        for b in DATEN["bausteine"]:
            with self.subTest(b["titel"]):
                self.assertTrue(b.get("bilder") or os.path.exists(os.path.join(WURZEL, "bilder", b["bild"])))


if __name__ == "__main__":
    unittest.main()
