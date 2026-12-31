# Cartes japonaises Yu-Gi-Oh! (OCG) → produit Cardmarket exact (29/12/2026, demande d'Ivan)
#   data/cmyj/<PRÉFIXE>.json : « CODE|rareté[|EA|illustration] » → n° produit (prix lus chaque jour dans data/cmpg)
#   Même code pour plusieurs cartes (premières séries : « V3 », « B03 »…) : « CODE|rareté@nom anglais »
# Cardmarket ne donne ni le code ni la rareté dans son catalogue public, seulement la carte, l'extension et le n° de produit.
#  1. Extension : celle qui contient les mêmes cartes (et le même nombre de produits que la liste des extensions, data/cmx.json). Les extensions anglaises (data/cmy) sont écartées.
#  2. Rareté : les produits d'une carte sont créés dans un ordre fixe par extension (version de base, Secret, puis les autres), parfois à l'envers pour certaines cartes.
#     L'ordre de l'extension et le sens de chaque carte se lisent dans les prix ; CardTrader donne la rareté exacte pour les quelques extensions qu'il connaît.
#  3. Rien n'est deviné : nombre de versions différent, deux raretés indiscernables ou sens indécis → pas de produit.
# Contrôle du 29/12/2026 : 5 extensions connues de CardTrader (1 000 versions) et les 40 produits japonais de la page Cardmarket de la Magicienne des Ténèbres.
import json, re, collections, glob, itertools, math, os, statistics as st, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
UA = {'user-agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)'}
def get(u, h=None, n=5):
    for i in range(n):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={**UA, **(h or {})}), timeout=120))
        except urllib.error.HTTPError as e:
            if e.code in (404, 422): return None
        except Exception: pass
        time.sleep(3 * (i + 1))
    return None
def dirj(p):
    o = {}
    for f in glob.glob(p): o.update(json.load(open(f)))
    return o
nz = lambda s: re.sub('[^a-z0-9]', '', re.sub(r' \((?:card|alternate|original|alternate password).*?\)$', '', s.lower()))
norm = lambda s: re.sub('[^a-z0-9]', '', re.sub('[\u0300-\u036f]', '', unicodedata.normalize('NFD', s.lower())))

# ---- Cardmarket : catalogue et guide des prix publics
CM = 'https://downloads.s3.cardmarket.com/productCatalog'
if os.path.exists('/tmp/cmcat.json') and 'local' in sys.argv:
    K = json.load(open('/tmp/cmcat.json')); E = {int(e): [(l[i], K['N'][l[i + 1]], l[i + 3]) for i in range(0, len(l), 4)] for e, l in K['e'].items()}; G = dirj('data/cmpg/ygo-*.json')
else:
    E = collections.defaultdict(list); c = get(f'{CM}/productList/products_singles_3.json'); g = get(f'{CM}/priceGuide/price_guide_3.json')
    if not c or len(c['products']) < 50000 or not g: sys.exit('catalogue Cardmarket incomplet')
    for p in c['products']: E[p['idExpansion']].append((p['idProduct'], p['name'], str(p.get('dateAdded'))[:10]))
    G = {str(p['idProduct']): [p.get('avg7'), p.get('avg30'), p.get('low'), p.get('trend')] for p in g['priceGuides']}
EN = {e: collections.Counter(nz(p[1]) for p in l) for e, l in E.items()}
idx = collections.defaultdict(set)
for e, c in EN.items():
    for n in c: idx[n].add(e)
XN = json.load(open('data/cmx.json')); byn = collections.defaultdict(list)
for ab, l in XN.items(): byn[ab.split('-')[0]] += l
cmy = {v[4] for f in glob.glob('data/cmy/*.json') for v in json.load(open(f)).values()}
TCG = {e for e, l in E.items() if sum(p[0] in cmy for p in l) >= .4 * len(l)}

