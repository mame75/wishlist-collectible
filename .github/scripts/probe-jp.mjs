// Catalogue japonais de TCGplayer (tcgcsv.com, catégorie 85), versions spéciales comprises (« Master Ball Pattern »…) → data/probe/tcgraw/jp.json
// [n° produit, nom, numéro, photo 0/1, finitions] par extension. Sert à relier les versions relevées sur Pokécardex (31/12/2026). À lancer à la main.
import { mkdir, writeFile } from 'node:fs/promises';
const UA = { 'user-agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)' }, B = 'https://tcgcsv.com/tcgplayer/85', wait = ms => new Promise(r => setTimeout(r, ms));
const get = async u => { for (let i = 0; i < 4; i++){ try { const r = await fetch(u, { headers: UA }); if (r.ok) return (await r.json()).results; } catch {} await wait(2000 * (i + 1)); } return null; };
const G = await get(B + '/groups'), out = {}; if (!G) process.exit(1); let n = 0;
for (const g of G){ const P = await get(`${B}/${g.groupId}/products`), X = await get(`${B}/${g.groupId}/prices`) || []; if (!P){ console.log('absent', g.name); continue; } const T = {}; X.forEach(x => (T[x.productId] ||= new Set()).add(x.subTypeName));
  const l = P.map(p => { const e = k => (p.extendedData || []).find(x => x.name === k)?.value; return e('Number') || e('Rarity') ? [p.productId, p.name, e('Number') || '', p.imageCount ? 1 : 0, [...(T[p.productId] || [])].join('/'), e('Rarity') || ''] : 0; }).filter(Boolean);
  if (l.length){ out[g.name] = { ab: g.abbreviation, d: String(g.publishedOn).slice(0, 10), l }; n += l.length; } await wait(120); }
await mkdir('data/probe/tcgraw', { recursive: true }); await writeFile('data/probe/tcgraw/jp.json', JSON.stringify(out)); console.log(Object.keys(out).length, 'extensions', n, 'cartes');
