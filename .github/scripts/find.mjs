// Page « Recherche » (26/12/2026, demande d'Ivan) : liste de toutes les cartes internationales des deux jeux → data/find.
//   pkm.json  : cartes Pokémon (TCGdex) · pkm-p.json : leurs prix · ygo.json : cartes Yu-Gi-Oh! (YGOPRODeck) · ygo-p.json : prix de chaque impression
//   pkm-v.json : versions de chaque carte Pokémon (vue « Toutes ») : normale, holo, reverse, 1re édition, Master Ball, tampons… et leurs prix
//   pkm-t.json, ygo-t.json : évolution de chaque prix en % (moyenne 7 jours face à 30 jours), pour la page Collection
//   pkm-en.json : nom anglais de chaque carte Pokémon (0 = le même), pour la barre de recherche
//   pkm-src.json : détails TCGdex déjà lus (rareté, type, illustrateur, produits), pour ne demander chaque jour que les nouvelles cartes
// Prix : moyenne Cardmarket 7 jours (data/cmpg, refait chaque jour), même calcul que la fiche. Listes et prix sont séparés : seuls les prix changent chaque jour.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const UA = { 'User-Agent': 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)' }, wait = ms => new Promise(r => setTimeout(r, ms));
const get = async u => { for (let i = 0; i < 4; i++){ try { const r = await fetch(u, { headers: UA }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch {} await wait(1500 * (i + 1)); } return undefined; };
const load = async (f, d) => JSON.parse(await readFile(f, 'utf8').catch(() => JSON.stringify(d)));
const pool = async (l, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await f(l[i++]); })); };
const dir = async d => Object.fromEntries(await Promise.all((await readdir(d).catch(() => [])).filter(f => f.endsWith('.json')).map(async f => [f.slice(0, -5), await load(`${d}/${f}`, {})])));
const dict = () => { const m = new Map(), f = v => { v = v || ''; if (!m.has(v)) m.set(v, m.size); return m.get(v); }; f.list = () => [...m.keys()]; f(''); return f; };
const r2 = v => Math.round(v * 100) / 100, hash = s => createHash('md5').update(s).digest('hex').slice(0, 10);
await mkdir('data/find', { recursive: true });
const evo = (a, b) => a > 0 && b > 0 ? Math.round((a / b - 1) * 100) : 0;
const G = await dir('data/cmpg'), guide = (g, pid) => pid ? (G[`${g}-${Math.floor(pid / 20000)}`] || {})[pid] || null : null;

/* ---- Versions spéciales des cartes Pokémon : mêmes sources et mêmes règles que loadSpecials, cmFamilySpecs et specialCmPid dans index.html ----
   Résultat : { s: [[type, libellé, produit TCGplayer, photo ?, prix, produit Cardmarket]], f: [[produit Cardmarket, nom, n°, code, photo, note, prix], …] (métacarte : la 1re ligne est la carte elle-même), p: versions Pokécardex } */