# ---- CardTrader : rareté exacte des produits japonais qu'il connaît (aucune réponse brute dans le journal, il est public)
O = {}
if 'local' in sys.argv: O = {int(k): v for k, v in json.load(open('data/probe/ctygo.json'))['o'].items()} if os.path.exists('data/probe/ctygo.json') else {int(k): v for k, v in json.load(open('data/cmyj/_ct.json')).items()}
elif os.environ.get('CT_TOKEN'):
    A, H = 'https://api.cardtrader.com/api/v2', {'Authorization': 'Bearer ' + os.environ['CT_TOKEN']}
    gl = get(A + '/games', H) or []; gl = gl.get('array', gl) if isinstance(gl, dict) else gl
    gid = next((x['id'] for x in gl if re.search('yu.?gi', x['name'], re.I)), None)
    for e in [x for x in (get(A + '/expansions', H) or []) if x['game_id'] == gid]:
        for b in get(f"{A}/blueprints/export?expansion_id={e['id']}", H) or []:
            for q in b.get('card_market_ids') or []:
                if q: O[int(q)] = [(b.get('fixed_properties') or {}).get('yugioh_rarity') or '', '', b.get('version') or '']
        time.sleep(.12)
O = O or {int(k): v for k, v in (json.load(open('data/cmyj/_ct.json')) if os.path.exists('data/cmyj/_ct.json') else {}).items()}

# ---- Éditions japonaises : galeries Yugipedia (mêmes lignes que ocgPrints dans index.html)
RK = {'c': 10, 'common': 10, 'sfr': 11, 'nr': 12, 'kcc': 14, 'npr': 15, 'dnpr': 15, 'dnrpr': 16, 'r': 20, 'rpr': 21, 'drpr': 22, 'kcr': 23, 'sr': 30, 'spr': 32, 'dspr': 33, 'mlr': 34, 'mr': 34, 'mlsr': 35, 'ur': 40, 'urblue': 41, 'upr': 42, 'dupr': 43, 'kcur': 44, 'mlur': 45, 'gur': 46, 'mlgr': 47, 'pgr': 48,
      'ultscr': 54, 'uscr': 54, 'scr': 55, 'scrred': 56, 'dscpr': 56, 'scrblue': 56.5, 'scpr': 57, 'mlscr': 58, 'gscr': 59, 'cr': 62, 'utr': 66, 'exscr': 67, 'escr': 67, 'escpr': 68, '20scr': 80, '20 scr': 80, 'pscr': 85, 'qcscr': 90, 'hgpr': 95, 'hgr': 96, 'gr': 97, 'gmr': 99, '10000scr': 99.5}
AR = {'': 0, 'EA': .3, 'OriginalLayout': .1, 'MangaStyle-Monochrome': .15, 'MangaStyle-Color': .16, 'AA': .2, 'AA2': .21, 'AA3': .22, 'AA4': .23}
ALT = re.compile(r'^(AA\d?|S[1-9]|Logo|MangaStyle-(?:Monochrome|Color)|OriginalLayout|Ver[AB]|Blue|Pink|Orange|Yellow|Purple|Green)$')
src = open('index.html').read(); m = re.search(r"const YP_RARITY = \{(.*?)\};", src, re.S)[1]
YR = {(a or b).lower(): (c or d) for a, b, c, d in re.findall(r"(?:'([^']+)'|([A-Za-z0-9]+)):(?:'([^']*)'|\"([^\"]*)\")", m)}
Q = collections.defaultdict(lambda: collections.defaultdict(list)); NM = {}; WHO = collections.defaultdict(set); FULL = {}
FAUX = json.load(open('data/yjfaux.json')) if os.path.exists('data/yjfaux.json') else {}
for n, v in dirj('data/yp/c/*.json').items():
    if not isinstance(v, dict) or not v.get('t'): continue
    for b in v['t'].split('{{Card gallery|region=')[1:]:
        if not re.match(r'JP\|\s*\n', b): continue
        for x in b.split('\n}}')[0].split('\n')[1:]:
            l0 = re.sub(r'\s*::RP\s*$', '', x.split('//')[0]); q = [z.strip() for z in l0.split(';')]
            if len(q) < 3 or not q[0] or q[0].upper().startswith('RD/') or '::' in l0: continue
            z = FAUX.get(q[0].upper(), {}).get(norm(re.sub(r'\s*\([^)]*\)$', '', n)))   # numéro mal recopié dans la galerie
            if z == '': continue
            if z: q[0] = z
            k = (q[0], q[2].lower(), 'EA' if 'EA' in q[3:] else next((z for z in q[3:] if ALT.match(z)), '')); NM[k] = f"{q[0].upper()}|{norm(YR.get(q[2].lower(), q[2]))}{'|' + k[2] if k[2] else ''}"
            WHO[NM[k]].add(norm(n)); l = Q[q[0].split('-')[0]][nz(n)]; FULL[nz(n)] = norm(n)
            if k not in l: l.append(k)

