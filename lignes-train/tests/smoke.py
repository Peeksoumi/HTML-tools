#!/usr/bin/env python3
"""La page s'affiche sans erreur et les filtres réduisent la liste."""
import pathlib
from playwright.sync_api import sync_playwright

PAGE = (pathlib.Path(__file__).resolve().parent.parent / "index.html").as_uri()

with sync_playwright() as p:
    b = p.chromium.launch()
    g = b.new_page(viewport={"width": 390, "height": 844})
    erreurs = []
    g.on("pageerror", lambda e: erreurs.append(str(e)))
    g.goto(PAGE)
    total = g.locator("#list .li").count()
    g.select_option("#city", "Nantes")
    assert 0 < g.locator("#list .li").count() < total
    g.check("#only")
    assert g.locator("#list .li").count() == g.locator("#list .li a:has-text('source')").count() > 0
    assert g.evaluate("document.documentElement.scrollWidth") <= 390
    assert not erreurs, erreurs
    b.close()
print("OK", total, "liaisons")
