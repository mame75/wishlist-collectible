// Tirages d'une même extension anglaise, vendus à part par Cardmarket (29/12/2026, demande d'Ivan) : LOB-005 Amérique du Nord, LOB-E003 Europe, LOB-A005 Océanie, LOB-EN005 anglais mondial.
// → data/yreg.json : { nom de l'extension: { ab, d (dates), c: { id YGOPRODeck: [[code, rareté, produit Cardmarket, scan Yugipedia, région]] } } }, dans l'ordre NA, EU, AU, EN
// Numéros et raretés : listes Yugipedia « Set Card Lists:… (TCG-NA) »… ; produits : catalogue public de Cardmarket. À lancer à la main (listes figées).
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const SETS = [['LOB', 'Legend of Blue Eyes White Dragon', 1064]], REG = ['NA', 'EU', 'AU', 'EN'];
const DATES = { LOB: { NA: '2002-03-08', EU: '2002-12', AU: '2003-09', EN: '2004-12-01' } }; // Yugipedia, page de l'extension
const RAR = { c: 'Common', r: 'Rare', sr: 'Super Rare', ur: 'Ultra Rare', scr: 'Secret Rare', sp: 'Short Print', ssp: 'Super Short Print', utr: 'Ultimate Rare', n: 'Common' };
const ALIAS = { mariethefallenone: 'darklordmarie' }, norm0 = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)$/, '').replace(/[^a-z0-9]/g, ''), norm = s => ALIAS[norm0(s)] || norm0(s);
const api = async p => { const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', ...p }) });
  if (!r.ok){ console.log('refus Yugipedia', r.status); process.exit(1); } await wait(2000); return (await r.json()).query; };
const read = t => { const out = []; let def = []; for (const line of String(t).split('\n')){ if (/^\{\{Set list/i.test(line)){ const m = line.match(/rarities=([^|}]*)/); def = m ? m[1].split(',').map(s => s.trim()).filter(Boolean) : []; continue; }
  const a = line.split('//')[0].split(';').map(s => s.trim()); if (a.length < 2 || !/^[A-Z0-9]+-[A-Z]*\d+/i.test(a[0])) continue; out.push([a[0].toUpperCase(), a[1], a[2] ? a[2].split(',').map(s => s.trim()).filter(Boolean) : def]); } return out; };
const find = JSON.parse(await readFile('data/find/ygo.json', 'utf8')), ids = new Map(find.c.filter(c => !/\(Skill Card\)$/i.test(c[1])).map(c => [norm(c[1]), c[0]])), names = new Map(find.c.map(c => [c[0], c[1]]));
const G = {}; for (const f of await readdir('data/yp/c')) Object.assign(G, JSON.parse(await readFile('data/yp/c/' + f, 'utf8')));
const cat = await (await fetch('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json', { headers: { 'User-Agent': UA } })).json(), key = f => f.replace(/^File:/, '').replace(/_/g, ' '), out = {};
for (const [ab, name, exp] of SETS){
  const T = REG.map(r => `Set Card Lists:${name} (TCG-${r})`), q = await api({ prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: T.join('|') }), P = Object.fromEntries((q.pages || []).map(p => [p.title, p.revisions?.[0].slots.main.content || '']));
  const L = T.map(t => read(P[t])), prod = {}; console.log('==', ab, REG.map((r, i) => `${r} ${L[i].length} ${JSON.stringify(L[i][0])} … ${JSON.stringify(L[i][L[i].length - 1])}`).join('\n   '));
  cat.products.filter(p => p.idExpansion === exp).forEach(p => (prod[norm(p.name)] ||= []).push(p.idProduct)); Object.values(prod).forEach(l => l.sort((a, b) => a - b));
  const all = Object.values(prod).flat(); console.log('  produits', all.length, 'noms', Object.keys(prod).length, 'exemplaires par nom', JSON.stringify(Object.values(prod).reduce((o, l) => (o[l.length] = (o[l.length] || 0) + 1, o), {})));
  const by = {}; L.forEach((l, k) => l.forEach(([code, n, rr]) => { (by[norm(n)] ||= { n, l: [] }).l.push([k, code, rr]); }));
  // Produits rangés par n° : l'ancien (moins de 500000) est l'Amérique du Nord, puis Europe, Océanie, anglais mondial (vérifié sur le Magicien Sombre, pages enregistrées par Ivan)
  const bad = [], show = []; for (const [k, x] of Object.entries(by)){ const l = prod[k] || [], ok = l.length === x.l.length; if (!ok) bad.push(`${x.n} : ${x.l.map(a => a[1]).join(',')} ↔ ${l.join(',')}`); else x.cm = l; if (show.length < 14) show.push(`${x.l.map(a => a[1]).join(',')} ↔ ${l.join(',')}`); }
  console.log('  noms', Object.keys(by).length, 'différents', bad.length, '\n   ', bad.slice(0, 40).join('\n    '), '\n  exemples\n   ', show.join('\n    '), '\n  sans liste', Object.keys(prod).filter(k => !by[k]).join(' '));
  const vals = REG.map((_, k) => Object.values(by).filter(x => x.cm).map(x => { const i = x.l.sort((a, b) => a[0] - b[0]).findIndex(a => a[0] === k); return i < 0 ? 0 : x.cm[i]; }).filter(Boolean)); console.log('  plages', REG.map((r, i) => `${r} ${Math.min(...vals[i])}–${Math.max(...vals[i])}`).join(' · '));
  // Scans en ligne
  const RX = REG.map(r => new RegExp(`-${ab}-${r}-(?!.*(?:25th|-NC\\b|artwork|-OP\\b|-VG\\b))`)), fs = [...new Set(Object.values(by).flatMap(x => ((G[names.get(ids.get(norm(x.n)))] || {}).f || []).filter(f => RX.some(r => r.test(f)))))], on = new Set();
  for (let i = 0; i < fs.length; i += 50) ((await api({ prop: 'imageinfo', iiprop: 'url', titles: fs.slice(i, i + 50).map(f => 'File:' + f.slice(2)).join('|') })).pages || []).forEach(p => { if (p.imageinfo) on.add(key(p.title)); });
  const S = out[name] = { ab, d: DATES[ab], c: {} }, noS = {}, noId = []; let nb = 0;
  for (const x of Object.values(by)){ const id = ids.get(norm(x.n)); if (!id){ noId.push(x.n); continue; } const f = ((G[names.get(id)] || {}).f || []).filter(y => on.has(key(y.slice(2))));
    const l = prod[norm(x.n)] || []; x.l.sort((a, b) => a[0] - b[0]).forEach(([k, code, rr], i) => { const im = f.filter(y => RX[k].test(y)).sort((a, b) => /-1E\b/.test(b) - /-1E\b/.test(a))[0] || 0; if (!im) noS[REG[k]] = (noS[REG[k]] || 0) + 1;
      for (const r of rr){ (S.c[id] ||= []).push([code, RAR[r.toLowerCase()] || r, x.cm ? l[i] : 0, im, REG[k]]); nb++; } }); }
  console.log('  cartes', Object.keys(S.c).length, 'versions', nb, 'sans carte', noId.join(' | '), 'sans scan', JSON.stringify(noS), 'scans', fs.length, on.size);
}
if (process.env.TEST) console.log('essai', JSON.stringify(out).length); else await writeFile('data/yreg.json', JSON.stringify(out));
