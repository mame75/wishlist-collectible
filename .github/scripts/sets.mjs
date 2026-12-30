// Copie quotidienne, sur le site, de ce que TCGdex et YGOPRODeck disent des extensions (28/12/2026, accord d'Ivan) → data/sets
//   idx.json : listes d'extensions (fr, en, ja), séries (fr, en), en-tête de chaque extension (date, sigle, première image), extensions Yu-Gi-Oh!
//   <langue>/<extension>.json : extension complète avec sa liste de cartes, au même format que TCGdex
// Le site lit ces fichiers à la place des deux bases (API.getJSON dans index.html), qui ne servent plus qu'en secours. Une réponse manquante garde le fichier de la veille.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const UA = { 'User-Agent': 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)' }, wait = ms => new Promise(r => setTimeout(r, ms)), T = 'https://api.tcgdex.net/v2/';
const get = async u => { for (let i = 0; i < 4; i++){ try { const r = await fetch(u, { headers: UA }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch {} await wait(1500 * (i + 1)); } return undefined; };
const pool = async (l, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await f(l[i++]); })); };
const old = JSON.parse(await readFile('data/sets/idx.json', 'utf8').catch(() => '{}')), O = { sets: {}, series: {}, heads: {}, ygo: old.ygo || [] };
const POCKET = /^(A\d+[a-z]?|B\d+[a-z]?|P-[A-Z])$/, MIN = { fr: 150, en: 150, ja: 150 }, enc = encodeURIComponent, brief = s => ({ id: s.id, name: s.name, ...(s.logo ? { logo: s.logo } : {}), ...(s.symbol ? { symbol: s.symbol } : {}), cardCount: s.cardCount });
const FX = JSON.parse(await readFile('data/pkmfix.json', 'utf8').catch(() => '{}')), DEL = new Set(FX.del || []);   // del : cartes en double chez TCGdex
for (const l of ['fr', 'en', 'ja']){
  const sets = await get(`${T}${l}/sets`), prev = (old.sets || {})[l] || []; if (!Array.isArray(sets) || sets.length < Math.max(MIN[l], prev.length * .9)){ console.log(l, 'liste incomplète, on garde la veille', sets && sets.length); O.sets[l] = prev; O.series[l] = (old.series || {})[l]; O.heads[l] = (old.heads || {})[l] || {}; continue; }
  const XT = {};
  O.sets[l] = sets.map(brief); O.heads[l] = {}; await mkdir(`data/sets/${l}`, { recursive: true }); let n = 0, bad = 0;
  await pool(sets.filter(s => !POCKET.test(s.id)), 10, async s => { const d = await get(`${T}${l}/sets/${enc(s.id)}`); if (!d || !d.id){ bad++; const h = ((old.heads || {})[l] || {})[s.id]; if (h) O.heads[l][s.id] = h; return; }
    // Cartes d'une autre extension glissées dans la liste (Arceus AR1 à AR9 dans Vainqueurs Suprêmes, en français) : retirées, et ôtées du total
    const own = (d.cards || []).filter(c => !POCKET.test(c.id.slice(0, c.id.lastIndexOf('-'))) && c.id.startsWith(s.id + '-') && !DEL.has(c.id)), xtra = (d.cards || []).length - own.length;
    if (xtra && own.length) XT[s.id] = xtra;
    if (xtra && own.length) for (const x of [d, ...O.sets[l].filter(x => x.id === s.id)]) if (x.cardCount) x.cardCount = { ...x.cardCount, total: x.cardCount.total - xtra };
    const cards = (own.length ? own : d.cards || []).map(c => ({ id: c.id, localId: c.localId, name: c.name, ...(c.image ? { image: c.image } : {}) })), h = { ...brief(d), ...(d.releaseDate ? { releaseDate: d.releaseDate } : {}), ...(d.abbreviation ? { abbreviation: d.abbreviation } : {}) }, one = cards.find(c => c.image);
    O.heads[l][s.id] = { ...h, cards: one ? [one] : [] }; await writeFile(`data/sets/${l}/${enc(s.id)}.json`, JSON.stringify({ ...h, cards })); n += cards.length; });
  // tot : nombre de cartes corrigé (Mon Premier Combat : 48 chez TCGdex, versions comprises, pour 34 cartes)
  const TOT = x => (FX.tot || {})[x.id] && x.cardCount ? { ...x, cardCount: { ...x.cardCount, total: FX.tot[x.id], official: FX.tot[x.id] } } : x;
  O.sets[l] = O.sets[l].map(TOT); for (const k of Object.keys(FX.tot || {})) if (O.heads[l][k]) O.heads[l][k] = TOT(O.heads[l][k]);
  O.heads[l] = Object.fromEntries(Object.entries(O.heads[l]).sort((a, b) => a[0] < b[0] ? -1 : 1));
  if (l !== 'ja'){ const L = await get(`${T}${l}/series`), D = {}; if (Array.isArray(L)) await pool(L.filter(s => s.id !== 'tcgp'), 6, async s => { const d = await get(`${T}${l}/series/${enc(s.id)}`); if (d) D[s.id] = { id: d.id, name: d.name, logo: d.logo, releaseDate: d.releaseDate, sets: (d.sets || []).map(brief).map(x => XT[x.id] && x.cardCount ? { ...x, cardCount: { ...x.cardCount, total: x.cardCount.total - XT[x.id] } } : x).map(TOT) }; });
    const ok = Array.isArray(L) && L.filter(s => s.id !== 'tcgp').every(s => D[s.id]); if (!ok) console.log(l, 'séries incomplètes'); O.series[l] = ok ? { list: L.map(s => ({ id: s.id, name: s.name })), d: Object.fromEntries(L.filter(s => D[s.id]).map(s => [s.id, D[s.id]])) } : (old.series || {})[l]; }
  console.log(l, sets.length, 'extensions ·', Object.keys(O.heads[l]).length, 'en-têtes ·', n, 'cartes · non lues', bad); }
