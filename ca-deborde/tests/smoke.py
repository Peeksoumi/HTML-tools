#!/usr/bin/env python3
"""Page dans Chrome : règles du dépôt, partie seule au clavier et au doigt, puis partie à deux navigateurs avec le serveur local."""
import os, pathlib, subprocess, sys, time
from playwright.sync_api import sync_playwright
d = pathlib.Path(__file__).resolve().parent.parent; PORT, WEB = "18095", "18096"
CAP = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
html = (d / "index.html").read_text(encoding="utf-8")
for motif in ("HTML-tools/issues", 'rel="icon"', 'rel="manifest" href="manifest.json"', "install.js", 'class="depot-github"', 'download="ca-deborde.html"', 'id="fonctionnement"'):
    assert html.count(motif) >= 1, motif
srv = subprocess.Popen(["node", str(d / "server/server.js")], env={**os.environ, "PORT": PORT})
web = subprocess.Popen([sys.executable, "-m", "http.server", WEB, "--bind", "127.0.0.1", "-d", str(d.parent)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
URL = f"http://127.0.0.1:{WEB}/ca-deborde/"
def nouveau(b, tactile, serveur=True):
    c = b.new_context(viewport={"width": 390, "height": 800} if tactile else {"width": 1200, "height": 740}, has_touch=tactile, is_mobile=tactile, device_scale_factor=2 if tactile else 1)
    if serveur: c.add_init_script(f"try{{localStorage.setItem('ca-deborde.serveur','ws://127.0.0.1:{PORT}/ca-deborde/ws')}}catch(e){{}}")
    pg = c.new_page(); pg.erreurs = []; pg.on("pageerror", lambda e: pg.erreurs.append(str(e))); return pg
VERS = "([c,k]) => { const m = JEU.m, j = m.joueurs[JEU.moi], i = m.plan.map((x,i)=>x===c?i:-1).filter(i=>i>=0)[k||0]; return [i%11+.5-j.x, ((i/11)|0)+.5-j.y, i, j.vise]; }"
def marcher(pg, c, k=0):
    """Au clavier, sur l'axe horizontal puis vertical, jusqu'à viser la case voulue."""
    for axe, (neg, pos) in ((0, ("ArrowLeft", "ArrowRight")), (1, ("ArrowUp", "ArrowDown"))):
        for _ in range(40):
            v = pg.evaluate(VERS, [c, k]);
            if v[2] == v[3] and axe: return True
            if abs(v[axe]) < 0.25 and not axe: break
            t = pos if v[axe] > 0 else neg; pg.keyboard.down(t); pg.wait_for_timeout(max(20, min(160, int(abs(v[axe]) * 180)))); pg.keyboard.up(t)
    v = pg.evaluate(VERS, [c, k]); assert v[2] == v[3], (c, v); return True
try:
    time.sleep(0.8)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
        # Seul, au clavier : prendre, couper
        pg = nouveau(b, False); pg.goto(URL); pg.click("#b-solo"); pg.click("#liste .cuisine >> nth=0"); pg.wait_for_timeout(300)
        assert pg.evaluate("[...document.querySelectorAll('.bouton-installer')].length") == 1
        marcher(pg, "a"); pg.keyboard.press("Space"); pg.wait_for_timeout(60); assert pg.evaluate("JEU.m.joueurs[0].main") == "i:mache:0"
        marcher(pg, "D", 2); pg.keyboard.press("Space"); pg.wait_for_timeout(60); assert pg.evaluate("JEU.m.joueurs[0].main") is None
        pg.keyboard.down("e"); pg.wait_for_timeout(2300); pg.keyboard.up("e"); assert pg.evaluate("JEU.m.obj.filter(Boolean)[0]") == "i:mache:1"
        pg.keyboard.press("Escape"); t = pg.evaluate("JEU.m.t"); pg.wait_for_timeout(300); assert pg.evaluate("JEU.m.t") == t; pg.click("#p-aide"); pg.click("#aide .retour"); pg.click("#p-reprendre"); pg.wait_for_timeout(200); assert pg.evaluate("JEU.m.t") > t
        pg.evaluate("JEU.m.t = JEU.m.duree - .05; JEU.m.ecus = 120"); pg.wait_for_selector("#fin:not([hidden])"); assert pg.locator("#f-lanternes .allume").count() == 2
        if CAP: pg.screenshot(path=CAP / "fin.png")
        pg.click("#f-suivant"); pg.wait_for_timeout(200); assert pg.evaluate("JEU.m.niveau") == 1 and not pg.erreurs, pg.erreurs; print("ok seul au clavier")
        # Au doigt : manette et boutons
        tel = nouveau(b, True); tel.goto(URL); tel.tap("#b-solo"); tel.tap("#liste .cuisine >> nth=0"); tel.wait_for_timeout(300); cdp = tel.context.new_cdp_session(tel); x0 = tel.evaluate("JEU.m.joueurs[0].x")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 90, "y": 690, "id": 1}]}); cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 150, "y": 690, "id": 1}]}); tel.wait_for_timeout(500)
        assert tel.evaluate("JEU.m.joueurs[0].x") > x0 + 1; bb = tel.locator("#t-agir").bounding_box(); deux = [{"x": 150, "y": 690, "id": 1}, {"x": bb["x"] + 40, "y": bb["y"] + 40, "id": 2}]
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": deux}); tel.wait_for_timeout(80); assert tel.evaluate("CMD.b && CMD.x > .5"), "deux doigts"; cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); tel.wait_for_timeout(80); assert tel.evaluate("!CMD.b && CMD.x === 0")
        if CAP: tel.screenshot(path=CAP / "tel-jeu.png")
        assert not tel.erreurs, tel.erreurs; print("ok au doigt")
        # À deux : salon, lien d'invitation, partie, déplacement vu par l'autre, fin et retour au salon
        a, c = nouveau(b, False), nouveau(b, True); a.goto(URL); a.click("#b-ligne"); a.fill("#nom", "Ana"); a.dispatch_event("#nom", "change"); a.click("#creer"); a.wait_for_selector("#salon:not([hidden])"); code = a.inner_text("#s-code")
        c.goto(URL + "#" + code); c.wait_for_selector("#salon:not([hidden])"); a.wait_for_function("RES.salon.joueurs.length === 2"); assert not c.is_visible("#s-lancer")
        if CAP: a.screenshot(path=CAP / "salon-ordi.png"); c.screenshot(path=CAP / "salon-tel.png")
        a.click("#s-cuisines .cuisine >> nth=1"); a.click("#s-lancer"); c.wait_for_function("JEU.mode === 'ligne'"); a.wait_for_timeout(500)
        x0 = a.evaluate("JEU.m.joueurs[0].x"); a.keyboard.down("ArrowLeft"); a.wait_for_timeout(250); a.keyboard.up("ArrowLeft"); a.wait_for_timeout(450); xa, xs, xc = a.evaluate("JEU.m.joueurs[0].x"), a.evaluate("JEU.m.joueurs[0].sx"), c.evaluate("JEU.m.joueurs[0].x")
        assert xa < x0 - 0.5 and abs(xa - xs) < 0.15 and abs(xc - xs) < 0.05, (x0, xa, xs, xc)
        marcher(a, "a"); a.keyboard.press("Space"); c.wait_for_function("JEU.m.joueurs[0].main === 'i:mache:0'"); a.wait_for_timeout(1200)
        if CAP: a.screenshot(path=CAP / "ligne-ordi.png"); c.screenshot(path=CAP / "ligne-tel.png")
        c.reload(); c.click("#b-ligne"); c.wait_for_function("JEU.mode === 'ligne' && JEU.m.joueurs[0].main === 'i:mache:0'"); print("ok à deux, reprise après rechargement")
        a.click("#b-pause"); a.click("#p-quitter"); a.wait_for_selector("#ligne:not([hidden])"); assert not a.erreurs and not c.erreurs, (a.erreurs, c.erreurs)
        h = nouveau(b, False, False); h.goto(URL); h.click("#b-ligne"); h.wait_for_function("document.getElementById('res-etat').textContent.includes('indisponible')", timeout=15000); assert h.is_disabled("#creer"); print("ok site sans serveur de jeu"); b.close()
finally:
    srv.kill(); web.kill()
