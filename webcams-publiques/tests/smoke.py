#!/usr/bin/env python3
"""Vérifie la liste, la recherche et les filtres dans Chromium (écran de téléphone).
Usage : python3 webcams-publiques/tests/smoke.py   (playwright)"""
import pathlib
from playwright.sync_api import sync_playwright

PAGE = (pathlib.Path(__file__).resolve().parent.parent / "index.html").as_uri()

with sync_playwright() as pw:
    b = pw.chromium.launch()
    page = b.new_page(viewport={"width": 390, "height": 800})
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.goto(PAGE)
    total = page.locator("#liste li").count()
    assert total >= 25
    urls = page.evaluate("SITES.map(s => s[1])")
    assert len(set(urls)) == len(urls) and all(u.startswith("https://") for u in urls)
    assert not page.locator("iframe, img, video").count()
    page.fill("#recherche", "ECOSSAIS")
    assert page.locator("#liste li").count() == 1
    page.fill("#recherche", "quebec")  # sans accent
    assert page.locator("#liste li").count() == 1
    page.fill("#recherche", "")
    page.select_option("#theme", "Trafic routier"); page.select_option("#zone", "France")
    assert page.locator("#liste li").count() == 3
    page.fill("#recherche", "zzzz")
    assert "Aucun site" in page.inner_text("#compte")
    page.fill("#recherche", ""); page.select_option("#theme", ""); page.select_option("#zone", "")
    assert page.locator("#liste li").count() == total
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert not erreurs, erreurs
    page.screenshot(path="/tmp/webcams.png")
    print("OK", total, "sites")
    b.close()
