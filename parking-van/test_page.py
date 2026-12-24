#!/usr/bin/env python3
"""Test de la page dans Chromium, avec des réponses simulées pour tous les services externes."""
import json, pathlib, sys
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

PAGE = pathlib.Path(__file__).with_name("index.html").resolve().as_uri()
LAT, LON = 45.8992, 6.1294


def el(i, dlat, dlon, **tags):
    return {"type": "node", "id": i, "lat": LAT + dlat, "lon": LON + dlon, "tags": {k.replace("__", ":"): v for k, v in tags.items()}}


LISTE = [
    el(1, .01, 0, tourism="caravan_site", name="Aire du Lac", fee="yes", charge="12 EUR", sanitary_dump_station="yes", water_point="yes"),
    el(2, .0101, 0, amenity="parking", name="Doublon de l'aire"),
    el(3, .002, 0, amenity="parking", name="<img src=x onerror=alert(1)>", motorhome="yes", fee="no", capacity="40"),
    el(4, .003, 0, amenity="parking", name="Parking bas", maxheight="1.9"),
    el(5, .004, 0, amenity="parking", name="Parking interdit", motorhome="no"),
    el(6, .005, 0, amenity="parking", name="Parking du col", surface="grass"),
    el(7, .006, 0, amenity="parking", capacity="2"),
    el(8, .02, 0, tourism="camp_site", name="Camping des Pins"),
    el(9, .007, 0, amenity="parking", name="Parking une heure", maxstay="1 hour"),
]
CONTEXTE = [
    el(20, .001, 0, amenity="drinking_water"), el(21, .03, 0, amenity="sanitary_dump_station"), el(22, .002, 0, amenity="toilets", access="private"),
    el(23, 0, .001, barrier="height_restrictor"),
    {"type": "way", "id": 30, "tags": {"railway": "rail"}, "geometry": [{"lat": LAT + .0023, "lon": LON - .01}, {"lat": LAT + .0023, "lon": LON + .01}]},
    {"type": "way", "id": 31, "tags": {"highway": "motorway", "tunnel": "yes"}, "geometry": [{"lat": LAT, "lon": LON - .01}, {"lat": LAT, "lon": LON + .01}]},
]
HEURES = [f"2026-12-{j}T{h:02d}:00" for j in (23, 24) for h in range(24)]
METEO = {"utc_offset_seconds": 3600, "hourly": {"time": HEURES, "temperature_2m": [10] * 23 + [-3] + [2] * 24, "precipitation": [5] * 20 + [0] * 28,
                                               "snowfall": [0] * 48, "wind_gusts_10m": [20] * 48}}
SUP = {"features": [{"properties": {"suptype": "ac2", "nomsuplitt": "Roc de Chère"}}, {"properties": {"suptype": "t5"}}]}


CH_LAT, CH_LON = 46.511, 6.499                               # Morges
IDENTIFIER = {"geometa-gemeinde": [{"layerBodId": "ch.swisstopo-vd.geometa-gemeinde", "attributes": {"gemeindename": "Morges", "kanton": "Vaud"}}],
              "jagdbanngebiete": [{"layerBodId": "ch.bafu.bundesinventare-jagdbanngebiete", "attributes": {"gebietsname": "Derborence", "typ_de": "Gebiet mit integralen Schutzbestimmungen"}},
                                  {"layerBodId": "ch.bafu.schutzgebiete-paerke_nationaler_bedeutung", "attributes": {"name": "Parc régional", "zone": "RN"}}]}


def ouvrir(pw, panne=(), hash="", suisse=False):
    def route(r):
        u, corps = r.request.url, None
        if u.startswith("file:"):
            return r.continue_()
        if "interpreter" in u:
            corps = {"elements": CONTEXTE if "height_restrictor" in r.request.post_data else LISTE}
        for cle, v in {"nominatim": [{"lat": str(LAT), "lon": str(LON)}], "geo.api": [{"nom": "Annecy", "code": "74010"}], "gpu": SUP, "nature/pn": {"features": []},
                       "elevation.json": {"elevations": [100, 100.18, 100.36] * 3}, "open-meteo": METEO}.items():
            if cle in u:
                corps = v
        if "identify" in u:
            corps = {"results": next(v for c, v in IDENTIFIER.items() if c in u) if suisse else []}
        if "profile.json" in u:                             # pente de 3 % vers l'est, points renvoyés dans l'ordre demandé
            pts = json.loads(parse_qs(urlparse(u).query)["geom"][0])["coordinates"]
            corps = [{"alts": {"DTM2": 400 + .03 * (e - pts[0][0])}} for e, n in pts]
        if suisse and "geo.api" in u:
            corps = []
        page.urls.append(u)
        if corps is None or any(p in u for p in panne):
            return r.abort()
        r.fulfill(json=corps, headers={"access-control-allow-origin": "*"})

    page = pw.chromium.launch().new_page(viewport={"width": 390, "height": 844})
    page.erreurs, page.urls = [], []
    page.on("pageerror", lambda e: page.erreurs.append(str(e)))
    page.on("dialog", lambda d: (page.erreurs.append("alerte : " + d.message), d.dismiss()))
    page.route("**/*", route)
    page.goto(PAGE + hash)
    return page


