# Lignes de train en France

Page autonome : dessertes directes SNCF (TGV, OUIGO, Intercités, nuit, TER, Lyria, ICE), recherche de gare à gare, schéma cliquable et zoomable, fond de carte IGN facultatif.

- Modifier `src/template.html`, puis `python3 lignes-train/build.py`.
- `src/dessertes.json` : extrait du GTFS SNCF (licence ODbL), produit par le serveur.
  Format : `{du, au, gares:[[nom,lat,lon]], dessertes:[[type, jours, [gares], [arrivées min], [départs min]]]}`.

Test : `python3 lignes-train/tests/smoke.py`
