// Construit data/trending.json : cartes Pokémon et Yu-Gi-Oh! des extensions récentes dont le prix TCGplayer monte.
// Source : tcgcsv.com (copie publique du catalogue TCGplayer) et ses archives de prix quotidiennes
// (prix du marché aujourd'hui comparé à il y a 7 jours). Chaque carte est reliée à nos bases (TCGdex / YGOPRODeck)
// pour ouvrir sa page sur le site.
import { writeFile, readFile, mkdir, rm, readdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';
const UA = { 'user-agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url){
  for (let i = 0; i < 4; i++){
    try { const r = await fetch(url, { headers: UA }); if (r.ok) return await r.json(); if (r.status === 400 || r.status === 404) return null; } catch {}
    await sleep(1200 * (i + 1));
  }
  return null;
}
const day = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
// Taux de change dollar → euro (Banque centrale européenne), pour afficher les prix TCGplayer en euros
let usdEur = null;
try {
  const x = await (await fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { headers: UA })).text();
  const m = x.match(/currency=['"]USD['"]\s+rate=['"]([\d.]+)['"]/);
  if (m) usdEur = 1 / parseFloat(m[1]);
} catch {}
if (!usdEur){ const prev = JSON.parse(await readFile('data/fx.json', 'utf8').catch(() => '{}')); usdEur = prev.usdEur || 0.92; }
const toEur = v => Math.round(v * usdEur * 100) / 100;
const TCG = 'https://tcgcsv.com/tcgplayer';
const MIN = 2;   // prix minimum ($) pour éviter le bruit des cartes communes

// ---- Archives de prix : la plus récente disponible et celle d'une semaine avant
async function archive(date){
  const f = `/tmp/prices-${date}.7z`;
  try {
    const r = await fetch(`https://tcgcsv.com/archive/tcgplayer/prices-${date}.ppmd.7z`, { headers: UA });
    if (!r.ok) return null;
    await writeFile(f, Buffer.from(await r.arrayBuffer()));
    execSync(`7z x -y -o/tmp/arch ${f}`, { stdio: "ignore" });
    return date;
  } catch { return null; }
}
let now = null, then = null;
for (let d = 0; d < 4 && !now; d++) now = await archive(day(d));
if (!now) throw new Error('aucune archive de prix récente');
const nowDate = new Date(now + 'T00:00:00Z').getTime();
for (let d = 7; d < 10 && !then; d++) then = await archive(new Date(nowDate - d * 864e5).toISOString().slice(0, 10));
console.log('archives :', now, then);
async function prices(date, cat, group){
  if (!date) return {};
  const j = JSON.parse(await readFile(`/tmp/arch/${date}/${cat}/${group}/prices`, 'utf8').catch(() => '{}'));
  const out = {};
  for (const p of j.results || []) if (p.marketPrice > 0) out[`${p.productId}|${p.subTypeName}`] = p.marketPrice;
  return out;
}

// ---- Cartes des extensions récentes qui montent
// Extensions récentes d'après nos bases (dates de sortie fiables), retrouvées par leur nom chez TCGplayer
const n = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function recentNames(cat){
  if (cat === 3){
    const sets = (await get('https://api.tcgdex.net/v2/en/sets')) || [];
    const det = [];
    for (const s of sets.slice(-20)){ const d = await get(`https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(s.id)}`); if (d) det.push(d); }
    return det.filter(d => d.releaseDate && d.releaseDate <= now && (d.cardCount && d.cardCount.official) >= 60)
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)).slice(0, 6).map(d => ({ name: d.name, tid: d.id }));
  }
  const ys = (await get('https://db.ygoprodeck.com/api/v7/cardsets.php')) || [];
  return ys.filter(s => s.tcg_date && s.tcg_date <= now && s.num_of_cards >= 20)
    .sort((a, b) => b.tcg_date.localeCompare(a.tcg_date)).slice(0, 8).map(s => ({ name: s.set_name }));
}
const stats = {};
async function movers(cat){
  const groups = ((await get(`${TCG}/${cat}/groups`)) || {}).results || [];
  let names = await recentNames(cat);
  if (!names.length){ await sleep(5000); names = await recentNames(cat); }   // base momentanément injoignable : on réessaie
  // « ME02: Phantasmal Flames » ↔ « Phantasmal Flames »
  const recent = names.map(x => { const g = groups.find(g => n(g.name) === n(x.name)) || groups.find(g => n(g.name).endsWith(' ' + n(x.name)));
    return g && { ...g, tid: x.tid }; }).filter(Boolean);
  stats[cat] = { names: names.map(x => x.name), groups: recent.map(g => g.name), cards: 0 };
  const list = [];
  for (const g of recent){
    const [prods, pNow, pThen] = await Promise.all([get(`${TCG}/${cat}/${g.groupId}/products`), prices(now, cat, g.groupId), prices(then, cat, g.groupId)]);
    for (const p of (prods && prods.results) || []){
      const ex = Object.fromEntries((p.extendedData || []).map(e => [e.name, e.value]));
      if (!ex.Number || !ex.Rarity) continue;   // pas une carte (booster, coffret…)
      // Version la plus chère de la carte (normale, holo, 1re édition…)
      let best = null;
      for (const [k, v] of Object.entries(pNow)){
        if (!k.startsWith(p.productId + '|')) continue;
        const old = pThen[k];
        if (!best || v > best.price) best = { price: v, old, change: old ? v / old - 1 : null, sub: k.split('|')[1] };
      }
      if (!best || best.change == null || Math.max(best.price, best.old) < MIN) continue;
      stats[cat].cards++;
      list.push({ pid: p.productId, pimg: p.imageCount > 0, tid: g.tid, ea: /extended art/i.test(p.name), name: p.name, number: String(ex.Number), rarity: ex.Rarity, set: g.name, ...best });
    }
    console.log(cat, g.name);
  }
  list.sort((a, b) => b.change - a.change);
  return { up: list.filter(c => c.change >= .01 && c.price >= MIN).slice(0, 60), down: list.filter(c => c.change <= -.01).reverse().slice(0, 60) };
}