# Versions absentes de Yugipedia, ajoutées à la main (OCGX dans index.html)
for n, L in json.loads(re.search(r'const OCGX = (\{.*\});', src)[1]).items():
    for code, _, ab, va, _ in L:
        k = (code, ab.lower(), va); NM[k] = f"{code}|{norm(YR.get(ab.lower(), ab))}|{va}"; WHO[NM[k]].add(norm(n)); FULL[nz(n)] = norm(n); l = Q[code.split('-')[0]][nz(n)]
        if k not in l: l.append(k)
# Cartes des listes officielles que les galeries n'ont pas (data/yjmiss.json, mêmes règles que find-jp.mjs)
RI = {}
for ab, t in YR.items():
    if norm(t) not in RI or ab in RK and RI[norm(t)] not in RK: RI[norm(t)] = ab
for m in json.load(open('data/yjmiss.json')) if os.path.exists('data/yjmiss.json') else []:
    code, n = m[0], re.sub(r' \([^)]*\)$', '', m[2])
    if re.search(r'^DP\d+-(?:JP)?\d\d$|-JPT\d', code): continue
    for t in m[3] or ['Common']:
        ab = t.lower() if t.lower() in YR else RI.get(norm(t))
        if not ab: continue
        va = 'EA' if m[4] else ''; k = (code, ab, va); nm = f"{code.upper()}|{norm(YR[ab])}{'|EA' if va else ''}"
        if nm in WHO and norm(n) in WHO[nm]: continue
        l = Q[code.split('-')[0]][nz(n)]
        if any(z[0].upper() == code.upper() and z[1] == ab for z in l): continue
        NM[k] = nm; WHO[nm].add(norm(n)); FULL.setdefault(nz(n), norm(n)); l.append(k)
CARDS = collections.defaultdict(set)
for k, w in WHO.items(): CARDS[k.split('|')[0]] |= w

# ---- 1. Extension Cardmarket de chaque sigle
M, used = {}, {}
def link(groups, lim):
    cand = []
    for g, cards in groups.items():
        pre = g.split(':')[0]; xs = XN.get(pre + '-JP') or XN.get(pre) or byn.get(pre) or []; t = collections.Counter(e for n in cards for e in idx.get(n, ()) if e not in TCG and e not in used)
        for e, k in t.items():
            sim = k / (len(cards) + len(EN[e]) - k); nn = len(E[e]) in xs
            if lim(sim, nn, k, len(cards), len(E[e]), len(EN[e])): cand.append((sim + (.4 if nn else 0) + min(k, 60) / 1000, g, e, sim))
    for _, g, e, sim in sorted(cand, reverse=True):
        if g not in M and e not in used: M[g] = (e, sim); used[e] = g
link(Q, lambda s, nn, k, c, n, u: s >= .5 or nn and k >= 3 and (k >= .4 * c or s >= .3) or nn and n <= 2 and k == u)
# Sous-groupes d'un sigle vendus à part (15AY-JPA, 15AY-JPB…)
SQ, sub = collections.defaultdict(lambda: collections.defaultdict(list)), {}
for pre, c in Q.items():
    for n, l in c.items():
        for k in l: z = re.match(r'.*?-JP([A-Z])\d', k[0]); SQ[pre + ':' + (z[1] if z else '')][n].append(k)
for pre in list(Q):
    gs = [g for g in SQ if g.split(':')[0] == pre]
    if len(gs) > 1 and not (pre in M and M[pre][1] >= .93):
        if pre in M: used.pop(M.pop(pre)[0])
        sub.update({g: SQ[g] for g in gs})
