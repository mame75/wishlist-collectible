// Page Home (26/12/2026, demande d'Ivan) → data/home.json, refait chaque jour après la liste de la page Recherche (data/find) :
//   tops : les 3 cartes les plus chères des extensions récentes (grand bloc du haut) · luck : belles cartes pour « Au hasard » · next : extensions annoncées
import { readFile, writeFile } from 'node:fs/promises';
const UA = { 'User-Agent': 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)' }, wait = ms => new Promise(r => setTimeout(r, ms));
const get = async u => { for (let i = 0; i < 4; i++){ try { const r = await fetch(u, { headers: UA }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch {} await wait(1500 * (i + 1)); } return null; };
const load = async (f, d) => JSON.parse(await readFile(f, 'utf8').catch(() => JSON.stringify(d)));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const today = new Date().toISOString().slice(0, 10), old = await load('data/home.json', {}), TCGP = 'https://tcgplayer-cdn.tcgplayer.com/product/';
const tops = {}, luck = [], pick = (l, n) => { const a = l.slice(), o = []; while (a.length && o.length < n) o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return o; };
const put = (k, l) => { const seen = new Set(), o = []; for (const c of l.sort((a, b) => b.price - a.price)){ if (seen.has(c.id)) continue; seen.add(c.id); o.push(c); if (o.length === 3) break; } if (o.length === 3) tops[k] = o; };

/* ---- Pokémon ---- */
{ const j = await load('data/find/pkm.json', { c: [] }), p = (await load('data/find/pkm-p.json', { p: [] })).p, by = {}, nice = [];
  j.c.forEach((c, i) => { const [s, lid, name, r, , , il, fl] = c, sid = j.sets[s]; if (!(fl & 3) || !(p[i] > 0)) return;
    const o = { game: 'pkm', id: `${sid}-${lid}`, lang: fl & 8 ? 'en' : 'fr', name, set: sid, rarity: j.rar[r], price: p[i], img: `https://assets.tcgdex.net/${fl & 1 ? 'fr' : 'en'}/${j.path[s]}/${lid}/high.webp` };
    (by[sid] ||= []).push(o); if (/^illustration (sp[ée]ciale )?rare$/i.test(o.rarity) && (fl & 1)) nice.push(o); });
  for (const k in by) if (/^(me|sv|30th)/.test(k)) put('pkm:' + k, by[k]);
  luck.push(...pick(nice, 60)); }

/* ---- Yu-Gi-Oh! ---- */
const YS = await get('https://db.ygoprodeck.com/api/v7/cardsets.php') || [];
{ const j = await load('data/find/ygo.json', { c: [] }), P = await load('data/find/ygo-p.json', { rar: [], p: {} }), by = {}, nice = [], TP = {};
  const lim = new Date(Date.now() - 500 * 864e5).toISOString().slice(0, 10), recent = new Set(YS.filter(x => x.tcg_date > lim && x.num_of_cards >= 40).map(x => x.set_name));
  for (const [id, en, fr, , , , , prints] of j.c) for (const [s, code, r, ea] of prints){ const set = j.sets[s], rar = j.rar[r], n = norm(rar), good = /^(starlightrare|ghostrare|quartercenturysecretrare|collectorsrare|ultimaterare|grandmasterrare)$/.test(n);
    if (!recent.has(set) && !good) continue; const i = code.indexOf('-'), pre = code.slice(0, i), a = (P.p[pre] || {})[code.slice(i + 1)] || [], t = TP[pre] ||= await load(`data/tcgp/${pre}.json`, {});
    for (const e of ea === 2 ? [0, 1] : [ea ? 1 : 0]){ const key = n + (e ? '|EA' : ''), z = a.findIndex((x, y) => y % 2 === 0 && P.rar[x] === key), price = z < 0 ? 0 : a[z + 1], pid = t[`${code}|${key}`]; if (!(price > 0) || !pid) continue;
      const o = { game: 'ygo', id, name: fr || en, set, number: code, rarity: rar, ...(e ? { ea: true } : {}), price, img: `${TCGP}${pid}_400w.jpg` };
      if (recent.has(set)) (by[set] ||= []).push(o); if (good) nice.push(o); } }
  for (const k in by) put('ygo:' + k, by[k]);
  luck.push(...pick(nice, 60)); }

/* ---- Extensions annoncées ----
   Yu-Gi-Oh! : YGOPRODeck (date européenne, cartes déjà dévoilées) ; les deux jeux : catalogue TCGplayer (produits, nombre de cartes et Pokémon cités dans la présentation).
   Noms des Pokémon en français par PokéAPI ; noms d'extensions en anglais tant que les noms français ne sont pas publiés. */
const SP = {}, sp = async en => SP[en] ??= await (async () => { const r = await get('https://pokeapi.co/api/v2/pokemon-species/' + en.toLowerCase().replace(/[’'.]/g, '').replace(/\s+/g, '-')); const f = r && (r.names || []).find(n => n.language.name === 'fr'); return f ? f.name : en; })();
const PROD = [[/pokemon center elite trainer box/i, "Coffret Dresseur d'élite (Pokémon Center)"], [/elite trainer box/i, "Coffret Dresseur d'élite"], [/half booster box/i, 'Demi-boîte de boosters'], [/booster box/i, 'Boîte de boosters'], [/booster bundle/i, 'Lot de boosters'], [/sleeved booster pack/i, 'Booster sous carton'],
  [/3-pack blister/i, 'Pack de 3 boosters'], [/single pack blister/i, 'Pack de 1 booster'], [/premium checklane blister/i, 'Pack premium'], [/build & battle box/i, 'Coffret Build & Battle'], [/booster pack/i, 'Booster'], [/structure deck/i, 'Deck de structure'], [/deck/i, 'Deck'], [/tin\b/i, 'Boîte en métal']];
const strip = t => String(t || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), total = t => { const m = t.match(/(\d{2,3})(?:[- ]card (?:booster )?set| total cards)/i) || t.match(/contains (\d{2,3}) cards/i) || t.match(/(?:over|more than) (\d{2,3}) (?:cards|new cards)/i); return m ? +m[1] : null; };
const next = [];
for (const x of YS.filter(x => x.tcg_date > today)){
  const en = (await get('https://db.ygoprodeck.com/api/v7/cardinfo.php?cardset=' + encodeURIComponent(x.set_name)) || {}).data || [], fr = {};
  for (const c of (en.length && (await get('https://db.ygoprodeck.com/api/v7/cardinfo.php?language=fr&id=' + en.map(c => c.id).join(',')) || {}).data) || []) fr[c.id] = c.name;
  next.push({ g: 'ygo', k: x.set_code, name: x.set_name, date: x.tcg_date, cards: en.map(c => { const p = (c.card_sets || []).filter(s => s.set_name === x.set_name), r = p.map(s => s.set_rarity); return { game: 'ygo', id: c.id, name: fr[c.id] || c.name, set: x.set_name, number: (p[0] || {}).set_code || '', rarity: r.find(y => /starlight/i.test(y)) || r[0] || '' }; }).sort((a, b) => a.number.localeCompare(b.number)) }); }
for (const [g, cat] of [['pkm', 3], ['ygo', 2]]) for (const x of ((await get(`https://tcgcsv.com/tcgplayer/${cat}/groups`) || {}).results || []).filter(x => String(x.publishedOn).slice(0, 10) > today)){
  const P = (await get(`https://tcgcsv.com/tcgplayer/${cat}/${x.groupId}/products`) || {}).results || [], ext = (p, n) => ((p.extendedData || []).find(e => e.name === n) || {}).value, txt = P.map(p => strip(ext(p, 'CardText') || ext(p, 'Description'))).join(' ');
  const name = x.name.replace(/^[A-Z0-9.]+:\s+/, ''), same = next.find(n => n.g === g && (n.k === x.abbreviation || norm(n.name) === norm(name))), e = same || { g, k: x.abbreviation || String(x.groupId), name, date: String(x.publishedOn).slice(0, 10), us: true, cards: [] }; if (!same) next.push(e);
  e.n = total(txt) || null; e.prod = [];
  for (const p of P){ const num = ext(p, 'Number'); if (num){ if (g === 'pkm') e.cards.push({ game: 'pkm', name: p.name, number: num, rarity: ext(p, 'Rarity') || '', img: p.imageCount ? `${TCGP}${p.productId}_400w.jpg` : null }); continue; }
    if (!p.imageCount || /\bcase\b|display|art bundle/i.test(p.name)) continue; const t = PROD.find(([r]) => r.test(p.name)); let l = t ? t[1] : p.name; const b = p.name.match(/\[([^\]]+?)( Line)?\]/); if (b && g === 'pkm') l += ` (${await sp(b[1])})`; e.prod.push([p.productId, l]); }
  if (g === 'pkm'){ e.poke = []; for (const m of new Set(txt.match(/(?:Mega )?[A-Z][a-zé’'-]+(?: [XYZ])? ex\b/g) || [])){ const [, mg, n, z] = m.match(/^(Mega )?(\S+)( [XYZ])? ex$/); e.poke.push(`${mg ? 'Méga-' : ''}${await sp(n)}${z || ''} ex`); } }
  console.log(e.g, e.k, e.name, e.date, '· cartes', e.n, '· dévoilées', e.cards.length, '· produits', e.prod.map(p => p[1]).join(', '), '·', (e.poke || []).join(', ')); }
/* ---- Extensions annoncées au Japon (26/12, demande d'Ivan) ----
   Yu-Gi-Oh! OCG : Yugipedia (dates par une requête, pages et listes de cartes : 4 demandes par jour, on s'arrête au premier refus et on garde la veille). Boosters d'au moins 40 cartes, sans Rush Duel.
   Pokémon : catalogue japonais de TCGplayer, et HAND_JP pour ce que la presse a annoncé avant lui. */
const HAND_JP = [{ g: 'pkm', jp: true, k: 'M7A', name: 'MEGA × MEGA Parade', date: '2027-02-19', rep: true, poke: ['Méga-Raichu X ex', 'Méga-Raichu Y ex'] }];   // PokéBeach et calendriers spécialisés ; date à confirmer
const HAND = { FLO: { n: 110, more: true, from: 'm7', fromName: 'Aura Seeker' } };   // Flowing Fists : plus de 110 cartes, reprend l'extension japonaise Aura Seeker (Bulbapedia)
for (const e of next) if (HAND[e.k]) Object.assign(e, HAND[e.k]);
const jp = [];
try {
  const yp = async p => { await wait(2500); const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ format: 'json', formatversion: '2', ...p }) }); if (!r.ok) throw new Error('Yugipedia ' + r.status); return r.json(); };
  const EN = 'January February March April May June July August September October November December'.split(' '), [Y, M, D] = today.split('-').map(Number), p2 = n => String(n).padStart(2, '0');
  const ask = Object.entries((await yp({ action: 'ask', query: `[[Japanese release date::>${D} ${EN[M - 1]} ${Y}]]|?Japanese release date|limit=60` })).query.results).map(([t, v]) => { const [, y, m, d] = String((v.printouts['Japanese release date'][0] || {}).raw).split('/'); return { t, date: d ? `${y}-${p2(m)}-${p2(d)}` : '' }; })
    .filter(x => x.date > today && !/promotional|prize|\bvol\.|\+1 expansion/i.test(x.t)).slice(0, 45);
  const read = async l => Object.fromEntries(((await yp({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: l.join('|') })).query.pages || []).map(p => [p.title, p.missing ? '' : p.revisions[0].slots.main.content]));
  const pg = ask.length ? await read(ask.map(x => x.t)) : {}, f = (t, k) => ((pg[t] || '').match(new RegExp(`^\\|\\s*${k}\\s*=[ \\t]*(.*)$`, 'm')) || [])[1] || '';
  const size = t => { const m = (pg[t] || '').match(/^\|\s*size\s*=\s*(?:\*\s*)?(\d+)/m); return m ? +m[1] : 0; };
  const L = ask.filter(x => /booster pack/i.test(f(x.t, 'type')) && !/rush duel/i.test(f(x.t, 'medium') + f(x.t, 'prefix')) && size(x.t) >= 40).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  if (L.length){ const cl = await read(L.map(x => `Set Card Lists:${x.t} (OCG-JP)`)), img = L.map(x => f(x.t, 'image').trim()).filter(Boolean), iu = {};
    if (img.length) for (const p of (await yp({ action: 'query', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '500', titles: img.map(i => 'File:' + i).join('|') })).query.pages || []) iu[p.title.replace(/^File:/, '')] = p.imageinfo && (p.imageinfo[0].thumburl || p.imageinfo[0].url);
    const all = (await get('https://db.ygoprodeck.com/api/v7/cardinfo.php') || {}).data || [], by = new Map(all.map(c => [norm(c.name), c.id])), { existsSync } = await import('node:fs');
    for (const x of L){ const pre = f(x.t, 'prefix').trim(), seen = new Set(), cards = [];
      for (const l of (cl[`Set Card Lists:${x.t} (OCG-JP)`] || '').split('\n')){ const m = l.match(/^([A-Z0-9/]+-JP\w+)\s*;\s*([^;]+?)\s*(?:;\s*([^;/]*))?(?:;|\/\/|$)/); if (!m || !m[2].trim() || seen.has(m[1])) continue; seen.add(m[1]);
        const n = m[2].replace(/\s*\((?:card|original)\)$/i, '').trim(), id = by.get(norm(n)); cards.push({ game: 'ygo', id: id && existsSync(`images/ygo/${String(id).slice(-2).padStart(2, '0')}/${id}.webp`) ? id : null, name: n, set: x.t, number: m[1], rarity: ((m[3] || '').split(',').pop() || '').trim(), ocg: true }); }
      jp.push({ g: 'ygo', jp: true, k: 'JP-' + (pre || x.t), name: x.t, date: x.date, n: size(x.t), cards: [...cards.filter(c => c.id), ...cards.filter(c => !c.id)], pic: iu[f(x.t, 'image').trim().replace(/_/g, ' ')] || iu[f(x.t, 'image').trim()] || null }); } }
} catch (e){ console.log('sorties OCG :', String(e)); jp.push(...(old.next || []).filter(x => x.jp && x.g === 'ygo' && x.date > today)); }
{ const l = ((await get('https://tcgcsv.com/tcgplayer/85/groups') || {}).results || []).filter(x => String(x.publishedOn).slice(0, 10) > today).map(x => ({ g: 'pkm', jp: true, k: 'JP-' + (x.abbreviation || x.groupId), name: x.name.replace(/^[A-Za-z0-9.-]+:\s+/, ''), date: String(x.publishedOn).slice(0, 10) }));
  jp.push(...l, ...HAND_JP.filter(h => h.date > today && !l.some(x => norm(x.name).replace(/x/g, '') === norm(h.name).replace(/x/g, '')))); }
for (const e of jp) console.log('JP', e.g, e.k, e.name, e.date, '· cartes', e.n, '· listées', (e.cards || []).length, 'dont', (e.cards || []).filter(c => c.id).length, 'avec visuel ·', e.pic || '');
next.push(...jp);
console.log(Object.keys(tops).length, 'extensions ·', luck.length, 'cartes au hasard ·', next.length, 'annoncées');
await writeFile('data/home.json', JSON.stringify({ updated: today, tops: Object.keys(tops).length ? tops : old.tops || {}, luck: luck.length ? luck : old.luck || [], next: next.sort((a, b) => a.date.localeCompare(b.date)) }));