// ---- Liens avec nos bases
// « Mega Golurk ex - 137/103 », « Rainbow Bridge Bifrost (Starlight Rare) » → nom de la carte
// (« Mew - R/RGB » : numéro fait de lettres, carte à lettre de la Collection 30ᵉ anniversaire)
const clean = s => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+-\s+[A-Z0-9]+\/[A-Z0-9]+\s*$/i, '').replace(/\s+/g, ' ').trim();
async function linkYgo(c){
  const s = await get(`https://db.ygoprodeck.com/api/v7/cardsetsinfo.php?setcode=${encodeURIComponent(c.number)}`);
  return s && s.id ? { id: s.id } : null;
}
async function linkPkm(c){
  const num = c.number.split('/')[0].replace(/^0+(?=\d)/, '');
  const all = await get(`https://api.tcgdex.net/v2/en/cards?name=eq:${encodeURIComponent(clean(c.name))}`);
  const eqNum = (x, y) => /^\d+$/.test(x) && /^\d+$/.test(y) ? Number(x) === Number(y) : String(x).toUpperCase() === String(y).toUpperCase();
  const list = (Array.isArray(all) ? all : []).filter(b => eqNum(b.localId, num));
  if (!list.length) return null;
  const same = c.tid && list.find(b => b.id.startsWith(c.tid + '-'));   // même extension que chez TCGplayer
  if (same || list.length === 1) return { id: (same || list[0]).id };
  // Plusieurs extensions : celle dont le nom ressemble à l'extension TCGplayer
  const words = s => new Set(String(s).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2));
  const gw = words(c.set);
  let best = null, score = -1;
  for (const b of list.slice(0, 8)){
    const d = await get(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(b.id)}`);
    const sw = words(d && d.set && d.set.name);
    const sc = [...sw].filter(w => gw.has(w)).length;
    if (sc > score){ score = sc; best = b.id; }
  }
  return best ? { id: best } : null;
}

const out = [];
for (const [cat, game, link] of [[3, 'pkm', linkPkm], [2, 'ygo', linkYgo]]){
  const M = await movers(cat);
  // 25 plus fortes hausses et 25 plus fortes baisses par jeu (26/12, demande d'Ivan) ; la page garde les 25 premières des deux jeux réunis
  for (const dir of ['up', 'down']){ const seen = new Set(); let k = 0;
  for (const c of M[dir]){
    if (k >= 25) break;
    const l = await link(c).catch(() => null);
    const key = l ? l.id : clean(c.name);
    if (seen.has(key)) continue;   // une seule fois par carte (la rareté qui monte le plus)
    seen.add(key); k++;
    out.push({ game, id: l ? l.id : null, q: clean(c.name), name: clean(c.name), set: c.set, rarity: c.rarity, number: c.number, ea: c.ea, sub: c.sub, tid: c.tid || null,
      img: c.pimg ? `https://tcgplayer-cdn.tcgplayer.com/product/${c.pid}_400w.jpg` : null, usd: Math.round(c.price * 100) / 100,
      fb: game === 'ygo' && l ? `https://images.ygoprodeck.com/images/cards_small/${l.id}.jpg` : null, price: toEur(c.price), cur: 'EUR', change: c.change, dir });
  } }
}
// Noms français quand ils existent
// Extension Pokémon en français avec son sigle officiel (« OBF: Flammes Obsidiennes »)
async function frSet(c, setId){
  const s = await get(`https://api.tcgdex.net/v2/fr/sets/${encodeURIComponent(setId)}`);
  const ab = s && s.abbreviation ? (s.abbreviation.official || s.abbreviation.localized || '') : '';
  if (s && s.name) c.set = ab && !s.name.startsWith(ab) ? `${ab}: ${s.name}` : s.name;
}
const fr = async c => {
  if (!c.id){ if (c.game === 'pkm' && c.tid) await frSet(c, c.tid); return; }
  if (c.game === 'pkm'){ const d = await get(`https://api.tcgdex.net/v2/fr/cards/${encodeURIComponent(c.id)}`);
    if (d && d.name) c.name = d.name; if (d && d.image) c.fb = d.image + '/low.webp';
    if (d && d.set && d.set.id) await frSet(c, d.set.id); }
  else { const d = await get(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${c.id}&language=fr`) || await get(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${c.id}`);
    if (d && d.data && d.data[0]) c.name = d.data[0].name; }
};
for (const c of out){ await fr(c).catch(() => {}); if (!c.img){ c.img = c.fb; c.fb = null; } }   // pas de photo TCGplayer : visuel de nos bases
// Si un jeu n'a rien donné aujourd'hui (base injoignable), on garde ses tendances de la veille
const prev = JSON.parse(await readFile('data/trending.json', 'utf8').catch(() => '{}')).cards || [];
const cards = ['pkm', 'ygo'].flatMap(g => { const l = out.filter(c => c.game === g); return l.length ? l : prev.filter(c => c.game === g); });
await mkdir('data', { recursive: true });
await writeFile('data/fx.json', JSON.stringify({ usdEur, date: new Date().toISOString().slice(0, 10) }));
await writeFile('data/trending.json', JSON.stringify({ updated: new Date().toISOString(), source: 'TCGplayer', from: then, to: now, stats, cards }));
await rm('data/history-ygo.json', { force: true });

