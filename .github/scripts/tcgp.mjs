// Construit data/tcgp/<PREFIXE>.json : « CODE|rareté[|EA] » → n° de produit TCGplayer (photo de la carte)
// Source : tcgcsv.com, copie publique quotidienne du catalogue TCGplayer (catégorie 2 = Yu-Gi-Oh!)
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
const BASE = 'https://tcgcsv.com/tcgplayer/2';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url){
  for (let i = 0; i < 4; i++){
    try { const r = await fetch(url, { headers: { 'user-agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)' } });
      if (r.ok) return r.json(); } catch {}
    await sleep(1500 * (i + 1));
  }
  throw new Error('échec ' + url);
}
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const groups = (await get(`${BASE}/groups`)).results;
const out = {};
const grpPre = {};   // extension TCGplayer → { sigle : nombre de cartes } (pour les visuels d'extension)
const alts = {};   // → data/tcgpalt.json, seulement les numéros à plusieurs produits
let done = 0;
const queue = groups.slice();
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length){
    const g = queue.shift();
    let res;
    try { res = (await get(`${BASE}/${g.groupId}/products`)).results || []; } catch { continue; }
    for (const p of res){
      const ex = Object.fromEntries((p.extendedData || []).map(e => [e.name, e.value]));
      const code = String(ex.Number || '').trim().toUpperCase();
      { const pre = (code.match(/^([A-Z0-9]{2,6})-/) || [])[1]; if (pre){ const m = (grpPre[g.groupId] ||= {}); m[pre] = (m[pre] || 0) + 1; } }
      if (!/^[A-Z0-9]+-[A-Z]{0,4}\d+[A-Z]?$/.test(code) || !ex.Rarity || !p.imageCount) continue;
      const key = `${code}|${norm(ex.Rarity)}${/extended art/i.test(p.name) ? '|EA' : ''}`;
      const pre = code.split('-')[0];
      (out[pre] ||= {});
      if (!(key in out[pre])) out[pre][key] = p.productId;
      ((alts[pre] ||= {})[key] ||= []).push([p.productId, p.name, g.groupId]);   // même numéro et même rareté : couleurs (Duelist League), illustrations (Rarity Collection)
    }
    if (++done % 100 === 0) console.log(done, '/', groups.length);
  }
}));
await mkdir('data/tcgp', { recursive: true });
await writeFile('data/tcgpalt.json', JSON.stringify(Object.fromEntries(Object.entries(alts).map(([p, m]) => [p, Object.fromEntries(Object.entries(m).filter(([, l]) => l.length > 1))]).filter(([, m]) => Object.keys(m).length).sort())));
let changed = 0;
for (const [pre, map] of Object.entries(out)){
  const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
  const txt = JSON.stringify(sorted);
  const f = `data/tcgp/${pre}.json`;
  const old = await readFile(f, 'utf8').catch(() => null);
  if (old !== txt){ await writeFile(f, txt); changed++; }
}
console.log('extensions :', Object.keys(out).length, '— fichiers modifiés :', changed);
// Visuels d'extension Yu-Gi-Oh! : numéro d'extension TCGplayer par sigle (« MAMS ») et par nom ; l'image publique de Collectr est rangée sous ce numéro
{ const c = {}, best = {}, n = {};
  for (const g of groups){
    n[norm(g.name)] = g.groupId;
    const m = grpPre[g.groupId] || {}, top = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 3 && (!best[top[0]] || top[1] > best[top[0]])){ best[top[0]] = top[1]; c[top[0]] = g.groupId; }
  }
  await writeFile('data/ygogrp.json', JSON.stringify({ c, n }));
  console.log('visuels d\'extension Yu-Gi-Oh! : sigles', Object.keys(c).length, '· noms', Object.keys(n).length); }