// Nom des énergies : TCGdex y laisse le type en anglais (même règle que pcxName dans index.html)
const nrj = n => String(n || '').replace(/^(Énergie .*?)((?:Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy|Electrik)+)(?=\s|$)/, (m, a, t) => a + t.replace(/[A-Z][a-z]+/g, x => ({ Grass: 'Plante', Fire: 'Feu', Water: 'Eau', Lightning: 'Électrique', Electrik: 'Électrique', Psychic: 'Psy', Fighting: 'Combat', Darkness: 'Obscurité', Metal: 'Métal', Fairy: 'Fée' }[x] || x) + ' ').trim());
async function versions(CT, VER){
  const TV = await dir('data/tcgpv'), ADD = await dir('data/cmadd'), META = await dir('data/ct/meta'), MC = await dir('data/ct/mc'), PX = await dir('data/pcxvar');
  const ct = tp => ((CT[Math.floor(tp / 20000)] || {})[tp] || [])[0] || null, key = n => n.split('/')[0].trim().toLowerCase().replace(/^([a-z]*)0+(\d)/, '$1$2');
  const num = x => { const m = String(x || '').split('/')[0].match(/(\d+)\s*$/); return m ? +m[1] : null; }, RANK = { pokeball: 0, ball: 1, energy: 2, masterball: 3 }, val = (g, ...k) => { for (const i of k) if (g && g[i] > 0) return r2(g[i]); return 0; };
  // Prix d'une version spéciale : même règle que spCol dans index.html (colonne holo du guide pour Poké Ball, Master Ball, Rocket, Cosmos Reverse ; vente isolée incohérente : pas de prix)
  const spx = (g, l, hc) => { if (hc) return g && g[4] > 0 ? r2(g[4]) : 0; if (!g || /^(4th print|1re édition shadowless)/i.test(l || '')) return 0; const ok = v => v > 0 ? v : null, a = ok(g[0]), b = ok(g[4]), fixe = a != null && g[0] === g[1];
    if (b != null && (a == null || /^reverse (pok[ée] ?ball|master ?ball|rocket)|cosmos reverse/i.test(l || '') || (fixe && g[4] !== g[5]))) return r2(b);
    if (fixe && b == null && g[2] >= 5 && g[2] > 8 * a) return 0;
    const v = a ?? ok(g[3]); return v ? r2(v) : 0; };
  return (set, lid, pid) => {
    const k = key(lid), seen = new Set(), sp = ((TV[set] || {})[k] || []).slice().sort((a, b) => b[3] - a[3]).filter(x => !seen.has(x[0] + x[1]) && seen.add(x[0] + x[1]));
    const mid = pid && (META[Math.floor(pid / 20000)] || {})[pid], rows = (mid && (MC[Math.floor(mid / 5000)] || {})[mid]) || [], me = rows.find(r => r[0] === Number(pid));
    const fam = !me || !me[1] ? [] : rows.filter(r => r !== me && r[1] && !/\s(JP|Japanese|Korean|KR|Chinese|Simplified Chinese|Traditional Chinese|CN)$/i.test(r[1])
      && ((r[1].startsWith(me[1] + ' ') && num(r[3]) != null && num(r[3]) === num(me[3]) && /^[a-z]/i.test(r[1].slice(me[1].length + 1))) || (/metal/i.test(`${r[7]}`) && me[2])));
    const px0 = (PX[set] || {})[k] || null, add = VER[`${set}-${lid}`] || [], full = px0 && (!px0.length || px0.some(Array.isArray)), px = full ? [...px0, ...add] : px0;   // ver : versions ajoutées à la main (data/pkmfix.json)
    // Relevé complet de Pokécardex (versions avec leur produit) : prix du produit Cardmarket, rien d'autre à relier
    if (full) return { p: px.map(l => Array.isArray(l) ? [l[0], l[1] || 0, l[2] || 0, l[3] || 0, l[4] === 'n' ? 0 : spx(guide('pkm', l[2]), l[0], l[4] === 'h'), ...(l[4] === 'h' ? [1] : l[4] === 'n' ? [2] : [])] : l) };
    if (!sp.length && !fam.length && !px && !add.length && set !== 'base1') return null;
    // Produit Cardmarket de chaque version : CardTrader, sinon l'ordre V1, V2… quand le nombre de versions correspond
    const adds = pid && (ADD[Math.floor(pid / 20000)] || {})[pid], cm = sp.map(x => ct(x[2])), known = new Set(cm.filter(Boolean)), rest = sp.map((x, i) => i).filter(i => !cm[i]).sort((a, b) => (RANK[sp[a][0]] ?? 4) - (RANK[sp[b][0]] ?? 4));
    if (adds){ const free = adds.filter(i => !known.has(i)); if (free.length === rest.length) rest.forEach((i, z) => { cm[i] = free[z]; }); }
    const o = {}; if (sp.length) o.s = sp.map(([a, l, p, ph], i) => [a, l, p, ph ? 1 : 0, spx(guide('pkm', cm[i]), l), cm[i] || 0]);
    if (add.length) o.s = [...(o.s || []), ...add.map(([l, tp, c, ph]) => ['event', l, tp, ph, spx(guide('pkm', c), l), c])];
    if (me && (fam.length || set === 'base1')) o.f = [me, ...fam].map(r => [r[0], r[1], r[2], r[3], r[4], r[7], val(guide('pkm', r[0]), 0, 1, 3)]);
    if (px) o.p = px; return Object.keys(o).length ? o : null; };
}

