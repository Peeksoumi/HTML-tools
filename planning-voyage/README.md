# planning-voyage

Itinéraires existants par sport (affichés sur la carte, exportables en GPX) et planning jour par jour : étapes, heures de passage, distance et dénivelé, carte. Import GPX (un ou plusieurs tracés), impression / PDF, sauvegarde JSON.

- Page autonome ; voyages gardés dans le navigateur (`localStorage`, clé `planning-voyage`).
- Itinéraires : Waymarked Trails (OpenStreetMap) et Camptocamp ; altitudes manquantes par le service altimétrique IGN.
- Connexion requise seulement pour les itinéraires, la carte (Leaflet via unpkg ; Plan IGN, OpenTopoMap, OpenStreetMap), les pentes et la recherche de lieu (Nominatim).
- Temps de parcours : vitesses selon l'activité (randonnée : 4 km/h, 300 m/h en montée, 500 m/h en descente) ; la plus longue des deux durées plus la moitié de l'autre, modulé par l'allure.
- Pentes : inclinaison et orientation calculées dans la page (altitudes IGN via `wms-r`, limitées aux départements français car fictives au-delà de la frontière ; hors de France, Terrain Tiles sur AWS), filtrables ensemble, à partir du zoom 12.
- Test : `python3 planning-voyage/test_page.py` (playwright + Chromium, services externes simulés).

Camptocamp refuse les appels d’un site qu’il n’a pas autorisé : tant qu’une exception CORS n’est pas accordée (issue sur c2corg/v6_api), la page l’indique et renvoie vers camptocamp.org.
