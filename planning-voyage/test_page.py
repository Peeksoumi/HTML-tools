#!/usr/bin/env python3
"""Test de la page dans Chromium, services externes simulés (sans carte : Leaflet est bloqué)."""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

PAGE = pathlib.Path(__file__).with_name("index.html").resolve().as_uri()
CAPTURES = sys.argv[1] if len(sys.argv) > 1 else None
LIEU = [{"lat": "45.95", "lon": "6.80", "name": "<img src=x onerror=alert(1)>", "display_name": "Refuge test, France"}]


def trk(nom, lat0, ele=True):
    # 10 pas de 0,01° de latitude (~1,112 km) : +100 m par pas sur 6 pas, puis -50 m sur 4.
    alt = [1000 + 100 * i if i <= 6 else 1600 - 50 * (i - 6) for i in range(11)]
    pts = "".join(f'<trkpt lat="{lat0 + i / 100:.4f}" lon="6.8">' + (f"<ele>{alt[i]}</ele>" if ele else "") + "</trkpt>" for i in range(11))
    return f"<trk><name>{nom}</name><trkseg>{pts}</trkseg></trk>"


def gpx(*corps):
    return {"name": "t.gpx", "mimeType": "application/gpx+xml",
            "buffer": ('<gpx xmlns="http://www.topografix.com/GPX/1/1">' + "".join(corps) + "</gpx>").encode()}