// ---- Prix TCGplayer de toutes les impressions Yu-Gi-Oh! : data/tcgpx/<PRÉFIXE>.json
// « CODE|rareté[|EA] » → [prix du marché ($), évolution sur 7 jours] — même clé que data/tcgp (photos)
const pidMap = {};
for (const f of await readdir('data/tcgp').catch(() => [])){
  const m = JSON.parse(await readFile('data/tcgp/' + f, 'utf8').catch(() => '{}'));
  for (const [k, pid] of Object.entries(m)) pidMap[pid] = [f.replace(/\.json$/, ''), k];
}
async function readAll(date){
  const out = {}; if (!date) return out;
  const base = `/tmp/arch/${date}/2`;
  for (const g of await readdir(base).catch(() => [])){
    const j = JSON.parse(await readFile(`${base}/${g}/prices`, 'utf8').catch(() => '{}'));
    for (const p of j.results || []) if (p.marketPrice > 0) (out[p.productId] ||= {})[p.subTypeName] = p.marketPrice;
  }
  return out;
}
const A = await readAll(now), B = await readAll(then), px = {};
for (const [pid, subs] of Object.entries(A)){
  const m = pidMap[pid]; if (!m) continue;
  const [sub, v] = Object.entries(subs).sort((a, b) => b[1] - a[1])[0];   // version la plus chère (1re édition…)
  const old = B[pid] && B[pid][sub];
  (px[m[0]] ||= {})[m[1]] = [Math.round(v * 100) / 100, old ? Math.round((v / old - 1) * 1000) / 1000 : null];
}
await rm('data/tcgpx', { recursive: true, force: true });
await mkdir('data/tcgpx', { recursive: true });
for (const [pre, m] of Object.entries(px)) await writeFile(`data/tcgpx/${pre}.json`, JSON.stringify(m));
console.log('prix Yu-Gi-Oh! :', Object.keys(px).length, 'extensions');

