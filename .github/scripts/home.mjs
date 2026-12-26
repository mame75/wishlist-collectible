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

/* ---- Extensions annoncées ---- */
const next = YS.filter(x => x.tcg_date > today).map(x => ({ g: 'ygo', name: x.set_name, date: x.tcg_date }));
for (const [g, cat] of [['pkm', 3], ['ygo', 2]]){ const r = await get(`https://tcgcsv.com/tcgplayer/${cat}/groups`), l = ((r && r.results) || []).filter(x => String(x.publishedOn).slice(0, 10) > today);
  console.log(g, l.map(x => `${x.name} [${x.abbreviation}] ${String(x.publishedOn).slice(0, 10)}`).join(' · ') || 'aucune');
  if (g === 'pkm') next.push(...l.map(x => ({ g, name: x.name.replace(/^[A-Z0-9.]+:\s+/, ''), date: String(x.publishedOn).slice(0, 10) }))); }
console.log(Object.keys(tops).length, 'extensions ·', luck.length, 'cartes au hasard ·', next.length, 'annoncées');
await writeFile('data/home.json', JSON.stringify({ updated: today, tops: Object.keys(tops).length ? tops : old.tops || {}, luck: luck.length ? luck : old.luck || [], next: next.sort((a, b) => a.date.localeCompare(b.date)) }));
