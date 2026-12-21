"""Browser-Test des Veröffentlichungsordners dist/ auf einem Webserver OHNE eigene Header.

    npm run dist && python test/e2e_dist.py

So wie auf GitHub Pages oder einfachem Webspace: Cross-Origin-Isolation muss dann über
coi-serviceworker.js entstehen (die Seite lädt sich dafür einmal neu). Der Server kennt außerdem .mjs nicht. Geprüft wird, dass danach
kubix (Teil 1) und BoardLab (Teil 2) laufen und keine Fremdserver angefragt werden.
"""
import json
import os
import re
import socket
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright, expect

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(WURZEL, "dist")

# einfacher Webserver ohne COOP/COEP, der .mjs nicht kennt (kein Content-Type) – wie nginx unter Plesk
SERVER = '''
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
class H(SimpleHTTPRequestHandler):
    def send_header(self, name, wert):
        if name.lower() == "content-type" and self.path.split("?")[0].endswith(".mjs"):
            return
        super().send_header(name, wert)
ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
'''


def freier_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def schalte_frei(seite):
    """Überspringt die Passwortseite: Hash aus js/zugang.js in sessionStorage (das Passwort steht nicht im Repo)."""
    quelle = open(os.path.join(DIST, "js", "zugang.js"), encoding="utf-8").read()
    wert = re.search(r"HASH = '(\w+)'", quelle).group(1)
    seite.add_init_script(f"sessionStorage.setItem('lernumgebung.zugang', '{wert}')")


def main():
    if not os.path.isfile(os.path.join(DIST, "index.html")):
        sys.exit("dist/ fehlt – zuerst „npm run dist“ ausführen.")
    port = freier_port()
    server = subprocess.Popen([sys.executable, "-c", SERVER, str(port)],
                              cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    url = f"http://localhost:{port}/"
    fehler, fremd = [], []
    try:
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=0.1).close()
                break
            except OSError:
                time.sleep(0.1)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            seite = browser.new_page(viewport={"width": 1440, "height": 900})
            seite.on("pageerror", lambda e: fehler.append(str(e)))
            seite.on("request", lambda r: not r.url.startswith(url) and not r.url.startswith(("data:", "blob:")) and fremd.append(r.url))

            schalte_frei(seite)
            seite.goto(url)
            # der Service Worker lädt die Seite einmal neu, danach ist sie isoliert
            seite.wait_for_function("window.crossOriginIsolated === true", timeout=20000)
            expect(seite.locator("h1")).to_contain_text("Programmieren mit MicroPython")

            # Teil 1: kubix
            seite.goto(url + "#/s/k1")
            seite.locator(".code-box textarea").fill("kubi.gehe(4)\n")
            seite.get_by_role("button", name="▶ Ausführen").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=90000)

            # Teil 2: BoardLab im Lernmodus
            seite.goto(url + "#/s/b3")
            boardlab = seite.frame_locator("iframe.boardlab")
            expect(boardlab.locator("#statusText")).to_contain_text("Bereit", timeout=90000)
            loesung = json.load(open(os.path.join(DIST, "inhalte", "boardlab", "b3.json"), encoding="utf-8"))["loesung"]
            seite.evaluate("(p) => document.querySelector('iframe.boardlab').contentWindow.postMessage({boardlab: 'laden', projekt: p}, location.origin)",
                           {"comps": loesung["comps"], "wires": loesung["wires"], "code": loesung["code"]})
            seite.wait_for_timeout(600)
            boardlab.locator("#bStart").click()
            expect(seite.locator(".rueckmeldung")).to_contain_text("Geschafft", timeout=15000)
            boardlab.locator("#bStop").click()
            browser.close()
    finally:
        server.terminate()
    assert not fehler, f"Fehler: {fehler}"
    assert not fremd, f"Anfragen an Fremdserver: {fremd}"
    print("e2e (dist ohne Header): alles in Ordnung")


if __name__ == "__main__":
    main()
