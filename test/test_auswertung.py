"""Tests für tools/auswertung.py (Auswertung der Erprobung)."""
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(WURZEL, "tools"))
import auswertung as A  # noqa: E402


def stand(schritte):
    return {"format": "lernumgebung-lernstand", "version": 1, "schritte": schritte, "einstellungen": {"board": "esp32"}}


class TestAuswertung(unittest.TestCase):
    def test_kurs_wie_in_kurs_js(self):
        ids = [s[0] for s in A.lies_kurs()]
        node = subprocess.run(["node", "--input-type=module", "-e",
                               "import('./js/kurs.js').then(m => console.log(JSON.stringify(m.alleSchritte().map(s => [s.id, s.pflicht]))))"],
                              cwd=WURZEL, capture_output=True, text=True)
        if node.returncode != 0:
            self.skipTest("node nicht verfügbar")
        erwartet = json.loads(node.stdout)
        self.assertEqual(ids, [i for i, _ in erwartet])
        self.assertEqual([s[3] for s in A.lies_kurs()], [p for _, p in erwartet])

    def test_kennzahlen(self):
        kurs = [("k1", "aufgabe", "Aufgabe 1", True), ("q", "quiz", "Quiz", True), ("z", "aufgabe", "Zusatz", False)]
        staende = [
            stand({"k1": {"erledigt": True, "versuche": 2, "versucheBisErfolg": 2, "tipps": 0},
                   "q": {"erledigt": True, "ersterQuizAnteil": 0.6}}),
            stand({"k1": {"erledigt": True, "versuche": 8, "versucheBisErfolg": 6, "tipps": 3, "loesungGesehen": True},
                   "q": {"erledigt": True, "ersterQuizAnteil": 1.0}}),
            stand({"k1": {"erledigt": False, "versuche": 1, "tipps": 1}}),
        ]
        z = {x["id"]: x for x in A.werte_aus(kurs, staende)}
        self.assertEqual((z["k1"]["begonnen"], z["k1"]["erledigt"]), (3, 2))
        self.assertEqual((z["k1"]["laeufe_median"], z["k1"]["laeufe_max"]), (4, 6))
        self.assertEqual(z["k1"]["tipps_mittel"], 1.3)
        self.assertEqual(z["k1"]["loesung_vorher"], 1)
        self.assertEqual((z["q"]["quiz_erster_mittel"], z["q"]["quiz_erster_unter_75"]), (80, 1))
        self.assertEqual(z["z"]["begonnen"], 0)
        self.assertEqual(A.bis_wohin(kurs, staende), [("(noch nichts erledigt)", 1), ("Quiz (q)", 2)])

    def test_aufruf_mit_ordner_ohne_code_und_dateinamen(self):
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, "lernstand-anna.json"), "w") as f:
                json.dump(stand({"k1": {"erledigt": True, "versuche": 1, "versucheBisErfolg": 1, "tipps": 0, "code": "GEHEIM()"}}), f)
            with open(os.path.join(d, "kaputt.json"), "w") as f:
                f.write("{")
            puffer = io.StringIO()
            with redirect_stdout(puffer):
                A.main([d, "--csv", os.path.join(d, "x.csv")])
            text = puffer.getvalue()
            self.assertIn("1 Lernstand-Datei(en) ausgewertet, 1 unlesbar", text)
            self.assertNotIn("GEHEIM", text)
            self.assertNotIn("anna", text)
            with open(os.path.join(d, "x.csv"), encoding="utf-8") as f:
                self.assertIn("k1", f.read())


if __name__ == "__main__":
    unittest.main()
