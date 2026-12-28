# Éditeur PDF

Outil 100 % navigateur (un seul `index.html`, hors ligne) : occulter les adresses d'un PDF, corriger ou ajouter du texte, surligner, signer,
insérer une image, réordonner, tourner ou supprimer des pages.

- `src/core.js` : détection (adresses postales françaises, e-mails, téléphones, mots libres). `src/app.js` : éditeur et export. `src/template.html` : page.
- Bibliothèques : celles de `../fusion-pdf/vendor/` (pdf-lib 1.17.1, pdf.js 6.2.108), intégrées par `python3 build.py` (ne pas éditer `index.html` à la main).
- Une CSP interdit les connexions réseau des scripts.
- Export : une page avec une zone occultée ou une correction devient une image (200 ppp), le texte caché est donc réellement absent du fichier.
  Les autres pages sont recopiées ; les pages occultées ou supprimées sont vidées avant la copie, car un lien interne ou des ressources partagées pourraient les embarquer.
- Tests : `node tests/test_core.js` et `python3 tests/smoke.py` (Playwright, pypdf, reportlab, Pillow), exécutés aussi par GitHub Actions.
