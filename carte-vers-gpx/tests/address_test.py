#!/usr/bin/env python3
"""Calage en 2 points puis « 📮 Adresse », services simulés (aucun accès réseau requis)."""
import asyncio, json, os, pathlib
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
url = (here.parent / "index.html").as_uri()
chrome = next((p for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(p)), None)
CORS = {"access-control-allow-origin": "*", "content-type": "application/json"}

async def point(pg, x, y, coord):
    await pg.click("#modeBar button[data-m=cp]"); await pg.mouse.click(x, y)
    await pg.fill("#cpCoord", coord); await pg.click("#cpOk")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=chrome, args=["--no-sandbox"]) if chrome else await p.chromium.launch()
        for ign_up in (True, False):
            pg = await b.new_page(); asked, errors = [], []
            pg.on("pageerror", lambda e: errors.append(str(e)))
            async def handler(route):
                u = route.request.url
                if u.startswith(("file", "blob", "data:")): return await route.continue_()
                asked.append(u)
                if "data.geopf.fr" in u and ign_up: return await route.fulfill(status=200, headers=CORS, body=json.dumps({"features": [{"properties": {"label": "1 Allée Test 74940 Annecy", "city": "Annecy", "postcode": "74940", "distance": 12}}]}))
                if "nominatim" in u and "reverse" in u: return await route.fulfill(status=200, headers=CORS, body=json.dumps({"display_name": "Rue de Secours, Annecy", "lat": "45.92", "lon": "6.14"}))
                await route.abort()
            await pg.route("**/*", handler)
            await pg.goto(url); await pg.set_input_files("#file", str(here / "examples/capture-mapbox.jpg"))
            await pg.wait_for_function("document.querySelector('#routeInfo').textContent.length>0", timeout=60000)
            await pg.click("#modeBar button[data-m=addr]"); await pg.mouse.click(450, 350)   # avant calage : en attente
            assert "Cale la carte" in await pg.inner_text("#addrList")
            await point(pg, 300, 250, "45.930, 6.130"); await point(pg, 600, 500, "45.910, 6.160")
            want = "Allée Test" if ign_up else "Rue de Secours"
            await pg.wait_for_function(f"document.querySelector('#addrList').textContent.includes('{want}')")
            async with pg.expect_download() as d: await pg.click("#dl")
            gpx = pathlib.Path(await (await d.value).path()).read_text(encoding="utf-8")
            assert want in gpx and "<wpt" in gpx, gpx[:300]
            assert not errors, errors
            print("•", "IGN" if ign_up else "IGN en panne → Nominatim", "OK :", (await pg.inner_text("#addrList")).split("\n")[:2])
            await pg.close()
        await b.close(); print("OK")
asyncio.run(main())
