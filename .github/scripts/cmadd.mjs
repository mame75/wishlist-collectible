// Cardmarket : versions « Additionals » d'une carte (motif Poké Ball, Master Ball… vendues comme produits à part, V1, V2…)
// data/cmadd/<tranche>.json { "<n° produit Cardmarket de la carte>": [n° produits des versions Additionals, dans l'ordre V1, V2…] }
// D'après le catalogue public de Cardmarket : même nom exact (avec l'attaque entre crochets), extension « Additionals » ajoutée
// en même temps ou après l'extension principale et dont presque toutes les cartes existent dans l'extension principale.
import { writeFile, rm, mkdir } from 'node:fs/promises';
const get = async u => { for (let k = 0; k < 3; k++){ try { const r = await fetch(u); if (r.ok) return await r.json(); } catch {} await new Promise(r => setTimeout(r, 3000)); } return null; };
const pl = ((await get('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json')) || {}).products || [];
if (!pl.length){ console.log('catalogue Cardmarket injoignable'); process.exit(0); }
const day = s => { const t = Date.parse(String(s || '').replace(' ', 'T') + 'Z'); return Number.isFinite(t) && t > 0 ? t / 864e5 : null; };
const exps = new Map(), byName = new Map();
for (const p of pl){
  const d = day(p.dateAdded);
  if (!exps.has(p.idExpansion)) exps.set(p.idExpansion, { names: new Map(), d0: Infinity });
  const x = exps.get(p.idExpansion); x.names.set(p.name, (x.names.get(p.name) || 0) + 1); if (d != null) x.d0 = Math.min(x.d0, d);
  if (!byName.has(p.name)) byName.set(p.name, []); byName.get(p.name).push({ ...p, d });
}
const isAdd = (a, e) => {   // l'extension a est-elle l'« Additionals » de l'extension e ?
  const A = exps.get(a), E = exps.get(e); if (!A || !E || a === e || A.names.size >= E.names.size) return false;
  if (!(A.d0 >= E.d0 - 7)) return false;
  let inE = 0; for (const k of A.names.keys()) if (E.names.has(k)) inE++;
  const multi = [...A.names.values()].filter(n => n >= 2).length / A.names.size;
  return inE / A.names.size >= 0.85 && (multi >= 0.5 || A.names.size <= 0.6 * E.names.size);
};
const memo = new Map(), addOf = (a, e) => { const k = a + '|' + e; if (!memo.has(k)) memo.set(k, isAdd(a, e)); return memo.get(k); };
const out = {}; let n = 0; const sets = new Map();
for (const list of byName.values()){
  if (list.length < 2) continue;
  for (const p of list){
    if (p.d == null) continue;
    // Une fois l'extension Additionals reconnue, toutes ses versions de la carte comptent, même ajoutées des mois plus tard (Holo Cosmos…)
    const sib = list.filter(q => q.idExpansion !== p.idExpansion && q.d != null && (q.d - p.d) >= -7 && addOf(q.idExpansion, p.idExpansion)).map(q => q.idProduct).sort((a, b) => a - b);
    if (!sib.length) continue;
    (out[Math.floor(p.idProduct / 20000)] ||= {})[p.idProduct] = sib; n++;
    const k = p.idExpansion + '→' + exps.get(p.idExpansion) && list.find(q => q.idProduct === sib[0]).idExpansion; sets.set(p.idExpansion + '→' + k, (sets.get(p.idExpansion + '→' + k) || 0) + 1);
  }
}
await rm('data/cmadd', { recursive: true, force: true }); await mkdir('data/cmadd', { recursive: true });
for (const [b, m] of Object.entries(out)) await writeFile(`data/cmadd/${b}.json`, JSON.stringify(m));
console.log(`Cartes avec versions Additionals : ${n} — couples d'extensions : ${sets.size}`);
console.log(JSON.stringify([...sets.entries()].slice(0, 80)));
for (const p of (byName.get('Exeggcute [Ram]') || [])) console.log('Exeggcute [Ram]', p.idProduct, p.idExpansion, p.dateAdded, JSON.stringify((out[Math.floor(p.idProduct / 20000)] || {})[p.idProduct] || null));
