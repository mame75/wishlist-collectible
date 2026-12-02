// Visuels « Reverse Holo » PriceCharting (images seulement) pour les cartes anglaises : data/pcrev.json { "<id TCGdex>": id image }
// Origine du code : pc.mjs (mêmes règles : nom anglais ET numéro identiques, une page par seconde).
// --- (en-tête de pc.mjs) ---
// 1) Cartes japonaises encore sans visuel (ni photo TCGplayer, ni TCG Republic) : data/pcj.json
//    { "<extension TCGplayer>|<n°>": [id image, nom PriceCharting, page PriceCharting] }
// 2) Cartes anglaises de l'époque Wizards : vrai visuel 1re édition et édition illimitée : data/pced.json
//    { "<id TCGdex>": { "1st": id image, "unl": id image } }
// Une image n'est gardée que si le nom anglais ET le numéro correspondent. Une page par seconde.
import { writeFile } from 'node:fs/promises';

const UA = { 'user-agent': 'wishlist-collectible (github.com/mame75/wishlist-collectible)' };
const BASE = 'https://www.pricecharting.com';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function req(url, body){
  for (let k = 0; k < 3; k++){
    try {
      const r = await fetch(url, body ? { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body } : { headers: UA });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch {}
    await sleep(4000 * (k + 1));
  }
  return null;
}
const key = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const stem = w => w.slice(0, 5);
const words = s => String(s || '').toLowerCase().replace(/&amp;/g, '&').replace(/%27/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .split(/[^a-z0-9]+/).filter(w => w && !['the', 'of', 'and', 'a', 'to', 'pokemon', 'japanese', 'pack', 'expansion', 'card', 'ex', 'amp'].includes(w)).map(stem);
const num = s => parseInt(String(s).split('/')[0], 10);

// Toutes les cartes d'une extension PriceCharting (pagination : formulaire « cursor »)
async function setRows(slug){
  const rows = [], seen = new Set(), raw = [];
  let cursor = null;
  for (let p = 0; p < 30; p++){
    const html = await req(`${BASE}/console/${slug}`, cursor ? `cursor=${cursor}` : null);
    await sleep(1000);
    if (!html) break;
    let fresh = 0;
    for (const chunk of html.split('<tr id="product-').slice(1)){
      const id = chunk.match(/^(\d+)/)?.[1];
      if (!id || seen.has(id)) continue;
      seen.add(id); fresh++;
      const t = chunk.match(/<td class="title"[^>]*>\s*<a href="([^"]+)">([^<]+)<\/a>/);
      const img = chunk.match(/images\.pricecharting\.com\/([^/"]+)\/\d+\.jpg/)?.[1] || null;
      if (!t) continue;
      const title = t[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'").trim();
      raw.push({ title, img, href: t[1] });
      const m = title.match(/^(.*?)\s*(?:\[([^\]]+)\])?\s*#\s*([A-Za-z]*\d+)\s*$/);
      if (m) rows.push({ id, name: m[1].trim(), variant: (m[2] || '').trim(), n: parseInt(m[3].replace(/^[A-Za-z]+/, ''), 10), img, href: t[1] });
    }
    const next = html.match(/name="cursor" value="(\d+)"/)?.[1];
    if (!fresh || !next || next === cursor) break;
    cursor = next;
  }
  rows.raw = raw;
  return rows;
}


const cat = await req(`${BASE}/category/pokemon-cards`);
if (!cat){ console.log('PriceCharting injoignable'); process.exit(0); }
const same = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
const has = (list, x) => list.some(y => same(x, y));
const slugify = s => String(s).toLowerCase().replace(/&/g, '&amp;').replace(/'/g, '%27').replace(/[^a-z0-9&;%]+/g, '-').replace(/^-|-$/g, '');
const enCons = [...new Set([...cat.matchAll(/href="\/console\/([^"?#]+)"/g)].map(m => m[1].replace(/&amp;/g, '%26')))]
  .filter(c => c.startsWith('pokemon-') && !/^pokemon-(japanese|chinese|korean)-/.test(c))
  .map(c => ({ slug: c, w: words(decodeURIComponent(c).replace(/^pokemon-/, '').replace(/-/g, ' ')) }));
const sets = await fetch('https://api.tcgdex.net/v2/en/sets').then(r => r.ok ? r.json() : []).catch(() => []);
const SKIP = /^(A\d|B\d|P-A|tcgp)/i;
const out = {}, log = [];
let tried = 0, found = 0;
for (const s0 of sets){
  if (SKIP.test(s0.id)) continue;
  const set = await fetch(`https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(s0.id)}`).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!set || !(set.cards || []).length) continue;
  const w = words(set.name);
  const cand = w.length ? enCons.map(c => [c.slug, w.filter(x => has(c.w, x)).length / w.length, c.w.length]).filter(x => x[1] === 1).sort((a, b) => a[2] - b[2]).map(x => x[0]) : [];
  const slugs = [...new Set([...cand.slice(0, 2), `pokemon-${slugify(set.name)}`])];
  let best = null;
  for (const slug of slugs){
    const rows = await setRows(slug);
    const rev = rows.filter(r => r.img && /reverse/i.test(r.variant));
    if (!rev.length) continue;
    const hits = {};
    for (const c of set.cards){
      const n = parseInt(c.localId, 10); if (!Number.isFinite(n)) continue;
      const r = rev.find(x => x.n === n && key(x.name) === key(c.name)); if (!r) continue;
      const plain = rows.find(x => !x.variant && x.n === n && key(x.name) === key(c.name));
      if (plain && plain.img === r.img) continue;   // même photo que la version normale : inutile
      hits[c.id] = r.img;
    }
    if (!best || Object.keys(hits).length > Object.keys(best.hits).length) best = { slug, hits };
  }
  tried++;
  if (best && Object.keys(best.hits).length){ Object.assign(out, best.hits); found += Object.keys(best.hits).length; log.push([s0.id, best.slug, Object.keys(best.hits).length]); }
}
await writeFile('data/pcrev.json', JSON.stringify(out));
await writeFile('data/pcrev-bilan.json', JSON.stringify({ date: new Date().toISOString().slice(0, 10), extensions: tried, cartes: found, detail: log }, null, 1));
console.log(`Reverse Holo : ${found} visuels sur ${tried} extensions`);
