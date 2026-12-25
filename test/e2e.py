"""Browser-Test der Oberfläche (Playwright, Chromium).

    pip install playwright && python -m playwright install chromium
    python test/e2e.py [--bilder ORDNER]

Startet serve.py auf einem freien Port und prüft die wichtigsten Abläufe.
"""
import json
import os
import re
import shutil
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


def schalte_frei(seite):
    """Überspringt die Passwortseite: Hash aus js/zugang.js in sessionStorage (das Passwort steht nicht im Repo)."""
    quelle = open(os.path.join(WURZEL, "js", "zugang.js"), encoding="utf-8").read()
    wert = re.search(r"HASH = '(\w+)'", quelle).group(1)
    seite.add_init_script(f"sessionStorage.setItem('lernumgebung.zugang', '{wert}')")


def lesbar(seite, selektor):
    """Kontrast Schrift/Hintergrund (WCAG) aller Elemente mindestens 4,5 – fängt z. B. Weiß auf Weiß ab."""
    schlecht = seite.evaluate("""(selektor) => {
      const zahlen = (f) => f.match(/[\\d.]+/g).map(Number);
      const hell = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4))
        .reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
      const grund = (e) => { for (; e; e = e.parentElement) { const f = zahlen(getComputedStyle(e).backgroundColor); if (f.length < 4 || f[3] > 0) return f; } return [255, 255, 255]; };
      const alle = [...document.querySelectorAll(selektor)];
      if (!alle.length) return ['nichts gefunden: ' + selektor];
      return alle.map((e) => { const [a, b] = [hell(zahlen(getComputedStyle(e).color)), hell(grund(e))].sort((x, y) => y - x);
        return [(a + .05) / (b + .05), e.textContent.trim().slice(0, 40)]; }).filter(([k]) => k < 4.5);
    }""", selektor)
    assert not schlecht, f"kaum lesbar: {schlecht}"


def pruefe_abkuerzung(browser, url):
    """Vorübungen, Abkürzung über die Zielaufgabe, Zeit je Schritt und die Datei für die Auswertung – mit leerem Lernstand."""
    kontext = browser.new_context(viewport={"width": 1280, "height": 860}, accept_downloads=True)
    seite = kontext.new_page()
    schalte_frei(seite)
    speicher = lambda name: json.loads(seite.evaluate(f"localStorage.getItem('lernumgebung.{name}.v1')") or "{}")

    def ausfuehren(code, erwartet):
        seite.locator(".code-box textarea").fill(code)
        seite.locator(".tempo select").select_option("5")
        seite.get_by_role("button", name="▶ Ausführen").click()
        expect(seite.locator(".rueckmeldung")).to_contain_text(erwartet, timeout=60000)

    # Von der ersten Lektion direkt zur Zielaufgabe
    seite.goto(url + "#/s/schleife-lektion")
    foto(seite, "11-abkuerzung")
    seite.locator(".abkuerzung a").click()
    expect(seite.locator("h1")).to_contain_text("Treppe 3")
    expect(seite.locator(".abkuerzung")).to_contain_text("Die for-Schleife")          # der Weg zurück
    seite.mouse.move(500, 400)
    seite.wait_for_timeout(1500)
    ausfuehren('for hoehe in range(1, 4):\n    for i in range(hoehe):\n        kubi.baue("stein")\n    kubi.gehe()\nkubi.gehe()\n', "Geschafft")
    expect(seite.locator("#kapitel-rueckmeldung")).to_contain_text("Die 7 offenen Schritte davor gelten")
    expect(seite.locator(".schritt.uebersprungen")).to_have_count(7)
    expect(seite.locator('.kapitel:has(a[aria-current]) .kapitel-stand')).to_have_text("8/9")
    foto(seite, "12-abkuerzung-geschafft")
    seite.goto(url + "#/s/k3")
    expect(seite.locator("h1")).to_contain_text("Zickzack")
    expect(seite.locator(".abkuerzung")).to_have_count(0)
    k5 = speicher("dauer")["k5"]
    assert 1 <= k5["bisErfolg"] <= k5["gesamt"] < 60, k5

    # Vorübungen zu den Aufgaben 7 und 8
    seite.goto(url + "#/s/k7-treppe")
    expect(seite.locator(".abkuerzung")).to_contain_text("Stufen zählen")
    foto(seite, "13-treppe-hinauf")
    ausfuehren("while kubi.vorne_frei():\n    kubi.gehe()\n", "verschieden viele Stufen")
    ausfuehren("while kubi.hoehe_vorne() > kubi.hoehe_hier():\n    kubi.gehe()\n", "Geschafft")
    foto(seite, "14-treppe-geschafft")
    seite.goto(url + "#/s/k8-tuerme")
    foto(seite, "15-tuerme")
    ausfuehren('def turm():\n    for i in range(3):\n        kubi.baue("ziegel")\n\nturm()\nkubi.drehe_links()\nturm()\n', "Geschafft")
    foto(seite, "16-tuerme-geschafft")

    # Eingaben im eingebetteten BoardLab zählen als Arbeitszeit
    seite.goto(url + "#/s/b1")
    boardlab = seite.frame_locator("iframe.boardlab")
    expect(boardlab.locator("#statusText")).to_contain_text("Bereit", timeout=90000)
    flaeche = boardlab.locator("#cv").bounding_box()
    seite.mouse.move(flaeche["x"] + 50, flaeche["y"] + 50)
    vorher = seite.evaluate("performance.now()")
    for i in range(4):
        seite.wait_for_timeout(500)
        seite.mouse.move(flaeche["x"] + 60 + 10 * i, flaeche["y"] + 60)
    seite.goto(url + "#/lernstand")
    expect(seite.locator("h1")).to_have_text("Dein Lernstand")
    assert speicher("dauer")["b1"]["gesamt"] >= 2, (speicher("dauer"), vorher)

    # Lernstand: Zeiten sichtbar, Datei für die Auswertung ohne Programme, Auswertung liest sie
    expect(seite.locator("table.lernstand.teil1 tbody tr").nth(1)).to_contain_text("Min.")
    foto(seite, "17-lernstand-zeit")
    with seite.expect_download() as laden:
        seite.get_by_role("button", name="Datei für die Auswertung speichern").click()
    assert re.fullmatch(r"auswertung-\w+\.json", laden.value.suggested_filename), laden.value.suggested_filename
    text = open(laden.value.path(), encoding="utf-8").read()
    assert "kubi" not in text and "zuletzt" not in text and json.loads(text)["schritte"]["k5"]["erledigt"], text[:500]
    bericht = subprocess.run([sys.executable, os.path.join(WURZEL, "tools", "auswertung.py"), laden.value.path()],
                             capture_output=True, encoding="utf-8")
    assert bericht.returncode == 0 and "| Treppe 3: Kurz mit zwei Schleifen (k5) |" in bericht.stdout, bericht

    # Zeiten wandern mit dem Lernstand auf ein anderes Gerät und verschwinden beim Löschen
    with seite.expect_download() as laden:
        seite.get_by_role("button", name="Lernstand exportieren").click()
    zeiten = speicher("dauer")
    seite.on("dialog", lambda d: d.accept())
    seite.get_by_role("button", name="Lernstand löschen").click()
    expect(seite.locator("#meldung")).to_contain_text("gelöscht")
    assert speicher("dauer") == {}, speicher("dauer")
    seite.locator('input[data-aktion="import"]').set_input_files(laden.value.path())
    expect(seite.locator("#meldung")).to_contain_text("eingelesen")
    assert speicher("dauer") == zeiten, speicher("dauer")
    kontext.close()


