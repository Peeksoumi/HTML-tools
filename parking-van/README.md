# parking-van

Trouve les lieux où garer un van (aires de camping-car, parkings, campings) selon sa hauteur et sa longueur, ouvre les sites utiles au bon endroit
et analyse un lieu précis. Page autonome, sans serveur ; distincte de `parking_gratuit`, qui vise les places gratuites en ville.

## Liste
Une requête Overpass : `tourism=caravan_site|camp_site` et parkings marqués `motorhome` dans le rayon choisi, parkings ordinaires de surface dans 3 km au plus.
Un lieu est « inadapté » (masqué par défaut) si `maxheight`, `maxlength`, `motorhome=no`, `overnight=no`, `maxstay` < 10 h ou l'accès l'exclut.

## Analyse d'un point
Depuis la liste, un appui sur la carte, une position GPS ou un lien Google Maps / OpenStreetMap / park4night qui contient la position. Adresse directe : `parking-van/#45.89920,6.12940`.

| Critère | Source |
|---|---|
| Accès, nuit, calme, services | OpenStreetMap (Overpass) |
| Zones réglementées | France : API Carto IGN (servitudes AC1, AC2, AC4, AS1, PM1 et cœurs de parcs nationaux), trait de côte OSM. Suisse : couches fédérales de geo.admin.ch (Parc national, districts francs, zones de tranquillité, réserves, marais, zones alluviales) |
| Terrain | altimétrie IGN (France) ou swisstopo (Suisse, au décimètre) : plan ajusté sur 9 points (carré de 12 m) ; ≤ 2 % plat, ≤ 5 % cales, au-delà trop penché |
| Météo | Open-Meteo, prochaine nuit de 20 h à 8 h |

### Pays
`situer()` reconnaît la Suisse (commune de geo.admin.ch, interrogée seulement dans le cadre 45,8–47,9° N, 5,9–10,6° E), sinon la France (geo.api.gouv.fr).
En Suisse, OpenStreetMap est lu d'abord sur `overpass.osm.ch` (Suisse et abords), et les règles, liens et sites utiles changent. Ailleurs : ni pente ni zones réglementées.

Une source muette donne « ❔ », jamais « ✅ ». Aucun site d'avis n'est interrogé : la page ne fait qu'ouvrir leurs liens.

Test (réseau simulé, nécessite Playwright et Chromium) : `python3 test_page.py`
