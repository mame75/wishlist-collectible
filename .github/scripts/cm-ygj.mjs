import { writeFile } from 'node:fs/promises';
const c = (await (await fetch('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json')).json()).products, N = [...new Set(c.map(p => p.name))], ix = new Map(N.map((n, i) => [n, i])), e = {};
for (const p of c) (e[p.idExpansion] ||= []).push(p.idProduct, ix.get(p.name), p.idMetacard, String(p.dateAdded).slice(0, 10));
await writeFile('data/probe/cmcat.json', JSON.stringify({ N, e })); console.log(c.length, N.length, Object.keys(e).length, JSON.stringify(c[0]));
