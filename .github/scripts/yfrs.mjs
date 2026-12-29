// Extensions Yu-Gi-Oh! dont les cartes françaises portent un autre sigle que les anglaises (LOB → LDD…) : extensions à part (29/12/2026, idée d'Ivan ; même découpage que Cardmarket).
// → data/yfrs.json : { sigle: { name, base (extension anglaise), date, cover, c: { id YGOPRODeck: [[code, rareté, produit Cardmarket, scan Yugipedia]] } } }, tirage d'Europe (F) puis du Canada (C)
// Numéros et raretés : listes Yugipedia « Set Card Lists:… (TCG-FR) » et « (TCG-FC) » ; prix : catalogue public de Cardmarket. À lancer à la main (listes figées depuis 2003).
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const SETS = [ // sigle, nom français, extension anglaise, page Yugipedia, extension Cardmarket, date (Europe)
  ['LDD', 'La Légende du Dragon Blanc aux Yeux Bleus', 'Legend of Blue Eyes White Dragon', 'Legend of Blue Eyes White Dragon', 4410, '2003-03', 'Blue-Eyes White Dragon'],
  ['MDM', 'Le Maître des Magies', ['Magic Ruler', 'Spell Ruler'], ['Magic Ruler', 'Spell Ruler'], 4418, '2003-10-22', 'Blue-Eyes Toon Dragon'],
  ['SDP', 'Le Serviteur du Pharaon', "Pharaoh's Servant", "Pharaoh's Servant", 4419, '2004-01-08', 'Jinzo'],
  ['LDC', 'Le Labyrinthe des Cauchemars', 'Labyrinth of Nightmare', 'Labyrinth of Nightmare', 4422, '2004-04-15', 'Dark Necrofear'],
  ['DDY', 'Deck de Démarrage : Yugi', 'Starter Deck: Yugi', 'Starter Deck: Yugi', 4427, '2003-03-26', 'Dark Magician'],
  ['DDK', 'Deck de Démarrage : Kaiba', 'Starter Deck: Kaiba', 'Starter Deck: Kaiba', 4432, '2003-03-26', 'Blue-Eyes White Dragon'],
  ['DDJ', 'Deck de Démarrage : Joey', 'Starter Deck: Joey', 'Starter Deck: Joey', 4437, '2004-05', 'Red-Eyes Black Dragon'],
  ['DDP', 'Deck de Démarrage : Pegasus', 'Starter Deck: Pegasus', 'Starter Deck: Pegasus', 4442, '2004-05', 'Relinquished'] ];
const RAR = { c: 'Common', r: 'Rare', sr: 'Super Rare', ur: 'Ultra Rare', scr: 'Secret Rare', sp: 'Short Print', ssp: 'Super Short Print', utr: 'Ultimate Rare', n: 'Common', nr: 'Normal Rare' };
const ALIAS = { mariethefallenone: 'darklordmarie' }; // cartes renommées depuis
const EN = { LDD: 'LOB', MDM: 'SRL|MRL|LOB|SDK|SDY', SDP: 'PSV', LDC: 'LON', DDY: 'SDY', DDK: 'SDK', DDJ: 'SDJ', DDP: 'SDP' }; // sans scan français : photo de l'édition anglaise de la même époque
const norm0 = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)$/, '').replace(/[^a-z0-9]/g, ''), norm = s => ALIAS[norm0(s)] || norm0(s);
const yp = async t => { const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: t.join('|') }) });
  if (!r.ok){ console.log('refus Yugipedia', r.status); process.exit(1); } return Object.fromEntries(((await r.json()).query.pages || []).map(p => [p.title, p.revisions?.[0].slots.main.content || ''])); };