def egal(a, b):
    assert a == b, f"{a!r} != {b!r}"


with sync_playwright() as pw:
    page = ouvrir(pw)
    js = page.evaluate

    # Positions : décimales, DMS, liens
    for texte in ["45.8992, 6.1294", "45,8992 6,1294", "45.8992, 6.1294 (lat, lng)", "45°53'57.12\"N 6°07'45.84\"E", "N 45°53’57.12” E 6°7’45.84”",
                  "https://www.google.com/maps/place/X/@45.1,6.2,17z/data=!3d45.8992!4d6.1294", "https://www.google.com/maps/@45.8992,6.1294,17z",
                  "https://maps.google.com/?q=45.8992,6.1294", "https://park4night.com/fr/search?lat=45.8992&lng=6.1294&z=13",
                  "https://www.openstreetmap.org/#map=17/45.8992/6.1294", "geo:45.8992,6.1294"]:
        p = js("t => lirePosition(t)", texte)
        assert p and abs(p["lat"] - LAT) < 1e-4 and abs(p["lon"] - LON) < 1e-4, (texte, p)
    egal(round(js("""lirePosition(`47°12'30"N 1°33'0"O`).lon"""), 3), -1.55)
    for texte in ["Annecy", "12 rue de la Paix 75002 Paris", "https://maps.app.goo.gl/abcd", "fonctionnement", ""]:
        egal(js("t => lirePosition(t)", texte), None)

    # Lecture des marquages
    egal(js("['2.1','2,10 m','210 cm','none','default'].map(metres)"), [2.1, 2.1, 2.1, None, None])
    egal(round(js("""metres("6'6\\"")"""), 2), 1.98)
    egal(js("['2 hours','90 min','3 days','no'].map(heures)"), [2, 1.5, 72, None])
    egal(js("compatibilite({amenity:'parking', maxheight:'2.05'}, {hauteur:2, longueur:5}).warn.length"), 1)
    egal(js("critereAcces(null, [], {hauteur:2, longueur:5}, 0, 0)[0]"), "inconnu")

    # Pente : 3 cm par mètre vers l'est ; altitude absente (hors de France)
    egal(round(js("pente([0,.18,.36,0,.18,.36,0,.18,.36])"), 2), 3)
    egal(js("criterePente(Array(9).fill(-99999))[0]"), "inconnu")

    # Météo : le soir (nuit du 23 au 24), et à 2 h du matin (nuit en cours)
    soir = js("d => critereMeteo(d, Date.UTC(2026,11,23,14))", METEO)
    assert soir[0] == "warn" and "-3 °C" in soir[1].replace("−", "-") and "temps sec" in soir[1], soir
    egal(js("d => critereMeteo(d, Date.UTC(2026,11,24,1))[0]", METEO), "ok")

    # Zones
    egal(js("critereZones({features:[]}, {features:[]}, [], true)[0]"), "ok")
    egal(js("critereZones({features:[]}, {features:[]}, [], false)[0]"), "inconnu")
    assert "Vanoise" in js("critereZones({features:[]}, {features:[{properties:{nom:'Vanoise'}}]}, [], true)[1]")

    # Liste
    page.fill("#q", "Annecy")
    page.click("button[type=submit]")
    page.wait_for_selector("[data-id]")
    texte = page.inner_text("#groupes")
    assert "Aire du Lac" in texte and "payant (12 EUR)" in texte and "♻️" in texte and "Doublon" not in texte, texte
    for absent in ["Parking bas", "Parking interdit", "Parking une heure"]:
        assert absent not in texte
    assert "4 lieu(x)" in page.inner_text("#titre") and "3 inadapté(s)" in page.inner_text("#titre"), page.inner_text("#titre")
    page.check("#inadaptes")
    assert "Parking bas" in page.inner_text("#groupes")
    page.uncheck("#inadaptes")
    page.fill("#hauteur", "1.85"); page.dispatch_event("#hauteur", "change")
    assert "Parking bas" in page.inner_text("#groupes")
    page.fill("#hauteur", "2"); page.dispatch_event("#hauteur", "change")
    page.wait_for_function("document.querySelector('#sites').innerHTML.includes('find?name=Annecy')")

    # Analyse depuis la liste
    page.click("[data-id='node/3']")
    page.wait_for_function("!document.querySelector('#analyse').innerText.includes('Recherche…') && !document.querySelector('#analyse').innerText.includes('en cours')")
    a = page.inner_text("#analyse")
    for attendu in ["<img src=x", "barre de hauteur à", "Roc de Chère", "voie ferrée à", "Pente d’environ 3 %", "Eau 110 m", "Vidange 3,1 km", "wc"]:
        assert attendu in a, (attendu, a)
    assert "autoroute" not in a                             # tunnel ignoré
    page.screenshot(path=sys.argv[1] if len(sys.argv) > 1 else "/tmp/parking-van.png", full_page=True)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "débordement horizontal"
    egal(page.erreurs, [])

    # Analyse directe par l'adresse, OpenStreetMap et API Carto en panne : jamais de ✅ sur ces critères
    page = ouvrir(pw, panne=("interpreter", "apicarto"), hash=f"#{LAT},{LON}")
    page.wait_for_function("document.querySelector('.verdict') && !document.querySelector('.verdict').innerText.includes('en cours')")
    etats = page.eval_on_selector_all(".crit li > span", "l => l.map(x => x.textContent)")
    egal(etats[:4], ["❔"] * 4)
    page.fill("#q", "Annecy"); page.click("button[type=submit]")
    page.wait_for_selector("#msg.err")
    assert "OpenStreetMap ne répond pas" in page.inner_text("#msg")
    egal(page.erreurs, [])

    # Suisse : sources, règles et liens suisses ; aucun service français interrogé pour la pente et les zones
    egal(js("versLV95(46.044130555, 8.730497222)"), [2700000, 1100000])
    page = ouvrir(pw, hash=f"#{CH_LAT},{CH_LON}", suisse=True)
    page.wait_for_function("document.querySelector('.verdict') && !document.querySelector('.verdict').innerText.includes('en cours')")
    a = page.inner_text("#analyse")
    for attendu in ["Morges", "District franc fédéral (Derborence)", "Camper librement y est interdit", "Pente d’environ 3 %", "Règles de la commune", "carte officielle"]:
        assert attendu in a, (attendu, a)
    for absent in ["Parc régional", "Géorisques", "Arrêté municipal"]:
        assert absent not in a, absent
    assert page.is_visible("#regles-ch") and page.is_hidden("#regles-fr")
    assert "Wohnmobilland" in page.inner_text("#sites") and "France Passion" not in page.inner_text("#sites")
    osm = [u for u in page.urls if "interpreter" in u]
    assert osm and all("overpass.osm.ch" in u for u in osm), osm
    assert not any("apicarto" in u or "geopf" in u for u in page.urls)
    egal(page.evaluate("critereZonesSuisse([], null)[0]"), "ok")
    egal(page.evaluate("critereZonesSuisse([{layerBodId:'ch.bafu.bundesinventare-jagdbanngebiete', attributes:{gebietsname:'X'}}], {type:'camping'})[0]"), "warn")
    page.screenshot(path="/tmp/parking-van-suisse.png", full_page=True)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "débordement horizontal"
    egal(page.erreurs, [])

    # Suisse, geo.admin.ch en panne : pays inconnu, jamais de ✅ sur les zones
    page = ouvrir(pw, panne=("geo.admin",), hash=f"#{CH_LAT},{CH_LON}", suisse=True)
    page.wait_for_function("document.querySelector('.verdict') && !document.querySelector('.verdict').innerText.includes('en cours')")
    assert "✅\nZones" not in page.inner_text("#analyse") and "zones réglementées" in page.inner_text(".verdict")
    egal(page.erreurs, [])
print("OK")
