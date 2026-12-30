// Visuels des extensions japonaises Yu-Gi-Oh! (31/12/2026, demande d'Ivan) : images citées par la page Yugipedia de chaque extension → data/yjimg-src.json (nom → [images JP, image de la fiche])
// 50 pages par demande, une demande toutes les 3 s ; refus (403 / 429) : on s'arrête sans rien changer.
import { readFile, writeFile } from 'node:fs/promises';
const UA = 'WishlistCollectible/1.0 (https://github.com/mame75/wishlist-collectible)', wait = ms => new Promise(r => setTimeout(r, ms));
const J = JSON.parse(await readFile('data/find/ygj.json', 'utf8')), n = {}; J.c.forEach(c => new Set(c[1].map(p => p[0])).forEach(s => { n[s] = (n[s] || 0) + 1; }));
const old = JSON.parse(await readFile('data/yjimg-src.json', 'utf8').catch(() => '{}'));
const names = J.sets.filter((s, i) => s && n[i] && !(old[s] && old[s][0].some(f => /JP/.test(f))) && !/[[\]{}|#<>]/.test(s) && !/promotional card|prize card|subscription bonus/i.test(s)), OUT = { ...old };
const ask = async p => { const r = await fetch('https://yugipedia.com/api.php', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', ...p }) });
  if (!r.ok){ console.log('refus', r.status); process.exit(0); } return r.json(); };
console.log(names.length, 'pages');
for (let i = 0; i < names.length; i += 50){ const l = names.slice(i, i + 50), to = {}, pg = {}; let cont = {};
  for (let k = 0; k < 12; k++){ await wait(3000); const j = await ask({ titles: l.join('|'), prop: 'images|revisions', imlimit: '500', rvprop: 'content', rvslots: 'main', ...cont });
    [...(j.query?.normalized || []), ...(j.query?.redirects || [])].forEach(x => { to[x.from] = x.to; });
    (j.query?.pages || []).forEach(p => { const e = pg[p.title] ||= { im: [], t: '' }; e.im.push(...(p.images || []).map(x => x.title.replace(/^File:/, ''))); if (p.revisions) e.t = p.revisions[0].slots.main.content || e.t; });
    if (!j.continue) break; cont = j.continue; }
  for (const s of l){ let t = s; for (let k = 0; k < 4 && to[t]; k++) t = to[t]; const e = pg[t]; if (!e) continue;
    const f = (e.t.match(/^\s*\|\s*image\s*=\s*(.+)$/im) || [])[1] || '', ja = (e.t.match(/^\s*\|\s*ja_name\s*=\s*(.+)$/im) || [])[1] || '';
    OUT[s] = [[...new Set(e.im)].filter(x => /JP|AE|OCG/.test(x) || !/-(EN|FR|DE|IT|SP|PT|KR|NA|EU|SC|AU)\b|Booster(EN|FR|DE|IT|SP|PT|KR|NA|SC)/.test(x)).slice(0, 25), f.trim(), ja.replace(/<[^>]+>/g, '').replace(/\{\{[Rr]uby\|([^|}]*)\|[^}]*\}\}/g, '$1').trim()]; }
  console.log(i, Object.keys(OUT).length); }
await writeFile('data/yjimg-src.json', JSON.stringify(OUT)); console.log('extensions', Object.keys(OUT).length, 'avec image JP', Object.values(OUT).filter(x => x[0].some(y => /JP/.test(y))).length);
