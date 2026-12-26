import { writeFile, mkdir } from 'node:fs/promises';
const UA = { 'User-Agent': 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)' }, get = async u => { const r = await fetch(u, { headers: UA }); return r.ok ? r.json() : { status: r.status }; };
const td = new Date().toISOString().slice(0, 10), out = [];
for (const c of [3, 2]){ const g = ((await get(`https://tcgcsv.com/tcgplayer/${c}/groups`)).results || []).filter(x => x.publishedOn.slice(0, 10) > td);
  for (const x of g){ const p = (await get(`https://tcgcsv.com/tcgplayer/${c}/${x.groupId}/products`)).results || [], im = []; for (const y of p.slice(0, 2500)){ const r = await fetch(`https://tcgplayer-cdn.tcgplayer.com/product/${y.productId}_400w.jpg`, { method: 'HEAD' }).catch(() => ({})); im.push([y.productId, r.status, r.headers && r.headers.get('content-length')]); }
    const pr = (await get(`https://tcgcsv.com/tcgplayer/${c}/${x.groupId}/prices`)).results || [];
    out.push({ c, g: x, n: p.length, im, prices: pr.length, p: p.map(y => ({ id: y.productId, n: y.name, img: y.imageCount, e: Object.fromEntries((y.extendedData || []).map(e => [e.name, String(e.value).slice(0, 2500)])), pre: y.presaleInfo })) }); } }
out.push((await get('https://api.tcgdex.net/v2/en/sets')).slice(-5));
const ys = (await get('https://db.ygoprodeck.com/api/v7/cardsets.php')).filter(x => x.tcg_date > td); out.push(ys);
for (const y of ys){ const r = await get('https://db.ygoprodeck.com/api/v7/cardinfo.php?cardset=' + encodeURIComponent(y.set_name)); out.push([y.set_name, (r.data || []).map(c => [c.id, c.name, (c.card_sets || []).filter(s => s.set_name === y.set_name).map(s => s.set_code + ' ' + s.set_rarity)])]); }
await mkdir('data/probe', { recursive: true }); await writeFile('data/probe/next.json', JSON.stringify(out));