// Cartes sorties seulement en anglais ou absentes de TCGdex (data/pkmfix.json, contrôles avec Pokécardex, 28/12) : ajoutées à la liste française
{ const F = JSON.parse(await readFile('data/pkmfix.json', 'utf8').catch(() => '{}')), rd = async (l, s) => JSON.parse(await readFile(`data/sets/${l}/${s}.json`, 'utf8').catch(() => 'null'));
  // Extensions absentes de TCGdex (set) : créées avec leurs cartes (own), dans leur série ; ignorées si TCGdex les ajoute un jour
  for (const [s, x] of Object.entries(F.set || {})){ if (O.sets.fr.some(y => y.id === s && !y.own)) continue; const n = (F.own[s] || []).length, b = { id: s, name: x.name, cardCount: { official: x.official || n, total: n } }, h = { ...b, releaseDate: x.date, ...(x.ab ? { abbreviation: { official: x.ab } } : {}) }, d = (((O.series || {}).fr || {}).d || {})[x.serie];
    O.sets.fr = [...O.sets.fr.filter(y => y.id !== s), { ...b, own: 1 }]; O.heads.fr[s] = { ...h, cards: [] }; if (d) d.sets = [...d.sets.filter(y => y.id !== s), b]; await writeFile(`data/sets/fr/${s}.json`, JSON.stringify({ ...h, cards: [] })); }
  for (const s of new Set([...Object.keys(F.en || {}), ...Object.keys(F.own || {}), ...Object.keys(F.rar || {})])){ const f = await rd('fr', s), e = await rd('en', s); if (!f) continue; const add = c => { if (c && !f.cards.some(x => x.id === c.id)) f.cards.push(c); };
    for (const n of (F.en || {})[s] || []) add(((e || {}).cards || []).find(x => x.localId === n)); for (const x of (F.own || {})[s] || []) add({ id: `${s}-${x.lid}`, localId: x.lid, name: x.name });
    f.cards.sort((a, b) => String(a.localId).localeCompare(String(b.localId), undefined, { numeric: true })); const h = [f, ...O.sets.fr.filter(x => x.id === s), ...(O.heads.fr[s] ? [O.heads.fr[s]] : []), ...Object.values(((O.series || {}).fr || {}).d || {}).flatMap(d => (d.sets || []).filter(x => x.id === s))]; for (const x of h) if (x.cardCount) x.cardCount = { ...x.cardCount, total: Math.max(x.cardCount.total || 0, f.cards.length) };
    await writeFile(`data/sets/fr/${s}.json`, JSON.stringify(f)); } }
const Y = await get('https://db.ygoprodeck.com/api/v7/cardsets.php'); if (Array.isArray(Y) && Y.length > 900) O.ygo = Y.map(x => [x.set_name, x.set_code, x.num_of_cards, x.tcg_date || '', x.set_image || 0]); else console.log('Yu-Gi-Oh! : liste incomplète, on garde la veille');
console.log('Yu-Gi-Oh! :', O.ygo.length, 'extensions'); if (Y && Y[0]) console.log(JSON.stringify(Y[0]));
await writeFile('data/sets/idx.json', JSON.stringify(O));
