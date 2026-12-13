#!/usr/bin/env python3
"""Index de recherche des cartes japonaises relevées sur Dex (data/dexjp/c/*.json) -> data/dexjp/idx.json

Format : [[extension, extension TCGdex ou 0, [[numéro, nom anglais, visuel (0/1), n° Pokédex…], …]], …]
Utilisé par la recherche d'Explore (cartes OCG). À relancer quand les listes data/dexjp/c changent :
  python3 .github/scripts/dexidx.py
"""
import json, os

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
D = os.path.join(ROOT, 'data', 'dexjp')

sets = json.load(open(os.path.join(D, 'sets.json'), encoding='utf-8'))
ctimg = json.load(open(os.path.join(D, 'ctimg.json'), encoding='utf-8'))
scans = json.load(open(os.path.join(D, 'scans.json'), encoding='utf-8'))

out = []
for serie in sets['order']:
    for k, name, play, typ, n, date, tid, has_c in sets['series'].get(serie, []):
        f = os.path.join(D, 'c', k + '.json')
        if not has_c or not os.path.exists(f):
            continue
        rows = json.load(open(f, encoding='utf-8'))
        cards = []
        for r in rows:
            num, name_en, tp = str(r[0]), r[1], r[4]
            img = 1 if tp or num in (ctimg.get(k) or {}) or num in (scans.get(k) or []) else 0
            dex = [p[0] for p in (r[6] or []) if p and p[0]]
            cards.append([num, name_en, img, *dex])
        if cards:
            out.append([k, tid or 0, cards])

with open(os.path.join(D, 'idx.json'), 'w', encoding='utf-8') as fh:
    json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
print(len(out), 'extensions,', sum(len(x[2]) for x in out), 'cartes')
