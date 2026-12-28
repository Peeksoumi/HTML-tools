#!/usr/bin/env python3
"""Génère index.html (autonome, hors ligne) à partir de src/ et des bibliothèques de ../fusion-pdf/vendor. Usage : python3 build.py"""
import base64, pathlib

ici = pathlib.Path(__file__).resolve().parent
vendor = ici.parent / "fusion-pdf/vendor"
page = (ici / "src/template.html").read_text(encoding="utf-8")
for repere, fichier in {"CORE": ici / "src/core.js", "APP": ici / "src/app.js", "PDF_LIB": vendor / "pdf-lib.min.js",
                        "PDFJS": vendor / "pdf.min.mjs", "WORKER": vendor / "pdf.worker.min.mjs",
                        "OPENJPEG": vendor / "openjpeg.wasm", "JBIG2": vendor / "jbig2.wasm"}.items():
    brut = fichier.read_bytes()
    code = base64.b64encode(brut).decode() if fichier.suffix == ".wasm" else brut.decode("utf-8")
    if repere == "WORKER":
        # Chrome refuse un worker « module » créé depuis une page file:// : on en fait un worker classique
        fin = "export{WorkerMessageHandler};"
        assert code.rstrip().endswith(fin)
        code = code.rstrip().removesuffix(fin).replace("import.meta.url", "self.location.href")
    assert "</script" not in code.lower() and "<!--" not in code, fichier
    marque = f"/*@@{repere}@@*/"
    assert page.count(marque) == 1, marque
    page = page.replace(marque, code)
(ici / "index.html").write_text(page, encoding="utf-8")
print("index.html :", len(page) // 1024, "Ko")
