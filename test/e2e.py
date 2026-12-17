"""Browser-Test der Oberfläche (Playwright, Chromium).

    pip install playwright && python -m playwright install chromium
    python test/e2e.py [--bilder ORDNER]

Startet serve.py auf einem freien Port und prüft die wichtigsten Abläufe.
"""
import json
import os
import socket
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright, expect

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
BILDER = sys.argv[sys.argv.index("--bilder") + 1] if "--bilder" in sys.argv else None


def freier_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def foto(seite, name):
    if BILDER:
        seite.screenshot(path=os.path.join(BILDER, f"{name}.png"), full_page=False)


def main():
    port = freier_port()
    server = subprocess.Popen([sys.executable, os.path.join(WURZEL, "serve.py"), str(port), "--no-browser"])
    url = f"http://localhost:{port}/"
    fehler = []
    try:
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=0.1).close()
                break
            except OSError:
                time.sleep(0.1)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            seite = browser.new_page(viewport={"width": 1280, "height": 860}, accept_downloads=True)
            seite.on("pageerror", lambda e: fehler.append(str(e)))
            seite.on("console", lambda m: m.type == "error" and fehler.append(m.text))

            seite.goto(url)
            expect(seite.locator("h1")).to_contain_text("Programmieren mit MicroPython")
            assert seite.evaluate("crossOriginIsolated"), "Seite ist nicht cross-origin-isoliert"
            foto(seite, "1-start")

            seite.get_by_role("link", name="Loslegen").click()
            expect(seite.locator("h1")).to_contain_text("Worum es geht")
            expect(seite.locator(".lektion h2").first).to_be_visible()
            foto(seite, "2-lektion")

            seite.get_by_role("button", name="Gelesen – weiter").click()
            expect(seite.locator("h1")).to_contain_text("So arbeitest du hier")
            expect(seite.locator('.schritt.erledigt a[href="#/s/start-willkommen"]')).to_be_visible()

            # Lernstand liegt im localStorage
            roh = json.loads(seite.evaluate("localStorage.getItem('lernumgebung.lernstand.v1')"))
            assert roh["schritte"]["start-willkommen"]["erledigt"] is True

            # Platzhalter für noch nicht umgesetzte Schritte
            seite.goto(url + "#/s/b1")
            expect(seite.locator(".kasten-titel")).to_contain_text("In Vorbereitung")

            # Lernstand-Seite: Board wählen, exportieren, löschen, importieren
            seite.get_by_role("link", name="Lernstand", exact=True).click()
            expect(seite.locator("h1")).to_have_text("Dein Lernstand")
            seite.get_by_label("Raspberry Pi Pico 2 W").check()
            foto(seite, "3-lernstand")
            with seite.expect_download() as dl:
                seite.get_by_role("button", name="Lernstand exportieren").click()
            datei = dl.value.path()
            exportiert = json.load(open(datei, encoding="utf-8"))
            assert exportiert["einstellungen"]["board"] == "pico"

            seite.once("dialog", lambda d: d.accept())
            seite.get_by_role("button", name="Lernstand löschen").click()
            expect(seite.locator(".gesamt")).to_contain_text("0 von")

            seite.once("dialog", lambda d: d.accept())
            seite.locator('input[data-aktion="import"]').set_input_files(datei)
            expect(seite.locator("#meldung")).to_contain_text("eingelesen")
            expect(seite.get_by_label("Raspberry Pi Pico 2 W")).to_be_checked()
            expect(seite.locator(".gesamt")).to_contain_text("1 von")

            # schmaler Bildschirm: Menü ein-/ausklappen
            seite.set_viewport_size({"width": 400, "height": 800})
            seite.goto(url + "#/s/start-bedienung")
            nav = seite.locator("#navigation")
            seite.wait_for_timeout(300)
            assert nav.bounding_box()["x"] < 0, "Navigation sollte eingeklappt sein"
            seite.get_by_role("button", name="Kursübersicht ein- oder ausblenden").click()
            seite.wait_for_timeout(300)
            assert nav.bounding_box()["x"] >= 0, "Navigation sollte sichtbar sein"
            foto(seite, "4-schmal")

            # --- kubix-Aufgabe ----------------------------------------------------------------
            seite.set_viewport_size({"width": 1400, "height": 900})
            seite.goto(url + "#/s/k1")
            expect(seite.locator(".aufgabe-text")).to_contain_text("goldene Feld")
            seite.wait_for_function("document.querySelector('.python-status').textContent === ''", timeout=60000)
            foto(seite, "5-aufgabe")
            editor = seite.locator(".code-box textarea")
            start = seite.get_by_role("button", name="▶ Ausführen")

            # Fehler mit Zeilenangabe
            editor.fill("figur.gehe(2)\nfigur.gehen(2)\n")
            start.click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Meintest du „gehe“", timeout=20000)
            expect(seite.locator(".rueckmeldung")).to_contain_text("Zeile 2")
            expect(seite.locator(".code-nr mark")).to_have_text("2")
            expect(seite.get_by_role("button", name="⏭ Zum Ende")).to_be_hidden()

            # noch nicht gelöst
            editor.fill("figur.gehe(2)\n")
            start.click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Noch nicht ganz", timeout=20000)
            expect(seite.locator(".rueckmeldung")).to_contain_text("(2|0)")

            # Tipp
            seite.get_by_role("button", name="💡 Tipp anzeigen").click()
            expect(seite.locator(".tipp-liste li")).to_have_count(1)

            # gelöst (mit Animation und Ausgabe)
            editor.fill("figur.gehe(4)\nprint('Hallo Kubi')\n")
            start.click()
            expect(seite.get_by_role("button", name="⏭ Zum Ende")).to_be_visible()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=20000)
            expect(seite.locator(".konsole")).to_have_text("Hallo Kubi\n")
            expect(seite.locator('.schritt.erledigt a[href="#/s/k1"]')).to_be_visible()
            foto(seite, "6-geloest")
            roh = json.loads(seite.evaluate("localStorage.getItem('lernumgebung.lernstand.v1')"))
            k1 = roh["schritte"]["k1"]
            assert k1["erledigt"] and k1["versucheBisErfolg"] == 3 and k1["tipps"] == 1, k1
            assert "Hallo Kubi" in k1["code"]

            # Code bleibt beim Wiederkommen erhalten
            seite.goto(url + "#/s/k2")
            seite.goto(url + "#/s/k1")
            expect(seite.locator(".code-box textarea")).to_have_value("figur.gehe(4)\nprint('Hallo Kubi')\n")
            expect(seite.locator(".schon-geloest")).to_be_visible()

            # Endlosschleife ohne Kubi-Befehle wird angehalten
            seite.locator(".code-box textarea").fill("while True:\n    pass\n")
            seite.get_by_role("button", name="▶ Ausführen").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("hört nicht auf", timeout=20000)
            # … und danach geht es normal weiter
            seite.locator(".code-box textarea").fill("figur.gehe(4)\n")
            seite.get_by_role("button", name="▶ Ausführen").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=20000)

            # --- Ein ganzes Kapitel: Musterlösung, Quiz, Rückmeldung, Zusatzaufgabe ---------------
            def lies_stand():
                return json.loads(seite.evaluate("localStorage.getItem('lernumgebung.lernstand.v1')"))

            def ausfuehren(code, erwartet):
                seite.locator(".code-box textarea").fill(code)
                seite.get_by_role("button", name="▶ Ausführen").click()
                expect(seite.locator(".rueckmeldung")).to_contain_text(erwartet, timeout=20000)

            for lektion in ("reihenfolge-lektion", "reihenfolge-fehler"):
                seite.goto(url + f"#/s/{lektion}")
                expect(seite.locator(".lektion pre.syntax").first).to_be_visible()
                seite.get_by_role("button", name="Gelesen – weiter").click()

            seite.goto(url + "#/s/k2")
            loesung_knopf = seite.get_by_role("button", name="Musterlösung anzeigen")
            for _ in range(2):
                ausfuehren("figur.gehe(4)\n", "Noch nicht ganz")
                expect(loesung_knopf).to_be_hidden()
            ausfuehren("figur.gehe(4)\nfigur.drehe_links()\n", "Noch nicht ganz")
            seite.once("dialog", lambda d: d.accept())
            loesung_knopf.click()
            expect(seite.locator(".loesung-platz")).to_contain_text("figur.drehe_rechts()")
            seite.once("dialog", lambda d: d.accept())
            seite.get_by_role("button", name="In den Editor übernehmen").click()
            seite.get_by_role("button", name="▶ Ausführen").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=20000)
            assert lies_stand()["schritte"]["k2"]["loesungGesehen"] is True

            # Quiz: erster Durchgang schwach (immer die erste Antwort, Zeilen ungeordnet)
            seite.goto(url + "#/s/reihenfolge-quiz")
            fragen = seite.locator(".frage")
            expect(fragen).to_have_count(5)
            for i in (0, 1, 3, 4):
                fragen.nth(i).locator("input").first.check()
            seite.get_by_role("button", name="Auswerten").click()
            expect(seite.locator(".quiz-ergebnis")).to_contain_text("von 5 richtig")
            expect(seite.locator(".quiz-ergebnis")).not_to_contain_text("gut gemacht")
            assert lies_stand()["schritte"]["reihenfolge-quiz"]["erledigt"] is False
            foto(seite, "7-quiz-falsch")

            # zweiter Durchgang richtig; Ordnen mit den Pfeilknöpfen
            seite.get_by_role("button", name="Noch einmal").click()
            for i, k in ((0, 1), (1, 1), (3, 0), (4, 0)):
                fragen.nth(i).locator(f'input[value="{k}"]').check()
            liste = fragen.nth(2).locator(".ordnen li")
            for ziel in range(4):                       # Auswahlsortieren mit „↑“
                pos = [int(z) for z in liste.evaluate_all("els => els.map(e => e.dataset.z)")].index(ziel)
                for _ in range(pos - ziel):
                    liste.nth(pos).locator('[data-q="hoch"]').click()
                    pos -= 1
            assert liste.evaluate_all("els => els.map(e => e.dataset.z)") == ["0", "1", "2", "3"]
            seite.get_by_role("button", name="Auswerten").click()
            expect(seite.locator(".quiz-ergebnis")).to_contain_text("5 von 5 richtig")
            q = lies_stand()["schritte"]["reihenfolge-quiz"]
            assert q["erledigt"] and q["ersterQuizAnteil"] < 0.75, q

            # Kapitel: alles erledigt, aber mit Mühe -> Zusatzaufgabe empfohlen
            rueck = seite.locator("#kapitel-rueckmeldung")
            expect(rueck).to_contain_text("Noch etwas Übung?")
            expect(rueck).to_contain_text("Musterlösung")
            foto(seite, "8-kapitel-ueben")
            rueck.get_by_role("link", name="Zusatz: Der Umweg").click()
            expect(seite.locator("h1")).to_contain_text("Der Umweg")
            seite.wait_for_selector(".kubix-welt canvas")
            ausfuehren("figur.drehe_links()\nfigur.gehe(2)\nfigur.drehe_rechts()\nfigur.gehe(6)\n"
                       "figur.drehe_rechts()\nfigur.gehe(2)\n", "Geschafft")
            expect(seite.locator("#kapitel-rueckmeldung")).to_contain_text("Kapitelziel erreicht")
            seite.goto(url + "#/lernstand")
            expect(seite.locator("tr", has_text="Befehle nacheinander")).to_contain_text("Ziel erreicht")

            # Variable wird bei Aufgabe 7 zusätzlich verlangt
            seite.goto(url + "#/s/k7")
            ausfuehren("while figur.hoehe_vorne() > figur.hoehe_hier():\n    figur.gehe()\nfigur.sage(7)\n", "Variable")

            # Datenschutz: keine Anfragen an Fremdserver
            fremd = []
            seite.on("request", lambda r: not r.url.startswith(f"http://localhost:{port}") and not r.url.startswith(("data:", "blob:")) and fremd.append(r.url))
            seite.set_viewport_size({"width": 1280, "height": 860})
            for ziel in ("#/", "#/s/start-willkommen", "#/lernstand", "#/datenschutz", "#/s/k3"):
                seite.goto(url + ziel)
                seite.wait_for_load_state("networkidle")
            assert not fremd, f"Anfragen an Fremdserver: {fremd}"
            browser.close()
    finally:
        server.terminate()
    assert not fehler, f"Fehler in der Konsole: {fehler}"
    print("e2e: alles in Ordnung")


if __name__ == "__main__":
    main()
