#!/usr/bin/env python3
"""Test de bout en bout (Chrome headless, hors ligne) : détecte, occulte, édite, exporte, puis cherche les textes cachés
dans tous les objets du PDF produit. Usage : python3 tests/smoke.py"""
import io, os, pathlib, sys
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader, PdfWriter
from pypdf.annotations import Link
from pypdf.generic import Fit
from reportlab.pdfgen import canvas
from PIL import Image

ici = pathlib.Path(__file__).resolve().parent
captures = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None

def source():
    """Page 1 : adresse. Page 2 : sans adresse, avec un lien vers la page 1. Page 3 : tournée. Page 4 : scan. Ressources partagées."""
    f = io.BytesIO(); c = canvas.Canvas(f, pagesize=(595, 842)); c.setTitle("SECRET-TITRE"); c.setAuthor("12 rue des Lilas")
    for i, ligne in enumerate(["Jean Dupont", "12 rue des Lilas", "44190 Clisson", "", "Objet : bail SECRETUN", "jean@exemple.fr"]):
        c.drawString(300, 700 - 14 * i, ligne)
    c.showPage()
    c.drawString(60, 700, "Page deux conservee"); c.drawString(60, 600, "Un autre paragraphe"); c.showPage()
    c.drawString(60, 700, "Page tournee"); c.drawString(60, 650, "3 avenue Foch, 75116 Paris"); c.showPage()
    c.drawInlineImage(Image.new("RGB", (300, 300), (200, 220, 240)), 100, 300); c.showPage(); c.save()
    w = PdfWriter(clone_from=PdfReader(io.BytesIO(f.getvalue())))
    w.pages[2].rotate(90)
    w.add_annotation(1, Link(rect=(50, 690, 200, 720), target_page_index=0, fit=Fit.fit()))
    # Forme de la page 1 listée aussi dans les ressources de la page 2, sans y être dessinée
    from pypdf.generic import DictionaryObject, NameObject, StreamObject, ArrayObject, FloatObject
    s = StreamObject(); s.set_data(b"SECRETPARTAGE"); s.update({NameObject("/Type"): NameObject("/XObject"), NameObject("/Subtype"): NameObject("/Form"), NameObject("/BBox"): ArrayObject(FloatObject(n) for n in (0, 0, 9, 9))})
    ref = w._add_object(s); w.pages[1]["/Resources"][NameObject("/XObject")] = DictionaryObject({NameObject("/Fx"): ref})
    o = io.BytesIO(); w.write(o); return o.getvalue()

def contenu(octets):
    r = PdfReader(io.BytesIO(octets)); brut = []
    for n in range(1, len(r.xref_objStm) + sum(len(v) for v in r.xref.values()) + 2):
        try: o = r.get_object(n)
        except Exception: continue
        if o is None: continue
        brut.append(repr(o))
        if hasattr(o, "get_data"):
            try: brut.append(o.get_data().decode("latin-1"))
            except Exception: pass
    return r, "\n".join(brut)

chrome = next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium") if os.path.exists(p)), None)
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=chrome, args=["--no-sandbox"])
    for taille, tactile in (((1280, 900), False), ((390, 800), True)):
        ctx = nav.new_context(viewport={"width": taille[0], "height": taille[1]}, has_touch=tactile, is_mobile=tactile, accept_downloads=True)
        ctx.set_offline(True)
        pg = ctx.new_page(); erreurs, reseau = [], []
        pg.on("pageerror", lambda e: erreurs.append(str(e)))
        pg.on("console", lambda m: erreurs.append(m.text) if m.type == "error" and "manifest" not in m.text and "install.js" not in m.text and "ERR_" not in m.text else None)
        pg.on("request", lambda r: reseau.append(r.url) if r.url.startswith("http") else None)
        pg.goto((ici.parent / "index.html").as_uri())
        expect(pg.locator("#bilan")).to_contain_text("4 éléments occultés", timeout=60000)
        pg.wait_for_timeout(500)
        if captures: pg.screenshot(path=str(captures / f"exemple-{taille[0]}.png"), full_page=tactile)
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), "débordement horizontal"
        pg.set_input_files("#fichier", {"name": "bail.pdf", "mimeType": "application/pdf", "buffer": source()})
        expect(pg.locator(".page")).to_have_count(4, timeout=30000)
        pg.click("#occulter"); expect(pg.locator("#bilan")).to_contain_text("3 éléments occultés", timeout=30000)
        expect(pg.locator("#bilan")).to_contain_text("scan")
        # Annuler / rétablir
        pg.click("#annuler"); expect(pg.locator("#liste li")).to_have_count(0); pg.click("#retablir"); expect(pg.locator("#liste li")).to_have_count(3)
        # Ajout de texte et surlignage sur la page 2, qui reste vectorielle
        cal = pg.locator(".page").nth(1).locator(".calque"); cal.scroll_into_view_if_needed(); pg.wait_for_timeout(300)
        pg.click('[data-o=texte]'); cal.click(position={"x": 100, "y": 200}); pg.fill("#p-texte", "Ajout é œ €"); pg.click("#p-ok")
        # Zone à la main sur le scan
        pg.click('[data-o=occ]'); cal = pg.locator(".page").nth(3).locator(".calque"); cal.scroll_into_view_if_needed(); pg.wait_for_timeout(300)
        b = cal.bounding_box(); x, y = b["x"] + 80, max(b["y"], 200) + 40
        pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 60, y + 50, steps=4); pg.mouse.up()
        expect(pg.locator("#liste li")).to_have_count(4); pg.click('[data-o=main]')
        pg.locator(".page").nth(1).locator("[data-a=tourner]").click()
        pg.wait_for_timeout(600)
        if captures: pg.locator(".page").nth(0).scroll_into_view_if_needed(); pg.wait_for_timeout(500); pg.screenshot(path=str(captures / f"bail-{taille[0]}.png"))
        pg.click("#exporter")
        with pg.expect_download(timeout=120000) as dl: pg.click("#lancer")
        expect(pg.locator("#etat")).to_contain_text("Contrôle réussi"); assert dl.value.suggested_filename == "bail-occulte.pdf"
        octets = pathlib.Path(dl.value.path()).read_bytes()
        if captures: (captures / f"sortie-{taille[0]}.pdf").write_bytes(octets)
        r, brut = contenu(octets)
        textes = [p.extract_text().strip() for p in r.pages]
        assert len(textes) == 4 and "Page deux conservee" in textes[1] and textes[0] == textes[2] == textes[3] == "", textes
        assert r.pages[1].rotation == 90 and [round(v) for v in r.pages[2].mediabox[2:]] == [842, 595]
        for s in ("Lilas", "Clisson", "SECRET", "exemple.fr", "Foch"): assert s not in brut and s.encode() not in octets, "fuite : " + s
        assert not erreurs, erreurs
        assert not reseau, reseau
        ctx.close()
    nav.close()
print("OK")
