// Tirages d'une même extension anglaise, vendus à part par Cardmarket (29/12/2026, demande d'Ivan) : LOB-005 Amérique du Nord, LOB-E003 Europe, LOB-A005 Océanie, LOB-EN005 anglais mondial ;
// et rééditions du 25e anniversaire (2023), qui portent les mêmes numéros que le tirage mondial (LOB-EN005) : région « 25 ».
// → data/yreg.json : { nom de l'extension: { ab, px (clé des prix), d (dates par tirage), one (un seul tirage), date (extension absente de YGOPRODeck), c: { id YGOPRODeck: [[code, rareté, produit Cardmarket, scan Yugipedia, région]] } } }
// Numéros et raretés : listes Yugipedia « Set Card Lists:… (TCG-NA) »… ; produits : catalogue public de Cardmarket. À lancer à la main (listes figées), puis find.yml et trending.yml.
import { readFile, readdir, writeFile } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const A25 = ' (25th Anniversary Edition)', LC = 'Legendary Collection', LC25 = LC + ': 25th Anniversary Edition';
// sigle, extension, extension Cardmarket, tirages (dans l'ordre des n° de produit), options
const SETS = [ ['LOB', 'Legend of Blue Eyes White Dragon', 1064, ['NA', 'EU', 'AU', 'EN']], ['MRD', 'Metal Raiders', 1016, ['NA', 'EU', 'EN']],   // photo d'Ivan (29/12) : 579148 = MRD-E142 / G142 / F142, donc le 2e produit est l'Europe ; le 3e se vend très peu, comme les autres tirages mondiaux
  // Magic Ruler = MRL (Amérique) et MRL-E (Europe) . L'ancien produit est l'Europe (28 photos de la page enregistrée par Ivan le 29/12 : 102238 = MRL-E000, 579737 = MRL-000) ;
  // 3 cartes ont en plus un très vieux produit sans aucune offre (106089, 103565, 105495), écarté : 238 produits au catalogue, 235 en vente.
  // Spell Ruler = SRL (Amérique, 2e nom), SRL-G (allemand, non repris) et SRL-EN
  ['MRL', 'Magic Ruler', 1048, ['NA', 'EU'], { page: 'Spell Ruler', pick: l => l.length === 3 ? [l[2], l[1]] : l.length === 2 ? [l[1], l[0]] : l }],
  // SRL : l'ancien produit est le mondial (photos des Dragon Toon aux Yeux Bleus enregistrées par Ivan le 29/12 : 245067 = SRL-EN000, 579845 = SRL-000, 579949 = SRL-G000)
  ['SRL', 'Spell Ruler', 1250, ['NA', 'EN'], { code: { NA: c => c.replace(/^MRL-/, 'SRL-') }, pick: l => l.length === 3 ? [l[1], l[0]] : l }],
  // Pharaoh's Servant : le mondial avant l'Europe (photos des Jinzo enregistrées par Ivan le 29/12 : 580383 = PSV-EN000, 580488 = PSV-E000)
  ['PSV', "Pharaoh's Servant", 1015, ['NA', 'EU', 'EN'], { pick: l => l.length === 3 ? [l[0], l[2], l[1]] : l }], 
  // Labyrinth : l'ancien produit est l'Europe, le 2e l'Amérique du Nord (29 photos de la page enregistrée par Ivan le 29/12 : 105732 = LON-E094 / G094, 580918 = LON-094)
  ['LON', 'Labyrinth of Nightmare', 1045, ['NA', 'EU', 'EN'], { pick: l => l.length === 3 ? [l[1], l[0], l[2]] : l }], ['LOD', 'Legacy of Darkness', 1026, ['NA', 'EN']], ['DCR', 'Dark Crisis', 1023, ['NA', 'EN']], ['IOC', 'Invasion of Chaos', 1028, ['NA', 'EN']],
  ['SDY', 'Starter Deck: Yugi', 1051, ['NA', 'EU', 'AU']], ['SDK', 'Starter Deck: Kaiba', 1055, ['NA', 'EU', 'AU']],
  ...[['LOB', 'Legend of Blue Eyes White Dragon', 5339], ['MRD', 'Metal Raiders', 5340], ['SRL', 'Spell Ruler', 5341], ['PSV', "Pharaoh's Servant", 5342], ['DCR', 'Dark Crisis', 5343], ['IOC', 'Invasion of Chaos', 5344, '2023-04-20']].map(([ab, n, e, date]) => [ab, n + A25, e, ['25'], { date }]),
  ['LC01', LC, 1225, ['EN']],
  // Deux raretés par carte, produits reliés par CardTrader
  ['LC01', LC25, 5236, ['25'], { cm: { 'LC01-EN001': [706616, 706617], 'LC01-EN002': [706619, 706618], 'LC01-EN003': [706620, 706621], 'LC01-EN004': [706623, 706622], 'LC01-EN005': [706624, 706625], 'LC01-EN006': [706627, 706626] }, rar: ['Ultra Rare', 'Quarter Century Secret Rare'] }],
  // Extensions Speed Duel absentes de YGOPRODeck (29/12/2026, contrôle de la Magicienne des Ténèbres) : produits par TCGplayer → CardTrader ; vendues seulement en Amérique, donc en anglais
  ...[['SBC2', 'Speed Duel: Battle City Finals'], ['SGX4', 'Speed Duel GX: Midterm Destruction'], ['STP7', 'Speed Duel Tournament Pack 7']].map(([ab, n]) => [ab, n, 0, ['NA'], { tp: 1, date: 'auto' }]) ];
