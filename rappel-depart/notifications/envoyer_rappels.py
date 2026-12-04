#!/usr/bin/env python3
"""Lancé par GitHub Actions (toutes les 5 min environ) : envoie les rappels de départ arrivés à échéance.

Chaque abonné de /abonnements/rappel-depart porte son heure de notification (départ moins durée).
Un rappel envoyé, refusé définitivement (404/410) ou trop ancien est retiré de la liste.
Variables : VAPID_PRIVATE_KEY, ABO_JETON (secrets), ABO_URL, TEST=1 pour une notification d'essai à tous.
Les journaux sont publics : ne jamais y écrire d'adresse d'abonnement.
"""
import os, pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "bac-lola" / "notifications"))
from envoyer import envoi_webpush, lire_json  # noqa: E402  (même serveur, mêmes clés VAPID)

ABO_URL = os.environ.get("ABO_URL", "https://peeksoumi.com/abonnements/rappel-depart")
RETARD_MAX = 6 * 3600  # au-delà, le rappel n'a plus de sens : il est abandonné


def contenu(abo, maintenant):
    duree = abo["duree"]
    corps = f"Départ à {abo['depart']} : il reste {duree} min." if duree else "C'est l'heure de partir."
    retard = int(maintenant - abo["heure"]) // 60
    if retard >= 1:
        corps += f" (reçu avec {retard} min de retard)"
    return {"title": f"⏰ Départ à {abo['depart']}", "body": corps, "tag": "rappel-depart"}


def passer(jeton, maintenant=None, envoi=envoi_webpush, http=lire_json):
    maintenant = time.time() if maintenant is None else maintenant
    abonnes = http(ABO_URL + "/liste", jeton=jeton)
    dus = [a for a in abonnes if a["heure"] <= maintenant]
    envoyes = abandonnes = 0
    for a in dus:
        if maintenant - a["heure"] > RETARD_MAX:
            code = None
            abandonnes += 1
        else:
            code = envoi({"endpoint": a["endpoint"], "keys": a["keys"]}, contenu(a, maintenant))
            print(f"rappel dû depuis {int(maintenant - a['heure']) // 60} min : code {code}")
        if code is None or code in (404, 410) or 200 <= code < 300:
            envoyes += code is not None and 200 <= code < 300
            http(ABO_URL, "DELETE", {"endpoint": a["endpoint"]})
        # autre code : on garde le rappel, nouvel essai au prochain passage
    print(f"{len(abonnes)} rappel(s) en attente, {len(dus)} dû(s), {envoyes} envoyé(s), {abandonnes} abandonné(s)")


def essai(jeton, envoi=envoi_webpush, http=lire_json):
    abonnes = http(ABO_URL + "/liste", jeton=jeton)
    codes = [envoi({"endpoint": a["endpoint"], "keys": a["keys"]},
                   {"title": "⏰ Rappel de départ : essai", "body": "Les notifications fonctionnent.", "tag": "essai"})
             for a in abonnes]
    print(f"{len(abonnes)} abonné(s), codes : {sorted(set(codes))}")


if __name__ == "__main__":
    (essai if os.environ.get("TEST") == "1" else passer)(os.environ["ABO_JETON"])