// ---- Prix TCGplayer de tous les produits Pokémon : data/tcgpp/<tranche>.json (n° de produit → [prix ($), évolution 7 j])
// Même calcul que les tuiles tendance (version la plus chère du produit) : la fiche d'une carte affiche le même prix
async function readCat(date, cat){
  const out = {}; if (!date) return out;
  const base = `/tmp/arch/${date}/${cat}`;
  for (const g of await readdir(base).catch(() => [])){
    const j = JSON.parse(await readFile(`${base}/${g}/prices`, 'utf8').catch(() => '{}'));
    for (const p of j.results || []) if (p.marketPrice > 0) (out[p.productId] ||= {})[p.subTypeName] = p.marketPrice;
  }
  return out;
}
{
  // Pokémon anglais (catégorie 3) et japonais (catégorie 85)
  const PA = { ...(await readCat(now, 3)), ...(await readCat(now, 85)) }, PB = { ...(await readCat(then, 3)), ...(await readCat(then, 85)) }, pp = {};
  for (const [pid, subs] of Object.entries(PA)){
    const [sub, v] = Object.entries(subs).sort((a, b) => b[1] - a[1])[0];
    const old = PB[pid] && PB[pid][sub];
    // [prix de la variante la plus chère, évolution 7 j, prix par variante (1st Edition, Unlimited, Holofoil…) si plusieurs]
    const all = Object.keys(subs).length > 1 || !/^(normal|holofoil)$/i.test(sub) ? Object.fromEntries(Object.entries(subs).map(([s, x]) => [s, Math.round(x * 100) / 100])) : null;
    (pp[Math.floor(pid / 20000)] ||= {})[pid] = [Math.round(v * 100) / 100, old ? Math.round((v / old - 1) * 1000) / 1000 : null, ...(all ? [all] : [])];
  }
  await rm('data/tcgpp', { recursive: true, force: true });
  await mkdir('data/tcgpp', { recursive: true });
  for (const [b, m] of Object.entries(pp)) await writeFile(`data/tcgpp/${b}.json`, JSON.stringify(m));
}