/* ---- Pokémon ---- */
try {
  const T = 'https://api.tcgdex.net/v2', [fr, en, sFr, sEn] = await Promise.all([get(`${T}/fr/cards`), get(`${T}/en/cards`), get(`${T}/fr/sets`), get(`${T}/en/sets`)]);
  if (!Array.isArray(fr) || fr.length < 15000 || !Array.isArray(en) || !Array.isArray(sFr)) throw new Error('listes TCGdex incomplètes');
  const POCKET = /^(A\d+[a-z]?|B\d+[a-z]?|P-[A-Z])$/, sid = id => id.slice(0, id.lastIndexOf('-'));
  const frSets = new Set(sFr.map(s => s.id)), enOf = new Map(en.map(c => [c.id, c]));
  const list = [...fr.filter(c => frSets.has(sid(c.id))).map(c => ({ ...c, lang: 'fr' })), ...en.filter(c => !frSets.has(sid(c.id))).map(c => ({ ...c, lang: 'en' }))].filter(c => !POCKET.test(sid(c.id)));
  // data/pkmfix.json (contrôles avec Pokécardex, 28/12) : cartes sorties seulement en anglais, cartes absentes de TCGdex, produits et noms corrigés ; même fichier dans index.html
  const FIX = await load('data/pkmfix.json', {}), del = new Set(FIX.del || []); for (let i = list.length; i--;) if (del.has(list[i].id)) list.splice(i, 1);   // del : cartes en double chez TCGdex
  const have = new Set(list.map(x => x.id)), own = new Map();
  const put = (S, c) => { if (have.has(c.id)) return; have.add(c.id); let i = list.findIndex(x => sid(x.id) === S && String(x.localId).localeCompare(String(c.localId), undefined, { numeric: true }) > 0); if (i < 0){ i = list.findLastIndex(x => sid(x.id) === S) + 1; if (!i) i = list.length; } list.splice(i, 0, c); };
  for (const [S, l] of Object.entries(FIX.en || {})) for (const n of l){ const c = enOf.get(`${S}-${n}`); if (c) put(S, { ...c, lang: 'en' }); }
  for (const [S, l] of Object.entries(FIX.own || {})) for (const x of l){ const id = `${S}-${x.lid}`; if (!have.has(id)){ own.set(id, x); put(S, { id, localId: x.lid, name: x.name, lang: 'en' }); if (x.en) enOf.set(id, { id, name: x.en }); } }
  const src = await load('data/find/pkm-src.json', {}), day = Math.floor(Date.now() / 864e5), h = s => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  // Nouvelles cartes, cartes incomplètes (sans rareté ou sans produit : une fois par semaine), et un trentième des autres
  for (const [id, x] of own) src[id] = ['Promo', (x.types || []).join('/'), x.cat || 'Pokémon', x.illus || '', 0, 0, x.v & 1 ? 0 : 1, x.v & 1 ? 1 : 2];
  const todo = list.filter(c => { if (own.has(c.id)) return false; const s = src[c.id]; return !s || s.length < 8 || ((!s[0] || !s[4]) ? (h(c.id) + day) % 7 === 0 : (h(c.id) + day) % 30 === 0); });
  console.log('Pokémon :', list.length, 'cartes, à lire', todo.length); let bad = 0;
  await pool(todo, 14, async c => { const d = await get(`${T}/${c.lang}/cards/${encodeURIComponent(c.id)}`); if (!d){ bad++; return; }
    const v = d.variants || {}, tp = Object.values((d.pricing && d.pricing.tcgplayer) || {}).map(x => x && x.productId).find(Boolean) || null;
    src[c.id] = [/^(none|sans raret[ée])$/i.test(d.rarity || '') ? '' : d.rarity || '', (d.types || []).join('/'), d.category || '', d.illustrator || '', (d.pricing && d.pricing.cardmarket && d.pricing.cardmarket.idProduct) || 0, tp || 0, v.holo && !v.normal && !v.reverse ? 1 : 0,
      // versions : 1 normale, 2 holo, 4 reverse, 8 1re édition
      (v.normal ? 1 : 0) + (v.holo ? 2 : 0) + (v.reverse ? 4 : 0) + (v.firstEdition || Object.keys((d.pricing && d.pricing.tcgplayer) || {}).some(k => /^1st/i.test(k)) ? 8 : 0)]; });
  if (bad) console.log('non lues', bad);
  const CT = await dir('data/ct/pkm'), sets = dict(), rar = dict(), illus = dict(), typ = dict(), cat = dict(), path = {}, cards = [], prices = [], pids = {}, vers = [], spec = {}, evol = {}, enN = [];
  const V = await versions(CT, FIX.ver || {});
  // Rareté contrôlée avec Pokécardex, par carte ou par extension ; « Rare » dont la version de base est holographique : « Holo Rare » (même règle que pkRar dans index.html)
  const rarOf = (id, S, s) => (FIX.rar || {})[id] || (FIX.rar || {})[S] || (/^rare$/i.test(s[0]) && (((FIX.var || {})[id] || s[7] || 0) & 3) === 2 && !/^(sv|me|30th)/.test(S) ? 'Holo Rare' : s[0]);
  const pathOf = (img, lang) => { const m = String(img || '').match(/\/(?:fr|en)\/([^/]+\/[^/]+)\/[^/]+$/); return m ? m[1] : ''; };
  for (const c of list){ const s = src[c.id]; if (!s) continue; const S = sid(c.id), e = enOf.get(c.id), fi = c.lang === 'fr' && c.image, ei = (c.lang === 'en' && c.image) || (e && e.image);
    path[S] ||= pathOf(fi || ei); const im = (fi ? 1 : 0) + (ei ? 2 : 0);
    // Produit exact d'après CardTrader, sinon celui de TCGdex ; un même produit donné à deux cartes de l'extension n'est juste que pour la première
    const ct = s[5] ? ((CT[Math.floor(s[5] / 20000)] || {})[s[5]] || [])[0] : 0; const fx = (FIX.base || {})[c.id] || []; let pid = fx[0] === -1 ? 0 : fx[0] || ct || s[4]; if (!ct && !fx[0] && pid){ if (pids[S + pid]) pid = 0; else pids[S + pid] = 1; }
    const g = guide('pkm', pid), p = g ? g[0] ?? g[1] ?? g[3] : null;
    cards.push([sets(S), c.localId ?? c.id.slice(S.length + 1), (FIX.name || {})[c.id] || nrj(c.name), rar(rarOf(c.id, S, s)), typ(s[1]), cat(s[2]), illus(s[3]), im + (((FIX.var || {})[c.id] || 0) === 2 || s[6] ? 4 : 0) + (c.lang === 'en' ? 8 : 0), ...(im ? [] : [fx[1] || s[5] || 0])]);
    prices.push(p > 0 ? r2(p) : 0); enN.push((c.lang === 'fr' || (FIX.name || {})[c.id] || own.has(c.id)) && e && e.name && e.name !== ((FIX.name || {})[c.id] || c.name) ? e.name : 0);
    const bits = (FIX.var || {})[c.id] || (/^ecard[23]-H\d+$/.test(c.id) ? 2 : s[7] || 0), rev = bits & 4 && g ? g[4] ?? g[5] : null; vers.push(rev > 0 ? [bits, r2(rev)] : bits);
    const e1 = g ? evo(g[0], g[1]) : 0, e2 = rev > 0 ? evo(g[4], g[5]) : 0; if (e1 || e2) (evol[S] ||= {})[c.localId ?? c.id.slice(S.length + 1)] = e2 ? [e1, e2] : e1;
    const x = V(S, String(c.localId ?? ''), pid); if (x) spec[cards.length - 1] = x; }
  const body = { sets: sets.list(), path: sets.list().map(s => path[s] || ''), rar: rar.list(), typ: typ.list(), cat: cat.list(), illus: illus.list(), c: cards }, v = hash(JSON.stringify(body));
  await writeFile('data/find/pkm.json', JSON.stringify({ v, ...body })); await writeFile('data/find/pkm-p.json', JSON.stringify({ v, p: prices })); await writeFile('data/find/pkm-en.json', JSON.stringify({ v, n: enN })); await writeFile('data/find/pkm-v.json', JSON.stringify({ v, c: vers, s: spec }));
  await writeFile('data/find/pkm-t.json', JSON.stringify(evol));
  await writeFile('data/find/pkm-src.json', JSON.stringify(src));
  console.log('Pokémon :', cards.length, 'cartes ·', prices.filter(Boolean).length, 'prix ·', Object.keys(spec).length, 'avec versions spéciales');
} catch (e){ console.log('Pokémon :', e); }

