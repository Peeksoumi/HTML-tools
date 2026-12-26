#!/usr/bin/env python3
"""La page s'affiche, trouve un trajet direct de nuit, et le schéma réagit au clic et au zoom."""
import pathlib
from playwright.sync_api import sync_playwright

PAGE = (pathlib.Path(__file__).resolve().parent.parent / "index.html").as_uri()

with sync_playwright() as p:
    b = p.chromium.launch()
    g = b.new_page(viewport={"width": 390, "height": 844})
    erreurs = []
    g.on("pageerror", lambda e: erreurs.append(str(e)))
    tuiles = []
    g.route("https://data.geopf.fr/**", lambda r: (tuiles.append(r.request.url), r.fulfill(status=204)))
    g.goto(PAGE)
    total = g.inner_text("#count")
    g.fill("#de", "Les Aubrais")
    g.fill("#vers", "Toulouse")
    assert g.locator("#list .li:has-text('Les Aubrais → Toulouse'):has(.tag:text-is('Nuit'))").count() >= 1
    assert g.locator("#list .li:has-text('7 h 16')").count() >= 1
    g.fill("#de", "")
    g.fill("#vers", "")
    assert g.inner_text("#count") == total
    g.click("#zp")
    assert g.evaluate("vb.w") < 620
    g.click("#zr")
    g.locator("#map").scroll_into_view_if_needed()
    x, y = g.evaluate("""(()=>{const i=G.findIndex(g=>g[0]=="Nantes"),p=new DOMPoint(...xy(i))
      .matrixTransform($("map").getScreenCTM());return[p.x,p.y]})()""")
    g.mouse.click(x, y)
    assert g.input_value("#de") or g.locator("#pick button").count()
    assert g.evaluate("document.documentElement.scrollWidth") <= 390
    assert not tuiles, "aucune tuile tant que le fond est désactivé"
    g.click("#carte")
    assert g.locator("#fond image").count() > 0
    g.click("#carte")
    assert g.locator("#fond image").count() == 0
    g.fill("#de", "Nantes")
    g.fill("#vers", "Nantes")
    assert "identiques" in g.inner_text("#count") and g.locator("#list .li").count() == 0
    g.click("#chips button:has-text('TER')")
    g.click("#raz")
    assert g.input_value("#de") == g.input_value("#vers") == ""
    assert g.inner_text("#count") == total
    # toucher deux fois une gare la décoche
    g.locator("#map").scroll_into_view_if_needed()
    x, y = g.evaluate("""(()=>{const i=G.findIndex(g=>g[0]=="Nantes"),p=new DOMPoint(...xy(i))
      .matrixTransform($("map").getScreenCTM());return[p.x,p.y]})()""")
    g.mouse.click(x, y)
    nom = g.input_value("#de")
    assert nom
    g.locator("#map").scroll_into_view_if_needed()
    x, y = g.evaluate("""(n=>{const i=G.findIndex(g=>g[0]==n),p=new DOMPoint(...xy(i))
      .matrixTransform($("map").getScreenCTM());return[p.x,p.y]})""", nom)
    g.mouse.click(x, y)
    assert g.input_value("#de") == g.input_value("#vers") == ""
    # un trajet direct se coche puis se décoche
    g.fill("#de", "Les Aubrais")
    g.fill("#vers", "Toulouse")
    g.locator("#list .li").first.click()
    assert g.locator("#list .li.on").count() == 1
    g.locator("#list .li.on").click()
    assert g.locator("#list .li.on").count() == 0
    assert not erreurs, erreurs
    b.close()
print("OK", total)
