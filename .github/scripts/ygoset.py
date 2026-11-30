# Logos des extensions Yu-Gi-Oh! (images publiques de Collectr, rangées par n° d'extension TCGplayer) :
# fond blanc extérieur rendu transparent, bords vides rognés → data/ygoset/<SIGLE>.png + data/ygoset.json
import json, os, io, urllib.request
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
grp = json.load(open('data/ygogrp.json'))['c']
os.makedirs('data/ygoset', exist_ok=True)
done = json.load(open('data/ygoset.json')) if os.path.exists('data/ygoset.json') else {}
def clean(im):
    im = im.convert('RGBA'); w, h = im.size; px = im.load()
    seen = bytearray(w * h); q = deque()
    for x in range(w): q.append((x, 0)); q.append((x, h - 1))
    for y in range(h): q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]: continue
        seen[y * w + x] = 1
        r, g, b, a = px[x, y]
        if a > 20 and not (r > 232 and g > 232 and b > 232): continue
        px[x, y] = (r, g, b, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    bb = im.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
    return im.crop(bb) if bb else None
def one(item):
    code, gid = item
    if done.get(code) is not None: return code, done[code]
    url = f'https://public.getcollectr.com/public-assets/catalog-groups/group_{gid}.png?optimizer=image&format=png&width=480'
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'WishlistCollectible/1.0 (github.com/mame75/wishlist-collectible)'})
        data = urllib.request.urlopen(req, timeout=30).read()
        im = clean(Image.open(io.BytesIO(data)))
        if not im or im.size[0] < 20: return code, 0
        im.thumbnail((420, 200)); im.save(f'data/ygoset/{code}.png', optimize=True)
        return code, 1
    except Exception:
        return code, 0
with ThreadPoolExecutor(8) as ex:
    for code, ok in ex.map(one, sorted(grp.items())): done[code] = ok
json.dump(done, open('data/ygoset.json', 'w'))
print('logos Yu-Gi-Oh! :', sum(1 for v in done.values() if v), '/', len(done))