// ---- Pokémon japonais (catégorie TCGplayer « Pokemon Japan ») : index par nom anglais de la carte
// data/tcgpj/<1re lettre>.json : nom normalisé → [[n° produit, extension, numéro, rareté, photo ?], …]
// Sert à retrouver les éditions OCG des cartes sans numéro de Pokédex (Dresseurs, Objets, Énergies…)
const cats = (await get('https://tcgcsv.com/tcgplayer/categories')).results || [];
const jp = cats.find(c => /pok[eé]mon japan/i.test(c.name || c.displayName || ''));
if (jp){
  // « Pikachu - 216/SV-P », « Dragonite V - 049/071 » : le numéro n'appartient pas au nom
  const cleanName = s => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*\[.*?\]\s*/g, ' ').trim().replace(/\s+-\s+\S*\d\S*$/, '').trim();
  const key = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const jgroups = (await get(`https://tcgcsv.com/tcgplayer/${jp.categoryId}/groups`)).results || [];
  const jname = {};   // nom normalisé → nom anglais écrit normalement (data/jpnames.json, pour find-jp.mjs)
  const idx = {}, jg = {};   // jg : extension japonaise TCGplayer → cartes (pour le lien avec Cardmarket)
  // Par sigle d'extension et numéro (« sv-p » → { 216: n° produit }) : photo d'une carte japonaise de TCGdex sans visuel
  const byNum = {}, gcode = n => ((String(n).match(/^([A-Za-z0-9+-]+)(?::|\s+Promotional)/i) || [])[1] || '').replace(/\+$/, 'p').toLowerCase();
  // Noms anglais et dates des extensions japonaises (onglet Extensions → Japon) : data/jpsets.json { "<sigle>": [nom anglais, date] }
  { const jpsets = {}; for (const g of jgroups){ const c = gcode(g.name); if (c && !jpsets[c]) jpsets[c] = [String(g.name).replace(/^[A-Za-z0-9+-]+:\s*/, '').trim(), String(g.publishedOn || '').slice(0, 10)]; }
    await writeFile('data/jpsets.json', JSON.stringify(jpsets)); console.log('extensions japonaises nommées :', Object.keys(jpsets).length); }
  const tpGroups = {};
  const q = jgroups.slice();
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (q.length){
      const g = q.shift();
      let res; try { res = (await get(`https://tcgcsv.com/tcgplayer/${jp.categoryId}/${g.groupId}/products`)).results || []; } catch { continue; }
      for (const p of res){
        const ex = Object.fromEntries((p.extendedData || []).map(e => [e.name, e.value]));
        if (!ex.Number) continue;
        const k = key(cleanName(p.name)); if (!k) continue; jname[k] ||= cleanName(p.name);
        const f = /[a-z]/.test(k[0]) ? k[0] : '0';
        // Numéro du nom (« Mew ex - 002/043 ») différent du champ Number (151/165) : réimpression d'un deck/coffret rangée dans l'extension du moment
        const nn = (p.name.match(/ - ([A-Z]*\d+\/[A-Z]*\d+)\s*$/) || [])[1], tot = s => parseInt(String(s).split('/')[1], 10), odd = nn && tot(nn) !== tot(ex.Number);   // total différent seulement (sinon simple faute de frappe)
        ((idx[f] ||= {})[k] ||= []).push([p.productId, odd ? `Deck ou coffret (${g.name})` : g.name, odd ? nn : String(ex.Number), ex.Rarity || '', p.imageCount > 0 ? 1 : 0, /mirror|reverse/i.test(p.name) ? 1 : 0, ...(odd ? [String(ex.Number).trim()] : [])]);
        { const n = parseInt(String(ex.Number).replace(/^[A-Za-z]+/, ''), 10);
          // cartes à lettre (Mew R/G/B « R/RGB », énergies « DAR », « FIR »…) : clé = lettres, comme le localId de TCGdex
          const L = /^\s*([A-Za-z]+)\s*(?:\/|$)/.exec(String(ex.Number)), k2 = n || (L ? L[1].toUpperCase() : null);
          if (k2 && p.imageCount > 0 && !/mirror|reverse/i.test(p.name)){ const x = (tpGroups[g.groupId] ||= { name: g.name, cards: {} }); if (!x.cards[k2]) x.cards[k2] = p.productId; } }
        { const gc = gcode(g.name), n = parseInt(String(ex.Number), 10);
          if (gc && n && p.imageCount > 0 && !/mirror|reverse/i.test(p.name)){ const m = (byNum[gc] ||= {}); if (!m[n]) m[n] = p.productId; } }
        if (!/mirror|reverse/i.test(p.name)) (jg[g.groupId] ||= []).push({ pid: p.productId, k, num: parseInt(String(ex.Number), 10) || 0 });   // versions miroir : même produit Cardmarket (prix reverse)
      }
    }
  }));
  await mkdir('data/tcgpj', { recursive: true }); await writeFile('data/jpnames.json', JSON.stringify(jname));
  for (const [f, m] of Object.entries(idx)) await writeFile(`data/tcgpj/${f}.json`, JSON.stringify(m));
  await rm('data/tcgpjn', { recursive: true, force: true }); await mkdir('data/tcgpjn', { recursive: true });
  for (const [c, m] of Object.entries(byNum)) await writeFile(`data/tcgpjn/${encodeURIComponent(c)}.json`, JSON.stringify(m));
  console.log('Pokémon japonais :', jgroups.length, 'extensions');
  // Photos TCGplayer des cartes japonaises par extension TCGdex (data/jpsetlist.json) : data/jpimg/tp/<id>.json { n: n° produit }
  { const JPL = JSON.parse(await readFile('data/jpsetlist.json', 'utf8').catch(() => '{}'));
    const nk = s => key(String(s || '').replace(/^[A-Za-z0-9+-]+:\s*/, ''));
    const byCode = {}, byName = {}; for (const [sid, v] of Object.entries(JPL)){ byCode[v[0]] = sid; if (v[1]) (byName[nk(v[1])] ||= []).push(sid); }
    const out = {};
    for (const x of Object.values(tpGroups)){
      const c = gcode(x.name), sids = new Set([...(c && byCode[c.replace(/[^a-z0-9]/g, '')] ? [byCode[c.replace(/[^a-z0-9]/g, '')]] : []), ...(byName[nk(x.name)] || [])]);
      for (const sid of sids) out[sid] = { ...(out[sid] || {}), ...x.cards };
    }
    await rm('data/jpimg/tp', { recursive: true, force: true }); await mkdir('data/jpimg/tp', { recursive: true });
    for (const [sid, m] of Object.entries(out)) await writeFile(`data/jpimg/tp/${encodeURIComponent(sid)}.json`, JSON.stringify(m));
    console.log('photos TCGplayer japonaises reliées :', Object.keys(out).length, 'extensions'); }

  // ---- Lien avec Cardmarket : data/cmjp/<tranche>.json (n° de produit TCGplayer japonais → n° de produit Cardmarket)
  // Extension Cardmarket = celle qui partage le plus de cartes (même nom anglais) avec l'extension TCGplayer, à taille comparable ;
  // versions d'une même carte : rangées par numéro chez TCGplayer, par n° de produit chez Cardmarket (V1, V2…)
  const pl = ((await get('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json')) || {}).products || [];
  const ck = s => key(String(s || '').replace(/\s*\[.*?\]\s*/g, ' '));
  const byExp = {}, expsOf = {};
  for (const p of pl){ const k = ck(p.name); if (!k) continue;
    ((byExp[p.idExpansion] ||= {})[k] ||= []).push(p.idProduct);
    (expsOf[k] ||= new Set()).add(p.idExpansion); }
  const out = {};
  let linked = 0;
  for (const cards of Object.values(jg)){
    const names = new Set(cards.map(c => c.k));
    const score = {};
    for (const k of names) for (const e of expsOf[k] || []) score[e] = (score[e] || 0) + 1;
    let best = null, bj = 0;
    for (const [e, n] of Object.entries(score)){ const size = Object.keys(byExp[e]).length;
      const j = n / (names.size + size - n); if (j > bj){ bj = j; best = e; } }
    if (!best || bj < 0.5) continue;
    for (const k of names){
      const tp = cards.filter(c => c.k === k).sort((a, b) => a.num - b.num || a.pid - b.pid);
      const cm = (byExp[best][k] || []).slice().sort((a, b) => a - b);
      if (!cm.length || tp.length !== cm.length) continue;
      tp.forEach((c, i) => { (out[Math.floor(c.pid / 20000)] ||= {})[c.pid] = cm[i]; linked++; });
    }
  }
  await mkdir('data/cmjp', { recursive: true });
  for (const [b, m] of Object.entries(out)) await writeFile(`data/cmjp/${b}.json`, JSON.stringify(m));
  console.log('cartes japonaises reliées à Cardmarket :', linked);
}