const read = t => { const out = []; let def = []; for (const line of String(t).split('\n')){ if (/^\{\{Set list/i.test(line)){ const m = line.match(/rarities=([^|]*)/); def = m ? m[1].split(',').map(s => s.trim()).filter(Boolean) : []; continue; }
  const a = line.split('//')[0].split(';').map(s => s.trim()); if (a.length < 2 || !/^[A-Z0-9]+-[A-Z]*\d+/i.test(a[0])) continue; out.push([a[0].toUpperCase(), a[1], (a[2] ? a[2].split(',').map(s => s.trim()).filter(Boolean) : def)]); } return out; };
const find = JSON.parse(await readFile('data/find/ygo.json', 'utf8')), ids = new Map(find.c.filter(c => !/\(Skill Card\)$/i.test(c[1])).map(c => [norm(c[1]), c[0]])), names = new Map(find.c.map(c => [c[0], c[1]]));
const G = {}; for (const f of await readdir('data/yp/c')) Object.assign(G, JSON.parse(await readFile('data/yp/c/' + f, 'utf8')));
// Un scan cité dans une galerie n'est pas toujours en ligne : seuls les fichiers qui existent sont gardés (50 par demande)
const md5 = n => createHash('md5').update(n).digest('hex').slice(0, 2), key = f => f.replace(/^File:/, '').replace(/_/g, ' ');
const have = async l => { const ok = new Map(); let ren = 0; for (let i = 0; i < l.length; i += 50){ const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url', redirects: '1', titles: l.slice(i, i + 50).map(f => 'File:' + f.slice(2)).join('|') }) });
  if (!r.ok){ console.log('refus Yugipedia', r.status); process.exit(1); } const q = (await r.json()).query; (q.pages || []).forEach(p => { if (p.imageinfo?.[0]){ const n = decodeURIComponent(p.imageinfo[0].url.split('?')[0].split('/').pop()); ok.set(key(p.title), md5(n) + n); } });
  (q.redirects || []).forEach(x => { if (ok.has(key(x.to))){ ok.set(key(x.from), ok.get(key(x.to))); ren++; } }); await wait(2000); } console.log('  scans renommés', ren, '· absents', l.filter(f => !ok.has(key(f.slice(2)))).slice(0, 12).join(' ')); return ok; };
const cat = await (await fetch('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json', { headers: { 'User-Agent': UA } })).json();
const out = {};
for (const [ab, name, base, page, exp, date, cov] of SETS){
  const pages = [].concat(page), P = await yp(pages.flatMap(p => [p, ...['FR', 'FC'].map(r => `Set Card Lists:${p} (TCG-${r})`)])); await wait(2000);
  const L = ['FR', 'FC'].map(r => pages.map(p => read(P[`Set Card Lists:${p} (TCG-${r})`] || '')).sort((a, b) => b.length - a.length)[0]);
  console.log('==', ab, Object.entries(P).map(([k, v]) => k + ' ' + v.length).join(' | ')); pages.forEach(p => console.log('  dates', p, (String(P[p]).match(/^\s*\|\s*\w*_release_date\s*=.*$/gim) || []).join(' ').replace(/\s+/g, ' '))); console.log(ab, 'Europe', L[0].length, 'Canada', L[1].length, JSON.stringify(L[0].slice(0, 2)), JSON.stringify(L[1].slice(0, 2)));
  const prod = {}; cat.products.filter(p => p.idExpansion === exp).forEach(p => (prod[norm(p.name)] ||= []).push(p.idProduct)); Object.values(prod).forEach(l => l.sort((a, b) => a - b));
  const all = Object.values(prod).flat(), inBoth = new Set(L[0].map(x => norm(x[1]))); console.log('  produits', all.length, 'noms', Object.keys(prod).length);
  // Cardmarket : V.1 = Europe (F), V.2 = Canada (C), n° de produit croissants (vérifié sur le Magicien Sombre, pages enregistrées par Ivan)
  const eur = []; for (const [, n] of L[0]){ const l = prod[norm(n)]; if (l && l.length === 2) eur.push(l[0]); } const top = Math.max(...eur), solo = !L[0].length || !L[1].length; console.log('  exemplaires par nom', JSON.stringify(Object.values(prod).reduce((o, l) => (o[l.length] = (o[l.length] || 0) + 1, o), {})));
  const enRe = new RegExp(`-(?:${EN[ab]})-(?:NA|EN|EU|AE|AU)-(?!.*25th)`);
  const files = [...new Set(L.flat().flatMap(x => ((G[names.get(ids.get(norm(x[1])))] || {}).f || []).filter(f => f.includes(`-${ab}-FR-`) || f.includes(`-${ab}-FC-`) || enRe.test(f))))], ok = await have(files); console.log('  scans cités', files.length, 'en ligne', ok.size);
  const S = out[ab] = { name, base, date, cover: '', c: {} }, miss = [], noP = [], noS = []; let nb = 0;
  L.forEach((l, k) => l.forEach(([code, n, rr]) => { const id = ids.get(norm(n)); if (!id){ miss.push(code + ' ' + n); return; }
    const l2 = prod[norm(n)] || [], cm = solo && l2.length === 1 ? l2[0] : l2.length === 2 && !solo ? l2[k] : l2.length === 1 && (k ? l2[0] > top || !inBoth.has(norm(n)) : l2[0] <= top) ? l2[0] : 0; if (!cm) noP.push(`${code} ${n} ${l2}`);
    const f = ((G[names.get(id)] || {}).f || []).filter(x => !/-NC\b|artwork/i.test(x) && ok.has(key(x.slice(2)))).map(x => ok.get(key(x.slice(2)))), rg = k ? 'FC' : 'FR', pick = r => f.filter(x => x.includes(`-${ab}-${r}-`)).sort((a, b) => /-1E\b/.test(b) - /-1E\b/.test(a))[0];
    const en = () => f.filter(x => enRe.test(x)).sort((a, b) => /-(?:SRL|MRL)-/.test(b) - /-(?:SRL|MRL)-/.test(a) || /-NA-/.test(b) - /-NA-/.test(a) || /-1E\b/.test(b) - /-1E\b/.test(a))[0];
    const own = pick(rg), oth = pick(k ? 'FR' : 'FC'), im = own || oth || en() || 0; if (!own) noS.push(code + (oth ? ' (autre tirage)' : im ? ' (anglais)' : ' (aucun)'));
    for (const r of rr){ const R = RAR[r.toLowerCase()] || r; (S.c[id] ||= []).push([code, R, cm, im]); nb++; } if (!S.cover && n === cov) S.cover = im; }));
  console.log('  couverture', S.cover); console.log('  cartes', Object.keys(S.c).length, 'versions', nb, '\n  sans carte', miss.join(' | '), '\n  sans produit', noP.join(' | '), '\n  sans scan à eux', noS.length, JSON.stringify(noS.reduce((o, x) => { const t = x.split(' (')[1].slice(0, -1); o[t] = (o[t] || 0) + 1; return o; }, {})), noS.filter(x => /aucun/.test(x)).join(' | '));
  const used = new Set(Object.values(S.c).flat().map(x => x[2])); console.log('  produits non utilisés', all.filter(p => !used.has(p)).map(p => p + ' ' + cat.products.find(x => x.idProduct === p).name).join(' | '));
}
if (process.env.TEST) console.log('essai :', JSON.stringify(out).length, 'octets, rien d\'écrit'); else await writeFile('data/yfrs.json', JSON.stringify(out));
