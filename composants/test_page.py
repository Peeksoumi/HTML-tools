#!/usr/bin/env python3
"""Test de la page dans Chromium : liens de recherche et ajout, note, conservation, suppression d'une photo."""
import base64, functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Muet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    page = b.new_page(viewport={"width": 380, "height": 800})
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.goto(f"http://127.0.0.1:{srv.server_port}/composants/")
    page.fill("#q", "LM317 T")
    assert page.get_by_role("link", name="Findchips").get_attribute("href") == "https://www.findchips.com/search/LM317%20T"
    page.set_input_files("#cam", files=[{"name": "a.png", "mimeType": "image/png", "buffer": PNG}])
    page.wait_for_selector("#photos li")
    page.fill("#photos input", "BC847")
    page.reload()
    page.wait_for_selector("#photos li")
    assert page.input_value("#photos input") == "BC847"
    page.on("dialog", lambda d: d.accept())
    page.get_by_role("button", name="Supprimer la photo").click()
    page.wait_for_selector("#photos li", state="detached")
    assert page.evaluate("document.documentElement.scrollWidth") <= 380
    assert not erreurs, erreurs
    page.fill("#q", "NE555")
    page.screenshot(path="/tmp/composants.png")
    b.close()
srv.shutdown()
print("OK")
