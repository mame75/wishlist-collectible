// Prix Cardmarket des impressions Yu-Gi-Oh! (guide des prix publié chaque jour par Cardmarket)
// data/cmy/<PRÉFIXE>.json : « CODE|rareté[|EA] » → [moyenne 7 j, moyenne 30 j, plus bas, tendance] (€)
// Cardmarket ne nomme pas les raretés dans ses fichiers : chaque produit est relié à une impression par
//  - la carte (nom anglais) et l'extension (déduite des cartes qu'elle contient, via YGOPRODeck) ;
//  - une seule impression de la carte dans l'extension → correspondance exacte ;
//  - plusieurs versions → appariées par ordre de prix avec les prix TCGplayer de chaque impression (data/tcgpx).
import { writeFile, readFile, mkdir, rm, readdir } from 'node:fs/promises';
const UA = { 'user-agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)' };
const get = async u => { for (let i = 0; i < 4; i++){ try { const r = await fetch(u, { headers: UA }); if (r.ok) return await r.json(); } catch {} await new Promise(r => setTimeout(r, 2000 * (i + 1))); } throw new Error('échec ' + u); };
const CM = 'https://downloads.s3.cardmarket.com/productCatalog';
const [prods, guide, ygo] = await Promise.all([
  get(`${CM}/productList/products_singles_3.json`), get(`${CM}/priceGuide/price_guide_3.json`),
  get('https://db.ygoprodeck.com/api/v7/cardinfo.php')]);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const price = Object.fromEntries(guide.priceGuides.map(p => [p.idProduct, p]));
// Impressions YGOPRODeck par carte (nom normalisé) : [{ set, code, rarity }]
const printsOf = {};
for (const c of ygo.data || []) printsOf[norm(c.name)] = (c.card_sets || []).filter(s => !/^(new|reprint)$/i.test(s.set_rarity || ''))
  .map(s => ({ set: s.set_name, code: String(s.set_code).toUpperCase(), rarity: s.set_rarity }));
