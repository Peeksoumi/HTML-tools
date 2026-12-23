# Ça déborde !

Jeu de cuisine coopératif original, 1 à 4 joueurs, 100 % navigateur (un seul `index.html`, aucune dépendance).
Quatre cocottes en fonte tiennent une guinguette sur la Loire et servent des oiseaux venus en barque.

- Prendre un ingrédient, le couper, le cuire (marmite, billig, plancha), le dresser dans un bol, le donner à la bonne barque.
- Cuisson oubliée 10 s : le poste déborde et la mousse gagne le sol ; l'arrêter puis éponger.
- Marée : la cale s'inonde à heures fixes (lenteur, courant, comptoirs bas emportés, mousse lavée).
- Bac : il porte les objets d'une rive à l'autre ; une passerelle s'ouvre si une rive est vide.
- Cinq cuisines, une à trois lanternes selon les écus ; objectifs, rythme et patience adaptés au nombre de joueurs.
- En ligne : salon à code de 4 lettres ou lien `…/ca-deborde/#CODE` ; reprise après coupure ou rechargement.
- Commandes : manette au doigt et deux boutons ; flèches ou ZQSD, Espace, E ou Maj, Échap.

## Sources et construction

`index.html` est généré : modifier `src/`, puis lancer `python3 build.py`.

- `src/js/00-moteur.js` : règles, plans des cuisines, recettes, sans DOM ; partagé avec le serveur. Augmenter `VERSION_JEU` si les règles ou l'état transmis changent.
- `src/js/01-dessin.js`, `02-scene.js` : dessins et rendu ; `03-son.js` : sons et valse générés ; `04-jeu.js` : boucle et commandes ; `05-reseau.js` : jeu en ligne ; `06-ecrans.js` : menus.

## Serveur de jeu

`server/server.js` (Node.js seul) : 30 pas par seconde, état envoyé 15 fois par seconde, gestes vérifiés côté serveur.
WebSocket `/ca-deborde/ws`, état `GET /ca-deborde/api/status`, écoute sur `127.0.0.1:8094` derrière nginx (service `ca-deborde`).
Il se relance seul quand son code change et qu'aucune partie n'est en cours.
En local : `node server/server.js`, puis `localStorage.setItem('ca-deborde.serveur', 'ws://127.0.0.1:8094/ca-deborde/ws')`.

## Tests

- `node tests/moteur_test.js` : règles, et parties jouées par des robots dans chaque cuisine.
- `node server/test_server.js` : salon, partie à trois, entrées invalides, coupure et reprise.
- `python3 tests/smoke.py` : Chrome, seul au clavier, au doigt, puis à deux navigateurs.
- `python3 tests/captures.py <dossier>` : captures des cuisines (téléphone, paysage, ordinateur).
