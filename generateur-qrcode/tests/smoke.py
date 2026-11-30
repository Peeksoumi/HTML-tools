#!/usr/bin/env python3
"""Génère des QR codes dans Chromium et les relit avec OpenCV.
Usage : python3 generateur-qrcode/tests/smoke.py   (playwright, opencv-python-headless)"""
import base64, pathlib
import cv2, numpy as np
from playwright.sync_api import sync_playwright

PAGE = (pathlib.Path(__file__).resolve().parent.parent / "index.html").as_uri()


def lire(page):
    data = page.evaluate("document.getElementById('apercu').toDataURL().split(',')[1]")
    img = cv2.imdecode(np.frombuffer(base64.b64decode(data), np.uint8), cv2.IMREAD_GRAYSCALE)
    return cv2.QRCodeDetector().detectAndDecode(img)[0]


with sync_playwright() as pw:
    b = pw.chromium.launch()
    page = b.new_page(viewport={"width": 390, "height": 800}, accept_downloads=True)
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.goto(PAGE)
    assert page.is_disabled("#png")

    for texte in ["https://github.com/Peeksoumi/HTML-tools", "Été à Nantes : 12 € ⛴️", "x" * 300]:
        for niveau in "LMQH":
            page.select_option("#niveau", niveau)
            page.fill("#texte", texte)
            assert lire(page) == texte, (niveau, texte[:30])

    page.select_option("#niveau", "M")
    page.select_option("#type", "wifi")
    page.fill("#ssid", "Box;maison")
    page.fill("#mdp", 'a:b,c"d\\e')
    assert lire(page) == r'WIFI:T:WPA;S:Box\;maison;P:a\:b\,c\"d\\e;;'
    page.select_option("#type", "contact")
    page.fill("#prenom", "Ada"); page.fill("#nom", "Lovelace"); page.fill("#ctel", "+33123456789")
    assert "N:Lovelace;Ada;;;" in lire(page)
    page.select_option("#type", "email")
    page.fill("#mail", "a@exemple.fr"); page.fill("#objet", "Bon jour")
    assert lire(page) == "mailto:a@exemple.fr?subject=Bon%20jour"
    page.select_option("#type", "tel"); page.fill("#numero", "01 23 45 67 89")
    assert lire(page) == "tel:0123456789"
    page.select_option("#type", "sms"); page.fill("#sms", "ok")
    assert lire(page) == "SMSTO:0123456789:ok"
    page.select_option("#type", "geo"); page.fill("#lat", "47,2"); page.fill("#lon", "-1.5")
    assert lire(page) == "geo:47.2,-1.5"

    for bouton, nom in [("#png", "qrcode.png"), ("#svg", "qrcode.svg")]:
        with page.expect_download() as d:
            page.click(bouton)
        assert d.value.suggested_filename == nom and pathlib.Path(d.value.path()).stat().st_size > 200

    page.select_option("#type", "texte")
    page.fill("#texte", "y" * 4000)
    assert "trop long" in page.inner_text("#message") and page.is_disabled("#png")
    page.fill("#texte", "démo")
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert not erreurs, erreurs
    page.fill("#texte", "https://github.com/Peeksoumi/HTML-tools")
    page.screenshot(path="/tmp/build/capture.png", full_page=True)
    b.close()
print("OK")