link(sub, lambda s, nn, k, c, n, u: s >= .85 or s >= .6 and nn)
# Bornes Duel Terminal : absentes de Cardmarket en japonais ; petites promos au contenu identique : indiscernables
for p in [p for p in M if re.match(r'DT\d\d$', p) or p in ('PR01', 'JF10', 'PR02', 'JF11')]: M.pop(p)
if 'PP7' in Q and 4878 in E: M['PP7'] = (4878, 1)   # sa sœur anglaise n'existe pas
Q = {**Q, **sub}

# ---- 2. Rareté de chaque produit
LV = {'c': 0, 'common': 0, 'nr': .3, 'npr': 1.2, 'sfr': .8, 'dnpr': .6, 'r': .6, 'rpr': 1.6, 'drpr': 1.2, 'kcc': .8, 'sr': 1.2, 'spr': 1.8, 'dspr': 2, 'mlr': 1.2, 'kcr': 1.5, 'mlsr': 2.2, 'ur': 1.9, 'dupr': 2.6, 'upr': 2.3, 'gur': 1.8, 'mlgr': 3, 'pgr': 2.6, 'ultscr': 3.3, 'scr': 3, 'dscpr': 3.2, 'scpr': 3.2, 'mlscr': 3.4,
      'gscr': 2.6, 'exscr': 3.4, 'escr': 3.4, 'escpr': 3.6, 'cr': 3.1, 'utr': 3.1, 'hgr': 4.6, 'gr': 4.6, '20scr': 4.4, 'pscr': 4.7, 'qcscr': 4.5, 'gmr': 8, '10000scr': 9, 'uscr': 3.3, 'scrred': 3.6, 'scrblue': 4, '20 scr': 4.4, 'kcur': 2.4, 'mlur': 2.6}
lv = lambda k: LV.get(k[0], 2) + ((1.5 if k[0] == 'ur' else .9) if k[1] == 'EA' else .7 if k[1] == 'AA' else .4 if k[1] else 0)
def ck(k):   # rang habituel de création (Collector's et Ultimate alternatives : ajoutées après les autres, RC04)
    b = RK.get(k[0], 50) + (30 if k[1] == 'AA' and k[0] in ('cr', 'utr') else 0); return (max(b, 55) + .5 if b < 60 else b + .3) if k[1] == 'EA' else b + AR.get(k[1], .25) if k[1] else b
kk = lambda x: (x[1], x[2])
def pr(q):
    g = G.get(str(q)) or [None] * 4; v = [x for x in (g[1], g[0], g[3]) if x]; return st.median(v) if v else g[2] or None
CTR = {'Super Rare': 'sr', 'Ultra Rare': 'ur', 'Secret Rare': 'scr', 'Ultimate Rare': 'utr', 'Starlight Rare': 'pscr', 'Secret Parallel Rare': 'pscr', 'Holographic Rare': 'hgr', 'Collectors Rare': 'cr', "Collector's Rare": 'cr', 'Common': 'c', 'Rare': 'r', 'Serial Numbered': 'gmr', 'Grand Master Rare': 'gmr', 'Grand Master Rare | Serial Numbered': 'gmr', 'Platinum Secret Rare': 'pscr'}
# Lava Golem (RC04) : produits créés dans le désordre, raretés lues sur la page Cardmarket de l'extension (Ivan, 29/12/2026)
VER = {697765: 'sr', 697772: 'scr', 697770: 'cr', 697768: 'utr', 697774: 'escr', 697776: 'qcscr'}
def ctkey(q):
    if q in VER: return (VER[q], '')
    t = O.get(q)
    if not t: return None
    v = t[2].strip()
    if v in ('Ultra Parallel Rare', 'Ultra Rare | Extended Art'): return ('ur', 'EA')
    if 'Emblazoned' in v: return ('?', '')
    if 'Alternate Art' in v: return (CTR.get(t[0]), 'AA')
    r = CTR.get(v, CTR.get(t[0])); return (r, '') if r else None
def cost(o, px, off):
    v = [(math.log(p), lv(k) + off.get(k, 0)) for k, p in zip(o, px) if p]
    if len(v) < 2: return 0
    m = sum(a - b for a, b in v) / len(v); return sum(min(abs(a - b - m), 2.2) ** 1.3 for a, b in v)
