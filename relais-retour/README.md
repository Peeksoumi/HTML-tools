# relais-retour

Où rapporter un colis ? Une page qui **liste les liens vers la carte des points relais et lockers de chaque réseau**, sur le site
officiel de ce réseau : Mondial Relay, Relais Colis, Pickup / Chronopost, La Poste / Colissimo, UPS Access Point, DPD, Vinted Go.
Page autonome (aucune donnée ni bibliothèque externe, rien n'est envoyé avant un clic) : `index.html`, avec bouton « Télécharger la page ».

- **Liens** : un bouton par carte officielle, ouvert dans un nouvel onglet.
- **Affichage dans la page** : les liens marqués `"embed": true` (Relais Colis, Pickup, La Poste) s'ouvrent dans un cadre intégré (« Afficher ici »). Les autres sites
  (Mondial Relay, Chronopost, UPS, DPD, Vinted Go) envoient un en-tête anti-iframe et s'ouvrent dans un onglet.
- **📍 Ma position** : géolocalisation de l'appareil, convertie en code postal + ville par l'API Adresse (data.gouv.fr), puis mise dans le champ « lieu ».
- **Lieu pré-rempli (facultatif)** : une ville ou un code postal saisi est ajouté en paramètre d'URL pour Pickup (`pudo_keyword`) et La Poste (`qp`). Ces paramètres ne sont pas documentés par les réseaux : à vérifier en usage.
  Test réel du 24/11/2026 (navigateur réel) : `qp` (La Poste) géocode le lieu et affiche les résultats ; `pudo_keyword` (Pickup)
  remplit le champ de recherche ; Relais Colis, Chronopost, Vinted Go et Mondial Relay (testé à la main : `codePostal`/`ville`, `zipCode`/`city` sans effet) n'ont pas de lien direct ; DPD et UPS refusent les robots (non vérifiables).
- **Source unique des liens** : le bloc `<script type="application/json" id="liens">` de `index.html`. Pour ajouter ou corriger un lien,
  modifier ce bloc : la page le relit.

## Contrôle des liens
Aucun contrôle automatique (le contrôleur du serveur a été retiré le 07/12/2026) : un lien cassé se signale par une issue.

## Pourquoi des liens plutôt qu'une carte maison
Mondial Relay ne publie pas la liste de son réseau (son API répond à une recherche à la fois, avec identifiants client) et OpenStreetMap
n'en contient qu'une partie : une carte maison serait incomplète. Chaque réseau tient sa propre carte à jour.

## Tests
```
node relais-retour/tests/test_liens.js    # structure du bloc de liens, pré-remplissage du lieu, règles du dépôt
```
