# Cherche les visuels Pokémon coupés chez TCGdex (28/12/2026, signalé par Ivan : Cizayox H21 d'Aquapolis) : le fichier est entier, mais le bas de l'image est vide ou uni.
# Tâche « Visuels coupés », lancée à la main. Résultat : data/probe/cutimg.json { ko: [[adresse, part vide en bas]…], err: [adresses non lues], n }
import json, re, io, time, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image
EN = re.compile(r'^(base\d|basep|wp|gym\d|neo\d|si1|lc|ecard\d|sp|bog|ex\d+(\.5)?|exu|np|pop\d|jumbo)$')   # comme EN_IMG_SET dans index.html
U = []
p = json.load(open('data/find/pkm.json'))
for c in p['c']:
    s, lid, fl = p['sets'][c[0]], str(c[1]), c[7]
    if not fl & 3: continue
    en = fl & 2 and (not fl & 1 or EN.match(s))
    U.append(('en' if en else 'fr', p['path'][c[0]], lid))
j = json.load(open('data/find/pkj.json'))
U += [('ja', j['sets'][c[0]][2], str(c[1])) for c in j['c'] if len(c) > 8 and c[8] == 't']
url = lambda u: f'https://assets.tcgdex.net/{u[0]}/{u[1]}/{urllib.parse.quote(u[2])}/low.webp'
def bas(im):
    # part de la hauteur, depuis le bas : bande transparente (dès 1,5 %), ou bande d'une seule couleur (dès 7 %, une bordure normale en fait 4 à 5)
    im = im.convert('RGBA'); w, h = im.size; a = im.getchannel('A').crop((w // 8, 0, w - w // 8, h)).getbbox(); vide = 0 if a is None else 1 - a[3] / h
    im = im.resize((48, 66)); px = im.load(); w, h = im.size; n = 0; ref = None
    for y in range(h - 1, -1, -1):
        L = [px[x, y] for x in range(4, w - 4)]
        if all(a[3] < 40 for a in L): n += 1; continue
        mx = [max(a[k] for a in L) - min(a[k] for a in L) for k in range(3)]
        if max(mx) > 10: break
        if ref is None: ref = L[0]
        if max(abs(L[0][k] - ref[k]) for k in range(3)) > 10: break
        n += 1
    return max(n / h if n / h > .07 else 0, vide if vide > .015 else 0)
def one(u):
    for i in range(3):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url(u), headers={'User-Agent': 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)'}), timeout=30).read()
            try: im = Image.open(io.BytesIO(r)); im.load()
            except Exception: return u, 1.0
            return u, bas(im)
        except Exception: time.sleep(1.5 * (i + 1))
    return u, None
def run(l):
    with cf.ThreadPoolExecutor(12) as ex: return list(ex.map(one, l))
R = run(U); ko = [(u, b) for u, b in R if b is not None and b > 0]
# scan anglais des cartes françaises coupées : entier ?
E = run([('en', u[1], u[2]) for u, b in ko if u[0] == 'fr'])
out = {'n': len(U), 'ko': [[*u, round(b, 3)] for u, b in ko], 'en': [[*u, None if b is None else round(b, 3)] for u, b in E], 'err': [list(u) for u, b in R if b is None]}
json.dump(out, open('data/probe/cutimg.json', 'w'), ensure_ascii=False)
print(out['n'], 'images ·', len(ko), 'à voir ·', len(out['err']), 'non lues')