SAFE = lambda a, b: ck(a) < ck(b) and (ck(a) <= 55 or b[0] == 'hgr' or a[0] == b[0] or a[0] in ('utr', 'cr') and b[0] in ('utr', 'escr') and not a[1] and not b[1])   # Collector's, Ultimate, Extra Secret : page Cardmarket de RC04 (Ivan, 29/12/2026)
# Original Artwork Collection (YAC1), styles manga : 60 photos Cardmarket (Ivan, 29/12/2026), V1/V2 = noir et blanc, V3/V4 = couleur, dans toutes les cartes.
# Trois ordres de création, reconnus à la suite des raretés CardTrader (celle de Zoa V3 y est fausse)
MB, MC = 'MangaStyle-Monochrome', 'MangaStyle-Color'
MANGA = {'uuss': [('ur', MB), ('ur', MC), ('scr', MB), ('scr', MC)], 'ssuu': [('scr', MC), ('scr', MB), ('ur', MC), ('ur', MB)], 'usus': [('ur', MB), ('scr', MB), ('ur', MC), ('scr', MC)]}
if 914105 in O: O[914105] = ['Ultra Rare', '', 'Ultra Rare']
# Quarter Century Art Collection : un bloc de numéros par rareté, puis illustration de base, AA, AA2… dans l'ordre (vérifié sur les photos : Dragon Blanc, Dragon Noir, Magicienne, Dragon Chevalier)
QCAC = lambda q: 'base' if q < 813246 else 'scr' if q < 813503 else 'qcscr'
def known(g, l, ps):
    if g == 'YAC1' and len(l) == len(ps) == 4 and all(x[2].startswith('Manga') for x in l):
        o = MANGA.get(''.join((ctkey(q) or ('?', ''))[0][0] for q in ps)); by = dict(zip(o or [], ps)); return {x: by[kk(x)] for x in l if kk(x) in by}
    if g == 'QCAC':
        r = {}
        for x in l:
            b = x[1] if x[1] in ('scr', 'qcscr') else 'base'; w = [q for q in ps if QCAC(q) == b]; i = 0 if not x[2] else int(x[2][2:] or 1)
            if i < len(w): r[x] = w[i]
        return r