/* ---- Yu-Gi-Oh! ---- */
try {
  const Y = 'https://db.ygoprodeck.com/api/v7/cardinfo.php', [A, F] = [await get(Y), await get(Y + '?language=fr')];
  if (!A || !A.data || A.data.length < 10000) throw new Error('liste YGOPRODeck incomplète');
  const frName = new Map(((F && F.data) || []).map(c => [c.id, c.name])), norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const dec = n => String(n).replace(/&apos;|&#0?39;/g, "'").replace(/&amp;/g, '&'), sets = dict(), rar = dict(), type = dict(), race = dict(), attr = dict(), cards = [];
  const S = await dir('data/yp/s'), shard = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 64; };
  // Extensions françaises à sigle propre (LDD) : data/yfrs.json
  const YF = await load('data/yfrs.json', {}), byId = new Map(A.data.map(c => [String(c.id), c]));
  for (const s of Object.values(YF)) for (const [id, l] of Object.entries(s.c)){ const c = byId.get(id); if (c) (c.card_sets ||= []).push(...l.map(x => ({ set_name: s.name, set_code: x[0], set_rarity: x[1] }))); }
  // Cartes oubliées par YGOPRODeck dans une extension (Duelist's Advance…) : data/ymiss.json
  for (const [n, s] of Object.entries(await load('data/ymiss.json', {}))) for (const [id, l] of Object.entries(s)){ const c = byId.get(id); if (c) for (const x of l) if (!(c.card_sets || []).some(q => dec(q.set_name) === n && q.set_code === x[0] && q.set_rarity === x[1])) (c.card_sets ||= []).push({ set_name: n, set_code: x[0], set_rarity: x[1] }); }
  // Tirages régionaux et rééditions du 25e anniversaire (data/yreg.json) : remplacent les numéros de YGOPRODeck dans ces extensions
  const YR = await load('data/yreg.json', {}); for (const c of A.data) if (c.card_sets) c.card_sets = c.card_sets.filter(s => !YR[dec(s.set_name)]);
  for (const [n, s] of Object.entries(YR)) for (const [id, l] of Object.entries(s.c)){ const c = byId.get(id); if (c) (c.card_sets ||= []).push(...l.map(x => ({ set_name: n, set_code: x[0], set_rarity: x[1] }))); }
  for (const c of A.data) if (c.card_sets) c.card_sets = c.card_sets.filter(s => !/^GTP2-/.test(s.set_code));   // faute de frappe de YGOPRODeck pour GFP2 (carte en double)
  for (const c of A.data){ if (!(c.card_sets || []).length) continue;
    const pr = c.card_sets.map(s => { const n = dec(s.set_name), L = /promotional card|prize card|subscription bonus/i.test(n) ? null : ((S[shard(`Set Card Lists:${n} (TCG-EN)`)] || {})[`Set Card Lists:${n} (TCG-EN)`] || {})[s.set_code], r = norm(s.set_rarity);
      const ea = L && (L[1] || []).includes(r) ? ((L[0] || []).includes(r) ? 2 : 1) : 0; return [sets(s.set_name), s.set_code, rar(s.set_rarity), ...(ea ? [ea] : [])]; });
    cards.push([c.id, c.name, frName.get(c.id) || 0, type(c.type), race(c.race), attr(c.attribute), c.linkval ? 'l' + c.linkval : c.level ?? 0, pr]); }
  const body = { sets: sets.list(), rar: rar.list(), type: type.list(), race: race.list(), attr: attr.list(), c: cards }, v = hash(JSON.stringify(body));
  await writeFile('data/find/ygo.json', JSON.stringify({ v, ...body }));
  // Prix : produit Cardmarket exact (TCGplayer → CardTrader), sinon produit relié au code (data/cmy), sinon TCGplayer converti ; mêmes règles que ygCmOf dans index.html
  const TP = await dir('data/tcgp'), TX = await dir('data/tcgpx'), CY = await dir('data/cmy'), CT = await dir('data/ct/ygo'), fx = await load('data/fx.json', {}), FX = Number(fx.usdEur) || 0.92;
  const REN = { prismaticcollectorsrare: 'collectorsrare', prismaticultimaterare: 'ultimaterare', ultrapharaohsrare: 'ultrararepharaohsrare', secretpharaohsrare: 'secretrarepharaohsrare' };
  const ren = m => Object.fromEntries(Object.entries(m || {}).map(([k, x]) => { const a = k.split('|'); if (REN[a[1]]) a[1] = REN[a[1]]; return [a.join('|'), x]; }));
  const pr = dict(), out = {}, evol = {}; let n = 0; const best = g => g ? g[0] ?? g[1] ?? g[3] : null;
  for (const pre of new Set([...Object.keys(TP), ...Object.keys(TX), ...Object.keys(CY)])){ const tp = ren(TP[pre]), tx = ren(TX[pre]), cy = CY[pre] || {}, by = {};
    for (const k of Object.keys(cy)) (by[k.split('|')[0]] ||= []).push(k);
    for (const k of new Set([...Object.keys(tp), ...Object.keys(tx), ...Object.keys(cy)])){ const [code, r, ea] = k.split('|'), t = tp[k], cm = t ? ((CT[Math.floor(t / 20000)] || {})[t] || [])[0] : 0; let p = null, ev = 0, key = r + (ea ? '|EA' : '');
      if (cm){ const g = guide('ygo', cm); p = best(g); if (g) ev = evo(g[0], g[1]); } else { const ks = by[code] || [];
        if (ks.length === 1){ const g = cy[ks[0]]; p = best(g); ev = evo(g[0], g[1]); if (/\|(new|reprint|\d+)$/.test(ks[0])) key = '*'; else if (ks[0] !== k) p = null; }
        else if (cy[k] && cy[k][5]){ const g = cy[k]; p = best(g); ev = evo(g[0], g[1]); }
        if (!(p > 0) && !(ks.length === 1 && ks[0] === k) && tx[k] && tx[k][0] > 0) { p = tx[k][0] * FX; ev = 0; } }
      if (!(p > 0)) continue; const o = (out[pre] ||= {}), c = code.slice(pre.length + 1); (o[c] ||= []).push(pr(key), r2(p)); n++; if (ev) ((evol[pre] ||= {})[c] ||= []).push(pr(key), ev); } }
  for (const [ab, s] of Object.entries(YF)) for (const l of Object.values(s.c)) for (const [code, r, cm] of l){ const g = cm ? guide('ygo', cm) : null, p = best(g); if (!(p > 0)) continue; const c = code.slice(ab.length + 1), ev = evo(g[0], g[1]);
    ((out[ab] ||= {})[c] ||= []).push(pr(norm(r)), r2(p)); n++; if (ev) ((evol[ab] ||= {})[c] ||= []).push(pr(norm(r)), ev); }
  // Tirages d'une même extension et rééditions (data/yreg.json) : prix sous « LOB~ » et « LOB~25 », car LOB-EN005 existe dans les deux
  for (const s of Object.values(YR)) for (const l of Object.values(s.c)) for (const [code, r, cm] of l){ const g = cm ? guide('ygo', cm) : null, p = best(g); if (!(p > 0)) continue; const c = code.slice(s.ab.length + 1), ev = evo(g[0], g[1]), ab = s.px;
    ((out[ab] ||= {})[c] ||= []).push(pr(norm(r)), r2(p)); n++; if (ev) ((evol[ab] ||= {})[c] ||= []).push(pr(norm(r)), ev); }
  // Couleurs et illustrations d'un même numéro (data/yalt.json) : prix sous « RA03~vb »
  for (const [k, l] of Object.entries(await load('data/yalt.json', {}))) for (const [alt, , , cm] of l){ if (!alt || !cm) continue; const g = guide('ygo', cm), p = best(g), [code, r] = k.split('|'), i = code.indexOf('-'), ab = code.slice(0, i) + '~' + alt, c = code.slice(i + 1); if (!(p > 0)) continue; const ev = evo(g[0], g[1]);
    ((out[ab] ||= {})[c] ||= []).push(pr(r), r2(p)); n++; if (ev) ((evol[ab] ||= {})[c] ||= []).push(pr(r), ev); }
  await writeFile('data/find/ygo-p.json', JSON.stringify({ rar: pr.list(), p: out })); await writeFile('data/find/ygo-t.json', JSON.stringify({ rar: pr.list(), p: evol }));
  console.log('Yu-Gi-Oh! :', cards.length, 'cartes ·', n, 'prix · français', frName.size, '· FX', FX);
} catch (e){ console.log('Yu-Gi-Oh! :', e); }
