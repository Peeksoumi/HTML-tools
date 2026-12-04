# Rappel de départ (essai de notifications)

On saisit un **départ souhaité** et une **durée** ; l'heure de notification est le départ moins la durée
(départ pris aujourd'hui, ou demain s'il est déjà passé). Deux options, à comparer :

1. **Vibration de la page** : tant que la page est ouverte, elle vérifie l'heure chaque seconde ; une fois l'heure de
   notification dépassée, elle vibre (`navigator.vibrate`, Android seulement) et affiche un écran d'alerte.
2. **Notification via l'appli** : la page s'abonne en Web Push (service worker `push-sw.js`, portée `alertes/`) et
   envoie au serveur peeksoumi.com l'abonnement **et l'horaire**. Le workflow `.github/workflows/rappel-depart.yml`
   (toutes les 5 min) lit la liste, envoie les rappels échus (`notifications/envoyer_rappels.py`) puis les retire.

## Mise en service
Réutilise le serveur d'abonnements et les secrets du bac Lola (voir `bac-lola/notifications/README.md`) :
`serveur_abonnements.py` sert aussi `/abonnements/rappel-depart` (fichier `rappel-depart.json` à côté de la liste du
bac). Sur le serveur, après mise à jour du dépôt : `systemctl restart abonnements-bac-lola`. Rien à changer dans nginx
(`location /abonnements/`) ni dans les secrets GitHub.

Essai : s'abonner sur la page, puis *Actions → Rappel de départ → Run workflow* en cochant l'essai.

## Limites
- GitHub peut retarder (souvent 5 à 20 min) ou sauter une exécution planifiée : le retard est indiqué dans la notification.
- Un rappel par appareil ; abandonné s'il a plus de 6 h de retard.

Test : `python3 notifications/test_rappels.py`.
