#!/usr/bin/env python3
"""python3 test_rappels.py : liste « rappel-depart » du serveur d'abonnements (réel, local) et logique d'envoi."""
import json, pathlib, sys, tempfile, threading, time, urllib.error, urllib.request

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parents[1] / "bac-lola" / "notifications"))
sys.path.insert(0, str(ICI))
import envoyer_rappels as er, serveur_abonnements as srv  # noqa: E402

JETON = "j" * 32
d = pathlib.Path(tempfile.mkdtemp())
s = srv.creer_serveur(0, d / "abo.json", "CLEPUBLIQUE", JETON)
threading.Thread(target=s.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{s.server_port}{srv.BASE_RAPPEL}"


def appel(url, methode="GET", corps=None, **entetes):
    req = urllib.request.Request(url, method=methode, headers=entetes,
                                 data=None if corps is None else json.dumps(corps).encode())
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""


maintenant = int(time.time())
CLES = {"p256dh": "A" * 87, "auth": "B" * 22}
post = lambda fin, **r: appel(base, "POST", {"endpoint": "https://fcm.googleapis.com/fcm/send/" + fin, "keys": CLES,
                                             **{"heure": maintenant, "depart": "08:30", "duree": 15, **r}})[0]
liste = lambda: json.loads(appel(base + "/liste", Authorization="Bearer " + JETON)[1])

assert json.loads(appel(base + "/cle")[1]) == {"cle": "CLEPUBLIQUE"}
assert post("a", heure=maintenant - 60) == 201
assert post("b", heure=maintenant + 3600) == 201
assert post("c", heure=maintenant - 5 * 3600 - 3600 * 2) == 201  # 7 h de retard : abandonné
for mauvais in [dict(heure="12"), dict(heure=maintenant + 5 * 86400), dict(depart="8:30"), dict(depart="24:00"),
                dict(duree=-1), dict(duree=2000), dict(duree=1.5)]:
    assert post("x", **mauvais) == 400, mauvais
assert appel(base, "POST", {"endpoint": "https://fcm.googleapis.com/x", "keys": CLES})[0] == 400  # sans horaire
assert post("a", heure=maintenant - 120) == 201 and len(liste()) == 3  # même appareil : rappel remplacé
assert appel(base + "/liste")[0] == 401
# La liste du bac Lola reste séparée
assert appel(f"http://127.0.0.1:{s.server_port}{srv.BASE}/liste", Authorization="Bearer " + JETON)[1] == b"[]"

er.ABO_URL = base
envois, codes = [], {}


def http(url, methode="GET", corps=None, jeton=None):
    st, data = appel(url, methode, corps, **({"Authorization": "Bearer " + jeton} if jeton else {}))
    assert st in (200, 204), st
    return json.loads(data) if data else None


def faux_envoi(a, contenu):
    assert set(a) == {"endpoint", "keys"}
    envois.append((a["endpoint"][-1], contenu))
    return codes.get(a["endpoint"][-1], 201)


codes = {"a": 500}
er.passer(JETON, maintenant, faux_envoi, http)
assert [e[0] for e in envois] == ["a"] and len(liste()) == 2  # « c » abandonné, « a » gardé (erreur 500)
codes = {}
er.passer(JETON, maintenant, faux_envoi, http)
assert envois[-1] == ("a", {"title": "⏰ Départ à 08:30", "body": "Départ à 08:30 : il reste 15 min. (reçu avec 2 min de retard)",
                            "tag": "rappel-depart"}), envois[-1]
assert [a["endpoint"][-1] for a in liste()] == ["b"]
er.passer(JETON, maintenant, faux_envoi, http)
assert len(envois) == 2  # « b » pas encore dû
codes = {"b": 410}
er.passer(JETON, maintenant + 3600, faux_envoi, http)
assert len(envois) == 3 and liste() == []
assert er.contenu({"depart": "07:00", "duree": 0, "heure": 100}, 100)["body"] == "C'est l'heure de partir."
s.shutdown()
print("Tous les tests passent")
