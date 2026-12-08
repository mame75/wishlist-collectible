// Sonde : champs du catalogue public Cardmarket (Pokémon) et produits de la même « métacarte » que le Dracaufeu du Set de Base
import { writeFile, mkdir } from 'node:fs/promises';
const get = async u => { const r = await fetch(u); return r.ok ? r.json() : null; };
const pl = ((await get('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json')) || {}).products || [];
const out = { n: pl.length, fields: Object.keys(pl[0] || {}), sample: pl.slice(0, 3) };
const chz = pl.filter(p => /^charizard\b/i.test(p.name) && !/ex|gx|v\b|vmax|vstar|lv|mega|radiant|shining|dark|team|blaine|lance|braixen|reshiram/i.test(p.name.replace(/^charizard/i, '')));
out.chz = chz;
const base = pl.find(p => p.idProduct === 273699);
out.base = base;
if (base && base.idMetacard) out.meta = pl.filter(p => p.idMetacard === base.idMetacard);
await mkdir('data/probe', { recursive: true });
await writeFile('data/probe/meta.json', JSON.stringify(out, null, 1));
console.log('produits', pl.length, 'champs', out.fields.join(','), 'métacarte', (out.meta || []).length);
