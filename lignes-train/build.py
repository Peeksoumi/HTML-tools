#!/usr/bin/env python3
"""Génère index.html à partir de src/template.html et src/dessertes.json.

dessertes.json est produit par le serveur à partir du GTFS SNCF (ODbL).
"""
import json, pathlib

ICI = pathlib.Path(__file__).resolve().parent
d = json.loads((ICI / "src/dessertes.json").read_text(encoding="utf-8"))
page = (ICI / "src/template.html").read_text(encoding="utf-8")
for cle in ("du", "au"):
    page = page.replace(f"__{cle.upper()}__", f"{d[cle][6:]}/{d[cle][4:6]}/{d[cle][:4]}")
page = page.replace("__D__", json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))
(ICI / "index.html").write_text(page, encoding="utf-8")
