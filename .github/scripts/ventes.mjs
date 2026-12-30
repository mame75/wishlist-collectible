// Relevé quotidien des ventes Cardmarket, d'après le guide des prix public.
// Le champ avg1 du guide = prix moyen du dernier jour où la carte s'est vendue ; avg7 = moyenne des 7 derniers jours avec vente.
// On note avg1 à chaque nouvelle vente, pour pouvoir calculer plus tard un prix médian, insensible à une vente anormale.
// Rangé sur la branche « ventes » (hors du site) : <jeu>-<tranche>.json, une ligne par produit :
//   n° de produit → [ventes normales, ventes holo], chaque liste = [jour, avg1, avg7, jour, avg1, avg7, …]
//   jour = jours depuis le 01/01/2026 (date du guide) ; 0 = vente antérieure au début du relevé, date inconnue.
// Usage : node ventes.mjs <dossier de la branche ventes>
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const DIR = process.argv[2], KEEP = 60; // 60 derniers jours avec vente gardés par produit
if (!DIR) throw new Error('dossier manquant');
await mkdir(DIR, { recursive: true });
const readJ = async f => { try { return JSON.parse(await readFile(join(DIR, f), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };

async function guide(id){
  for (let k = 0; k < 4; k++){
    try {
      const r = await fetch(`https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_${id}.json`);
      if (r.ok) return await r.json();
      console.log('guide', id, r.status);
    } catch (e) { console.log('guide', id, String(e.message)); }
    await new Promise(s => setTimeout(s, 15000 * (k + 1)));
  }
  throw new Error('guide illisible : ' + id);
}

// ajoute une vente si le guide a bougé ; renvoie 1 si c'en est une nouvelle
function add(l, day, p, m){
  if (!(p > 0)) return 0;
  const r2 = v => v == null ? 0 : Math.round(v * 100) / 100;
  p = r2(p); m = r2(m);
  const n = l.length;
  if (n && l[n - 2] === p && l[n - 1] === m) return 0;
  l.push(day, p, m);
  if (l.length > KEEP * 3) l.splice(0, l.length - KEEP * 3);
  return 1;
}

const state = (await readJ('etat.json')) || {};
for (const [game, id] of [['ygo', 3], ['pkm', 6]]){
  const j = await guide(id), list = j.priceGuides || [], made = String(j.createdAt || '');
  if (!/^\d{4}-\d\d-\d\d/.test(made) || list.length < 20000) throw new Error(`guide ${game} inattendu : ${made} ${list.length}`);
  if (state[game] && state[game].guide === made){ console.log(game, 'guide déjà relevé', made); continue; }
  const first = !state[game];
  const day = first ? 0 : Math.round((Date.parse(made.slice(0, 10)) - Date.parse('2026-01-01')) / 864e5);
  const by = {};
  for (const g of list) (by[Math.floor(g.idProduct / 20000)] ||= []).push(g);
  let nn = 0, nh = 0;
  for (const [b, gs] of Object.entries(by)){
    const f = `${game}-${b}.json`, d = (await readJ(f)) || {};
    for (const g of gs){
      const e = d[g.idProduct] || [[], []];
      nn += add(e[0], day, g.avg1, g.avg7);
      nh += add(e[1], day, g['avg1-foil'] ?? g['avg1-holo'], g['avg7-foil'] ?? g['avg7-holo']);
      if (e[0].length || e[1].length) d[g.idProduct] = e;
    }
    await writeFile(join(DIR, f), '{\n' + Object.entries(d).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(',\n') + '\n}\n');
  }
  state[game] = { guide: made, jours: ((state[game] || {}).jours || 0) + 1 };
  console.log(game, 'guide du', made, '—', list.length, 'produits, nouvelles ventes :', nn, 'normales,', nh, 'holo');
}
await writeFile(join(DIR, 'etat.json'), JSON.stringify(state, null, 1) + '\n');
