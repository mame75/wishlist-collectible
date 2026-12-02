// Cardmarket : extensions « Additionals » (versions Poké Ball, Master Ball… vendues à part) rattachées à leur extension principale
// data/cmadd.json { "<idExpansion principale>": "<idExpansion Additionals>" } — d'après le catalogue public de Cardmarket
import { writeFile } from 'node:fs/promises';
const get = async u => { for (let k = 0; k < 3; k++){ try { const r = await fetch(u); if (r.ok) return await r.json(); } catch {} await new Promise(r => setTimeout(r, 3000)); } return null; };
const pl = ((await get('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json')) || {}).products || [];
const pg = new Map((((await get('https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json')) || {}).priceGuides || []).map(g => [g.idProduct, g]));
console.log('clés produit :', JSON.stringify(pl[0]));
for (const p of pl.filter(p => /^Exeggcute/i.test(p.name)).slice(-10)) console.log(JSON.stringify(p), JSON.stringify(pg.get(p.idProduct) || {}).slice(0, 160));
const key = s => String(s || '').replace(/\s*\[.*?\]\s*/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const byExp = new Map();
for (const p of pl){ const e = p.idExpansion; if (!byExp.has(e)) byExp.set(e, { names: new Map(), min: Infinity, max: 0, d: [] });
  const x = byExp.get(e), k = key(p.name); x.names.set(k, (x.names.get(k) || 0) + 1); x.min = Math.min(x.min, p.idProduct); x.max = Math.max(x.max, p.idProduct); if (p.dateAdded) x.d.push(p.dateAdded); }
const out = {}, log = [];
for (const [a, A] of byExp){
  if (A.names.size < 4) continue;
  // Additionals : presque tous ses noms existent dans l'extension principale, souvent en plusieurs versions (V1, V2…)
  const multi = [...A.names.values()].filter(n => n >= 2).length / A.names.size;
  let best = null;
  for (const [e, E] of byExp){ if (e === a || E.names.size < A.names.size) continue;
    let inE = 0; for (const k of A.names.keys()) if (E.names.has(k)) inE++;
    const ov = inE / A.names.size;
    if (ov >= 0.9 && A.min > E.min && (!best || ov > best.ov || (ov === best.ov && Math.abs(A.min - E.max) < Math.abs(A.min - best.E.max)))) best = { e, E, ov };
  }
  if (best && multi >= 0.3){ (out[best.e] ||= []).push(a); log.push([best.e, a, A.names.size, Math.round(best.ov * 100), Math.round(multi * 100), A.min - best.E.max]); }
}
console.log('rattachements :', Object.keys(out).length);
console.log(JSON.stringify(log.slice(0, 60)));
await writeFile('data/cmadd.json', JSON.stringify(out));