// ---- Guide des prix Cardmarket (fichier publié chaque jour) : data/cmpg/<jeu>-<tranche>.json
// n° de produit Cardmarket → [moyenne 7 j, moyenne 30 j, plus bas, tendance, moyenne 7 j foil/holo, moyenne 30 j foil/holo]
const guideMap = {}; let pkmByExp = {}, pkmExpOf = new Map();
await rm('data/cmpg', { recursive: true, force: true });
await mkdir('data/cmpg', { recursive: true });
for (const [game, id] of [['ygo', 3], ['pkm', 6]]){
  const j = await get(`https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_${id}.json`);
  const list = (j && j.priceGuides) || [];
  const r2 = v => v == null ? null : Math.round(v * 100) / 100;
  const buckets = {};
  // Pokémon : extension Cardmarket de chaque produit, et liste des produits par extension et par nom (versions V1, V2… dans l'ordre)
  let expOf = null;
  if (game === 'pkm'){
    const pl = ((await get('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json')) || {}).products || [];
    expOf = new Map(pl.map(p => [p.idProduct, p.idExpansion]));
    const key = s => String(s || '').replace(/\s*\[.*?\]\s*/g, ' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const byExp = {};
    for (const p of pl){ const k = key(p.name); if (!k) continue; ((byExp[p.idExpansion] ||= {})[k] ||= []).push(p.idProduct); }
    await rm('data/cmprod', { recursive: true, force: true });
    await mkdir('data/cmprod', { recursive: true });
    for (const [e, m] of Object.entries(byExp)){ for (const k in m) m[k].sort((a, b) => a - b); await writeFile(`data/cmprod/${e}.json`, JSON.stringify(m)); }
    pkmByExp = byExp; pkmExpOf = expOf;
    console.log('produits Pokémon :', pl.length, '— extensions :', Object.keys(byExp).length);
  }
  for (const g of list){
    const f = g['avg7-foil'] ?? g['avg7-holo'], f30 = g['avg30-foil'] ?? g['avg30-holo'];
    (buckets[Math.floor(g.idProduct / 20000)] ||= {})[g.idProduct] = [r2(g.avg7), r2(g.avg30), r2(g.low), r2(g.trend), r2(f), r2(f30), expOf ? expOf.get(g.idProduct) || null : null];
  }
  for (const [b, m] of Object.entries(buckets)) await writeFile(`data/cmpg/${game}-${b}.json`, JSON.stringify(m));
  guideMap[game] = new Map(list.map(g => [g.idProduct, g]));
  console.log('guide Cardmarket', game, list.length);
}

// ---- Prix Cardmarket (moyenne des ventes 7 j) des cartes tendance
const nn = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
// Pokémon : produit Cardmarket donné par TCGdex (sauf s'il est partagé à tort avec une autre version de la même extension)
for (const c of cards.filter(c => c.game === 'pkm' && c.id)){
  try {
    const d = await get(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(c.id)}`);
    const cm = d && d.pricing && d.pricing.cardmarket; if (!cm || !cm.idProduct) continue;
    const setId = c.id.slice(0, c.id.lastIndexOf('-'));
    const sibs = ((await get(`https://api.tcgdex.net/v2/en/cards?name=eq:${encodeURIComponent(d.name)}`)) || [])
      .filter(b => b.id !== c.id && b.id.startsWith(setId + '-') && Number(b.localId) < Number(d.localId));
    let shared = false;
    for (const b of sibs){ const e = await get(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(b.id)}`);
      if (e && e.pricing && e.pricing.cardmarket && e.pricing.cardmarket.idProduct === cm.idProduct){ shared = true; break; } }
    let pid = cm.idProduct;
    if (shared){
      // Version confondue par TCGdex : vrai produit = même rang parmi les versions de même nom dans l'extension Cardmarket
      const pids = (pkmByExp[pkmExpOf.get(cm.idProduct)] || {})[nn(String(d.name).replace(/\s*\[.*?\]\s*/g, ' '))] || [];
      const same = ((await get(`https://api.tcgdex.net/v2/en/cards?name=eq:${encodeURIComponent(d.name)}`)) || [])
        .filter(b => b.id.startsWith(setId + '-')).sort((a, b) => Number(a.localId) - Number(b.localId));
      const i = same.findIndex(b => b.id === c.id);
      if (pids.length < 2 || same.length !== pids.length || i < 0) continue;
      pid = pids[i];
    }
    const g = guideMap.pkm && guideMap.pkm.get(pid), rev = /reverse/i.test(c.sub || '');
    const a7 = rev ? g && g['avg7-holo'] : (g ? g.avg7 : cm.avg7), a30 = rev ? g && g['avg30-holo'] : (g ? g.avg30 : cm.avg30);
    if (a7) Object.assign(c, { cm7: a7, cm30: a30 ?? null, cmPid: pid });
  } catch {}
}
// Yu-Gi-Oh! : produit Cardmarket retrouvé par le nom de la carte, l'extension (cartes en commun avec la liste de l'extension)
// et, s'il y a plusieurs versions, leur rang de prix comparé à celui des raretés chez TCGplayer
try {
  const prodsY = ((await get('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json')) || {}).products || [];
  const byName = new Map(), byExp = new Map();
  for (const p of prodsY){ const k = nn(p.name);
    if (!byName.has(k)) byName.set(k, []); byName.get(k).push(p);
    if (!byExp.has(p.idExpansion)) byExp.set(p.idExpansion, new Set()); byExp.get(p.idExpansion).add(k); }
  const setNames = {};
  for (const c of cards.filter(c => c.game === 'ygo' && c.id)){
    const en = await get(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${c.id}`); const card = en && en.data && en.data[0]; if (!card) continue;
    const cands = byName.get(nn(card.name)) || []; if (!cands.length) continue;
    if (!setNames[c.set]){ const r = await get(`https://db.ygoprodeck.com/api/v7/cardinfo.php?cardset=${encodeURIComponent(c.set)}`);
      setNames[c.set] = new Set(((r && r.data) || []).map(x => nn(x.name))); }
    const sn = setNames[c.set]; if (!sn.size) continue;
    let best = null, bs = 0;
    for (const exp of new Set(cands.map(p => p.idExpansion))){
      const names = byExp.get(exp); let inter = 0; for (const k of sn) if (names.has(k)) inter++;
      const sc = inter / sn.size, date = cands.filter(p => p.idExpansion === exp).map(p => p.dateAdded).sort().pop();
      if (sc > bs + 0.02 || (best && Math.abs(sc - bs) <= 0.02 && date > best.date)){ bs = Math.max(bs, sc); best = { exp, date }; }
    }
    if (!best || bs < 0.5) continue;
    const vers = cands.filter(p => p.idExpansion === best.exp).map(p => ({ p, g: guideMap.ygo && guideMap.ygo.get(p.idProduct) })).filter(v => v.g);
    let pick = vers.length === 1 ? vers[0] : null;
    if (!pick && vers.length > 1){
      const code = String(c.number || '').toUpperCase(), m = px[code.split('-')[0]] || {};
      const tp = Object.entries(m).filter(([k]) => k.split('|')[0] === code).sort((a, b) => a[1][0] - b[1][0]);
      if (tp.length === vers.length){
        const cmS = [...vers].sort((a, b) => (a.g.avg30 ?? a.g.trend ?? 0) - (b.g.avg30 ?? b.g.trend ?? 0));
        const i = tp.findIndex(([k]) => k === `${code}|${nn(c.rarity)}${c.ea ? '|EA' : ''}`);
        if (i >= 0) pick = cmS[i];
      }
    }
    if (pick && pick.g.avg7) Object.assign(c, { cm7: pick.g.avg7, cm30: pick.g.avg30 ?? null, cmPid: pick.p.idProduct });
  }
} catch (e) { console.log('Cardmarket Yu-Gi-Oh! :', e); }
await writeFile('data/trending.json', JSON.stringify({ updated: new Date().toISOString(), source: 'TCGplayer', from: then, to: now, stats, cards }));
console.log('tendances :', cards.length, '— avec prix Cardmarket :', cards.filter(c => c.cm7).length);

// ---- Raretés erronées ou manquantes de YGOPRODeck (« Cr », « force-SMW », « New », « 2 »…) : data/yfix.json
// « code|rareté lue » → vraies raretés, d'après le catalogue TCGplayer (data/tcgp) ; liste vide = mention à ignorer
try {
  const NAME = { common: 'Common', rare: 'Rare', superrare: 'Super Rare', ultrarare: 'Ultra Rare', secretrare: 'Secret Rare', ultimaterare: 'Ultimate Rare', ghostrare: 'Ghost Rare',
    goldrare: 'Gold Rare', premiumgoldrare: 'Premium Gold Rare', goldsecretrare: 'Gold Secret Rare', platinumrare: 'Platinum Rare', starlightrare: 'Starlight Rare', collectorsrare: "Collector's Rare",
    quartercenturysecretrare: 'Quarter Century Secret Rare', platinumsecretrare: 'Platinum Secret Rare', prismaticsecretrare: 'Prismatic Secret Rare', grandmasterrare: 'Grand Master Rare',
    starfoilrare: 'Starfoil Rare', mosaicrare: 'Mosaic Rare', shatterfoilrare: 'Shatterfoil Rare', prismaticcollectorsrare: "Collector's Rare", prismaticultimaterare: 'Ultimate Rare',
    emblazonedultrarare: 'Ultra Rare', emblazonedsecretrare: 'Secret Rare', ultrapharaohsrare: "Ultra Rare (Pharaoh's Rare)", secretpharaohsrare: "Secret Rare (Pharaoh's Rare)" };
  const UPR = "Ultra Rare (Pharaoh's Rare)", SPR = "Secret Rare (Pharaoh's Rare)";
  const nm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), BAD = /^(\d+|new|reprint|new artwork|.*\bdebut)$/i, legit = new Set(Object.values(NAME).map(nm));
  const all = await get('https://db.ygoprodeck.com/api/v7/cardinfo.php'), T = {}, count = {}, fix = {};
  const byCode = async code => { const pre = code.split('-')[0];
    if (!T[pre]){ T[pre] = {}; for (const k of Object.keys(JSON.parse(await readFile(`data/tcgp/${pre}.json`, 'utf8').catch(() => '{}')))){ const [c, r] = k.split('|'); (T[pre][c] ||= new Set()).add(NAME[r] || ''); } }
    return [...(T[pre][code] || [])].filter(Boolean); };
  for (const c of (all && all.data) || []) for (const s of c.card_sets || []) count[s.set_rarity] = (count[s.set_rarity] || 0) + 1;
  for (const c of (all && all.data) || []) for (const s of c.card_sets || []){
    const mark = BAD.test(String(s.set_rarity || '').trim());
    // Pharaoh's Rare : YGOPRODeck n'a que la version Ultra, TCGplayer et Cardmarket ont aussi la version Secret
    if (s.set_rarity === UPR){ if ((await byCode(String(s.set_code).toUpperCase())).includes(SPR) && !c.card_sets.some(q => q.set_code === s.set_code && q.set_rarity === SPR)) fix[`${s.set_code}|${UPR}`] = [UPR, SPR]; continue; }
    if (!mark && (/\brare$/i.test(s.set_rarity) || legit.has(nm(s.set_rarity)) || count[s.set_rarity] > 3)) continue;   // vraie rareté (« … Rare », même peu courante)
    const same = c.card_sets.filter(q => q.set_code === s.set_code && q.set_name === s.set_name && q !== s && !BAD.test(q.set_rarity)).map(q => nm(q.set_rarity));
    const tp = await byCode(String(s.set_code).toUpperCase()), miss = tp.filter(n => !same.includes(nm(n)));
    if (mark) fix[`${s.set_code}|${s.set_rarity}`] = miss.length || same.length ? miss : ['Common'];   // aucune autre information (decks) : Commune
    else if (miss.length) fix[`${s.set_code}|${s.set_rarity}`] = miss;   // rareté inconnue, presque unique : faute de saisie
  }
  // Extensions : nombre de cartes différentes et carte de couverture (la première de la liste) → data/ygsets.json
  // Mêmes regroupements que ysn() dans index.html ; dans ces séries, une carte compte une fois par numéro
  const LART = 'The Lost Art Promotion', SJ = 'Shonen Jump Magazine Promos', SJ_RE = /^(?:(?:Swedish |Weekly )?Shonen Jump (?!Championship|Magazine Promos)|W?SJ Jump Pack |Limited Edition 1$|Ultimate Edition$)/;
  const YGRP = [
    ['Avant-premières (Sneak Peek)', /sneak peek participation|premiere! promotional/i, 'SNEAK'],
    ['Promos des mangas', /^Yu-Gi-Oh! .*\bvolume \d+ promotional card/i, 'MANGA'],
    ['Promos des jeux vidéo', /^Yu-Gi-Oh! (?!GX Card Almanac).*(?:promotional cards|Limited Collector's Edition)$/i, 'JEUX'],
    ['Figurines Mattel', /^Mattel Action Figure/i, 'MF'],
    ["McDonald's", /^McDonald's Promotional/i, 'MDP'],
    ['Collaborations', /collaboration cards?$/i, 'COLLAB'],
    ['Pharaoh Tour', /^Pharaoh Tour \d/i, 'PT'],
    ['Sweepstakes', / Sweepstakes$/i, 'SBPR'],
    ['Trials of the Pharaoh', /^Trials of the Pharaoh - /i, 'OPTP']];
  // Carte montrée sur la tuile d'une série
  const COVER = { 'Avant-premières (Sneak Peek)': 'SP2-EN002', 'Promos des mangas': 'YG01-EN001', 'Promos des jeux vidéo': 'DDS-001', 'Figurines Mattel': 'MF02-EN003', "McDonald's": 'MP1-002',
    Collaborations: 'NKC1-EN002', 'Pharaoh Tour': 'PT03-EN002', Sweepstakes: 'SBPR-EN003', 'Trials of the Pharaoh': 'OPTP-EN002' };
  const YMERGE = [2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013].map(y => [`Collector's Tins ${y}`, new RegExp(`^(?:Collectible Tins ${y}(?: Wave [\\d.]+)?|Collectible Tins Exclusive ${y}|${y} Collectible Tins Wave \\d)$`)]).concat([['Booster Pack Tin', /^(?:Booster Pack Collectors Tins 2002|Collectible Tins 2003)$/]]);   // vagues réunies (29/12, demande d'Ivan)
  const grp = n => YMERGE.some(g => g[1].test(n)) ? YMERGE.find(g => g[1].test(n))[0] : n.startsWith(LART) ? LART : SJ_RE.test(n) ? SJ : n === 'Yu-Gi-Oh! Advent Calendar' ? n + ' (2019)' : (YGRP.find(g => g[1].test(n)) || [n])[0];
  const byNum = new Set([LART, SJ, 'Booster Pack Tin', ...YGRP.map(g => g[0])]);
  // Jeux vidéo : PCK-001 et PCK-E001 sont le même numéro (codes régionaux)
  const slot = (n, code) => n === 'Promos des jeux vidéo' ? String(code).replace(/-(?:EN|E)(?=\d)/, '-') : code;
  const sets = {};
  // Cartes oubliées par YGOPRODeck (data/ymiss.json) : comptées dans leur extension
  { const M = JSON.parse(await readFile('data/ymiss.json', 'utf8').catch(() => '{}')), by = new Map(((all && all.data) || []).map(c => [String(c.id), c]));
    for (const [n, s] of Object.entries(JSON.parse(await readFile('data/yreg.json', 'utf8').catch(() => '{}')))) M[n] = Object.fromEntries(Object.entries(s.c).map(([id, l]) => [id, l.map(x => [x[0], x[1]])]));   // rééditions du 25e anniversaire, tirages
    for (const [n, m] of Object.entries(M)) for (const [id, l] of Object.entries(m)){ const c = by.get(id); if (c && !(c.card_sets || []).some(q => q.set_name.replace(/&apos;|&#0?39;/g, "'").replace(/&amp;/g, '&') === n && q.set_code === l[0][0])) (c.card_sets ||= []).push({ set_name: n, set_code: l[0][0], set_rarity: l[0][1] }); } }
  for (const c of (all && all.data) || []) for (const s of c.card_sets || []){ const n0 = String(s.set_name).replace(/&apos;|&#0?39;/g, "'").replace(/&amp;/g, '&'), n = grp(n0), e = sets[n] ||= { ids: new Set(), nums: new Set(), code: '~', id: 0 };
    if (n !== String(s.set_name)) e.ids_ = true;   // nom différent dans l'API (regroupé, ou apostrophe encodée qu'elle refuse) : la page demande les cartes par numéro
    e.ids.add(c.id); e.nums.add(c.id + '|' + slot(n, s.set_code)); if (s.set_code === COVER[n]) e.cov = c.id; if (String(s.set_code) < e.code){ e.code = String(s.set_code); e.id = c.id; } }
  // Cartes absentes de YGOPRODeck, ajoutées par la page (YADD) : Obélisque JMP-EN004, Magicien Sombre Adidas ADC1-EN001
  if (sets[SJ]) sets[SJ].nums.add('10000000|JMP-EN004');
  // Mattel, série 3 : Black Luster Soldier (MF03-EN010), pas Kuriboh Ailé LV10 (YNO_BAD et YADD dans index.html)
  if (sets['Figurines Mattel']){ const m = sets['Figurines Mattel']; m.ids.delete(98585345); m.nums.delete('98585345|MF03-EN0??'); m.ids.add(5405694); m.nums.add('5405694|MF03-EN010'); }
  if (sets.Collaborations){ sets.Collaborations.ids.add(46986414); sets.Collaborations.nums.add('46986414|ADC1-EN001'); sets.Collaborations.nums.add('990000001|EFC1-ENTKN'); }   // NEYMAR JR : carte ajoutée par la page (YOWN)
  if (Object.keys(sets).length > 500) await writeFile('data/ygsets.json', JSON.stringify(Object.fromEntries(Object.entries(sets).map(([n, e]) => [n, e.ids_ ? [byNum.has(n) ? e.nums.size : e.ids.size, e.cov || e.id, [...e.ids]] : [e.ids.size, e.id]]))));
  if (Object.keys(count).length > 20){ await writeFile('data/yfix.json', JSON.stringify(fix)); console.log('raretés corrigées :', Object.keys(fix).length); }
} catch (e) { console.log('Raretés Yu-Gi-Oh! :', e); }
