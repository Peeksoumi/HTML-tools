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
    g.uncheck("#only")
    g.select_option("#city", "Les Aubrais")
    assert g.locator("#list .li:has-text('Les Aubrais ↔ Toulouse')").count() == 2
    g.select_option("#city", "")
    g.locator("#map").scroll_into_view_if_needed()
    # clic au milieu d'un trait : la ou les liaisons sont proposées
    x, y = g.evaluate("""(()=>{const m=$("map").getScreenCTM(),a=xy("Lille"),b=xy("Londres"),
      p=new DOMPoint((a[0]+b[0])/2,(a[1]+b[1])/2).matrixTransform(m);return[p.x,p.y]})()""")
    g.mouse.click(x, y)
    assert g.locator("#pick button:has-text('Paris ↔ Londres')").count() > 0
    g.click("#zp")
    assert g.evaluate("vb.w") < 620
    g.click("#zr")
    assert g.evaluate("vb.w") == 620
    assert not erreurs, erreurs
    b.close()
print("OK", total, "liaisons")
