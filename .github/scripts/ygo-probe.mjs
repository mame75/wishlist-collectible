// Essai ponctuel : accès à Yugipedia (3 demandes) et aux images YGOPRODeck (24 images), poids en WebP
import { execSync } from 'node:child_process';
import { writeFile, mkdir } from 'node:fs/promises';
import { statSync } from 'node:fs';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible; contact: GitHub issues)';
const wait = ms => new Promise(r => setTimeout(r, ms));
const q = async p => { const r = await fetch('https://yugipedia.com/api.php?' + p, { headers: { 'User-Agent': UA } }); const t = await r.text(); console.log(r.status, t.length, r.headers.get('content-type')); await wait(3000); return r.ok ? t : (console.log(t.slice(0, 400)), null); };
const a = await q('action=query&format=json&formatversion=2&prop=revisions&rvprop=content|ids&rvslots=main&titles=' + encodeURIComponent('Card Gallery:Red-Eyes Black Dragon|Card Gallery:Obelisk the Tormentor'));
if (a){ console.log(a.slice(0, 1500));
  const b = await q('action=query&format=json&formatversion=2&prop=images&imlimit=500&titles=' + encodeURIComponent('Card Gallery:Red-Eyes Black Dragon|Card Gallery:Obelisk the Tormentor')); console.log(b && b.slice(0, 600)); }
const all = (await (await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes', { headers: { 'User-Agent': UA } })).json()).data;
const ids = all.flatMap(c => c.card_images.map(i => i.id)); console.log('images', ids.length);
await mkdir('/tmp/i', { recursive: true }); const sz = {};
for (let k = 0; k < 24; k++){ const id = ids[Math.floor(k * ids.length / 24)]; const r = await fetch(`https://images.ygoprodeck.com/images/cards/${id}.jpg`, { headers: { 'User-Agent': UA } });
  if (!r.ok){ console.log('image', r.status); break; }
  await writeFile(`/tmp/i/${id}.jpg`, Buffer.from(await r.arrayBuffer())); await wait(300);
  if (!k) console.log(execSync(`webpinfo -version; identify /tmp/i/${id}.jpg || true`).toString());
  for (const [w, qu] of [[0, 60], [0, 70], [300, 70], [240, 70]]){ const o = `/tmp/i/o.webp`; execSync(`cwebp -quiet -m 6 -q ${qu} ${w ? `-resize ${w} 0` : ''} /tmp/i/${id}.jpg -o ${o}`); (sz[`${w}/${qu}`] ||= []).push(statSync(o).size); }
  (sz.src ||= []).push(statSync(`/tmp/i/${id}.jpg`).size); }
for (const k in sz) console.log(k, Math.round(sz[k].reduce((a, b) => a + b, 0) / sz[k].length / 102.4) / 10, 'Ko ->', Math.round(sz[k].reduce((a, b) => a + b, 0) / sz[k].length * ids.length / 1e6), 'Mo');