with sync_playwright() as pw:
    nav = pw.chromium.launch()
    ctx = nav.new_context(viewport={"width": 380, "height": 800}, timezone_id="Europe/Paris", locale="fr-FR")
    page = ctx.new_page()
    erreurs, dialogues = [], []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on("dialog", lambda d: (dialogues.append(d.message), d.accept()))
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(("file:", "blob:")) else
              r.fulfill(json=LIEU, headers={"access-control-allow-origin": "*"}) if "nominatim" in r.request.url else r.abort())
    page.goto(PAGE)
    txt = lambda s: page.inner_text(s)
    assert "indisponible" in txt("#map")

    # Saisie manuelle : 8 km, +600, -0 => max(2 h, 2 h) + 1 h = 3 h ; départ 08:00
    page.fill("#debut", "2026-12-22")
    for nom in ("Village", "Col"):
        page.click('[data-j="0"] [data-a="etape"]')
        page.fill('[data-e="nom"]', nom)
    page.fill('[data-e="km"]', "8")
    page.fill('[data-e="dp"]', "600")
    assert "08:00 → 11:00" in txt('[data-j="0"] .tete'), txt('[data-j="0"] .tete')
    page.fill('[data-e="duree"]', "45")
    assert "→ 08:45" in txt('[data-j="0"] .tete') and "· 0 km" in txt("#total")
    page.fill('[data-e="duree"]', "")

    # Lieu cherché : nom hostile échappé, pas de position précédente
    page.fill("#q", "refuge"); page.click("#cherche button.pri"); page.click("#lieux button")
    assert page.locator(".etape").count() == 3 and page.locator("#jours img").count() == 0
    assert "à compléter" in txt('[data-j="0"] .tete')
    assert "Distance à saisir" in txt('[data-j="0"] [data-k="2"]')

    # Le jour suivant part de l'arrivée de la veille ; GPX à deux tracés => deux jours
    page.click("#ajoutJour")
    assert "<img" in txt('[data-j="1"] [data-k="0"]')
    wpt = '<wpt lat="46.05" lon="6.8"><name>Pause lac</name></wpt><wpt lat="46.0" lon="6.8"><name>Parking</name></wpt>'
    page.set_input_files("#gpx", gpx(wpt, trk("A", 46.0), trk("B", 46.1)))
    page.wait_for_selector('[data-j="2"]')
    assert "11,1 km · +600 m · −200 m" in txt('[data-j="1"] .tete'), txt('[data-j="1"] .tete')
    # Calcul étape par étape : max(1,39 ; 500/300) + 1,39/2 = 2,36 h, puis 1,39 + (100/300 + 200/500)/2 = 1,76 h => 12:07
    assert "→ 12:07" in txt('[data-j="1"] .tete'), txt('[data-j="1"] .tete')
    assert [e.split("\n")[-2 if i else -1] for i, e in enumerate(page.locator('[data-j="1"] .etape').all_inner_texts())] == ["Parking", "Pause lac", "Arrivée"]

    # Coucher du soleil le 23/12 vers 46° N, 6,8° E : ~16 h 50 (à 5 min près)
    c = page.evaluate("coucher(new Date(2026,11,23),46,6.8)")
    assert abs(c - (16 * 60 + 50)) <= 5, c
    c = page.evaluate("coucher(new Date(2026,5,21),48.8566,2.3522)")
    assert abs(c - (21 * 60 + 58)) <= 3, c
    page.fill('[data-j="1"] [data-c="depart"]', "14:00")
    assert "après le coucher du soleil" in txt('[data-j="1"] .alerte')

    # Pentes : plans inclinés de pente et d'orientation connues, avec et sans marge ; trou de données signalé
    classe = lambda deg, az, cote=258, marge=1: page.evaluate('''([deg, az, cote, marge]) => {
      const g = Math.tan(deg*Math.PI/180), a = az*Math.PI/180, pas = 7, alt = new Float32Array(cote*cote);
      for (let y=0;y<cote;y++) for (let x=0;x<cote;x++) alt[y*cote+x] = 5000 - g*pas*(x*Math.sin(a) - y*Math.cos(a));
      const r = classer(alt, cote, marge, pas); return [...new Set(r)] }''', [deg, az, cote, marge])
    for o in range(8):
        for i, deg in enumerate((20, 32, 37, 42, 60)):
            assert classe(deg, o * 45) == classe(deg, o * 45, 256, 0) == [1 + i * 8 + o], (deg, o)
    assert classe(3, 0) == [0]
    assert page.evaluate("classer(new Float32Array(258*258).fill(-99999), 258, 1, 7)[0]") == 255
    # Tuile à cheval sur la frontière, serveurs simulés. IGN : versant de 37° vers le sud-est (faux relief à l'étranger) ;
    # monde : plat, donc 0. La France est à l'ouest du milieu de la tuile. Sans contours, seul le monde est utilisé.
    r = page.evaluate('''async () => {
      const vrai = window.fetch, m = 111319.49, g = Math.tan(37*Math.PI/180)*Math.SQRT1_2, n = 2**14, lat = 45.9*Math.PI/180; let cale, panne = false;
      const c = { z: 14, x: Math.floor((6.5+180)/360*n), y: Math.floor((1-Math.asinh(Math.tan(lat))/Math.PI)/2*n) }, milieu = (c.x+.5)/n*360-180;
      const cv = Object.assign(document.createElement('canvas'), {width:256, height:256}), x2 = cv.getContext('2d');
      x2.fillStyle = 'rgb(131,232,0)'; x2.fillRect(0,0,256,256); // 1000 m
      const png = await new Promise(f => cv.toBlob(f));
      window.fetch = async u => {
        if (u.includes('terrarium')) return new Response(png);
        if (u.includes('/wfs/')) return panne ? new Response('', {status: 500}) : Response.json({features: [{geometry: {type: 'MultiPolygon', coordinates: [[[[0,40],[milieu,40],[milieu,50],[0,50],[0,40]]]]}}]});
        const q = new URL(u).searchParams, [s, o, n, e] = q.get('BBOX').split(',').map(Number), W = +q.get('WIDTH'), H = +q.get('HEIGHT');
        const d = (e-o)/W, dy = (n-s)/H, a = new Float32Array(W*H), k = (90-n)/d;
        cale = Math.abs(d-dy) < 1e-12 && Math.abs(k-Math.round(k)) < 1e-3;
        for (let y=0;y<H;y++) for (let x=0;x<W;x++) a[y*W+x] = 3000 + g*m*((n-(y+.5)*d-45.9) - (o+(x+.5)*d-6.5)*Math.cos(45.9*Math.PI/180));
        return new Response(a.buffer);
      };
      const cotes = r => [0, 1].map(k => [...new Set(r.filter((_, i) => (i % 256 >= 128) == k))]);
      const avec = cotes(await classesTuile(c));
      contours.clear(); panne = true;
      const sans = cotes(await classesTuile(c));
      window.fetch = vrai; contours.clear(); return [cale, avec, sans] }''')
    assert r == [True, [[1 + 2 * 8 + 3], [0]], [[0], [0]]], r
    assert page.evaluate("lirePentes({mode:'x',incl:[1]})") == page.evaluate("lirePentes()")

    # Retirer la trace garde les valeurs
    page.click('[data-j="1"] [data-a="sansTrace"]')
    assert "11,1 km · +600 m · −200 m" in txt('[data-j="1"] .tete')

    # Rechargement, sauvegarde et restauration
    total = txt("#total")
    page.reload()
    assert txt("#total") == total
    with page.expect_download() as dl:
        page.click("#sauver")
    sauvegarde = pathlib.Path(dl.value.path()).read_bytes()
    page.set_input_files("#json", {"name": "s.json", "mimeType": "application/json", "buffer": sauvegarde})
    page.wait_for_function("S.voyages.length===2")
    assert txt("#total") == total
    page.click("#supprimer")
    assert page.evaluate("S.voyages.length") == 1
    page.set_input_files("#json", {"name": "s.json", "mimeType": "application/json", "buffer": b'{"outil":"planning-voyage","voyage":{"jours":[{"etapes":[null,{"km":"x"}],"trace":{"p":[1]}},null]}}'})
    page.wait_for_function("S.voyages.length===2")
    page.click("#supprimer")

    # GPX sans altitude, puis fichier invalide
    page.click("#ajoutJour")
    page.set_input_files("#gpx", gpx(trk("C", 46.2, ele=False)))
    page.wait_for_function("document.querySelector('#msg').textContent.includes('altitudes')")
    page.set_input_files("#gpx", {"name": "x.gpx", "mimeType": "text/xml", "buffer": b"pas un gpx"})
    page.wait_for_selector("#msg.err")

    assert page.evaluate("document.documentElement.scrollWidth") <= 380
    if CAPTURES:
        page.evaluate("ouvert=2;enEdition=1;rendre()")
        page.screenshot(path=f"{CAPTURES}/mobile.png", full_page=True)
        page.emulate_media(media="print")
        page.screenshot(path=f"{CAPTURES}/print.png", full_page=True)
    assert not erreurs, erreurs
    assert not any("1" == d for d in dialogues), dialogues
    nav.close()
print("OK")