const RAR = { c: 'Common', r: 'Rare', sr: 'Super Rare', ur: 'Ultra Rare', scr: 'Secret Rare', sp: 'Short Print', ssp: 'Super Short Print', utr: 'Ultimate Rare', n: 'Common', qcscr: 'Quarter Century Secret Rare', pscr: 'Prismatic Secret Rare' };
const ALIAS = { mariethefallenone: 'darklordmarie', aftergenocide: 'afterthestruggle' }, norm0 = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)$/, '').replace(/[^a-z0-9]/g, ''), norm = s => ALIAS[norm0(s)] || norm0(s);
const api = async p => { const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', ...p }) });
  if (!r.ok){ console.log('refus Yugipedia', r.status); process.exit(1); } await wait(2000); return (await r.json()).query; };
const read = t => { const out = []; let def = []; for (const line of String(t).split('\n')){ if (/^\{\{Set list/i.test(line)){ const m = line.match(/rarities=([^|}]*)/); def = m ? m[1].split(',').map(s => s.trim()).filter(Boolean) : []; continue; }
  const a = line.split('//')[0].split(';').map(s => s.trim()); if (a.length < 2 || !/^[A-Z0-9]+-[A-Z]*\d+/i.test(a[0])) continue; out.push([a[0].toUpperCase(), a[1], a[2] ? a[2].split(',').map(s => s.trim()).filter(Boolean) : def]); } return out; };
const MON = 'january february march april may june july august september october november december'.split(' '), p2 = n => String(n).padStart(2, '0');
const iso = t => { t = String(t || '').replace(/<.*/, '').trim().toLowerCase(); let m; if ((m = t.match(/^([a-z]+) (\d{1,2}),? (\d{4})$/)) && MON.includes(m[1])) return `${m[3]}-${p2(MON.indexOf(m[1]) + 1)}-${p2(m[2])}`; if ((m = t.match(/^([a-z]+),? (\d{4})$/)) && MON.includes(m[1])) return `${m[2]}-${p2(MON.indexOf(m[1]) + 1)}`; return /^\d{4}$/.test(t) ? t : ''; };
const find = JSON.parse(await readFile('data/find/ygo.json', 'utf8')), ids = new Map(find.c.filter(c => !/\(Skill Card\)$/i.test(c[1])).map(c => [norm(c[1]), c[0]])), names = new Map(find.c.map(c => [c[0], c[1]])), skill = new Map();
const J = async f => JSON.parse(await readFile(f, 'utf8').catch(() => '{}')), CT = Object.assign({}, ...(await Promise.all((await readdir('data/ct/ygo')).map(f => J('data/ct/ygo/' + f)))));
// Cartes sans aucune extension chez YGOPRODeck, et cartes de compétence (« Compensation (Skill Card) »)
{ const all = (await (await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes', { headers: { 'User-Agent': UA } })).json()).data || []; for (const c of all){ if (/\(Skill Card\)$/i.test(c.name) || c.type === 'Skill Card') skill.set(norm(c.name), c.id); else if (!ids.has(norm(c.name))) ids.set(norm(c.name), c.id); if (!names.has(c.id)) names.set(c.id, c.name); } }
const G = {}; for (const f of await readdir('data/yp/c')) Object.assign(G, JSON.parse(await readFile('data/yp/c/' + f, 'utf8')));
const cat = await (await fetch('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json', { headers: { 'User-Agent': UA } })).json(), key = f => f.replace(/^File:/, '').replace(/_/g, ' '), out = {};
// Toutes les pages en deux demandes : listes par tirage, et fiches des extensions (dates)
const TO = {}, ttl = (n, r) => `Set Card Lists:${n} (TCG-${r === '25' ? 'EN' : r})`, want = [...new Set(SETS.flatMap(([, n, , regs, o = {}]) => [n, ...(o.page ? [o.page] : []), ...regs.map(r => ttl(o.page || n, r)), ...(o.tp ? [ttl(n, 'EN')] : [])]))], P = {};
for (let i = 0; i < want.length; i += 50){ const q = await api({ prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: want.slice(i, i + 50).join('|') }); (q.pages || []).forEach(p => { P[p.title] = p.revisions?.[0].slots.main.content || ''; }); [...(q.normalized || []), ...(q.redirects || [])].forEach(x => { TO[x.from] = x.to; }); }
const ON = new Set(), RX = (ab, r) => r === '25' ? new RegExp(`-${ab}-EN-.*25th`) : new RegExp(`-${ab}-${r}-(?!.*(?:25th|-NC\\b|artwork|-OP\\b|-VG\\b|Reprint))`), sets = [];
for (const [ab, name, exp, regs, o = {}] of SETS){
  if (o.tp && !P[ttl(name, 'NA')]) P[ttl(name, 'NA')] = P[ttl(name, 'EN')]; const TPK = o.tp ? await J(`data/tcgp/${ab}.json`) : {}; o.pid = (c, R) => [].concat(CT[TPK[`${c}|${norm(R)}`]] || [0])[0];
  const L = regs.map(r => read(P[ttl(o.page || name, r)]).map(([c, n, rr]) => [(o.code || {})[r] ? o.code[r](c) : c, n, o.rar || rr])), prod = {};
  cat.products.filter(p => p.idExpansion === exp && !/dummy/i.test(p.name)).forEach(p => (prod[norm(p.name)] ||= []).push(p.idProduct)); Object.values(prod).forEach(l => l.sort((a, b) => a - b));
  const by = {}; L.forEach((l, k) => l.forEach(([code, n, rr]) => { (by[norm(n)] ||= { n, l: [] }).l.push([k, code, rr]); }));
  // Produits rangés par n° : l'ancien est l'Amérique du Nord, puis Europe, Océanie, mondial (vérifié sur le Magicien Sombre de LOB, pages enregistrées par Ivan, et sur les cartes absentes d'Europe des decks)
  const bad = []; for (const [k, x] of Object.entries(by)){ const l0 = prod[k] || [], l = o.pick ? o.pick(l0) : l0; if (o.cm || o.tp) x.cm = 1; else if (l.length !== x.l.length) bad.push(`${x.n} : ${x.l.map(a => a[1]).join(',')} ↔ ${l.join(',')}`); else x.cm = l; }
  console.log('==', name, regs.map((r, i) => `${r} ${L[i].length} (${(L[i][0] || [])[0]})`).join(' · '), '· produits', Object.values(prod).flat().length, '· différents', bad.length, bad.slice(0, 12).join(' | '), '· sans liste', Object.keys(prod).filter(k => !by[k]).length);
  const f = Object.fromEntries([...String(P[o.page || name] || '').matchAll(/^\s*\|\s*(en|na|eu|oc)_release_date\s*=\s*([^\n]*)/gim)].map(m => [m[1].toLowerCase(), iso(m[2])]));
  // Numéros sans lien CardTrader : même nom, une seule version, dans l'extension Cardmarket la plus ressemblante
  if (o.tp){ const ns = new Set(Object.keys(by)), ex = {}; for (const p of cat.products) (ex[p.idExpansion] ||= new Set()).add(norm(p.name)); const best = Object.entries(ex).map(([e, q]) => { const i = [...ns].filter(n => q.has(n)).length; return [e, i / (ns.size + q.size - i)]; }).sort((a, b) => b[1] - a[1])[0], L1 = {};
    if (best[1] > 0.8) cat.products.filter(p => p.idExpansion === +best[0]).forEach(p => (L1[norm(p.name)] ||= []).push(p.idProduct)); const pid0 = o.pid; o.pid = (c, R, n) => pid0(c, R) || ((L1[norm(n)] || []).length === 1 ? L1[norm(n)][0] : 0); console.log('extension Cardmarket', name, best.join(' ')); }
  if (o.date === 'auto'){ o.date = f.na || f.en || f.eu || ''; console.log('date', name, o.date, String(P[name] || '').slice(0, 80).replace(/\n/g, ' ')); }
  sets.push({ ab, name, regs, o, by, d: regs.length > 1 ? Object.fromEntries(regs.map(r => [r, f[{ NA: 'na', EU: 'eu', AU: 'oc', EN: 'en' }[r]] || '']).filter(([r, v]) => v && !(ab === 'SRL' && r === 'NA'))) : {} }); }
const files = [...new Set(sets.flatMap(s => Object.values(s.by).flatMap(x => ((G[names.get(ids.get(norm(x.n)))] || {}).f || []).filter(y => (s.o.tp ? ['NA', 'EN'] : s.regs).some(r => RX(s.ab, r).test(y))))))];
for (let i = 0; i < files.length; i += 50) ((await api({ prop: 'imageinfo', iiprop: 'url', titles: files.slice(i, i + 50).map(f => 'File:' + f.slice(2)).join('|') })).pages || []).forEach(p => { if (p.imageinfo) ON.add(key(p.title)); });
console.log('scans cités', files.length, 'en ligne', ON.size);
for (const { ab, name, regs, o, by, d } of sets){ const S = out[name] = { ab, px: ab + (regs[0] === '25' ? '~25' : '~'), d, ...(regs.length === 1 ? { one: 1 } : {}), ...(o.tp ? { en: 1 } : {}), ...(o.date ? { date: o.date } : {}), c: {} }, noS = {}, noId = []; let nb = 0, no = 0;
  for (const x of Object.values(by)){ const id = ids.get(norm(x.n)) || o.tp && (skill.get(norm(x.n)) || skill.get(norm(x.n.replace(/ \((?:card|Skill Card)\)$/i, '')))); if (!id){ noId.push(x.n); continue; } const f = ((G[names.get(id)] || {}).f || []).filter(y => ON.has(key(y.slice(2))));
    x.l.sort((a, b) => a[0] - b[0]).forEach(([k, code, rr], i) => { const im = f.filter(y => RX(ab, regs[k]).test(y)).sort((a, b) => /-1E\b/.test(b) - /-1E\b/.test(a))[0] || 0; if (!im) noS[regs[k]] = (noS[regs[k]] || 0) + 1;
      rr.forEach((r, j) => { const R = RAR[r.toLowerCase()] || r, c = o.tp ? o.pid(code, R, x.n) : o.cm ? (o.cm[code] || [])[j] || 0 : x.cm ? x.cm[i] : 0, m = o.tp ? f.filter(y => RX(ab, 'NA').test(y) || RX(ab, 'EN').test(y)).find(y => new RegExp(`-${(Object.entries(RAR).find(x => x[1] === R) || [r])[0]}-`, 'i').test(y)) || 0 : o.cm ? f.find(y => RX(ab, '25').test(y) && y.includes(j ? '-QCScR-' : '-UR-')) || im : im; if (!c) no++; (S.c[id] ||= []).push([code, R, c, m, regs[k]]); nb++; }); }); }
  console.log(' ', name, 'cartes', Object.keys(S.c).length, 'versions', nb, 'sans produit', no, 'sans carte', noId.join(' | '), 'sans scan', JSON.stringify(noS), 'dates', JSON.stringify(d)); }
if (process.env.TEST) console.log('essai', JSON.stringify(out).length); else await writeFile('data/yreg.json', JSON.stringify(out));
