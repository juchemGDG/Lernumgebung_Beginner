"""Erzeugt die Bilder der Würfelwelt für die Lektionen (bilder/kubi-*.png).

    npm run bilder        (braucht Playwright mit Chromium, wie test/e2e.py)

Die Szenen stehen in tools/kubix-bilder.mjs; gezeichnet wird mit js/kubix-bild.js, also genau wie in den
Aufgaben. Die Bilder werden in doppelter Auflösung gespeichert (scharf auf hochauflösenden Bildschirmen).
"""
import base64
import os
import sys
import threading
from functools import partial
from http.server import ThreadingHTTPServer

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, WURZEL)
from serve import Handler  # noqa: E402  (gleiche Dateitypen wie der lokale Server)

from playwright.sync_api import sync_playwright  # noqa: E402


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=WURZEL))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_address[1]}/tools/kubix-bilder.html"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            seite = browser.new_page(device_scale_factor=2)
            fehler = []
            seite.on("pageerror", lambda e: fehler.append(str(e)))
            seite.goto(url)
            seite.wait_for_function("window.fertig === true")
            if fehler:
                sys.exit("Fehler beim Zeichnen: " + "; ".join(fehler))
            for name, daten in seite.evaluate(
                    "[...document.querySelectorAll('canvas')].map((c) => [c.dataset.name, c.toDataURL('image/png')])"):
                ziel = os.path.join(WURZEL, "bilder", f"{name}.png")
                with open(ziel, "wb") as f:
                    f.write(base64.b64decode(daten.split(",", 1)[1]))
                print("geschrieben:", os.path.relpath(ziel, WURZEL))
            browser.close()
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