def main():
    # Das Impressum liegt nicht in Git: im frischen Klon die Vorlage verwenden
    seiten = os.path.join(WURZEL, "inhalte", "seiten")
    if not os.path.isfile(os.path.join(seiten, "impressum.md")):
        shutil.copyfile(os.path.join(seiten, "impressum.vorlage.md"), os.path.join(seiten, "impressum.md"))
    port = freier_port()
    server = subprocess.Popen([sys.executable, os.path.join(WURZEL, "serve.py"), str(port), "--no-browser"])
    url = f"http://localhost:{port}/"
    fehler = []
    fehlt = []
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
            seite.on("response", lambda r: r.status >= 400 and fehlt.append(r.url))
            seite.on("console", lambda m: m.type == "error" and fehler.append(m.text))

            # Passwortseite: falsches Passwort bleibt gesperrt, Datenschutz ist trotzdem lesbar
            seite.goto(url + "#/s/k1")
            seite.get_by_label("Passwort").fill("sicher-falsch")
            seite.get_by_role("button", name="Kurs starten").click()
            expect(seite.locator("#zugang-fehler")).to_contain_text("stimmt nicht")
            expect(seite.locator("#navigation")).to_be_hidden()
            assert seite.locator(".code-box").count() == 0
            foto(seite, "0-passwort")
            seite.get_by_role("link", name="Datenschutz").click()
            expect(seite.locator("h1")).to_have_text("Datenschutz")
            seite.get_by_role("link", name="Impressum").first.click()
            expect(seite.locator("h1")).to_have_text("Impressum")
            # Anbieter und Kontakt stehen im Impressum von nitbw.de – genannt und verlinkt sein müssen sie hier
            expect(seite.locator(".lektion")).to_contain_text("NwT-BW")
            expect(seite.locator('.lektion a[href="https://nitbw.de/impressum.html"]')).to_be_visible()
            schalte_frei(seite)
            seite.goto(url)
            seite.reload()
            expect(seite.locator("h1")).to_contain_text("Programmieren mit MicroPython")
            assert seite.evaluate("crossOriginIsolated"), "Seite ist nicht cross-origin-isoliert"
            expect(seite.locator(".start-abkuerzung")).to_contain_text("überspring")
            foto(seite, "1-start")

            # Board für Teil 2 auf der Startseite: der Schieber schaltet um und landet im Lernstand
            board = lambda: json.loads(seite.evaluate("localStorage.getItem('lernumgebung.lernstand.v1')") or "{}").get("einstellungen", {}).get("board")
            seite.locator(".board-start .schieber").click()
            expect(seite.locator('.board-start input[value="pico"]')).to_be_checked()
            assert board() == "pico", board()
            seite.get_by_label("ESP32 DevKit").check()
            assert board() == "esp32", board()

            seite.get_by_role("link", name="Loslegen").click()
            expect(seite.locator("h1")).to_contain_text("Worum es geht")
            expect(seite.locator(".lektion h2").first).to_be_visible()
            expect(seite.locator(".lesezeit")).to_contain_text("Lesezeit")
            expect(seite.locator(".lektion .kasten-teil1").first).to_be_visible()
            expect(seite.locator(".lektion .kasten-teil2").first).to_be_visible()
            erklaerung = seite.locator(".begriff-text").first
            expect(erklaerung).to_be_hidden()
            seite.locator(".begriff-wort").first.hover()
            expect(erklaerung).to_be_visible()
            seite.keyboard.press("Escape")
            expect(erklaerung).to_be_hidden()
            foto(seite, "2-lektion")

            seite.get_by_role("button", name="Gelesen – weiter").click()
            expect(seite.locator("h1")).to_contain_text("So arbeitest du hier")
            expect(seite.locator('.schritt.erledigt a[href="#/s/start-willkommen"]')).to_be_visible()

            # Navigation: Willkommen vor den Teilen (ohne Teilfarbe), Kubis Befehle, Lernstand, Datenschutz und Impressum darunter
            expect(seite.locator(".kapitelliste.ohne-teil .kapitel-stand").first).to_have_text("1/2")
            expect(seite.locator("body")).not_to_have_class(re.compile(r"\bteil[12]\b"))
            for ziel in ("befehle", "lernstand", "datenschutz", "impressum"):
                expect(seite.locator(f'.nav-links a[href="#/{ziel}"]')).to_be_visible()
            assert seite.evaluate("(() => { const n = document.querySelector('.nav-links'); return n.scrollWidth <= n.clientWidth; })()"), "Knöpfe unten in der Seitenleiste abgeschnitten"
            # „Zum Inhalt springen“: Fokus auf <main>, Adresse und Seite bleiben
            vorher = seite.url
            sprung = seite.locator("a.vh-fokus")
            sprung.focus()
            expect(sprung).to_be_visible()
            sprung.press("Enter")
            expect(seite.locator("main#inhalt")).to_be_focused()
            assert seite.url == vorher, f"Sprunglink ändert die Adresse: {seite.url}"
            expect(seite.locator("h1")).to_contain_text("So arbeitest du hier")
            # Teil 1 offen mit Summe, Teil 2 zu; Teilfarbe an der Seite
            seite.goto(url + "#/s/reihenfolge-lektion")
            expect(seite.locator("h1")).to_contain_text("Ein Programm")
            expect(seite.locator("body")).to_have_class(re.compile(r"\bteil1\b"))
            expect(seite.locator(".teil.teil1 .teil-stand")).to_have_text(re.compile(r"^0/\d+$"))
            kapitel2 = seite.locator(".teil.teil2 .kapitel-titel").first
            expect(kapitel2).to_be_hidden()
            seite.locator(".teil.teil2 .teil-kopf").click()
            expect(kapitel2).to_be_visible()

            # Lernstand liegt im localStorage
            roh = json.loads(seite.evaluate("localStorage.getItem('lernumgebung.lernstand.v1')"))
            assert roh["schritte"]["start-willkommen"]["erledigt"] is True

            # Teil 2: alle Lektionen mit Text (und Bildern), alle Quizze mit Fragen – kein Platzhalter mehr
            for lektion, titel in (("strom-lektion", "Der Stromkreis"), ("strom-led", "Schutzwiderstand"),
                                   ("board-lektion", "Mikrocontroller"), ("board-pins", "Anschlüsse"),
                                   ("board-steckbrett", "Steckbrett"), ("led-bruecke", "Von Kubi zur LED"),
                                   ("led-blinken", "Warten und wiederholen"), ("mehrere-lektion", "Mehrere Ausgänge"),
                                   ("mehrere-ampel", "Ampelphasen")):
                seite.goto(url + f"#/s/{lektion}")
                expect(seite.locator("h1")).to_contain_text(titel)
                expect(seite.locator(".lektion .kasten-titel").last).to_have_text("Für deinen Unterricht")
                # Bilder in zugeklappten Kästen (Exkurs) laden erst beim Aufklappen (loading="lazy")
                seite.eval_on_selector_all(".lektion details.kasten", "d => d.forEach(x => (x.open = true))")
                for bild in seite.locator(".lektion img").all():
                    bild.scroll_into_view_if_needed()
                    expect(bild).to_have_js_property("complete", True)
                    assert bild.evaluate("b => b.naturalWidth") > 0, bild.get_attribute("src")
            expect(seite.locator("body")).to_have_class(re.compile(r"\bteil2\b"))
            expect(seite.locator(".teil.teil1 .kapitel-titel").first).to_be_hidden()
            foto(seite, "4b-lektion-teil2")
            # Abschluss steht wie Willkommen außerhalb der Teile: ohne Teilfarbe, ohne Teil im Pfad
            seite.goto(url + "#/s/abschluss-lektion")
            expect(seite.locator("h1")).to_contain_text("Geschafft")
            expect(seite.locator(".lektion .kasten-titel").last).to_have_text("Für deinen Unterricht")
            expect(seite.locator("body")).not_to_have_class(re.compile(r"\bteil[12]\b"))
            expect(seite.locator(".kapitelliste.ohne-teil").last).to_contain_text("Abschluss")
            expect(seite.locator(".pfad-teil")).to_have_count(0)
            for quiz in ("strom-quiz", "board-quiz", "led-quiz", "mehrere-quiz"):
                seite.goto(url + f"#/s/{quiz}")
                expect(seite.locator(".frage")).to_have_count(5)
            expect(seite.locator("text=In Vorbereitung")).to_have_count(0)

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

            # Editor und Welt gleich hoch und so niedrig, dass auf einem Laptop noch etwas vom Auftrag zu sehen ist
            # – auch bei einem langen Programm: Das scrollt im Editor, die Zeilennummern laufen mit
            seite.set_viewport_size({"width": 1366, "height": 650})
            editor.fill("kubi.gehe()\n" * 20)
            editor.press("Control+End")
            platz, feld, buehne = (seite.locator(s).bounding_box()["height"] for s in (".kubix-arbeitsplatz", ".code-feld", ".welt-buehne"))
            assert platz < 0.6 * 650 and abs(feld - buehne) < 1, (platz, feld, buehne)
            seite.wait_for_function("(() => { const t = document.querySelector('.code-box textarea').scrollTop; "
                                    "return t > 100 && Math.abs(t - document.querySelector('.code-nr').scrollTop) < 2; })()")
            foto(seite, "5b-langes-programm")
            seite.set_viewport_size({"width": 1400, "height": 900})

            # Fehler mit Zeilenangabe
            editor.fill("kubi.gehe(2)\nkubi.gehen(2)\n")
            start.click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Meintest du „gehe“", timeout=20000)
            expect(seite.locator(".rueckmeldung")).to_contain_text("Zeile 2")
            expect(seite.locator(".code-nr mark")).to_have_text("2")
            expect(seite.get_by_role("button", name="⏭ Zum Ende")).to_be_hidden()

            # noch nicht gelöst
            editor.fill("kubi.gehe(2)\n")
            start.click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Noch nicht ganz", timeout=20000)
            expect(seite.locator(".rueckmeldung")).to_contain_text("(2|0)")

            # Tipp
            seite.get_by_role("button", name="💡 Tipp anzeigen").click()
            expect(seite.locator(".tipp-liste li")).to_have_count(1)

            # gelöst (mit Animation und Ausgabe)
            editor.fill("kubi.gehe(4)\nprint('Hallo Kubi')\n")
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
            expect(seite.locator(".code-box textarea")).to_have_value("kubi.gehe(4)\nprint('Hallo Kubi')\n")
            expect(seite.locator(".schon-geloest")).to_be_visible()

            # Endlosschleife ohne Kubi-Befehle wird angehalten
            seite.locator(".code-box textarea").fill("while True:\n    pass\n")
            seite.get_by_role("button", name="▶ Ausführen").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("hört nicht auf", timeout=20000)
            # … und danach geht es normal weiter
            seite.locator(".code-box textarea").fill("kubi.gehe(4)\n")
            seite.get_by_role("button", name="▶ Ausführen").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=20000)

            # --- Ein ganzes Kapitel: Musterlösung, Quiz, Rückmeldung, Zusatzaufgabe ---------------
            def lies_stand():
                return json.loads(seite.evaluate("localStorage.getItem('lernumgebung.lernstand.v1')"))

            def ausfuehren(code, erwartet):
                seite.locator(".code-box textarea").fill(code)
                seite.get_by_role("button", name="▶ Ausführen").click()
                expect(seite.locator(".rueckmeldung")).to_contain_text(erwartet, timeout=20000)

            # Die beiden while-Übungen: Abzählen hilft nicht, weil sich die Mauern bei jedem Ausführen ändern
            for schritt, gezaehlt, hinweis, richtig in (
                    ("solange-mauer", "kubi.gehe(3)\nkubi.drehe_links()\nkubi.gehe(4)\nwhile False:\n    kubi.gehe()", "woanders",
                     "while kubi.vorne_frei():\n    kubi.gehe()\nkubi.drehe_links()\nwhile kubi.vorne_frei():\n    kubi.gehe()"),
                    ("solange-weg", "for i in range(3):\n    kubi.baue_ab()\nkubi.gehe(3)\nwhile False:\n    kubi.gehe()", "verschieden hoch",
                     "while not kubi.vorne_frei():\n    kubi.baue_ab()\nkubi.gehe(3)")):
                seite.goto(url + f"#/s/{schritt}")
                seite.locator(".tempo select").select_option("5")
                ausfuehren(gezaehlt, hinweis)
                # Hilfen der Reihe nach: Tipps, dann der Ablaufplan, erst danach die Musterlösung
                hilfe, loesung = seite.locator('[data-k="tipp"]'), seite.get_by_role("button", name="Musterlösung anzeigen")
                while "Ablaufplan" not in hilfe.text_content():
                    hilfe.click()
                expect(seite.locator(".pap-hilfe")).to_have_count(0)
                expect(loesung).to_be_hidden()
                hilfe.click()
                expect(hilfe).to_be_hidden()
                expect(loesung).to_be_visible()
                expect(seite.locator(".pap-hilfe")).to_contain_text("eingerückt in die Schleife")
                assert seite.locator(".pap-bilder img").evaluate("b => b.decode().then(() => b.naturalWidth)") > 100
                # breit: Plan rechts neben Editor und Welt. Der Editor bleibt links stehen, die Navigation auch.
                groesse, leiste = seite.viewport_size, seite.locator(".seitenleiste")
                plan, umschalten = seite.locator(".pap-bilder"), seite.locator('[data-k="plan"]')
                lage = lambda s: seite.locator(s).first.bounding_box()
                seite.set_viewport_size({"width": 1920, "height": 900})
                seite.evaluate("scrollTo({top: 0, behavior: 'instant'})")
                expect(umschalten).to_contain_text("Ablaufplan schließen")
                expect(leiste).to_be_in_viewport()
                rechts, feld = lage(".pap-hilfe"), lage(".kubix-arbeitsplatz")
                assert feld["x"] + feld["width"] <= rechts["x"] and abs(rechts["y"] - feld["y"]) < 5, (rechts, feld)
                foto(seite, f"6b-{schritt}-plan")
                seite.locator(".pap-hilfe summary").click()
                expect(umschalten).to_contain_text("Ablaufplan zeigen")
                expect(plan).to_be_hidden()
                assert lage(".kubix-arbeitsplatz")["x"] == feld["x"]
                umschalten.click()
                expect(plan).to_be_visible()
                # schmaler: Der Plan liegt über Kubis Welt, der Knopf schaltet um
                for breite in (1366, 1000, 390):
                    seite.set_viewport_size({"width": breite, "height": 768})
                    expect(umschalten).to_contain_text("Kubis Welt")
                    expect(plan).to_be_visible()
                    if breite == 1366:
                        expect(leiste).to_be_in_viewport()
                    else:
                        expect(leiste).not_to_be_in_viewport()
                    assert lage(".pap-platz") == lage(".welt-buehne")
                    foto(seite, f"6b-{schritt}-plan-{breite}")
                    umschalten.click()
                    expect(plan).to_be_hidden()
                    umschalten.click()
                # Tippfehler: Kubi bewegt sich nicht, der Plan bleibt stehen. Läuft das Programm, ist die Welt zu sehen.
                ausfuehren("kubi.gehe(", "Klammer")
                expect(plan).to_be_visible()
                ausfuehren(richtig, "Geschafft")
                expect(plan).to_be_hidden()
                seite.reload()
                expect(umschalten).to_contain_text("Ablaufplan")      # beim Wiederkommen erst einmal die Welt
                expect(plan).to_be_hidden()
                seite.set_viewport_size(groesse)
                foto(seite, f"6b-{schritt}")

            # Zusatz „Bäche überqueren“: Bei jedem Ausführen fließen die Bäche woanders
            seite.goto(url + "#/s/k6b")
            welt = seite.locator(".welt-buehne canvas")
            neu_aufbauen = seite.get_by_role("button", name="Neu aufbauen")
            seite.locator(".tempo select").select_option("5")
            bilder = [welt.evaluate("c => c.toDataURL()")]
            for _ in range(2):      # passt genau zur ersten Welt – und trotzdem nicht
                ausfuehren('kubi.gehe()\nkubi.baue("holz")\nkubi.gehe(3)\nfor i in range(2):\n    kubi.baue("holz")\n    kubi.gehe()\n'
                           'while kubi.vorne_frei():\n    kubi.gehe()\n', "bei jedem Ausführen woanders")
                neu_aufbauen.click()
                bilder.append(welt.evaluate("c => c.toDataURL()"))
            assert len(set(bilder)) == 3, "die Bäche liegen nach dem Ausführen noch gleich"
            ausfuehren('while kubi.material_vorne() != "gold":\n    if kubi.material_vorne() == "wasser":\n        kubi.baue("holz")\n'
                       '    kubi.gehe()\nkubi.gehe()\n', "Geschafft")
            foto(seite, "6c-baeche")
            # „Noch schwerer“: Auch das goldene Feld wandert, Abzählen reicht nicht mehr
            expect(seite.locator(".rueckmeldung")).to_contain_text("Noch schwerer")
            abzaehlen = 'for i in range(9):\n    if kubi.material_vorne() == "wasser":\n        kubi.baue("holz")\n    kubi.gehe()\n'
            ausfuehren(abzaehlen, "Geschafft")
            schwerer = seite.get_by_role("switch", name="Noch schwerer")
            expect(schwerer).not_to_be_checked()
            seite.locator(".schwerer .schieber").click()
            expect(schwerer).to_be_checked()
            expect(seite.locator(".rueckmeldung")).to_be_empty()
            ausfuehren(abzaehlen, "das goldene Feld liegen bei jedem Ausführen woanders")
            ausfuehren('while kubi.material_vorne() != "gold":\n    if kubi.material_vorne() == "wasser":\n        kubi.baue("holz")\n'
                       '    kubi.gehe()\nkubi.gehe()\n', "egal wie lang der Weg ist")
            foto(seite, "6d-noch-schwerer")
            seite.reload()          # die Wahl bleibt im Lernstand
            expect(schwerer).to_be_checked()
            schwerer.press("Space")
            expect(schwerer).not_to_be_checked()
            assert "schwerer" not in lies_stand()["schritte"]["k6b"]
            seite.locator(".tempo select").select_option("1")
            seite.goto(url + "#/s/k1")

            # Tasten im Editor: mehrere Zeilen ein- und ausrücken, rückgängig machen
            feld = seite.locator(".code-box textarea")
            feld.fill("kubi.gehe()\nkubi.gehe()")
            feld.press("Control+a")
            feld.press("Tab")
            expect(feld).to_have_value("    kubi.gehe()\n    kubi.gehe()")
            feld.press("Shift+Tab")
            expect(feld).to_have_value("kubi.gehe()\nkubi.gehe()")
            feld.press("Control+z")
            expect(feld).to_have_value("    kubi.gehe()\n    kubi.gehe()")

            # Kubis Befehle: aus der Aufgabe in einem neuen Tab (ohne neue Passwortabfrage), alle Bilder gezeichnet, PDF
            with seite.context.expect_page() as neu:
                seite.locator(".editor-hinweis a").click()
            hilfe = neu.value
            hilfe.on("pageerror", lambda e: fehler.append(str(e)))
            expect(hilfe.locator("h1")).to_have_text("Kubis Befehle")
            expect(hilfe.locator(".befehl")).to_have_count(12)
            leer = hilfe.evaluate("""() => [...document.querySelectorAll('.kompendium canvas')].filter((c) =>
                !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)).length""")
            assert leer == 0, f"{leer} Bilder im Kompendium sind leer"
            with hilfe.expect_download() as laden:
                hilfe.get_by_role("link", name="Als PDF herunterladen").click()
            assert laden.value.suggested_filename == "Kubis-Befehle.pdf", laden.value.suggested_filename
            with open(laden.value.path(), "rb") as pdf:
                assert pdf.read(5) == b"%PDF-"
            lesbar(hilfe, ".befehl-antwort, .befehl-text, .befehl-kurz")
            foto(hilfe, "6b-befehle")
            # Der Tab springt nicht nach oben, wenn nebenan ein Programm läuft
            hilfe.evaluate("window.scrollTo(0, 900)")
            ausfuehren("kubi.gehe(4)\n", "Geschafft")
            hilfe.wait_for_timeout(200)
            assert hilfe.evaluate("scrollY") > 800, "Kompendium springt nach oben"
            hilfe.set_viewport_size({"width": 400, "height": 800})
            assert hilfe.evaluate("document.documentElement.scrollWidth") <= 400, "Kompendium auf dem Handy zu breit"
            hilfe.close()

            for lektion in ("reihenfolge-lektion", "reihenfolge-fehler"):
                seite.goto(url + f"#/s/{lektion}")
                if lektion == "reihenfolge-fehler":   # die Beispiele stehen dort im Akkordeon
                    seite.locator("summary", has_text="Welche Arten von Fehlern gibt es?").click()
                expect(seite.locator(".lektion pre.syntax").first).to_be_visible()
                seite.get_by_role("button", name="Gelesen – weiter").click()

            seite.goto(url + "#/s/k2")
            loesung_knopf = seite.get_by_role("button", name="Musterlösung anzeigen")
            for _ in range(2):
                ausfuehren("kubi.gehe(4)\n", "Noch nicht ganz")
                expect(loesung_knopf).to_be_hidden()
            ausfuehren("kubi.gehe(4)\nkubi.drehe_links()\n", "Noch nicht ganz")
            seite.once("dialog", lambda d: d.accept())
            loesung_knopf.click()
            expect(seite.locator(".loesung-platz")).to_contain_text("kubi.drehe_rechts()")
            seite.once("dialog", lambda d: d.accept())
            seite.get_by_role("button", name="In den Editor übernehmen").click()
            seite.get_by_role("button", name="▶ Ausführen").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=20000)
            assert lies_stand()["schritte"]["k2"]["loesungGesehen"] is True

            # Quiz: erster Durchgang schwach (immer die erste Antwort, Zeilen ungeordnet)
            seite.goto(url + "#/s/reihenfolge-quiz")
            fragen = seite.locator(".frage")
            expect(fragen).to_have_count(5)
            lesbar(seite, ".antwort span, .antwort code, .frage-text p, .ordnen code")
            for i in (0, 1, 3, 4):
                fragen.nth(i).locator("input").first.check()
            seite.get_by_role("button", name="Auswerten").click()
            expect(seite.locator(".quiz-ergebnis")).to_contain_text("von 5 richtig")
            expect(seite.locator(".quiz-ergebnis")).not_to_contain_text("gut gemacht")
            assert lies_stand()["schritte"]["reihenfolge-quiz"]["erledigt"] is False
            lesbar(seite, ".antwort span, .antwort code, .frage-rueck p")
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
            ausfuehren("kubi.drehe_links()\nkubi.gehe(2)\nkubi.drehe_rechts()\nkubi.gehe(6)\n"
                       "kubi.drehe_rechts()\nkubi.gehe(2)\n", "Geschafft")
            expect(seite.locator("#kapitel-rueckmeldung")).to_contain_text("Kapitelziel erreicht")
            seite.goto(url + "#/lernstand")
            expect(seite.locator("tr", has_text="Befehle nacheinander")).to_contain_text("Ziel erreicht")

            # Treppe in drei Schritten: Hinweis je Stufe, am Ende eine Schleife in einer Schleife
            stein, gehe = 'kubi.baue("stein")\n', "kubi.gehe()\n"
            seite.goto(url + "#/s/k5-turm")
            ausfuehren("for i in range(4):\n    " + stein, "Geschafft")
            seite.goto(url + "#/s/k5-stufen")
            ausfuehren(stein + gehe, "genau 2 Steinen")
            treppe = stein + gehe + stein * 2 + gehe + stein * 3 + gehe + gehe
            ausfuehren(treppe, "Geschafft")
            seite.goto(url + "#/s/k5")
            ausfuehren("for i in range(1):\n    " + stein + treppe[len(stein):], "Schleife in einer Schleife")
            ausfuehren("for hoehe in range(1, 4):\n    for i in range(hoehe):\n        " + stein + "    " + gehe + gehe, "Geschafft")

            # Variable wird bei Aufgabe 7 zusätzlich verlangt
            seite.goto(url + "#/s/k7")
            ausfuehren("while kubi.hoehe_vorne() > kubi.hoehe_hier():\n    kubi.gehe()\nkubi.sage(7)\n", "Variable")

            # Ordnen per Ziehen mit der Maus; die zweite richtige Reihenfolge (LED vor Widerstand) zählt auch
            seite.goto(url + "#/s/strom-quiz")
            frage = seite.locator(".frage").nth(4)
            liste = frage.locator(".ordnen li")
            expect(liste).to_have_count(4)
            frage.scroll_into_view_if_needed()
            soll = ["3V3 (Pluspol)", "LED: Anode, dann Kathode", "Widerstand 220 Ω", "GND (Minuspol)"]
            for ziel, text in enumerate(soll):
                q = liste.filter(has_text=text).bounding_box()
                z = liste.nth(ziel).bounding_box()
                seite.mouse.move(q["x"] + q["width"] / 2, q["y"] + q["height"] / 2)
                seite.mouse.down()
                seite.mouse.move(z["x"] + z["width"] / 2, z["y"] + z["height"] / 2, steps=10)
                seite.mouse.up()
                seite.wait_for_timeout(250)             # Zeilen gleiten an ihren Platz
            expect(liste.locator("code")).to_have_text(soll)
            for i, k in ((0, 1), (1, 2), (2, 0), (3, 3)):
                seite.locator(".frage").nth(i).locator(f'input[value="{k}"]').check()
            seite.get_by_role("button", name="Auswerten").click()
            expect(seite.locator(".quiz-ergebnis")).to_contain_text("5 von 5 richtig")

            # --- Teil 2: BoardLab eingebettet (Board aus dem Lernstand: Pico 2 W) -------------------
            boardlab = seite.frame_locator("iframe.boardlab")

            def boardlab_bereit():
                expect(boardlab.locator("#statusText")).to_contain_text("Bereit", timeout=90000)

            seite.goto(url + "#/s/b1")
            boardlab_bereit()
            expect(seite.locator(".board-info")).to_contain_text("Pico 2 W")
            expect(seite.locator(".rueckmeldung")).to_contain_text("Zieh eine LED")
            # Lernmodus: kleine Bauteilleiste, keine Beispiele/Bibliotheken/Board-Auswahl
            expect(boardlab.locator(".pcard")).to_have_count(3)
            expect(boardlab.locator("#examples")).to_be_hidden()
            expect(boardlab.locator("#boardSel")).to_be_hidden()
            # LED wirklich aus der Leiste auf die Zeichenfläche ziehen
            karte = boardlab.locator('.pcard[data-type="led"]').bounding_box()
            flaeche = boardlab.locator("#cv").bounding_box()
            seite.mouse.move(karte["x"] + 20, karte["y"] + 15)
            seite.mouse.down()
            seite.mouse.move(flaeche["x"] + flaeche["width"] * 0.7, flaeche["y"] + 150, steps=8)
            seite.mouse.up()
            expect(seite.locator(".rueckmeldung")).to_contain_text("noch nicht angeschlossen", timeout=5000)
            foto(seite, "9-boardlab-b1")

            # b2: Schaltung steht (wie selbst gebaut), Programm schaltet zuerst den falschen Pin
            seite.goto(url + "#/s/b2")
            boardlab_bereit()
            loesung = json.load(open(os.path.join(WURZEL, "inhalte", "boardlab", "b2.json"), encoding="utf-8"))["loesung"]
            # auf dem Pico heißt der Pin 16 statt 25 (js/pins.js)
            draehte = json.loads(json.dumps(loesung["wires"]).replace("GPIO25", "GPIO16"))
            expect(seite.locator(".aufgabe-text")).to_contain_text("GP16")
            seite.evaluate("(p) => document.querySelector('iframe.boardlab').contentWindow.postMessage({boardlab: 'laden', projekt: p}, location.origin)",
                           {"comps": loesung["comps"], "wires": draehte, "code": "from machine import Pin\nled = Pin(15, Pin.OUT)\nled.on()\n"})
            expect(seite.locator(".rueckmeldung")).to_contain_text("LED an GP16")
            boardlab.locator("#bStart").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("schaltet GP15", timeout=10000)
            boardlab.locator("#code").fill("from machine import Pin\nled = Pin(16, Pin.OUT)\nled.on()\n")
            boardlab.locator("#bStart").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=10000)
            foto(seite, "10-boardlab-b2")
            seite.wait_for_timeout(600)                 # Änderungen kommen gebündelt (400 ms)
            b2 = lies_stand()["schritte"]["b2"]
            assert b2["erledigt"] and b2["versucheBisErfolg"] == 2, b2
            assert "Pin(16" in b2["projekt"]["code"] and len(b2["projekt"]["comps"]) == 2, b2
            # nach dem Neuladen ist die Schaltung wieder da
            seite.reload()
            boardlab_bereit()
            expect(boardlab.locator("#code")).to_have_value(re.compile(r"Pin\(16"))
            expect(boardlab.locator("#cv")).to_contain_text("R1")

            # b3: Blinken wird am Verlauf erkannt (Musterlösung)
            seite.goto(url + "#/s/b3")
            boardlab_bereit()
            loesung = json.load(open(os.path.join(WURZEL, "inhalte", "boardlab", "b3.json"), encoding="utf-8"))["loesung"]
            boardlab.locator("#code").fill(loesung["code"].replace("Pin(25", "Pin(16"))
            boardlab.locator("#bStart").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=20000)
            boardlab.locator("#bStop").click()

            # b3b (Zusatz): Pausen werden kürzer und beginnen von vorn – Startschaltung steht schon
            seite.goto(url + "#/s/b3b")
            boardlab_bereit()
            loesung = json.load(open(os.path.join(WURZEL, "inhalte", "boardlab", "b3b.json"), encoding="utf-8"))["loesung"]
            boardlab.locator("#code").fill(loesung["code"].replace("Pin(25", "Pin(16"))
            boardlab.locator("#bStart").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=20000)
            boardlab.locator("#bStop").click()

            # Lektion auf dem Pico: Pins auch in den Bildern übersetzt (js/pins.js)
            seite.goto(url + "#/s/led-bruecke")
            expect(seite.locator(".lektion pre.syntax").first).to_contain_text("Pin(16")
            bild = seite.locator(".lektion img").first
            expect(bild).to_have_attribute("src", re.compile(r"^data:image/svg\+xml,.*GP16"))
            assert bild.evaluate("b => b.decode().then(() => b.naturalWidth)") > 0

            # Musterlösung über die Oberfläche laden und laufen lassen; b5b auf dem Pico (GP19/GP21), dann ESP32 (GPIO 19/23)
            def musterloesung(schritt, pins_im_text):
                seite.goto(url + "#/s/" + schritt)
                boardlab_bereit()
                expect(seite.locator(".aufgabe-text")).to_contain_text(pins_im_text)
                tipp = seite.locator('[data-k="tipp"]')
                while tipp.is_visible():
                    tipp.click()
                plaene = seite.locator(".pap-bilder img")       # Hauptprogramm und eigene Funktion
                expect(plaene).to_have_count(2)
                pin = "GP21" if "GP21" in pins_im_text else "GPIO 23" if schritt == "b5b" else "GPIO 27"
                expect(plaene.first).to_have_attribute("alt", re.compile(pin))
                assert plaene.first.evaluate("b => b.decode().then(() => b.naturalWidth)") > 100
                zustimmen = lambda d: d.accept()
                seite.on("dialog", zustimmen)
                seite.locator('[data-k="loesung"]').click()
                seite.get_by_role("button", name="Musterlösung in BoardLab laden").click()
                boardlab.locator("#bStart").click()
                expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=30000)
                boardlab.locator("#bStop").click()
                seite.remove_listener("dialog", zustimmen)
            musterloesung("b5b", "Rot an GP19, Grün an GP21")
            expect(boardlab.locator("#code")).to_have_value(re.compile(r"Pin\(21, Pin\.OUT\)"))
            seite.goto(url + "#/lernstand")
            seite.get_by_label("ESP32 DevKit").check()
            musterloesung("b5b", "Rot an GPIO 19, Grün an GPIO 23")
            expect(boardlab.locator("#code")).to_have_value(re.compile(r"Pin\(23, Pin\.OUT\)"))
            musterloesung("b4", "GPIO 25, 26 und 27")     # Lauflicht hin und zurück
            musterloesung("b5", "GPIO 25, 26 und 27")

            # Handy (390 px): keine Lektion und kein Quiz breiter als der Bildschirm – Tabellen und Code scrollen in sich
            seite.set_viewport_size({"width": 390, "height": 800})
            ordner = os.path.join(WURZEL, "inhalte")
            ids = [re.sub(r"^\d+_|\.md$", "", f) for f in sorted(os.listdir(ordner)) if re.match(r"^\d+_.*\.md$", f)]
            ids += [f[:-5] for f in sorted(os.listdir(ordner)) if f.endswith("-quiz.json")]
            zu_breit = []
            for schritt in ids:
                seite.goto(url + "#/s/" + schritt)
                expect(seite.locator(".lektion, .quiz-einleitung, .frage").first).to_be_visible()
                if seite.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"):
                    zu_breit.append(schritt)
            assert not zu_breit, f"Auf 390 px breiter als der Bildschirm: {zu_breit}"

            pruefe_abkuerzung(browser, url)

            # Datenschutz: keine Anfragen an Fremdserver
            fremd = []
            seite.on("request", lambda r: not r.url.startswith(f"http://localhost:{port}") and not r.url.startswith(("data:", "blob:")) and fremd.append(r.url))
            seite.set_viewport_size({"width": 1280, "height": 860})
            for ziel in ("#/", "#/s/start-willkommen", "#/lernstand", "#/datenschutz", "#/s/k3"):
                seite.goto(url + ziel)
                expect(seite.locator("h1")).to_be_visible()
                seite.wait_for_timeout(800)             # „networkidle“ kommt nach dem Neuladen mit BoardLab-Worker nicht mehr
            seite.goto(url + "#/s/b4")
            boardlab_bereit()
            seite.wait_for_timeout(1000)
            assert not fremd, f"Anfragen an Fremdserver: {fremd}"
            browser.close()
    finally:
        server.terminate()
    assert not fehler, f"Fehler in der Konsole: {fehler}"
    assert not fehlt, f"Nicht gefunden: {fehlt}"
    print("e2e: alles in Ordnung")


if __name__ == "__main__":
    main()