// Extension Cardmarket → nom d'extension YGOPRODeck (majorité des cartes qu'elle contient)
const byExp = {};
for (const p of prods.products) (byExp[p.idExpansion] ||= []).push(p);
const expName = {};
for (const [id, list] of Object.entries(byExp)){
  const tally = {};
  for (const p of list) new Set((printsOf[norm(p.name)] || []).map(x => x.set)).forEach(s => { tally[s] = (tally[s] || 0) + 1; });
  const best = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] >= Math.max(2, list.length * 0.5)) expName[id] = best[0];
}
// Promos : une extension Cardmarket réunit plusieurs produits YGOPRODeck (tomes de manga, jeux vidéo…) ; mêmes séries que YSERIES dans index.html
const dec = n => String(n || '').replace(/&apos;|&#0?39;/g, "'").replace(/&amp;/g, '&');
const SER = [['mangas', /^Yu-Gi-Oh! .*\bvolume \d+ promotional card/i], ['jeux', /^Yu-Gi-Oh! (?!GX Card Almanac).*(?:promotional cards|Limited Collector's Edition)$/i], ['mattel', /^Mattel Action Figure/i],
  ['collab', /collaboration cards?$| Sweepstakes$/i], ['tour', /^Pharaoh Tour \d/i], ['trials', /^Trials of the Pharaoh - /i], ['sneak', /sneak peek participation|premiere! promotional/i], ['sj', /^(?:Swedish |Weekly )?Shonen Jump (?!Championship)/i]];
const ser = n => (SER.find(x => x[1].test(dec(n))) || [])[0];
const expSer = {};
for (const [id, list] of Object.entries(byExp)) if (!expName[id]){ const t = {};
  for (const p of list) new Set((printsOf[norm(p.name)] || []).map(x => ser(x.set)).filter(Boolean)).forEach(k => { t[k] = (t[k] || 0) + 1; });
  const b = Object.entries(t).sort((a, c) => c[1] - a[1])[0]; if (b && b[1] >= Math.max(2, list.length * 0.6)) expSer[id] = b[0]; }
// Petite extension Cardmarket dont toutes les cartes portent le même sigle promo (TF05, WC09, LOD2, SP1…) : c'est ce produit, pas la réédition qui contient les mêmes cartes
const pfx = c => c.split('-')[0].replace(/^([A-Z]+)0(\d)$/, '$1$2'), expPre = {}, prePool = {};
for (const [n, l] of Object.entries(printsOf)) for (const x of l) if (ser(x.set)) (prePool[pfx(x.code)] ||= new Set()).add(n);
for (const [id, list] of Object.entries(byExp)){ const names = [...new Set(list.map(p => norm(p.name)))]; if (names.length < 2 || names.length > 25) continue;
  const t = {}, m = {}; names.forEach(n => { new Set((printsOf[n] || []).filter(x => ser(x.set)).map(x => pfx(x.code))).forEach(k => { t[k] = (t[k] || 0) + 1; }); if ((printsOf[n] || []).some(x => ser(x.set) === 'mangas')) m.n = (m.n || 0) + 1; });
  const b = Object.entries(t).filter(([k, v]) => v >= Math.max(2, names.length * 0.8) && v >= prePool[k].size * 0.6).sort((a, c) => c[1] - a[1])[0];
  const own = expName[id] && ser(expName[id]);   // déjà relié au bon produit
  if (b && !own) expPre[id] = b[0]; else if (!own && m.n >= Math.max(2, names.length * 0.99)) expSer[id] = 'mangas'; }
const isSP = x => /sneak peek participation|premiere! promotional/i.test(x.set);
// Avant-premières : chez Cardmarket, la carte est dans l'extension elle-même
const inExp = (id, x) => expPre[id] ? !!ser(x.set) && pfx(x.code) === expPre[id] : expSer[id] ? ser(x.set) === expSer[id] : expName[id] ? x.set === expName[id] || x.set === expName[id] + ' Sneak Peek Participation Card' || x.set === expName[id] + ' Premiere! promotional card' : false;
// Reliés à la main (extension « fourre-tout » 1365 de Cardmarket : collaborations, cartes à gagner), vérifiés le 26/12/2026
const MAN = { 103222: 'MF01-EN001|normalparallelrare', 690827: 'ADC1-EN001|prismaticsecretrare', 848906: 'NKC1-EN001|prismaticsecretrare', 845882: 'NKC1-EN002|prismaticsecretrare', 909790: 'CRC1-EN001|normalparallelrare', 851658: 'EFC1-EN001|normalparallelrare',
  851659: 'EFC1-ENTKN|normalparallelrare', 567443: 'SBPR-EN001|secretrare', 567444: 'SBPR-EN002|secretrare', 580609: 'SBPR-EN003|secretrare', 607662: 'SBPR-EN004|secretrare' };
// Même numéro, codes régionaux différents (PCK-001, PCK-E001)
const reg = c => c.replace(/-(?:EN|E)(?=\d)/, '-');
// Versions connues de chaque impression (catalogue TCGplayer : normale, illustration étendue…) — data/tcgp
const tp = {};
for (const f of await readdir('data/tcgp').catch(() => [])){
  const m = JSON.parse(await readFile('data/tcgp/' + f, 'utf8').catch(() => '{}'));
  for (const k of Object.keys(m)) tp[k] = 1;
}
const tpBy = {}; for (const k of Object.keys(tp)) (tpBy[k.split('|')[0]] ||= []).push(k);
// Rang de rareté (plus haut = plus cher en général) : sert à apparier les versions Cardmarket, triées par prix
const RANK = [[/10000/, 100], [/grandmaster/, 95], [/quartercentury/, 90], [/starlight/, 88], [/ghost/, 85], [/prismatic|secretparallel/, 80],
  [/ultimate/, 78], [/collector/, 76], [/platinumsecret/, 72], [/holographic/, 70], [/goldsecret/, 65], [/premiumgold/, 64], [/secret/, 60],
  [/platinum/, 58], [/gold/, 55], [/ultraparallel/, 54], [/ultra/, 50], [/superparallel/, 42], [/super/, 40], [/parallel/, 35], [/shortprint/, 15], [/rare/, 30], [/common|normal/, 10]];
const rank = k => { const [, r, ea] = k.split('|'); const hit = RANK.find(([re]) => re.test(r)); return (hit ? hit[1] : 25) + (ea ? 0.5 : 0); };
const out = {}, stats = { products: prods.products.length, expansions: Object.keys(byExp).length, mappedExp: Object.keys(expName).length, exact: 0, paired: 0, skipped: 0 };
// Toujours le n° de produit (lien exact vers la fiche Cardmarket), même sans prix au guide
const put = (code, key, p) => { const g = price[p.idProduct] || {};
  const pre = code.split('-')[0]; (out[pre] ||= {})[key] = [g.avg7 ?? null, g.avg30 ?? null, g.low ?? null, g.trend ?? null, p.idProduct]; };
// Prix TCGplayer du jour de chaque impression (data/tcgpx) : meilleur indice que la rareté pour apparier les versions
const tpx = {};
for (const f of await readdir('data/tcgpx').catch(() => [])){ const m = JSON.parse(await readFile('data/tcgpx/' + f, 'utf8').catch(() => '{}')); for (const [k, v] of Object.entries(m)) tpx[k] = v && v[0]; }
const cmVal = pid => { const g = price[pid] || {}; return g.trend || g.avg30 || g.avg7 || 0; };
for (const [id, list] of Object.entries(byExp)){
  if (!expName[id] && !expSer[id] && !expPre[id]) { stats.skipped += list.length; continue; }
  const groups = {};
  for (const p of list) (groups[norm(p.name)] ||= []).push(p);
  for (let [n, ps] of Object.entries(groups)){
    let prints = (printsOf[n] || []).filter(x => inExp(id, x));
    // Avant-première : produit ajouté après ceux de l'extension (n° le plus élevé), quand il y en a exactement un de plus
    if (!expPre[id] && !expSer[id]){ const sp = prints.filter(isSP), main = prints.filter(x => !isSP(x));
      if (sp.length === 1 && ps.length === main.length + 1){ const last = ps.reduce((a, b) => b.idProduct > a.idProduct ? b : a); put(sp[0].code, `${sp[0].code}|${norm(sp[0].rarity)}`, last); stats.sneak = (stats.sneak || 0) + 1; ps = ps.filter(x => x !== last); if (!ps.length) continue; }
      prints = main; }
    // Un même code peut exister en version normale et illustration étendue chez TCGplayer : on en tient compte
    const tpKeys = prints.flatMap(x => (tpBy[x.code] || []).filter(k => k.split('|')[1] === norm(x.rarity)).map(k => ({ ...x, key: k })));
    // Une seule version chez Cardmarket et une seule impression connue : correspondance exacte
    if (ps.length === 1 && (prints.length === 1 || tpKeys.length === 1)){
      const x = tpKeys.length === 1 ? tpKeys[0] : prints[0]; put(x.code, x.key || `${x.code}|${norm(x.rarity)}`, ps[0]); stats.exact++; continue; }
    if (ps.length === 1 && prints.length && new Set(prints.map(x => reg(x.code) + '|' + norm(x.rarity))).size === 1){ prints.forEach(x => put(x.code, `${x.code}|${norm(x.rarity)}`, ps[0])); stats.exact++; continue; }
    const all = [...new Map(prints.map(x => [`${x.code}|${norm(x.rarity)}`, x])).entries()].map(([key, x]) => ({ ...x, key }));
    const cands = tpKeys.length === ps.length ? tpKeys : (expPre[id] || expSer[id] || ser(expName[id])) && all.length === ps.length && new Set(all.map(x => reg(x.code) + norm(x.rarity))).size === all.length ? all : null;
    if (!cands){ stats.skipped += ps.length; continue; }
    const byCm = [...ps].sort((a, b) => cmVal(b.idProduct) - cmVal(a.idProduct) || a.idProduct - b.idProduct);
    // Prix TCGplayer connus pour toutes les impressions : on apparie par prix ; sinon par rang de rareté
    // Impression sans prix TCGplayer : placée tout en haut si elle est plus rare que toutes celles qui ont un prix, sinon en bas
    const priced = cands.filter(x => tpx[x.key] > 0), topRank = Math.max(-1, ...priced.map(x => rank(x.key)));
    const est = x => tpx[x.key] > 0 ? tpx[x.key] : rank(x.key) > topRank ? 1e9 + rank(x.key) : -1e3 + rank(x.key);
    const usePrice = priced.length >= Math.max(1, cands.length - 1);
    const byTp = [...cands].sort((a, b) => usePrice ? est(b) - est(a) : rank(b.key) - rank(a.key));
    if (usePrice) stats.byPrice = (stats.byPrice || 0) + ps.length;
    byCm.forEach((p, i) => put(byTp[i].code, byTp[i].key, p)); stats.paired += ps.length;
  }
}
for (const p of prods.products) if (MAN[p.idProduct]) put(MAN[p.idProduct].split('|')[0], MAN[p.idProduct], p);
// Contrôle : promos encore sans produit
{ const miss = Object.values(printsOf).flat().filter(x => ser(x.set) && !Object.keys(out[x.code.split('-')[0]] || {}).some(k => k.startsWith(x.code + '|'))).map(x => x.code);
  stats.promoMiss = [...new Set(miss)].sort().join(' '); stats.expPre = Object.entries(expPre).map(x => x.join(':')).join(' '); }
// Série Mattel 3 : produits de l'extension Cardmarket (contrôle du 26/12/2026 : Black Luster Soldier ou Kuriboh Ailé LV10 ?)
{ const e = (prods.products.find(p => p.idProduct === 102468) || {}).idExpansion; stats.mattel3 = (byExp[e] || []).map(p => `${p.idProduct} ${p.name}`).join(' ; ');
  const g = (await get('https://tcgcsv.com/tcgplayer/2/groups').catch(() => ({ results: [] }))).results.filter(x => /mattel|action figure/i.test(x.name));
  for (const x of g){ const l = (await get(`https://tcgcsv.com/tcgplayer/2/${x.groupId}/products`).catch(() => ({ results: [] }))).results; stats['tcg ' + x.name] = l.map(q => `${q.productId} ${q.name} ${((q.extendedData || []).find(d => d.name === 'Number') || {}).value || ''}`).join(' ; '); } }
await rm('data/probe/cmy-small.json', { force: true });
await rm('data/cmy', { recursive: true, force: true });
await mkdir('data/cmy', { recursive: true });
for (const [pre, m] of Object.entries(out)) await writeFile(`data/cmy/${pre}.json`, JSON.stringify(m));
await mkdir('data/probe', { recursive: true });
await writeFile('data/probe/cmy-stats.json', JSON.stringify({ ...stats, sample: out.MAMO && Object.fromEntries(Object.entries(out.MAMO).filter(([k]) => /EN00[12]\|/.test(k))) }, null, 1));
console.log(stats);