def solve(items, e, g=''):
    by, out, why, rows = collections.defaultdict(list), {}, collections.Counter(), []
    for p in E[e]: by[nz(p[1])].append(p[0])
    for n, l in items.items():
        ps = sorted(by.get(n, [])); l = sorted(l, key=lambda x: ck(kk(x)))
        if not ps: why['absente de Cardmarket'] += len(l); continue
        kn = known(g, l, ps)
        if kn: out.update({(x, n): q for x, q in kn.items()}); why['vérifiées sur photos'] += len(kn); why['nombre différent'] += len(l) - len(kn); continue
        c = [ctkey(q) for q in ps]
        if all(c):
            z = {x: w[0] for x in l for w in [[q for q, k in zip(ps, c) if k == kk(x)]] if len(w) == 1}
            if len(z) == len(l) or len(ps) != len(l): out.update({(x, n): q for x, q in z.items()}); why['CardTrader'] += len(z); why['nombre différent'] += len(l) - len(z); continue
        if len(ps) != len(l): why['nombre différent'] += len(l); continue
        if len(l) == 1: out[l[0], n] = ps[0]; why['seule version'] += 1; continue
        if len({kk(x) for x in l}) < len(l): why['nombre différent'] += len(l); continue
        rows.append((l, ps, [pr(q) for q in ps], {kk(x) for x in l}, n))
    if not rows: return out, why, []
    od, off, pen = sorted({k for r in rows for k in r[3]}, key=ck), {}, 2.5
    def total(od):
        for i, a in enumerate(od):
            for b in od[:i]:
                if ck(a) <= 55 and ck(a) < ck(b): return 1e9   # base et Secret toujours en premier
        s = sum(.7 for i, a in enumerate(od) for b in od[:i] if ck(b) > ck(a))
        for l, ps, px, ks, _ in rows: t = [k for k in od if k in ks]; s += min(cost(t, px, off), cost(t[::-1], px, off) + pen, 9)
        return s
    for _ in range(4):
        cur, ch = total(od), True
        while ch:
            ch = False
            for i, j in itertools.permutations(range(len(od)), 2):
                t = od[:]; t.insert(j, t.pop(i)); c = total(t)
                if c < cur - .01: od, cur, ch = t, c, True
        d, nr = collections.defaultdict(list), [0, 0]
        for l, ps, px, ks, _ in rows:
            t = [k for k in od if k in ks]; a, b = cost(t, px, off), cost(t[::-1], px, off)
            if abs(a - b) > 1.5: nr[b < a] += 1
            w = [(math.log(p) - lv(k), k) for k, p in zip(t[::-1] if b + pen < a else t, px) if p]
            if len(w) > 1:
                m = st.mean(a - off.get(k, 0) for a, k in w)
                for a, k in w: d[k].append(a - m)
        off = {k: st.median(z) * len(z) / (len(z) + 5) for k, z in d.items()}; pen = max(-1.5, min(3.5, math.log((nr[0] + 2) / (nr[1] + .15))))
    cur, amb = total(od), []
    for a, b in itertools.combinations(od, 2):
        both = sum(1 for r in rows if a in r[3] and b in r[3])
        if both and not SAFE(a, b):
            t = [b if k == a else a if k == b else k for k in od]
            if total(t) - cur < max(2, .12 * both): amb.append((a, b))
    for l, ps, px, ks, n in rows:
        t = [k for k in od if k in ks]; a, b = cost(t, px, off), cost(t[::-1], px, off) + pen; two = {r for r, z in ks if z and z != 'EA' and sum(1 for k in ks if k[0] == r and k[1] and k[1] != 'EA') > 1}   # deux illustrations alternatives dans la même rareté : rien ne dit laquelle est laquelle
        c = [ctkey(q) for q in ps]   # sens donné par la rareté CardTrader
        if all(c): same = lambda o: all(x[0] == k[0] for x, k in zip(c, o)); a, b = (a, a + 9) if same(t) and not same(t[::-1]) else (b + 9, b) if same(t[::-1]) and not same(t) else (a, b)
        u = t[::-1] if b < a else t; x1 = {kk(x): x for x in l}
        for i, (k, q) in enumerate(zip(u, ps)):
            if k[0] in two and k[1]: why['illustrations indiscernables'] += 1
            elif any(k in z and set(z) <= ks for z in amb): why['raretés indiscernables'] += 1
            elif abs(a - b) < 1 and t[::-1][i] != t[i]: why['sens indécis'] += 1
            else: out[x1[k], n] = q; why['à l’envers' if b < a else 'dans l’ordre'] += 1
    return out, why, amb
R, W, AMB = collections.defaultdict(dict), collections.Counter(), []
for g in M:
    out, why, amb = solve(Q[g], M[g][0], g); W.update(why)
    if amb: AMB.append(f"{g} {amb[0][0][0]}/{amb[0][1][0]}")
    for (x, n), q in out.items(): c = NM[x].split('|')[0]; R[g.split(':')[0].upper()][NM[x] + ('@' + FULL[n] if len(CARDS[c]) > 1 else '')] = q
# Reliés à la main d'après la page Cardmarket (Ivan, 31/12/2026) : jeton CHAOS ORIGINS
for k, q in {'CORI-JPS15|ultrarare': 895421}.items(): R[k.split('-')[0]][k] = q
n = sum(map(len, R.values()))
if n < 25000 and os.path.isdir('data/cmyj'): sys.exit(f'trop peu de versions reliées ({n}) : rien de changé')
os.makedirs('data/cmyj', exist_ok=True)
for f in glob.glob('data/cmyj/*.json'): os.remove(f)
for p, o in R.items(): json.dump(dict(sorted(o.items())), open(f'data/cmyj/{urllib.parse.quote(p, safe="")}.json', 'w'), separators=(',', ':'))
json.dump({q: v for q, v in O.items() if q in {p[0] for e, _ in M.values() for p in E[e]}}, open('data/cmyj/_ct.json', 'w'), separators=(',', ':'))
print('extensions', len(M), '· versions reliées', n, '/', sum(map(len, WHO.values())), '·', dict(W)); print('indécises :', ', '.join(AMB))
