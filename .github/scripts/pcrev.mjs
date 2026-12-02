// Visuels « Reverse Holo » PriceCharting (images seulement) pour les cartes anglaises : data/pcrev.json { "<n° produit TCGplayer>": id image }
// Origine du code : pc.mjs (mêmes règles : nom anglais ET numéro identiques, une page par seconde).
// --- (en-tête de pc.mjs) ---
// 1) Cartes japonaises encore sans visuel (ni photo TCGplayer, ni TCG Republic) : data/pcj.json
//    { "<extension TCGplayer>|<n°>": [id image, nom PriceCharting, page PriceCharting] }
// 2) Cartes anglaises de l'époque Wizards : vrai visuel 1re édition et édition illimitée : data/pced.json
//    { "<id TCGdex>": { "1st": id image, "unl": id image } }
// Une image n'est gardée que si le nom anglais ET le numéro correspondent. Une page par seconde.
import { writeFile, rm, mkdir } from 'node:fs/promises';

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
// Catalogue TCGplayer anglais (tcgcsv.com, catégorie 3) : la clé est le n° de produit TCGplayer, que TCGdex donne pour chaque carte
const P3 = 'https://tcgcsv.com/tcgplayer/3';
const getJ = async u => { for (let k = 0; k < 3; k++){ try { const r = await fetch(u, { headers: UA }); if (r.ok) return await r.json(); } catch {} await sleep(2000); } return null; };
const groups = ((await getJ(`${P3}/groups`)) || {}).results || [];
const baseName = s => key(String(s).replace(/\s*\([^)]*\)/g, '').replace(/\s+-\s+.*$/, ''));
const out = {}, log = [];
let tried = 0, found = 0;
for (const g of groups){
  if (/world championship|jumbo|code card|deck exclusive|online/i.test(g.name)) continue;
  const res = ((await getJ(`${P3}/${g.groupId}/products`)) || {}).results || [];
  const prods = {};
  for (const p of res){ const ex = Object.fromEntries((p.extendedData || []).map(e => [e.name, e.value]));
    if (!ex.Number || /\(([^)]+)\)/.test(p.name.replace(/\(\s*#?\d+\s*\)/g, ''))) continue;
    const n = parseInt(String(ex.Number).split('/')[0].replace(/^[A-Za-z]+/, ''), 10); if (!Number.isFinite(n)) continue;
    prods[`${baseName(p.name)}|${n}`] ||= p.productId; }
  if (!Object.keys(prods).length) continue;
  const bare = String(g.name).replace(/^[A-Za-z0-9&.' ]+:\s*/, '');
  const w = words(bare);
  // Extensions PriceCharting les plus proches (mots en commun, puis le moins de mots en trop) ; la bonne est celle qui relie le plus de cartes
  const cand = w.length ? enCons.map(c => [c.slug, w.filter(x => has(c.w, x)).length / w.length, c.w.filter(x => !has(w, x)).length]).filter(x => x[1] >= 0.5)
    .sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]) : [];
  const slugs = [...new Set([...cand.slice(0, 3), `pokemon-${slugify(bare)}`])];
  let best = null;
  for (const slug of slugs){
    const rows = await setRows(slug);
    const rev = rows.filter(r => r.img && /reverse/i.test(r.variant));
    if (!rev.length) continue;
    const hits = {};
    for (const r of rev){
      const pid = prods[`${key(r.name)}|${r.n}`]; if (!pid) continue;
      const plain = rows.find(x => !x.variant && x.n === r.n && key(x.name) === key(r.name));
      if (plain && plain.img === r.img) continue;   // même photo que la version normale : inutile
      hits[pid] = r.img;
    }
    if (!best || Object.keys(hits).length > Object.keys(best.hits).length) best = { slug, hits };
  }
  tried++;
  // Moins de 4 cartes reliées : simple coïncidence de nom et de numéro avec une autre extension, on écarte
  if (best && Object.keys(best.hits).length >= 4){ Object.assign(out, best.hits); found += Object.keys(best.hits).length; log.push([g.name, best.slug, Object.keys(best.hits).length]); }
}
// Par tranches de numéros de produit (comme data/tcgpp) : le site ne charge que la tranche utile
await rm('data/pcrev', { recursive: true, force: true }); await mkdir('data/pcrev', { recursive: true });
const parts = {}; for (const [pid, img] of Object.entries(out)) (parts[Math.floor(pid / 20000)] ||= {})[pid] = img;
for (const [b, m] of Object.entries(parts)) await writeFile(`data/pcrev/${b}.json`, JSON.stringify(m));
await writeFile('data/pcrev-bilan.json', JSON.stringify({ date: new Date().toISOString().slice(0, 10), extensions: tried, cartes: found, detail: log }, null, 1));
console.log(`Reverse Holo : ${found} visuels sur ${tried} extensions`);
