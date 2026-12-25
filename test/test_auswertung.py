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


def stand(schritte, dauer=None):
    return {"format": "lernumgebung-lernstand", "version": 1, "schritte": schritte, "einstellungen": {"board": "esp32"}, "dauer": dauer or {}}


def node(programm, *argumente):
    """Ausgabe (JSON) eines Programms mit den Modulen des Kurses, None ohne Node."""
    try:
        r = subprocess.run(["node", "--input-type=module", "-e", programm, *argumente], cwd=WURZEL, capture_output=True, text=True, encoding="utf-8")
    except FileNotFoundError:
        return None
    if r.returncode:
        raise AssertionError(r.stderr)
    return json.loads(r.stdout)


def geloest(laeufe=1, **felder):
    return {"erledigt": True, "versuche": laeufe, "versucheBisErfolg": laeufe, "tipps": 0, **felder}


class TestAuswertung(unittest.TestCase):
    def test_kurs_wie_in_kurs_js(self):
        erwartet = node("import { alleSchritte } from './js/kurs.js';"
                        "console.log(JSON.stringify(alleSchritte().map((s) => [s.id, s.typ, s.titel, s.pflicht, s.teil.id, s.kapitel.id,"
                        " s.kapitel.ziel ?? '', s.vieleVersuche ?? 5])))")
        if erwartet is None:
            self.skipTest("node nicht verfügbar")
        self.assertEqual([list(s) for s in A.lies_kurs()], erwartet)

    def test_uebersprungen_wie_im_kurs(self):
        faelle = [{"k5": geloest()}, {"k5": geloest(loesungGesehen=True)}, {"k5": {"erledigt": False, "versuche": 3}},
                  {"k3": geloest(), "k5": geloest(), "strom-quiz": geloest(), "k7": geloest()}]
        js = node("import { KURS } from './js/kurs.js'; import * as F from './js/fortschritt.js';"
                  "const faelle = JSON.parse(process.argv[1]);"
                  "console.log(JSON.stringify(faelle.map((schritte) => KURS.teile.flatMap((t) => t.kapitel)"
                  ".flatMap((k) => [...F.uebersprungen(k, { schritte })]))))", json.dumps(faelle))
        if js is None:
            self.skipTest("node nicht verfügbar")
        for fall, erwartet in zip(faelle, js):
            with self.subTest(fall):
                self.assertEqual(A.uebersprungen(A.lies_kurs(), stand(fall)), set(erwartet))
        self.assertIn("k5-turm", js[0])
        self.assertEqual(js[1:3], [[], []])

    def test_dauer_haengt_leicht(self):
        kurs = [A.Schritt("a", "aufgabe", "Leicht", True, "teil1", "x", "z"), A.Schritt("b", "aufgabe", "Schwer", True, "teil1", "x", "z"),
                A.Schritt("z", "aufgabe", "Ziel", True, "teil1", "x", "z"), A.Schritt("q", "quiz", "Quiz", True, "teil1", "x", "z")]
        quiz = {"erledigt": True, "ersterQuizAnteil": 1.0}
        langsam = stand({"a": geloest(), "b": geloest(7), "z": geloest(2), "q": quiz},
                        {i: {"gesamt": 600, "bisErfolg": s} for i, s in (("a", 60), ("b", 1200), ("z", 300), ("q", 120))})
        schnell = stand({"z": geloest(), "q": quiz}, {"z": {"gesamt": 240, "bisErfolg": 200}, "q": {"gesamt": 60, "bisErfolg": 60}})
        abgebrochen = stand({"a": geloest(), "b": {"erledigt": False, "versuche": 9, "tipps": 3, "loesungGesehen": True}},
                            {"b": {"gesamt": 900, "bisErfolg": None}})
        staende = [langsam] * 4 + [schnell, abgebrochen, abgebrochen]
        z = {x["id"]: x for x in A.werte_aus(kurs, staende)}
        self.assertEqual((z["a"]["uebersprungen"], z["b"]["uebersprungen"], z["q"]["uebersprungen"]), (1, 1, 0))
        self.assertEqual((z["a"]["minuten"], z["b"]["minuten"], z["b"]["haengen_geblieben"]), (1, 20, 2))
        self.assertEqual(A.gruende(z["b"]), ["Median 7 Läufe bis zum Erfolg", "2 von 6 mit Musterlösung", "2 von 6 nicht geschafft",
                                             "Median 20 Minuten"])
        self.assertEqual([i for i in z if A.gruende(z[i])], ["b"])
        self.assertEqual([i for i in z if A.leicht(z[i])], ["a"])       # die Zielaufgabe nie, sie belegt das Kapitel
        self.assertEqual(A.dauer_je_teil(kurs, staende), [("teil1", 5, 40, 5, 40, 1)])
        text = A.als_markdown(list(z.values()), [], len(staende), 0, A.dauer_je_teil(kurs, staende))
        self.assertIn("| Teil 1 | 5 | 40 Min. | 5 Min. | 40 Min. | 1 |", text)
        self.assertIn("| Leicht (a) | 6 | 1 | 1", text)

    def test_wenige_personen_nichts_als_leicht(self):
        kurs = [A.Schritt("a", "aufgabe", "A")]
        z = A.werte_aus(kurs, [stand({"a": geloest()})] * (A.WENIGE - 1))
        self.assertFalse(A.leicht(z[0]))
        self.assertIn("**Erst 4 Datei(en):**", A.als_markdown(z, [], A.WENIGE - 1, 0))

    def test_kennzahlen(self):
        kurs = [A.Schritt("k1", "aufgabe", "Aufgabe 1"), A.Schritt("q", "quiz", "Quiz"), A.Schritt("z", "aufgabe", "Zusatz", False)]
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
            with open(os.path.join(d, "auswertung-x1.json"), "w") as f:
                json.dump({"format": "lernumgebung-auswertung", "version": 1, "schritte": {"k1": geloest()}, "dauer": {"k1": "kaputt"}}, f)
            with open(os.path.join(d, "kaputt.json"), "w") as f:
                f.write("{")
            puffer = io.StringIO()
            with redirect_stdout(puffer):
                A.main([d, "--csv", os.path.join(d, "x.csv")])
            text = puffer.getvalue()
            self.assertIn("2 Datei(en) ausgewertet, 1 unlesbar", text)
            self.assertNotIn("GEHEIM", text)
            self.assertNotIn("anna", text)
            with open(os.path.join(d, "x.csv"), encoding="utf-8") as f:
                self.assertIn("k1", f.read())


if __name__ == "__main__":
    unittest.main()
