// Page « Recherche » (26/12/2026, demande d'Ivan) : liste de toutes les cartes internationales des deux jeux → data/find.
//   pkm.json  : cartes Pokémon (TCGdex) · pkm-p.json : leurs prix · ygo.json : cartes Yu-Gi-Oh! (YGOPRODeck) · ygo-p.json : prix de chaque impression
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
const r2 = v => v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100, hash = s => createHash('md5').update(s).digest('hex').slice(0, 10);
await mkdir('data/find', { recursive: true });
const G = await dir('data/cmpg'), guide = (g, pid) => pid ? (G[`${g}-${Math.floor(pid / 20000)}`] || {})[pid] || null : null;

/* ---- Pokémon ---- */
try {
  const T = 'https://api.tcgdex.net/v2', [fr, en, sFr, sEn] = await Promise.all([get(`${T}/fr/cards`), get(`${T}/en/cards`), get(`${T}/fr/sets`), get(`${T}/en/sets`)]);
  if (!Array.isArray(fr) || fr.length < 15000 || !Array.isArray(en) || !Array.isArray(sFr)) throw new Error('listes TCGdex incomplètes');
  const POCKET = /^(A\d+[a-z]?|B\d+[a-z]?|P-[A-Z])$/, sid = id => id.slice(0, id.lastIndexOf('-'));
  const frSets = new Set(sFr.map(s => s.id)), enOf = new Map(en.map(c => [c.id, c]));
  const list = [...fr.map(c => ({ ...c, lang: 'fr' })), ...en.filter(c => !frSets.has(sid(c.id))).map(c => ({ ...c, lang: 'en' }))].filter(c => !POCKET.test(sid(c.id)));
  const src = await load('data/find/pkm-src.json', {}), day = Math.floor(Date.now() / 864e5), h = s => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  // Nouvelles cartes, cartes incomplètes (sans rareté ou sans produit : une fois par semaine), et un trentième des autres
  const todo = list.filter(c => { const s = src[c.id]; return !s || ((!s[0] || !s[4]) ? (h(c.id) + day) % 7 === 0 : (h(c.id) + day) % 30 === 0); });
  console.log('Pokémon :', list.length, 'cartes, à lire', todo.length); let bad = 0;
  await pool(todo, 14, async c => { const d = await get(`${T}/${c.lang}/cards/${encodeURIComponent(c.id)}`); if (!d){ bad++; return; }
    const v = d.variants || {}, tp = Object.values((d.pricing && d.pricing.tcgplayer) || {}).map(x => x && x.productId).find(Boolean) || null;
    src[c.id] = [/^(none|sans raret[ée])$/i.test(d.rarity || '') ? '' : d.rarity || '', (d.types || []).join('/'), d.category || '', d.illustrator || '', (d.pricing && d.pricing.cardmarket && d.pricing.cardmarket.idProduct) || 0, tp || 0, v.holo && !v.normal && !v.reverse ? 1 : 0]; });
  if (bad) console.log('non lues', bad);
  const CT = await dir('data/ct/pkm'), sets = dict(), rar = dict(), illus = dict(), typ = dict(), cat = dict(), path = {}, cards = [], prices = [], pids = {};
  const pathOf = (img, lang) => { const m = String(img || '').match(/\/(?:fr|en)\/([^/]+\/[^/]+)\/[^/]+$/); return m ? m[1] : ''; };
  for (const c of list){ const s = src[c.id]; if (!s) continue; const S = sid(c.id), e = enOf.get(c.id), fi = c.lang === 'fr' && c.image, ei = (c.lang === 'en' && c.image) || (e && e.image);
    path[S] ||= pathOf(fi || ei); const im = (fi ? 1 : 0) + (ei ? 2 : 0);
    // Produit exact d'après CardTrader, sinon celui de TCGdex ; un même produit donné à deux cartes de l'extension n'est juste que pour la première
    const ct = s[5] ? ((CT[Math.floor(s[5] / 20000)] || {})[s[5]] || [])[0] : 0; let pid = ct || s[4]; if (!ct && pid){ if (pids[S + pid]) pid = 0; else pids[S + pid] = 1; }
    const g = guide('pkm', pid), p = g ? g[0] ?? g[1] ?? g[3] : null;
    cards.push([sets(S), c.localId ?? c.id.slice(S.length + 1), c.name, rar(s[0]), typ(s[1]), cat(s[2]), illus(s[3]), im + (s[6] ? 4 : 0) + (c.lang === 'en' ? 8 : 0), ...(im ? [] : [s[5] || 0])]);
    prices.push(p > 0 ? r2(p) : 0); }
  const body = { sets: sets.list(), path: sets.list().map(s => path[s] || ''), rar: rar.list(), typ: typ.list(), cat: cat.list(), illus: illus.list(), c: cards }, v = hash(JSON.stringify(body));
  await writeFile('data/find/pkm.json', JSON.stringify({ v, ...body })); await writeFile('data/find/pkm-p.json', JSON.stringify({ v, p: prices })); await writeFile('data/find/pkm-src.json', JSON.stringify(src));
  console.log('Pokémon :', cards.length, 'cartes ·', prices.filter(Boolean).length, 'prix');
} catch (e){ console.log('Pokémon :', e); }

/* ---- Yu-Gi-Oh! ---- */
try {
  const Y = 'https://db.ygoprodeck.com/api/v7/cardinfo.php', [A, F] = [await get(Y), await get(Y + '?language=fr')];
  if (!A || !A.data || A.data.length < 10000) throw new Error('liste YGOPRODeck incomplète');
  const frName = new Map(((F && F.data) || []).map(c => [c.id, c.name])), norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const dec = n => String(n).replace(/&apos;|&#0?39;/g, "'").replace(/&amp;/g, '&'), sets = dict(), rar = dict(), type = dict(), race = dict(), attr = dict(), cards = [];
  const S = await dir('data/yp/s'), shard = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 64; };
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
  const pr = dict(), out = {}; let n = 0; const best = g => g ? g[0] ?? g[1] ?? g[3] : null;
  for (const pre of new Set([...Object.keys(TP), ...Object.keys(TX), ...Object.keys(CY)])){ const tp = ren(TP[pre]), tx = ren(TX[pre]), cy = CY[pre] || {}, by = {};
    for (const k of Object.keys(cy)) (by[k.split('|')[0]] ||= []).push(k);
    for (const k of new Set([...Object.keys(tp), ...Object.keys(tx), ...Object.keys(cy)])){ const [code, r, ea] = k.split('|'), t = tp[k], cm = t ? ((CT[Math.floor(t / 20000)] || {})[t] || [])[0] : 0; let p = null, key = r + (ea ? '|EA' : '');
      if (cm) p = best(guide('ygo', cm)); else { const ks = by[code] || [];
        if (ks.length === 1){ p = best(cy[ks[0]]); if (/\|(new|reprint|\d+)$/.test(ks[0])) key = '*'; else if (ks[0] !== k) p = null; }
        if (!(p > 0) && !(ks.length === 1 && ks[0] === k) && tx[k] && tx[k][0] > 0) p = tx[k][0] * FX; }
      if (!(p > 0)) continue; const o = (out[pre] ||= {}), c = code.slice(pre.length + 1); (o[c] ||= []).push(pr(key), r2(p)); n++; } }
  await writeFile('data/find/ygo-p.json', JSON.stringify({ rar: pr.list(), p: out }));
  console.log('Yu-Gi-Oh! :', cards.length, 'cartes ·', n, 'prix · français', frName.size, '· FX', FX);
} catch (e){ console.log('Yu-Gi-Oh! :', e); }