// ---- Versions spéciales des cartes Pokémon (catalogue anglais, catégorie 3) : data/tcgpv/<id TCGdex de l'extension>.json
// { numéro : [[type, libellé, n° produit TCGplayer, photo ?], …] } — Holo Cosmos, tampons (Pokémon Day, avant-première, Staff, ligue…),
// motifs Poké Ball / Master Ball / Énergie, Cracked Ice… Les versions vendues dans un autre produit (« Pikachu - 051/162 (Cosmos Holo) »)
// sont rattachées à la carte de l'extension qui a le même nom et le même numéro.
{
  const P3 = 'https://tcgcsv.com/tcgplayer/3';
  const KINDS = [
    [/ball league/i, 'event', s => `Tampon (${s})`], [/^game ?stop( (exclusive|promo))?$/i, 'event', 'Tampon (GameStop)'], [/^eb ?games( (exclusive|promo))?$/i, 'event', 'Tampon (EB Games)'],
    [/^gym$/i, 'event', 'Tampon (Pokémon TCG Gym)'], [/^non[- ]?holo$/i, 'nonholo', 'Non Holo'],
    [/reverse cosmos/i, 'cosmos', 'Cosmos Reverse'], [/pok[eé]mon together/i, 'event', 'Tampon (Pokémon Ensemble)'],
    [/cosmos/i, 'cosmos', 'Holo Cosmos'], [/cracked ice/i, 'cracked', 'Holo Cracked Ice'],
    [/master ?ball/i, 'masterball', 'Reverse Master Ball'], [/^pok[eé] ?ball( pattern)?$/i, 'pokeball', 'Reverse Poké Ball'],
    [/energy symbol/i, 'energy', 'Reverse Énergie'],
    [/^(dusk|love|friend|quick|great|ultra|premier|heal|timer|nest|repeat|luxury|net|level|moon|fast|lure|heavy|dream|beast|safari|sport|park|dive|cherish) ball/i, 'ball', null],
    [/pok[eé]mon day/i, 'pday', 'Tampon Pokémon Day'], [/pre-?release/i, 'prerelease', 'Tampon avant-première'], [/\bstaff\b/i, 'staff', 'Tampon Staff'],
    [/pok[eé]mon center/i, 'pcenter', 'Tampon (Pokémon Center)'], [/holiday calendar/i, 'event', 'Calendrier de l\'Avent'],
    [/\d+(st|nd|rd|th) (celebration|anniversary)/i, 'event', null],
    [/league|championship|regional|worlds|\bgym\b|stamp/i, 'event', null]
  ];
  const kindOf = s => { for (const [re, k, l] of KINDS) if (re.test(s)) return [k, typeof l === 'function' ? l(s) : l || s.replace(/^#\d+\s*/, '')]; return null; };
  const nkey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const numKey = s => String(s || '').split('/')[0].trim().toLowerCase().replace(/^([a-z]*)0+(\d)/, '$1$2');
  const baseName = s => nkey(String(s).replace(/\s*\([^)]*\)/g, '').replace(/\s+-\s+.*$/, ''));
  // Extensions TCGdex (anglais) : sigle officiel et nom
  const tsets = await (await fetch('https://api.tcgdex.net/v2/en/sets')).json();
  const byAbbr = {}, byName = {};
  const tq = tsets.filter(s => !/^(A\d|B\d|P-A)/.test(s.id));
  await Promise.all(Array.from({ length: 6 }, async () => { while (tq.length){ const s = tq.shift();
    const d = await fetch(`https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(s.id)}`).then(r => r.json()).catch(() => null);
    const ab = d && d.abbreviation && d.abbreviation.official;
    if (ab && !byAbbr[ab.toUpperCase()]) byAbbr[ab.toUpperCase()] = s.id;
    byName[nkey(s.name)] ||= s.id; } }));
  const g3 = (await get(`${P3}/groups`)).results;
  // Promos de chaque bloc : noms de TCGplayer → extensions TCGdex (les sigles ne correspondent pas)
  const PROMO = [[/^mega evolution promo|^ME: Mega Evolution Promo/i, 'mep'], [/scarlet & violet promo/i, 'svp'], [/sword & shield promo/i, 'swshp'], [/^SM Promos/i, 'smp'], [/^XY Promos/i, 'xyp'], [/^Black and White Promos/i, 'bwp'],
    [/^HGSS Promos/i, 'hgssp'], [/^Diamond and Pearl Promos/i, 'dpp'], [/^Nintendo Promos/i, 'np'], [/^WoTC Promo/i, 'basep']], PROMOS = new Set(PROMO.map(x => x[1]));
  console.log('groupes de promos :', g3.filter(g => /promo/i.test(g.name)).map(g => g.name + ' [' + g.abbreviation + ']').join(' · '));
  const setOfGroup = g => (PROMO.find(([re]) => re.test(g.name)) || [])[1] || byAbbr[String(g.abbreviation || '').toUpperCase()] || byName[nkey(String(g.name).replace(/^[A-Za-z0-9&.' ]+:\s*/, ''))] || byName[nkey(g.name)] || (/^SM Base Set$/i.test(g.name) ? 'sm1' : byName[nkey(String(g.name).replace(/^(?:SM|XY)\s*-\s*/i, ''))]) || null;
  const base = {};   // « nom|numéro complet » → id TCGdex (cartes normales des extensions)
  const specials = [], raws = [];   // raws : noms complets des produits (data/probe/tcgraw/<extension>.json), pour contrôler les versions avec Pokécardex
  const q3 = g3.slice();
  await Promise.all(Array.from({ length: 4 }, async () => { while (q3.length){ const g = q3.shift();
    if (/world championship|trainer kit/i.test(g.name)) continue;
    let res; try { res = (await get(`${P3}/${g.groupId}/products`)).results || []; } catch { continue; }
    const sid = setOfGroup(g);
    for (const p of res){
      const ex = Object.fromEntries((p.extendedData || []).map(e => [e.name, e.value]));
      if (!ex.Number) continue;
      const suf = [...p.name.matchAll(/\(([^)]+)\)/g)].map(m => m[1]).filter(s => !/^#?\d+$/.test(s));
      const kinds = suf.map(kindOf).filter(Boolean), pick = f => { const x = kinds.find(f); if (x){ kinds.splice(kinds.indexOf(x), 1); kinds.unshift(x); } };
      pick(x => /^Tampon \((GameStop|EB Games)/.test(x[1]));   // « (GameStop) (Cosmos Holo) » : le tampon distingue la version
      if (/\[staff\]/i.test(p.name) && kinds[0]) kinds[0] = ['staff', `Staff (${kinds[0][1].replace(/^Tampon \(?|\)$/g, '')})`];   // « (Prerelease) [Staff] »
      // Relevé de Pokécardex (Aventures Ensemble, 28/12) : nom de l'extension imprimé sur la carte, tampon Play! Pokémon Prize Pack, année du calendrier
      for (const x of kinds){ const st = x[0] === 'event' && x[1].match(/^(.+?) stamp(ed)?$/i);
        if (st && Object.keys(byName).some(n => n === nkey(st[1]) || n === nkey(st[1]) + 's')) x[1] = 'Tampon (logo extension)';
        if (x[0] === 'cosmos' && /prize pack/i.test(g.name)) x[1] = 'Holo Cosmos (PPS)';
        // calendriers sortis en septembre 2022, 2023, 2024 et 2025 : les numéros de produit TCGplayer se suivent
        if (/^Calendrier/.test(x[1])){ const y = p.productId < 400000 ? 2022 : p.productId < 540000 ? 2023 : p.productId < 600000 ? 2024 : p.productId < 690000 ? 2025 : null; if (y) x[1] += ' ' + y; } }
      // Decks à thème : la carte rare y est sans foil (« Noivern », groupe Deck Exclusives)
      if (!kinds.length && !suf.length && /^deck exclusives$/i.test(g.name) ) kinds.push(['nonholo', 'Non Holo', 'sv']);
      raws.push({ sid, name: baseName(p.name), num: String((p.name.match(/ - ([A-Z]*\d+\/[A-Z]*\d+)/i) || [])[1] || ex.Number).toLowerCase(), row: [p.productId, p.name, g.name, p.imageCount > 0 ? 1 : 0] });
      if (!kinds.length){ if (sid && !suf.length) base[`${baseName(p.name)}|${String(ex.Number).toLowerCase()}`] ||= sid; continue; }
      specials.push({ sid, name: baseName(p.name), num: String(ex.Number).toLowerCase(), nameNum: (p.name.match(/ - ([A-Z]*\d+\/[A-Z]*\d+)/i) || [])[1], kind: kinds[0], pid: p.productId, photo: p.imageCount > 0 ? 1 : 0, jumbo: /^jumbo cards$/i.test(g.name) });
    }
  } }));
  { const R = {}; for (const x of raws){ const sid = base[`${x.name}|${x.num}`] || x.sid; if (sid) ((R[sid] ||= {})[numKey(x.num)] ||= []).push(x.row); }
    await rm('data/probe/tcgraw', { recursive: true, force: true }); await mkdir('data/probe/tcgraw', { recursive: true }); let n = 0;
    for (const [sid, m] of Object.entries(R)){ for (const k of Object.keys(m)) if (!PROMOS.has(sid) && m[k].length < 2 && !/\([^)]*[a-z]/i.test(m[k][0][1])) delete m[k]; if (Object.keys(m).length){ n++; await writeFile(`data/probe/tcgraw/${encodeURIComponent(sid)}.json`, JSON.stringify(m)); } }
    console.log('noms complets :', n, 'extensions'); }
  const outv = {}; let linked = 0, lost = 0;
  for (const s of specials){
    const full = String(s.nameNum || s.num).toLowerCase();
    const sid = base[`${s.name}|${full}`] || (s.sid && base[`${s.name}|${s.num}`] === s.sid ? s.sid : null) || (!s.nameNum ? s.sid : null);
    if (!sid){ lost++; continue; }
    if ((s.jumbo && sid !== 'jumbo') || (s.kind[2] === 'sv' && !/^(sv|me)\d/.test(sid))) continue;   // format géant ; « Non Holo » des decks : depuis Écarlate et Violet
    const k = numKey(full), list = ((outv[sid] ||= {})[k] ||= []);
    if (!list.some(x => x[2] === s.pid)){ list.push([s.kind[0], s.kind[1], s.pid, s.photo]); linked++; }
  }
  await rm('data/tcgpv', { recursive: true, force: true });
  await mkdir('data/tcgpv', { recursive: true });
  for (const [sid, m] of Object.entries(outv)) await writeFile(`data/tcgpv/${sid}.json`, JSON.stringify(m));
  await writeFile('data/tcgpv.json', JSON.stringify(Object.fromEntries(Object.keys(outv).map(k => [k, 1]))));
  console.log(`versions spéciales Pokémon : ${linked} rattachées, ${lost} sans carte d'origine, ${Object.keys(outv).length} extensions`);
}
