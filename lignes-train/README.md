# Lignes de train en France

Page autonome (`index.html`) : liaisons TGV, OUIGO, Intercités, nuit, TER et internationales, avec filtres, schéma cliquable et zoomable, et liens vers les sources.

Les données sont dans `index.html` : `G` (villes, latitude/longitude) et `L` (une liaison par ligne : types `t`, villes `a`/`b`, durée `m` en minutes, passage `v`, région ou opérateur `r`, source `s`).
Sans source (`s` = null), la durée est affichée « ≈ » : c'est une estimation non vérifiée.

Test : `python3 lignes-train/tests/smoke.py`
