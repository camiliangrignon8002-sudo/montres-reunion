"""Garde en vie le compteur de docs/decompte/.

Le compteur est hébergé sur Abacus (abacus.jasoncameron.dev), gratuit et sans compte.
Une fois par semaine, ce script le relit pour qu'il ne soit jamais considéré comme
abandonné, et affiche l'état dans le journal de GitHub Actions.
"""
import requests

API = "https://abacus.jasoncameron.dev"
NS = "decompte974-hfphg66cxew0"  # le même nom que dans docs/decompte/index.html
TOTAL = 94


def main():
    oui = requests.get(f"{API}/get/{NS}/oui", timeout=30)
    manche = requests.get(f"{API}/get/{NS}/manche", timeout=30)
    oui.raise_for_status()
    manche.raise_for_status()
    fait = oui.json()["value"]
    print(f"Manche {manche.json()['value']} : {fait} ont appuyé, il en reste {max(0, TOTAL - fait)} sur {TOTAL}.")


if __name__ == "__main__":
    main()
