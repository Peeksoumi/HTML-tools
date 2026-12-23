#!/usr/bin/env python3
"""Captures d'écran des cuisines en cours de partie (téléphone portrait, paysage, ordinateur). Usage : captures.py <dossier>"""
import pathlib, sys
from playwright.sync_api import sync_playwright
d = pathlib.Path(__file__).resolve().parent.parent; out = pathlib.Path(sys.argv[1]); out.mkdir(exist_ok=True)
FORMATS = {"tel": (390, 800, True), "paysage": (800, 370, True), "ordi": (1280, 760, False)}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for f, (w, h, t) in FORMATS.items():
        c = b.new_context(viewport={"width": w, "height": h}, has_touch=t, is_mobile=t, device_scale_factor=2 if t else 1); pg = c.new_page()
        err = []; pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: err.append(m.text) if m.type == "error" and "ERR_" not in m.text else None)
        pg.goto((d / "index.html").as_uri()); pg.wait_for_timeout(400); pg.screenshot(path=out / f"{f}-menu.png")
        if f == "tel": pg.click("#b-solo"); pg.wait_for_timeout(200); pg.screenshot(path=out / f"{f}-cuisines.png")
        for n in range(5):
            pg.evaluate("""n => { jouerSolo(n); const m = JEU.m; for (let i = 0; i < 60 * 26; i++) etape(m, 1/60); m.ev.length = 0;
              const pl = (i, o) => { m.obj[i] = o; }; const lib = m.plan.map((c, i) => c === '=' && i > 11 && i < 77 ? i : -1).filter(i => i >= 0);
              if (lib[0]) pl(lib[0], 'b:mache'); const D = m.plan.indexOf('D'); pl(D, 'i:' + (n === 2 ? 'champi' : 'radis') + ':0'); m.prog[D] = 0.5;
              const f = Object.keys(m.feux); if (f[0]) Object.assign(m.feux[f[0]], { k: { M: 'moules', B: 'sarrasin', P: 'oeuf' }[m.plan[f[0]]], t: 3, e: 0 }); if (f[1]) Object.assign(m.feux[f[1]], { k: { M: 'moules', B: 'sarrasin', P: 'oeuf' }[m.plan[f[1]]], t: 2, e: 1 });
              if (f[2] && n > 1) { m.feux[f[2]].e = 2; m.feux[f[2]].k = null; for (let k = 0; k < 4; k++) mousser(m, +f[2]); m.ev.length = 0; } m.bac[0] = 'i:herbes:1';
              m.joueurs[0].main = 'b:' + PLATS[m.lv.plats[1]].i.join(); }""", n)
            pg.wait_for_timeout(1900 if n else 500); pg.screenshot(path=out / f"{f}-{n}.png")
        print(f, "erreurs :", err)
        c.close()
    b.close()
