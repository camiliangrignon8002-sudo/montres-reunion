#!/usr/bin/env python3
"""Monalex : « vitrine » des collections.
Pour chaque collection, choisit parmi les photos des boutiques une vraie photo studio sur fond blanc uni
(vue de face de préférence), détoure la montre et l'enregistre dans docs/monalex/img/vitrine/.
Le site affiche ces images sur les vignettes et les pages de collection (vitrine.json)."""
import io, json, re, sys, unicodedata
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
try:
    from curl_cffi import requests
    KW = {"impersonate": "chrome"}
except ImportError:
    import requests
    KW = {}

ICI = Path(__file__).parent
SITE = ICI / "docs" / "monalex"
SORTIE = SITE / "img" / "vitrine"
UA = "Mozilla/5.0 (compatible; MonalexBot/1.0; +https://camiliangrignon8002-sudo.github.io/montres-reunion/monalex/)"
MAX_ESSAIS = 40

def slug(c):
    return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", c).encode("ascii", "ignore").decode().lower()).strip("-")

def telecharger(url):
    url = re.sub(r"([?&])width=\d+", r"\1width=1400", url) if "width=" in url else url + ("&" if "?" in url else "?") + "width=1400" if "cdn.shopify.com" in url else url
    r = requests.get(url, timeout=30, headers={"User-Agent": UA}, **KW)
    r.raise_for_status()
    return Image.open(io.BytesIO(r.content)).convert("RGB")

def fond_blanc(im):
    """Note de 0 à 1 : bords clairs, gris neutre, uniformes (photo studio), et un sujet assez grand au centre."""
    a = np.asarray(im.resize((300, int(300 * im.height / im.width)))).astype(np.float32)
    h, w, _ = a.shape; b = max(3, w // 25)
    bord = np.concatenate([a[:, :b].reshape(-1, 3), a[:, -b:].reshape(-1, 3)])   # côtés gauche et droit (le bracelet touche souvent le haut et le bas)
    L = bord.mean(1); sat = bord.max(1) - bord.min(1)
    if L.mean() < 200 or sat.mean() > 18 or L.std() > 18:
        return 0.0
    # premier plan = pixels nettement différents du fond
    fond = bord.mean(0); fg = np.abs(a - fond).max(2) > 38
    ys, xs = np.where(fg)
    if len(xs) < 200: return 0.0
    hb, wb = ys.max() - ys.min() + 1, xs.max() - xs.min() + 1
    if not (1.15 <= hb / wb <= 2.05): return 0.0          # silhouette d'une montre de face (bracelet vertical), pas un écrin
    px = a[fg]; vert = ((px[:, 1] > px[:, 0] + 18) & (px[:, 1] > px[:, 2] + 6)).mean()
    if vert > .06: return 0.0                             # écrin, carte ou pochette verte
    centre = a[h // 4: 3 * h // 4, w // 4: 3 * w // 4].mean(2)
    contraste = (centre < 170).mean()            # part de la montre au centre
    if contraste < .18:
        return 0.0
    return min(1.0, (L.mean() - 200) / 50) * .5 + min(1.0, contraste) * .5

def detourer(im):
    """Fond clair relié aux bords → transparent ; bords adoucis ; recadré sur la montre."""
    lis = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)
    L = lis.mean(2); sat = lis.max(2) - lis.min(2)
    gy, gx = np.gradient(L); g = np.hypot(gx, gy)
    cand = (L > 200) & (sat < 22) & (g < 5)
    m = np.zeros_like(cand); m[0] = cand[0]; m[-1] = cand[-1]; m[:, 0] = cand[:, 0]; m[:, -1] = cand[:, -1]
    while True:
        n = m.copy(); n[1:] |= m[:-1]; n[:-1] |= m[1:]; n[:, 1:] |= m[:, :-1]; n[:, :-1] |= m[:, 1:]; n &= cand
        if (n == m).all(): break
        m = n
    al = Image.fromarray(((~m) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.9))
    out = im.convert("RGBA"); out.putalpha(al)
    bb = out.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    if not bb: return None
    x0, y0, x1, y1 = bb; p = int(.04 * max(x1 - x0, y1 - y0))
    out = out.crop((max(0, x0 - p), max(0, y0 - p), min(out.width, x1 + p), min(out.height, y1 + p)))
    out.thumbnail((480, 640), Image.LANCZOS)   # affichées en vignettes : inutile de servir plus grand
    return out

def choisir(cle, liste, nom):
    liste = sorted(liste, key=lambda x: not re.search(r"front|face|01\b|_1\.", x[0], re.I))
    meilleur = None
    for src, a in liste[:MAX_ESSAIS]:
        try: im = telecharger(src)
        except Exception as e: print(f"  {cle} : échec {src[:70]} ({e})"); continue
        note = fond_blanc(im)
        if note > (meilleur[0] if meilleur else .35): meilleur = (note, im, src, a)
        if note > .85: break
    if not meilleur: print(f"{cle} : aucune photo studio sur fond blanc"); return None
    out = detourer(meilleur[1])
    if out is None: return None
    f = SORTIE / f"{nom}.webp"; out.save(f, quality=84, method=6)
    a = meilleur[3]
    print(f"{cle} : {f.name} (note {meilleur[0]:.2f})")
    return {"src": f"img/vitrine/{f.name}", "reference": a.get("reference"), "boutique": a.get("boutique"), "page": a.get("url"), "origine": meilleur[2]}

def main():
    cat = json.loads((SITE / "montres.json").read_text())
    ann = json.loads((SITE / "annonces.json").read_text())
    ref_coll = {m["reference"]: m["collection"] for m in cat["montres"]}
    par_coll, par_ref = {}, {}
    for a in ann.get("annonces", []):
        c = a.get("collection") or ref_coll.get(a.get("reference"))
        for p in (a.get("photos") or [])[:3]:
            if not p.get("src"): continue
            if c in set(ref_coll.values()): par_coll.setdefault(c, []).append((p["src"], a))
            if a.get("reference") in ref_coll: par_ref.setdefault(a["reference"], []).append((p["src"], a))
    SORTIE.mkdir(parents=True, exist_ok=True)
    try: ancien = json.loads((SITE / "vitrine.json").read_text())
    except Exception: ancien = {}
    res = {"collections": {}, "references": {}}   # tout est recalculé à chaque passage
    for c in sorted(set(ref_coll.values())):
        v = choisir(c, par_coll.get(c, []), slug(c))
        if v: res["collections"][c] = v
    for r in sorted(ref_coll):
        v = choisir(r, par_ref.get(r, []), "ref-" + slug(r))
        if v: res["references"][r] = v
    (SITE / "vitrine.json").write_text(json.dumps(res, ensure_ascii=False, separators=(",", ":")))

if __name__ == "__main__":
    sys.exit(main())
