"""Garde en mémoire le compteur de docs/decompte/.

ntfy.sh oublie les messages au bout de 12 h. Toutes les 6 h, ce script relit le
journal du compteur et y republie une photo de l'état (qui a déjà coché), pour que
le décompte ne revienne jamais tout seul à 94.
"""
import json

import requests

SERVEUR = "https://ntfy.sh"
SUJET = "decompte974-hfphg66cxew0"  # le même nom que dans docs/decompte/index.html


def applique(s, m):
    if m.get("t") == "oui":
        s.add(str(m.get("id")))
    elif m.get("t") == "non":
        s.discard(str(m.get("id")))
    elif m.get("t") == "zero":
        s.clear()


def calcule(journal):
    """Même calcul que la page : renvoie l'ensemble des personnes qui ont coché."""
    s = set()
    ids = [m["_id"] for m in journal]
    for k, m in enumerate(journal):
        if m.get("t") == "etat" and isinstance(m.get("oui"), list):
            s = {str(x) for x in m["oui"]}
            j = ids.index(m.get("apres")) if m.get("apres") in ids else -1
            for x in journal[j + 1:k]:
                applique(s, x)
        else:
            applique(s, m)
    return s


def main():
    r = requests.get(f"{SERVEUR}/{SUJET}/json?poll=1&since=all", timeout=30)
    r.raise_for_status()
    journal = []
    for ligne in r.text.splitlines():
        try:
            d = json.loads(ligne)
            m = json.loads(d.get("message", ""))
        except (ValueError, TypeError):
            continue
        if d.get("event") == "message" and isinstance(m, dict):
            m["_id"] = d["id"]
            journal.append(m)
    if not journal:
        print("Journal vide : le compteur est à son maximum.")
        return
    oui = calcule(journal)
    if not oui:
        print("Personne n'a coché : rien à garder.")
        return
    etat = {"t": "etat", "oui": sorted(oui), "apres": journal[-1]["_id"]}
    requests.post(f"{SERVEUR}/{SUJET}", data=json.dumps(etat), timeout=30).raise_for_status()
    print(f"État republié : {len(oui)} personne(s) ont coché.")


if __name__ == "__main__":
    main()
