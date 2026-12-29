# Symboles d'extension Pokémon sans leur contour blanc (30/12/2026, demande d'Ivan) : data/sym → data/symc, data/symjp → data/symjpc.
# Le contour clair autour du dessin est retiré ; un dessin noir passe en blanc (fond du site sombre), ses parties blanches deviennent transparentes.
# Les étiquettes (« SVI », « M6a » : texte blanc sur fond noir) et les symboles en couleur gardent leurs couleurs.
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

def clean(p):
    im = Image.open(p).convert('RGBA')
    k = max(1, round(160 / max(im.size)))            # petites images : agrandies pour un bord net
    if k > 1: im = im.resize((im.width * k, im.height * k), Image.LANCZOS)
    if max(im.size) > 256: im.thumbnail((256, 256), Image.LANCZOS)
    im = Image.fromarray(np.pad(np.asarray(im), ((2, 2), (2, 2), (0, 0))))
    a = np.asarray(im).astype(float); rgb, al = a[..., :3], a[..., 3] / 255
    lum = rgb @ [.299, .587, .114] / 255; sat = (rgb.max(2) - rgb.min(2)) / 255
    solid = al > .5
    if not solid.any(): return None, 'vide'
    light = solid & (lum > .72) & (sat < .2)
    dist = nd.distance_transform_edt(np.pad(solid, 1))[1:-1, 1:-1]
    # Contour : zone claire reliée au bord, pas plus épaisse que l'épaisseur habituelle du contour
    edge = solid & (dist <= 2); share = (light & edge).sum() / max(1, edge.sum())
    out_al = al.copy(); w = 0
    if share > .6:
        dark = solid & ~light
        if dark.any():
            near = nd.distance_transform_edt(~dark, return_indices=False)
            w = np.percentile(near[edge], 60) + 1.5
            seed = nd.binary_propagation((light & edge), mask=light & (dist <= w * 1.25))
            seed = nd.binary_dilation(seed, iterations=1) & (light | (lum > .45) & (sat < .25))
            out_al = np.where(seed | ~solid, 0, al)
    keep = out_al > .5
    if not keep.any(): return None, 'tout clair'
    col = (sat[keep] > .25).mean(); dk = (lum[keep] < .4).mean()
    # Étiquette : rectangle plein, sombre, avec un texte clair
    ys, xs = np.where(keep); fill = nd.binary_fill_holes(keep)[ys.min():ys.max() + 1, xs.min():xs.max() + 1].mean()
    box = fill > .93 and (xs.max() - xs.min()) > 1.25 * (ys.max() - ys.min())
    kind = 'couleur' if col > .12 else 'etiquette' if box and dk > .4 else 'noir'
    if kind == 'noir':
        # noir → blanc ; clair → transparent, avec le dégradé du bord d'origine
        ink = np.clip((.82 - lum) / .6, 0, 1); outside = out_al == 0
        q = ink * al * np.where(outside & light, 0, 1); q[~nd.binary_dilation(keep, iterations=2)] = 0
        res = np.dstack([np.full(q.shape, 255)] * 3 + [q * 255])
    else:
        if w:   # bord adouci
            out_al = np.minimum(out_al, nd.gaussian_filter((out_al > .5).astype(float), .7) * 1.35)
        res = np.dstack([rgb, np.clip(out_al, 0, 1) * 255])
    r = Image.fromarray(res.astype('uint8')); bb = r.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if not bb: return None, 'vide'
    r = r.crop(bb); r.thumbnail((160, 96), Image.LANCZOS); return r, kind

if __name__ == '__main__':
    root = sys.argv[1] if len(sys.argv) > 1 else 'data'
    from collections import Counter
    mono = {}   # symboles blancs unis, à noircir sur un fond clair (data/symc.json)
    for src in ('sym', 'symjp'):
        out = f'{root}/{src}c'; os.makedirs(out, exist_ok=True); n = Counter()
        for f in sorted(os.listdir(f'data/{src}')):
            if not f.endswith('.png'): continue
            r, kind = clean(f'data/{src}/{f}'); n[kind] += 1
            if kind == 'noir': mono.setdefault(src, []).append(f[:-4])
            if r is None: print('laissé tel quel :', src, f, kind); r = Image.open(f'data/{src}/{f}').convert('RGBA')
            r.save(f'{out}/{f}', optimize=True)
        print(src, dict(n))
    json.dump(mono, open(f'{root}/symc.json', 'w'), separators=(',', ':'))
