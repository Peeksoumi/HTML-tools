#!/usr/bin/env python3
"""Assemble src/style.css + src/body.html + src/js/*.js en un seul fichier autonome index.html."""
import pathlib
d = pathlib.Path(__file__).parent
src = d / "src"
css = (src / "style.css").read_text(encoding="utf-8")
body = (src / "body.html").read_text(encoding="utf-8")
js = "\n".join(p.read_text(encoding="utf-8") for p in sorted((src / "js").glob("*.js")))
assert "</script" not in js.lower(), "balise </script> interdite dans le code"
html = f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="theme-color" content="#12424f">
<meta name="description" content="Ça déborde ! : jeu de cuisine coopératif sur la Loire, seul ou à plusieurs, dans le navigateur.">
<title>Ça déborde !</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='22' fill='%23c2410c'/%3E%3Ctext x='50' y='70' font-size='60' text-anchor='middle'%3E🍲%3C/text%3E%3C/svg%3E">
<link rel="manifest" href="manifest.json">
<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('../sw.js').catch(function(){{}});</script>
<script src="../install.js" defer></script>
<style>
{css}
</style>
</head>
<body>
{body}
<script>
{js}
</script>
</body>
</html>
"""
(d / "index.html").write_text(html, encoding="utf-8")
print("index.html :", len(html.encode()), "octets")
